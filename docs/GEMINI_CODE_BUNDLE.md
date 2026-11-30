# Code Bundle: Magic Mesh Slicing Sandbox

> Single-file snapshot of the whole project for external model review.
> Every file starts with `// ===== FILE: <relative path> =====` and its body is wrapped in a fenced block.
> Conventions: AGENTS.md. Phase status: README.md.

## File index

| # | path | lines | KB |
|---|---|---|---|
| 1 | `README.md` | 110 | 7.6 |
| 2 | `AGENTS.md` | 116 | 9.7 |
| 3 | `package.json` | 23 | 0.6 |
| 4 | `tsconfig.json` | 20 | 0.5 |
| 5 | `vite.config.ts` | 12 | 0.2 |
| 6 | `index.html` | 69 | 2.6 |
| 7 | `src/audio/AudioManager.ts` | 226 | 7.9 |
| 8 | `src/core/PhysicsWorld.ts` | 102 | 3.9 |
| 9 | `src/core/PostProcessing.ts` | 271 | 10.4 |
| 10 | `src/core/QualityGovernor.ts` | 92 | 2.7 |
| 11 | `src/core/ResourceManager.ts` | 46 | 1.4 |
| 12 | `src/core/SceneManager.ts` | 52 | 1.9 |
| 13 | `src/debug/DebugVisuals.ts` | 126 | 4.4 |
| 14 | `src/destruction/DestructionSystem.ts` | 333 | 13.1 |
| 15 | `src/effects/MagicCircle.ts` | 278 | 8.4 |
| 16 | `src/effects/ParticleSystem.ts` | 168 | 5.1 |
| 17 | `src/effects/Shockwave.ts` | 116 | 3.3 |
| 18 | `src/effects/SpatialCracks.ts` | 161 | 5.2 |
| 19 | `src/effects/SpellEffectManager.ts` | 491 | 16.5 |
| 20 | `src/effects/SpellTrail.ts` | 304 | 11.2 |
| 21 | `src/environment/EnvironmentManager.ts` | 193 | 6.8 |
| 22 | `src/environment/GrassField.ts` | 252 | 9.8 |
| 23 | `src/environment/SkyDecor.ts` | 162 | 5.9 |
| 24 | `src/environment/TreeField.ts` | 172 | 6.7 |
| 25 | `src/factories/BuildingFactory.ts` | 327 | 11.1 |
| 26 | `src/factories/HillDecorator.ts` | 92 | 3.8 |
| 27 | `src/factories/PropFactory.ts` | 140 | 4.2 |
| 28 | `src/factories/TerrainFactory.ts` | 182 | 5.9 |
| 29 | `src/input/InputManager.ts` | 107 | 3.8 |
| 30 | `src/input/InputTypes.ts` | 24 | 0.8 |
| 31 | `src/input/MouseInputProvider.ts` | 76 | 2.7 |
| 32 | `src/main.ts` | 499 | 18.8 |
| 33 | `src/materials/ProceduralTextures.ts` | 361 | 10.8 |
| 34 | `src/materials/UvUtils.ts` | 44 | 1.4 |
| 35 | `src/player/PlayerController.ts` | 141 | 5.4 |
| 36 | `src/slicing/CutPlaneSolver.ts` | 111 | 4.2 |
| 37 | `src/slicing/MeshSlicer.ts` | 502 | 18.6 |
| 38 | `src/spell/CleaveSpell.ts` | 232 | 8.7 |
| 39 | `src/spell/SpellManager.ts` | 26 | 0.9 |
| 40 | `src/ui/DebugPanel.ts` | 216 | 7.2 |
| 41 | `src/ui/HUD.ts` | 45 | 1.9 |

---

// ===== FILE: README.md =====

``````md
# Magic Mesh Slicing Sandbox（魔法切割沙盒）

第一人称魔法切割 / 实时场景破坏沙盒。用鼠标（后续接摄像头手势）画出轨迹，实时生成三维切割平面，
对**真实网格**做几何切割并生成独立刚体：被切开的砖墙、塔楼、木屋、山丘会真实分离、滑落、继续被切。

参考视频：`demo.mp4`（明亮卡通奇幻山谷 + 金白色斩击 + 山丘横切露出土壤截面）。

## 已完成阶段

| 阶段 | 内容 | 状态 |
|---|---|---|
| Phase 0 | 工程初始化（Vite 6 + TS strict + Three r170 + Rapier 0.14） | ✅ |
| Phase 1 | 最小可运行切割实验（轨迹 → 切面 → 真几何切割 → 封盖 → 独立刚体） | ✅ |
| Phase 2 | 模块化建筑破坏（石墙 / 八角塔 / 木屋 / 废墟，支撑失效倒塌） | ✅ |
| Phase 3 | 封闭山丘与地形切割（土壤截面 + 草皮镶边 + 植被跟随碎块） | ✅ |
| Phase 4 | 场景美术 + 魔法阵 / 冲击波 / 空间裂纹 / 粒子 / 程序化音效 | ✅ |
| Phase 5 | 程序化材质 + 性能优化 + 重置内存回归 + 自动画质 | ✅ |
| Phase 6 | 魔法轨迹与空间扭曲特效（速度驱动刀痕 / 能量流 / 月牙光刃 / 沿轨迹局部折射） | ✅ |
| Phase 7 | 摄像头 / MediaPipe 手势识别 | ⛔ 尚未开始（当前明确禁止实现） |

## 快速开始

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # tsc --noEmit && vite build
npm run typecheck
node tools/capture-server.mjs   # 测试用：把画布截图写入 tests/evidence/（端口 8765）
```

## 操作

| 输入 | 行为 |
|---|---|
| `W A S D` / `Space` / `Shift` | 移动 / 跳跃 / 疾跑（观察模式） |
| 鼠标 | 视角（观察模式，Pointer Lock） |
| `Alt` 或 按住右键 | 切换 / 临时进入切割模式（光标自由，摄像机锁定） |
| 左键拖动 | 蓄力 → 画斩击轨迹 → 松开释放切割 |
| `R` | 重置场景 |
| `F` | 调试面板 |
| `G` | 一键关闭 / 开启全部视觉特效（切割与物理照常） |
| `M` | 静音 / 取消静音 |

## 技术栈

- Vite 6 + TypeScript（strict）
- Three.js r170：渲染、几何、Shader、EffectComposer 后处理
- @dimforge/rapier3d-compat 0.14：刚体、碰撞、角色控制器、射线查询、碰撞事件
- lil-gui：调试面板

后处理链路：`RenderPass → UnrealBloom → 自定义魔纹扭曲 ShaderPass（色差 / 径向模糊 / 桶形扭曲 / 暗角 / 释放脉冲 / 沿轨迹局部折射）→ OutputPass(ACES) → FXAA`。

## 目录结构

```
src/
  core/         SceneManager / PhysicsWorld / ResourceManager / PostProcessing / QualityGovernor
  materials/    ProceduralTextures（Canvas 分形噪声贴图）/ UvUtils（按尺寸烘焙平铺 UV）
  input/        InputTypes（CastInputProvider 接口）/ InputManager / MouseInputProvider
  player/       PlayerController（第一人称 + 震屏）
  environment/  EnvironmentManager / GrassField / TreeField / SkyDecor
  factories/    PropFactory / BuildingFactory / TerrainFactory / HillDecorator
  slicing/      MeshSlicer（Sutherland-Hodgman + 环路焊接 + 耳切封盖）/ CutPlaneSolver
  destruction/  DestructionSystem（注册 / 切割替换 / 唤醒邻居 / 冲击 / 碎块上限 / 切口记录）
  spell/        CleaveSpell（蓄力→拖动→释放）/ SpellManager（输入绑定）
  effects/      SpellTrail / ParticleSystem / SpellEffectManager / MagicCircle / Shockwave / SpatialCracks
  audio/        AudioManager（WebAudio 程序化蓄力/释放/切割/碰撞音）
  debug/        DebugVisuals（切面 / 射线 / 碰撞体）
  ui/           HUD / DebugPanel
tests/evidence/ 验收截图（每阶段 phaseN-*.png）
docs/           开发计划、架构、各阶段测试报告、交接总结
tools/          capture-server.mjs（自动化验收取图）
```

## 硬性约束

1. 切割必须是**真几何切割**：禁止用 Shader 裁剪、隐藏原模型或粒子特效冒充。
2. 切割结果是**封闭实体**：切口封盖，且截面是独立材质（geometry group 1）。
3. 切开的两块是**独立刚体**，可各自运动、旋转、继续被切。
4. 输入层与法术层解耦：新输入源只需实现 `CastInputProvider` 的四个事件。
5. 观察模式与切割模式互斥；切割期间锁定摄像机姿态（否则切面会漂移）。
6. 所有视觉特效可一键关闭（`G`），关闭后几何切割与物理照常；任何特效都不得遮挡破坏结果。
7. 不要把代码堆进单个文件；音效未解锁时必须静默跳过而不是报错。

## 测试钩子

页面暴露 `window.__MAGIC__`（仅用于自动化验收）：

```js
__MAGIC__.stats()                 // fps / pieces / bodies / colliders / triangles / cuts / drawCalls
__MAGIC__.castStroke([{x,y},…])   // 走与鼠标完全相同的 start/update/release 路径
__MAGIC__.project(x,y,z)          // 世界坐标 → 屏幕坐标
__MAGIC__.entities()              // 可切割实体（tag: prop / building / terrain）
__MAGIC__.landmarks()             // 石墙 / 塔楼 / 木屋 / 废墟 / 山丘的名字与锚点
__MAGIC__.camera() / teleport(x,y,z) / lookAt(x,y,z)
__MAGIC__.capture()               // PNG dataURL（在渲染循环内取帧）
__MAGIC__.setEffects(false)       // 一键关闭全部视觉特效（同时关闭后处理）
__MAGIC__.setPostFx(false) / setAudio(false) / fx()
__MAGIC__.fxObjects()             // 仍在绘制的加色对象（关闭特效后应只剩太阳 Sprite）
__MAGIC__.warp()                  // Phase 6：{ strength, points, trail, trailVisible, enabled }
__MAGIC__.setDistortion(0|1)      // Phase 6：强制斩击折射倍率，用于 A/B 对比
__MAGIC__.memory()                // entities/bodies/colliders/geometries/materials/textures/heap
__MAGIC__.quality() / setQualityAuto(false) / applyQuality(0|1|2)
__MAGIC__.reset()
```

> 帧率测量必须把浏览器窗口置于前台：被遮挡时 Chrome 会把 `requestAnimationFrame` 节流到 ~1 Hz，
> 此时 `stats().fps` 会停在旧值，特效看起来"卡住不消失"。

## 验收证据

| 阶段 | 证据 | 报告 |
|---|---|---|
| Phase 1 | `tests/evidence/0*.png`、`1*.png` | `docs/PHASE1_TEST_REPORT.md` |
| Phase 2 / 3 | `tests/evidence/phase2-*.png`、`phase3-*.png`、`phase23-*.png` | `docs/PHASE2_3_TEST_REPORT.md` |
| Phase 4 | `tests/evidence/phase4-*.png` | `docs/PHASE4_TEST_REPORT.md` |
| Phase 5 | `tests/evidence/phase5-*.png` | `docs/PHASE5_TEST_REPORT.md` |
| Phase 6 | `tests/evidence/phase6-*.png` | `docs/PHASE6_TEST_REPORT.md` |

## 文档

- `docs/DEVELOPMENT_PLAN.md` — 阶段计划与各阶段交付清单
- `docs/ARCHITECTURE.md` — 数据流、切割链路、命中筛选、特效与性能策略
- `docs/PHASE*_TEST_REPORT.md` — 每阶段实测报告（含帧率、内存回归、已知问题）
- `docs/HANDOFF.md` — **交接总结**（给接手的人 / AI：当前状态、关键位置、验证方法、坑与下一步）
- `AGENTS.md` — 工程约定与硬性约束（给 AI 的工作规则）

## 已知限制（摘要）

- 只保证封闭**凸**网格切割正确；非流形 / 凹网格依赖边界环路焊接，未做正式验证。
- 建筑模块是未粘接的独立刚体：同时切断四面承重墙会整栋落地（物理正确，视觉偏"整栋崩塌"）。
- 碎块上限 420，超出回收最小碎块；绘制调用仍随碎块线性增长（未做合批）。
- 刀痕与局部折射是屏幕空间效果：贴脸很近时刀痕偏粗；折射只做 UV 采样偏移，不是几何变形。
- 强破坏场景（300+ 碎块）崩塌窗口约 75 FPS，最差 1% 帧约 45 FPS（100 Hz 显示器）。
- 摄像头 / MediaPipe 尚未实现，且当前阶段明确禁止。
``````

---

// ===== FILE: AGENTS.md =====

``````md
# AGENTS.md

第一人称魔法切割 / 实时场景破坏沙盒。用鼠标（后续替换为摄像头手势）绘制轨迹，生成三维切割平面，对真实网格做几何切割并生成独立刚体。

**参考视频**：`demo.mp4`（明亮卡通奇幻山谷 + 金白色斩击 + 山丘横切露出土壤截面）。

## 当前范围

已实现 **Phase 0（工程初始化）**、**Phase 1（最小可运行切割实验）**、**Phase 2（模块化建筑破坏）**、
**Phase 3（封闭山丘与地形切割）**、**Phase 4（场景美术 + 魔法视觉特效 + 音效）**、
**Phase 5（程序化材质 + 性能优化 + 重置内存回归 + 自动画质）**、
**Phase 6（魔法轨迹与空间扭曲特效）**。
摄像头 / MediaPipe / 手势识别 / 虚拟手部 **禁止在本阶段实现**（顺延 Phase 7）。

## 常用命令

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # tsc --noEmit && vite build
npm run typecheck
node tools/capture-server.mjs   # 测试用：把画布截图写入 tests/evidence/
```

## 技术栈

- Vite 6 + TypeScript（strict）
- Three.js r170（渲染 / 几何 / Shader）
- @dimforge/rapier3d-compat 0.14（刚体、碰撞、角色控制器、命中查询、碰撞事件）
- lil-gui（调试面板）

后处理：`EffectComposer` + `RenderPass` + `UnrealBloomPass` + 自定义魔纹扭曲 ShaderPass + `OutputPass` + FXAA。

## 目录约定

```
src/
  core/         SceneManager / PhysicsWorld(含碰撞事件) / ResourceManager / PostProcessing(后处理管线) / QualityGovernor(自动画质)
  materials/    ProceduralTextures(Canvas 分形噪声贴图) / UvUtils(按尺寸烘焙平铺 UV)
  input/        InputTypes(统一接口) / InputManager(键鼠+模式) / MouseInputProvider
  player/       PlayerController(第一人称角色控制器)
  environment/  EnvironmentManager(天空/光照/地面) / GrassField(实例化草海+野花) / TreeField(低模树石) / SkyDecor(云/远山/太阳)
  factories/    PropFactory(测试刚体) / BuildingFactory(模块化建筑) / TerrainFactory(可切山丘) / HillDecorator(草花实例)
  slicing/      MeshSlicer(网格切割+分层封盖) / CutPlaneSolver(屏幕轨迹→切割平面)
  destruction/  DestructionSystem(实体注册、切割替换、唤醒邻居、冲击响应、碎块上限、切口记录)
  spell/        CleaveSpell(斩击生命周期) / SpellManager(输入→法术绑定)
  effects/      SpellTrail(速度驱动刀痕+能量流+月牙光刃) / ParticleSystem / SpellEffectManager / MagicCircle(多层符文阵) / Shockwave / SpatialCracks
  audio/        AudioManager(WebAudio 程序化蓄力/释放/切割/碰撞音)
  debug/        DebugVisuals(切割平面/射线/碰撞体)
  ui/           HUD / DebugPanel
tests/evidence/ 验收截图
docs/           开发计划、架构、测试报告
```

## 硬性约束（不要违反）

1. **切割必须是真几何切割**。禁止用 Shader 裁剪、隐藏原模型或粒子特效冒充切割。
2. 切割结果必须是**封闭实体**：切口要封盖并有独立材质（geometry group 1）。
3. 切割后的两块必须是**独立刚体**，能各自运动、旋转、继续被切割。
4. **输入层与法术层解耦**：任何新输入源（如手势）只实现 `CastInputProvider` 的四个事件
   （`onCastStart/onCastMove/onCastEnd/onCastCancel`），不得改 `CleaveSpell` 的核心逻辑。
5. 观察模式与切割模式互斥；切割期间锁定摄像机姿态（否则切割平面会漂移）。
6. 所有视觉特效都可以一键关闭（`G` 或调试面板），关闭后几何切割与物理必须照常工作。
   后处理 / 魔法阵 / 冲击波 / 裂纹 / 粒子都不得参与切割判定，也不得遮掩到看不见破坏结果。
7. 不要把代码堆进单个文件；新增系统放到对应目录。
8. 音效缺失不能导致报错：WebAudio 必须在用户手势后解锁，未解锁时所有音频调用静默跳过。

## 关键实现位置

- 切割平面推导：`src/slicing/CutPlaneSolver.ts`（眼睛 + 轨迹两端射线张成的平面）
- 网格切割与封盖：`src/slicing/MeshSlicer.ts`（Sutherland-Hodgman + 边界环路焊接 + 耳切三角化）
- 地形截面分层：`MeshSlicer` 的 `SliceOptions.capTint` + `emitTurfBand`（土壤底色 + 草皮镶边）
- 切割后实体生成与冲量：`src/destruction/DestructionSystem.ts`（`impactResponse` / `friction` / `wakeNear`）
- 建筑模块：`src/factories/BuildingFactory.ts`（砖 / 柱 / 梁 / 板 / 屋顶，逐块注册并初始休眠）
- 山丘：`src/factories/TerrainFactory.ts` + `HillDecorator.ts`（闭合半球体 + 草花实例跟随碎块）
- 命中过滤：`src/spell/CleaveSpell.ts` 中的 `screenFilter`（轨迹必须真的划过物体屏幕投影矩形）
- 后处理：`src/core/PostProcessing.ts`（泛光 / 色差 / 空间扭曲 / 暗角 / 释放脉冲 / FXAA）
- 刀痕：`src/effects/SpellTrail.ts`（Catmull-Rom 重采样 → 投影到相机前 1.8m 的带状网格；
  逐顶点 `aSpeed` 控制宽度与热度，`uTime` 驱动能量脊线，笔尖是旋转对齐切线的月牙 Sprite）
- 沿轨迹局部折射：`PostProcessing.setSlash()`（屏幕折线 → `uSlashPts[20]`，逐像素到折线最短距离
  → 沿径向推挤采样 UV + 通道错位；只是后处理采样，不参与切割、不写入深度）
- 魔法阵：`src/effects/MagicCircle.ts`（Canvas 生成三层符文贴图 + 反向旋转 + 展开消散）
- 冲击波与空间裂纹：`src/effects/Shockwave.ts` / `src/effects/SpatialCracks.ts`（面向相机的公告板）
- 草海与树石：`src/environment/GrassField.ts` / `src/environment/TreeField.ts`（InstancedMesh + 顶点着色器风摆）
- 云 / 远山 / 太阳：`src/environment/SkyDecor.ts`
- 音效：`src/audio/AudioManager.ts`；碰撞事件在 `src/core/PhysicsWorld.ts` 的 `collectCollisions`
- 程序化材质：`src/materials/ProceduralTextures.ts`（分形值噪声，灰度图 × 调色板）+ `UvUtils.tileBoxUv`
- 性能策略：`DestructionSystem`（碎屑 cuboid 碰撞体 / 大块凸包降采样 / 小碎块不投影 / CCD 分级）
  + `PhysicsWorld.tuneSolver`（求解迭代随刚体数 8→6→4）
- 自动画质：`src/core/QualityGovernor.ts`（只降草量与阴影分辨率，绝不自动关特效）

## 测试钩子

页面暴露 `window.__MAGIC__`（仅用于自动化验收）：

```js
__MAGIC__.stats()                 // fps/pieces/bodies/colliders/triangles/cuts/drawCalls
__MAGIC__.castStroke([{x,y},...]) // 走与鼠标完全相同的 start/update/release 路径
__MAGIC__.project(x,y,z)          // 世界坐标 → 屏幕坐标
__MAGIC__.entities()              // 当前可切割实体（含 tag: prop/building/terrain）
__MAGIC__.landmarks()             // 石墙/塔楼/木屋/废墟/山丘的名字与锚点
__MAGIC__.teleport(x,y,z) / lookAt(x,y,z)
__MAGIC__.capture()               // 返回 PNG dataURL（在渲染循环内取帧）
__MAGIC__.setEffects(false)       // 一键关闭全部视觉特效（同时关闭后处理）
__MAGIC__.setPostFx(false)        // 只关后处理
__MAGIC__.setAudio(false)         // 静音
__MAGIC__.fx()                    // { effects, postFx, audio } 当前开关状态
__MAGIC__.fxObjects()             // 仍在绘制的实效对象（关闭特效后应只剩天空太阳 Sprite）
__MAGIC__.memory()                // entities/bodies/colliders/geometries/materials/textures/heap（重置回归）
__MAGIC__.quality()               // { level, name, grass, auto } 当前画质档位
__MAGIC__.setQualityAuto(false)   // 关闭自动画质
__MAGIC__.applyQuality(0|1|2)     // 强制档位（自动化验证低端降级）
__MAGIC__.warp()                  // { strength, points, trail, trailVisible, enabled } 刀痕与折射状态
__MAGIC__.setDistortion(0|1)      // 强制斩击折射倍率（0 = 只留刀痕，用于 A/B 对比截图）
```

> 帧率测量：Chrome 窗口被遮挡时 rAF 会被节流到 ~1 Hz，读数会失真；测性能前必须把浏览器窗口置于前台。

## 已知限制

- 只保证**封闭凸网格**切割正确；凹网格依赖边界环路焊接，尚未针对非流形网格验证。
- 碎块上限 `maxPieces = 420`，超出后回收最小碎块。
- 建筑模块是**未粘接**的独立刚体：一次同时切断四面承重墙会让整栋建筑落地（物理正确，视觉偏"整栋崩塌"）。
- 山丘截面为土壤色 + 草皮镶边 + 土壤噪声贴图，尚无岩石层。
- 草海与树石是纯装饰：无碰撞体、不参与切割；只有山丘上的草花作为碎块子节点跟随。
- 空间裂纹与魔法阵是**面向相机的公告板**：切割平面包含视点，画在平面内会被看成一条线。
- 音效需要用户手势解锁；自动化测试只能验证不报错与开关状态，无法验证实际听感。
- 体积 < 0.04 的碎屑用盒状碰撞体，极薄尖锐碎片的落地姿态可能有轻微偏差；
  大碎块凸包按 2~3 倍降采样，极薄切口处可能有毫米级穿插。
- 强破坏场景（300+ 碎块）崩塌窗口平均约 75 FPS（100 Hz 显示器），最差 1% 帧约 45 FPS，
  碎块休眠后回到 88~100 FPS；绘制调用仍随碎块线性增长（未做合批）。
- 自动画质的降级阈值只在本机验证"不会误触发"，真实低端设备需要复测。
- 刀痕与局部折射都是**屏幕空间**效果：刀痕贴在相机前 1.8m，不随世界深度变化，
  因此极近距离贴脸砍时刀痕会显得很粗；折射只做 UV 采样偏移，不会产生真实的几何变形。
- 局部折射的带宽（半径 = 视口高度 6.5%）固定，未按视口宽度或 DPR 缩放；
  4K 高分屏上相对观感会更细，需要人工复测后再决定是否改成按宽度自适应。
- 刀痕配色依赖后处理的 ACES 色调映射 + 泛光：关闭后处理后刀痕仍存在，但金色光晕会明显变弱（属预期）。
``````

---

// ===== FILE: package.json =====

``````json
{
  "name": "magic-cleave",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "description": "First-person magic cleave sandbox with real-time mesh slicing and physics destruction",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@dimforge/rapier3d-compat": "^0.14.0",
    "lil-gui": "^0.20.0",
    "three": "^0.170.0"
  },
  "devDependencies": {
    "@types/three": "^0.170.0",
    "typescript": "~5.6.3",
    "vite": "^6.0.3"
  }
}
``````

---

// ===== FILE: tsconfig.json =====

``````json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": false,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src", "vite.config.ts"]
}
``````

---

// ===== FILE: vite.config.ts =====

``````ts
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  build: {
    target: 'esnext',
    sourcemap: true,
  },
});
``````

---

// ===== FILE: index.html =====

``````html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>CLEAVE — Magic Slicing Sandbox</title>
    <link rel="icon" href="data:," />
    <link rel="stylesheet" href="/src/style.css" />
  </head>
  <body>
    <canvas id="viewport"></canvas>

    <div id="hud">
      <div id="skill-panel">
        <div class="skill-slot active" data-skill="cleave">
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <defs>
              <linearGradient id="rune" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#fff3c4" />
                <stop offset="100%" stop-color="#e0a33a" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="32" r="27" fill="rgba(12,16,24,0.72)" stroke="rgba(255,214,138,0.75)" stroke-width="2" />
            <path d="M18 44 L44 16" stroke="url(#rune)" stroke-width="3.2" stroke-linecap="round" />
            <path d="M20 22 L42 42" stroke="url(#rune)" stroke-width="2" stroke-linecap="round" opacity="0.75" />
            <circle cx="32" cy="32" r="12.5" fill="none" stroke="rgba(255,231,178,0.55)" stroke-width="1.2" />
          </svg>
          <span class="skill-index">9</span>
        </div>
        <div class="skill-name">CLEAVE</div>
        <div class="skill-desc">空间斩击</div>
      </div>

      <div id="crosshair">
        <span class="ring"></span>
        <span class="dot"></span>
      </div>

      <div id="top-right">
        <div id="mode-chip">观察模式</div>
        <button id="reset-button" type="button"><span>R</span> 重置场景</button>
      </div>

      <div id="bottom-bar">
        <span><b>WASD</b> 移动</span>
        <span><b>Space</b> 跳跃</span>
        <span><b>Shift</b> 加速</span>
        <span class="sep"></span>
        <span><b>Alt / 右键</b> 切割模式</span>
        <span><b>左键拖拽</b> 斩击</span>
        <span><b>F</b> 调试</span>
        <span><b>G</b> 特效</span>
        <span><b>M</b> 音效</span>
      </div>

      <div id="stats-strip">
        <span id="stat-fps">-- FPS</span>
        <span id="stat-pieces">-- MESH</span>
        <span id="stat-bodies">-- BODY</span>
        <span id="stat-cuts">-- CUTS</span>
      </div>

      <div id="toast"></div>
    </div>

    <div id="flash"></div>

    <div id="loading">
      <div class="loading-card">
        <div class="loading-title">CLEAVE</div>
        <div class="loading-sub">初始化物理与渲染管线…</div>
        <div class="loading-bar"><i></i></div>
      </div>
    </div>

    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
``````

---

// ===== FILE: src/audio/AudioManager.ts =====

``````ts
import * as THREE from 'three';

interface NoiseOptions {
  type: BiquadFilterType;
  from: number;
  to: number;
  q?: number;
  peak: number;
  attack: number;
  duration: number;
  /** Extra detuned sweep layered on top of the noise. */
  sweep?: { from: number; to: number; peak: number; type: OscillatorType };
}

/**
 * Fully procedural WebAudio sound design: no asset pipeline.
 *
 * The context is created on the first real user gesture (autoplay policy), and
 * every entry point is a silent no-op before that or when audio is switched
 * off, so headless tests never depend on it.
 */
export class AudioManager {
  enabled = true;
  volume = 0.6;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private listener = new THREE.Vector3();
  private chargeVoice: { osc: OscillatorNode; gain: GainNode } | null = null;
  private lastImpact = 0;
  private activeSources = 0;

  get ready() {
    return !!this.ctx && !!this.master && this.enabled;
  }

  /** Must be called from a user gesture (pointerdown / keydown). */
  unlock() {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? this.volume : 0;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(1.4);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(enabled ? this.volume : 0, this.ctx.currentTime, 0.05);
    }
    if (!enabled) this.stopCharge();
  }

  setVolume(volume: number) {
    this.volume = THREE.MathUtils.clamp(volume, 0, 1);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.05);
    }
  }

  setListener(position: THREE.Vector3) {
    this.listener.copy(position);
  }

  /** Rising energy hum while the player draws the slash. */
  startCharge() {
    if (!this.ready || !this.ctx || !this.master) return;
    this.stopCharge();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 1.1);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.075, now + 1.05);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    this.chargeVoice = { osc, gain };
  }

  stopCharge() {
    if (!this.chargeVoice || !this.ctx) return;
    const { osc, gain } = this.chargeVoice;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.stop(now + 0.16);
    this.chargeVoice = null;
  }

  /** Air-ripping whoosh plus a low thump when the blade is released. */
  release(strength: number) {
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    const power = THREE.MathUtils.clamp(strength, 0.4, 1.6);

    this.playNoise({
      type: 'bandpass',
      from: 520,
      to: 3400,
      q: 1.1,
      peak: 0.24 * power,
      attack: 0.02,
      duration: 0.42,
      sweep: { from: 90, to: 42, peak: 0.2 * power, type: 'sine' },
    });

    const shing = this.ctx.createOscillator();
    shing.type = 'triangle';
    shing.frequency.setValueAtTime(1500, now);
    shing.frequency.exponentialRampToValueAtTime(2800, now + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06 * power, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    shing.connect(gain);
    gain.connect(this.master!);
    shing.start(now);
    shing.stop(now + 0.32);
  }

  /** Stone/steel chirp at the moment the plane bites into geometry. */
  cut(count: number) {
    if (!this.ready) return;
    this.playNoise({
      type: 'highpass',
      from: 2200,
      to: 4200,
      q: 0.7,
      peak: 0.16 + Math.min(count, 4) * 0.03,
      attack: 0.004,
      duration: 0.2,
    });
  }

  /** Debris hitting the ground or another block. */
  impact(position: THREE.Vector3, speed: number) {
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastImpact < 0.022) return;

    const distance = position.distanceTo(this.listener);
    const attenuation = Math.max(0, 1 - distance / 60);
    const strength = Math.min(speed / 9, 1);
    const peak = attenuation * attenuation * strength * 0.3;
    if (peak < 0.012) return;
    this.lastImpact = now;

    this.playNoise({
      type: 'lowpass',
      from: 700,
      to: 320,
      q: 0.9,
      peak,
      attack: 0.004,
      duration: 0.16,
    });

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak * 0.9, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  private playNoise(options: NoiseOptions) {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    if (this.activeSources > 22) return;
    const now = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = options.type;
    filter.Q.value = options.q ?? 1;
    filter.frequency.setValueAtTime(options.from, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(options.to, 40), now + options.duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(options.peak, 0.0002), now + options.attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    this.activeSources++;
    source.onended = () => {
      this.activeSources = Math.max(0, this.activeSources - 1);
    };
    source.start(now);
    source.stop(now + options.duration + 0.05);

    if (options.sweep) {
      const osc = this.ctx.createOscillator();
      osc.type = options.sweep.type;
      osc.frequency.setValueAtTime(options.sweep.from, now);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(options.sweep.to, 20),
        now + options.duration,
      );
      const sweepGain = this.ctx.createGain();
      sweepGain.gain.setValueAtTime(0.0001, now);
      sweepGain.gain.exponentialRampToValueAtTime(
        Math.max(options.sweep.peak, 0.0002),
        now + 0.03,
      );
      sweepGain.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);
      osc.connect(sweepGain);
      sweepGain.connect(this.master);
      osc.start(now);
      osc.stop(now + options.duration + 0.05);
    }
  }

  private createNoiseBuffer(seconds: number) {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  dispose() {
    this.stopCharge();
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
  }
}
``````

