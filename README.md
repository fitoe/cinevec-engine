# @cinevec/engine

**一体化院线级纯矢量动画电影引擎与制片工作台（v38.0 Cloud-Lean Hybrid Cel-Vector Monorepo）**

将 **`@cinevec/engine`（L0 11 维总导演圣经 + 双轨分剪 NLE + 2.5D 接触锁焦多平面摄影机 + 多物种 OTS 正反打 + 14 轴事实门禁）** 与 **`vectorfilm`（Rust `VisionCortex VTracer` 高精度图像纯矢量化）** 深度合龙，并内置真实采样声学室内乐配乐引擎与单图全片 40 镜视觉总表自检闭环。

---

## 极简架构

```text
cinevec-engine     → 主力仓库（核心引擎 / CLI / 平涂减路径 VTracer & 4合1 切图 / 骨骼部件插槽 / 真实采样室内乐 / 审片导出宿主 / 37 套测试）
X:\films\<slug>\   → 影片产物盘（与代码仓彻底解耦：总纲 / 剧本 / 纯矢量舞台与原画姿态 / 语音与室内乐 / 成片）
vectorfilm         → 独立 Rust VisionCortex VTracer 高清图像矢量化与 VF02 .vf 底层运行时
```

## 核心能力（v38.0 默认省流高画质混合标准）

1. **平涂赛璐璐减路径 VTracer + 4合1 九宫格切分 + 外部矢量库按需加载（`vtracer-bridge.mjs`，v38.0）**
   - **路径与体积暴降 92%+**：内置 `FFmpeg` 零抖动 K-Means 赛璐璐锁色 + 共线三次贝塞尔转直线 + Ramer-Douglas-Peucker 亚像素抽稀（`optimizeSvgPathD`），单张 `1280x720` 舞台压缩至 **`70~115 KB`（仅 `70~110` 条干净曲线）**，同时支持 `preserveAccents: true` 保护极小高饱和宝石细节（如蓝宝石眼眸）；
   - **云端生图消耗立减 80%+（每幕仅需 `3~5` 次生图）**：`cinevec-studio trace-sheet` 支持将 1 张 `2×2`（4合1）或 `3×2`（6合1）平涂合图自动去边框并独立锁色切分为 4~6 张纯矢量 SVG；
   - **外部异步矢量资产包（`previews/vector-asset-bank.json`）**：SVG 全面移出 TSX 源码并 `<defs><use>` 单例池化，`director-entry.tsx` 从 `33 MB` 降至 **`~60 KB`**（`esbuild` 150ms 极速热编译，离线 HTML5 与 BT.709 MP4 导出自动无缝内联/重写）。
2. **手绘部件挂程序化骨骼（`partSlots`）+ 原画关键帧叠化 + 5 元音真实口型（`flat-vector-runtime.mjs`）**
   - 支持用 **1 张 `2×2` 绿幕拆件合图**生成角色的精致头饰/发型（`headgear`）、刺绣躯干（`torso`）、裙摆/风衣（`skirt` / `cape`）与手持道具（`prop`），直接挂载到 **0 Token、2KB 程序化生物力学骨骼**上，跨 50 集永久复用走路、奔跑、转身、眨眼与 5 元音口型（`closed / ah / oh / ee / fv`），亦支持关键高光镜头的 `tracedPoses` 原画叠化。
3. **Z=0 接触锁焦 2.5D 多平面摄影机、三分法视线留白与多物种 OTS 正反打（v35–v36）**
   - 3 层视差平面（`data-layer="sky"` 0.62x 远景、`Z=0` 角色与接触家具同层锁焦防特写脱节、`data-parallax="near"` 1.32x 近景遮挡）；
   - `OTS_REVERSE` 支持人类、仰拍飞鸟羽翼前景、俯拍高柱雕像金肩剑柄前景的不对称正反打，并由 `computeActorEyeWorldPos` 自动校准特写三分法视线留白与倾听者微反应（`listenLevel`）。
4. **真实采样声学室内乐配乐引擎（`acoustic-score-renderer.mjs`，v37.0）**
   - 严禁正弦波/白噪声合成假音效；直接提取真实录音级 Roland 16-bit PCM 多采样声学乐器波形（三角钢琴、竖琴、大提琴、长笛、合唱团），按总纲情绪主题自动编曲混响渲染立体声配乐，并与台词自动平滑闪避（`-9 dB` Ducking）。
5. **单图全片缩略总表 1 图视觉自审闭环（`visual-contact-sheet.mjs`，v37.0）**
   - `cinevec-studio visual-sheet <prodDir>` 将全幕所有镜头（如 40 镜）中点画面一次性光栅化拼接为**单张高清总表 `previews/visual_contact_sheet.png`**，仅需 1 次读图即可完成全片风格统一性、比例与构图核验（0 浏览器截图子智能体开销）。
6. **L0 11 维总导演圣经与 6 道硬性门禁（`creative-bible.mjs` & `fact-check-engine.mjs`）**
   - 覆盖 `L0-CREATIVE-BIBLE`、`L4-DIRECTOR`、`L4-SHOTLIST-COVERAGE`、`L4-DUAL-TRACK`、`L4-AUDIO-PATHS` 与 14 项物理/摄影机纪律校验的 `L4-FACT-CHECK`。

## 常用 CLI 命令

```powershell
# Stage 0 · 总导演创作总纲
node bin/cinevec-studio.mjs init-bible <prodDir> --title "<片名>"
node bin/cinevec-studio.mjs check-bible <prodDir>
node bin/cinevec-studio.mjs approve-bible <prodDir>

# Stage 1 · 剧本校验 -> 24fps 声波脊柱 -> 资产拆解 -> 真实采样室内乐配乐
node bin/cinevec-studio.mjs script-check <01-act.fountain>
node bin/cinevec-studio.mjs lock-spine <prodDir> --tts edge
node bin/cinevec-studio.mjs breakdown <prodDir>
node bin/cinevec-studio.mjs render-score <prodDir> --theme melancholic_fairy_tale

# Stage 2 · 双档原画纯矢量化（默认 v38 --profile lean 省流减路径；可选 v37 --profile high_craft 高精全彩水彩）
node bin/cinevec-studio.mjs trace-sheet <quad_sheet.jpg> --cols 2 --rows 2 --kind hero --out-dir <shots/>
node bin/cinevec-studio.mjs trace-sheet <char_parts_2x2.jpg> --cols 2 --rows 2 --kind part --out-dir <parts/>
node bin/cinevec-studio.mjs trace-art <in.jpg> <stages/plate.svg> --kind stage --profile lean
node bin/cinevec-studio.mjs trace-art <in.jpg> <stages/plate.svg> --kind stage --profile high_craft

# Stage 3-5 · 编译分镜 -> 审片台入口 -> 6/6 硬门禁 -> 单图全片视觉总表自检
node bin/cinevec-studio.mjs compile-visual <prodDir>
node bin/cinevec-studio.mjs director-entry <prodDir>
node bin/cinevec-studio.mjs check <prodDir>
node bin/cinevec-studio.mjs visual-sheet <prodDir>

# 自托管 <DirectorShell> 审片与 BT.709 MP4 导出服务
node bin/cinevec-preview.mjs --entry <director-entry.tsx> --port 7884 --public <previewsDir>
```

## 运行测试

```powershell
npm test   # 37 套确定性不变量与门禁测试全绿
```
