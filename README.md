# @cinevec/engine

**一体化院线级纯矢量动画电影引擎与制片工作台（v37.0 Unified Theatrical Pure-Vector Monorepo）**

将 **`@cinevec/engine`（L0 11 维总导演圣经 + 双轨分剪 NLE + 2.5D 接触锁焦多平面摄影机 + 多物种 OTS 正反打 + 14 轴事实门禁）** 与 **`vectorfilm`（Rust `VisionCortex VTracer` 高精度图像纯矢量化）** 深度合龙，并内置真实采样声学室内乐配乐引擎与单图全片 40 镜视觉总表自检闭环。

---

## 极简架构

```text
cinevec-engine     → 主力仓库（核心引擎 / CLI / VTracer 桥接 / 真实采样室内乐 / Remotion 审片导出宿主 / 工作流 / 36 套测试）
X:\films\<slug>\   → 影片产物盘（与代码仓彻底解耦：总纲 / 剧本 / 纯矢量舞台与原画姿态 / 语音与室内乐 / 成片）
vectorfilm         → 独立 Rust VisionCortex VTracer 高清图像矢量化与 VF02 .vf 底层运行时
```

## 核心能力（v37.0）

1. **`Image-First -> Rust VisionCortex VTracer` 高精纯矢量美术管线（`vtracer-bridge.mjs`，v37.0）**
   - 告别 LLM 手敲简笔画 `<polygon>`：通过 AI 视觉原画绘制 Cartoon Saloon / 绘本级 16:9 舞台、特写与 `#00FF00` 绿幕角色关键姿态，经 `cinevec-studio trace-art` 调用 `vectorfilm-cli.exe trace-image`（`hqdn3d` 去噪 + 三次贝塞尔拟合 + 绿幕孤岛剥离 + 1 位小数路径压缩）在亚秒内编译为纯净 `<svg>`；
   - 全片舞台与角色原画自动在 `<defs>` 中单实例池化（`<use href="#pbg_def_..."/>` / `<use href="#tp_def_..."/>`），消除重复 DOM 与逐帧重解析开销。
2. **原画关键帧角色表演 + 5 元音真实口型 + 多物种骨骼（`flat-vector-runtime.mjs` & `entity-rigs.mjs`，v33–v37）**
   - 支持角色挂载专属矢量化原画姿态组（`tracedPoses`），在 `acting_beats[]` 间执行 **Pose-to-Pose 关键帧平滑叠化**（如女裁缝缝纫 `sit_sew` -> 掩面悲泣 `grief`）、5 元音口型同步（`closed / ah / oh / ee / fv`）、雕像零呼吸与滚落晶莹泪珠、飞燕气动拍翼与尾羽拖曳。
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

# Stage 2 · 原画纯矢量化 (Image -> VisionCortex VTracer Pure SVG)
node bin/cinevec-studio.mjs trace-art <in.jpg> <stages/plate.svg> --kind stage
node bin/cinevec-studio.mjs trace-art <pose_green.jpg> <poses/actor_idle.svg> --kind pose --target-height 248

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
npm test   # 36 套确定性不变量与门禁测试全绿
```