---

// ===== FILE: src/core/PhysicsWorld.ts =====

``````ts
import * as RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export { RAPIER };

/**
 * Thin wrapper around the Rapier world: fixed-step simulation, body counting
 * and debug-render buffers for collider visualisation.
 */
export class PhysicsWorld {
  world!: RAPIER.World;
  private accumulator = 0;
  private eventQueue!: RAPIER.EventQueue;
  readonly fixedStep = 1 / 60;
  /** Collision "starts" collected during the last step, for impact audio. */
  readonly collisions: Array<{ position: THREE.Vector3; speed: number }> = [];

  async init() {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = this.fixedStep;
    // A few extra iterations keep stacked debris from jittering.
    this.world.numSolverIterations = 8;
    this.eventQueue = new RAPIER.EventQueue(true);
  }

  /** Steps the simulation with a fixed timestep accumulator. */
  /** Colliders that scene queries must ignore (e.g. the player capsule). */
  readonly raycastIgnore = new Set<RAPIER.Collider>();

  /** Returns the distance to the first hit, or null. */
  raycast(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number): number | null {
    const ray = new RAPIER.Ray(
      { x: origin.x, y: origin.y, z: origin.z },
      { x: direction.x, y: direction.y, z: direction.z },
    );
    const hit = this.world.castRay(
      ray,
      maxDistance,
      true,
      undefined,
      undefined,
      undefined,
      undefined,
      (collider) => !this.raycastIgnore.has(collider),
    );
    return hit ? hit.timeOfImpact : null;
  }

  step(delta: number, timeScale = 1) {
    const dt = THREE.MathUtils.clamp(delta, 0, 0.1) * timeScale;
    this.accumulator += dt;
    this.collisions.length = 0;
    this.tuneSolver();
    let steps = 0;
    while (this.accumulator >= this.fixedStep && steps < 4) {
      this.world.step(this.eventQueue);
      this.collectCollisions();
      this.accumulator -= this.fixedStep;
      steps++;
    }
    if (steps === 4) this.accumulator = 0;
  }

  /**
   * Solver iterations are cheap while the scene is intact and expensive once
   * hundreds of fragments are in contact, so the budget follows the body count.
   */
  private tuneSolver() {
    const bodies = this.bodyCount;
    const target = bodies > 260 ? 4 : bodies > 160 ? 6 : 8;
    if (this.world.numSolverIterations !== target) this.world.numSolverIterations = target;
  }

  /** Records the loudest contacts so the renderer can turn them into sound. */
  private collectCollisions() {
    this.eventQueue.drainCollisionEvents((handleA, handleB, started) => {
      if (!started || this.collisions.length > 16) return;
      const colliderA = this.world.getCollider(handleA);
      const colliderB = this.world.getCollider(handleB);
      if (!colliderA || !colliderB) return;

      const bodyA = colliderA.parent();
      const bodyB = colliderB.parent();
      const a = bodyA ? bodyA.linvel() : { x: 0, y: 0, z: 0 };
      const b = bodyB ? bodyB.linvel() : { x: 0, y: 0, z: 0 };
      const speed = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (speed < 1.3) return;

      const t = colliderA.translation();
      this.collisions.push({ position: new THREE.Vector3(t.x, t.y, t.z), speed });
    });
  }

  get bodyCount() {
    return this.world ? this.world.bodies.len() : 0;
  }

  get colliderCount() {
    return this.world ? this.world.colliders.len() : 0;
  }

  removeBody(body: RAPIER.RigidBody) {
    this.world.removeRigidBody(body);
  }

  /** Builds LineSegments geometry for every collider in the world. */
  buildDebugGeometry(): THREE.BufferGeometry | null {
    const buffers = this.world.debugRender();
    if (!buffers.vertices || buffers.vertices.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(buffers.vertices, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(buffers.colors, 4));
    return geo;
  }
}
``````

---

// ===== FILE: src/core/PostProcessing.ts =====

``````ts
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

const SLASH_MAX = 20;

const composerFragment = /* glsl */ `
  #define SLASH_MAX 20
  uniform sampler2D tDiffuse;
  uniform float uPulse;
  uniform float uAberration;
  uniform float uWarp;
  uniform float uVignette;
  uniform vec3 uTint;
  uniform vec2 uResolution;
  uniform vec2 uSlashPts[SLASH_MAX];
  uniform float uSlashCount;
  uniform float uSlashStrength;
  uniform float uDistortion;
  varying vec2 vUv;

  /**
   * Local refraction around the drawn stroke: every pixel measures its distance
   * to the screen-space polyline and is pushed away from the closest point on
   * it. The falloff keeps the effect hugging the slash instead of smearing the
   * whole frame, so the cut geometry underneath stays fully readable.
   */
  vec2 slashBend(vec2 pPx, out float influence) {
    influence = 0.0;
    if (uSlashCount < 0.5) return vec2(0.0);

    vec2 closest = uSlashPts[0] * uResolution;
    float best = length(pPx - closest);

    if (uSlashCount >= 1.5) {
      vec2 prev = closest;
      for (int i = 1; i < SLASH_MAX; i++) {
        if (float(i) >= uSlashCount) break;
        vec2 cur = uSlashPts[i] * uResolution;
        vec2 seg = cur - prev;
        float len2 = max(dot(seg, seg), 1e-3);
        float t = clamp(dot(pPx - prev, seg) / len2, 0.0, 1.0);
        vec2 proj = prev + seg * t;
        float d = length(pPx - proj);
        if (d < best) {
          best = d;
          closest = proj;
        }
        prev = cur;
      }
    }

    float radius = uResolution.y * 0.065;
    influence = exp(-(best * best) / (radius * radius));
    return normalize(pPx - closest + vec2(1e-4));  }

  void main() {
    vec2 centered = vUv - 0.5;
    float r2 = dot(centered, centered);
    vec2 dir = normalize(centered + vec2(1e-5));

    // Barrel warp that gets stronger for a split second after the slash, so the
    // world visibly "flexes" instead of the cut being covered by particles.
    float warp = uWarp * (1.0 + uPulse * 3.6);
    vec2 uv = vUv + centered * r2 * warp;

    vec3 color;
    if (uPulse < 0.004) {
      float shift = uAberration * (0.35 + r2 * 1.8);
      color.r = texture2D(tDiffuse, uv + dir * shift).r;
      color.g = texture2D(tDiffuse, uv).g;
      color.b = texture2D(tDiffuse, uv - dir * shift).b;
    } else {
      // Radial smear: six taps pulled toward the screen centre.
      color = vec3(0.0);
      float total = 0.0;
      float shift = (uAberration + uPulse * 0.005) * (0.35 + r2 * 1.8);
      for (int i = 0; i < 6; i++) {
        float t = float(i) / 5.0;
        float scale = mix(1.0, 0.92, t * uPulse);
        vec2 suv = 0.5 + (uv - 0.5) * scale;
        color.r += texture2D(tDiffuse, suv + dir * shift).r;
        color.g += texture2D(tDiffuse, suv).g;
        color.b += texture2D(tDiffuse, suv - dir * shift).b;
        total += 1.0;
      }
      color /= total;
    }

    // Local space refraction along the drawn stroke.
    if (uSlashStrength > 0.003) {
      float influence;
      vec2 bendDir = slashBend(vUv * uResolution, influence);
      float falloff = pow(influence, 1.45);
      float bend = falloff * uSlashStrength * uDistortion;
      vec2 offset = bendDir * bend * 0.024;
      float chroma = bend * 0.0035;
      vec2 suv = uv + offset;
      vec3 refracted;
      refracted.r = texture2D(tDiffuse, suv + bendDir * chroma).r;
      refracted.g = texture2D(tDiffuse, suv).g;
      refracted.b = texture2D(tDiffuse, suv - bendDir * chroma).b;
      color = mix(color, refracted, clamp(bend * 2.4, 0.0, 1.0));
      // Torn-space violet shimmer hugging the blade, additive only.
      color += vec3(0.28, 0.16, 0.5) * pow(influence, 3.0) * bend * 0.2;
    }

    // Purple-black space tint with a golden bloom on the impact frame.
    color = mix(color, color * vec3(0.9, 0.84, 1.08), uPulse * 0.45);
    color += uTint * uPulse * 0.12;

    float vignette = smoothstep(0.95, 0.22, length(centered) * 1.3);
    color *= mix(1.0, vignette, uVignette);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const composerVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export interface PostFxSettings {
  enabled: boolean;
  bloom: number;
  aberration: number;
  warp: number;
  vignette: number;
  /** Global multiplier for the slash-local distortion. */
  distortion: number;
}

/**
 * Tone-mapped render path: scene -> bloom -> screen-space magic distortion ->
 * sRGB output -> FXAA. The distortion is a plain fullscreen shader, so nothing
 * it does can alter the geometry that was actually cut.
 *
 * `enabled = false` falls straight back to a normal forward render, which is the
 * "one switch off" path used to prove slicing and physics do not depend on FX.
 */
export class PostProcessing {
  readonly settings: PostFxSettings = {
    enabled: true,
    bloom: 0.12,
    aberration: 0.0009,
    warp: 0.12,
    vignette: 0.26,
    distortion: 1,
  };

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private composer: EffectComposer;
  private magicPass: ShaderPass;
  private bloomPass: UnrealBloomPass;
  private fxaaPass: ShaderPass;
  private pulseLevel = 0;
  private elapsed = 0;

  private slashPts: THREE.Vector2[] = [];
  private slashCount = 0;
  private slashStrength = 0;
  private slashTarget = 0;

  /** Live strength of the stroke-local distortion (0 when idle). */
  get distortionStrength() {
    return this.slashStrength;
  }

  get distortionPoints() {
    return this.slashCount;
  }

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0,
      0.6,
      1.12,
    );
    this.composer.addPass(this.bloomPass);

    this.slashPts = Array.from({ length: SLASH_MAX }, () => new THREE.Vector2());

    this.magicPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uPulse: { value: 0 },
        uAberration: { value: this.settings.aberration },
        uWarp: { value: this.settings.warp },
        uVignette: { value: this.settings.vignette },
        uTint: { value: new THREE.Color(0xffcf87) },
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        uSlashPts: { value: this.slashPts },
        uSlashCount: { value: 0 },
        uSlashStrength: { value: 0 },
        uDistortion: { value: this.settings.distortion },
      },
      vertexShader: composerVertex,
      fragmentShader: composerFragment,
    });
    this.composer.addPass(this.magicPass);

    this.composer.addPass(new OutputPass());

    this.fxaaPass = new ShaderPass(FXAAShader);
    this.composer.addPass(this.fxaaPass);

    this.applySettings();
    this.updateFxaaResolution();
    window.addEventListener('resize', this.handleResize);
  }

  setEnabled(enabled: boolean) {
    this.settings.enabled = enabled;
    if (!enabled) {
      this.pulseLevel = 0;
      this.clearSlash();
      this.slashStrength = 0;
      this.magicPass.uniforms.uSlashStrength.value = 0;
    }
  }

  /**
   * Screen-space polyline the blade is currently sweeping. The distortion is
   * purely a fullscreen refraction, so it can never hide the geometry that was
   * actually cut. Points are in CSS pixels (same space as pointer events).
   */
  setSlash(points: ReadonlyArray<{ x: number; y: number }>, strength: number) {
    if (!this.settings.enabled || points.length === 0) return;
    const count = Math.min(points.length, SLASH_MAX);
    const last = points.length - 1;
    for (let i = 0; i < count; i++) {
      const src = points[count === 1 ? 0 : Math.round((i / (count - 1)) * last)];
      this.slashPts[i].set(src.x / window.innerWidth, 1 - src.y / window.innerHeight);
    }
    this.slashCount = count;
    this.magicPass.uniforms.uSlashCount.value = count;
    this.slashTarget = Math.min(1.5, Math.max(0, strength));
  }

  /** Fades the distortion out; points are kept so the last frame can linger. */
  clearSlash() {
    this.slashTarget = 0;
  }

  /** Called on a slash release; decays over a few frames. */
  pulse(strength: number) {
    if (!this.settings.enabled) return;
    this.pulseLevel = Math.min(1, Math.max(this.pulseLevel, strength));
  }

  applySettings() {
    this.bloomPass.strength = this.settings.bloom;
    this.magicPass.uniforms.uAberration.value = this.settings.aberration;
    this.magicPass.uniforms.uWarp.value = this.settings.warp;
    this.magicPass.uniforms.uVignette.value = this.settings.vignette;
    this.magicPass.uniforms.uDistortion.value = this.settings.distortion;
  }

  render(dt: number) {
    if (!this.settings.enabled) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.elapsed += dt;
    this.pulseLevel = Math.max(0, this.pulseLevel - dt * 3.2);
    this.magicPass.uniforms.uPulse.value = this.pulseLevel;

    // Fast attack while drawing, softer release so the bent space relaxes.
    this.slashStrength += (this.slashTarget - this.slashStrength) * Math.min(1, dt * 10);
    if (this.slashTarget === 0 && this.slashStrength < 0.004) this.slashStrength = 0;
    this.magicPass.uniforms.uSlashStrength.value = this.slashStrength;

    this.composer.render(dt);
  }

  private updateFxaaResolution() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.fxaaPass.material.uniforms.resolution.value.set(1 / size.x, 1 / size.y);
  }

  private handleResize = () => {
    this.composer.setSize(window.innerWidth, window.innerHeight);
    this.bloomPass.setSize(window.innerWidth, window.innerHeight);
    this.magicPass.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    this.updateFxaaResolution();
  };

  dispose() {
    window.removeEventListener('resize', this.handleResize);
    this.composer.dispose();
  }
}
``````

---

// ===== FILE: src/core/QualityGovernor.ts =====

``````ts
export type QualityLevel = 0 | 1 | 2;

export interface QualityHooks {
  setGrassDensity: (fraction: number) => void;
  setShadowResolution: (size: number) => void;
  onLevelChange?: (level: QualityLevel, fps: number) => void;
}

interface QualityPreset {
  name: string;
  density: number;
  shadow: number;
}

const PRESETS: QualityPreset[] = [
  { name: '高', density: 1, shadow: 2048 },
  { name: '中', density: 0.6, shadow: 1024 },
  { name: '低', density: 0.35, shadow: 512 },
];

const WINDOW = 2;
const DOWNGRADE_FPS = [47, 34];
const UPGRADE_FPS = 56;

/**
 * Watches the frame rate and trims the two cheapest-to-lose quality knobs:
 * meadow density and shadow resolution. Post-processing and magic effects are
 * never touched here - those switches stay in the user's hands so the
 * "effects off" comparison always means what it says.
 */
export class QualityGovernor {
  enabled = true;
  private level: QualityLevel = 0;
  private accum = 0;
  private frames = 0;
  private goodWindows = 0;
  private cooldownWindows = 0;

  constructor(private hooks: QualityHooks) {}

  get currentLevel(): QualityLevel {
    return this.level;
  }

  get presetName() {
    return PRESETS[this.level].name;
  }

  update(dt: number) {
    if (!this.enabled) return;
    // A tab that was hidden or a long stall must not be read as a slow machine.
    if (dt > 0.5) {
      this.reset();
      return;
    }
    this.accum += dt;
    this.frames++;
    if (this.accum < WINDOW) return;

    const fps = this.frames / this.accum;
    this.accum = 0;
    this.frames = 0;

    if (this.cooldownWindows > 0) {
      this.cooldownWindows--;
      return;
    }

    if (this.level < 2 && fps < DOWNGRADE_FPS[this.level]) {
      this.apply((this.level + 1) as QualityLevel);
      return;
    }
    if (fps >= UPGRADE_FPS) {
      this.goodWindows++;
      // Three calm windows in a row before spending the pixels again.
      if (this.goodWindows >= 3 && this.level > 0) {
        this.apply((this.level - 1) as QualityLevel);
        this.goodWindows = 0;
      }
      return;
    }
    this.goodWindows = 0;
  }

  private apply(level: QualityLevel) {
    this.level = level;
    const preset = PRESETS[level];
    this.hooks.setGrassDensity(preset.density);
    this.hooks.setShadowResolution(preset.shadow);
    this.hooks.onLevelChange?.(level, 0);
    // Give the GPU a couple of windows to settle before judging again.
    this.cooldownWindows = 3;
    this.goodWindows = 0;
  }

  reset() {
    this.accum = 0;
    this.frames = 0;
    this.goodWindows = 0;
    this.cooldownWindows = 0;
  }

  /** Forces a preset; used by the debug panel and the automated tests. */
  setLevel(level: QualityLevel) {
    this.apply(level);
  }
}
``````

---

// ===== FILE: src/core/ResourceManager.ts =====

``````ts
import * as THREE from 'three';

/**
 * Central registry for GPU resources so a scene reset does not leak.
 * Factories register what they create; sliced geometries are released
 * explicitly when their piece disappears.
 */
export class ResourceManager {
  private geometries = new Set<THREE.BufferGeometry>();
  private materials = new Set<THREE.Material>();
  private textures = new Set<THREE.Texture>();

  trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }

  trackMaterial<T extends THREE.Material>(material: T): T {
    this.materials.add(material);
    return material;
  }

  trackTexture<T extends THREE.Texture>(texture: T): T {
    this.textures.add(texture);
    return texture;
  }

  releaseGeometry(geometry?: THREE.BufferGeometry | null) {
    if (!geometry) return;
    this.geometries.delete(geometry);
    geometry.dispose();
  }

  /** Disposes every registered geometry, material and texture. */
  clear(keepMaterials = false) {
    for (const g of this.geometries) g.dispose();
    this.geometries.clear();
    if (!keepMaterials) {
      for (const m of this.materials) m.dispose();
      this.materials.clear();
    }
    for (const t of this.textures) t.dispose();
    this.textures.clear();
  }

  get counts() {
    return {
      geometries: this.geometries.size,
      materials: this.materials.size,
      textures: this.textures.size,
    };
  }
}
``````

---

// ===== FILE: src/core/SceneManager.ts =====

``````ts
import * as THREE from 'three';

/**
 * Owns the renderer, scene and camera. No gameplay logic lives here.
 */
export class SceneManager {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly clock = new THREE.Clock();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    // The main loop owns the reset so a post-processed frame reports the total
    // number of draw calls instead of only the last fullscreen pass.
    this.renderer.info.autoReset = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8fc4ea);
    // A soft haze band keeps the far plane from ending in a hard line; it also
    // turns the distant mountain ring into silhouettes.
    this.scene.fog = new THREE.Fog(0xdcecf6, 55, 330);

    this.camera = new THREE.PerspectiveCamera(
      72,
      window.innerWidth / window.innerHeight,
      0.05,
      600,
    );
    this.camera.position.set(0, 2.2, 9);

    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = () => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
``````

---

// ===== FILE: src/debug/DebugVisuals.ts =====

``````ts
import * as THREE from 'three';
import type { PhysicsWorld } from '../core/PhysicsWorld';
import type { CutPlaneSolution } from '../slicing/CutPlaneSolver';

const planeFragment = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vec2 grid = abs(fract(vUv * 12.0) - 0.5);
    float line = smoothstep(0.46, 0.5, max(grid.x, grid.y));
    float alpha = 0.055 + line * 0.28;
    gl_FragColor = vec4(vec3(0.35, 0.95, 1.0), alpha);
  }
`;

const planeVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Optional overlays used to verify that the visual cut matches the geometric
 * cut: the exact cutting plane, the two projection rays and every physics
 * collider in the world.
 */
export class DebugVisuals {
  showCutPlane = false;
  showRays = false;
  showColliders = false;

  private planeMesh: THREE.Mesh;
  private planeOutline: THREE.LineSegments;
  private rayLines: THREE.LineSegments;
  private colliderLines: THREE.LineSegments;
  private colliderGeometry = new THREE.BufferGeometry();
  private hasPlane = false;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.PlaneGeometry(1, 1);
    const material = new THREE.ShaderMaterial({
      vertexShader: planeVertex,
      fragmentShader: planeFragment,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.planeMesh = new THREE.Mesh(geometry, material);
    this.planeMesh.renderOrder = 12;
    this.planeMesh.visible = false;
    scene.add(this.planeMesh);

    this.planeOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)),
      new THREE.LineBasicMaterial({ color: 0x66e6ff, transparent: true, opacity: 0.8 }),
    );
    this.planeOutline.visible = false;
    scene.add(this.planeOutline);

    const rayGeometry = new THREE.BufferGeometry();
    rayGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    this.rayLines = new THREE.LineSegments(
      rayGeometry,
      new THREE.LineBasicMaterial({ color: 0xffc95c, transparent: true, opacity: 0.9 }),
    );
    this.rayLines.visible = false;
    scene.add(this.rayLines);

    this.colliderLines = new THREE.LineSegments(
      this.colliderGeometry,
      new THREE.LineBasicMaterial({ color: 0x4cffa8, transparent: true, opacity: 0.55 }),
    );
    this.colliderLines.visible = false;
    this.colliderLines.frustumCulled = false;
    scene.add(this.colliderLines);
  }

  setCutPlane(solution: CutPlaneSolution | null, size = 14) {
    this.hasPlane = !!solution;
    if (!solution) {
      this.planeMesh.visible = false;
      this.planeOutline.visible = false;
      return;
    }
    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      solution.plane.normal,
    );
    for (const obj of [this.planeMesh, this.planeOutline]) {
      obj.position.copy(solution.worldCenter);
      obj.quaternion.copy(quaternion);
      obj.scale.set(size, size, 1);
      obj.visible = this.showCutPlane;
    }
  }

  setRays(solution: CutPlaneSolution | null, distance: number) {
    if (!solution) {
      this.rayLines.visible = false;
      return;
    }
    const positions = this.rayLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const a = solution.rayStart.origin;
    const b = solution.rayStart.at(distance, new THREE.Vector3());
    const c = solution.rayEnd.origin;
    const d = solution.rayEnd.at(distance, new THREE.Vector3());
    positions.setXYZ(0, a.x, a.y, a.z);
    positions.setXYZ(1, b.x, b.y, b.z);
    positions.setXYZ(2, c.x, c.y, c.z);
    positions.setXYZ(3, d.x, d.y, d.z);
    positions.needsUpdate = true;
    this.rayLines.visible = this.showRays;
  }

  updateColliders(physics: PhysicsWorld) {
    if (!this.showColliders) {
      this.colliderLines.visible = false;
      return;
    }
    const geometry = physics.buildDebugGeometry();
    if (geometry) {
      this.colliderLines.geometry.dispose();
      this.colliderLines.geometry = geometry;
      this.colliderGeometry = geometry;
      this.colliderLines.visible = true;
    } else {
      this.colliderLines.visible = false;
    }
  }

  refreshVisibility() {
    this.planeMesh.visible = this.showCutPlane && this.hasPlane;
    this.planeOutline.visible = this.showCutPlane && this.hasPlane;
    this.rayLines.visible = this.showRays;
    this.colliderLines.visible = this.showColliders;
  }
}
``````

---

// ===== FILE: src/destruction/DestructionSystem.ts =====

``````ts
import * as THREE from 'three';
import { PhysicsWorld, RAPIER } from '../core/PhysicsWorld';
import { ResourceManager } from '../core/ResourceManager';
import { MeshSlicer, type CapTint, type SlicePieceData } from '../slicing/MeshSlicer';

export type RigidBodyKind = THREE.Mesh | THREE.Group;

export type EntityTag = 'prop' | 'building' | 'terrain';

export interface SliceableEntity {
  id: number;
  mesh: THREE.Mesh;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  volume: number;
  radius: number;
  surfaceMaterial: THREE.Material;
  capMaterial: THREE.Material;
  tag: EntityTag;
  /** Terrain interior tint, expressed in this mesh's local space. */
  capTint: CapTint | null;
  impactResponse: ImpactResponse | null;
  friction: number;
  sleeping: () => boolean;
}

export interface RegisterOptions {
  surfaceMaterial: THREE.Material;
  capMaterial: THREE.Material;
  /** Volume in units^3, used for piece bookkeeping. */
  volume: number;
  tag?: EntityTag;
  capTint?: CapTint | null;
  /** Asymmetric response to a slash, used to keep terrain bottoms planted. */
  impactResponse?: ImpactResponse | null;
  linearDamping?: number;
  angularDamping?: number;
  /** Collider friction; lower values let severed terrain slabs slide apart. */
  friction?: number;
  /** Set for halves produced by a cut (small ones skip the shadow pass). */
  debris?: boolean;
}

/**
 * Lets heavy solids behave like a cut hillside: the slab above the cut takes
 * the hit and topples, the base barely moves.
 */
export interface ImpactResponse {
  /** Impulse multiplier for pieces above the cut line. */
  upper: number;
  /** Impulse multiplier for pieces below the cut line. */
  lower: number;
  /** Extra linear/angular damping added to the lower piece. */
  lowerDamping?: number;
  /** Extra upward speed (m/s) added to the upper piece. */
  upperLift?: number;
}

export interface SliceImpact {
  /** Normalised direction the slash travels. */
  direction: THREE.Vector3;
  /** Impulse speed applied to each new piece, m/s. */
  speed: number;
}

let nextEntityId = 1;

/**
 * Turns meshes into sliceable physical entities and replaces them with two
 * independent halves whenever a plane cuts through them.
 */
export class DestructionSystem {
  readonly entities: SliceableEntity[] = [];
  maxPieces = 420;
  /** Total number of successful cuts, exposed in the debug panel. */
  sliceCount = 0;
  /** Fired for every freshly spawned half so factories can re-dress it. */
  onPieceSpawned: ((entity: SliceableEntity, source: SliceableEntity) => void) | null = null;
  /** Cut centres produced by the most recent `sliceWithPlane` call. */
  readonly recentCuts: Array<{ position: THREE.Vector3; tag: EntityTag }> = [];

  constructor(
    private scene: THREE.Scene,
    private physics: PhysicsWorld,
    private resources: ResourceManager,
  ) {}

  /** Adds a mesh as a dynamic rigid body and starts tracking it. */
  register(mesh: THREE.Mesh, options: RegisterOptions): SliceableEntity {
    // Tiny debris is not worth a shadow-map draw call; the shadow volume is the
    // single most expensive part of a 300-piece collapse.
    const castsShadow = !options.debris || options.volume >= 0.09;
    mesh.castShadow = castsShadow;
    mesh.receiveShadow = true;
    mesh.updateMatrixWorld(true);
    if (!mesh.parent) this.scene.add(mesh);

    const pos = mesh.position;
    const quat = mesh.quaternion;
    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
        .setLinearDamping(options.linearDamping ?? 0.05)
        .setAngularDamping(options.angularDamping ?? 0.3)
        // Continuous collision only pays off for the big slabs and props; for
        // bricks and chips the per-step travel is far below their own size.
        .setCcdEnabled(options.volume >= 0.4),
    );

    const collider = this.createCollider(mesh.geometry, body, options.friction ?? 0.85, options.volume);
    const geometry = mesh.geometry;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();

