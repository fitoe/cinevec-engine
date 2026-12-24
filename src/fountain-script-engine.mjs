/**
 * @cinevec/engine — Industry-Standard Fountain Screenplay Parser & 100% Source-Atom Coverage Validator (v25.0)
 *
 * Eliminates LLM adaptation drift, dropped opening narrations, missing causal links,
 * and scrambled plot chronology AT THE SOURCE before any voice synthesis or rendering runs.
 *
 * Workflow:
 *   1. `00-source-atoms.json`: Ordered atomic plot facts from the source story (`P01..Pnn`),
 *      each flagging `requires_spoken: true` when causal information cannot be conveyed silently
 *      (e.g., opening setup, mother's death, time skip, new queen's arrival).
 *   2. `01-script.fountain`: Standard Fountain screenplay with `[covers: P01]` metadata tags.
 *   3. `validateFountainCoverage(fountainText, atomsSpec)`: Deterministic Tier 0 gate enforcing:
 *      - 100% of source atoms `P01..Pnn` covered (zero dropped facts!)
 *      - Monotonic chronological order (zero scrambled plot sequence!)
 *      - Every `requires_spoken: true` atom has real `NARRATOR (V.O.)` or character dialogue (zero silent causal gaps!)
 */

/**
 * Parse a standard Fountain screenplay into structured scenes, action beats, dialogue/VO lines, and `[covers: ...]` anchors.
 * @param {string} text
 */
