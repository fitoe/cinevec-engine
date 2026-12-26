"""
VectorFilm Studio Industry-Standard v26.0 Dual-Track 4-Tier Workflow (`run_workflow` entry script)

Solves "100% Verbatim Original Text + Mature Cinema Montage" at the Architectural Root:
  Track 1 路 Immutable Audio Spine (`01-audio-spine.json`, Tier 0 deterministic, 0 LLM):
    - Splits locked `.fountain` original text into <=26-char subtitle-safe cues
    - Physically asserts 100% character-for-character identity (`verbatim_hash`)
    - Synthesizes & probes exact `edge-tts` audio durations BEFORE any camera/shot decisions
  Track 2 路 Pure Visual Choreography (`02-visual-choreography.json`, Tier 1 Carbon Medium, Scene-by-Scene):
    - Sharded by scene (`sc01`, `sc02`, ...) to prevent LLM attention dilution
    - Cannot alter 1 character of text; maps each `cue_id` to 1..N visual montage cuts (`weight` splits),
      silent `pause_before` tension beats, multi-angle `stage_plate` layouts, 5 Shot Grammars
      (`ESTABLISHING_WIDE`, `TWO_SHOT_STAGING`, `OTS_REVERSE`, `PORTRAIT_CU`, `INSERT_ECU`),
      anti-Ken-Burns `cam_keyframes`, FACS `expr`/`gaze`, Foot-Locked motion clips, `grade`, and `foley`

Scientific Model Tiering (All-Medium Antigravity Defaults):
  Tier 1 路 Creative Ceiling (`pro` / Antigravity `Gemini Carbon (Medium)`):
    - Dept 1: Screenplay Formatter 鈥?`00-source-atoms.json` + verbatim `01-act1.fountain` (`script-check` 100%)
    - Dept 2: Sharded Single-Scene Visual Directors 鈥?`02-visual-choreography.json` + `compile-visual`
  Tier 2 路 Visual Craft & Audit (`flash` / Antigravity `Gemini Neon (Medium)`):
    - Dept 3: Multi-Angle Location Layout Artists (parallel by delta `stage_plate` / ECU `svg`)
    - Dept 4: Independent Critic QA 鈥?`<DirectorShell>`, Contact Sheet, Continuity Audit & Hard Gates
  Tier 3 路 Fast Detail & Glue (`flash_lite` / Antigravity `Gemini Helium (Medium)`):
    - Interactive Asset Review Pause Gate (`asset-review`) & CLI glue
  Tier 0 路 Deterministic Compiler (0 LLM):
    - `script-check`, `lock-spine`, `compile-visual`, `check`, `audit`, `contact-sheet`, `director-entry`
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
SCENE_ID = args.get("scene_id", "")  # Optional Single-Scene Vertical Slice Mode (e.g. "sc01")
PROD_DIR = args.get("prod_dir") or (
    os.path.join(SERIES_DIR, "episodes", EPISODE_ID) if (SERIES_DIR and EPISODE_ID) else os.path.join(r"X:\films", SLUG)
)
STUDIO_CLI = r"c:\Users\imjzq\Projects\cinevec-engine\bin\cinevec-studio.mjs"

TIER1_MODEL = args.get("tier1_model", "flash")      # Plan A Economy Default: Neon Medium for Scene Visual Directors (opt-in "pro" for Carbon)
TIER2_MODEL = args.get("tier2_model", "flash_lite") # Helium Medium: Multi-Angle SVG Layout & Hero-Beat Artists
TIER3_MODEL = args.get("tier3_model", "flash_lite") # Helium Medium: Verbatim Archivist, Asset Review Builder & CLI Glue

for sub in ["audio", "stages", "shots", "stills", "previews", "src"]:
    os.makedirs(os.path.join(PROD_DIR, sub), exist_ok=True)

source_ref = f"Read locked source file: {SOURCE_PATH}" if SOURCE_PATH else f"Locked original source text:\n{SOURCE_TEXT}"


async def run_studio_act(scope):
    fountain_path = os.path.join(PROD_DIR, "01-act1.fountain")
    atoms_path = os.path.join(PROD_DIR, "00-source-atoms.json")
    cfg_path = os.path.join(PROD_DIR, "cast-stages.json")
    spine_path = os.path.join(PROD_DIR, "01-audio-spine.json")
    choreo_path = os.path.join(PROD_DIR, "02-visual-choreography.json")
    plan_path = os.path.join(PROD_DIR, "04-director-plan.json")

    # Dept 1: Verbatim Fountain Screenplay + Cast/Stages Config (Tier 3 路 Helium Medium 鈥?pure verbatim formatting)
    if not (os.path.exists(fountain_path) and os.path.exists(cfg_path)):
        phase("1 路 鍘熻憲鏃犳崯鍓ф湰閿佸畾 [Tier 3 Helium Medium]锛?0-source-atoms + 01-act1.fountain + script-check 100%锛?)
        await agent(
            f"""You are the Screenplay Archivist for "{TITLE}".
{source_ref}
HARD VERBATIM FIDELITY RULE: Keep 100% of the original narrative & dialogue character-for-character verbatim!
ZERO dropping opening narration, ZERO paraphrasing, ZERO invented filler.
1. Write `{atoms_path}` listing all paragraph/causal atoms (`P01..PNN`) from the source.
2. Format the verbatim original text into `{fountain_path}` using standard Fountain scene headings (`INT./EXT.`) and speaker blocks (`@鏃佺櫧 (V.O.)`, `@瑙掕壊鍚峘), plus `{cfg_path}` defining `cast` (human characters ONLY using valid headKind/outfit/colors), `speakerMap`, `stages` (including multi-angle layout plate IDs), and `audio.bgm`.
3. Verify 100% lossless coverage via Tier 0 gate:
   `node "{STUDIO_CLI}" script-check "{fountain_path}"`
Return `{fountain_path}` via `finish`.""",
            schema={"type": "string"},
            role="Dept 1 路 Verbatim Fountain Archivist [Tier 3 Helium]",
            model=TIER3_MODEL,
        )

    # Tier 0: Lock Immutable Audio Spine (`01-audio-spine.json` + exact TTS probing)
    phase("1.5 路 閿佸畾鍘熸枃璇煶鑴婃煴 [Tier 0 纭畾鎬х紪璇慮锛坙ock-spine <=26瀛楃煭鍙ュ垏鍒?+ 鐪熷疄璇煶鏃堕暱鎺㈡祴锛?)
    lock_proc = subprocess.run(
        ["node", STUDIO_CLI, "lock-spine", PROD_DIR],
        capture_output=True, text=True, check=False
    )
    if lock_proc.returncode != 0:
        raise RuntimeError(f"lock-spine failed:\n{lock_proc.stderr or lock_proc.stdout}")
    log(lock_proc.stdout.strip())

    spine = json.load(open(spine_path, encoding="utf-8"))
    all_scenes = list(dict.fromkeys(c["scene"] for c in spine["cues"]))
    target_scenes = [SCENE_ID] if (SCENE_ID and SCENE_ID in all_scenes) else all_scenes

    # Dept 2: Sharded Single-Scene Visual Directors (Tier 1 路 Carbon Medium 鈥?zero attention dilution!)
    phase(f"2 路 鍒嗗満绾瑙夊婕旂紪鎺?[Tier 1 Carbon Medium 脳 {len(target_scenes)} 鍦哄苟琛岄槻绋€閲奭 -> compile-visual")

    async def direct_scene(sc_id):
        sc_cues = [c for c in spine["cues"] if c["scene"] == sc_id]
        sc_out = os.path.join(PROD_DIR, f"02-choreo-{sc_id}.json")
        await agent(
            f"""You are the Single-Scene Visual Film Director (`Carbon Medium`) for Scene `{sc_id}` of "{TITLE}".
Read `{cfg_path}` and inspect existing SVG plates in `{PROD_DIR}\\stages\\` and ECU inserts in `{PROD_DIR}\\shots\\`.
Here are the LOCKED verbatim audio cues for `{sc_id}` (you CANNOT change a single character of text; you ONLY choreograph the visual camera & montage track!):
{json.dumps(sc_cues, ensure_ascii=False, indent=2)}

Write `{sc_out}` as `{{"scene": "{sc_id}", "required_plates": [...], "required_inserts": [...], "cue_choreography": [...]}}` covering EVERY `cue_id` in `{sc_id}` in exact order:
- Use authentic 2D cinema language:
  1. Multi-angle layout plates (`stage_plate`: wide master, `*_low_*` power angle, `*_reverse_*` 180-deg reverse angle, `*_close_*` architectural detail).
  2. 5 Shot Grammars (`ESTABLISHING_WIDE`, `TWO_SHOT_STAGING`, `OTS_REVERSE` with `ots_actor` + `ots_side`, `PORTRAIT_CU` dedicated bokeh close-up, `INSERT_ECU` with `svg: "shots/<id>.svg"`).
  3. 1-cue-to-2-shots visual montage (`shots: [{{weight: 0.55, ...}}, {{weight: 0.45, ...}}]`) on dramatic turns so the camera cuts dynamically while narration/dialogue flows seamlessly!
  4. Silent cinema breathing beats (`pause_before: 1.5..2.4` + `pause_shot: {{...}}`) at scene openings or high-tension pauses (e.g., mirror pulse, drawing blade with `bgm_mute: true`).
  5. Anti-Ken-Burns camera discipline: >=50% static tripod (`cam: "locked"`) or pure pan/tilt (`cam_keyframes` with constant `scale`); reserve zoom push-in strictly for climax emotional turns!
  6. Expressive FACS acting (`expr`: `gentle`/`joyful`/`haughty`/`shock`/`furious`/`solemn`/`troubled`/`conflicted`/`tearful`, `gaze`: `left`/`right`/`up`/`down`/`center`) + Foot-Locked actions + color `grade` (`winter_cool`, `winter_warm`, `golden_bloom`, `gothic_violet`, `emerald_mirror`, `crimson_rage`, `moonlit_teal`).
Return `{sc_out}` via `finish`.""",
            schema={"type": "string"},
            role=f"Dept 2 路 {sc_id} Visual Director [Tier 1]",
            model=TIER1_MODEL,
        )
        return sc_out

    scene_files = await parallel(target_scenes, direct_scene)
    merged_choreo = []
    req_plates = []
    for sf in scene_files:
        part = json.load(open(sf, encoding="utf-8"))
        merged_choreo.extend(part.get("cue_choreography", []))
        req_plates.extend(part.get("required_plates", []))

    visual_doc = {
        "schema": "cinevec.visual-choreography/v1",
        "project": spine.get("project", SLUG),
        "cue_choreography": merged_choreo,
    }
    json.dump(visual_doc, open(choreo_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)

    # Compile & validate Dual-Track Director Plan (auto-fix via Tier 1 if any gate threshold misses)
    comp_proc = subprocess.run(["node", STUDIO_CLI, "compile-visual", PROD_DIR], capture_output=True, text=True, check=False)
    if comp_proc.returncode != 0:
        await agent(
            f"""`compile-visual` reported gate violations on `{choreo_path}`:
{comp_proc.stderr or comp_proc.stdout}
Adjust ONLY visual shot properties in `{choreo_path}` (e.g., B-Roll ratio 20%..38%, static tripod ratio <=55%, multi-angle `stage_plate` diversity, FACS `expr` diversity) and re-run:
`node "{STUDIO_CLI}" compile-visual "{PROD_DIR}"` until BOTH Director Gate and DualTrack Gate PASS.
Return `{plan_path}` via `finish`.""",
            schema={"type": "string"},
            role="Dept 2 路 Visual Pacing Finisher [Tier 1]",
            model=TIER1_MODEL,
        )

    # Series Asset Flywheel Sync + Delta Multi-Angle Plate Detection (0 LLM)
    if SERIES_DIR and EPISODE_ID:
        subprocess.run(["node", STUDIO_CLI, "series-sync", SERIES_DIR, "--ep", EPISODE_ID], check=False)

    plan = json.load(open(plan_path, encoding="utf-8"))
    needed_plates = list(dict.fromkeys(
        [s.get("stage_plate") or s.get("stage_id") for s in plan.get("shots", []) if (s.get("stage_plate") or s.get("stage_id"))]
    ))
    missing_plates = [
        p for p in needed_plates
        if not os.path.exists(os.path.join(PROD_DIR, "stages", f"{p}.svg"))
    ][:4]

    # Dept 3: Multi-Angle Location Layout Artists (Tier 2 路 Neon Medium 鈥?paints ONLY missing delta plates!)
    if missing_plates:
        phase(f"3 路 澶氭満浣嶅満鏅編鏈儴闂?[Tier 2 Neon Medium]锛堝苟琛岀簿缁樻柊澧炴満浣嶅簳鏉? {', '.join(missing_plates)}锛?)

        async def paint_plate(plate_id):
            return await agent(
                f"""You are a 2D Multi-Angle Layout Background Artist for "{TITLE}".
Read `{cfg_path}` and `{plan_path}`.
Paint a rich 1280x720 pure-SVG background layout plate to `{PROD_DIR}\\stages\\{plate_id}.svg` matching its camera perspective (`*_low_*` = dramatic upward perspective; `*_reverse_*` = 180-deg opposite axis looking back; `*_close_*` = architectural detail).
- NEVER draw human characters inside stage SVGs!
- Use rich `<path>` geometry and soft `<linearGradient>`/`<radialGradient>` atmospheric lighting (ZERO corner text/HUD).
Return `{PROD_DIR}\\stages\\{plate_id}.svg` via `finish`.""",
                schema={"type": "string"},
                role=f"Dept 3 路 Layout Artist ({plate_id}) [Tier 2]",
                model=TIER2_MODEL,
            )

        await parallel(missing_plates, paint_plate)

    # Mandatory Interactive Asset Review Pause Gate (Tier 3 路 Helium Medium)
    approval_fp = os.path.join(PROD_DIR, "ASSET_APPROVAL.json")
    file_approved = False
    if os.path.exists(approval_fp):
        try:
            file_approved = json.load(open(approval_fp, encoding="utf-8")).get("status") == "APPROVED"
        except Exception:
            file_approved = False
    if not (args.get("approved_assets", False) or file_approved):
        phase("3.5 路 绱犳潗瀹℃牳鏆傚仠鐐?[Tier 3 Helium Medium]锛堢瓑寰呭婕旂‘璁や汉鐗╀笌澶氭満浣嶅満鏅級")
        review_html = await agent(
            f"""Build the Interactive Asset Review Gallery for "{TITLE}" by running:
`node "{STUDIO_CLI}" asset-review "{PROD_DIR}"`
Return the generated `asset_review.html` path via `finish`.""",
            schema={"type": "string"},
            role="Asset Review Builder [Tier 3]",
            model=TIER3_MODEL,
        )
        return {"status": "WAITING_FOR_ASSET_APPROVAL", "review_html": review_html, "prod_dir": PROD_DIR}

    if SERIES_DIR and EPISODE_ID:
        subprocess.run(["node", STUDIO_CLI, "series-promote", SERIES_DIR, "--ep", EPISODE_ID, "--force"], check=False)
        subprocess.run(["node", STUDIO_CLI, "series-dashboard", SERIES_DIR], check=False)

    # Dept 4: Built-in DirectorShell Entry, Contact Sheet & Independent Critic QA (Tier 2 路 Neon Medium)
    phase("4 路 寮曟搸鑷甫 DirectorShell 鎬昏 + 鍒嗛暅瀹＄墖鏉?+ 鍙岃建鍒堕棬绂佺粓瀹?[Tier 2 Neon Medium]")
    qa = await agent(
        f"""You are the Independent Critic & Finishing QA Engineer.
Run ONLY official `@cinevec/engine` CLI commands (ZERO ad-hoc scripts, ZERO MP4 export):
1. `node "{STUDIO_CLI}" director-entry "{PROD_DIR}"`
2. `node "{STUDIO_CLI}" contact-sheet "{PROD_DIR}"`
3. `node "{STUDIO_CLI}" audit "{PROD_DIR}"`
4. `node "{STUDIO_CLI}" check "{PROD_DIR}"`
Return {{ entry, passed, summary, issues }} via `finish`.""",
        schema={
            "type": "object",
            "properties": {
                "entry": {"type": "string"},
                "passed": {"type": "boolean"},
                "summary": {"type": "string"},
                "issues": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["entry", "passed", "summary", "issues"],
        },
        role="Dept 4 路 DirectorShell & Critic QA [Tier 2]",
        model=TIER2_MODEL,
    )
    log("Total workflow tokens:", tokens_used(scope)["total_tokens"])
    return qa


result = await with_budget(run_studio_act, max_agents=9, max_seconds=900)
print(json.dumps(result, ensure_ascii=False, indent=2))