    const entity: SliceableEntity = {
      id: nextEntityId++,
      mesh,
      body,
      collider,
      volume: options.volume,
      radius: geometry.boundingSphere?.radius ?? 0.5,
      surfaceMaterial: options.surfaceMaterial,
      capMaterial: options.capMaterial,
      tag: options.tag ?? 'prop',
      capTint: options.capTint ?? null,
      impactResponse: options.impactResponse ?? null,
      friction: options.friction ?? 0.85,
      sleeping: () => body.isSleeping(),
    };
    mesh.userData.entityId = entity.id;
    this.entities.push(entity);
    return entity;
  }

  private createCollider(
    geometry: THREE.BufferGeometry,
    body: RAPIER.RigidBody,
    friction: number,
    volume: number,
  ): RAPIER.Collider {
    geometry.computeBoundingBox();
    const size = new THREE.Vector3();
    geometry.boundingBox!.getSize(size);

    let desc: RAPIER.ColliderDesc | null = null;
    if (volume < 0.04) {
      // Chips: a box collider is an order of magnitude cheaper to build and to
      // generate contacts with, and at this size the difference is invisible.
      desc = RAPIER.ColliderDesc.cuboid(
        Math.max(size.x * 0.5, 0.01),
        Math.max(size.y * 0.5, 0.01),
        Math.max(size.z * 0.5, 0.01),
      );
    } else {
      const position = geometry.getAttribute('position') as THREE.BufferAttribute;
      // Large slices (hills) carry >1000 vertices; the hull of every second or
      // third point is visually identical and much cheaper to collide.
      const stride = position.count > 900 ? 3 : position.count > 420 ? 2 : 1;
      const points = new Float32Array(Math.ceil(position.count / stride) * 3);
      for (let i = 0, o = 0; i < position.count; i += stride, o += 3) {
        points[o] = position.getX(i);
        points[o + 1] = position.getY(i);
        points[o + 2] = position.getZ(i);
      }
      desc = RAPIER.ColliderDesc.convexHull(points);
    }

    if (!desc) {
      // Degenerate hull: fall back to the bounding box.
      desc = RAPIER.ColliderDesc.cuboid(
        Math.max(size.x * 0.5, 0.01),
        Math.max(size.y * 0.5, 0.01),
        Math.max(size.z * 0.5, 0.01),
      );
    }
    desc.setFriction(friction).setRestitution(0.02).setDensity(1);
    // Needed for the contact-driven debris audio.
    desc.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    return this.physics.world.createCollider(desc, body);
  }

  /** World-space bounding-sphere test against the plane, then a real cut. */
  sliceWithPlane(
    worldPlane: THREE.Plane,
    impact: SliceImpact,
    range?: { origin: THREE.Vector3; maxDistance: number },
    filter?: (entity: SliceableEntity) => boolean,
  ): number {
    const candidates: SliceableEntity[] = [];
    this.recentCuts.length = 0;
    for (const entity of this.entities) {
      const c = entity.mesh.position;
      const distance = worldPlane.distanceToPoint(c);
      if (Math.abs(distance) > entity.radius * 1.02) continue;
      if (range && c.distanceTo(range.origin) - entity.radius > range.maxDistance) continue;
      if (filter && !filter(entity)) continue;
      candidates.push(entity);
    }

    let cuts = 0;
    for (const entity of candidates) {
      if (this.sliceEntity(entity, worldPlane, impact)) cuts++;
    }
    this.sliceCount += cuts;
    return cuts;
  }

  /** Cuts a single entity. Returns false when the plane misses it. */
  sliceEntity(entity: SliceableEntity, worldPlane: THREE.Plane, impact: SliceImpact): boolean {
    entity.mesh.updateMatrixWorld(true);
    const worldMatrix = entity.mesh.matrixWorld.clone();
    const inverse = worldMatrix.clone().invert();
    const localPlane = worldPlane.clone().applyMatrix4(inverse);

    const result = MeshSlicer.slice(entity.mesh.geometry, localPlane, { capTint: entity.capTint });
    if (!result.positive || !result.negative) {
      result.positive?.geometry.dispose();
      result.negative?.geometry.dispose();
      return false;
    }

    const worldQuaternion = new THREE.Quaternion();
    entity.mesh.getWorldQuaternion(worldQuaternion);
    const sourceCenter = entity.mesh.position.clone();
    const cutCenter = worldPlane.projectPoint(sourceCenter, new THREE.Vector3());
    this.recentCuts.push({ position: cutCenter.clone(), tag: entity.tag });

    this.removeEntity(entity);

    const planeNormal = worldPlane.normal.clone().normalize();
    const slashDir = impact.direction.clone().normalize();
    const impulse = { normal: planeNormal, slashDir, speed: impact.speed };

    this.spawnPiece(result.positive, entity, worldMatrix, worldQuaternion, cutCenter.y, 1, impulse);
    this.spawnPiece(result.negative, entity, worldMatrix, worldQuaternion, cutCenter.y, -1, impulse);

    // Fresh debris must be able to topple whatever it was attached to.
    this.wakeNear(sourceCenter, entity.radius + 3.5);
    this.enforcePieceLimit();
    return true;
  }

  private spawnPiece(
    piece: SlicePieceData,
    sourceEntity: SliceableEntity,
    sourceMatrix: THREE.Matrix4,
    worldQuaternion: THREE.Quaternion,
    cutY: number,
    side: 1 | -1,
    impulse: { normal: THREE.Vector3; slashDir: THREE.Vector3; speed: number },
  ) {
    const worldPosition = piece.centroid.clone().applyMatrix4(sourceMatrix);

    const mesh = new THREE.Mesh(piece.geometry, [
      sourceEntity.surfaceMaterial,
      sourceEntity.capMaterial,
    ]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.copy(worldPosition);
    mesh.quaternion.copy(worldQuaternion);
    this.scene.add(mesh);

    // The tint describes the source solid, so halves inherit it unchanged.
    const capTint = sourceEntity.capTint;

    const entity = this.register(mesh, {
      surfaceMaterial: sourceEntity.surfaceMaterial,
      capMaterial: sourceEntity.capMaterial,
      volume: piece.volume,
      tag: sourceEntity.tag,
      capTint,
      impactResponse: sourceEntity.impactResponse,
      friction: sourceEntity.friction,
      debris: true,
    });

    const response = sourceEntity.impactResponse;
    const isUpper = worldPosition.y >= cutY;
    const scale = response ? (isUpper ? response.upper : response.lower) : 1;

    // Push the halves apart along the plane normal and carry them with the slash.
    const velocity = impulse.slashDir.clone().multiplyScalar(impulse.speed * 0.55);
    velocity.addScaledVector(impulse.normal, side * impulse.speed * 0.5);
    if (response?.upperLift && isUpper) velocity.y += response.upperLift;
    velocity.multiplyScalar(scale);

    const mass = entity.body.mass();
    entity.body.applyImpulse(
      { x: velocity.x * mass, y: velocity.y * mass, z: velocity.z * mass },
      true,
    );
    const spin = 0.12 * mass * scale;
    entity.body.applyTorqueImpulse(
      {
        x: (Math.random() - 0.5) * spin,
        y: (Math.random() - 0.5) * spin,
        z: (Math.random() - 0.5) * spin,
      },
      true,
    );

    // Terrain bases should stay put instead of sliding around.
    if (response?.lowerDamping && !isUpper) {
      entity.body.setLinearDamping(response.lowerDamping);
      entity.body.setAngularDamping(response.lowerDamping);
    }

    this.onPieceSpawned?.(entity, sourceEntity);
    return entity;
  }

  /** Wakes every body near a cut so unsupported structures actually fall. */
  wakeNear(position: THREE.Vector3, radius: number) {
    const limit = radius * radius;
    for (const entity of this.entities) {
      if (!entity.body.isSleeping()) continue;
      if (entity.mesh.position.distanceToSquared(position) <= limit) entity.body.wakeUp();
    }
  }

  removeEntity(entity: SliceableEntity) {
    const index = this.entities.indexOf(entity);
    if (index >= 0) this.entities.splice(index, 1);
    this.scene.remove(entity.mesh);
    // Decorations (grass tufts etc.) are owned by the piece mesh.
    const dispose = entity.mesh.userData.dispose as (() => void) | undefined;
    dispose?.();
    this.resources.releaseGeometry(entity.mesh.geometry);
    if (entity.body) this.physics.world.removeRigidBody(entity.body);
  }

  /** Drops the smallest piece once the budget is exceeded. */
  private enforcePieceLimit() {
    while (this.entities.length > this.maxPieces) {
      let smallest: SliceableEntity | null = null;
      for (const entity of this.entities) {
        if (!smallest || entity.volume < smallest.volume) smallest = entity;
      }
      if (!smallest) break;
      this.removeEntity(smallest);
    }
  }

  /** Copies simulated transforms back onto the render meshes. */
  sync() {
    for (const entity of this.entities) {
      const t = entity.body.translation();
      const r = entity.body.rotation();
      entity.mesh.position.set(t.x, t.y, t.z);
      entity.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }

  clear() {
    for (const entity of [...this.entities]) this.removeEntity(entity);
    this.entities.length = 0;
    this.sliceCount = 0;
  }

  get stats() {
    let triangles = 0;
    for (const entity of this.entities) {
      const position = entity.mesh.geometry.getAttribute('position');
      if (position) triangles += position.count / 3;
    }
    return {
      pieces: this.entities.length,
      triangles: Math.round(triangles),
      sliceCount: this.sliceCount,
    };
  }
}
``````

---

// ===== FILE: src/effects/MagicCircle.ts =====

``````ts
import * as THREE from 'three';

const LAYERS = [
  { texture: 0, size: 1, spin: 1.5, opacity: 0.3 },
  { texture: 1, size: 0.74, spin: -2.1, opacity: 0.24 },
  { texture: 2, size: 0.46, spin: 3.4, opacity: 0.28 },
];

const LIFE = 0.62;
const SLOTS = 2;

interface Layer {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  spin: number;
  baseOpacity: number;
}

interface Sigil {
  group: THREE.Group;
  layers: Layer[];
  life: number;
  size: number;
  spinPhase: number;
}

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

function canvas(size: number) {
  const element = document.createElement('canvas');
  element.width = size;
  element.height = size;
  return element;
}

/** Outer ring packed with rune glyphs, like the magic circle in the footage. */
function createRuneTexture(): THREE.CanvasTexture {
  const size = 512;
  const el = canvas(size);
  const ctx = el.getContext('2d')!;
  const rand = seeded(9137);
  const c = size / 2;

  ctx.translate(c, c);
  ctx.strokeStyle = 'rgba(255, 226, 168, 0.95)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 244, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 228, 0, Math.PI * 2);
  ctx.stroke();

  // Rune glyphs between the two rings.
  const glyphs = 24;
  for (let i = 0; i < glyphs; i++) {
    const angle = (i / glyphs) * Math.PI * 2;
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(0, -236);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 241, 205, 1)' : 'rgba(255, 202, 118, 0.9)';
    ctx.beginPath();
    const strokes = 2 + Math.floor(rand() * 3);
    for (let s = 0; s < strokes; s++) {
      const x1 = (rand() - 0.5) * 16;
      const x2 = (rand() - 0.5) * 16;
      ctx.moveTo(x1, -8 + rand() * 4);
      ctx.lineTo(x2, 8 - rand() * 4);
    }
    ctx.stroke();
    if (rand() > 0.55) {
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Fine tick ring inside the glyphs.
  ctx.strokeStyle = 'rgba(255, 214, 138, 0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2;
    const inner = i % 6 === 0 ? 196 : 204;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * 222, Math.sin(angle) * 222);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Concentric rings plus radial spokes: the structural part of the sigil. */
function createRingTexture(): THREE.CanvasTexture {
  const size = 512;
  const el = canvas(size);
  const ctx = el.getContext('2d')!;
  const c = size / 2;

  ctx.translate(c, c);
  ctx.strokeStyle = 'rgba(255, 232, 178, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 240, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.4;
  for (const radius of [212, 186, 120, 66]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 200, 110, 0.7)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 68, Math.sin(angle) * 68);
    ctx.lineTo(Math.cos(angle) * 184, Math.sin(angle) * 184);
    ctx.stroke();
  }

  // Dashed outer band.
  ctx.setLineDash([16, 12]);
  ctx.strokeStyle = 'rgba(255, 246, 216, 0.85)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 196, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Hexagram core with a bright centre. */
function createCoreTexture(): THREE.CanvasTexture {
  const size = 512;
  const el = canvas(size);
  const ctx = el.getContext('2d')!;
  const c = size / 2;

  ctx.translate(c, c);
  ctx.strokeStyle = 'rgba(255, 250, 232, 1)';
  ctx.lineWidth = 3;
  for (const offset of [0, Math.PI / 3]) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = offset + (i / 3) * Math.PI * 2;
      const x = Math.cos(angle) * 230;
      const y = Math.sin(angle) * 230;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 214, 138, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.stroke();

  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
  gradient.addColorStop(0, 'rgba(255, 255, 245, 0.95)');
  gradient.addColorStop(0.4, 'rgba(255, 220, 150, 0.45)');
  gradient.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, 60, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * The big animated magic circle that unfolds on release: three concentric
 * layers of runes and geometry, each spinning at its own rate and fading out
 * before it can obscure the destruction it just caused.
 */
export class MagicCircle {
  private scene: THREE.Scene;
  private geometry = new THREE.PlaneGeometry(1, 1);
  private textures: THREE.CanvasTexture[];
  private sigils: Sigil[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.textures = [createRuneTexture(), createRingTexture(), createCoreTexture()];
  }

  spawn(position: THREE.Vector3, quaternion: THREE.Quaternion, size: number) {
    const sigil = this.acquire();
    sigil.group.position.copy(position);
    sigil.group.quaternion.copy(quaternion);
    sigil.group.scale.setScalar(size * 0.35);
    sigil.group.visible = true;
    sigil.size = size;
    sigil.life = LIFE;
    sigil.spinPhase = 0;
    for (const layer of sigil.layers) {
      layer.material.opacity = 0;
      layer.mesh.rotation.z = Math.random() * Math.PI * 2;
    }
  }

  update(dt: number) {
    for (const sigil of this.sigils) {
      if (sigil.life <= 0) continue;
      sigil.life -= dt;
      if (sigil.life <= 0) {
        sigil.group.visible = false;
        continue;
      }
      const t = 1 - sigil.life / LIFE;
      const open = Math.min(1, t / 0.2);
      const scale = sigil.size * (0.35 + 0.65 * (1 - Math.pow(1 - open, 3)));
      sigil.group.scale.setScalar(scale);
      sigil.spinPhase += dt;

      const fadeIn = Math.min(1, t / 0.07);
      const fadeOut = Math.pow(1 - t, 1.5);
      for (const layer of sigil.layers) {
        layer.mesh.rotation.z = sigil.spinPhase * layer.spin;
        layer.material.opacity = layer.baseOpacity * fadeIn * fadeOut;
      }
    }
  }

  setVisible(visible: boolean) {
    for (const sigil of this.sigils) {
      if (!visible) {
        sigil.life = 0;
        sigil.group.visible = false;
      }
    }
  }

  reset() {
    for (const sigil of this.sigils) {
      sigil.life = 0;
      sigil.group.visible = false;
    }
  }

  private acquire(): Sigil {
    const free = this.sigils.find((sigil) => sigil.life <= 0);
    if (free) return free;
    if (this.sigils.length >= SLOTS) {
      // All busy: recycle whichever is closest to fading out.
      let oldest = this.sigils[0];
      for (const sigil of this.sigils) if (sigil.life < oldest.life) oldest = sigil;
      return oldest;
    }

    const group = new THREE.Group();
    group.visible = false;
    const layers: Layer[] = [];

    for (const spec of LAYERS) {
      const material = new THREE.MeshBasicMaterial({
        map: this.textures[spec.texture],
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.scale.setScalar(spec.size);
      mesh.renderOrder = 24;
      group.add(mesh);
      layers.push({ mesh, material, spin: spec.spin, baseOpacity: spec.opacity });
    }

    group.renderOrder = 24;
    this.scene.add(group);
    const sigil: Sigil = { group, layers, life: 0, size: 1, spinPhase: 0 };
    this.sigils.push(sigil);
    return sigil;
  }

  dispose() {
    for (const sigil of this.sigils) {
      this.scene.remove(sigil.group);
      for (const layer of sigil.layers) layer.material.dispose();
    }
    this.sigils.length = 0;
    this.geometry.dispose();
    for (const texture of this.textures) texture.dispose();
  }
}
``````

---

// ===== FILE: src/effects/ParticleSystem.ts =====

``````ts
import * as THREE from 'three';

interface Particle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
  gravity: number;
  drag: number;
}

const vertexShader = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (320.0 / max(-mv.z, 0.1));
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float dist = length(d);
    float alpha = smoothstep(0.5, 0.02, dist);
    if (alpha <= 0.001) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

/**
 * Lightweight additive particle pool used for sparks, dust and debris motes.
 * One draw call, fixed capacity, oldest particles recycled.
 */
export class ParticleSystem {
  readonly points: THREE.Points;
  capacity: number;

  private particles: Particle[] = [];
  private positions: Float32Array;
  private colors: Float32Array;
  private sizes: Float32Array;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private enabled = true;
  private budgetScale = 1;

  constructor(scene: THREE.Scene, capacity = 1600) {
    this.capacity = capacity;
    this.positions = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    this.sizes = new Float32Array(capacity);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 15;
    scene.add(this.points);
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.points.visible = enabled;
  }

  setBudgetScale(scale: number) {
    this.budgetScale = THREE.MathUtils.clamp(scale, 0, 4);
  }

  burst(
    origin: THREE.Vector3,
    count: number,
    options: {
      color?: THREE.ColorRepresentation;
      speed?: number;
      size?: number;
      life?: number;
      spread?: number;
      gravity?: number;
      drag?: number;
      direction?: THREE.Vector3;
    } = {},
  ) {
    if (!this.enabled) return;
    const color = new THREE.Color(options.color ?? 0xffcf7a);
    const speed = options.speed ?? 4;
    const size = options.size ?? 0.06;
    const life = options.life ?? 0.7;
    const spread = options.spread ?? 1;
    const amount = Math.round(count * this.budgetScale);

    for (let i = 0; i < amount; i++) {
      if (this.particles.length >= this.capacity) this.particles.shift();
      const dir = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
      ).normalize();
      if (options.direction) {
        dir.multiplyScalar(spread).add(options.direction).normalize();
      }
      const jitter = new THREE.Vector3(
        (Math.random() * 2 - 1) * 0.25,
        (Math.random() * 2 - 1) * 0.25,
        (Math.random() * 2 - 1) * 0.25,
      );
      this.particles.push({
        position: origin.clone().add(jitter),
        velocity: dir.multiplyScalar(speed * (0.4 + Math.random() * 0.9)),
        life,
        maxLife: life,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        gravity: options.gravity ?? 6,
        drag: options.drag ?? 1.6,
      });
    }
  }

  update(dt: number) {
    if (!this.enabled) {
      this.geometry.setDrawRange(0, 0);
      return;
    }

    const alive: Particle[] = [];
    let writeIndex = 0;
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.velocity.y -= p.gravity * dt;
      p.velocity.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.position.addScaledVector(p.velocity, dt);

      const t = p.life / p.maxLife;
      const o = writeIndex * 3;
      this.positions[o] = p.position.x;
      this.positions[o + 1] = p.position.y;
      this.positions[o + 2] = p.position.z;
      this.colors[o] = p.color.r * t;
      this.colors[o + 1] = p.color.g * t;
      this.colors[o + 2] = p.color.b * t;
      this.sizes[writeIndex] = p.size * (0.35 + t * 0.9);
      alive.push(p);
      writeIndex++;
    }

    this.particles = alive;
    this.geometry.setDrawRange(0, writeIndex);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
  }

  clear() {
    this.particles.length = 0;
    this.geometry.setDrawRange(0, 0);
  }

  get count() {
    return this.particles.length;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.points.parent?.remove(this.points);
  }
}
``````

---

// ===== FILE: src/effects/Shockwave.ts =====

``````ts
import * as THREE from 'three';

const LIFE = 0.44;
const POOL = 4;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uProgress;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;

    // Thin expanding ring plus a faint halo dragging behind it.
    float ring = exp(-pow((d - uProgress) / 0.12, 2.0));
    float halo = exp(-pow((d - uProgress * 0.86) / 0.34, 2.0)) * 0.16;
    float a = (ring + halo) * uOpacity * 0.55;
    if (a < 0.003) discard;

    gl_FragColor = vec4(uColor * (0.8 + a * 0.9), a);
  }
`;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

interface Wave {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  life: number;
  size: number;
}

/**
 * Fast expanding shockwave ring, billboarded so it always reads as a circle from
 * the player's point of view.
 */
export class Shockwave {
  private scene: THREE.Scene;
  private geometry = new THREE.PlaneGeometry(1, 1);
  private waves: Wave[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  spawn(position: THREE.Vector3, quaternion: THREE.Quaternion, size: number, color = 0xffd489) {
    const wave = this.acquire();
    wave.mesh.position.copy(position);
    wave.mesh.quaternion.copy(quaternion);
    wave.mesh.scale.setScalar(size);
    wave.mesh.visible = true;
    wave.material.uniforms.uColor.value.setHex(color);
    wave.material.uniforms.uProgress.value = 0.04;
    wave.material.uniforms.uOpacity.value = 1;
    wave.life = LIFE;
    wave.size = size;
  }

  update(dt: number) {
    for (const wave of this.waves) {
      if (wave.life <= 0) continue;
      wave.life -= dt;
      if (wave.life <= 0) {
        wave.mesh.visible = false;
        continue;
      }
      const t = 1 - wave.life / LIFE;
      const eased = 1 - Math.pow(1 - t, 2.4);
      wave.material.uniforms.uProgress.value = 0.05 + eased * 0.98;
      wave.material.uniforms.uOpacity.value = Math.pow(1 - t, 1.4);
    }
  }

  setVisible(visible: boolean) {
    if (!visible) {
      for (const wave of this.waves) {
        wave.life = 0;
        wave.mesh.visible = false;
      }
    }
  }

  reset() {
    this.setVisible(false);
  }

  private acquire(): Wave {
    const free = this.waves.find((wave) => wave.life <= 0);
    if (free) return free;

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffd489) },
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.visible = false;
    mesh.renderOrder = 25;
    this.scene.add(mesh);

    const wave: Wave = { mesh, material, life: 0, size: 1 };
    this.waves.push(wave);
    if (this.waves.length > POOL) this.waves.shift();
    return wave;
  }

  dispose() {
    for (const wave of this.waves) {
      this.scene.remove(wave.mesh);
      wave.material.dispose();
    }
    this.waves.length = 0;
    this.geometry.dispose();
  }
}
``````

---

// ===== FILE: src/effects/SpatialCracks.ts =====

``````ts
import * as THREE from 'three';

const LIFE = 0.5;
const MAX_QUADS = 160;
const MAX_VERTS = MAX_QUADS * 6;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float a = smoothstep(0.0, 0.45, across) * uOpacity;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor * (0.9 + a), a);
  }
`;

/**
 * Golden "space fracture" lines that rip across the slash. They are drawn in a
 * camera-facing plane because the cut plane itself contains the eye - anything
 * drawn inside it would be seen edge-on and vanish.
 */
export class SpatialCracks {
  private scene: THREE.Scene;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private mesh: THREE.Mesh;
  private positions: Float32Array;
  private uvs: Float32Array;
  private life = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.positions = new Float32Array(MAX_VERTS * 3);
    this.uvs = new Float32Array(MAX_VERTS * 2);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffe2a0) },
        uOpacity: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 26;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  spawn(
    center: THREE.Vector3,
    quaternion: THREE.Quaternion,
    direction: THREE.Vector3,
    size: number,
  ) {
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);

    // Slash axis expressed in the billboard plane.
    let ax = direction.dot(right);
    let ay = direction.dot(up);
    const axisLength = Math.hypot(ax, ay);
    if (axisLength < 0.25) {
      ax = 1;
      ay = 0;
    } else {
      ax /= axisLength;
      ay /= axisLength;
    }
    // Perpendicular to the slash inside the billboard.
    const px = -ay;
    const py = ax;

    let quad = 0;
    let cursor = 0;
    const extend = size * 0.5;
    const cracks = 9;

    const pushVertex = (x: number, y: number, u: number, v: number) => {
      if (quad >= MAX_QUADS) return;
      const world = center.clone().addScaledVector(right, x).addScaledVector(up, y);
      this.positions[cursor * 3] = world.x;
      this.positions[cursor * 3 + 1] = world.y;
      this.positions[cursor * 3 + 2] = world.z;
      this.uvs[cursor * 2] = u;
      this.uvs[cursor * 2 + 1] = v;
      cursor++;
    };

    for (let i = 0; i < cracks; i++) {
      const along = (Math.random() - 0.5) * extend * 1.7;
      const side = (Math.random() - 0.5) * size * 0.1;
      let p0x = ax * along + px * side;
      let p0y = ay * along + py * side;

      let angle = Math.atan2(py, px) + (Math.random() - 0.5) * 1.5;
      let width = size * 0.0032 * (0.7 + Math.random() * 0.9);
      const steps = 2 + Math.floor(Math.random() * 3);

      for (let s = 0; s < steps; s++) {
        angle += (Math.random() - 0.5) * 0.55;
        const length = size * (0.035 + Math.random() * 0.05);
        const p1x = p0x + Math.cos(angle) * length;
        const p1y = p0y + Math.sin(angle) * length;

        const dx = p1x - p0x;
        const dy = p1y - p0y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * width;
        const ny = (dx / len) * width;

        pushVertex(p0x - nx, p0y - ny, 0, 0);
        pushVertex(p0x + nx, p0y + ny, 1, 0);
        pushVertex(p1x + nx, p1y + ny, 1, 1);

        pushVertex(p0x - nx, p0y - ny, 0, 0);
        pushVertex(p1x + nx, p1y + ny, 1, 1);
        pushVertex(p1x - nx, p1y - ny, 0, 1);
        quad++;

        p0x = p1x;
        p0y = p1y;
        width *= 0.72;
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.uv.needsUpdate = true;
    this.geometry.setDrawRange(0, cursor);
    this.material.uniforms.uColor.value.setHex(0xffc46a);
    this.material.uniforms.uOpacity.value = 0.85;
    this.mesh.visible = cursor > 0;
    this.life = LIFE;
  }

  update(dt: number) {
    if (!this.mesh.visible) return;
    this.life -= dt;
    if (this.life <= 0) {
      this.mesh.visible = false;
      return;
    }
    const t = 1 - this.life / LIFE;
    const open = Math.min(1, t / 0.08);
    const flicker = 0.82 + Math.sin(t * 90) * 0.18;
    this.material.uniforms.uOpacity.value = open * Math.pow(1 - t, 1.6) * flicker * 0.85;
  }

  hide() {
    this.life = 0;
    this.mesh.visible = false;
  }

  get visible() {
    return this.mesh.visible;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}
``````

---

// ===== FILE: src/effects/SpellEffectManager.ts =====

``````ts
import * as THREE from 'three';
import { ParticleSystem } from './ParticleSystem';
import { SpellTrail } from './SpellTrail';
import { MagicCircle } from './MagicCircle';
import { Shockwave } from './Shockwave';
import { SpatialCracks } from './SpatialCracks';
import type { ScreenPoint } from '../slicing/CutPlaneSolver';

const TRAIL_DEPTH = 1.8;
const RING_AXIS = new THREE.Vector3(0, 0, 1);

interface PostPulse {
  pulse(strength: number): void;
  setSlash(points: ReadonlyArray<{ x: number; y: number }>, strength: number): void;
  clearSlash(): void;
}

interface RingEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  opacity: number;
  baseQuaternion: THREE.Quaternion;
  spin: number;
}

interface StreakEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  length: number;
  opacity: number;
}

/**
 * All visuals for the cleave spell: charge orb, blade trail, expanding spell
 * ring, slash streak, sparks, dust and the fullscreen flash.
 *
 * Every entry point is a no-op when `enabled` is false so the raw slicing and
 * physics pipeline can be validated without any of it.
 */
export class SpellEffectManager {
  enabled = true;
  readonly particles: ParticleSystem;
  readonly trail: SpellTrail;
  readonly magicCircle: MagicCircle;
  readonly shockwave: Shockwave;
  readonly cracks: SpatialCracks;

  private scene: THREE.Scene;
  private post: PostPulse | null;
  private orb: THREE.Sprite;
  private orbMaterial: THREE.SpriteMaterial;
  private rings: RingEffect[] = [];
  private streaks: StreakEffect[] = [];
  private ringPool: THREE.Mesh[] = [];
  private streakPool: THREE.Mesh[] = [];
  private flashEl: HTMLElement | null;
  private flashLevel = 0;
  private chargeTime = 0;
  private chargeEmitAccumulator = 0;
  private ringGeometry: THREE.RingGeometry;
  private ringMaterials: THREE.MeshBasicMaterial[] = [];
  private streakGeometry: THREE.PlaneGeometry;
  private streakMaterial: THREE.MeshBasicMaterial;
  private streakGlowMaterial: THREE.MeshBasicMaterial;
  private trailEmitAt = 0;

