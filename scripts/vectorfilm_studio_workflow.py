"""
CineVec Studio v32.2 Unified Dual-Track 4-Tier Workflow (`run_workflow` entry script)

Self-hosted inside `cinevec-engine`:
  - Stage 0 · L0 Executive Creative Bible (`00-creative-bible.json`, 11 mandatory pillars, APPROVED required)
  - Track 1 · Immutable Audio Spine (`01-audio-spine.json`, Tier 0, default `--tts edge`, opt-in `--tts cosyvoice`, 0 synthetic oscillator SFX)
  - Track 2 · Pure Visual Choreography (`02-visual-choreography.json`, Tier 1 Neon Medium default, 0 zoom ping-pong, 0 scene drift)
  - Art Dept · Multi-Angle Stages & Hero Keyframes (Tier 2 Neon Medium default high quality; opt-in `art_quality="standard"` for Helium economy)
  - Tier 0 · Deterministic Compiler & 6/6 Hard Gates (`L0-CREATIVE-BIBLE`, `L4-DIRECTOR`, `L4-SHOTLIST-COVERAGE`, `L4-DUAL-TRACK`, `L4-AUDIO-PATHS`, `L4-FACT-CHECK`)
"""
import os
import json
import subprocess

SLUG = args.get("slug", "auto-film")
TITLE = args.get("title", SLUG)
SOURCE_TEXT = args.get("source_text", "")
SOURCE_PATH = args.get("source_path", "")
SERIES_DIR = args.get("series_dir", "")
EPISODE_ID = args.get("episode_id", "")
SCENE_ID = args.get("scene_id", "")
TTS_ENGINE = args.get("tts", "edge")            # Default: fast free edge-tts (opt-in "cosyvoice")
ART_QUALITY = args.get("art_quality", "high")   # Default: Neon Medium high quality (opt-in "standard" Helium)
PROD_DIR = args.get("prod_dir") or (
    os.path.join(SERIES_DIR, "episodes", EPISODE_ID) if (SERIES_DIR and EPISODE_ID) else os.path.join(r"X:\films", SLUG)
)
STUDIO_CLI = r"c:\Users\imjzq\Projects\cinevec-engine\bin\cinevec-studio.mjs"

TIER1_MODEL = args.get("tier1_model", "flash")                                       # Neon Medium: Visual Directors
TIER2_MODEL = args.get("tier2_model", "flash_lite" if ART_QUALITY == "standard" else "flash")  # Neon Medium default for SVG art
TIER3_MODEL = args.get("tier3_model", "flash_lite")                                  # Helium Medium: Verbatim Archivist & CLI glue

for sub in ["audio", "stages", "shots", "stills", "previews", "src"]:
    os.makedirs(os.path.join(PROD_DIR, sub), exist_ok=True)

source_ref = f"Read locked source file: {SOURCE_PATH}" if SOURCE_PATH else f"Locked original source text:\n{SOURCE_TEXT}"