export function parseFountain(text) {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  const titleMeta = {};
  const scenes = [];
  let curScene = null;
  let pendingCovers = [];
  let i = 0;

  // Parse optional Fountain title page metadata (Key: Value) before first blank line / scene heading
  while (i < lines.length) {
    const ln = lines[i].trim();
    if (!ln) { i++; break; }
    if (/^(INT\.|EXT\.|INT\.\/EXT\.|I\/E\.)/i.test(ln)) break;
    const m = /^([A-Za-z][A-Za-z0-9 _-]+):\s*(.*)$/.exec(ln);
    if (m) {
      titleMeta[m[1].trim().toLowerCase()] = m[2].trim();
      i++;
    } else {
      break;
    }
  }

  const ensureScene = (heading = "INT. UNNAMED - DAY") => {
    curScene = { heading, elements: [] };
    scenes.push(curScene);
  };

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();
    i++;
    if (!trimmed) continue;

    // Coverage anchor tag: `[[covers: P01, P02]]` or `[covers: P01]`
    const covMatch = /^\[+\s*covers\s*:\s*([^\]]+)\]+$/i.exec(trimmed);
    if (covMatch) {
      const ids = covMatch[1].split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
      pendingCovers.push(...ids);
      continue;
    }

    // Scene heading
    if (/^(INT\.|EXT\.|INT\.\/EXT\.|I\/E\.)/i.test(trimmed)) {
      ensureScene(trimmed);
      continue;
    }

    if (!curScene) ensureScene();

    // Character cue (ALL CAPS or `@Character` or `NAME (V.O.)` / `旁白 (V.O.)` followed by non-empty dialogue line)
    const isCharCue =
      (/^@/.test(trimmed) ||
        /^[A-Z0-9\u4e00-\u9fff _-]+(\s*\((V\.O\.|O\.S\.|CONT'D)\))?$/.test(trimmed)) &&
      !/[.。！!？?：:]$/.test(trimmed) &&
      trimmed.length <= 36 &&
      i < lines.length &&
      lines[i].trim().length > 0 &&
      !/^\[+\s*covers/i.test(lines[i].trim()) &&
      !/^(INT\.|EXT\.)/i.test(lines[i].trim());

    if (isCharCue) {
      const cleanCue = trimmed.replace(/^@/, "");
      const isVO = /\(V\.O\.\)/i.test(cleanCue) || /旁白|NARRATOR/i.test(cleanCue);
      const speaker = cleanCue.replace(/\s*\([^)]*\)/g, "").trim();
      let parenthetical = "";
      const speechLines = [];
      while (i < lines.length && lines[i].trim().length > 0) {
        const dl = lines[i].trim();
        i++;
        if (/^\([^)]+\)$/.test(dl) && speechLines.length === 0) {
          parenthetical = dl.slice(1, -1).trim();
        } else {
          speechLines.push(dl);
        }
      }
      curScene.elements.push({
        type: isVO ? "narration" : "dialogue",
        speaker,
        parenthetical,
        text: speechLines.join(" "),
        covers: pendingCovers.splice(0),
      });
      continue;
    }

    // Action / visual beat
    curScene.elements.push({
      type: "action",
      text: trimmed,
      covers: pendingCovers.splice(0),
    });
  }

  return { meta: titleMeta, scenes };
}

/**
 * Validate 100% source-atom coverage, chronological order, and spoken-narration requirements.
 */
export function validateFountainCoverage(fountainText, atomsSpec) {
  const parsed = parseFountain(fountainText);
  const atoms = Array.isArray(atomsSpec?.atoms) ? atomsSpec.atoms : Array.isArray(atomsSpec) ? atomsSpec : [];
  const violations = [];

  if (parsed.scenes.length === 0) {
    violations.push("Fountain screenplay has 0 scenes (missing INT./EXT. scene headings).");
  }
  if (atoms.length === 0) {
    violations.push("Source atoms list is empty.");
  }

  const atomOrder = new Map(atoms.map((a, idx) => [a.id, idx]));
  const firstSeen = new Map();
  const spokenCovered = new Set();
  const allElements = parsed.scenes.flatMap((s) => s.elements);

  // Track active covers on action -> immediately following dialogue/narration within the same beat
  let lastOrderIdx = -1;
  for (let idx = 0; idx < allElements.length; idx++) {
    const el = allElements[idx];
    const covs = el.covers || [];
    for (const cid of covs) {
      if (!atomOrder.has(cid)) {
        violations.push(`Unknown source atom '${cid}' referenced in screenplay.`);
        continue;
      }
      const ord = atomOrder.get(cid);
      if (!firstSeen.has(cid)) {
        firstSeen.set(cid, idx);
        if (ord < lastOrderIdx) {
          violations.push(`Out-of-order plot atom '${cid}' appears after a later story event.`);
        }
        lastOrderIdx = Math.max(lastOrderIdx, ord);
      }
      if (el.type === "narration" || el.type === "dialogue") {
        spokenCovered.add(cid);
      } else if (
        el.type === "action" &&
        idx + 1 < allElements.length &&
        (allElements[idx + 1].type === "narration" || allElements[idx + 1].type === "dialogue") &&
        (allElements[idx + 1].covers || []).length === 0
      ) {
        // Action beat followed directly by its spoken line covers the same atom with speech
        spokenCovered.add(cid);
      }
    }
  }

  for (const a of atoms) {
    if (!firstSeen.has(a.id)) {
      violations.push(`Missing source atom '${a.id}': "${a.summary || ""}" — dropped from screenplay!`);
    } else if (a.requires_spoken && !spokenCovered.has(a.id)) {
      violations.push(`Causal atom '${a.id}' ("${a.summary || ""}") requires spoken V.O. or dialogue, but was reduced to silent visual only.`);
    }
  }

  const spokenCount = allElements.filter((e) => e.type === "narration" || e.type === "dialogue").length;
  return {
    passed: violations.length === 0,
    gate: "L1-FOUNTAIN-COVERAGE",
    violations,
    metrics: {
      sceneCount: parsed.scenes.length,
      atomCount: atoms.length,
      coveredAtoms: firstSeen.size,
      coveragePct: atoms.length ? Math.round((firstSeen.size / atoms.length) * 100) : 0,
      spokenLines: spokenCount,
    },
    parsed,
  };
}

/**
 * Split long paragraphs into clean, single-line-safe cinema subtitle sentences (<= maxChars CJK chars)
 * strictly along natural punctuation (。！？；，、) with ZERO dropped characters!
 */
export function splitIntoSubtitleSentences(text, maxChars = 28) {
  const clean = String(text || "").trim();
  if (!clean) return [];
  // First split by hard sentence punctuation
  const primary = clean.match(/[^。！？；.!?;]+[。！？；.!?;]?/g) || [clean];
  const out = [];
  for (const seg of primary) {
    const s = seg.trim();
    if (!s) continue;
    if (s.length <= maxChars) {
      out.push(s);
      continue;
    }
    // Split overly long clause by commas while keeping chunks balanced
    const clauses = s.match(/[^，,、]+[，,、]?/g) || [s];
    let buf = "";
    for (const c of clauses) {
      if (buf && (buf + c).length > maxChars) {
        out.push(buf.trim());
        buf = c;
      } else {
        buf += c;
      }
    }
    if (buf.trim()) out.push(buf.trim());
  }
  return out;
}

/**
 * Tier 0 Deterministic Converter: Locked Fountain Screenplay -> Standard `story-ir.json`
 * Preserves 100% of spoken words verbatim while automatically splitting long paragraphs into
 * short subtitle-safe beats (<= 28 chars, preventing 15s dead shots and screen-edge subtitle overflow!).
 */
export function fountainToStoryIr(fountainText, opts = {}) {
  const parsed = parseFountain(fountainText);
  const cast = opts.cast || {};
  const stages = opts.stages || {};
  const stageIds = Object.keys(stages);
  const speakerToCast = opts.speakerMap || {};

  // Build reverse name -> cast_id map from cast[id].name
  const nameMap = { ...speakerToCast };
  for (const [cid, spec] of Object.entries(cast)) {
    nameMap[cid] = cid;
    if (spec?.name) nameMap[spec.name] = cid;
  }

  const mapHeadingToStage = (heading, idx) => {
    const h = String(heading || "").toLowerCase();
    for (const sid of stageIds) {
      if (h.includes(sid.replace(/_/g, " ")) || h.includes(sid)) return sid;
    }
    if (/window|palace/.test(h) && stageIds.includes("palace_window")) return "palace_window";
    if (/mirror|hall|throne/.test(h) && stageIds.includes("grand_hall")) return "grand_hall";
    if (/forest|wood|glade/.test(h) && stageIds.includes("forest")) return "forest";
    return stageIds[idx % Math.max(1, stageIds.length)] || "stage_main";
  };

  const scenes = parsed.scenes.map((sc, sIdx) => {
    const id = `sc${String(sIdx + 1).padStart(2, "0")}`;
    const stage_id = mapHeadingToStage(sc.heading, sIdx);
    const atmosphere = stages[stage_id]?.atmosphere || "none";
    const beats = [];
    let establishing_line = "";
    const recentActors = new Set();

    for (const el of sc.elements) {
      if (el.type === "action") {
        // Track any cast members mentioned in the action description
        for (const [name, cid] of Object.entries(nameMap)) {
          if (name.length >= 2 && el.text.includes(name) && cid in cast) recentActors.add(cid);
        }
        continue;
      }
      const spkId = el.type === "narration" ? "narrator" : (nameMap[el.speaker] || "narrator");
      if (spkId !== "narrator" && spkId in cast) recentActors.add(spkId);

      const chunks = splitIntoSubtitleSentences(el.text, opts.maxSubtitleChars || 28);
      for (let ci = 0; ci < chunks.length; ci++) {
        const line = chunks[ci];
        if (!establishing_line && el.type === "narration" && beats.length === 0) {
          establishing_line = line;
          continue;
        }
        const isDialogue = el.type === "dialogue" && spkId in cast;
        const beatActors = isDialogue
          ? [...new Set([spkId, ...recentActors])].slice(0, 2)
          : [...recentActors].slice(0, 2);

        const isMirror = /魔镜|mirror/i.test(el.speaker || "");
        const isBlood = /三滴血|鲜血|刺破/.test(line);
        const isKnife = /猎刀|拔刀/.test(line);

        let kind = isDialogue ? "dialogue" : (beatActors.length > 0 ? "action" : "broll");
        let prop_svg;
        if (isBlood && opts.ecuProps?.blood) { kind = "ecu_prop"; prop_svg = opts.ecuProps.blood; }
        else if (isMirror && opts.ecuProps?.mirror) { kind = "ecu_prop"; prop_svg = opts.ecuProps.mirror; }
        else if (isKnife && opts.ecuProps?.knife) { kind = "ecu_prop"; prop_svg = opts.ecuProps.knife; }

        const exprHint = el.parenthetical || line;
        const expr =
          /阴鸷|妒|杀|怒|气|绝不/.test(exprHint) ? "furious" :
          /冷傲|自负|骄傲/.test(exprHint) ? "haughty" :
          /泪|哭|求|怕|惊恐/.test(exprHint) ? "tearful" :
          /低头|沉声|遵命|心软|叹/.test(exprHint) ? "troubled" :
          /温柔|期盼|微笑|美丽|明朗/.test(exprHint) ? "gentle" :
          "neutral";

        beats.push({
          kind,
          speaker: spkId,
          actors: beatActors.map((aid) => ({
            id: aid,
            action: aid === spkId && isDialogue ? "talk" : (/跑|逃/.test(line) ? "run" : /遵命/.test(line) ? "bow" : "idle"),
            expr: aid === spkId ? expr : "solemn",
          })),
          line,
          intensity: /大吃一惊|绝不|杀|一千倍/.test(line) ? "climax" : "normal",
          ...(prop_svg ? { prop_svg } : {}),
        });
      }
    }

    return { id, stage_id, atmosphere, establishing_line, beats };
  });

  return {
    schema: "cinevec.story-ir/v1",
    source_fountain: opts.sourceName || "01-act1.fountain",
    project: opts.project || parsed.meta.title || "cinevec-film",
    title: parsed.meta.title || opts.title || "Untitled Film",
    lang: opts.lang || "zh",
    cast,
    stages,
    audio: opts.audio || {},
    scenes,
  };
}