  constructor(scene: THREE.Scene, flashElement: HTMLElement | null, post: PostPulse | null = null) {
    this.scene = scene;
    this.post = post;
    this.flashEl = flashElement;
    this.trail = new SpellTrail(scene);
    this.particles = new ParticleSystem(scene, 1800);
    this.magicCircle = new MagicCircle(scene);
    this.shockwave = new Shockwave(scene);
    this.cracks = new SpatialCracks(scene);

    this.ringGeometry = new THREE.RingGeometry(0.93, 1, 96);
    this.streakGeometry = new THREE.PlaneGeometry(1, 1);
    this.streakMaterial = new THREE.MeshBasicMaterial({
      color: 0xfff2c8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.streakGlowMaterial = new THREE.MeshBasicMaterial({
      color: 0xffa93a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const orbTexture = SpellEffectManager.createOrbTexture();
    this.orbMaterial = new THREE.SpriteMaterial({
      map: orbTexture,
      color: 0xfff1c9,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    this.orb = new THREE.Sprite(this.orbMaterial);
    this.orb.scale.set(0.22, 0.22, 0.22);
    this.orb.renderOrder = 30;
    this.orb.visible = false;
    scene.add(this.orb);
  }

  private static createOrbTexture(): THREE.Texture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.25, 'rgba(255,241,201,0.95)');
    gradient.addColorStop(0.55, 'rgba(255,178,64,0.45)');
    gradient.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.orb.visible = false;
    this.trail.setVisible(enabled);
    if (!enabled) {
      this.trail.hide();
      this.post?.clearSlash();
    }
    this.particles.setEnabled(enabled);
    this.magicCircle.setVisible(enabled);
    this.shockwave.setVisible(enabled);
    if (!enabled) this.cracks.hide();
    if (!enabled) {
      for (const ring of this.rings) ring.mesh.visible = false;
      for (const streak of this.streaks) streak.mesh.visible = false;
      this.rings.length = 0;
      this.streaks.length = 0;
      this.flashLevel = 0;
    }
  }

  /** Places the charge orb on the cursor and leaks a few energy motes. */
  updateCharge(screenX: number, screenY: number, camera: THREE.PerspectiveCamera, dt: number) {
    if (!this.enabled) return;
    this.chargeTime += dt;
    const ndcX = (screenX / window.innerWidth) * 2 - 1;
    const ndcY = -(screenY / window.innerHeight) * 2 + 1;
    const dir = new THREE.Vector3(ndcX, ndcY, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    this.orb.position.copy(camera.position).addScaledVector(dir, TRAIL_DEPTH);
    const pulse = 1 + Math.sin(this.chargeTime * 22) * 0.16;
    const charge = THREE.MathUtils.clamp(this.chargeTime * 2.2, 0.55, 1.5);
    const scale = 0.2 * pulse * charge;
    this.orb.scale.set(scale, scale, scale);
    this.orb.visible = true;

    // Gathering energy already bends the space right under the cursor. Once the
    // blade exists the stroke polyline takes over, so only do this while idle.
    if (this.trail.activePoints < 2) {
      this.post?.setSlash(
        [{ x: screenX, y: screenY }],
        0.16 + Math.min(this.chargeTime * 0.25, 0.14),
      );
    }

    // A trickle of golden motes so the charge reads as "energy gathering".
    this.chargeEmitAccumulator += dt;
    if (this.chargeEmitAccumulator >= 0.045) {
      this.chargeEmitAccumulator = 0;
      this.particles.burst(this.orb.position, 1, {
        color: 0xffcf7a,
        speed: 0.55,
        size: 0.032,
        life: 0.5,
        gravity: -0.9,
        drag: 3.4,
        spread: 1.4,
      });
    }
  }

  showCharge() {
    this.chargeTime = 0;
    this.chargeEmitAccumulator = 0;
    this.orb.visible = this.enabled;
  }

  hideCharge() {
    this.orb.visible = false;
    this.chargeEmitAccumulator = 0;
    this.chargeTime = 0;
  }

  /** Draws the blade along the recorded stroke. */
  updateTrail(points: ScreenPoint[], camera: THREE.PerspectiveCamera, speed: number) {
    if (!this.enabled) return;
    this.trail.depth = TRAIL_DEPTH;
    this.trail.build(points, camera, speed);
    this.spillTrailMotes(speed);
    // Same polyline drives the local space distortion in the post pipeline.
    this.post?.setSlash(points, 0.34 + speed * 0.62);
  }

  /** Golden motes shed from the blade tip while the player drags. */
  private spillTrailMotes(speed: number) {
    const now = performance.now();
    if (now - this.trailEmitAt < 26) return;
    this.trailEmitAt = now;
    if (this.trail.activePoints < 2) return;
    this.particles.burst(this.trail.headPosition, 2, {
      color: 0xffd489,
      speed: 1.2 + speed * 2.4,
      size: 0.045,
      life: 0.3,
      gravity: -1.1,
      drag: 4.2,
      spread: 1.5,
    });
  }

  clearTrail() {
    this.trail.hide();
    this.post?.clearSlash();
  }

  /** Full release payload: streak, ring, flash and sparks. */
  castRelease(
    center: THREE.Vector3,
    normal: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    camera: THREE.PerspectiveCamera,
  ) {
    if (!this.enabled) return;

    const distance = center.distanceTo(camera.position);
    const ringSize = THREE.MathUtils.clamp(distance * 0.55, 1.4, 12);

    this.spawnRing(center, camera, ringSize);

    this.spawnStreak(center, normal, direction, Math.max(length, 1.6));

    // The full ceremony: layered rune circle, shockwave and space fractures.
    this.magicCircle.spawn(center, camera.quaternion, ringSize * 1.0);
    this.shockwave.spawn(center, camera.quaternion, ringSize * 1.9);
    this.cracks.spawn(center, camera.quaternion, direction, Math.max(length, 3) * 1.2);
    this.post?.pulse(0.3 + Math.min(length, 10) * 0.03);

    this.particles.burst(center, 46, {
      color: 0xffd489,
      speed: 7.5,
      size: 0.09,
      life: 0.55,
      gravity: 2.5,
      drag: 2.4,
      direction: direction.clone().multiplyScalar(0.5),
      spread: 1.1,
    });
    this.particles.burst(center, 26, {
      color: 0xfff8e6,
      speed: 3.2,
      size: 0.05,
      life: 0.4,
      gravity: -1,
      drag: 3,
      spread: 1,
    });

    this.flash(0.16);
  }

  /** Sparks and dust where the plane actually cut geometry. */
  impactBurst(position: THREE.Vector3, normal: THREE.Vector3, count = 14, dustColor = 0xd9c9a8) {
    if (!this.enabled) return;
    this.particles.burst(position, count, {
      color: 0xffe3a8,
      speed: 5.5,
      size: 0.07,
      life: 0.5,
      gravity: 7,
      drag: 1.4,
      direction: normal.clone().multiplyScalar(0.4),
      spread: 1.2,
    });
    this.particles.burst(position, Math.round(count * 0.6), {
      color: dustColor,
      speed: 1.6,
      size: 0.14,
      life: 0.9,
      gravity: -0.6,
      drag: 2.6,
      spread: 1,
    });
    // Heavier debris chips that fall fast and read as broken material.
    this.particles.burst(position, Math.round(count * 0.35), {
      color: 0xb49a76,
      speed: 3.6,
      size: 0.09,
      life: 1.1,
      gravity: 12,
      drag: 0.9,
      direction: normal.clone().multiplyScalar(0.2),
      spread: 1.4,
    });
  }

  /**
   * A ring lying in the cut plane would be seen edge-on (the plane passes
   * through the camera), so the sigil is billboarded to the viewer like the
   * magic circle in the reference footage.
   */
  private spawnRing(center: THREE.Vector3, camera: THREE.PerspectiveCamera, size: number) {
    this.makeRing(center, camera.quaternion, size, 1, 0xffab3d, 0.26, 0.7, 0.44);
    this.makeRing(center, camera.quaternion, size * 0.66, -1.6, 0xffe4a8, 0.18, 0.85, 0.34);
  }

  private makeRing(
    center: THREE.Vector3,
    baseQuaternion: THREE.Quaternion,
    size: number,
    spin: number,
    color: number,
    opacity: number,
    duration: number,
    startRatio: number,
  ) {
    let mesh = this.ringPool.find((m) => !m.visible);
    if (!mesh) {
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      this.ringMaterials.push(material);
      mesh = new THREE.Mesh(this.ringGeometry, material);
      mesh.renderOrder = 22;
      this.ringPool.push(mesh);
      this.scene.add(mesh);
    }
    (mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    mesh.visible = true;
    mesh.position.copy(center);
    mesh.quaternion.copy(baseQuaternion);
    mesh.scale.setScalar(size * startRatio);

    this.rings.push({
      mesh,
      life: duration,
      maxLife: duration,
      startScale: size * startRatio,
      endScale: size,
      opacity,
      baseQuaternion: baseQuaternion.clone(),
      spin,
    });
  }

  private spawnStreak(
    center: THREE.Vector3,
    normal: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
  ) {
    const buildMesh = (material: THREE.MeshBasicMaterial) => {
      let mesh = this.streakPool.find((m) => !m.visible && m.material === material);
      if (!mesh) {
        mesh = new THREE.Mesh(this.streakGeometry, material);
        mesh.renderOrder = 23;
        this.streakPool.push(mesh);
        this.scene.add(mesh);
      }
      return mesh;
    };

    const x = direction.clone().normalize();
    const z = normal.clone().normalize();
    const y = new THREE.Vector3().crossVectors(z, x).normalize();
    const basis = new THREE.Matrix4().makeBasis(x, y, z);
    const quaternion = new THREE.Quaternion().setFromRotationMatrix(basis);

    const core = buildMesh(this.streakMaterial);
    core.visible = true;
    core.position.copy(center);
    core.quaternion.copy(quaternion);
    core.scale.set(length, 0.32, 1);

    const glow = buildMesh(this.streakGlowMaterial);
    glow.visible = true;
    glow.position.copy(center);
    glow.quaternion.copy(quaternion);
    glow.scale.set(length, 1.1, 1);

    this.streaks.push({ mesh: core, life: 0.26, maxLife: 0.26, length, opacity: 0.95 });
    this.streaks.push({ mesh: glow, life: 0.34, maxLife: 0.34, length, opacity: 0.5 });
  }

  flash(amount: number) {
    if (!this.enabled) return;
    this.flashLevel = Math.max(this.flashLevel, amount);
  }

  update(dt: number) {
    this.trail.update(dt);
    this.particles.update(dt);
    this.magicCircle.update(dt);
    this.shockwave.update(dt);
    this.cracks.update(dt);

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.life -= dt;
      const t = 1 - ring.life / ring.maxLife;
      if (ring.life <= 0) {
        ring.mesh.visible = false;
        this.rings.splice(i, 1);
        continue;
      }
      const scale = THREE.MathUtils.lerp(ring.startScale, ring.endScale, 1 - Math.pow(1 - t, 3));
      ring.mesh.scale.setScalar(scale);
      ring.mesh.quaternion
        .copy(ring.baseQuaternion)
        .multiply(new THREE.Quaternion().setFromAxisAngle(RING_AXIS, ring.spin * t));
      (ring.mesh.material as THREE.MeshBasicMaterial).opacity = ring.opacity * (1 - t) ** 1.5;
    }

    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const streak = this.streaks[i];
      streak.life -= dt;
      const t = 1 - streak.life / streak.maxLife;
      if (streak.life <= 0) {
        streak.mesh.visible = false;
        this.streaks.splice(i, 1);
        continue;
      }
      const material = streak.mesh.material as THREE.MeshBasicMaterial;
      material.opacity = streak.opacity * (1 - t) ** 2;
      streak.mesh.scale.x = streak.length * (0.85 + 0.3 * t);
      streak.mesh.scale.y = streak.mesh.scale.y * (1 + dt * 2.5);
    }

    if (this.flashEl) {
      this.flashLevel = Math.max(0, this.flashLevel - dt * 2.4);
      this.flashEl.style.opacity = String(this.flashLevel);
    }
  }

  reset() {
    this.hideCharge();
    this.clearTrail();
    this.particles.clear();
    this.magicCircle.reset();
    this.shockwave.reset();
    this.cracks.hide();
    for (const ring of this.rings) ring.mesh.visible = false;
    for (const streak of this.streaks) streak.mesh.visible = false;
    this.rings.length = 0;
    this.streaks.length = 0;
    this.flashLevel = 0;
    if (this.flashEl) this.flashEl.style.opacity = '0';
  }

  /**
   * Test hook: every additive-blended mesh that would still draw this frame.
   * With effects disabled the list must be empty, so the acceptance test can
   * prove the "all visuals off" switch really leaves geometry alone.
   */
  visibleEffectObjects() {
    const out: Array<{
      type: string;
      name: string;
      x: number;
      y: number;
      z: number;
      material: string;
      order: number;
      draw: number;
      verts: number;
    }> = [];
    const isVisible = (object: THREE.Object3D) => {
      let node: THREE.Object3D | null = object;
      while (node) {
        if (!node.visible) return false;
        node = node.parent;
      }
      return true;
    };

    this.scene.traverse((object) => {
      if (!isVisible(object)) return;
      const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!material) return;
      const materials = Array.isArray(material) ? material : [material];
      const additive = materials.some(
        (entry) => (entry as THREE.MeshBasicMaterial).blending === THREE.AdditiveBlending,
      );
      if (!additive) return;
      const geometry = (object as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      const index = geometry?.getIndex();
      const positions = geometry?.getAttribute('position');
      out.push({
        type: object.type,
        name: object.name,
        x: +object.position.x.toFixed(2),
        y: +object.position.y.toFixed(2),
        z: +object.position.z.toFixed(2),
        material: materials[0].type,
        order: object.renderOrder,
        draw: geometry?.drawRange.count ?? 0,
        // Total vertices help tell pooled meshes apart.
        verts: positions?.count ?? (index ? index.count : 0),
      });
    });
    return out;
  }
}
``````

---

// ===== FILE: src/effects/SpellTrail.ts =====

``````ts
import * as THREE from 'three';
import type { ScreenPoint } from '../slicing/CutPlaneSolver';

const MAX_POINTS = 320;
const SUBDIVISIONS = 5;

const vertexShader = /* glsl */ `
  attribute float aSpeed;
  varying float vAcross;
  varying float vAlong;
  varying float vSpeed;
  void main() {
    vAcross = uv.x;
    vAlong = uv.y;
    vSpeed = aSpeed;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uGlowColor;
  uniform vec3 uEdgeColor;
  uniform float uIntensity;
  uniform float uTime;
  varying float vAcross;
  varying float vAlong;
  varying float vSpeed;

  void main() {
    float d = abs(vAcross * 2.0 - 1.0);
    float s = max(1.0 - d, 0.0);

    // Energy ridges travelling from the tail toward the blade tip.
    float flow = sin(vAlong * 30.0 - uTime * 15.0);
    float ridge = smoothstep(0.45, 1.0, flow);

    float glow = pow(s, 0.85) * (0.65 + ridge * 0.45 + vSpeed * 0.45);
    float core = pow(s, 4.5) * (0.75 + ridge * 0.5);
    // Violet fringe living on the outer half of the blade.
    float rim = smoothstep(0.25, 1.0, d) * pow(s, 0.65);

    float head = smoothstep(0.74, 1.0, vAlong);
    float tail = smoothstep(0.0, 0.42, vAlong);

    vec3 color =
      uGlowColor * glow * 1.15 +
      uCoreColor * core * 0.95 +
      uEdgeColor * rim * (0.65 + vSpeed * 0.7);
    color += uCoreColor * head * (0.15 + vSpeed * 0.3);

    float alpha = clamp(
      (glow * 0.62 + core * 1.0 + rim * 0.3) * tail * uIntensity,
      0.0,
      1.0
    );
    gl_FragColor = vec4(color, alpha);
  }
`;

/**
 * Screen-space magic blade: the stroke points are smoothed with a Catmull-Rom
 * spline, projected to a fixed depth in front of the camera and extruded into
 * a camera-facing ribbon.
 *
 * Width and brightness follow the local pointer speed (slow = thin and calm,
 * fast = thick and hot), an animated ridge pattern flows toward the tip, and a
 * crescent sprite sits on the leading edge so the stroke reads as a blade.
 */
export class SpellTrail {
  readonly mesh: THREE.Mesh;
  depth = 1.8;
  intensity = 1;
  widthScale = 1;
  /** World-space position of the blade tip after the last build. */
  readonly headPosition = new THREE.Vector3();
  activePoints = 0;

  private geometry: THREE.BufferGeometry;
  private positions: Float32Array;
  private uvs: Float32Array;
  private speeds: Float32Array;
  private indices: Uint16Array;
  private material: THREE.ShaderMaterial;
  private indexCount = 0;

  private tip: THREE.Sprite;
  private tipMaterial: THREE.SpriteMaterial;
  private tipTexture: THREE.CanvasTexture;

  private smoothed: THREE.Vector2[] = [];
  private worldPoints: THREE.Vector3[] = [];
  private time = 0;

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(MAX_POINTS * 2 * 3);
    this.uvs = new Float32Array(MAX_POINTS * 2 * 2);
    this.speeds = new Float32Array(MAX_POINTS * 2);
    this.indices = new Uint16Array((MAX_POINTS - 1) * 6);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));
    this.geometry.setAttribute('aSpeed', new THREE.BufferAttribute(this.speeds, 1));
    this.geometry.setIndex(new THREE.BufferAttribute(this.indices, 1));
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uCoreColor: { value: new THREE.Color(0xfff2d2) },
        uGlowColor: { value: new THREE.Color(0xffa62e) },
        uEdgeColor: { value: new THREE.Color(0x9a6bff) },
        uIntensity: { value: 1 },
        uTime: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    scene.add(this.mesh);

    this.tipTexture = SpellTrail.createCrescentTexture();
    this.tipMaterial = new THREE.SpriteMaterial({
      map: this.tipTexture,
      color: 0xffe9bd,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    this.tip = new THREE.Sprite(this.tipMaterial);
    this.tip.renderOrder = 21;
    this.tip.visible = false;
    scene.add(this.tip);

    this.hide();
  }

  /** A bright arc that reads as the leading crescent edge of the blade. */
  private static createCrescentTexture(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const cx = size * 0.5;
    const cy = size * 0.5;
    const radius = size * 0.29;

    ctx.lineCap = 'round';

    // Wide golden halo behind the edge.
    ctx.strokeStyle = 'rgba(255,186,86,0.9)';
    ctx.shadowColor = 'rgba(255,170,60,0.95)';
    ctx.shadowBlur = 46;
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -0.95, 0.95);
    ctx.stroke();

    // White-hot inner core of the arc.
    ctx.strokeStyle = 'rgba(255,250,236,1)';
    ctx.shadowColor = 'rgba(255,244,210,1)';
    ctx.shadowBlur = 20;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, -0.85, 0.85);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  setVisible(visible: boolean) {
    this.mesh.visible = visible;
    if (!visible) this.tip.visible = false;
  }

  hide() {
    this.indexCount = 0;
    this.activePoints = 0;
    this.mesh.visible = false;
    this.tip.visible = false;
    this.geometry.setDrawRange(0, 0);
  }

  /** Advances the flowing energy ridges along the blade. */
  update(dt: number) {
    this.time += dt;
    this.material.uniforms.uTime.value = this.time;
  }

  /** Rebuilds the ribbon from the raw stroke samples. */
  build(points: ScreenPoint[], camera: THREE.PerspectiveCamera, speed: number) {
    if (points.length < 2) return this.hide();

    this.smooth(points);
    const n = Math.min(this.smoothed.length, MAX_POINTS);
    if (n < 2) return this.hide();

    const viewDir = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const world = new THREE.Vector3();

    this.worldPoints.length = 0;
    for (let i = 0; i < n; i++) {
      const p = this.smoothed[i];
      const ndcX = (p.x / window.innerWidth) * 2 - 1;
      const ndcY = -(p.y / window.innerHeight) * 2 + 1;
      world.set(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize();
      this.worldPoints.push(world.clone().multiplyScalar(this.depth).add(camera.position));
    }

    const halfWidth = this.depth * 0.075 * this.widthScale;
    const posArr = this.positions;
    const uvArr = this.uvs;
    const speedArr = this.speeds;

    for (let i = 0; i < n; i++) {
      const current = this.worldPoints[i];
      const prev = this.worldPoints[Math.max(0, i - 1)];
      const next = this.worldPoints[Math.min(n - 1, i + 1)];
      tangent.copy(next).sub(prev);
      if (tangent.lengthSq() < 1e-10) tangent.set(1, 0, 0);
      viewDir.copy(current).sub(camera.position).normalize();
      side.crossVectors(tangent, viewDir).normalize();

      // Local pointer speed measured on the smoothed screen polyline: slow
      // strokes stay thin and calm, fast flicks fatten and heat up.
      const prevScreen = this.smoothed[Math.max(0, i - 1)];
      const step = Math.hypot(
        this.smoothed[i].x - prevScreen.x,
        this.smoothed[i].y - prevScreen.y,
      );
      const localSpeed = THREE.MathUtils.clamp(step / 14, 0, 1);

      // Taper: thin at the tail, thick at the head.
      const along = n === 1 ? 1 : i / (n - 1);
      const taper = 0.35 + 0.65 * Math.pow(along, 0.55);
      const w = halfWidth * taper * (0.82 + localSpeed * 0.5);

      const o = i * 6;
      posArr[o] = current.x + side.x * w;
      posArr[o + 1] = current.y + side.y * w;
      posArr[o + 2] = current.z + side.z * w;
      posArr[o + 3] = current.x - side.x * w;
      posArr[o + 4] = current.y - side.y * w;
      posArr[o + 5] = current.z - side.z * w;

      const u = i * 4;
      uvArr[u] = 0;
      uvArr[u + 1] = along;
      uvArr[u + 2] = 1;
      uvArr[u + 3] = along;

      speedArr[i * 2] = localSpeed;
      speedArr[i * 2 + 1] = localSpeed;

      if (i < n - 1) {
        const base = i * 2;
        const idx = i * 6;
        this.indices[idx] = base;
        this.indices[idx + 1] = base + 1;
        this.indices[idx + 2] = base + 2;
        this.indices[idx + 3] = base + 1;
        this.indices[idx + 4] = base + 3;
        this.indices[idx + 5] = base + 2;
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.uv.needsUpdate = true;
    this.geometry.attributes.aSpeed.needsUpdate = true;
    this.geometry.index!.needsUpdate = true;
    this.indexCount = (n - 1) * 6;
    this.activePoints = n;
    this.geometry.setDrawRange(0, this.indexCount);

    const heat = THREE.MathUtils.clamp(0.75 + speed * 0.5, 0.75, 1.35) * this.intensity;
    this.material.uniforms.uIntensity.value = heat;
    this.mesh.visible = true;

    this.updateTip(n, speed);
  }

  /** Crescent blade on the leading edge, rotated to follow the stroke tangent. */
  private updateTip(n: number, speed: number) {
    const head = this.worldPoints[n - 1];
    this.headPosition.copy(head);

    const a = this.smoothed[n - 2];
    const b = this.smoothed[n - 1];
    // Screen-space angle, mapped into the sprite's y-up UV space.
    this.tipMaterial.rotation = -Math.atan2(b.y - a.y, b.x - a.x);

    const scale = this.depth * 0.15 * this.widthScale * (0.8 + speed * 0.55);
    this.tip.scale.set(scale, scale, 1);
    this.tip.position.copy(head);
    this.tip.visible = true;
  }

  /** Catmull-Rom resampling removes the polyline look of raw pointer samples. */
  private smooth(points: ScreenPoint[]) {
    const raw = points.map((p) => new THREE.Vector2(p.x, p.y));
    const out = this.smoothed;
    out.length = 0;
    const maxOut = MAX_POINTS;
    const steps = raw.length > 64 ? 2 : SUBDIVISIONS;

    for (let i = 0; i < raw.length - 1 && out.length < maxOut; i++) {
      const p0 = raw[Math.max(0, i - 1)];
      const p1 = raw[i];
      const p2 = raw[i + 1];
      const p3 = raw[Math.min(raw.length - 1, i + 2)];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const t2 = t * t;
        const t3 = t2 * t;
        const x =
          0.5 *
          (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
        const y =
          0.5 *
          (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
        out.push(new THREE.Vector2(x, y));
        if (out.length >= maxOut) break;
      }
    }
    out.push(raw[raw.length - 1].clone());
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.parent?.remove(this.mesh);
    this.tipTexture.dispose();
    this.tipMaterial.dispose();
    this.tip.parent?.remove(this.tip);
  }
}
``````

---

// ===== FILE: src/environment/EnvironmentManager.ts =====

``````ts
import * as THREE from 'three';
import { PhysicsWorld, RAPIER } from '../core/PhysicsWorld';
import type { SceneManager } from '../core/SceneManager';
import { GrassField, type GroundExclusion } from './GrassField';
import { TreeField } from './TreeField';
import { SkyDecor } from './SkyDecor';

const skyVertex = /* glsl */ `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragment = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform vec3 uHaze;
  uniform vec3 uSun;
  uniform vec3 uSunColor;
  varying vec3 vWorldPosition;
  void main() {
    vec3 dir = normalize(vWorldPosition);
    float h = dir.y;
    vec3 color = mix(uHaze, uBottom, smoothstep(-0.06, 0.3, h));
    color = mix(color, uTop, smoothstep(0.12, 0.78, h));
    // Warm bloom around the sun so the sky has a light source, not just a ramp.
    float sun = pow(max(dot(dir, uSun), 0.0), 26.0);
    color += uSunColor * sun * 0.85;
    gl_FragColor = vec4(color, 1.0);
  }
`;

/**
 * Phase 4 environment: gradient sky with a sun, hazy mountain ring, meadow with
 * thousands of wind-animated instanced grass blades and flowers, low-poly trees,
 * and the physics ground plane.
 */
export class EnvironmentManager {
  private sceneManager: SceneManager;
  private physics: PhysicsWorld;
  private disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];
  private grass!: GrassField;
  private trees!: TreeField;
  private skyDecor!: SkyDecor;
  private sun!: THREE.DirectionalLight;
  private exclusions: GroundExclusion[] = [];

  constructor(sceneManager: SceneManager, physics: PhysicsWorld) {
    this.sceneManager = sceneManager;
    this.physics = physics;
  }

  build() {
    this.buildSky();
    this.buildLights();
    this.buildGround();

    this.skyDecor = new SkyDecor(this.sceneManager.scene);
    this.grass = new GrassField(this.sceneManager.scene);
    this.trees = new TreeField(this.sceneManager.scene);
    this.grass.setExclusions(this.exclusions);
    this.trees.setExclusions(this.exclusions);
  }

  /** Buildings and hills keep the meadow (and trees) from growing through them. */
  setExclusions(zones: GroundExclusion[]) {
    this.exclusions = zones;
    this.grass.setExclusions(zones);
    this.trees.setExclusions(zones);
  }

  update(dt: number) {
    this.grass.update(dt);
    this.skyDecor.update(dt);
  }

  /** Adaptive quality: thinner meadow for slower GPUs. */
  setGrassDensity(fraction: number) {
    this.grass.setDensity(fraction);
  }

  get grassDensity() {
    return this.grass.densityLevel;
  }

  /** Rebuilds the sun's shadow map at a cheaper resolution. */
  setShadowResolution(size: number) {
    if (!this.sun || this.sun.shadow.mapSize.x === size) return;
    this.sun.shadow.mapSize.set(size, size);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
  }

  private buildSky() {
    const geometry = new THREE.SphereGeometry(300, 40, 24);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(0x2f74c4) },
        uBottom: { value: new THREE.Color(0xa8d6f2) },
        uHaze: { value: new THREE.Color(0xe4f1f8) },
        uSun: { value: new THREE.Vector3(18, 26, 14).normalize() },
        uSunColor: { value: new THREE.Color(0xfff0c4) },
      },
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(geometry, material);
    sky.frustumCulled = false;
    this.sceneManager.scene.add(sky);
    this.disposables.push(geometry, material);
    this.sceneManager.scene.background = null;
  }

  private buildLights() {
    const hemi = new THREE.HemisphereLight(0xd6ebff, 0x53703f, 1.05);
    this.sceneManager.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff3d6, 2.2);
    sun.position.set(18, 26, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 110;
    sun.shadow.camera.left = -34;
    sun.shadow.camera.right = 34;
    sun.shadow.camera.top = 34;
    sun.shadow.camera.bottom = -34;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.sun = sun;
    this.sceneManager.scene.add(sun);
    this.sceneManager.scene.add(sun.target);

    const fill = new THREE.DirectionalLight(0xbcd6ff, 0.32);
    fill.position.set(-14, 10, -18);
    this.sceneManager.scene.add(fill);

    this.sceneManager.scene.add(new THREE.AmbientLight(0xffffff, 0.22));
  }

  private buildGround() {
    const size = 300;
    const geometry = new THREE.PlaneGeometry(size, size, 1, 1);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshStandardMaterial({
      map: this.createGroundTexture(),
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0,
    });
    const ground = new THREE.Mesh(geometry, material);
    ground.receiveShadow = true;
    ground.position.y = 0;
    this.sceneManager.scene.add(ground);
    this.disposables.push(geometry, material);

    const body = this.physics.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(0, -1, 0),
    );
    this.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(size / 2, 1, size / 2).setFriction(0.95),
      body,
    );
  }

  /** Tiling meadow texture: mottled greens with a few dry patches. */
  private createGroundTexture() {
    const size = 256;
    const el = document.createElement('canvas');
    el.width = size;
    el.height = size;
    const ctx = el.getContext('2d')!;

    ctx.fillStyle = '#6d9b48';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1400; i++) {
      const radius = 1 + Math.random() * 11;
      const lightness = 34 + Math.random() * 16;
      ctx.fillStyle = `hsla(${88 + Math.random() * 26}, ${38 + Math.random() * 22}%, ${lightness}%, 0.22)`;
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sparse dry/dirt speckles.
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = `hsla(${40 + Math.random() * 14}, 32%, ${44 + Math.random() * 10}%, 0.2)`;
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, 1 + Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(el);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(70, 70);
    texture.anisotropy = 4;
    return texture;
  }

  dispose() {
    for (const item of this.disposables) item.dispose();
    this.disposables.length = 0;
    this.grass?.dispose();
    this.trees?.dispose();
    this.skyDecor?.dispose();
  }
}
``````

---

// ===== FILE: src/environment/GrassField.ts =====

``````ts
import * as THREE from 'three';

export interface GroundExclusion {
  x: number;
  z: number;
  r: number;
  /** Hills are ellipsoids, so their skirt is kept clear a little wider. */
  hill?: boolean;
}

const TUFT_COUNT = 28000;
const FLOWER_COUNT = 2800;
const FIELD_RADIUS = 36;

function buildTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const base = new THREE.Color(0x39641f);
  const mid = new THREE.Color(0x5c9334);
  const tip = new THREE.Color(0x8ec456);
  const blades = 3;

  for (let b = 0; b < blades; b++) {
    const angle = (b / blades) * Math.PI * 2 + 0.4;
    const lean = (Math.random() - 0.5) * 0.5;
    const height = 0.19 + Math.random() * 0.16;
    const half = 0.013 + Math.random() * 0.01;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Each blade is a thin tapered strip rotated around Y; `lean` bends it.
    const push = (x: number, y: number, color: THREE.Color) => {
      const bend = lean * y;
      positions.push((x + bend) * cos, y, (x + bend) * sin);
      colors.push(color.r, color.g, color.b);
    };

    const b0: [number, number] = [-half, 0];
    const b1: [number, number] = [half, 0];
    const m0: [number, number] = [-half * 0.7, height * 0.58];
    const m1: [number, number] = [half * 0.7, height * 0.58];
    const top: [number, number] = [0, height];

    push(b0[0], b0[1], base);
    push(b1[0], b1[1], base);
    push(m1[0], m1[1], mid);
    push(b0[0], b0[1], base);
    push(m1[0], m1[1], mid);
    push(m0[0], m0[1], mid);
    push(m0[0], m0[1], mid);
    push(m1[0], m1[1], mid);
    push(top[0], top[1], tip);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function buildFlowerGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const stem = new THREE.Color(0x4f7c2e);
  const petal = new THREE.Color(0xffffff);
  const heart = new THREE.Color(0xffd75e);
  const height = 0.24;

  const push = (x: number, y: number, z: number, color: THREE.Color) => {
    positions.push(x, y, z);
    colors.push(color.r, color.g, color.b);
  };

  // Stem.
  push(-0.008, 0, 0, stem);
  push(0.008, 0, 0, stem);
  push(0, height, 0, stem);

  // Five petals around the head.
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const cx = Math.cos(angle) * 0.062;
    const cz = Math.sin(angle) * 0.062;
    const px = Math.cos(angle + Math.PI / 2) * 0.026;
    const pz = Math.sin(angle + Math.PI / 2) * 0.026;
    push(cx * 0.35, height + 0.012, cz * 0.35, petal);
    push(cx + px, height + 0.004, cz + pz, petal);
    push(cx - px, height + 0.004, cz - pz, petal);
  }

  // Heart of the flower.
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2;
    const a1 = ((i + 1) / 4) * Math.PI * 2;
    push(0, height + 0.014, 0, heart);
    push(Math.cos(a0) * 0.02, height + 0.014, Math.sin(a0) * 0.02, heart);
    push(Math.cos(a1) * 0.02, height + 0.014, Math.sin(a1) * 0.02, heart);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

const flowerPalette = [0xf7e6a8, 0xffffff, 0xf2a6c0, 0xc9a6f2, 0xffd166, 0xff9a6b];

/**
 * The meadow: one instanced draw call for grass tufts and one for wildflowers.
 * Wind is injected into the standard material's vertex shader so the blades bend
 * without any per-frame CPU work.
 */
export class GrassField {
  private tufts: THREE.InstancedMesh;
  private flowers: THREE.InstancedMesh;
  private tuftMaterial: THREE.MeshLambertMaterial;
  private flowerMaterial: THREE.MeshLambertMaterial;
  private time = { value: 0 };
  private exclusions: GroundExclusion[] = [];
  /** Fraction of the meadow that is actually instanced (adaptive quality). */
  private density = 1;

  constructor(scene: THREE.Scene) {
    this.tuftMaterial = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    this.flowerMaterial = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    this.applyWind(this.tuftMaterial, 1);
    this.applyWind(this.flowerMaterial, 0.6);

    this.tufts = new THREE.InstancedMesh(buildTuftGeometry(), this.tuftMaterial, TUFT_COUNT);
    this.tufts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tufts.frustumCulled = false;
    this.tufts.name = 'meadow-grass';
    scene.add(this.tufts);

    this.flowers = new THREE.InstancedMesh(
      buildFlowerGeometry(),
      this.flowerMaterial,
      FLOWER_COUNT,
    );
    this.flowers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flowers.frustumCulled = false;
    this.flowers.name = 'meadow-flowers';
    scene.add(this.flowers);

    this.rebuild();
  }

  setExclusions(exclusions: GroundExclusion[]) {
    this.exclusions = exclusions;
    this.rebuild();
  }

  /**
   * Drops a share of the instances when the GPU is struggling. The meadow is
   * regenerated so the remaining tufts stay evenly spread instead of leaving a
   * bald ring behind the camera.
   */
  setDensity(fraction: number) {
    const next = THREE.MathUtils.clamp(fraction, 0.2, 1);
    if (Math.abs(next - this.density) < 0.01) return;
    this.density = next;
    this.rebuild();
  }

  get densityLevel() {
    return this.density;
  }

  update(dt: number) {
    this.time.value += dt;
  }

  private blocked(x: number, z: number): boolean {
    for (const zone of this.exclusions) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      const radius = zone.hill ? zone.r * 0.96 : zone.r + 0.6;
      if (dx * dx + dz * dz < radius * radius) return true;
    }
    return false;
  }

