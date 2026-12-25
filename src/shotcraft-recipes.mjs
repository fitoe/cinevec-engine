/**
 * Cinematic Camera, Montage, Transition & Rhythm Recipe Library
 *
 * Adapted & filtered for 2D narrative animation from `Vincentwei1021/video-shotcraft`
 * (Licensed under Apache License 2.0 — https://github.com/Vincentwei1021/video-shotcraft).
 * Excludes SaaS UI/dashboard/data-chart recipes not suited to narrative filmmaking.
 */

export const SHOTCRAFT_RECIPES = {
  "SC_BASIC_3D_SCENE": {
    "id": "SC_BASIC_3D_SCENE",
    "category": "camera",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "basic-3d-scene",
    "summary": "impress.js 式空间演示：卡片以不同位置/旋转/缩放散布 3D 空间，相机取各步姿态之逆依次飞行对齐，末步拉到 OVERVIEW 总览",
    "duration_hint": "约 7.5s（225f@30fps；四站，三段飞行 28/32/32f，每站停留 ≥30f）",
    "energy": "中（每次转场有空间惊喜，停留段安静读卡）"
  },
  "SC_CRASH_ZOOM_PUNCH": {
    "id": "SC_CRASH_ZOOM_PUNCH",
    "category": "camera",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "crash-zoom-punch",
    "summary": "全景一拍急推到目标特写（6f），落位二选一——过冲回弹（弹性）或撞停震屏（重量）",
    "duration_hint": "约 0.5s 动作 + 前后 hold（动作 6–11f，前 hold ≥30f 建立全景、后 hold ≥45f 读特写）",
    "energy": "高（瞬时冲击，非持续高能）"
  },
  "SC_DEPTH_LAYER_MOVES": {
    "id": "SC_DEPTH_LAYER_MOVES",
    "category": "camera",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "depth-layer-moves",
    "summary": "分层深度运镜——多层视差滑轨：3 层速度梯度横移出纵深，滑轨落定时主角浮起",
    "duration_hint": "4–5.5s 持续（demo 165f）",
    "energy": "中（质感型）"
  },
  "SC_GRAZE_FACE_TOUR": {
    "id": "SC_GRAZE_FACE_TOUR",
    "category": "camera",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "graze-face-tour",
    "summary": "大倾角贴面游走特写——镜头贴着 UI 表面低飞掠过（侧栏树/顶栏/列表当地形），页面文字初始悬浮在界面上空带同形软影，随镜头行进先后加速贴落回界面",
    "duration_hint": "单段 4–5s；可多段接力延长",
    "energy": "中高（运镜持续推进+元素连续落位，信息密度高）"
  },
  "SC_OVERHEAD_CAMERA_MOVES": {
    "id": "SC_OVERHEAD_CAMERA_MOVES",
    "category": "camera",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "overhead-camera-moves",
    "summary": "俯拍揭示两式——tilt-reveal 俯仰抬正揭示、overhead-tabletop-drop 桌面卡阵横滑骤降扎入",
    "duration_hint": "A 120f（4s）/ B 140f（4.7s）",
    "energy": "A 中 / B 中高"
  },
  "SC_SPACE_CAMERA_MOVES": {
    "id": "SC_SPACE_CAMERA_MOVES",
    "category": "camera",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "space-camera-moves",
    "summary": "3D 空间化运镜两式——exploded-view 爆炸分解（构件沿 Z 炸开再合体）、drone-dive-landing 无人机俯冲降落",
    "duration_hint": "A 170f（5.7s，炸开-悬停-合体-收尾标题全程）；C 105f（3.5s，俯冲 69f + 落定 hold 36f）单向俯冲",
    "energy": "高"
  },
  "SC_STEEP_TILT_GLIDE": {
    "id": "SC_STEEP_TILT_GLIDE",
    "category": "camera",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "steep-tilt-glide",
    "summary": "固定镜头下直立页面以 60° 强透视侧立（右近左远），页面自身沿其 3D 横面方向滑移掠过镜头（物动镜不动），滑移带速度重影、文字组件悬空贴落、由暗揭亮",
    "duration_hint": "4s（120f）单镜；页面越宽越可拉长",
    "energy": "中高（透视炫技+持续运动，但节奏是匀的）"
  },
  "SC_TENSION_CAMERA_MOVES": {
    "id": "SC_TENSION_CAMERA_MOVES",
    "category": "camera",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "tension-camera-moves",
    "summary": "情绪运镜两式——bullet-time 冻结环绕、pull-back 拉远孤立，相机替观众\"感受\"而非\"看\"",
    "duration_hint": "单式 5–6s（150–170f）；全片合计 ≤2 式（各 ≤1 次）",
    "energy": "A 高 / B 低收"
  },
  "SC_BEAT_CUT_MOVES": {
    "id": "SC_BEAT_CUT_MOVES",
    "category": "rhythm",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "beat-cut-moves",
    "summary": "硬切当节拍乐器——连闪定格：三次白闪各硬切同一画面的一个裁切（全景→卡片→特写），快门余韵沉降后停在特写收束",
    "duration_hint": "全程 140f ≈4.7s（活素材 30f + 三闪 + hold 70f）",
    "energy": "高"
  },
  "SC_BEAT_STEP_LIST_THEME_CYCLE": {
    "id": "SC_BEAT_STEP_LIST_THEME_CYCLE",
    "category": "rhythm",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "beat-step-list-theme-cycle",
    "summary": "三通道节拍器——深色场形容词列表逐拍上移一行，视口中央固定胶囊\"接住\"下一个词并换色，整场底色同拍跟换；行、色、场三通道锁死同一拍点",
    "duration_hint": "铺垫 30f + 每拍 18f × 拍数 + 收尾 hold；4 拍约 4.7s（demo 140f）",
    "energy": "高（0.6s 一拍三通道齐跳，密度型高能）"
  },
  "SC_PANEL_GRID_MOVES": {
    "id": "SC_PANEL_GRID_MOVES",
    "category": "rhythm",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "panel-grid-moves",
    "summary": "分格节奏——comic-panel-split 漫画斜格劈出同一主体的三个机位，咔咔咔三格定格后末格斜边吃屏成海报",
    "duration_hint": "156f ≈5.2s（全屏侧拍 20f + 三刀分格定格 + 吃屏 + 海报 hold）",
    "energy": "中高"
  },
  "SC_QUAD_SPLIT_PARALLEL_SCENES": {
    "id": "SC_QUAD_SPLIT_PARALLEL_SCENES",
    "category": "rhythm",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "quad-split-parallel-scenes",
    "summary": "画面硬切 2×2 四宫格，四个象限并行跑各自的微场景（打字、急推、逐词、交互链），关键节拍错开 3–6 帧制造信息轰炸",
    "duration_hint": "90f（3s@30fps：0–62f 并行轰炸 + 28f 终态 hold，全程无转场）",
    "energy": "高（四线并行 + 错拍冲击，标准的 BGM 副歌位）"
  },
  "SC_RHYTHM_INTERRUPT_MOVES": {
    "id": "SC_RHYTHM_INTERRUPT_MOVES",
    "category": "rhythm",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "rhythm-interrupt-moves",
    "summary": "打断节奏——jump-cut-punch-in 三级跳切推近：同构图三次无补间硬跳放大，逐级逼近目标",
    "duration_hint": "A 135f ≈4.5s",
    "energy": "A 中"
  },
  "SC_SAKUGA_TIMING_SHIFT": {
    "id": "SC_SAKUGA_TIMING_SHIFT",
    "category": "rhythm",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "sakuga-timing-shift",
    "summary": "一拍三转一拍一——元素先以每 3 帧一步的手翻书顿挫移动，高潮瞬间切成逐帧丝滑冲刺，帧率量化的突变本身就是看点",
    "duration_hint": "150f（5s）",
    "energy": "中高"
  },
  "SC_SPEED_RAMP_FREEZE": {
    "id": "SC_SPEED_RAMP_FREEZE",
    "category": "rhythm",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "speed-ramp-freeze",
    "summary": "帧号非线性 remap 的节奏手法——定格标注（流动→定格圈注→解冻）",
    "duration_hint": "定格标注全程 158f（≈5.3s，定格段 67f ≥45f）",
    "energy": "中高（速度反差本身即energy beat）"
  },
  "SC_TRAILER_GRAMMAR_MOVES": {
    "id": "SC_TRAILER_GRAMMAR_MOVES",
    "category": "rhythm",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "trailer-grammar-moves",
    "summary": "预告片语法一式——trailer-bumper 前置速剪钩子：三镜 9f 速剪 + 黑场静默一拍，再开场标题",
    "duration_hint": "A ~4.7s（140f）",
    "energy": "A 高"
  },
  "SC_BOTTOM_PUSH_STACK_WIPE": {
    "id": "SC_BOTTOM_PUSH_STACK_WIPE",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "bottom-push-stack-wipe",
    "summary": "底边上推换章——新场景连底色整屏从底边向上推入，把旧场景物理顶出画外，连推数章各配一种饱和底色，内容钉死在各自色底坐标系里随底色走",
    "duration_hint": "demo 三连推 170f（~5.7s）；单次推入 26f + 章内 hold ~1.2s",
    "energy": "中"
  },
  "SC_CARD_FLIP_REVEAL": {
    "id": "SC_CARD_FLIP_REVEAL",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "card-flip-reveal",
    "summary": "功能卡 3D 翻面揭示——卡片沿 Y 轴翻 180°，正面 UI 翻到侧棱最薄处掠过一道随角度移动的受光，背面揭出大号结论数字，逐张错峰扫过整排",
    "duration_hint": "全程 150f（~5s，含 hold）；单卡 4f 预备 + 16f 翻 + ~10f 弹簧落定，三卡错峰 12f",
    "energy": "中高"
  },
  "SC_CARD_FLOCK_TUMBLE": {
    "id": "SC_CARD_FLOCK_TUMBLE",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "card-flock-tumble",
    "summary": "三张 UI 页卡从侧棱薄边 3D 翻飞成阶梯站定（全程清晰、样条连续丝滑），站定后保持慢转不停，快速收束吸入中心，炸出单个湍流烟雾环扩散，巨字横贯收场",
    "duration_hint": "翻飞 ~1.5s + 慢转展示 ~0.3s + 收束 0.3s + 烟环+巨字 ~2s；全段 4.5s",
    "energy": "极高（全片能量顶点用）"
  },
  "SC_CIRCLE_MATCH_IRIS": {
    "id": "SC_CIRCLE_MATCH_IRIS",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "circle-match-iris",
    "summary": "圆心匹配光圈切——光圈从页面上圆形元素的圆心炸开，圈内新页的圆形图表接在同一个圆上；匹配剪辑给光圈一个语义锚点",
    "duration_hint": "5.5s / 165f（入场+定睛 40f + 蓄力 7f + 接圆开圈 37f + sweep 58f + 静止 47f）",
    "energy": "中高"
  },
  "SC_GRADIENT_TRANSITION": {
    "id": "SC_GRADIENT_TRANSITION",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "gradient-transition",
    "summary": "背景在 linear、radial、conic 三类 CSS 渐变间平滑过渡——角度、色标、中心、半径逐参数插值，段间交叉淡化换类型",
    "duration_hint": "约 6.7s（200f@30fps；linear 0–2.3s · radial 1.9–4.4s · conic 3.9–6.7s）",
    "energy": "低（纯背景运动，为前景内容让路）"
  },
  "SC_LINE_CARRY_TRANSITION": {
    "id": "SC_LINE_CARRY_TRANSITION",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "line-carry-transition",
    "summary": "线条接力横移转场——场景 A 的进度条延伸出画，镜头跟线横移，线在移动中拐角围出场景 B 的卡框，全程无剪切",
    "duration_hint": "~6.3s / 190f（进度条走满 36f + 冲出 10f + 横移 56f + 收框 24f + 框内海报 30f + 静止 24f）",
    "energy": "中"
  },
  "SC_MOSAIC_REFRAME": {
    "id": "SC_MOSAIC_REFRAME",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "mosaic-reframe",
    "summary": "12 张瓦片在规则网格、feature mosaic、对角瀑布串三种排版间连续变形，位置宽高各自插值、逐片微错峰，段间留 hold",
    "duration_hint": "约 7.1s（214f@30fps；浮现 0–22f · hold A · A→B 56–92f · hold B · B→C 132–176f · hold C 至 214f）",
    "energy": "中（连续流动的重排，无爆点，气质从容）"
  },
  "SC_PAGE_TURN_TRANSITIONS": {
    "id": "SC_PAGE_TURN_TRANSITIONS",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "page-turn-transitions",
    "summary": "整页体块转场——barn-door-split 对开门裂幕（旧页裂两半滑出、新页迎上）",
    "duration_hint": "单式 150f（前态建立 30–40f + 转场 24–40f + 跟随与收尾 ≥70f），约 5.0s",
    "energy": "中高"
  },
  "SC_PRINT_TEXTURE_TRANSITIONS": {
    "id": "SC_PRINT_TEXTURE_TRANSITIONS",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "print-texture-transitions",
    "summary": "印刷质感转场——ink-bleed-reveal 墨渗揭示（须状渗边洇开吃掉旧景）",
    "duration_hint": "4–4.5s（洇开段 55–80f + 静止收尾 ≥30f）",
    "energy": "中（渐进显形，无冲击拍）"
  },
  "SC_SHOT_TRANSITIONS": {
    "id": "SC_SHOT_TRANSITIONS",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "shot-transitions",
    "summary": "镜头交棒三式——推进流白、whip-pan 甩镜（急刹款）、mask-wipe 穿窗（纵深款），按能量落差与接缝语义选型",
    "duration_hint": "n/a（技法卡；各式占用帧数见参数表，从相邻镜头预算里划）",
    "energy": "n/a（技法卡，不占能量位）"
  },
  "SC_TEAR_STREAK_TRANSITIONS": {
    "id": "SC_TEAR_STREAK_TRANSITIONS",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "tear-streak-transitions",
    "summary": "撕裂转场——glitch-displace 噪声撕裂（16 横条错位抖动中硬切），数字故障语义的条带级撕裂",
    "duration_hint": "前态 ≥40f + 撕裂 16–24f + 收尾 ≥40f，约 4.5s（135f）",
    "energy": "高"
  },
  "SC_TRANSITION_HIDDEN_CUT": {
    "id": "SC_TRANSITION_HIDDEN_CUT",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "transition-hidden-cut",
    "summary": "藏切点转场三式——前景遮挡隐形切、对撞开屏、暖色漏光，硬切藏进遮挡/撞击/光峰的 1-3 帧里，观众看不见剪刀",
    "duration_hint": "n/a（技法卡；各式占用帧数见参数表，从相邻镜头预算里划）",
    "energy": "n/a（技法卡，不占能量位）"
  },
  "SC_TRANSITION_TRAVEL": {
    "id": "SC_TRANSITION_TRAVEL",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "transition-travel",
    "summary": "穿越式转场——字腔穿越：巨型章节标题的字形就是一扇窗，镜头钻进字形笔画完成换景",
    "duration_hint": "n/a（技法卡；demo 150f，主推动作段 52f，前后 hold 另计，帧数从相邻镜头预算里划）",
    "energy": "n/a（技法卡，不占能量位）"
  },
  "SC_WHITE_FLASH_LOGO_SIMPLIFY_CUT": {
    "id": "SC_WHITE_FLASH_LOGO_SIMPLIFY_CUT",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "white-flash-logo-simplify-cut",
    "summary": "液态金属质感的彩色词标静置流光，蓄力后从字心炸出一记白闪过曝，曝光回落时同一位置已是扁平版字标——一次闪白完成质感降维",
    "duration_hint": "约 4s（120f@30fps；演出 0–34f · 蓄力 34–46f · 冲白 44–54f · 曝光回落 54–76f · 锁定 72–96f · hold 至 120f）",
    "energy": "中高（一次脉冲式重音，前后都是静场）"
  },
  "SC_WIPE_TRANSITIONS": {
    "id": "SC_WIPE_TRANSITIONS",
    "category": "transition",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "wipe-transitions",
    "summary": "几何擦除转场——blinds-slice 百叶窗切条（12 根 3D 叶片错峰翻面成波，波扫过后整页由 A 换成 B）",
    "duration_hint": "前态 ≥20f + 擦除 ~56f + 收尾 ≥40f，约 4.4s（132f）",
    "energy": "中"
  },
  "SC_BRAND_INK_OPEN": {
    "id": "SC_BRAND_INK_OPEN",
    "category": "opening",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "brand-ink-open",
    "summary": "墨线十字准星描画→字标逐字压印→打字机副标→满一秒静止再上浮消散",
    "duration_hint": "约 2.8s（83f）",
    "energy": "低（起步位，为后续镜头留爬升空间）"
  },
  "SC_CRANE_RISE_REVEAL": {
    "id": "SC_CRANE_RISE_REVEAL",
    "category": "opening",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "crane-rise-reveal",
    "summary": "升降臂拉升揭示——开场怼在一行数据特写，相机沿 Y 轴减速升起后拉，行行涌入直到整面 dashboard 铺满全幅",
    "duration_hint": "5.5s（165f：特写 hold 24f + 拉升 102f + 落定/余波/静止 39f）",
    "energy": "中高（持续单向运动，无冲击拍）"
  },
  "SC_FRACTURE": {
    "id": "SC_FRACTURE",
    "category": "opening",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "fracture",
    "summary": "5×5 瓦片从 3D 碎片态按中心波纹逐圈聚合成整面海报，停一拍亮字，随后全部碎片背离中心加速旋转飞出画面",
    "duration_hint": "约 5.2s（156f@30fps；聚合 0–2.6s · hold 1s · 飞散 1.5s）",
    "energy": "高（两头高能、中段静止，适合压 BGM 重音起收）"
  },
  "SC_ICON_FIELD_COLORIZE": {
    "id": "SC_ICON_FIELD_COLORIZE",
    "category": "opening",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "icon-field-colorize",
    "summary": "灰阶小图标点阵错峰浮现铺满全屏，停一拍后多道品牌色横带波纹极快向下扫翻全场——\"功能全景先摆满，品牌一瞬间点亮\"的开场/收束卡",
    "duration_hint": "浮现 ~45f 错峰 + 静置 ~10f + 翻色 12–45f + 终态静置；全段 3–6s（demo 170f：翻色走 30f 档 + 标题落版 + 终态 hold 1s）",
    "energy": "中（浮现是铺垫，翻色瞬间是唯一爆点）"
  },
  "SC_LETTERSPACE_MATERIALIZE": {
    "id": "SC_LETTERSPACE_MATERIALIZE",
    "category": "opening",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "letterspace-materialize",
    "summary": "大字距字标全字符并行连续描画结晶——所有字母同帧起笔、笔画像手写一样连续生长、同帧齐收成词；氛围底景上的品牌字标显影",
    "duration_hint": "静置 ~15f + 描画 ~50f + 终态静置 ≥30f；全段 3–4s",
    "energy": "低（静谧仪式感，一次呼吸完成）"
  },
  "SC_MAGICIAN_CARD_FLOURISH": {
    "id": "SC_MAGICIAN_CARD_FLOURISH",
    "category": "opening",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "magician-card-flourish",
    "summary": "午夜蓝暗场上蓝色星芒闪现 0.3s（X 形针状光束旋转 90°+中心辉光放射小光芒），卡片从闪光点弹射而出——极速自旋弧线飞向镜头、自旋随靠近衰减、瞬间硬定格（卡高 86% 画高）、光脉冲 + sheen 扫光，右侧文案随后逐行揭示",
    "duration_hint": "156f（闪光 0.3s + 飞行 1.6s + 定格/扫光/文案揭示 + hold 3.3s；全段 5.2s）",
    "energy": "高（一次性爆点，定格后即静）"
  },
  "SC_ORBIT_RING_TITLE_OPEN": {
    "id": "SC_ORBIT_RING_TITLE_OPEN",
    "category": "opening",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "orbit-ring-title-open",
    "summary": "石墨暗场上八张 16:9 暗色内容卡按 45° 均布在 720×380 椭圆上匀速公转（卡身永不倾斜，纵深只由 sin θ 给出 ±12% 缩放、z 序与远处压暗失焦），环撑开期间卡内容冻结首帧、f24 之后八张一起开播；居中两级标题逐字解糊下沉落定，关键词到位那一刻荧光马克块自左横扫铺满、扫过处字反白为墨，mono 副行随后浮出；可选末段整行失焦淡出、环继续转着交棒下一镜",
    "duration_hint": "150f（5s@30fps；马克块 f64 落定后 2.9s 稳态巡回 + 极缓推近；开 HANDOFF_EXIT 时 f118 起退场交棒）",
    "energy": "中（唯一的持续运动是匀速公转，全片只有马克块横扫一次冲击）"
  },
  "SC_SPOTLIGHT_HERO_CARD": {
    "id": "SC_SPOTLIGHT_HERO_CARD",
    "category": "opening",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "spotlight-hero-card",
    "summary": "关灯的剧场里一束钨丝聚光（带体积光柱）扫过页面锁定一张卡，斜侧推进后卡片弹起悬浮、香槟色光束沿轮廓两圈、连同 3D 注记一起贴回原位",
    "duration_hint": "172f（约 5.7s；锁定 f34 → 触地 f142 → 30f 真静止 hold）",
    "energy": "中（质感最高的一镜，节奏慢而稳）"
  },
  "SC_STROKE_SEGMENT_BUILD": {
    "id": "SC_STROKE_SEGMENT_BUILD",
    "category": "opening",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "stroke-segment-build",
    "summary": "断笔成字——标题拆成十几段互不相连的笔画乱序逐段点亮，前 70% 不可读，末段落位瞬间语义\"啪\"地成立",
    "duration_hint": "165f（5.5s；揭晓 f105 后 hold 2s）",
    "energy": "低起中收（悬念型，落位帧是能量点）"
  },
  "SC_TEXT_AS_MASK": {
    "id": "SC_TEXT_AS_MASK",
    "category": "opening",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "text-as-mask",
    "summary": "文字视频遮罩——瓷白舞台上切出超粗大标题字，字内部透出缓慢平移的暗色实时产品面板，结尾吸一口气后字形指数冲入放大 46 倍溢出、内部画面接管全屏",
    "duration_hint": "165f（入场 18f + 字内漂移 78f + 吸气 8f + 冲入接管 24f + 落定/hold 37f）",
    "energy": "中高（漂移段沉稳，接管段一次爆发）"
  },
  "SC_GRAIN_DISSOLVE": {
    "id": "SC_GRAIN_DISSOLVE",
    "category": "outro",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "grain-dissolve",
    "summary": "整行字爆裂成沸腾颗粒噪点并浮现斜纹选区框，噪点云急速凝聚成更大号发光短字标，位移衰减归零定格",
    "duration_hint": "约 2.0s（60f@30fps；砂化 0.26–0.56s · 凝聚 1.2–1.42s · 凝固回落收尾）",
    "energy": "中高（短促、一次性的能量脉冲，天然的 outro 卡点）"
  },
  "SC_OUTRO_GROUP_PHOTO_LAUNCH": {
    "id": "SC_OUTRO_GROUP_PHOTO_LAUNCH",
    "category": "outro",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "outro-group-photo-launch",
    "summary": "全片元素从四面八方飞来围住字标合影，crane 落机位+舞台光+金尘做成发布会收场",
    "duration_hint": "约 4.8s（145f）",
    "energy": "峰值（全片最高点）"
  },
  "SC_UI_STRIP_AWAY_OUTRO": {
    "id": "SC_UI_STRIP_AWAY_OUTRO",
    "category": "outro",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "ui-strip-away-outro",
    "summary": "减法式收尾——点击 Publish 后整个编辑器 UI 从外围到中心层层错峰蒸发，黑场上只剩那颗按钮滑到屏心放大，按钮再淡出交棒字标定版",
    "duration_hint": "~4.8s（144f：光标就位 34f → 蒸发 ~40f → 按钮独占 → 字标接棒 → 字标 hold ≥1s）",
    "energy": "中（前段安静操作，中段持续退场，无瞬时冲击）"
  },
  "SC_UI_TO_BRAND_MORPH": {
    "id": "SC_UI_TO_BRAND_MORPH",
    "category": "outro",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "ui-to-brand-morph",
    "summary": "UI 变品牌两式——icon-flip-bloom 图标 Y 轴翻扁成竖线、从竖线撑开成品牌标志（琥珀斜切随后划入）+ wordmark 逐字落定，与 input-morph-assemble 输入框收缩成取景框竖笔、三块图元落进构造槽位拼成完整标志",
    "duration_hint": "A ~4.3s（130f）/ B ~5.6s（168f）",
    "energy": "中高（收尾点睛，一次完整变形讲完）"
  },
  "SC_AURORA_BLOOM_BG_FLIP": {
    "id": "SC_AURORA_BLOOM_BG_FLIP",
    "category": "effects",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "aurora-bloom-bg-flip",
    "summary": "浅灰底从底部升起紫橙柔焦 blob，随后整个底色在约 0.36s 内压暗到近黑、blob 压成余晖；文案同步 blur-out 换句 blur-in，换句间留空档不 cross-fade",
    "duration_hint": "约5.2s（156f@30fps）",
    "energy": "由低到高（前 2/3 是酝酿，压暗那一瞬是全片重音）"
  },
  "SC_GLOW_FLYLINE_MOVES": {
    "id": "SC_GLOW_FLYLINE_MOVES",
    "category": "effects",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "glow-flyline-moves",
    "summary": "暗场光斑与飞线三式——glow-orb-ambient 光斑底噪、flyline-arc 飞线连接、orb-flyline-relay 同帧共振组合",
    "duration_hint": "A 170f（~5.7s）/ B 140f（~4.7s）/ C 165f（5.5s）",
    "energy": "A 低（底噪级）/ B 中 / C 中高"
  },
  "SC_ICON_PERFORMANCE_MOVES": {
    "id": "SC_ICON_PERFORMANCE_MOVES",
    "category": "effects",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "icon-performance-moves",
    "summary": "图标表演——attention-bounce 求关注弹跳（图标连跳递增+落地压扁+镜头被吸引）",
    "duration_hint": "156f（5.2s）",
    "energy": "蓄势引入"
  },
  "SC_IMPACT_FEEDBACK": {
    "id": "SC_IMPACT_FEEDBACK",
    "category": "effects",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "impact-feedback",
    "summary": "命中反馈两式——hit-counter 连招计数（顿帧+伤害数字+combo 跳字）、anime-impact 动漫打击帧（负片+集中线+色散）",
    "duration_hint": "n/a（元素级技法，寄生在落位动作上；各式占用帧数见参数表）",
    "energy": "高（瞬时冲击）"
  },
  "SC_LIGHT_PLAY_MOVES": {
    "id": "SC_LIGHT_PLAY_MOVES",
    "category": "effects",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "light-play-moves",
    "summary": "光效两式——spotlight-sweep 聚光扫字、sheen 单点扫光",
    "duration_hint": "A 170f ~5.7s / B 150f ~5s",
    "energy": "A 中 / B 低"
  },
  "SC_RISO_PRINT_HITS": {
    "id": "SC_RISO_PRINT_HITS",
    "category": "effects",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "riso-print-hits",
    "summary": "套印错位冲击帧——riso-misregistration-hit 单发：标题撞停瞬间裂成双色 riso 印版，抖两下\"啪\"地套准",
    "duration_hint": "4s（120f，单发）",
    "energy": "高"
  },
  "SC_SLAM_ENTRANCE_MOVES": {
    "id": "SC_SLAM_ENTRANCE_MOVES",
    "category": "effects",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "slam-entrance-moves",
    "summary": "高能砸入三式——kanada-perspective-snap 金田透视急停、score-slam 比分砸落、impact-burst-kit 落点冲击套件（波及邻卡）",
    "duration_hint": "单式动作段 6–22f + 冲击余波 ~16f + hold ≥45f（demo：A 120f / B 135f / C 140f）",
    "energy": "高"
  },
  "SC_SPOTLIGHT_SWEEP_MOVES": {
    "id": "SC_SPOTLIGHT_SWEEP_MOVES",
    "category": "effects",
    "source": "video-shotcraft (Apache-2.0)",
    "name": "spotlight-sweep-moves",
    "summary": "暗场聚光显影三式——A 醒睡扫过（光到即亮光走即暗）、B 贴边泛光横摇（紫光贴 UI 边缘渗入+聚光匀速右移）、C 角落匀速显影（径向聚光从角落匀速扩张点亮全屏）；黑场里\"光即叙事\"的 UI 展示",
    "duration_hint": "单式 3.5–4.5s；A/B 可串联成巡礼段",
    "energy": "中低（克制、神秘感，爆点在\"亮起\"瞬间）"
  }
};

export const SHOTCRAFT_RECIPE_COUNT = 53;
