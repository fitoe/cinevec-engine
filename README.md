# @cinevec/engine

**一体化院线级纯矢量动画电影引擎与制片工作台（v41.0 Spatial-Perspective Lock, Unified Vector Pedestal & CV Auto-Landmarks Monorepo）**

将 **`@cinevec/engine`（L0 11 维总导演圣经 + 双轨分剪 NLE + 2.5D 接触锁焦多平面摄影机 + 多物种 OTS 正反打 + 14 轴事实门禁）** 与 **`vectorfilm`（Rust `VisionCortex VTracer` 高精度图像纯矢量化）** 深度合龙，并内置真实采样声学室内乐配乐引擎与单图全片 40 镜视觉总表自检闭环。

---

## 极简架构

```text
cinevec-engine     → 主力仓库（核心引擎 / CLI / 丝滑镂空清线 VTracer / 唯一锁定多透视底座与昼夜矢量换光 / CV 自动特征与状态道具槽 / 28核NVENC极速导出 / 39 套测试）
X:\films\<slug>\   → 影片产物盘（与代码仓彻底解耦：总纲 / 剧本 / 纯矢量舞台与原画姿态 / 语音与室内乐 / 成片）
vectorfilm         → 独立 Rust VisionCortex VTracer 高清图像矢量化与 VF02 .vf 底层运行时
```

## 核心能力（v39.0 双通道高分墨线+平涂纯矢量与真实声学拟音标准）

1. **双通道“高分墨线 + 平涂色块” VTracer + Nuke 级绿幕去溢色 + 近景防糊 `1×1/2×2` 智能排产（`vtracer-bridge.mjs` & `preprod-breakdown.mjs`，v39.0）**
   - **彻底解决单通道减色的“丢五官/糊细节”痛点**：通道 1 以 `palettegen=stats_mode=diff` 零抖动锁色提取干净平涂色块；通道 2 以 `840px` 高斯差分（DoG）自适应提取 `#1a1110` 手绘深色墨线层（眉眼、鼻唇、手指、针线、砖石刻线毫发毕现），全幕 23 幅纯矢量总计仅 **`~3.48 MB`（比 v37 缩减 88%+，却拥有手绘漫画级锐度）**；
   - **Nuke 级 `#00FF00` 绿幕孔洞剥离与去溢色（`isChromaGreenColor` + `despillChromaGreen`）**：彻底消除手臂与躯干夹角残余绿岛及半透明边缘暗橄榄绿溢色；
   - **近景防糊 `1×1` vs 远景省流 `2×2` 分辨率排产（`computeEconomyArtBudget`）**：被 `CU` / `MCU` / `OTS` 推近 `>1.35x` 的舞台自动升级 `1×1` 满幅精绘，仅大全景拼入 `2×2` 四合一合图（每幕仅需 `3~6` 次生图，节省 80%+ 云端生图消耗）；
   - **外部异步矢量资产包（`previews/vector-asset-bank.json`）**：`director-entry.tsx` 保持 **`~60 KB`**，配合 **28 核 Rust `resvg` + GTX `h264_nvenc` 零浏览器直管极速导出（141 秒成片仅需 ~68 秒，`2.1x` 超实时）**。
2. **手绘部件挂骨骼（`partSlots`）+ 零重影姿态切换 + 24fps 银针金线微表演（`flat-vector-runtime.mjs`，v39.0）**
   - 支持用 **1 张 `2×2` 绿幕拆件合图**生成角色头饰/躯干/裙摆/披风/道具挂载至 **2KB 程序化生物力学骨骼**；
   - `renderTracedPoseActorSvg` 采用**预备下沉缓冲 + `0.14s` 实心核切换（Opaque-Core Pose Swap）**，彻底消灭 `0.55s` 半透明双头重影，并在缝纫拍点实时驱动 **24fps 银针穿刺与金线弧形牵引微运动**。
3. **Z=0 接触锁焦 2.5D 多平面摄影机、三分法视线留白与多物种手绘墨线统一 OTS 正反打（v35–v39）**
   - 3 层视差平面（`data-layer="sky"` 0.62x 远景、`Z=0` 角色与接触家具同层锁焦防特写脱节、`data-parallax="near"` 1.32x 近景遮挡），程序化飞燕统一 `#1a1110` 羽轴手绘墨线质感。
4. **真实录音采样声学室内乐 + Roland DLS 真实拟音库（`acoustic-score-renderer.mjs` & `acoustic-foley-bank.mjs`，v39.0）**
   - **0 正弦波/白噪声合成器**：直接从系统 Roland `gm.dls` 提取真实录音级 16-bit PCM 钢琴、竖琴、大提琴、合唱团配乐，以及真实录制水滴（`BUBLE68A`）、风铃（`WCHIM60A`）、羽刷（`SPUSH60/SPULL60`）、夜风（`WIND_60`）、脚步与木地板拟音（`cinevec-studio render-foley`）。
5. **单图全片缩略总表 1 图视觉自审闭环（`visual-contact-sheet.mjs`，v37.0）**
   - `cinevec-studio visual-sheet <prodDir>` 将全幕所有镜头（如 40 镜）中点画面一次性光栅化拼接为**单张高清总表 `previews/visual_contact_sheet.png`**，仅需 1 次读图即可完成全片风格统一性、比例与构图核验（0 浏览器截图子智能体开销）。
6. **v41.0 空间透视锁死、唯一多机位矢量底座与 CV 自动特征锚点系统（`pose-landmarks.mjs` / `pedestal-and-relight.mjs` / `spatial-alignment-gate.mjs`）**
   - **唯一标准多透视底座（`renderLockedMonumentPedestalSvg`）+ 昼夜同源矢量换光（`relightVectorStageDayToNight`）**：背景严禁自画底座或重复家具；全片共用同一套三机位矢量底座（`eye_level` 台面纵深落脚 / `high_angle` 宽台面 / `low_angle` `Z+1` 前景上檐物理遮靴），黄昏与夜晚共用 100% 同一套矢量街道建筑几何；
   - **多俯仰角透视姿态自动路由与 CV 自动特征提取（`analyzePoseSvgLandmarks`）**：`low_angle` 仰拍镜头自动切换仰视透视角色专姿；矢量化后由代码自动识别左右眼眶下缘（眼泪 0.0px 对齐，原生蓝眼绝不叠画假圆点）、剑柄红宝石精确贝塞尔抠槽（啄取后自动切换暗金空凹槽）、前后双脚掌支撑中心接地线（消除 3/4 站姿悬空感）与双手缝纫捏合点；
   - **7 道硬性门禁（新增 `L4-SPATIAL-ALIGNMENT`）**：覆盖 `L0-CREATIVE-BIBLE`、`L4-DIRECTOR`、`L4-SHOTLIST-COVERAGE`、`L4-DUAL-TRACK`、`L4-AUDIO-PATHS`、`L4-FACT-CHECK` 与 `L4-SPATIAL-ALIGNMENT`（拦截仰视贴平视姿、底座缺失透视档与角色跨镜体量比跳变）。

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
node bin/cinevec-studio.mjs render-foley <prodDir>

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
node bin/cinevec-studio.mjs export-mp4 <prodDir> --res 1920x1080 --preset balanced

# 自托管 <DirectorShell> 审片与 BT.709 MP4 导出服务
node bin/cinevec-preview.mjs --entry <director-entry.tsx> --port 7884 --public <previewsDir>
```

## 运行测试

```powershell
npm test   # 39 套确定性不变量与门禁测试全绿
```