  private rebuild() {
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    const euler = new THREE.Euler();

    let tuftIndex = 0;
    for (let i = 0; i < TUFT_COUNT; i++) {
      if (Math.random() > this.density) continue;
      const radius = FIELD_RADIUS * Math.sqrt((i + 0.5) / TUFT_COUNT);
      const angle = i * 2.399963 + Math.random() * 0.35;
      const x = Math.cos(angle) * radius + (Math.random() - 0.5) * 0.9;
      const z = Math.sin(angle) * radius + (Math.random() - 0.5) * 0.9;
      if (this.blocked(x, z)) continue;

      const size = 0.75 + Math.random() * 0.55;
      const width = 0.8 + Math.random() * 0.5;
      position.set(x, 0, z);
      euler.set((Math.random() - 0.5) * 0.16, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.16);
      quaternion.setFromEuler(euler);
      scale.set(width * size, size, width * size);
      matrix.compose(position, quaternion, scale);
      this.tufts.setMatrixAt(tuftIndex, matrix);

      // Slight hue spread keeps the meadow from looking like a flat carpet.
      color.setHSL(0.24 + Math.random() * 0.07, 0.45 + Math.random() * 0.25, 0.55 + Math.random() * 0.2);
      this.tufts.setColorAt(tuftIndex, color);
      tuftIndex++;
    }
    this.tufts.count = tuftIndex;
    this.tufts.instanceMatrix.needsUpdate = true;
    if (this.tufts.instanceColor) this.tufts.instanceColor.needsUpdate = true;

    let flowerIndex = 0;
    for (let i = 0; i < FLOWER_COUNT; i++) {
      if (Math.random() > this.density) continue;
      const radius = FIELD_RADIUS * Math.sqrt((i + 0.5) / FLOWER_COUNT);
      const angle = i * 2.399963 + Math.random() * 0.6;
      const x = Math.cos(angle) * radius + (Math.random() - 0.5) * 1.4;
      const z = Math.sin(angle) * radius + (Math.random() - 0.5) * 1.4;
      if (this.blocked(x, z)) continue;

      const size = 0.8 + Math.random() * 0.9;
      position.set(x, 0, z);
      euler.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.2);
      quaternion.setFromEuler(euler);
      scale.setScalar(size);
      matrix.compose(position, quaternion, scale);
      this.flowers.setMatrixAt(flowerIndex, matrix);

      color.setHex(flowerPalette[Math.floor(Math.random() * flowerPalette.length)]);
      this.flowers.setColorAt(flowerIndex, color);
      flowerIndex++;
    }
    this.flowers.count = flowerIndex;
    this.flowers.instanceMatrix.needsUpdate = true;
    if (this.flowers.instanceColor) this.flowers.instanceColor.needsUpdate = true;
  }

  private applyWind(material: THREE.MeshLambertMaterial, strength: number) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = this.time;
      shader.uniforms.uWindStrength = { value: strength };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 iOrigin = instanceMatrix[3].xyz;
            float bend = max(position.y, 0.0);
            float wave = sin(uWindTime * 1.7 + iOrigin.x * 0.42 + iOrigin.z * 0.31);
            float wave2 = sin(uWindTime * 2.6 + iOrigin.z * 0.57 + 1.7);
            transformed.x += (wave * 0.55 + wave2 * 0.22) * bend * uWindStrength;
            transformed.z += (wave2 * 0.4) * bend * uWindStrength;
          #endif`,
        );
    };
  }

  dispose() {
    this.tufts.geometry.dispose();
    this.flowers.geometry.dispose();
    this.tuftMaterial.dispose();
    this.flowerMaterial.dispose();
    this.tufts.parent?.remove(this.tufts);
    this.flowers.parent?.remove(this.flowers);
  }
}
``````

---

// ===== FILE: src/environment/SkyDecor.ts =====

``````ts
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function createCloudTexture(): THREE.CanvasTexture {
  const size = 256;
  const el = document.createElement('canvas');
  el.width = size;
  el.height = size;
  const ctx = el.getContext('2d')!;

  // A handful of overlapping soft blobs reads as a puffy cumulus.
  const blobs: Array<[number, number, number]> = [
    [0.5, 0.58, 0.3],
    [0.32, 0.62, 0.22],
    [0.68, 0.62, 0.24],
    [0.42, 0.46, 0.2],
    [0.6, 0.48, 0.18],
    [0.5, 0.7, 0.24],
  ];
  for (const [bx, by, radius] of blobs) {
    const gradient = ctx.createRadialGradient(
      bx * size,
      by * size,
      0,
      bx * size,
      by * size,
      radius * size,
    );
    gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.55)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSunTexture(): THREE.CanvasTexture {
  const size = 256;
  const el = document.createElement('canvas');
  el.width = size;
  el.height = size;
  const ctx = el.getContext('2d')!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,250,1)');
  gradient.addColorStop(0.18, 'rgba(255,246,214,0.95)');
  gradient.addColorStop(0.42, 'rgba(255,214,132,0.35)');
  gradient.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function paint(geometry: THREE.BufferGeometry, hex: number, offsetY = 0): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.translate(0, offsetY, 0);
  const count = g.getAttribute('position').count;
  const color = new THREE.Color(hex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/**
 * Everything beyond the playable meadow: drifting clouds, sun disc and a ring of
 * faceted mountains that the fog turns into a hazy backdrop.
 */
export class SkyDecor {
  private clouds: THREE.Group;
  private cloudDrift = 0;
  private disposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];

  constructor(private scene: THREE.Scene) {
    const cloudTexture = createCloudTexture();
    const sunTexture = createSunTexture();
    this.disposables.push(cloudTexture, sunTexture);

    this.clouds = new THREE.Group();
    this.clouds.name = 'clouds';
    for (let i = 0; i < 16; i++) {
      const material = new THREE.SpriteMaterial({
        map: cloudTexture,
        transparent: true,
        opacity: 0.42 + Math.random() * 0.38,
        depthWrite: false,
        color: new THREE.Color().setHSL(0.58, 0.1, 0.95 + Math.random() * 0.05),
      });
      const sprite = new THREE.Sprite(material);
      const angle = Math.random() * Math.PI * 2;
      const radius = 90 + Math.random() * 120;
      const scale = 42 + Math.random() * 46;
      sprite.position.set(
        Math.cos(angle) * radius,
        46 + Math.random() * 34,
        Math.sin(angle) * radius,
      );
      sprite.scale.set(scale, scale * (0.5 + Math.random() * 0.2), 1);
      this.clouds.add(sprite);
      this.disposables.push(material);
    }
    this.scene.add(this.clouds);

    // Sun disc sits along the key light direction.
    const sunMaterial = new THREE.SpriteMaterial({
      map: sunTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.9,
    });
    const sun = new THREE.Sprite(sunMaterial);
    const dir = new THREE.Vector3(18, 26, 14).normalize();
    sun.position.copy(dir.multiplyScalar(260));
    sun.scale.set(95, 95, 1);
    this.scene.add(sun);
    this.disposables.push(sunMaterial);

    this.buildMountains();
  }

  private buildMountains() {
    const parts: THREE.BufferGeometry[] = [];
    const groups = 16;
    for (let i = 0; i < groups; i++) {
      const angle = (i / groups) * Math.PI * 2 + Math.random() * 0.16;
      const radius = 132 + Math.random() * 46;
      const cx = Math.cos(angle) * radius;
      const cz = Math.sin(angle) * radius;

      const peaks = 2 + Math.floor(Math.random() * 2);
      for (let p = 0; p < peaks; p++) {
        const height = 26 + Math.random() * 26;
        const base = 24 + Math.random() * 20;
        const offsetX = (Math.random() - 0.5) * 38;
        const offsetZ = (Math.random() - 0.5) * 38;
        const cone = new THREE.ConeGeometry(base, height, 5 + Math.floor(Math.random() * 2), 1);
        const hue = 0.3 + Math.random() * 0.06;
        const color = new THREE.Color().setHSL(hue, 0.2 + Math.random() * 0.1, 0.34 + Math.random() * 0.12);
        const painted = paint(cone, color.getHex(), height / 2 - 4);
        painted.translate(cx + offsetX, 0, cz + offsetZ);
        parts.push(painted);
      }
    }

    const merged = mergeGeometries(parts, false);
    if (!merged) return;
    merged.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, fog: true });
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = 'distant-mountains';
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    this.scene.add(mesh);
    this.disposables.push(merged, material);
  }

  update(dt: number) {
    this.cloudDrift += dt * 0.006;
    this.clouds.rotation.y = this.cloudDrift;
  }

  dispose() {
    for (const item of this.disposables) item.dispose();
    this.disposables.length = 0;
    this.scene.remove(this.clouds);
  }
}
``````

---

// ===== FILE: src/environment/TreeField.ts =====

``````ts
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GroundExclusion } from './GrassField';

interface TreeVariant {
  geometry: THREE.BufferGeometry;
  count: number;
  minRadius: number;
  maxRadius: number;
  scale: [number, number];
}

function paint(geometry: THREE.BufferGeometry, hex: number, offsetY = 0): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.translate(0, offsetY, 0);
  const count = g.getAttribute('position').count;
  const color = new THREE.Color(hex);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** Low-poly pine: trunk plus three stacked cones. */
function buildPine(): THREE.BufferGeometry {
  const parts = [
    paint(new THREE.CylinderGeometry(0.15, 0.24, 2.1, 6), 0x6b4a2c, 1.05),
    paint(new THREE.ConeGeometry(1.2, 2.0, 7), 0x3f7a30, 2.4),
    paint(new THREE.ConeGeometry(0.92, 1.7, 7), 0x4d8c39, 3.4),
    paint(new THREE.ConeGeometry(0.6, 1.4, 7), 0x5b9c43, 4.2),
  ];
  return mergeGeometries(parts, false)!;
}

/** Round broadleaf tree made of faceted blobs. */
function buildRound(): THREE.BufferGeometry {
  const parts = [
    paint(new THREE.CylinderGeometry(0.19, 0.29, 1.9, 6), 0x714f2e, 0.95),
    paint(new THREE.IcosahedronGeometry(1.15, 0), 0x4e8a3a, 2.6),
    paint(new THREE.IcosahedronGeometry(0.82, 0), 0x5f9c45, 3.4),
    paint(new THREE.IcosahedronGeometry(0.7, 0), 0x447f33, 2.9),
  ];
  const merged = mergeGeometries(parts, false)!;
  return merged;
}

/** Small bush cluster used to break up the meadow silhouette. */
function buildBush(): THREE.BufferGeometry {
  const parts = [
    paint(new THREE.IcosahedronGeometry(0.8, 0), 0x467f30, 0.55),
    paint(new THREE.IcosahedronGeometry(0.58, 0), 0x548f3a, 0.4),
    paint(new THREE.IcosahedronGeometry(0.46, 0), 0x3d7229, 0.75),
  ];
  return mergeGeometries(parts, false)!;
}

const TREE_VARIANTS: TreeVariant[] = [
  { geometry: buildPine(), count: 18, minRadius: 22, maxRadius: 66, scale: [1.0, 1.7] },
  { geometry: buildRound(), count: 16, minRadius: 26, maxRadius: 70, scale: [0.95, 1.5] },
  { geometry: buildBush(), count: 20, minRadius: 14, maxRadius: 58, scale: [0.8, 1.4] },
];

/**
 * Trees and boulders around the play area. Purely decorative (no colliders), so
 * they cost one instanced draw call per variant.
 */
export class TreeField {
  private meshes: THREE.InstancedMesh[] = [];
  private material: THREE.MeshLambertMaterial;
  private rocks: THREE.InstancedMesh;
  private rockGeometry: THREE.BufferGeometry;
  private exclusions: GroundExclusion[] = [];

  constructor(private scene: THREE.Scene) {
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });

    for (const variant of TREE_VARIANTS) {
      const mesh = new THREE.InstancedMesh(variant.geometry, this.material, variant.count);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.meshes.push(mesh);
    }

    this.rockGeometry = paint(new THREE.DodecahedronGeometry(0.6, 0), 0x8d8b7e);
    this.rocks = new THREE.InstancedMesh(
      this.rockGeometry,
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      16,
    );
    this.rocks.castShadow = true;
    this.rocks.receiveShadow = true;
    this.rocks.frustumCulled = false;
    scene.add(this.rocks);

    this.rebuild();
  }

  setExclusions(exclusions: GroundExclusion[]) {
    this.exclusions = exclusions;
    this.rebuild();
  }

  private blocked(x: number, z: number, padding = 2.2): boolean {
    for (const zone of this.exclusions) {
      const dx = x - zone.x;
      const dz = z - zone.z;
      const radius = zone.r + padding;
      if (dx * dx + dz * dz < radius * radius) return true;
    }
    return false;
  }

  private rebuild() {
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();

    this.meshes.forEach((mesh, variantIndex) => {
      const variant = TREE_VARIANTS[variantIndex];
      let index = 0;
      const attempts = variant.count * 8;
      for (let a = 0; a < attempts && index < variant.count; a++) {
        const radius =
          variant.minRadius + Math.random() * (variant.maxRadius - variant.minRadius);
        const angle = Math.random() * Math.PI * 2;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        if (this.blocked(x, z)) continue;

        const size =
          variant.scale[0] + Math.random() * (variant.scale[1] - variant.scale[0]);
        position.set(x, 0, z);
        euler.set((Math.random() - 0.5) * 0.05, Math.random() * Math.PI * 2, 0);
        quaternion.setFromEuler(euler);
        scale.set(size, size * (0.9 + Math.random() * 0.25), size);
        matrix.compose(position, quaternion, scale);
        mesh.setMatrixAt(index, matrix);
        color.setHSL(0.28 + Math.random() * 0.06, 0.5, 0.5 + Math.random() * 0.12);
        mesh.setColorAt(index, color);
        index++;
      }
      mesh.count = index;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });

    let rockIndex = 0;
    for (let a = 0; a < 120 && rockIndex < 16; a++) {
      const radius = 9 + Math.random() * 34;
      const angle = Math.random() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (this.blocked(x, z, 1.4)) continue;

      const size = 0.45 + Math.random() * 0.9;
      position.set(x, size * 0.25, z);
      euler.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      quaternion.setFromEuler(euler);
      scale.set(size, size * (0.6 + Math.random() * 0.4), size * (0.8 + Math.random() * 0.4));
      matrix.compose(position, quaternion, scale);
      this.rocks.setMatrixAt(rockIndex, matrix);
      color.setHSL(0.11, 0.1 + Math.random() * 0.12, 0.5 + Math.random() * 0.15);
      this.rocks.setColorAt(rockIndex, color);
      rockIndex++;
    }
    this.rocks.count = rockIndex;
    this.rocks.instanceMatrix.needsUpdate = true;
    if (this.rocks.instanceColor) this.rocks.instanceColor.needsUpdate = true;
  }

  dispose() {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      this.scene.remove(mesh);
    }
    this.meshes.length = 0;
    this.rocks.geometry.dispose();
    this.scene.remove(this.rocks);
    this.material.dispose();
  }
}
``````

---

// ===== FILE: src/factories/BuildingFactory.ts =====

``````ts
import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';
import type { DestructionSystem, SliceableEntity } from '../destruction/DestructionSystem';
import { computeGeometryVolume } from '../slicing/MeshSlicer';
import { ProceduralTextures } from '../materials/ProceduralTextures';
import { scaleUv, tileBoxUv } from '../materials/UvUtils';

type MaterialKey = 'stone' | 'brick' | 'wood' | 'plaster' | 'roof';

interface Palette {
  surface: number;
  cap: number;
  roughness: number;
}

const PALETTE: Record<MaterialKey, Palette> = {
  stone: { surface: 0xb3aa98, cap: 0x8b8274, roughness: 0.95 },
  brick: { surface: 0xc2b39c, cap: 0x9a8770, roughness: 0.92 },
  wood: { surface: 0x8d5f38, cap: 0xc08a52, roughness: 0.85 },
  plaster: { surface: 0xe7dcc4, cap: 0xd3c4a6, roughness: 0.9 },
  roof: { surface: 0xa8513f, cap: 0x7d3a2c, roughness: 0.8 },
};

/** Which procedural sheet each module reads; the cap shows the cut material. */
const SURFACE_TEXTURE: Record<MaterialKey, 'brick' | 'stone' | 'wood' | 'plaster' | 'roof'> = {
  stone: 'stone',
  brick: 'brick',
  wood: 'wood',
  plaster: 'plaster',
  roof: 'roof',
};
const CAP_TEXTURE: Record<MaterialKey, 'stone' | 'wood' | 'soil'> = {
  stone: 'stone',
  brick: 'stone',
  wood: 'wood',
  plaster: 'stone',
  roof: 'stone',
};

export interface StructureAnchor {
  name: string;
  center: [number, number, number];
  radius: number;
}

interface Site {
  name: string;
  origin: THREE.Vector3;
  yaw: number;
}

/**
 * Phase 2: modular buildings.
 *
 * Every brick, beam and roof plank is its own dynamic body. The modules are
 * created asleep with a hairline gap between them, so the structure stands
 * perfectly still until a slash wakes the neighbourhood - from then on gravity
 * and contact resolution decide what falls.
 */
export class BuildingFactory {
  readonly anchors: StructureAnchor[] = [];
  private materials = new Map<string, { surface: THREE.Material; cap: THREE.Material }>();

  constructor(
    private destruction: DestructionSystem,
    private resources: ResourceManager,
    private textures: ProceduralTextures,
  ) {}

  spawn() {
    this.anchors.length = 0;
    this.buildWall({ name: '石墙', origin: new THREE.Vector3(-11, 0, 2), yaw: 0.2 });
    this.buildTower({ name: '塔楼', origin: new THREE.Vector3(11, 0, -2), yaw: 0 });
    this.buildHouse({ name: '木屋', origin: new THREE.Vector3(-14, 0, -13), yaw: 0.32 });
    this.buildRuins({ name: '废墟', origin: new THREE.Vector3(12, 0, -13), yaw: -0.35 });
  }

  private palette(key: MaterialKey, shade = 0) {
    const cacheKey = `${key}#${shade}`;
    let entry = this.materials.get(cacheKey);
    if (!entry) {
      const spec = PALETTE[key];
      const color = new THREE.Color(spec.surface);
      // The map is a greyscale detail layer, so it darkens the palette colour a
      // little; lift the base tone to keep the intended brightness.
      color.offsetHSL(0, 0, 0.04);
      if (shade !== 0) color.offsetHSL(0, 0, shade * 0.045);
      entry = {
        surface: this.resources.trackMaterial(
          new THREE.MeshStandardMaterial({
            color,
            map: this.textures.get(SURFACE_TEXTURE[key]),
            roughness: spec.roughness,
            metalness: 0.02,
          }),
        ),
        cap: this.resources.trackMaterial(
          new THREE.MeshStandardMaterial({
            color: spec.cap,
            map: this.textures.get(CAP_TEXTURE[key]),
            roughness: 0.96,
            metalness: 0,
          }),
        ),
      };
      this.materials.set(cacheKey, entry);
    }
    return entry;
  }

  private toWorld(site: Site, lx: number, ly: number, lz: number): [number, number, number] {
    const cos = Math.cos(site.yaw);
    const sin = Math.sin(site.yaw);
    return [site.origin.x + lx * cos + lz * sin, site.origin.y + ly, site.origin.z - lx * sin + lz * cos];
  }

  /** Registers one module as an independent (initially sleeping) body. */
  private addModule(
    site: Site,
    geometry: THREE.BufferGeometry,
    local: [number, number, number],
    material: MaterialKey,
    rotationX = 0,
    rotationZ = 0,
    extraYaw = 0,
  ): SliceableEntity {
    // Small per-module shade variation keeps a wall of identical bricks readable.
    const hash = Math.abs(Math.round(local[0] * 13.1 + local[1] * 7.7 + local[2] * 11.3)) % 3;
    const palette = this.palette(material, hash - 1);
    const mesh = new THREE.Mesh(geometry, palette.surface);
    mesh.position.set(...this.toWorld(site, local[0], local[1], local[2]));
    mesh.rotation.set(rotationX, site.yaw + extraYaw, rotationZ, 'YXZ');

    this.resources.trackGeometry(geometry);
    const { volume } = computeGeometryVolume(geometry);

    const entity = this.destruction.register(mesh, {
      surfaceMaterial: palette.surface,
      capMaterial: palette.cap,
      volume: Math.max(Math.abs(volume), 0.005),
      tag: 'building',
      linearDamping: 0.08,
      angularDamping: 0.35,
      // Severed modules are kicked out of the stack so the section above them
      // really loses its support instead of resting on the cut face.
      impactResponse: { upper: 2.4, lower: 0.55 },
    });
    // Standing still until something disturbs the stack.
    entity.body.sleep();
    return entity;
  }

  private addBlock(
    site: Site,
    size: [number, number, number],
    local: [number, number, number],
    material: MaterialKey,
    rotationX = 0,
    rotationZ = 0,
    extraYaw = 0,
  ) {
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    // Roughly one texture tile per metre keeps the grain readable on a brick.
    tileBoxUv(geometry, size[0], size[1], size[2], 1.1);
    return this.addModule(site, geometry, local, material, rotationX, rotationZ, extraYaw);
  }

  /** Stone wall built from alternating courses of bricks and half-bricks. */
  private buildWall(site: Site) {
    const brickW = 1.02;
    const brickH = 0.46;
    const depth = 0.62;
    const gap = 0.02;
    const rows = 6;
    const cols = 8;
    const width = cols * brickW;

    for (let row = 0; row < rows; row++) {
      const y = brickH / 2 + row * (brickH + gap);
      const shifted = row % 2 === 1;
      if (!shifted) {
        for (let c = 0; c < cols; c++) {
          const lx = -width / 2 + brickW / 2 + c * brickW;
          this.addBlock(site, [brickW - gap, brickH, depth], [lx, y, 0], 'brick');
        }
        continue;
      }
      const half = brickW / 2;
      this.addBlock(site, [half - gap, brickH, depth], [-width / 2 + half / 2, y, 0], 'brick');
      this.addBlock(site, [half - gap, brickH, depth], [width / 2 - half / 2, y, 0], 'brick');
      for (let c = 0; c < cols - 1; c++) {
        const lx = -width / 2 + half + brickW / 2 + c * brickW;
        this.addBlock(site, [brickW - gap, brickH, depth], [lx, y, 0], 'brick');
      }
    }

    // Two pillars brace the ends so the wall reads as architecture.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        this.addBlock(
          site,
          [0.5, 0.45, 0.8],
          [side * (width / 2 + 0.32), 0.225 + i * 0.46, 0],
          'stone',
        );
      }
    }

    this.anchors.push({
      name: site.name,
      center: this.toWorld(site, 0, 1.5, 0),
      radius: width * 0.55,
    });
  }

  /** Round brick tower: eight segments per course, staggered like a bond. */
  private buildTower(site: Site) {
    const segments = 8;
    const rings = 7;
    const radius = 2.15;
    const bandH = 0.78;
    const chord = 2 * radius * Math.sin(Math.PI / segments);
    const brickDepth = 0.46;
    const gap = 0.02;

    for (let ring = 0; ring < rings; ring++) {
      const y = bandH / 2 + ring * (bandH + gap);
      const phase = ring % 2 === 0 ? 0 : Math.PI / segments;
      for (let i = 0; i < segments; i++) {
        const angle = (i / segments) * Math.PI * 2 + phase;
        const lx = Math.cos(angle) * radius;
        const lz = Math.sin(angle) * radius;
        this.addBlock(
          site,
          [chord * 0.98, bandH, brickDepth],
          [lx, y, lz],
          'brick',
          0,
          0,
          -(Math.PI / 2 + angle),
        );
      }
    }

    // Crenellations.
    const topY = rings * (bandH + gap);
    for (let i = 0; i < segments; i++) {
      if (i % 2 === 1) continue;
      const angle = (i / segments) * Math.PI * 2;
      this.addBlock(
        site,
        [0.52, 0.5, 0.52],
        [Math.cos(angle) * (radius - 0.1), topY + 0.25, Math.sin(angle) * (radius - 0.1)],
        'stone',
      );
    }

    this.anchors.push({
      name: site.name,
      center: this.toWorld(site, 0, 3.2, 0),
      radius: radius + 1.4,
    });
  }

  /** Timber-framed house: stone footing, plaster panels, gabled roof. */
  private buildHouse(site: Site) {
    this.addBlock(site, [6.4, 0.36, 5.2], [0, 0.18, 0], 'stone');

    const halfW = 2.9;
    const halfD = 2.3;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.addBlock(site, [0.26, 2.9, 0.26], [sx * halfW, 0.36 + 1.45, sz * halfD], 'wood');
      }
    }

    // Front and back plaster panels.
    for (const sz of [-1, 1]) {
      for (let row = 0; row < 2; row++) {
        for (const x of [-halfW / 2, halfW / 2]) {
          this.addBlock(
            site,
            [halfW - 0.22, 1.24, 0.16],
            [x, 0.36 + 0.62 + row * 1.32, sz * halfD],
            'plaster',
          );
        }
      }
    }
    // Gable-side panels.
    for (const sx of [-1, 1]) {
      for (let row = 0; row < 2; row++) {
        this.addBlock(
          site,
          [0.16, 1.24, halfD * 2 - 0.24],
          [sx * halfW, 0.36 + 0.62 + row * 1.32, 0],
          'plaster',
        );
      }
    }

    const beamY = 3.26;
    for (const sz of [-1, 1]) {
      this.addBlock(site, [halfW * 2 + 0.24, 0.22, 0.22], [0, beamY, sz * halfD], 'wood');
    }
    for (const sx of [-1, 1]) {
      this.addBlock(site, [0.22, 0.22, halfD * 2 + 0.24], [sx * halfW, beamY, 0], 'wood');
    }

    // Two pitched roof planes.
    for (const sz of [-1, 1]) {
      this.addBlock(
        site,
        [6.8, 0.2, 2.95],
        [0, 4.02, sz * 1.05],
        'roof',
        sz * 0.62,
      );
    }

    this.anchors.push({
      name: site.name,
      center: this.toWorld(site, 0, 1.8, 0),
      radius: 4.2,
    });
  }

  /** Broken colonnade used to test small local damage. */
  private buildRuins(site: Site) {
    const columns: Array<[number, number, number]> = [
      [-1.6, 2, 0],
      [1.3, 3, -0.9],
      [0.1, 1, 1.5],
    ];

    for (const [lx, drums, lz] of columns) {
      const radius = 0.44;
      for (let i = 0; i < drums; i++) {
        const geometry = new THREE.CylinderGeometry(radius, radius * 1.04, 0.72, 10);
        scaleUv(geometry, 3.2, 1.1);
        this.addModule(site, geometry, [lx, 0.36 + i * 0.73, lz], 'stone');
      }
    }

    const rubble: Array<[number, number, number, number]> = [
      [-2.4, 0.18, 1.1, 0.6],
      [2.2, 0.14, 1.4, 0.8],
      [-0.6, 0.16, -1.7, 0.5],
    ];
    for (const [lx, ly, lz, size] of rubble) {
      this.addBlock(site, [size * 1.4, size, size], [lx, ly, lz], 'stone', 0, 0, lx);
    }

    this.anchors.push({
      name: site.name,
      center: this.toWorld(site, 0, 1.2, 0),
      radius: 3.2,
    });
  }
}
``````

---

// ===== FILE: src/factories/HillDecorator.ts =====

``````ts
import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';

/**
 * Dresses a hill piece with grass tufts and flowers.
 *
 * The instances are children of the piece mesh, so they inherit its simulated
 * transform: when a slab of hillside topples, its vegetation goes with it. After
 * every cut the new halves are dressed again from their own surface, which keeps
 * the decoration matching the new silhouette.
 */
export class HillDecorator {
  private tuft: THREE.BufferGeometry;
  private flower: THREE.BufferGeometry;
  private tuftMaterial: THREE.Material;
  private flowerMaterial: THREE.Material;

  /** Grass blades per piece. */
  maxTufts = 44;

  constructor(resources: ResourceManager) {
    const tuft = new THREE.ConeGeometry(0.075, 0.4, 4, 1);
    tuft.translate(0, 0.2, 0);
    this.tuft = resources.trackGeometry(tuft);
    this.flower = resources.trackGeometry(new THREE.SphereGeometry(0.06, 6, 4));

    this.tuftMaterial = resources.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x4a7d2e, roughness: 0.95 }),
    );
    this.flowerMaterial = resources.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xf0d257, roughness: 0.8 }),
    );
  }

  decorate(mesh: THREE.Mesh) {
    const geometry = mesh.geometry;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    if (!position || !normal) return;

    const surfaceCount = geometry.groups.length > 0 ? geometry.groups[0].count : position.count;
    const candidates: number[] = [];
    for (let i = 0; i < Math.min(surfaceCount, position.count); i++) {
      if (normal.getY(i) > 0.45) candidates.push(i);
    }
    if (candidates.length === 0) return;

    const count = Math.min(this.maxTufts, candidates.length);
    const tufts = new THREE.InstancedMesh(this.tuft, this.tuftMaterial, count);
    const flowers = new THREE.InstancedMesh(this.flower, this.flowerMaterial, count);
    tufts.castShadow = false;
    tufts.receiveShadow = false;
    flowers.castShadow = false;
    flowers.receiveShadow = false;

    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const point = new THREE.Vector3();
    const offset = new THREE.Vector3();
    let flowerCount = 0;

    for (let i = 0; i < count; i++) {
      const index = candidates[Math.floor((i / count) * candidates.length + Math.random() * 4)];
      const vertex = Math.min(index, candidates.length - 1);
      const v = candidates[vertex];
      point.set(position.getX(v), position.getY(v), position.getZ(v));
      offset.set(normal.getX(v), normal.getY(v), normal.getZ(v));
      point.addScaledVector(offset, 0.02);

      const size = 0.75 + Math.random() * 0.7;
      euler.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.25);
      quaternion.setFromEuler(euler);
      scale.set(size, size * (0.8 + Math.random() * 0.6), size);
      matrix.compose(point, quaternion, scale);
      tufts.setMatrixAt(i, matrix);

      // Every fourth tuft carries a flower head.
      if (i % 4 === 0) {
        point.y += 0.34 * size;
        scale.setScalar(0.8 + Math.random() * 0.7);
        matrix.compose(point, quaternion, scale);
        flowers.setMatrixAt(flowerCount++, matrix);
      }
    }

    tufts.count = count;
    flowers.count = flowerCount;
    tufts.instanceMatrix.needsUpdate = true;
    flowers.instanceMatrix.needsUpdate = true;
    flowers.visible = flowerCount > 0;

    mesh.add(tufts);
    mesh.add(flowers);

    // InstancedMesh owns per-instance buffers only; geometry and material are
    // shared, so they must survive the piece being destroyed.
    mesh.userData.dispose = () => {
      mesh.remove(tufts);
      mesh.remove(flowers);
      tufts.dispose();
      flowers.dispose();
    };
  }
}
``````

---

// ===== FILE: src/factories/PropFactory.ts =====

``````ts
import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';
import type { DestructionSystem } from '../destruction/DestructionSystem';
import { computeGeometryVolume } from '../slicing/MeshSlicer';
import { ProceduralTextures } from '../materials/ProceduralTextures';
import { scaleUv, tileBoxUv } from '../materials/UvUtils';

interface PropSpec {
  geometry: THREE.BufferGeometry;
  position: [number, number, number];
  rotation: [number, number, number];
  surface: number;
  cap: number;
}

/**
 * Phase 1 test props: opaque convex solids of different shapes, rotations and
 * scales. Convexity keeps the first slicing version provably watertight.
 */
export class PropFactory {
  private materialCache = new Map<string, THREE.MeshStandardMaterial>();

  constructor(
    private destruction: DestructionSystem,
    private resources: ResourceManager,
    private textures: ProceduralTextures,
  ) {}

