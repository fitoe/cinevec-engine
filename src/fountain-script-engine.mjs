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
