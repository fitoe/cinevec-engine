# @cinevec/engine

**纯矢量电影动画核心引擎**（`2D Flat-Vector` + `Dual-Track Split-Edit NLE` + `12-Axis Fact-Check` + `Pre-Production Breakdown` + `<DirectorShell>` 审片台）。

---

## 在整个生态中的定位

```text
vectorfilm-works   → 制片大脑（故事圣经 / 分场剧本 / 长篇切分）
cinevec-engine     → 核心引擎（角色骨骼 / 镜头语法 / 硬门禁 / 资产拆解 / 审片与导出 CLI）
cinevec-remotion   → Remotion 制片工作台（依赖 @cinevec/engine，负责预览、合成与渲染）
vectorfilm         → VF02 纯矢量格式与 Rust 播放器运行时
```

## 核心能力（v30）

1. **双轨音画解耦（`dual-track-spine.mjs`）**
   - **Track 1**：`lock-spine` 基于锁定的 `.fountain` 原文生成不可变语音脊柱 `01-audio-spine.json`（`<=26` 字字幕切分、`verbatim_hash` 原文校验、真实 `edge-tts` / 本地 `CosyVoice` 时长探测）。
   - **Track 2**：`compile-visual` 支持自由跨句 **J-Cut / L-Cut 分轨剪辑**（`visual_timeline[]`）、镜内多拍微表演 `acting_beats[]`（自动 `0.18s Eye Lead`）、真实 24fps 波形口型同步与零打滑锁足位移。
2. **筹备层资产拆解与镜头配方（`preprod-breakdown.mjs`，v30）**
   - 集成开源 **`fountain-js`** 解析剧本结构；
   - 借鉴 **Kitsu Casting Matrix** 模型自动比对 `01.5-shot-list.json` 与本地资产库，输出 `REUSE` / `DELTA_P0` / `DELTA_P1`；
   - 内置 8 套电影镜头配方（`WINDOW_DOORWAY_STANDOFF`、`SECRET_CHAMBER_PLOT`、`CHASE_MULTIPLANE`、`HERO_COLLAPSE_REVEAL`、`AWAKENING_TENDER`、`MIRROR_JUDGMENT`、`ENSEMBLE_FINALE`、`SILENT_PILLOW_TRANSITION`）；
   - `L4-SHOTLIST-COVERAGE` 门禁确保承诺的 P0 机位、道具与高光作画卡 100% 落地。
3. **12 轴物理世界事实核对门禁（`fact-check-engine.mjs`）**
   - 自动拦截室内雨雪穿帮（`FACT-WEATHER-INT`）、坐姿/站姿穿帮与跨镜瞬移（`FACT-POSTURE` / `FACT-POSTURE-CONTINUITY`）、发型/头饰缺失（`FACT-ANATOMY`）、道具比例失真（`FACT-PROP-SCALE`）、口型角色错配（`FACT-LIPSYNC`）、原地滑步/慢动作（`FACT-LOCOMOTION`，含 `walk >= 45px/s`、`run >= 100px/s`）、对着镜头乱挥手（`FACT-FOURTH-WALL`）、跳剪（`FACT-JUMP-CUT`）。
4. **声明式角色骨骼与 8 种电影镜头语法**
   - `flat-vector-runtime.mjs`：4 视角 × 15+ 动作 × 8 种表情 × 手持道具挂点（`embroidery`、`baby_bundle`、`heart_box`、`dagger`、`lantern`、`apple`、`poison_comb`）。
   - `shot-grammar-engine.mjs`：`ESTABLISHING_WIDE`、`TWO_SHOT_STAGING`、`OTS_REVERSE`、`PORTRAIT_CU`（实景景深为主）、`INSERT_ECU`、`EYES_ECU`、`MIRROR_POV`、`SILHOUETTE_BACKLIGHT`。
5. **内置 `<DirectorShell>` 审片台与导出服务（`cinevec-preview`）**
   - 支持单幕/全片连播切换、帧级拖动与本地媒体流；
   - 支持 **3 档 MP4 导出预设**（`fast` / `balanced` / `ultra`，强制锁定 `BT.709` + `yuv420p` 不发灰，开启 `--gl=angle` + `--concurrency=75%`）；
   - 支持 **`/api/export-cancel`** 一键取消导出并清理临时文件。
6. **省 Token 分层路由（`studio-model-tiers.mjs`）**
   - 默认 **方案 A（0 Carbon）**：原著格式化/胶水用 `Helium Medium`，分镜导演与美术用 `Neon Medium`，编译与门禁为 **Tier 0 确定性脚本（0 LLM）**；按需可通过 `CINEVEC_MODEL_TIER1` 升配 `Carbon`。

## 常用 CLI 命令

```powershell
# 查看模型分层路由与镜头配方库
node bin/cinevec-studio.mjs models
node bin/cinevec-studio.mjs recipes

# 剧本校验 -> 锁定语音脊柱 -> 资产拆解矩阵
node bin/cinevec-studio.mjs script-check <01-act.fountain>
node bin/cinevec-studio.mjs lock-spine <prodDir>
node bin/cinevec-studio.mjs breakdown <prodDir>

# 编译分镜 -> 生成审片台入口 -> 全套硬门禁校验
node bin/cinevec-studio.mjs compile-visual <prodDir>
node bin/cinevec-studio.mjs director-entry <prodDir>
node bin/cinevec-studio.mjs contact-sheet <prodDir>
node bin/cinevec-studio.mjs audit <prodDir>
node bin/cinevec-studio.mjs check <prodDir>

# 启动内置 <DirectorShell> 审片与导出服务（默认端口 7879）
node bin/cinevec-preview.mjs --entry <director-entry.tsx> --port 7879 --public <previewsDir>
```

## 运行测试

```powershell
npm test   # 27 套确定性不变量与门禁测试
```