  private surface(spec: PropSpec) {
    const key = `surface-${spec.surface}`;
    let material = this.materialCache.get(key);
    if (!material) {
      material = this.resources.trackMaterial(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(spec.surface).offsetHSL(0, 0, 0.05),
          map: this.textures.get('stone'),
          roughness: 0.82,
          metalness: 0.02,
        }),
      );
      this.materialCache.set(key, material);
    }
    return material;
  }

  private cap(spec: PropSpec) {
    const key = `cap-${spec.cap}`;
    let material = this.materialCache.get(key);
    if (!material) {
      material = this.resources.trackMaterial(
        new THREE.MeshStandardMaterial({
          color: spec.cap,
          map: this.textures.get('soil'),
          roughness: 0.95,
          metalness: 0,
        }),
      );
      this.materialCache.set(key, material);
    }
    return material;
  }

  spawn() {
    const box = (w: number, h: number, d: number) => {
      const geometry = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
      tileBoxUv(geometry, w, h, d, 1.1);
      return geometry;
    };
    const round = (geometry: THREE.BufferGeometry, su = 4, sv = 2.6) => {
      scaleUv(geometry, su, sv);
      return geometry;
    };

    const specs: PropSpec[] = [
      {
        geometry: box(2, 2, 2),
        position: [0, 1.05, 3.2],
        rotation: [0, 0.42, 0],
        surface: 0xd9d2c4,
        cap: 0xc98a52,
      },
      {
        geometry: box(1.5, 3.2, 1.5),
        position: [-3.4, 1.65, 2.4],
        rotation: [0, -0.25, 0],
        surface: 0xb9a48c,
        cap: 0xc98a52,
      },
      {
        geometry: box(2.6, 1.1, 1.8),
        position: [3.6, 0.6, 1.4],
        rotation: [0, 0.9, 0.1],
        surface: 0xa8bcc9,
        cap: 0x8f6a4a,
      },
      {
        geometry: round(new THREE.CylinderGeometry(0.8, 0.8, 2.6, 20), 4.4, 2.8),
        position: [-1.9, 1.35, -1.4],
        rotation: [0, 0, 0],
        surface: 0xcfd6c9,
        cap: 0xc07d4a,
      },
      {
        geometry: round(new THREE.CylinderGeometry(0.6, 0.6, 2.2, 18), 3.4, 2.4),
        position: [2.3, 0.75, -2.4],
        rotation: [0, 0, Math.PI / 2],
        surface: 0xdfd0a8,
        cap: 0xa86b3e,
      },
      {
        geometry: round(new THREE.SphereGeometry(1.05, 22, 16), 6, 3.4),
        position: [-4.6, 1.1, -3.6],
        rotation: [0, 0, 0],
        surface: 0xc9b8d6,
        cap: 0x9a5f7a,
      },
      {
        geometry: round(new THREE.ConeGeometry(1.2, 2.4, 18), 5, 2.4),
        position: [4.8, 1.25, -3.2],
        rotation: [0, 0.4, 0],
        surface: 0xb7c99a,
        cap: 0x8a6136,
      },
      {
        geometry: box(1.2, 1.2, 1.2),
        position: [0.6, 0.65, -4.6],
        rotation: [0.35, 0.6, 0.2],
        surface: 0xe0c9a6,
        cap: 0xbb7a45,
      },
    ];

    for (const spec of specs) this.createProp(spec);
  }

  createProp(spec: PropSpec) {
    const surfaceMaterial = this.surface(spec);
    const capMaterial = this.cap(spec);

    const mesh = new THREE.Mesh(spec.geometry, surfaceMaterial);
    mesh.position.set(...spec.position);
    mesh.rotation.set(...spec.rotation);

    const { volume } = computeGeometryVolume(spec.geometry);

    this.destruction.register(mesh, {
      surfaceMaterial,
      capMaterial,
      volume: Math.max(volume, 0.01),
    });
  }
}
``````

---

// ===== FILE: src/factories/TerrainFactory.ts =====

``````ts
import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';
import type { DestructionSystem, SliceableEntity } from '../destruction/DestructionSystem';
import type { CapTint } from '../slicing/MeshSlicer';
import { ProceduralTextures } from '../materials/ProceduralTextures';
import { HillDecorator } from './HillDecorator';

const GRASS_LOW = 0x5b8f37;
const GRASS_HIGH = 0x86bd58;
const SOIL = 0x7f5731;

export interface HillSpec {
  name: string;
  position: [number, number, number];
  radiusX: number;
  radiusZ: number;
  height: number;
}

const HILLS: HillSpec[] = [
  { name: '主山丘', position: [2, 0, -22], radiusX: 9.4, radiusZ: 8.2, height: 5.8 },
  { name: '侧山丘', position: [-28, 0, -8], radiusX: 6.4, radiusZ: 5.4, height: 4.2 },
];

export interface HillAnchor {
  name: string;
  center: [number, number, number];
  radius: number;
  height: number;
}

/**
 * Phase 3: closed, volumetric hills.
 *
 * A hill is a squashed dome with a flat base, so it stays a watertight solid
 * that the slicer can split. Vertex colours provide the grass surface, and the
 * cross-section is tinted from `capTint` (grass skin -> soil -> rock) every time
 * a blade exposes new ground.
 */
export class TerrainFactory {
  readonly anchors: HillAnchor[] = [];
  private surfaceMaterial: THREE.Material;
  private capMaterial: THREE.Material;
  private decorator: HillDecorator;

  constructor(
    private destruction: DestructionSystem,
    private resources: ResourceManager,
    textures: ProceduralTextures,
  ) {
    this.surfaceMaterial = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: textures.get('grass'),
        roughness: 0.95,
        metalness: 0,
      }),
    );
    this.capMaterial = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: textures.get('soil'),
        color: 0xffffff,
        roughness: 0.98,
        metalness: 0,
      }),
    );
    this.decorator = new HillDecorator(resources);
  }

  spawn() {
    this.anchors.length = 0;
    for (const spec of HILLS) {
      const geometry = buildHillGeometry(spec.radiusX, spec.radiusZ, spec.height);
      this.resources.trackGeometry(geometry);

      const mesh = new THREE.Mesh(geometry, this.surfaceMaterial);
      mesh.position.set(...spec.position);

      const capTint: CapTint = {
        radii: new THREE.Vector3(spec.radiusX, spec.height, spec.radiusZ),
        skin: 0.05,
        grass: GRASS_LOW,
        soilColor: SOIL,
      };

      const volume = (2 / 3) * Math.PI * spec.radiusX * spec.radiusZ * spec.height;

      const entity = this.destruction.register(mesh, {
        surfaceMaterial: this.surfaceMaterial,
        capMaterial: this.capMaterial,
        volume,
        tag: 'terrain',
        capTint,
        linearDamping: 0.3,
        angularDamping: 0.6,
        friction: 0.32,
        impactResponse: {
          upper: 2.3,
          lower: 0.25,
          lowerDamping: 2.4,
          upperLift: 0.2,
        },
      });
      entity.body.sleep();
      this.decorator.decorate(mesh);

      this.anchors.push({
        name: spec.name,
        center: [spec.position[0], spec.position[1] + spec.height * 0.5, spec.position[2]],
        radius: Math.max(spec.radiusX, spec.radiusZ),
        height: spec.height,
      });
    }
  }

  /** Re-dresses a piece produced by a cut. */
  decorate(entity: SliceableEntity) {
    if (entity.tag === 'terrain') this.decorator.decorate(entity.mesh);
  }
}

/**
 * Squashed dome plus a flat base, emitted as raw triangles (non-indexed) so the
 * faceted low-poly shading matches the rest of the scene.
 */
function buildHillGeometry(radiusX: number, radiusZ: number, height: number) {
  const rings = 10;
  const segments = 24;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const low = new THREE.Color(GRASS_LOW);
  const high = new THREE.Color(GRASS_HIGH);
  const temp = new THREE.Color();

  const pushColor = (y: number) => {
    const t = THREE.MathUtils.clamp(y / height, 0, 1);
    temp.copy(low).lerp(high, t * t);
    colors.push(temp.r, temp.g, temp.b);
  };

  const push = (x: number, y: number, z: number) => {
    positions.push(x, y, z);
    // Planar grass skin: one texture tile every two metres of hillside.
    uvs.push(x * 0.5, z * 0.5);
    pushColor(y);
  };

  const ringPoint = (ring: number, j: number): [number, number, number] => {
    const phi = (ring / rings) * (Math.PI / 2);
    const theta = (j / segments) * Math.PI * 2;
    const r = Math.sin(phi);
    return [
      Math.cos(theta) * r * radiusX,
      Math.cos(phi) * height,
      Math.sin(theta) * r * radiusZ,
    ];
  };

  // Top cap fan.
  for (let j = 0; j < segments; j++) {
    const b = ringPoint(1, j + 1);
    const c = ringPoint(1, j);
    push(0, height, 0);
    push(b[0], b[1], b[2]);
    push(c[0], c[1], c[2]);
  }

  // Body bands.
  for (let ring = 1; ring < rings; ring++) {
    for (let j = 0; j < segments; j++) {
      const a = ringPoint(ring, j);
      const b = ringPoint(ring + 1, j);
      const c = ringPoint(ring + 1, j + 1);
      const d = ringPoint(ring, j + 1);
      push(a[0], a[1], a[2]);
      push(d[0], d[1], d[2]);
      push(c[0], c[1], c[2]);
      push(a[0], a[1], a[2]);
      push(c[0], c[1], c[2]);
      push(b[0], b[1], b[2]);
    }
  }

  // Flat base, wound downwards so the solid stays closed.
  for (let j = 0; j < segments; j++) {
    const a = ringPoint(rings, j);
    const b = ringPoint(rings, j + 1);
    push(0, 0, 0);
    push(a[0], a[1], a[2]);
    push(b[0], b[1], b[2]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
``````

---

// ===== FILE: src/input/InputManager.ts =====

``````ts
export type InputMode = 'look' | 'cut';

/**
 * Keyboard + mode management. Camera look is only produced while the pointer is
 * locked in `look` mode; `cut` mode frees the cursor so strokes can be drawn.
 */
export class InputManager {
  mode: InputMode = 'look';
  readonly keys = new Set<string>();
  /** Accumulated look delta in pixels since the previous frame. */
  readonly lookDelta = { x: 0, y: 0 };

  onModeChange?: (mode: InputMode) => void;

  private canvas: HTMLCanvasElement;
  private pointerLocked = false;
  private tempCutFromRightButton = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('mousemove', this.handleMouseMove);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  get isPointerLocked() {
    return this.pointerLocked;
  }

  get isCutMode() {
    return this.mode === 'cut';
  }

  setMode(mode: InputMode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    if (mode === 'cut' && this.pointerLocked) document.exitPointerLock();
    this.onModeChange?.(mode);
  }

  toggleCutMode() {
    this.setMode(this.mode === 'cut' ? 'look' : 'cut');
  }

  requestLookLock() {
    if (this.mode !== 'look') return;
    if (!this.pointerLocked) this.canvas.requestPointerLock?.();
  }

  consumeLookDelta() {
    const d = { x: this.lookDelta.x, y: this.lookDelta.y };
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    return d;
  }

  isDown(code: string) {
    return this.keys.has(code);
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    if (event.code === 'AltLeft' || event.code === 'AltRight') {
      event.preventDefault();
      if (!event.repeat) this.toggleCutMode();
      return;
    }
    this.keys.add(event.code);
    if (event.code === 'Space') event.preventDefault();
  };

  private handleKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
  };

  private handleBlur = () => {
    this.keys.clear();
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  private handleMouseMove = (event: MouseEvent) => {
    if (!this.pointerLocked || this.mode !== 'look') return;
    this.lookDelta.x += event.movementX;
    this.lookDelta.y += event.movementY;
  };

  private handleMouseDown = (event: MouseEvent) => {
    if (event.button === 2) {
      event.preventDefault();
      this.tempCutFromRightButton = true;
      this.setMode('cut');
      return;
    }
    if (event.button === 0 && this.mode === 'look') this.requestLookLock();
  };

  private handleMouseUp = (event: MouseEvent) => {
    if (event.button === 2 && this.tempCutFromRightButton) {
      this.tempCutFromRightButton = false;
      this.setMode('look');
    }
  };

  private handleContextMenu = (event: Event) => {
    event.preventDefault();
  };

  dispose() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }
}
``````

---

// ===== FILE: src/input/InputTypes.ts =====

``````ts
/**
 * Unified input contract for spell casting.
 *
 * `MouseInputProvider` implements this today. A future
 * `HandGestureInputProvider` (MediaPipe) only has to emit the same four
 * events, without touching spells, slicing or physics.
 */
export interface PointerSample {
  /** Screen-space X in CSS pixels. */
  x: number;
  /** Screen-space Y in CSS pixels. */
  y: number;
  /** High-resolution timestamp in milliseconds. */
  t: number;
}

export interface CastInputProvider {
  onCastStart?: (sample: PointerSample) => void;
  onCastMove?: (sample: PointerSample) => void;
  onCastEnd?: (sample: PointerSample) => void;
  onCastCancel?: () => void;

  /** Enables/disables emission without tearing down listeners. */
  setEnabled(enabled: boolean): void;
  dispose(): void;
}
``````

---

// ===== FILE: src/input/MouseInputProvider.ts =====

``````ts
import type { CastInputProvider, PointerSample } from './InputTypes';

/**
 * Mouse implementation of the cast input contract: press = charge,
 * drag = draw the stroke, release = cast.
 */
export class MouseInputProvider implements CastInputProvider {
  onCastStart?: (sample: PointerSample) => void;
  onCastMove?: (sample: PointerSample) => void;
  onCastEnd?: (sample: PointerSample) => void;
  onCastCancel?: () => void;

  private element: HTMLElement;
  private enabled = true;
  private dragging = false;
  private activePointerId = -1;

  constructor(element: HTMLElement) {
    this.element = element;
    this.element.addEventListener('pointerdown', this.handleDown);
    window.addEventListener('pointermove', this.handleMove);
    window.addEventListener('pointerup', this.handleUp);
    window.addEventListener('pointercancel', this.handleCancel);
    this.element.addEventListener('contextmenu', this.preventDefault);
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled && this.dragging) {
      this.dragging = false;
      this.onCastCancel?.();
    }
  }

  private sample(event: PointerEvent): PointerSample {
    return { x: event.clientX, y: event.clientY, t: performance.now() };
  }

  private handleDown = (event: PointerEvent) => {
    if (!this.enabled || event.button !== 0) return;
    this.dragging = true;
    this.activePointerId = event.pointerId;
    // Capture keeps the stroke alive outside the canvas; synthetic pointers
    // (automation) have no active pointer id, so this may throw.
    try {
      this.element.setPointerCapture?.(event.pointerId);
    } catch {
      /* ignore */
    }
    this.onCastStart?.(this.sample(event));
  };

  private handleMove = (event: PointerEvent) => {
    if (!this.enabled || !this.dragging) return;
    this.onCastMove?.(this.sample(event));
  };

  private handleUp = (event: PointerEvent) => {
    if (!this.enabled || !this.dragging || event.button !== 0) return;
    this.dragging = false;
    if (this.activePointerId >= 0) {
      try {
        this.element.releasePointerCapture?.(this.activePointerId);
      } catch {
        /* ignore */
      }
      this.activePointerId = -1;
    }
    this.onCastEnd?.(this.sample(event));
  };

  private handleCancel = () => {
    if (!this.dragging) return;
    this.dragging = false;
    this.onCastCancel?.();
  };

  private preventDefault = (event: Event) => event.preventDefault();

  dispose() {
    this.element.removeEventListener('pointerdown', this.handleDown);
    window.removeEventListener('pointermove', this.handleMove);
    window.removeEventListener('pointerup', this.handleUp);
    window.removeEventListener('pointercancel', this.handleCancel);
    this.element.removeEventListener('contextmenu', this.preventDefault);
  }
}
``````

---

// ===== FILE: src/main.ts =====

``````ts
import './style.css';
import * as THREE from 'three';
import { SceneManager } from './core/SceneManager';
import { PhysicsWorld } from './core/PhysicsWorld';
import { ResourceManager } from './core/ResourceManager';
import { EnvironmentManager } from './environment/EnvironmentManager';
import { PropFactory } from './factories/PropFactory';
import { BuildingFactory } from './factories/BuildingFactory';
import { TerrainFactory } from './factories/TerrainFactory';
import { DestructionSystem } from './destruction/DestructionSystem';
import { PlayerController } from './player/PlayerController';
import { InputManager } from './input/InputManager';
import { MouseInputProvider } from './input/MouseInputProvider';
import { CleaveSpell } from './spell/CleaveSpell';
import { SpellManager } from './spell/SpellManager';
import { SpellEffectManager } from './effects/SpellEffectManager';
import { DebugVisuals } from './debug/DebugVisuals';
import { DebugPanel } from './ui/DebugPanel';
import { HUD } from './ui/HUD';
import { PostProcessing } from './core/PostProcessing';
import { AudioManager } from './audio/AudioManager';
import { ProceduralTextures } from './materials/ProceduralTextures';
import { QualityGovernor } from './core/QualityGovernor';

interface TestHook {
  ready: boolean;
  version: string;
  stats: () => Record<string, number>;
  castStroke: (points: Array<{ x: number; y: number }>) => {
    cuts: number;
    reason: string;
    pieces: number;
  };
  setMode: (mode: 'look' | 'cut') => void;
  reset: () => void;
  setEffects: (enabled: boolean) => void;
  setPostFx: (enabled: boolean) => void;
  setAudio: (enabled: boolean) => void;
  fx: () => { effects: boolean; postFx: boolean; audio: boolean };
  config: () => Record<string, number>;
  /** Screen-space projection of a world point, for automated stroke targeting. */
  project: (x: number, y: number, z: number) => { x: number; y: number; depth: number };
  entities: () => Array<{
    id: number;
    tag: string;
    center: [number, number, number];
    radius: number;
    volume: number;
    triangles: number;
  }>;
  /** Named anchors for the Phase 2/3 structures (automation target points). */
  landmarks: () => Array<{
    name: string;
    kind: string;
    center: [number, number, number];
    radius: number;
  }>;
  camera: () => { position: [number, number, number]; yaw: number; pitch: number };
  lookAt: (x: number, y: number, z: number) => void;
  teleport: (x: number, y: number, z: number) => void;
  /** Resource counters used by the reset leak regression test. */
  memory: () => {
    entities: number;
    bodies: number;
    colliders: number;
    geometries: number;
    materials: number;
    textures: number;
    heap: number;
  };
  quality: () => { level: number; name: string; grass: number; auto: boolean };
  setQualityAuto: (enabled: boolean) => void;
  applyQuality: (level: 0 | 1 | 2) => void;
  /** Additive-blended meshes that would still draw; must be empty with effects off. */
  fxObjects: () => Array<{
    type: string;
    name: string;
    x: number;
    y: number;
    z: number;
    material: string;
    order: number;
    draw: number;
    verts: number;
  }>;
  /** Grabs the current frame as a PNG data URL (read from inside the render loop). */
  capture: () => Promise<string>;
  /** Phase 6 blade state: trail geometry + stroke-local space distortion. */
  warp: () => {
    strength: number;
    points: number;
    trail: number;
    trailVisible: boolean;
    enabled: boolean;
  };
  /** Forces the slash-distortion multiplier (0 disables the refraction). */
  setDistortion: (value: number) => void;
}

class MagicSandbox {
  private sceneManager: SceneManager;
  private physics = new PhysicsWorld();
  private resources = new ResourceManager();
  private hud = new HUD();

  private destruction!: DestructionSystem;
  private environment!: EnvironmentManager;
  private props!: PropFactory;
  private buildings!: BuildingFactory;
  private terrain!: TerrainFactory;
  private player!: PlayerController;
  private input!: InputManager;
  private spell!: CleaveSpell;
  private spellManager!: SpellManager;
  private effects!: SpellEffectManager;
  private visuals!: DebugVisuals;
  private debug!: DebugPanel;
  private post!: PostProcessing;
  private textures!: ProceduralTextures;
  private governor!: QualityGovernor;
  private audio = new AudioManager();
  private postFxEnabled = true;

  private timeScale = 1;
  private fps = 60;
  private frameAccum = 0;
  private frameCount = 0;
  private running = false;
  private pendingCapture: ((dataUrl: string) => void) | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.sceneManager = new SceneManager(canvas);
  }

  async start() {
    await this.physics.init();

    const scene = this.sceneManager.scene;
    const camera = this.sceneManager.camera;

    this.resources = new ResourceManager();
    this.textures = new ProceduralTextures(this.resources);
    this.destruction = new DestructionSystem(scene, this.physics, this.resources);
    this.environment = new EnvironmentManager(this.sceneManager, this.physics);
    this.environment.build();

    this.props = new PropFactory(this.destruction, this.resources, this.textures);
    this.buildings = new BuildingFactory(this.destruction, this.resources, this.textures);
    this.terrain = new TerrainFactory(this.destruction, this.resources, this.textures);
    this.destruction.onPieceSpawned = (entity) => this.terrain.decorate(entity);
    this.spawnScene();
    this.syncMeadowExclusions();

    this.player = new PlayerController(this.physics, camera);
    this.player.init();

    this.post = new PostProcessing(this.sceneManager.renderer, scene, camera);
    this.effects = new SpellEffectManager(scene, document.getElementById('flash'), this.post);
    this.visuals = new DebugVisuals(scene);
    this.input = new InputManager(this.canvas);

    this.spell = new CleaveSpell({
      camera,
      physics: this.physics,
      destruction: this.destruction,
      effects: this.effects,
      player: this.player,
      audio: this.audio,
      onCastStateChange: (casting) => {
        // Lock movement while cutting so the plane origin stays stable.
        this.player.moveEnabled = !casting;
      },
      onCastResolved: (result) => {
        if (result.cuts > 0) this.hud.toast(`斩击命中 ${result.cuts} 个目标`);
        else if (result.reason === 'too-short') this.hud.toast('轨迹太短');
      },
    });

    const provider = new MouseInputProvider(this.canvas);
    this.spellManager = new SpellManager(this.spell, provider);
    this.spellManager.setEnabled(false);

    this.governor = new QualityGovernor({
      setGrassDensity: (fraction) => this.environment.setGrassDensity(fraction),
      setShadowResolution: (size) => this.environment.setShadowResolution(size),
      onLevelChange: () => this.hud.toast(`画质自动调整 · ${this.governor.presetName}`, 1600),
    });

    this.debug = new DebugPanel({
      visuals: this.visuals,
      spell: this.spell,
      effects: this.effects,
      post: this.post,
      audio: this.audio,
      onReset: () => this.reset(),
      onTimeScale: (scale) => {
        this.timeScale = scale;
      },
      onParticleScale: (scale) => this.effects.particles.setBudgetScale(scale),
      onPostFx: (enabled) => this.setPostFxEnabled(enabled),
      onAutoQuality: (enabled) => {
        this.governor.enabled = enabled;
        this.hud.toast(enabled ? '自动画质已开启' : '自动画质已关闭', 1400);
      },
    });

    this.input.onModeChange = (mode) => this.applyMode(mode);
    this.applyMode('look');

    document.getElementById('reset-button')?.addEventListener('click', () => this.reset());

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      if (event.code === 'KeyR') this.reset();
      if (event.code === 'KeyF') this.debug.setVisible(!this.debug.isVisible());
      if (event.code === 'KeyG') this.setEffectsEnabled(!this.effects.enabled);
      if (event.code === 'KeyM') this.setAudioEnabled(!this.audio.enabled);
    });

    // WebAudio needs a real gesture before it may start.
    const unlockAudio = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    this.exposeTestHook();
    this.hud.hideLoading();

    this.player.syncCamera(0);
    this.running = true;
    this.loop();
  }

  private applyMode(mode: 'look' | 'cut') {
    this.hud.setMode(mode);
    document.body.classList.toggle('cut-mode', mode === 'cut');
    this.player.lookEnabled = mode === 'look';
    this.spellManager.setEnabled(mode === 'cut');
    if (mode === 'cut') {
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      this.spell.cancel();
    }
  }

  private reset() {
    this.spell.cancel();
    this.destruction.clear();
    this.spawnScene();
    this.syncMeadowExclusions();
    this.effects.reset();
    this.visuals.setCutPlane(null);
    this.player.teleport(0, 1.2, 10);
    this.hud.toast('场景已重置');
  }

  /** Keeps meadow grass and trees out of buildings and hills. */
  private syncMeadowExclusions() {
    this.environment.setExclusions([
      ...this.buildings.anchors.map((anchor) => ({
        x: anchor.center[0],
        z: anchor.center[2],
        r: anchor.radius,
      })),
      ...this.terrain.anchors.map((anchor) => ({
        x: anchor.center[0],
        z: anchor.center[2],
        r: anchor.radius,
        hill: true,
      })),
    ]);
  }

  private setEffectsEnabled(enabled: boolean) {
    this.effects.setEnabled(enabled);
    this.post.setEnabled(enabled && this.postFxEnabled);
    this.debug.setEffectsEnabled(enabled);
    this.hud.toast(enabled ? '视觉特效已开启' : '视觉特效已关闭 · 切割与物理照常');
  }

  private setPostFxEnabled(enabled: boolean) {
    this.postFxEnabled = enabled;
    this.post.setEnabled(enabled && this.effects.enabled);
    this.debug.setPostFxEnabled(enabled);
  }

  private setAudioEnabled(enabled: boolean) {
    this.audio.setEnabled(enabled);
    this.debug.setAudioEnabled(enabled);
    this.hud.toast(enabled ? '音效已开启' : '音效已静音');
  }

  /** Phase 1 test props + Phase 2 buildings + Phase 3 hills. */
  private spawnScene() {
    this.props.spawn();
    this.buildings.spawn();
    this.terrain.spawn();
  }

  private loop = () => {
    if (!this.running) return;
    requestAnimationFrame(this.loop);

    // The clock is read once: physics and animation use the clamped step, while
    // the FPS read-out and the quality governor need the real frame time.
    const rawDt = this.sceneManager.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    const look = this.input.consumeLookDelta();
    if (look.x !== 0 || look.y !== 0) this.player.addLook(look.x, look.y);

    const forward = (this.input.isDown('KeyW') ? 1 : 0) - (this.input.isDown('KeyS') ? 1 : 0);
    const right = (this.input.isDown('KeyD') ? 1 : 0) - (this.input.isDown('KeyA') ? 1 : 0);
    const sprint = this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight');
    const jump = this.input.isDown('Space');

    this.player.update(dt, { forward, right, sprint, jump });
    this.physics.step(dt, this.timeScale);
    this.destruction.sync();
    this.player.syncCamera(dt);
    this.audio.setListener(this.sceneManager.camera.position);
    this.environment.update(dt);
    this.forwardCollisionAudio();

    this.spell.update(dt);
    this.effects.update(dt);

    if (this.spell.lastSolution && (this.visuals.showCutPlane || this.visuals.showRays)) {
      this.visuals.setCutPlane(this.spell.lastSolution);
      this.visuals.setRays(this.spell.lastSolution, this.spell.config.castDistance);
    }
    this.visuals.updateColliders(this.physics);

    this.governor.update(rawDt);
    this.sceneManager.renderer.info.reset();
    this.post.render(dt);
    this.updateStats(rawDt);

    if (this.pendingCapture) {
      // Reading the canvas right after render avoids preserveDrawingBuffer.
      const resolve = this.pendingCapture;
      this.pendingCapture = null;
      resolve(this.canvas.toDataURL('image/png'));
    }
  };

  /** Turns the loudest contacts of this frame into positional impact sounds. */
  private forwardCollisionAudio() {
    const hits = this.physics.collisions;
    if (hits.length === 0) return;
    const loudest = hits.slice().sort((a, b) => b.speed - a.speed).slice(0, 3);
    for (const hit of loudest) this.audio.impact(hit.position, hit.speed);
  }

  private updateStats(dt: number) {
    // Coming back from a hidden tab gives one enormous frame; don't report it.
    if (dt > 0.5) {
      this.frameAccum = 0;
      this.frameCount = 0;
      return;
    }
    this.frameAccum += dt;
    this.frameCount++;
    if (this.frameAccum < 0.25) return;

    this.fps = this.frameCount / this.frameAccum;
    this.frameAccum = 0;
    this.frameCount = 0;

    const destructionStats = this.destruction.stats;
    this.hud.setStats({
      fps: this.fps,
      pieces: destructionStats.pieces,
      bodies: this.physics.bodyCount,
      cuts: destructionStats.sliceCount,
    });
    this.debug.update({
      fps: Math.round(this.fps),
      pieces: destructionStats.pieces,
      bodies: this.physics.bodyCount,
      triangles: destructionStats.triangles,
      cuts: destructionStats.sliceCount,
      drawCalls: this.sceneManager.renderer.info.render.calls,
      geometries: this.resources.counts.geometries,
      materials: this.resources.counts.materials,
    });
  }

  /** Deterministic entry point used by the automated browser tests. */
  private exposeTestHook() {
    const hook: TestHook = {
      ready: true,
      version: '0.1.0',
      stats: () => ({
        fps: this.fps,
        pieces: this.destruction.stats.pieces,
        bodies: this.physics.bodyCount,
        colliders: this.physics.colliderCount,
        triangles: this.destruction.stats.triangles,
        cuts: this.destruction.sliceCount,
        drawCalls: this.sceneManager.renderer.info.render.calls,
      }),
      castStroke: (points) => {
        if (points.length < 2) return { cuts: 0, reason: 'too-short', pieces: 0 };
        const now = performance.now();
        this.applyMode('cut');
        this.spell.cancel();
        this.spell.startCast({ x: points[0].x, y: points[0].y, t: now });
        for (let i = 1; i < points.length; i++) {
          this.spell.updateCast({ x: points[i].x, y: points[i].y, t: now + i * 8 });
        }
        const last = points[points.length - 1];
        const result = this.spell.releaseCast({ x: last.x, y: last.y, t: now + points.length * 8 });
        return {
          cuts: result.cuts,
          reason: result.reason,
          pieces: this.destruction.stats.pieces,
        };
      },
      setMode: (mode) => this.applyMode(mode),
      reset: () => this.reset(),
      setEffects: (enabled) => this.setEffectsEnabled(enabled),
      setPostFx: (enabled) => this.setPostFxEnabled(enabled),
      setAudio: (enabled) => this.setAudioEnabled(enabled),
      fx: () => ({
        effects: this.effects.enabled,
        postFx: this.post.settings.enabled,
        audio: this.audio.enabled,
      }),
      config: () => ({
        castDistance: this.spell.config.castDistance,
        impactSpeed: this.spell.config.impactSpeed,
        minStrokeLength: this.spell.config.minStrokeLength,
      }),
      project: (x, y, z) => {
        const v = new THREE.Vector3(x, y, z).project(this.sceneManager.camera);
        return {
          x: ((v.x + 1) / 2) * window.innerWidth,
          y: ((1 - v.y) / 2) * window.innerHeight,
          depth: v.z,
        };
      },
      entities: () =>
        this.destruction.entities.map((entity) => ({
          id: entity.id,
          tag: entity.tag,
          center: [entity.mesh.position.x, entity.mesh.position.y, entity.mesh.position.z] as [
            number,
            number,
            number,
          ],
          radius: entity.radius,
          volume: entity.volume,
          triangles: entity.mesh.geometry.getAttribute('position').count / 3,
        })),
      landmarks: () => [
        ...this.buildings.anchors.map((anchor) => ({
          name: anchor.name,
          kind: 'building',
          center: anchor.center,
          radius: anchor.radius,
        })),
        ...this.terrain.anchors.map((anchor) => ({
          name: anchor.name,
          kind: 'terrain',
          center: anchor.center,
          radius: anchor.radius,
        })),
      ],
      camera: () => ({
        position: [
          this.sceneManager.camera.position.x,
          this.sceneManager.camera.position.y,
          this.sceneManager.camera.position.z,
        ],
        yaw: this.player.yaw,
        pitch: this.player.pitch,
      }),
      lookAt: (x, y, z) => {
        const eye = this.player.eyePosition;
        const dir = new THREE.Vector3(x - eye.x, y - eye.y, z - eye.z).normalize();
        this.player.yaw = Math.atan2(-dir.x, -dir.z);
        this.player.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
        this.player.syncCamera(0);
      },
      teleport: (x, y, z) => {
        this.player.teleport(x, y, z);
        this.player.syncCamera(0);
      },
      memory: () => {
        const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        return {
          entities: this.destruction.entities.length,
          bodies: this.physics.bodyCount,
          colliders: this.physics.colliderCount,
          geometries: this.resources.counts.geometries,
          materials: this.resources.counts.materials,
          textures: this.resources.counts.textures,
          heap: heap?.usedJSHeapSize ?? 0,
        };
      },
      quality: () => ({
        level: this.governor.currentLevel,
        name: this.governor.presetName,
        grass: this.environment.grassDensity,
        auto: this.governor.enabled,
      }),
      setQualityAuto: (enabled) => {
        this.governor.enabled = enabled;
        this.debug.options.autoQuality = enabled;
      },
      applyQuality: (level) => this.governor.setLevel(level),
      fxObjects: () => this.effects.visibleEffectObjects(),
      warp: () => ({
        strength: this.post.distortionStrength,
        points: this.post.distortionPoints,
        trail: this.effects.trail.activePoints,
        trailVisible: this.effects.trail.mesh.visible,
        enabled: this.post.settings.enabled,
      }),
      setDistortion: (value) => {
        this.post.settings.distortion = value;
        this.post.applySettings();
        this.debug.options.distortion = value;
      },
      capture: () =>
        new Promise<string>((resolve) => {
          this.pendingCapture = resolve;
        }),
    };
    (window as unknown as { __MAGIC__: TestHook }).__MAGIC__ = hook;
  }
}

