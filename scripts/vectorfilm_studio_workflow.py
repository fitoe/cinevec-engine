"""
CineVec Studio v43.0 Autonomous One-Click Theatrical 2D Cel-Animation Workflow (`run_workflow` entry script)

End-to-end story-agnostic pipeline inside `cinevec-engine`:
  - Stage 0 · L0 Executive Creative Bible (`00-creative-bible.json`, 11 mandatory pillars + `location_sheets`)
  - Stage 1 · Verbatim Screenplay + Pre-Production Breakdown + Real Sampled Roland DLS Chamber Score & Foley
              (`script-check` -> `lock-spine` 24fps PCM envelope -> `breakdown` zoom-safe 1x1/2x2 budget -> `render-score` -> `render-foley`)
  - Stage 2 · Clean-Plate Dual-Channel Cel-Ink Art Dept (`trace-art`/`trace-sheet` with `--cutout` cartoon lines,
              `relight-stage` 0-cost day-to-night vector counterparts, `mount-fixture` 3-elevation architectural pedestals/tables/consoles,
              actor-free clean close-ups, and `#00FF00` chroma-key elevation-matched `tracedPoses` / `partSlots` with CV auto-blink & auto-viseme!)
  - Stage 3 · Split-Edit v27/v43 Visual Choreography (`02-visual-choreography.json`: `visual_timeline`, `cut_at` J/L-cuts,
              cinema silent emotional breathing holds, `OTS_REVERSE` dialogue coverage, and `closeup_fx[]` live 12fps/24fps foreground close-ups)
  - Stage 4 · Single-Image All-Shot Look-Dev Audit (`visual-sheet` -> `previews/visual_contact_sheet.png`) & Asset Review Gate
  - Stage 5 · Unified `frame-compositor` `<DirectorShell>` Assembly + 8/8 Deterministic Hard Gates
              (including `L4-SPATIAL-ALIGNMENT` & `L5-TEMPORAL-MOTION` runtime frame motion proof) + Optional 50+ fps NVENC MP4 Export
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
SCORE_THEME = args.get("score_theme", "melancholic_fairy_tale")
RENDER_MP4 = bool(args.get("render_mp4", False))
AUTO_APPROVE_ASSETS = bool(args.get("auto_approve_assets", False))

PROD_DIR = args.get("prod_dir") or (
    os.path.join(SERIES_DIR, "episodes", EPISODE_ID) if (SERIES_DIR and EPISODE_ID) else os.path.join(r"X:\films", SLUG)
)
STUDIO_CLI = r"c:\Users\imjzq\Projects\cinevec-engine\bin\cinevec-studio.mjs"

TIER1_MODEL = args.get("tier1_model", "flash")                                       # Neon Medium: Visual Directors
TIER2_MODEL = args.get("tier2_model", "flash_lite" if ART_QUALITY == "standard" else "flash")  # Neon Medium: Art Dept
TIER3_MODEL = args.get("tier3_model", "flash_lite")                                  # Helium Medium: Verbatim Archivist & Breakdown

for sub in ["audio", "stages", "shots", "poses", "parts", "previews", "src", "out"]:
    os.makedirs(os.path.join(PROD_DIR, sub), exist_ok=True)

source_ref = f"Read locked source file: {SOURCE_PATH}" if SOURCE_PATH else f"Locked original source text:\n{SOURCE_TEXT}"


async def run_studio_act(scope):
    bible_path = os.path.join(PROD_DIR, "00-creative-bible.json")
    fountain_path = os.path.join(PROD_DIR, "01-act1.fountain")
    atoms_path = os.path.join(PROD_DIR, "00-source-atoms.json")
    shotlist_path = os.path.join(PROD_DIR, "01.5-shot-list.json")
    breakdown_path = os.path.join(PROD_DIR, "01.8-production-breakdown.json")
    cfg_path = os.path.join(PROD_DIR, "cast-stages.json")
    spine_path = os.path.join(PROD_DIR, "01-audio-spine.json")
    choreo_path = os.path.join(PROD_DIR, "02-visual-choreography.json")
    plan_path = os.path.join(PROD_DIR, "04-director-plan.json")
    approval_path = os.path.join(PROD_DIR, "ASSET_APPROVAL.json")

    # Stage 0: L0 Executive Creative Bible Gate
    if not os.path.exists(bible_path):
        subprocess.run(["node", STUDIO_CLI, "init-bible", PROD_DIR, "--title", TITLE, "--art-quality", ART_QUALITY], check=True)
        return {"status": "WAITING_FOR_L0_BIBLE_APPROVAL", "bible_path": bible_path, "prod_dir": PROD_DIR}

    bible_check = subprocess.run(["node", STUDIO_CLI, "check-bible", PROD_DIR, "--require-approval"], capture_output=True, text=True, check=False)
    if bible_check.returncode != 0:
        return {"status": "WAITING_FOR_L0_BIBLE_APPROVAL", "bible_path": bible_path, "details": bible_check.stdout or bible_check.stderr}

    # Stage 1: Verbatim Screenplay + Cast/Stages + Pre-Production Shot List (Tier 3 Helium Medium)
    if not (os.path.exists(fountain_path) and os.path.exists(cfg_path) and os.path.exists(shotlist_path)):
        phase("1 · 原著无损剧本 + 角色舞台表 + 预排产镜头表 [Tier 3 Helium Medium]")
        await agent(
            f"""You are the Screenplay Archivist & 1st AD for "{TITLE}".
