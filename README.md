# @cinevec/engine

**一体化纯矢量电影动画引擎与制片工作台（v32.1 Self-Hosted Monorepo）**

集成了核心纯矢量电影引擎（`2D Flat-Vector` + `5-Pack Actor Styles` + `11-Pillar L0 Creative Bible` + `Dual-Track Split-Edit NLE` + `12-Axis Fact-Check`）、内置 Remotion 审片与 MP4 导出服务（`<DirectorShell>`）、多 Agent 编排脚本（`scripts/`）与公版原著库（`stories/`）。

---

## 极简架构（合并 `cinevec-remotion` 与 `vectorfilm-works` 后）

```text
cinevec-engine     → 唯一主力仓库（核心引擎 / CLI / Remotion 审片导出宿主 / 工作流 / 原著库 / 31 套测试）
X:\films\<slug>\   → 影片产物盘（与代码仓彻底解耦：剧本 / 总纲 / SVG / 音频 / 成片）
vectorfilm         → 独立 Rust VF02 .vf 底层格式编译器与 MCP（可选按需使用）
```

## 核心能力（v32.1）

1. **L0 11 维总导演创作圣经（`creative-bible.mjs`，v32.0）**
   - 开拍前强制锁定世界观、基调视角、画风/画质、视觉母题、分场色彩脚本、情绪节奏、镜头语法、表演站位、角色定妆、空间地理与音频预算；
   - `init-bible` / `check-bible` / `approve-bible` + 自动跨产物风格漂移校验（`L0-STYLE-DRIFT`）。
2. **5 套差异化角色画风引擎（`ACTOR_STYLE_PACKS`，v32.1）**
   - `anime_cel`（日系赛璐璐动漫风）、`gothic_woodcut`（暗黑哥特木刻风）、`paper_cutout`（民族剪纸绘本风）、`storybook_cinema`（欧美电影绘本风）、`classic`（经典圆润绘本风）。
3. **双轨音画解耦与自然动作物理（`dual-track-spine.mjs` & `flat-vector-runtime.mjs`）**
   - **Track 1**：`lock-spine` 默认极速免费 `--tts edge`，按需开启高音质本地 `--tts cosyvoice`（Fun-CosyVoice 3.0）；禁用正弦波/白噪声假音效。
   - **Track 2**：`compile-visual` 支持跨句 J-Cut/L-Cut、`0.55s` 冲击快切、自然步速到位停步（`180 px/s`）与全镜持续疾奔。
4. **导演门禁与 12 轴事实核对（`fact-check-engine.mjs`）**
   - 拦截同机位缩放乒乓（`FACT-NO-ZOOM-PINGPONG`）、声画场次漂移（`FACT-SCENE-BEAT-SYNC`）、室内雨雪穿帮、坐站瞬移、OTS 重影、原地滑步与色彩闪烁。
5. **自托管 `<DirectorShell>` 审片台与 BT.709 MP4 导出（`cinevec-preview.mjs`）**
   - 无需再切换工作目录，任意路径直接运行 `node bin/cinevec-preview.mjs` 即可启动审片与 3 档 `BT.709 / yuv420p` MP4 导出（支持随时取消并清理临时文件）。
6. **分层模型路由（`studio-model-tiers.mjs`）**
   - 默认 **0 Carbon**：导演编排与 SVG 精绘默认 **`Gemini Neon (Medium)`**（可选 `CINEVEC_ART_QUALITY=standard` 切 `Helium` 省流），文本/胶水用 `Helium Medium`，编译与门禁 0 LLM。

## 常用 CLI 命令

```powershell
# Stage 0 · 总导演创作总纲
node bin/cinevec-studio.mjs init-bible <prodDir> --title "<片名>"
node bin/cinevec-studio.mjs check-bible <prodDir>
node bin/cinevec-studio.mjs approve-bible <prodDir>

# Stage 1 · 剧本校验 -> 语音脊柱 -> 资产拆解
node bin/cinevec-studio.mjs script-check <01-act.fountain>
node bin/cinevec-studio.mjs lock-spine <prodDir> --tts edge
node bin/cinevec-studio.mjs breakdown <prodDir>

# Stage 2-4 · 编译分镜 -> 生成审片台入口 -> 6/6 硬门禁校验
node bin/cinevec-studio.mjs compile-visual <prodDir>
node bin/cinevec-studio.mjs director-entry <prodDir>
node bin/cinevec-studio.mjs check <prodDir>

# 自托管审片台（无需 cd 到其他项目，直接运行）
node bin/cinevec-preview.mjs --entry <director-entry.tsx> --port 7879 --public <previewsDir>
```

## 运行测试

```powershell
npm test   # 31 套确定性不变量与门禁测试
```