function bootstrap() {
  const canvas = document.getElementById('viewport') as HTMLCanvasElement;
  const sandbox = new MagicSandbox(canvas);
  sandbox.start().catch((error: unknown) => {
    console.error(error);
    new HUD().showError(String(error instanceof Error ? error.message : error));
  });
}

bootstrap();
``````

---

// ===== FILE: src/materials/ProceduralTextures.ts =====

``````ts
import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';

export type ProceduralTextureKey =
  | 'brick'
  | 'stone'
  | 'wood'
  | 'plaster'
  | 'roof'
  | 'grass'
  | 'soil';

const SIZE = 256;

/** Deterministic PRNG so every reload produces the same materials. */
function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Draws a filled circle, repeating it across the canvas border so the texture
 * tiles without a visible seam.
 */
function wrappedCircle(
  ctx: CanvasRenderingContext2D,
  size: number,
  x: number,
  y: number,
  radius: number,
  fill: string,
) {
  ctx.fillStyle = fill;
  const xs = x < radius ? [x, x + size] : x > size - radius ? [x, x - size] : [x];
  const ys = y < radius ? [y, y + size] : y > size - radius ? [y, y - size] : [y];
  for (const px of xs) {
    for (const py of ys) {
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function speckles(
  ctx: CanvasRenderingContext2D,
  size: number,
  rand: () => number,
  count: number,
  min: number,
  max: number,
  alpha: number,
  maxRadius: number,
) {
  for (let i = 0; i < count; i++) {
    const v = Math.round((min + rand() * (max - min)) * 255);
    wrappedCircle(
      ctx,
      size,
      rand() * size,
      rand() * size,
      0.5 + rand() * maxRadius,
      `rgba(${v},${v},${v},${alpha * (0.4 + rand() * 0.6)})`,
    );
  }
}

type Painter = (ctx: CanvasRenderingContext2D, size: number, rand: () => number) => void;

interface NoiseLayer {
  cellsX: number;
  cellsY: number;
  amplitude: number;
}

/**
 * Tileable value noise: the lattice wraps at the texture border, so every layer
 * repeats seamlessly.
 */
function tileNoise(
  size: number,
  cellsX: number,
  cellsY: number,
  rand: () => number,
): Float32Array {
  const lattice = new Float32Array(cellsX * cellsY);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
  const out = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cellsY;
    const y0 = Math.floor(fy) % cellsY;
    const y1 = (y0 + 1) % cellsY;
    const rawY = fy - Math.floor(fy);
    const ty = rawY * rawY * (3 - 2 * rawY);
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cellsX;
      const x0 = Math.floor(fx) % cellsX;
      const x1 = (x0 + 1) % cellsX;
      const rawX = fx - Math.floor(fx);
      const tx = rawX * rawX * (3 - 2 * rawX);

      const a = lattice[y0 * cellsX + x0];
      const b = lattice[y0 * cellsX + x1];
      const c = lattice[y1 * cellsX + x0];
      const d = lattice[y1 * cellsX + x1];
      const top = a + (b - a) * tx;
      const bottom = c + (d - c) * tx;
      out[y * size + x] = top + (bottom - top) * ty;
    }
  }
  return out;
}

/**
 * Fills the canvas with fractal grain. This is what makes a beige box read as
 * sandstone instead of plastic: several octaves of noise at different scales,
 * summed around a light grey base so the material colour still shows through.
 */
function paintNoise(
  ctx: CanvasRenderingContext2D,
  size: number,
  rand: () => number,
  layers: NoiseLayer[],
  base: number,
) {
  const image = ctx.createImageData(size, size);
  const data = image.data;
  const fields = layers.map((layer) => tileNoise(size, layer.cellsX, layer.cellsY, rand));

  for (let i = 0; i < size * size; i++) {
    let v = base;
    for (let l = 0; l < fields.length; l++) {
      v += (fields[l][i] - 0.5) * 2 * layers[l].amplitude;
    }
    const value = Math.max(0, Math.min(255, Math.round(v * 255)));
    data[i * 4] = value;
    data[i * 4 + 1] = value;
    data[i * 4 + 2] = value;
    data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

/**
 * Greyscale detail layers. The factories keep owning the hue (their palette
 * colour multiplies the map), so the same sheet can serve sandstone, brick and
 * plaster without tinting them.
 */
const PAINTERS: Record<ProceduralTextureKey, Painter> = {
  /** Fired clay: broad colour drift and sand grain. */
  brick: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 5, cellsY: 5, amplitude: 0.09 },
        { cellsX: 20, cellsY: 20, amplitude: 0.07 },
        { cellsX: 90, cellsY: 90, amplitude: 0.05 },
      ],
      0.92,
    );
    speckles(ctx, size, rand, 700, 0.6, 0.95, 0.22, 1.3);
    ctx.strokeStyle = 'rgba(120,110,96,0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const y = rand() * size;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.3, y + (rand() - 0.5) * 8, size * 0.7, y + (rand() - 0.5) * 8, size, y);
      ctx.stroke();
    }
  },

  /** Rough ashlar: coarse blotches, gravel grain and a few hairline cracks. */
  stone: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 3, cellsY: 3, amplitude: 0.13 },
        { cellsX: 11, cellsY: 11, amplitude: 0.08 },
        { cellsX: 44, cellsY: 44, amplitude: 0.06 },
      ],
      0.9,
    );
    speckles(ctx, size, rand, 1100, 0.58, 0.95, 0.24, 1.4);
    ctx.strokeStyle = 'rgba(92,86,76,0.14)';
    for (let i = 0; i < 8; i++) {
      ctx.lineWidth = 0.6 + rand() * 0.6;
      let x = rand() * size;
      let y = rand() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (rand() - 0.5) * 30;
        y += (rand() - 0.5) * 30;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  },

  /** Timber: grain running along U, one knot, a little weathering. */
  wood: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 3, cellsY: 22, amplitude: 0.14 },
        { cellsX: 9, cellsY: 60, amplitude: 0.09 },
        { cellsX: 34, cellsY: 120, amplitude: 0.05 },
      ],
      0.9,
    );
    // Horizontal grain: lines of constant V read as fibres along the beam.
    for (let i = 0; i < 130; i++) {
      const v = 0.62 + rand() * 0.34;
      const shade = Math.round(v * 255);
      const y = rand() * size;
      const amp = 1 + rand() * 3.5;
      ctx.strokeStyle = `rgba(${shade},${Math.round(shade * 0.94)},${Math.round(shade * 0.85)},${0.1 + rand() * 0.2})`;
      ctx.lineWidth = 0.6 + rand() * 1.4;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 8) {
        const wobble = Math.sin((x / size) * Math.PI * 2 * (1 + Math.floor(rand() * 2)) + i) * amp;
        if (x === 0) ctx.moveTo(x, y + wobble);
        else ctx.lineTo(x, y + wobble);
      }
      ctx.stroke();
    }
    // Knot.
    const kx = size * (0.2 + rand() * 0.6);
    const ky = size * (0.2 + rand() * 0.6);
    for (let r = 11; r > 0; r -= 2) {
      ctx.strokeStyle = `rgba(${105 + r * 4},${84 + r * 3},${60 + r * 2},0.22)`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(kx, ky, r * 0.7, r, 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  },

  /** Lime plaster: almost white with fine tooth and soft damp patches. */
  plaster: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 4, cellsY: 4, amplitude: 0.05 },
        { cellsX: 26, cellsY: 26, amplitude: 0.05 },
        { cellsX: 120, cellsY: 120, amplitude: 0.04 },
      ],
      0.95,
    );
  },

  /** Fired roof tiles: overlapping rows with per-tile shade variation. */
  roof: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 6, cellsY: 6, amplitude: 0.1 },
        { cellsX: 26, cellsY: 26, amplitude: 0.07 },
        { cellsX: 90, cellsY: 90, amplitude: 0.04 },
      ],
      0.9,
    );
    const rows = 8;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = r % 2 === 0 ? 0 : rowH * 0.5;
      for (let c = -1; c < 9; c++) {
        const x = c * rowH + offset;
        const v = Math.round(205 + rand() * 50);
        ctx.fillStyle = `rgba(${v},${v - 6},${v - 14},0.4)`;
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, rowH - 2, rowH - 2, 4);
        ctx.fill();
      }
      // Shadow line under each course.
      ctx.fillStyle = 'rgba(60,50,42,0.2)';
      ctx.fillRect(0, y + rowH - 2, size, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(0, y + 1, size, 1.5);
    }
  },

  /** Meadow skin: light blade mottling, multiplied by the hill vertex colours. */
  grass: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 7, cellsY: 7, amplitude: 0.09 },
        { cellsX: 28, cellsY: 28, amplitude: 0.09 },
        { cellsX: 110, cellsY: 110, amplitude: 0.05 },
      ],
      0.94,
    );
    for (let i = 0; i < 2600; i++) {
      const v = Math.round(170 + rand() * 85);
      ctx.fillStyle = `rgba(${v},${v + 4},${v - 8},0.28)`;
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillRect(x, y, 1.6, 2 + rand() * 4);
    }
  },

  /** Cross-section soil: gravel, roots and damp clods. */
  soil: (ctx, size, rand) => {
    paintNoise(
      ctx,
      size,
      rand,
      [
        { cellsX: 4, cellsY: 4, amplitude: 0.15 },
        { cellsX: 15, cellsY: 15, amplitude: 0.1 },
        { cellsX: 60, cellsY: 60, amplitude: 0.07 },
      ],
      0.9,
    );
    for (let i = 0; i < 260; i++) {
      const v = Math.round(115 + rand() * 95);
      wrappedCircle(ctx, size, rand() * size, rand() * size, 0.8 + rand() * 2.6, `rgba(${v},${v - 6},${v - 12},0.3)`);
    }
    ctx.strokeStyle = 'rgba(96,78,58,0.14)';
    for (let i = 0; i < 26; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.lineWidth = 0.8 + rand();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 20, y + (rand() - 0.5) * 20);
      ctx.stroke();
    }
  },
};

/**
 * Canvas-painted surface detail for the procedurally generated architecture and
 * terrain. Textures are cached and registered with the ResourceManager so a
 * scene reset can dispose them.
 */
export class ProceduralTextures {
  private cache = new Map<ProceduralTextureKey, THREE.Texture>();

  constructor(private resources: ResourceManager) {}

  get(key: ProceduralTextureKey): THREE.Texture {
    const cached = this.cache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;
    PAINTERS[key](ctx, SIZE, rng(0x9e3779b9 ^ key.length * 7919));

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    texture.name = `procedural-${key}`;
    this.resources.trackTexture(texture);
    this.cache.set(key, texture);
    return texture;
  }

  dispose() {
    for (const texture of this.cache.values()) texture.dispose();
    this.cache.clear();
  }
}
``````

---

// ===== FILE: src/materials/UvUtils.ts =====

``````ts
import * as THREE from 'three';

/**
 * Bakes a per-face UV tiling into a box geometry so a shared texture keeps a
 * constant texel density regardless of the module's dimensions.
 *
 * `BoxGeometry` lays out four vertices per face in the order +X, -X, +Y, -Y,
 * +Z, -Z; each face owns a 0..1 UV square that is stretched over its real size.
 */
export function tileBoxUv(
  geometry: THREE.BufferGeometry,
  width: number,
  height: number,
  depth: number,
  tilesPerMeter = 0.5,
) {
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!uv || uv.count < 24) return;

  const s = tilesPerMeter;
  const spans: Array<[number, number]> = [
    [depth, height], // +X
    [depth, height], // -X
    [width, depth], // +Y
    [width, depth], // -Y
    [width, height], // +Z
    [width, height], // -Z
  ];

  for (let face = 0; face < 6; face++) {
    const [su, sv] = spans[face];
    for (let i = 0; i < 4; i++) {
      const index = face * 4 + i;
      uv.setXY(index, uv.getX(index) * su * s, uv.getY(index) * sv * s);
    }
  }
  uv.needsUpdate = true;
}

/** Uniformly scales a wrapped UV set (cylinders, spheres, cones). */
export function scaleUv(geometry: THREE.BufferGeometry, su: number, sv: number) {
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  uv.needsUpdate = true;
}
``````

---

// ===== FILE: src/player/PlayerController.ts =====

``````ts
import * as THREE from 'three';
import { PhysicsWorld, RAPIER } from '../core/PhysicsWorld';

const CAPSULE_RADIUS = 0.35;
const CAPSULE_HALF_HEIGHT = 0.55;
const EYE_OFFSET = 0.62;
const WALK_SPEED = 5.2;
const SPRINT_SPEED = 9.0;
const ACCELERATION = 55;
const JUMP_SPEED = 5.6;
const GRAVITY = 22;
const LOOK_SENSITIVITY = 0.0022;

/**
 * First-person controller driven by a Rapier kinematic character controller so
 * the player can never push debris around by walking into it.
 */
export class PlayerController {
  yaw = 0;
  pitch = -0.06;
  /** When false, look input is ignored (cut mode locks the camera pose). */
  lookEnabled = true;
  /** When false, WASD/jump are ignored (used while a cast is in progress). */
  moveEnabled = true;

  private body!: RAPIER.RigidBody;
  private collider!: RAPIER.Collider;
  private controller!: RAPIER.KinematicCharacterController;
  private velocity = new THREE.Vector3();
  private grounded = false;
  private spawn = new THREE.Vector3(0, 1.2, 10);

  private shakeTime = 0;
  private shakeMagnitude = 0;
  private readonly shakeOffset = new THREE.Vector3();

  constructor(
    private physics: PhysicsWorld,
    private camera: THREE.PerspectiveCamera,
  ) {}

  init() {
    const { world } = this.physics;
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        this.spawn.x,
        this.spawn.y,
        this.spawn.z,
      ),
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, CAPSULE_RADIUS),
      this.body,
    );
    this.physics.raycastIgnore.add(this.collider);

    this.controller = world.createCharacterController(0.02);
    this.controller.enableAutostep(0.45, 0.2, true);
    this.controller.enableSnapToGround(0.4);
    this.controller.setApplyImpulsesToDynamicBodies(true);
    this.controller.setCharacterMass(80);
    this.controller.setMaxSlopeClimbAngle((55 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((35 * Math.PI) / 180);
  }

  get position(): THREE.Vector3 {
    const t = this.body.translation();
    return new THREE.Vector3(t.x, t.y, t.z);
  }

  get eyePosition(): THREE.Vector3 {
    return this.position.add(new THREE.Vector3(0, EYE_OFFSET, 0));
  }

  addLook(deltaX: number, deltaY: number) {
    if (!this.lookEnabled) return;
    this.yaw -= deltaX * LOOK_SENSITIVITY;
    this.pitch -= deltaY * LOOK_SENSITIVITY;
    const limit = Math.PI / 2 - 0.08;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -limit, limit);
  }

  addShake(magnitude: number, duration = 0.28) {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  teleport(x: number, y: number, z: number) {
    this.spawn.set(x, y, z);
    this.body.setTranslation({ x, y, z }, true);
    this.velocity.set(0, 0, 0);
  }

  update(dt: number, input: { forward: number; right: number; sprint: boolean; jump: boolean }) {
    const heading = new THREE.Vector3();
    if (this.moveEnabled) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      // Forward is -Z rotated by yaw.
      heading.x = -sin * input.forward + cos * input.right;
      heading.z = -cos * input.forward - sin * input.right;
      if (heading.lengthSq() > 1) heading.normalize();
    }

    const targetSpeed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
    const targetVelX = heading.x * targetSpeed;
    const targetVelZ = heading.z * targetSpeed;

    const accel = this.grounded ? ACCELERATION : ACCELERATION * 0.35;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVelX, accel / 10, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVelZ, accel / 10, dt);

    if (this.grounded && this.velocity.y < 0) this.velocity.y = -2;
    this.velocity.y -= GRAVITY * dt;

    if (input.jump && this.grounded && this.moveEnabled) {
      this.velocity.y = JUMP_SPEED;
      this.grounded = false;
    }

    const desired = {
      x: this.velocity.x * dt,
      y: this.velocity.y * dt,
      z: this.velocity.z * dt,
    };

    this.controller.computeColliderMovement(this.collider, desired);
    const corrected = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();
    if (this.grounded && this.velocity.y < 0) this.velocity.y = 0;

    const t = this.body.translation();
    this.body.setNextKinematicTranslation({
      x: t.x + corrected.x,
      y: t.y + corrected.y,
      z: t.z + corrected.z,
    });

    // Keep the player above the void if something goes wrong.
    if (t.y < -25) this.teleport(this.spawn.x, this.spawn.y, this.spawn.z);
  }

  /** Applies the last simulated transform to the camera (call after stepping). */
  syncCamera(dt: number) {
    const eye = this.eyePosition;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime > 0 ? this.shakeTime / 0.28 : 0;
      const amp = this.shakeMagnitude * decay * decay;
      this.shakeOffset.set(
        (Math.random() * 2 - 1) * amp,
        (Math.random() * 2 - 1) * amp,
        (Math.random() * 2 - 1) * amp,
      );
      if (this.shakeTime === 0) this.shakeMagnitude = 0;
    } else {
      this.shakeOffset.multiplyScalar(0.82);
    }

    this.camera.position.copy(eye).add(this.shakeOffset);
    this.camera.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    this.camera.updateMatrixWorld();
  }
}
``````

---

// ===== FILE: src/slicing/CutPlaneSolver.ts =====

``````ts
import * as THREE from 'three';

export interface ScreenPoint {
  x: number;
  y: number;
  t: number;
}

export interface CutPlaneSolution {
  /** World-space cutting plane, passing through the camera. */
  plane: THREE.Plane;
  /** World-space slash direction (start -> end of the stroke). */
  direction: THREE.Vector3;
  /** Points along the stroke projected into the world at `aimDistance`. */
  worldStart: THREE.Vector3;
  worldEnd: THREE.Vector3;
  worldCenter: THREE.Vector3;
  rayStart: THREE.Ray;
  rayEnd: THREE.Ray;
  /** Screen-space stroke length in pixels. */
  screenLength: number;
}

const _ndc = new THREE.Vector2();

function screenToRay(camera: THREE.PerspectiveCamera, x: number, y: number, out: THREE.Ray) {
  const rect = { width: window.innerWidth, height: window.innerHeight };
  _ndc.set((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1);
  out.origin.copy(camera.position);
  out.direction.set(_ndc.x, _ndc.y, 0.5).unproject(camera).sub(camera.position).normalize();
}

/**
 * Converts a 2D stroke into a 3D cutting plane.
 *
 * The stroke is reduced to its principal axis (2D PCA) so jitter does not
 * influence the result, then the two extreme screen points are back-projected.
 * Both rays share the camera origin, so the plane through them is exactly the
 * eye plane spanned by the stroke: a horizontal stroke yields a horizontal cut,
 * a diagonal stroke yields a diagonal cut.
 */
export class CutPlaneSolver {
  /** Minimum stroke length in pixels for a valid cast. */
  minStrokeLength = 55;

  solve(
    camera: THREE.PerspectiveCamera,
    points: ScreenPoint[],
    aimDistance: number,
  ): CutPlaneSolution | null {
    if (points.length < 2) return null;

    let first = points[0];
    let last = points[points.length - 1];

    // Principal axis of the stroke in screen space.
    const mean = { x: 0, y: 0 };
    for (const p of points) {
      mean.x += p.x;
      mean.y += p.y;
    }
    mean.x /= points.length;
    mean.y /= points.length;

    let sxx = 0;
    let sxy = 0;
    let syy = 0;
    for (const p of points) {
      const dx = p.x - mean.x;
      const dy = p.y - mean.y;
      sxx += dx * dx;
      sxy += dx * dy;
      syy += dy * dy;
    }
    const theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const axis = new THREE.Vector2(Math.cos(theta), Math.sin(theta));

    let minT = Infinity;
    let maxT = -Infinity;
    for (const p of points) {
      const projection = (p.x - mean.x) * axis.x + (p.y - mean.y) * axis.y;
      minT = Math.min(minT, projection);
      maxT = Math.max(maxT, projection);
    }
    if (maxT - minT < this.minStrokeLength) return null;

    const a = new THREE.Vector2(mean.x + axis.x * minT, mean.y + axis.y * minT);
    const b = new THREE.Vector2(mean.x + axis.x * maxT, mean.y + axis.y * maxT);

    // Keep the recorded direction consistent with how the user drew the stroke.
    const drawn = new THREE.Vector2(last.x - first.x, last.y - first.y);
    const aligned = drawn.x * (b.x - a.x) + drawn.y * (b.y - a.y) > 0;
    const p0 = aligned ? a : b;
    const p1 = aligned ? b : a;

    const rayStart = new THREE.Ray();
    const rayEnd = new THREE.Ray();
    screenToRay(camera, p0.x, p0.y, rayStart);
    screenToRay(camera, p1.x, p1.y, rayEnd);

    const cross = new THREE.Vector3().crossVectors(rayStart.direction, rayEnd.direction);
    if (cross.lengthSq() < 1e-10) return null;
    cross.normalize();

    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(cross, camera.position);
    // Point the normal towards the viewer for stable visualisation.
    const viewDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    if (plane.normal.dot(viewDir) < 0) plane.negate();

    const distance = THREE.MathUtils.clamp(aimDistance, 0.5, 400);
    const worldStart = rayStart.at(distance, new THREE.Vector3());
    const worldEnd = rayEnd.at(distance, new THREE.Vector3());
    const direction = worldEnd.clone().sub(worldStart);
    if (direction.lengthSq() < 1e-8) return null;
    direction.normalize();

    return {
      plane,
      direction,
      worldStart,
      worldEnd,
      worldCenter: worldStart.clone().add(worldEnd).multiplyScalar(0.5),
      rayStart,
      rayEnd,
      screenLength: maxT - minT,
    };
  }
}
``````

---

// ===== FILE: src/slicing/MeshSlicer.ts =====

``````ts
import * as THREE from 'three';

export interface SlicePieceData {
  /** Geometry recentered so the piece centroid sits at the local origin. */
  geometry: THREE.BufferGeometry;
  /** Volume in local units^3 (used for mass). */
  volume: number;
  /** Centroid in the source geometry's local space. */
  centroid: THREE.Vector3;
  triangles: number;
}

export interface SliceResult {
  /** Piece on the positive side of the plane. */
  positive: SlicePieceData | null;
  /** Piece on the negative side of the plane. */
  negative: SlicePieceData | null;
}

/**
 * Describes the layered interior of a terrain solid: a turf skin over soil.
 * The radii are the source mesh's local extents, used to size the turf band
 * that is drawn along the rim of every exposed cross-section.
 */
export interface CapTint {
  radii: THREE.Vector3;
  /** Normalised thickness of the grass skin (0..1 of the largest radius). */
  skin: number;
  grass: number;
  soilColor: number;
}

export interface SliceOptions {
  /** Terrain cross-section tinting (optional). */
  capTint?: CapTint | null;
}

const PLANE_EPS = 1e-6;
const WELD_EPS_SQ = 1e-8;
/** Pieces below this volume are discarded instead of spawned. */
const MIN_VOLUME = 1e-6;

interface AttrVertex {
  pos: THREE.Vector3;
  nrm: THREE.Vector3;
  uv: THREE.Vector2;
  /** Source vertex colour, when the mesh carries one. */
  color: THREE.Color | null;
}

export interface CutEdge {
  a: THREE.Vector3;
  b: THREE.Vector3;
}

class SideBuilder {
  positions: number[] = [];
  normals: number[] = [];
  uvs: number[] = [];
  colors: number[] = [];
  capPositions: number[] = [];
  capUvs: number[] = [];
  capColors: number[] = [];
  cutEdges: CutEdge[] = [];
  capNormal: THREE.Vector3 | null = null;

  pushSurfaceTri(a: AttrVertex, b: AttrVertex, c: AttrVertex) {
    this.positions.push(a.pos.x, a.pos.y, a.pos.z, b.pos.x, b.pos.y, b.pos.z, c.pos.x, c.pos.y, c.pos.z);
    this.normals.push(a.nrm.x, a.nrm.y, a.nrm.z, b.nrm.x, b.nrm.y, b.nrm.z, c.nrm.x, c.nrm.y, c.nrm.z);
    this.uvs.push(a.uv.x, a.uv.y, b.uv.x, b.uv.y, c.uv.x, c.uv.y);
    for (const v of [a, b, c]) {
      const color = v.color;
      this.colors.push(color ? color.r : 1, color ? color.g : 1, color ? color.b : 1);
    }
  }

  pushPolygon(poly: AttrVertex[]) {
    // Clipped polygons stay convex, so a triangle fan preserves source winding.
    for (let i = 1; i < poly.length - 1; i++) {
      this.pushSurfaceTri(poly[0], poly[i], poly[i + 1]);
    }
  }

  get surfaceVertexCount() {
    return this.positions.length / 3;
  }
}

/**
 * Splits a closed triangle mesh with an arbitrary plane.
 *
 *  1. classify every triangle vertex against the plane,
 *  2. pass triangles that do not straddle straight through,
 *  3. Sutherland-Hodgman clip straddling triangles on both sides,
 *  4. collect the cut edges, link them into closed loops,
 *  5. ear-clip each loop into a cap so the result stays watertight,
 *  6. emit one geometry with two material groups (surface + cross-section).
 */
export class MeshSlicer {
  /**
   * @param geometry closed, oriented triangle mesh in its own local space
   * @param plane    cutting plane expressed in the same local space
   * @param options  optional cross-section tinting for layered solids
   */
  static slice(
    geometry: THREE.BufferGeometry,
    plane: THREE.Plane,
    options: SliceOptions = {},
  ): SliceResult {
    const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    const nrmAttr = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
    const uvAttr = geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const colorAttr = geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    const indexAttr = geometry.getIndex();

    if (!posAttr) return { positive: null, negative: null };

    const vertexCount = posAttr.count;
    const triCount = Math.floor((indexAttr ? indexAttr.count : vertexCount) / 3);
    const vIndex = (t: number, k: number) => (indexAttr ? indexAttr.getX(t * 3 + k) : t * 3 + k);

    const distances = new Float64Array(vertexCount).fill(Number.NaN);
    const attrCache = new Map<number, AttrVertex>();
    const edgeCache = new Map<number, AttrVertex>();

    const normal = plane.normal.clone().normalize();
    const constant = plane.constant;

    const distOf = (i: number): number => {
      let d = distances[i];
      if (Number.isNaN(d)) {
        d = normal.x * posAttr.getX(i) + normal.y * posAttr.getY(i) + normal.z * posAttr.getZ(i) + constant;
        distances[i] = d;
      }
      return d;
    };

    const getAttr = (i: number): AttrVertex => {
      let v = attrCache.get(i);
      if (!v) {
        v = {
          pos: new THREE.Vector3(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)),
          nrm: nrmAttr
            ? new THREE.Vector3(nrmAttr.getX(i), nrmAttr.getY(i), nrmAttr.getZ(i)).normalize()
            : new THREE.Vector3(0, 1, 0),
          uv: uvAttr ? new THREE.Vector2(uvAttr.getX(i), uvAttr.getY(i)) : new THREE.Vector2(0, 0),
          color: colorAttr
            ? new THREE.Color(colorAttr.getX(i), colorAttr.getY(i), colorAttr.getZ(i))
            : null,
        };
        attrCache.set(i, v);
      }
      return v;
    };

    // Intersection points are cached per undirected edge so neighbouring
    // triangles produce identical floats, which makes loop welding exact.
    const edgePoint = (i: number, j: number, di: number, dj: number): AttrVertex => {
      const lo = Math.min(i, j);
      const hi = Math.max(i, j);
      const key = lo * vertexCount + hi;
      let v = edgeCache.get(key);
      if (!v) {
        const t = di / (di - dj);
        const a = getAttr(i);
        const b = getAttr(j);
        v = {
          pos: a.pos.clone().lerp(b.pos, t),
          nrm: a.nrm.clone().lerp(b.nrm, t).normalize(),
          uv: a.uv.clone().lerp(b.uv, t),
          color:
            a.color && b.color
              ? new THREE.Color(
                  a.color.r + (b.color.r - a.color.r) * t,
                  a.color.g + (b.color.g - a.color.g) * t,
                  a.color.b + (b.color.b - a.color.b) * t,
                )
              : a.color ?? b.color,
        };
        edgeCache.set(key, v);
      }
      return v;
    };

    const positive = new SideBuilder();
    const negative = new SideBuilder();

    for (let t = 0; t < triCount; t++) {
      const ids = [vIndex(t, 0), vIndex(t, 1), vIndex(t, 2)];
      const ds = [distOf(ids[0]), distOf(ids[1]), distOf(ids[2])];
      const verts = [getAttr(ids[0]), getAttr(ids[1]), getAttr(ids[2])];

      let above = 0;
      let below = 0;
      for (const d of ds) {
        if (d > PLANE_EPS) above++;
        else if (d < -PLANE_EPS) below++;
      }

      if (below === 0) {
        positive.pushSurfaceTri(verts[0], verts[1], verts[2]);
        continue;
      }
      if (above === 0) {
        negative.pushSurfaceTri(verts[0], verts[1], verts[2]);
        continue;
      }

      // Keep the positive half.
      const posPoly: AttrVertex[] = [];
      const posCut: boolean[] = [];
      for (let k = 0; k < 3; k++) {
        const k2 = (k + 1) % 3;
        if (ds[k] >= 0) {
          posPoly.push(verts[k]);
          posCut.push(false);
        }
        if (ds[k] >= 0 !== ds[k2] >= 0) {
          posPoly.push(edgePoint(ids[k], ids[k2], ds[k], ds[k2]));
          posCut.push(true);
        }
      }

      // Keep the negative half.
      const negPoly: AttrVertex[] = [];
      for (let k = 0; k < 3; k++) {
        const k2 = (k + 1) % 3;
        if (ds[k] <= 0) negPoly.push(verts[k]);
        if (ds[k] <= 0 !== ds[k2] <= 0) {
          negPoly.push(edgePoint(ids[k], ids[k2], ds[k], ds[k2]));
        }
      }

      if (posPoly.length >= 3) positive.pushPolygon(posPoly);
      if (negPoly.length >= 3) negative.pushPolygon(negPoly);

      let cutEdge: [AttrVertex, AttrVertex] | null = null;
      for (let k = 0; k < posPoly.length; k++) {
        const k2 = (k + 1) % posPoly.length;
        if (posCut[k] && posCut[k2]) {
          cutEdge = [posPoly[k], posPoly[k2]];
          break;
        }
      }
      if (cutEdge) {
        // `cutEdge` follows the positive polygon winding (P -> Q).
        // The positive cap needs the reversed orientation, the negative cap the
        // direct one, so both caps end up facing outwards.
        positive.cutEdges.push({ a: cutEdge[1].pos.clone(), b: cutEdge[0].pos.clone() });
        negative.cutEdges.push({ a: cutEdge[0].pos.clone(), b: cutEdge[1].pos.clone() });
      }
    }

    buildCaps(positive, normal.clone().negate(), options.capTint ?? null);
    buildCaps(negative, normal.clone(), options.capTint ?? null);

    const emitColors = !!options.capTint || !!colorAttr;
    return {
      positive: finalize(positive, emitColors),
      negative: finalize(negative, emitColors),
    };
  }
}