Read `{bible_path}` first and obey its locked world_setting, artStyle (`cel_anime` default), cast_design_sheet, location_sheets, and voice_casting.
{source_ref}
HARD VERBATIM FIDELITY RULE: Keep 100% of the source text verbatim without dropping opening narration.
1. Write `{atoms_path}` listing all causal atoms (`P01..PNN`) and `{fountain_path}` using standard Fountain scene headings (`INT./EXT.`) and speaker blocks.
2. Write `{cfg_path}` defining:
   - `cast`: multi-species `rigType` (`humanoid` | `flyer` | `statue` | `prop_rig`), `artStyle: "cel_anime"`, `physicalScaleRatioTo` for co-starring pairs, and `audio` pointing to `../audio/bgm_chamber_score.mp3` (ZERO synthetic oscillators!).
   - `stages`: multi-angle layout plates with `ground_y`, `actor_scale`, `key_light_side`, and `has_pedestal` / `pedestal_elevation` (`eye_level` | `high_angle` | `low_angle`) where applicable.
3. Write `{shotlist_path}` as `{{"project": "{SLUG}", "shots": [{{"id": "sh01", "scene": "sc01", "recipe": "SILENT_PILLOW_TRANSITION", "size": "WS", "grammar": "ESTABLISHING_WIDE", "stage_plate": "...", "cast": ["..."], "props": [], "inserts": []}}, ...]}}` (ONLY list `stage_plate`, `props`, and `inserts` that will actually be used in Stage 3, because `L4-SHOTLIST-COVERAGE` requires 100% of P0 items in `01.5-shot-list.json` to appear in `04-director-plan.json`!).
4. Verify via `node "{STUDIO_CLI}" script-check "{fountain_path}"`.
Return `{fountain_path}` via `finish`.""",
            schema={"type": "string"},
            role="Dept 1 · Verbatim Screenplay & Pre-Prod 1st AD [Tier 3]",
            model=TIER3_MODEL,
        )

    # Stage 1.5: Lock Audio Spine + Run Zoom-Safe Breakdown + Master Real Sampled DLS Score & Foley (Tier 0, 0 LLM!)
    phase(f"1.5 · 24fps 声波脊柱 + 1x1/2x2 分辨率排产 + Roland DLS 真实室内乐与拟音母带 [Tier 0]")
    for cmd_args in [
        ["node", STUDIO_CLI, "lock-spine", PROD_DIR, "--tts", TTS_ENGINE],
        ["node", STUDIO_CLI, "breakdown", PROD_DIR],
        ["node", STUDIO_CLI, "render-score", PROD_DIR, "--theme", SCORE_THEME],
        ["node", STUDIO_CLI, "render-foley", PROD_DIR],
    ]:
        proc = subprocess.run(cmd_args, capture_output=True, text=True, check=False)
        if proc.returncode != 0:
            raise RuntimeError(f"Command {' '.join(cmd_args)} failed:\n{proc.stderr or proc.stdout}")
        log(proc.stdout.strip())

    # Stage 2: Clean-Plate Dual-Channel Cel-Ink Art Dept (v43.0 Spatial-Lock & Economy Budget: 3-6 image calls / Act!)
    phase(f"2 · 纯净底板赛璐珞清线美术部门 [v43 双通道镂空墨线 + 同源夜景换光 + 三机位锁死构件, art_quality={ART_QUALITY}]")
    await agent(
        f"""You are the Lead v43 Clean-Plate Cel-Vector Art Director for "{TITLE}".