async def run_studio_act(scope):
    bible_path = os.path.join(PROD_DIR, "00-creative-bible.json")
    fountain_path = os.path.join(PROD_DIR, "01-act1.fountain")
    atoms_path = os.path.join(PROD_DIR, "00-source-atoms.json")
    cfg_path = os.path.join(PROD_DIR, "cast-stages.json")
    spine_path = os.path.join(PROD_DIR, "01-audio-spine.json")
    choreo_path = os.path.join(PROD_DIR, "02-visual-choreography.json")
    plan_path = os.path.join(PROD_DIR, "04-director-plan.json")

    # Stage 0: L0 Executive Creative Bible Gate
    if not os.path.exists(bible_path):
        subprocess.run(["node", STUDIO_CLI, "init-bible", PROD_DIR, "--title", TITLE, "--art-quality", ART_QUALITY], check=True)
        return {"status": "WAITING_FOR_L0_BIBLE_APPROVAL", "bible_path": bible_path, "prod_dir": PROD_DIR}

    bible_check = subprocess.run(["node", STUDIO_CLI, "check-bible", PROD_DIR, "--require-approval"], capture_output=True, text=True, check=False)
    if bible_check.returncode != 0:
        return {"status": "WAITING_FOR_L0_BIBLE_APPROVAL", "bible_path": bible_path, "details": bible_check.stdout or bible_check.stderr}

    # Stage 1: Verbatim Fountain Screenplay + Cast/Stages Config (Tier 3 Helium Medium)
    if not (os.path.exists(fountain_path) and os.path.exists(cfg_path)):
        phase("1 · 原著无损剧本锁定 [Tier 3 Helium Medium]（00-source-atoms + 01-act1.fountain + script-check 100%）")
        await agent(
            f"""You are the Screenplay Archivist for "{TITLE}".
Read `{bible_path}` first and obey its locked world_setting, artStyle, cast_design_sheet, and voice_casting.
{source_ref}
HARD VERBATIM FIDELITY RULE: Keep 100% of the source text verbatim without dropping opening narration.
1. Write `{atoms_path}` listing all causal atoms (`P01..PNN`).
2. Format into `{fountain_path}` using standard Fountain scene headings (`INT./EXT.`) and speaker blocks, plus `{cfg_path}` defining `cast` (matching `00-creative-bible.json` artStyle & palettes), `speakerMap`, `stages` (multi-angle layout plates), and `audio: {{}}` (NO synthetic oscillator SFX!).
3. Verify via: `node "{STUDIO_CLI}" script-check "{fountain_path}"`
Return `{fountain_path}` via `finish`.""",
            schema={"type": "string"},
            role="Dept 1 · Verbatim Fountain Archivist [Tier 3 Helium]",
            model=TIER3_MODEL,
        )

    # Stage 1.5: Lock Immutable Audio Spine (`01-audio-spine.json` + exact TTS duration probing)
    phase(f"1.5 · 锁定原文语音脊柱 [Tier 0 确定性编译]（lock-spine --tts {TTS_ENGINE}）")
    lock_proc = subprocess.run(
        ["node", STUDIO_CLI, "lock-spine", PROD_DIR, "--tts", TTS_ENGINE],
        capture_output=True, text=True, check=False
    )
    if lock_proc.returncode != 0:
        raise RuntimeError(f"lock-spine failed:\n{lock_proc.stderr or lock_proc.stdout}")
    log(lock_proc.stdout.strip())

    spine = json.load(open(spine_path, encoding="utf-8"))
    all_scenes = list(dict.fromkeys(c["scene"] for c in spine["cues"]))
    target_scenes = [SCENE_ID] if (SCENE_ID and SCENE_ID in all_scenes) else all_scenes

    # Stage 2: Sharded Single-Scene Visual Directors (Tier 1 Neon Medium)
    phase(f"2 · 分场纯视觉导演编排 [Tier 1 Neon Medium × {len(target_scenes)} 场并行] -> compile-visual")

    async def direct_scene(sc_id):
        sc_cues = [c for c in spine["cues"] if c["scene"] == sc_id]
        sc_out = os.path.join(PROD_DIR, f"02-choreo-{sc_id}.json")
        await agent(
            f"""You are the Single-Scene Visual Film Director for Scene `{sc_id}` of "{TITLE}".
Read `{bible_path}` and `{cfg_path}`.
Here are the LOCKED verbatim audio cues for `{sc_id}` (you CANNOT alter 1 character of text):
{json.dumps(sc_cues, ensure_ascii=False, indent=2)}

Write `{sc_out}` as `{{"scene": "{sc_id}", "required_plates": [...], "required_inserts": [...], "cue_choreography": [...]}}`:
- Zero zoom ping-pong (`FACT-NO-ZOOM-PINGPONG`): alternate camera angles (`stage_plate`), actor views, or match-on-action inserts.
- Zero scene drift (`FACT-SCENE-BEAT-SYNC`): bind every shot strictly to cues in `{sc_id}`.
- Dynamic cinema rhythm: mix `0.65s..0.9s` impact ECU cuts with `4.5s..6.5s` breathing takes.
- Zero synthetic oscillator SFX; obey `00-creative-bible.json` color_script & visual_motifs.
Return `{sc_out}` via `finish`.""",
            schema={"type": "string"},
            role=f"Dept 2 · {sc_id} Visual Director [Tier 1]",
            model=TIER1_MODEL,
        )
        return sc_out

    scene_files = await parallel(target_scenes, direct_scene)
    merged_choreo = []
    for sf in scene_files:
        part = json.load(open(sf, encoding="utf-8"))
        merged_choreo.extend(part.get("cue_choreography", []))

    visual_doc = {
        "schema": "cinevec.visual-choreography/v1",
        "project": spine.get("project", SLUG),
        "cue_choreography": merged_choreo,
    }
    json.dump(visual_doc, open(choreo_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)

    comp_proc = subprocess.run(["node", STUDIO_CLI, "compile-visual", PROD_DIR], capture_output=True, text=True, check=False)
    if comp_proc.returncode != 0:
        await agent(
            f"""`compile-visual` reported gate violations on `{choreo_path}`:
{comp_proc.stderr or comp_proc.stdout}
Fix ONLY visual shot properties in `{choreo_path}` and re-run `node "{STUDIO_CLI}" compile-visual "{PROD_DIR}"` until PASS.
Return `{plan_path}` via `finish`.""",
            schema={"type": "string"},
            role="Dept 2 · Visual Pacing Finisher [Tier 1]",
            model=TIER1_MODEL,
        )

    plan = json.load(open(plan_path, encoding="utf-8"))
    needed_plates = list(dict.fromkeys(
        [s.get("stage_plate") or s.get("stage_id") for s in plan.get("shots", []) if (s.get("stage_plate") or s.get("stage_id"))]
    ))
    missing_plates = [
        p for p in needed_plates
        if not os.path.exists(os.path.join(PROD_DIR, "stages", f"{p}.svg"))
    ][:6]

    # Stage 3: Cloud-Lean 2x2 Sheet Cel-Vector Layout Dept (v38.0 Economy Standard: <= 3-5 cloud image calls / Act!)
    if missing_plates:
        phase(f"3 · 极简混合平涂美术部门 [v38 4合1合图切分, art_quality={ART_QUALITY}]（待补齐: {', '.join(missing_plates)}）")
        await agent(
            f"""You are the Lead v38 Cloud-Lean Hybrid Cel-Vector Art Director for "{TITLE}".
Read `{bible_path}` and `{cfg_path}`. Missing stage plates: {missing_plates}.
STRICT ECONOMY & LEAN-PATH RULES (v38.0):
1. Batch up to 4 plates into ONE single `2x2` flat cel-shaded grid illustration (`NO watercolor paper grain`, clean flat Ghibli/storybook cel regions, empty plinths/chairs, NO baked characters) via `image-generator`, then slice & cel-vectorize all 4 in 1 command via:
   `node "{STUDIO_CLI}" trace-sheet "<sheet.jpg>" --manifest "<manifest.json>"` (keeps every stage `< 95 KB` and cuts cloud image calls by 75%-80%!).
2. Wrap 2.5D foreground contact furniture in `<g data-layer="foreground">` and add lightweight `<g data-motion="pulse|shimmer|drift">` living accents (`0 <feGaussianBlur>`).
Return `{PROD_DIR}\\stages` via `finish`.""",
            schema={"type": "string"},
            role=f"Dept 3 · Cloud-Lean 2x2 Sheet Art Director [Tier 2]",
            model=TIER2_MODEL,
        )

    # Stage 4: Build DirectorShell Entry & Run 6/6 Deterministic Hard Gates (0 browser screenshots)
    phase("4 · 编译审片台入口与 6/6 确定性硬门禁终审 [Tier 0]")
    for subcmd in ["director-entry", "check"]:
        p = subprocess.run(["node", STUDIO_CLI, subcmd, PROD_DIR], capture_output=True, text=True, check=False)
        log(p.stdout.strip())
        if p.returncode != 0:
            raise RuntimeError(f"{subcmd} failed:\n{p.stderr or p.stdout}")

    log("Total workflow tokens:", tokens_used(scope)["total_tokens"])
    return {"passed": True, "entry": os.path.join(PROD_DIR, "src", "director-entry.tsx"), "prod_dir": PROD_DIR}


result = await with_budget(run_studio_act, max_agents=9, max_seconds=900)
print(json.dumps(result, ensure_ascii=False, indent=2))