function buildCaps(side: SideBuilder, capNormal: THREE.Vector3, tint: CapTint | null) {
  side.capNormal = capNormal;
  if (side.cutEdges.length < 3) return;

  const loops = linkLoops(side.cutEdges);
  const helper =
    Math.abs(capNormal.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);

  const soil = tint ? new THREE.Color(tint.soilColor) : null;
  const grass = tint ? new THREE.Color(tint.grass) : null;
  // Thickness of the turf layer that runs along the exposed rim, in metres.
  const band = tint ? Math.max(tint.radii.x, tint.radii.y, tint.radii.z) * tint.skin : 0;

  const pushVertex = (p: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, color: THREE.Color | null) => {
    side.capPositions.push(p.x, p.y, p.z);
    side.capUvs.push(p.dot(u) * 0.5, p.dot(v) * 0.5);
    side.capColors.push(color ? color.r : 1, color ? color.g : 1, color ? color.b : 1);
  };

  for (const loop of loops) {
    if (loop.length < 3) continue;
    const u = new THREE.Vector3().crossVectors(capNormal, helper).normalize();
    if (u.lengthSq() < 0.5) u.set(0, 0, 1);
    const v = new THREE.Vector3().crossVectors(capNormal, u).normalize();

    const pts2d = loop.map((p) => ({ x: p.dot(u), y: p.dot(v) }));
    const tris = earClip(pts2d);
    if (tris.length === 0) continue;

    // The whole cut face is soil/stone.
    for (const index of tris) pushVertex(loop[index], u, v, soil);

    if (!tint || !grass || band <= 0) continue;
    emitTurfBand(loop, capNormal, band, u, v, grass, pushVertex);
  }
}

/**
 * Adds a narrow strip of grass just inside the cut outline so a severed hill
 * shows the same green skin over brown soil as the reference footage.
 */
function emitTurfBand(
  loop: THREE.Vector3[],
  capNormal: THREE.Vector3,
  band: number,
  u: THREE.Vector3,
  v: THREE.Vector3,
  grass: THREE.Color,
  pushVertex: (p: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, color: THREE.Color | null) => void,
) {
  const center = new THREE.Vector3();
  for (const p of loop) center.add(p);
  center.divideScalar(loop.length);

  // Lift the strip a hair above the cap so the two coplanar layers never z-fight.
  const lift = capNormal.clone().multiplyScalar(0.004);
  const inset: THREE.Vector3[] = [];
  for (const p of loop) {
    const dir = center.clone().sub(p);
    dir.addScaledVector(capNormal, -dir.dot(capNormal));
    if (dir.lengthSq() < 1e-8) dir.set(0, 0, 0);
    else dir.normalize().multiplyScalar(band);
    inset.push(p.clone().add(dir).add(lift));
  }

  for (let i = 0; i < loop.length; i++) {
    const j = (i + 1) % loop.length;
    const a = loop[i];
    const b = loop[j];
    const c = inset[j];
    const d = inset[i];
    pushVertex(a, u, v, grass);
    pushVertex(b, u, v, grass);
    pushVertex(c, u, v, grass);
    pushVertex(a, u, v, grass);
    pushVertex(c, u, v, grass);
    pushVertex(d, u, v, grass);
  }
}

/** Links directed cut edges into closed loops. */
export function linkLoops(edges: CutEdge[]): THREE.Vector3[][] {
  const n = edges.length;
  const used = new Uint8Array(n);
  const keyOf = (p: THREE.Vector3) => `${p.x.toFixed(5)}|${p.y.toFixed(5)}|${p.z.toFixed(5)}`;
  const startMap = new Map<string, number[]>();
  edges.forEach((e, i) => {
    const k = keyOf(e.a);
    let arr = startMap.get(k);
    if (!arr) {
      arr = [];
      startMap.set(k, arr);
    }
    arr.push(i);
  });

  const findNext = (cur: THREE.Vector3): number => {
    const arr = startMap.get(keyOf(cur));
    if (arr) {
      for (const c of arr) if (!used[c]) return c;
    }
    // Weld tolerance fallback for slightly mismatched float positions.
    let best = -1;
    let bestDist = 1e-6;
    for (let c = 0; c < n; c++) {
      if (used[c]) continue;
      const d = edges[c].a.distanceToSquared(cur);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  };

  const loops: THREE.Vector3[][] = [];
  for (let i = 0; i < n; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const loop: THREE.Vector3[] = [edges[i].a.clone()];
    let cur = edges[i].b;
    let guard = 0;
    while (guard++ < n + 4) {
      if (cur.distanceToSquared(loop[0]) < WELD_EPS_SQ) break;
      loop.push(cur.clone());
      const next = findNext(cur);
      if (next === -1) break;
      used[next] = 1;
      cur = edges[next].b;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/** Ear clipping triangulation; the winding order of `pts` is preserved. */
export function earClip(pts: { x: number; y: number }[]): number[] {
  const n = pts.length;
  if (n < 3) return [];
  const indices = Array.from({ length: n }, (_, i) => i);

  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  const ccw = area > 0;

  const cross = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  const pointInTri = (
    p: { x: number; y: number },
    a: { x: number; y: number },
    b: { x: number; y: number },
    c: { x: number; y: number },
  ) => {
    const d1 = cross(a, b, p);
    const d2 = cross(b, c, p);
    const d3 = cross(c, a, p);
    const hasNeg = d1 < -1e-12 || d2 < -1e-12 || d3 < -1e-12;
    const hasPos = d1 > 1e-12 || d2 > 1e-12 || d3 > 1e-12;
    return !(hasNeg && hasPos);
  };

  const out: number[] = [];
  let guard = 0;
  while (indices.length > 3 && guard++ < n * n + 16) {
    let clipped = false;
    for (let i = 0; i < indices.length; i++) {
      const iPrev = indices[(i - 1 + indices.length) % indices.length];
      const iCur = indices[i];
      const iNext = indices[(i + 1) % indices.length];
      const a = pts[iPrev];
      const b = pts[iCur];
      const c = pts[iNext];
      const cr = cross(a, b, c);
      const convex = ccw ? cr > 1e-12 : cr < -1e-12;
      if (!convex) continue;

      let contains = false;
      for (const j of indices) {
        if (j === iPrev || j === iCur || j === iNext) continue;
        if (pointInTri(pts[j], a, b, c)) {
          contains = true;
          break;
        }
      }
      if (contains) continue;

      out.push(iPrev, iCur, iNext);
      indices.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break;
  }
  if (indices.length === 3) out.push(indices[0], indices[1], indices[2]);
  else if (indices.length > 3) {
    for (let i = 1; i < indices.length - 1; i++) out.push(indices[0], indices[i], indices[i + 1]);
  }
  return out;
}

function finalize(side: SideBuilder, emitColors: boolean): SlicePieceData | null {
  const surfaceVertCount = side.positions.length / 3;
  if (surfaceVertCount < 3) return null;

  const { volume, centroid } = computeVolumeAndCentroid(side.positions);
  if (Math.abs(volume) < MIN_VOLUME) return null;

  const capNormal = side.capNormal ?? new THREE.Vector3(0, 1, 0);
  const capVertCount = side.capPositions.length / 3;

  const positions = new Float32Array(surfaceVertCount * 3 + capVertCount * 3);
  positions.set(side.positions, 0);
  positions.set(side.capPositions, surfaceVertCount * 3);

  const normals = new Float32Array(positions.length);
  normals.set(side.normals, 0);
  for (let i = 0; i < capVertCount; i++) {
    const o = surfaceVertCount * 3 + i * 3;
    normals[o] = capNormal.x;
    normals[o + 1] = capNormal.y;
    normals[o + 2] = capNormal.z;
  }

  const uvs = new Float32Array(surfaceVertCount * 2 + capVertCount * 2);
  uvs.set(side.uvs, 0);
  uvs.set(side.capUvs, surfaceVertCount * 2);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (emitColors) {
    const colors = new Float32Array(positions.length).fill(1);
    colors.set(side.colors.slice(0, surfaceVertCount * 3), 0);
    colors.set(side.capColors.slice(0, capVertCount * 3), surfaceVertCount * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geometry.addGroup(0, surfaceVertCount, 0);
  if (capVertCount > 0) geometry.addGroup(surfaceVertCount, capVertCount, 1);

  // Recenter on the centroid so the rigid body origin matches the piece.
  geometry.translate(-centroid.x, -centroid.y, -centroid.z);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return {
    geometry,
    volume: Math.abs(volume),
    centroid,
    triangles: surfaceVertCount / 3,
  };
}

/** Signed tetrahedron decomposition about the origin. */
export function computeVolumeAndCentroid(positions: number[]): {
  volume: number;
  centroid: THREE.Vector3;
} {
  let volume = 0;
  const centroid = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const sum = new THREE.Vector3();
  for (let i = 0; i < positions.length; i += 9) {
    a.set(positions[i], positions[i + 1], positions[i + 2]);
    b.set(positions[i + 3], positions[i + 4], positions[i + 5]);
    c.set(positions[i + 6], positions[i + 7], positions[i + 8]);
    const vol = a.dot(cross.crossVectors(b, c)) / 6;
    volume += vol;
    sum.copy(a).add(b).add(c);
    centroid.addScaledVector(sum, vol / 4);
  }
  if (Math.abs(volume) > 1e-9) centroid.divideScalar(volume);
  else centroid.set(0, 0, 0);
  return { volume, centroid };
}

/** Convenience wrapper that works on indexed or non-indexed geometry. */
export function computeGeometryVolume(geometry: THREE.BufferGeometry): {
  volume: number;
  centroid: THREE.Vector3;
} {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const positions: number[] = [];
  for (let i = 0; i < count; i++) {
    const v = index ? index.getX(i) : i;
    positions.push(position.getX(v), position.getY(v), position.getZ(v));
  }
  return computeVolumeAndCentroid(positions);
}
``````

---

// ===== FILE: src/spell/CleaveSpell.ts =====

``````ts
import * as THREE from 'three';
import type { PlayerController } from '../player/PlayerController';
import type { DestructionSystem } from '../destruction/DestructionSystem';
import type { SpellEffectManager } from '../effects/SpellEffectManager';
import { CutPlaneSolver, type CutPlaneSolution, type ScreenPoint } from '../slicing/CutPlaneSolver';
import type { PhysicsWorld } from '../core/PhysicsWorld';
import type { AudioManager } from '../audio/AudioManager';

export interface CleaveConfig {
  /** Maximum cast range in metres. */
  castDistance: number;
  /** Impulse speed applied to freshly cut pieces. */
  impactSpeed: number;
  /** Minimum stroke length in pixels for a valid slash. */
  minStrokeLength: number;
}

export interface CastResult {
  cuts: number;
  solution: CutPlaneSolution | null;
  reason: 'ok' | 'too-short' | 'flat-plane';
}

export interface CleaveDeps {
  camera: THREE.PerspectiveCamera;
  physics: PhysicsWorld;
  destruction: DestructionSystem;
  effects: SpellEffectManager;
  player: PlayerController;
  audio?: AudioManager;
  onCastStateChange?: (casting: boolean) => void;
  onCastResolved?: (result: CastResult) => void;
}

/**
 * The cleave spell lifecycle: charge -> draw -> release.
 *
 * The stroke is recorded in screen space, then converted into a stable 3D plane
 * on release. Because the camera pose is frozen while casting, the plane matches
 * exactly what the player drew.
 */
export class CleaveSpell {
  state: 'idle' | 'charging' = 'idle';
  lastSolution: CutPlaneSolution | null = null;
  config: CleaveConfig = {
    castDistance: 26,
    impactSpeed: 4.2,
    minStrokeLength: 55,
  };

  private stroke: ScreenPoint[] = [];
  private solver = new CutPlaneSolver();
  private deps: CleaveDeps;
  private lastPointer: ScreenPoint | null = null;

  constructor(deps: CleaveDeps) {
    this.deps = deps;
  }

  get isCasting() {
    return this.state === 'charging';
  }

  get strokePoints(): ReadonlyArray<ScreenPoint> {
    return this.stroke;
  }

  /** Per-frame pulse for the charge orb. */
  update(dt: number) {
    if (this.state === 'charging' && this.lastPointer) {
      this.deps.effects.updateCharge(
        this.lastPointer.x,
        this.lastPointer.y,
        this.deps.camera,
        dt,
      );
    }
  }

  startCast(sample: ScreenPoint) {
    this.state = 'charging';
    this.stroke = [sample];
    this.lastPointer = sample;
    this.deps.effects.showCharge();
    this.deps.effects.updateCharge(sample.x, sample.y, this.deps.camera, 0.016);
    this.deps.audio?.startCharge();
    this.deps.onCastStateChange?.(true);
  }

  updateCast(sample: ScreenPoint) {
    if (this.state !== 'charging') return;
    const last = this.stroke[this.stroke.length - 1];
    // Skip samples that are too close to matter, but always keep the newest.
    if (Math.hypot(sample.x - last.x, sample.y - last.y) < 2.5) return;
    this.stroke.push(sample);
    this.lastPointer = sample;

    const dt = Math.max(1, sample.t - last.t);
    const pxPerSecond = (Math.hypot(sample.x - last.x, sample.y - last.y) / dt) * 1000;
    const speedNorm = THREE.MathUtils.clamp(pxPerSecond / 2200, 0, 1);

    this.deps.effects.updateTrail(this.stroke, this.deps.camera, speedNorm);
  }

  cancel() {
    this.state = 'idle';
    this.stroke = [];
    this.lastPointer = null;
    this.deps.effects.hideCharge();
    this.deps.effects.clearTrail();
    this.deps.audio?.stopCharge();
    this.deps.onCastStateChange?.(false);
  }

  releaseCast(sample: ScreenPoint): CastResult {
    if (this.state !== 'charging') {
      return { cuts: 0, solution: null, reason: 'too-short' };
    }
    this.stroke.push(sample);
    this.lastPointer = null;
    this.state = 'idle';
    this.deps.effects.hideCharge();
    this.deps.effects.clearTrail();
    this.deps.audio?.stopCharge();
    this.deps.audio?.release(1);

    const camera = this.deps.camera;
    const aimDistance = this.resolveAimDistance(this.stroke, camera);
    this.solver.minStrokeLength = this.config.minStrokeLength;
    const solution = this.solver.solve(camera, this.stroke, aimDistance);

    if (!solution) {
      this.deps.onCastStateChange?.(false);
      const result: CastResult = { cuts: 0, solution: null, reason: 'too-short' };
      this.deps.onCastResolved?.(result);
      return result;
    }

    this.lastSolution = solution;

    const slashLength = solution.worldStart.distanceTo(solution.worldEnd);
    this.deps.effects.castRelease(
      solution.worldCenter,
      solution.plane.normal,
      solution.direction,
      slashLength,
      camera,
    );

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Screen position of the stroke, used to decide which objects the blade
    // actually swept over. A cut plane is infinite, so without this test a
    // single short stroke would saw through the whole scenery.
    const strokeScreen = this.stroke.map((point) => ({ x: point.x, y: point.y }));

    const corner = new THREE.Vector3();
    const projectRect = (entity: { mesh: THREE.Mesh }) => {
      entity.mesh.updateMatrixWorld();
      if (!entity.mesh.geometry.boundingBox) entity.mesh.geometry.computeBoundingBox();
      const box = entity.mesh.geometry.boundingBox!;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < 8; i++) {
        corner.set(
          i & 1 ? box.max.x : box.min.x,
          i & 2 ? box.max.y : box.min.y,
          i & 4 ? box.max.z : box.min.z,
        );
        corner.applyMatrix4(entity.mesh.matrixWorld).project(camera);
        const sx = ((corner.x + 1) / 2) * viewportWidth;
        const sy = ((1 - corner.y) / 2) * viewportHeight;
        minX = Math.min(minX, sx);
        maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy);
        maxY = Math.max(maxY, sy);
      }
      return { minX, minY, maxX, maxY };
    };

    const distanceToRect = (x: number, y: number, rect: { minX: number; minY: number; maxX: number; maxY: number }) => {
      const dx = Math.max(rect.minX - x, 0, x - rect.maxX);
      const dy = Math.max(rect.minY - y, 0, y - rect.maxY);
      return Math.hypot(dx, dy);
    };

    const screenFilter = (entity: { mesh: THREE.Mesh; radius: number }) => {
      const rect = projectRect(entity);
      for (const point of strokeScreen) {
        if (distanceToRect(point.x, point.y, rect) <= 16) return true;
      }
      return false;
    };

    // Only reach as far as the first thing the crosshair sees (plus a margin),
    // so slashing a nearby object cannot silently shred the background.
    const reach = Math.min(this.config.castDistance, aimDistance + 2.5);

    const cuts = this.deps.destruction.sliceWithPlane(
      solution.plane,
      { direction: solution.direction, speed: this.config.impactSpeed },
      { origin: camera.position, maxDistance: reach },
      screenFilter,
    );

    // Sparks, dust and debris exactly where the plane bit into geometry.
    const cutPoints = this.deps.destruction.recentCuts;
    if (cutPoints.length > 0) {
      for (const cut of cutPoints.slice(0, 8)) {
        const dust =
          cut.tag === 'terrain' ? 0x8a6236 : cut.tag === 'building' ? 0xc9b89e : 0xd9c9a8;
        this.deps.effects.impactBurst(
          cut.position,
          solution.plane.normal,
          cut.tag === 'terrain' ? 24 : 14,
          dust,
        );
      }
      this.deps.audio?.cut(cuts);
    } else {
      // Missed slash: the blade still throws a few sparks off the air itself.
      for (let i = 0; i < 4; i++) {
        const t = (i + 1) / 5;
        const point = solution.worldStart.clone().lerp(solution.worldEnd, t);
        this.deps.effects.impactBurst(point, solution.plane.normal, 4);
      }
    }

    this.deps.player.addShake(0.035 + 0.05 * Math.min(cuts, 3), 0.3 + 0.03 * cuts);

    const result: CastResult = { cuts, solution, reason: cuts > 0 ? 'ok' : 'ok' };
    this.deps.onCastResolved?.(result);
    this.deps.onCastStateChange?.(false);
    return result;
  }

  /** Uses the first physics hit under the stroke to place the plane sensibly. */
  private resolveAimDistance(points: ScreenPoint[], camera: THREE.PerspectiveCamera) {
    if (points.length === 0) return this.config.castDistance;
    let cx = 0;
    let cy = 0;
    for (const p of points) {
      cx += p.x;
      cy += p.y;
    }
    cx /= points.length;
    cy /= points.length;

    const ndc = new THREE.Vector2(
      (cx / window.innerWidth) * 2 - 1,
      -(cy / window.innerHeight) * 2 + 1,
    );
    const dir = new THREE.Vector3(ndc.x, ndc.y, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();

    const hit = this.deps.physics.raycast(camera.position, dir, this.config.castDistance);
    return hit ? THREE.MathUtils.clamp(hit, 2, this.config.castDistance) : this.config.castDistance * 0.6;
  }
}
``````

---

// ===== FILE: src/spell/SpellManager.ts =====

``````ts
import type { CastInputProvider, PointerSample } from '../input/InputTypes';
import type { CleaveSpell } from './CleaveSpell';

/**
 * Binds a cast input provider to the active spell. Swapping the mouse provider
 * for a MediaPipe hand provider later only requires a new provider instance.
 */
export class SpellManager {
  constructor(
    private spell: CleaveSpell,
    private provider: CastInputProvider,
  ) {
    this.provider.onCastStart = (sample: PointerSample) => this.spell.startCast(sample);
    this.provider.onCastMove = (sample: PointerSample) => this.spell.updateCast(sample);
    this.provider.onCastEnd = (sample: PointerSample) => {
      this.spell.releaseCast(sample);
    };
    this.provider.onCastCancel = () => this.spell.cancel();
  }

  setEnabled(enabled: boolean) {
    this.provider.setEnabled(enabled);
    if (!enabled) this.spell.cancel();
  }

  get isCasting() {
    return this.spell.isCasting;
  }
}
``````

---

// ===== FILE: src/ui/DebugPanel.ts =====

``````ts
import GUI, { type Controller } from 'lil-gui';
import type { DebugVisuals } from '../debug/DebugVisuals';
import type { CleaveSpell } from '../spell/CleaveSpell';
import type { SpellEffectManager } from '../effects/SpellEffectManager';
import type { PostProcessing } from '../core/PostProcessing';
import type { AudioManager } from '../audio/AudioManager';

export interface DebugStats {
  fps: number;
  pieces: number;
  bodies: number;
  triangles: number;
  cuts: number;
  drawCalls: number;
  geometries: number;
  materials: number;
}

export interface DebugPanelDeps {
  visuals: DebugVisuals;
  spell: CleaveSpell;
  effects: SpellEffectManager;
  post: PostProcessing;
  audio: AudioManager;
  onReset: () => void;
  onTimeScale: (scale: number) => void;
  onParticleScale: (scale: number) => void;
  onPostFx: (enabled: boolean) => void;
  onAutoQuality: (enabled: boolean) => void;
}

/**
 * lil-gui panel. Everything here is diagnostic: overlays, spell tuning, particle
 * budget, post-processing, audio, time scale and live counters.
 */
export class DebugPanel {
  readonly stats: DebugStats = {
    fps: 0,
    pieces: 0,
    bodies: 0,
    triangles: 0,
    cuts: 0,
    drawCalls: 0,
    geometries: 0,
    materials: 0,
  };
  readonly options = {
    showCutPlane: false,
    showTrail: true,
    showRays: false,
    showColliders: false,
    effectsEnabled: true,
    castDistance: 26,
    impactSpeed: 4.2,
    particleScale: 1,
    timeScale: 1,
    postFx: true,
    bloom: 0.12,
    aberration: 0.0011,
    warp: 0.14,
    vignette: 0.28,
    distortion: 1,
    audioEnabled: true,
    volume: 0.6,
    autoQuality: true,
  };

  private gui: GUI;
  private effectsController?: Controller;
  private postFxController?: Controller;
  private audioController?: Controller;

  constructor(deps: DebugPanelDeps) {
    this.options.castDistance = deps.spell.config.castDistance;
    this.options.impactSpeed = deps.spell.config.impactSpeed;
    this.options.bloom = deps.post.settings.bloom;
    this.options.aberration = deps.post.settings.aberration;
    this.options.warp = deps.post.settings.warp;
    this.options.vignette = deps.post.settings.vignette;
    this.options.distortion = deps.post.settings.distortion;
    this.options.audioEnabled = deps.audio.enabled;
    this.options.volume = deps.audio.volume;

    this.gui = new GUI({ title: '调试 · Debug' });
    this.gui.hide();

    const overlays = this.gui.addFolder('可视化 Overlays');
    overlays
      .add(this.options, 'showCutPlane')
      .name('显示切割平面')
      .onChange((v: boolean) => {
        deps.visuals.showCutPlane = v;
        deps.visuals.refreshVisibility();
      });
    overlays
      .add(this.options, 'showTrail')
      .name('显示鼠标轨迹')
      .onChange((v: boolean) => deps.effects.trail.setVisible(v));
    overlays
      .add(this.options, 'showRays')
      .name('显示射线')
      .onChange((v: boolean) => {
        deps.visuals.showRays = v;
        deps.visuals.refreshVisibility();
      });
    overlays
      .add(this.options, 'showColliders')
      .name('显示碰撞体')
      .onChange((v: boolean) => {
        deps.visuals.showColliders = v;
        deps.visuals.refreshVisibility();
      });

    const spell = this.gui.addFolder('斩击 Cleave');
    spell
      .add(this.options, 'castDistance', 3, 80, 1)
      .name('施法距离')
      .onChange((v: number) => (deps.spell.config.castDistance = v));
    spell
      .add(this.options, 'impactSpeed', 0, 16, 0.1)
      .name('斩击冲击力')
      .onChange((v: number) => (deps.spell.config.impactSpeed = v));
    spell
      .add(this.options, 'particleScale', 0, 3, 0.1)
      .name('粒子倍率')
      .onChange((v: number) => deps.onParticleScale(v));

    const fx = this.gui.addFolder('后处理 Post FX');
    this.postFxController = fx
      .add(this.options, 'postFx')
      .name('后处理')
      .onChange((v: boolean) => deps.onPostFx(v));
    fx.add(this.options, 'bloom', 0, 1, 0.01)
      .name('泛光强度')
      .onChange((v: number) => {
        deps.post.settings.bloom = v;
        deps.post.applySettings();
      });
    fx.add(this.options, 'aberration', 0, 0.006, 0.0002)
      .name('色差')
      .onChange((v: number) => {
        deps.post.settings.aberration = v;
        deps.post.applySettings();
      });
    fx.add(this.options, 'warp', 0, 0.5, 0.01)
      .name('空间扭曲')
      .onChange((v: number) => {
        deps.post.settings.warp = v;
        deps.post.applySettings();
      });
    fx.add(this.options, 'vignette', 0, 0.8, 0.01)
      .name('暗角')
      .onChange((v: number) => {
        deps.post.settings.vignette = v;
        deps.post.applySettings();
      });
    fx.add(this.options, 'distortion', 0, 2.5, 0.05)
      .name('斩击折射')
      .onChange((v: number) => {
        deps.post.settings.distortion = v;
        deps.post.applySettings();
      });

    const audio = this.gui.addFolder('音效 Audio');
    this.audioController = audio
      .add(this.options, 'audioEnabled')
      .name('音效开关')
      .onChange((v: boolean) => deps.audio.setEnabled(v));
    audio
      .add(this.options, 'volume', 0, 1, 0.05)
      .name('音量')
      .onChange((v: number) => deps.audio.setVolume(v));

    const world = this.gui.addFolder('世界 World');
    world
      .add(this.options, 'timeScale', 0.05, 1.5, 0.05)
      .name('时间流速')
      .onChange((v: number) => deps.onTimeScale(v));
    this.effectsController = world
      .add(this.options, 'effectsEnabled')
      .name('视觉特效')
      .onChange((v: boolean) => deps.effects.setEnabled(v));
    world
      .add(this.options, 'autoQuality')
      .name('自动画质')
      .onChange((v: boolean) => deps.onAutoQuality(v));
    world.add({ reset: () => deps.onReset() }, 'reset').name('重置场景 (R)');

    const stats = this.gui.addFolder('性能 Stats');
    stats.add(this.stats, 'fps').name('FPS').listen().disable();
    stats.add(this.stats, 'pieces').name('Mesh 数量').listen().disable();
    stats.add(this.stats, 'bodies').name('刚体数量').listen().disable();
    stats.add(this.stats, 'triangles').name('三角形').listen().disable();
    stats.add(this.stats, 'drawCalls').name('绘制调用').listen().disable();
    stats.add(this.stats, 'geometries').name('几何体').listen().disable();
    stats.add(this.stats, 'materials').name('材质').listen().disable();
    stats.add(this.stats, 'cuts').name('累计切割').listen().disable();
  }

  /** Keeps the panel in sync when the hotkeys are used. */
  setEffectsEnabled(enabled: boolean) {
    this.options.effectsEnabled = enabled;
    this.effectsController?.updateDisplay();
  }

  setPostFxEnabled(enabled: boolean) {
    this.options.postFx = enabled;
    this.postFxController?.updateDisplay();
  }

  setAudioEnabled(enabled: boolean) {
    this.options.audioEnabled = enabled;
    this.audioController?.updateDisplay();
  }

  setVisible(visible: boolean) {
    if (visible) this.gui.show();
    else this.gui.hide();
  }

  isVisible() {
    return !this.gui._hidden;
  }

  toggle() {
    this.setVisible(this.gui._hidden);
  }

  update(measured: DebugStats) {
    Object.assign(this.stats, measured);
  }

  dispose() {
    this.gui.destroy();
  }
}
``````

---

// ===== FILE: src/ui/HUD.ts =====

``````ts
import type { InputMode } from '../input/InputManager';

export interface HudStats {
  fps: number;
  pieces: number;
  bodies: number;
  cuts: number;
}

/** Minimal first-person HUD; the 3D view keeps the screen. */
export class HUD {
  private modeChip = document.getElementById('mode-chip') as HTMLElement;
  private toastEl = document.getElementById('toast') as HTMLElement;
  private statFps = document.getElementById('stat-fps') as HTMLElement;
  private statPieces = document.getElementById('stat-pieces') as HTMLElement;
  private statBodies = document.getElementById('stat-bodies') as HTMLElement;
  private statCuts = document.getElementById('stat-cuts') as HTMLElement;
  private loadingEl = document.getElementById('loading') as HTMLElement;
  private toastTimer = 0;

  setMode(mode: InputMode) {
    this.modeChip.textContent = mode === 'cut' ? '切割模式 · 左键拖拽斩击' : '观察模式 · 点击锁定视角';
  }

  setStats(stats: HudStats) {
    this.statFps.textContent = `${Math.round(stats.fps)} FPS`;
    this.statPieces.textContent = `${stats.pieces} MESH`;
    this.statBodies.textContent = `${stats.bodies} BODY`;
    this.statCuts.textContent = `${stats.cuts} CUTS`;
  }

  toast(message: string, duration = 1200) {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, duration);
  }

  hideLoading() {
    this.loadingEl.classList.add('hidden');
  }

  showError(message: string) {
    this.loadingEl.classList.remove('hidden');
    this.loadingEl.innerHTML = `<div class="loading-card">
      <div class="loading-title" style="font-size:20px;letter-spacing:0.1em">启动失败</div>
      <div class="loading-sub" style="max-width:520px;line-height:1.7;letter-spacing:0">${message}</div>
    </div>`;
  }
}
``````

---