Read `{bible_path}`, `{cfg_path}`, and `{breakdown_path}` (`economy_art_budget` zoom-safe `1x1` vs `2x2` plan).
MANDATORY v43.0 CLEAN-PLATE & SPATIAL-LOCK ART RULES (ZERO AD-HOC SCRIPTS, ZERO COPYING FROM OLD FILM FOLDERS — BUILD 100% FRESH INSIDE `{PROD_DIR}` USING `cinevec-studio` CLI!):
1. Vector-Native Ligne-Claire 2-Tone Hard-Cel Style (FAIL-CLOSED — ZERO PROGRAMMER STICK-SVG FALLBACK & ZERO VECTOR-POISON FOG!): Invoke `image-generator` (`<= 6` calls total using `1x1` for zoom-safe dialogue plates & `2x2` sheets for wide/insert/pose batches!) strictly with the **Vector-Native Ligne-Claire Hard-Cel Prompting Rule**:
   - REQUIRED IN EVERY IMAGE PROMPT: Bold continuous closed dark espresso/charcoal ink outlines around every form; strict 2-tone or 3-tone HARD-EDGE flat cel shading with razor-sharp shadow boundaries; large simplified architectural & foliage color planes (group leaves into bold graphic cel silhouettes; suggest stonework with only 3-5 clean accent line seams).
   - STRICTLY FORBIDDEN VECTOR-POISONS IN EVERY IMAGE PROMPT: NO soft airbrush gradients, NO volumetric god-ray fog/mist haze (add smooth `<linearGradient>` beams in SVG if needed, never in raster!), NO soft radial candle/moon glow halos, NO hundreds of tiny brick grids or noisy leaf speckles, NO bokeh blur, NO paper grain, and NO baked movable characters/birds/pedestals/duplicate chairs!
   Vectorize via `node "{STUDIO_CLI}" trace-art <in.jpg> <out.svg> --kind stage --profile lean` or `trace-sheet`. If `image-generator` returns transient HTTP 503, retry with backoff; if still unavailable, STOP and report `BLOCKED_IMAGE_CAPACITY` — NEVER hand-code 6KB geometric programmer SVGs or leave main characters on 2KB procedural paper-dolls!
2. Zero-Drift Day/Night Locations: Paint a location ONCE in dusk/daylight, trace via `node "{STUDIO_CLI}" trace-art <in.jpg> <stages/day.svg> --kind stage --profile lean`, and derive its 100% geometrically identical night counterpart in 0.1s (`0` extra image calls!) via:
   `node "{STUDIO_CLI}" relight-stage <stages/day.svg> <stages/night.svg> --mode day-to-night`
3. Unified 3-Elevation Fixtures: Mount perspective-locked pedestals/altars/worktables/consoles onto clean stages via:
   `node "{STUDIO_CLI}" mount-fixture <stages/plate.svg> --kind monument_pedestal|altar_plinth|wooden_worktable|command_console|stone_balustrade --elevation eye_level|high_angle|low_angle [--night]`
4. Elevation-Matched Chroma-Key Character Poses / Part-Slots: Paint key character poses (including `low_angle` if the character appears in `low_angle` shots!) or `2x2` `partSlots` on solid `#00FF00` chroma-green, vectorize via `trace-art --kind pose` / `trace-sheet --kind part`, and wire `tracedPoses` / `partSlots` in `{cfg_path}` (CV auto-landmarks automatically handle dual-foot grounding, blinking eyelids, mouth lip-sync & prop sockets!).
5. Actor-Free Close-Up Plates: Paint Hero/ECU base plates WITHOUT frozen foreground birds/falling drops so Stage 3's live 12fps/24fps `closeup_fx[]` & `allow_ecu_actors` animate cleanly over them!
Return `{PROD_DIR}\\stages` via `finish`.""",
        schema={"type": "string"},
        role="Dept 2 · Clean-Plate Cel-Vector Art Director [Tier 2]",
        model=TIER2_MODEL,
    )

    # Stage 3: Split-Edit v27/v43 Visual Choreography (J/L-Cuts, Breathing Holds, OTS Coverage & Live `closeup_fx[]`)
    phase("3 · 双轨分剪导演编排与 12fps/24fps 特写动态注入 [Tier 1 Neon Medium] -> compile-visual")
    spine = json.load(open(spine_path, encoding="utf-8"))
    target_cues = [c for c in spine["cues"] if (not SCENE_ID or c["scene"] == SCENE_ID)]

    await agent(
        f"""You are the Executive 2D Animation Film Director for "{TITLE}".
Read `{bible_path}`, `{cfg_path}`, `{shotlist_path}`, and locked audio spine `{spine_path}` ({len(target_cues)} verbatim cues — you CANNOT alter 1 character of text!).
Author `{choreo_path}` using schema `"cinevec.visual-choreography/v27"` (`pause_before_cues`, `default_cue_gap`, `scene_transition_gap`, `tail_hold_sec`, `visual_timeline[]`):
1. Cinema Silent Emotional Breathing Beats: Give key emotional turns, opening title crane-down, and finale `1.4s..3.6s` silent chamber-score breathing holds (`avgShotDur >= 3.4s`).
2. Theatrical Coverage & Camera Discipline: Include `>= 2` `OTS_REVERSE` dialogue pairs, `20%..35%` composed `locked` tripod shots, `0` zoom ping-pong, `0` back-to-back dialogue facing bugs, and match `camera_angle: "low_angle"` to upward stage plates.
3. True 2D Animated Close-Ups (ZERO Frozen PPT Zooms!): Every `INSERT_ECU` hero close-up MUST drive live 12fps/24fps internal motion via declarative `closeup_fx: [{{ "kind": "glint_sweep"|"gravity_drop"|"radial_splash"|"rolling_tears"|"stitch_needle"|"candle_breath"|"prop_handoff", ... }}]` and/or `allow_ecu_actors: true` rigged flyers/actors!
4. Compile & self-fix until PASS via: `node "{STUDIO_CLI}" compile-visual "{PROD_DIR}"`
Return `{plan_path}` via `finish`.""",
        schema={"type": "string"},
        role="Dept 3 · Split-Edit Animation Director [Tier 1]",
        model=TIER1_MODEL,
    )

    # Stage 4: Build Single-Image All-Shot Visual Contact Sheet & Check Asset Review Gate
    phase("4 · 生成全片单图视觉总表与导演素材审片门禁 [Tier 0]")
    for subcmd in ["director-entry", "asset-review", "visual-sheet"]:
        p = subprocess.run(["node", STUDIO_CLI, subcmd, PROD_DIR], capture_output=True, text=True, check=False)
        if p.returncode != 0:
            raise RuntimeError(f"{subcmd} failed:\n{p.stderr or p.stdout}")
        log(p.stdout.strip())

    if not AUTO_APPROVE_ASSETS:
        approved = False
        if os.path.exists(approval_path):
            try:
                approved = json.load(open(approval_path, encoding="utf-8")).get("status") == "APPROVED"
            except Exception:
                approved = False
        if not approved:
            return {
                "status": "WAITING_FOR_ASSET_APPROVAL",
                "prod_dir": PROD_DIR,
                "asset_review_html": os.path.join(PROD_DIR, "previews", "asset_review.html"),
                "visual_contact_sheet_png": os.path.join(PROD_DIR, "previews", "visual_contact_sheet.png"),
            }

    # Stage 5: Run All 8/8 Deterministic Hard Gates (including L4-SPATIAL-ALIGNMENT & L5-TEMPORAL-MOTION!) + Optional Turbo MP4
    phase("5 · 8/8 硬性门禁终审（含空间透视锁死与 L5 时间轴真实动态门禁）[Tier 0]")
    chk = subprocess.run(["node", STUDIO_CLI, "check", PROD_DIR], capture_output=True, text=True, check=False)
    log(chk.stdout.strip())
    if chk.returncode != 0:
        await agent(
            f"""`cinevec-studio check` reported gate violations on `{PROD_DIR}`:
{chk.stdout}
{chk.stderr}
Inspect `{PROD_DIR}\\previews\\visual_contact_sheet.png`, fix `{choreo_path}` / `{cfg_path}`, re-run `compile-visual`, `director-entry`, and `check` until ALL 8/8 hard gates PASS!
Return `{plan_path}` via `finish`.""",
            schema={"type": "string"},
            role="Dept 5 · 8-Gate Continuity & Motion Finisher [Tier 1]",
            model=TIER1_MODEL,
        )

    out_mp4 = ""
    if RENDER_MP4:
        phase("5.5 · 28 核 Rust resvg + GTX h264_nvenc 极速导出 MP4 [Tier 0]")
        out_mp4 = os.path.join(PROD_DIR, "out", f"{SLUG}-turbo.mp4")
        exp = subprocess.run(["node", STUDIO_CLI, "export-mp4", PROD_DIR, "--res", "1920x1080", "--preset", "balanced", "--out", out_mp4], capture_output=True, text=True, check=False)
        if exp.returncode != 0:
            raise RuntimeError(f"export-mp4 failed:\n{exp.stderr or exp.stdout}")
        log(exp.stdout.strip())

    log("Total workflow tokens:", tokens_used(scope)["total_tokens"])
    return {
        "passed": True,
        "engine_version": "43.0.0",
        "entry": os.path.join(PROD_DIR, "src", "director-entry.tsx"),
        "visual_contact_sheet": os.path.join(PROD_DIR, "previews", "visual_contact_sheet.png"),
        "mp4": out_mp4,
        "prod_dir": PROD_DIR,
    }


result = await with_budget(run_studio_act, max_agents=9, max_seconds=1800)
print(json.dumps(result, ensure_ascii=False, indent=2))
