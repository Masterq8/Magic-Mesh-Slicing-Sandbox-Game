# AGENTS.md

第一人称魔法切割 / 实时场景破坏沙盒。用鼠标（后续替换为摄像头手势）绘制轨迹，生成三维切割平面，对真实网格做几何切割并生成独立刚体。

**参考视频**：`demo.mp4`（明亮卡通奇幻山谷 + 金白色斩击 + 山丘横切露出土壤截面）。

## 当前范围

已实现 **Phase 0（工程初始化）**、**Phase 1（最小可运行切割实验）**、**Phase 2（模块化建筑破坏）**、
**Phase 3（封闭山丘与地形切割）**、**Phase 4（场景美术 + 魔法视觉特效 + 音效）**、
**Phase 5（程序化材质 + 性能优化 + 重置内存回归 + 自动画质）**、
**Phase 6（魔法轨迹与空间扭曲特效）**、**Phase 7（MediaPipe 体感手势 + 虚拟手部）**、
**Phase 8（斩击顿帧 + 建筑粘接图 + 精准命中 + 材质音效 + 地质剖面）**、
**Phase 9（BatchedMesh 合批 + Worker 切割队列 + 分级回收 + 首屏瘦身 + Playwright 回归）**。
手势输入已完成：仅在用户开启摄像头时按需 `import('@mediapipe/tasks-vision')`，
模型与 wasm 放在 `public/`，首屏包体不受影响。

## 常用命令

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # tsc --noEmit && vite build
npm run typecheck
npm run test:e2e   # Playwright 5 条用例（使用本机 Chrome，无需下载浏览器）
node tools/capture-server.mjs   # 测试用：把画布截图写入 tests/evidence/
```

## 技术栈

- Vite 6 + TypeScript（strict）
- Three.js r170（渲染 / 几何 / Shader / BatchedMesh）
- @dimforge/rapier3d 0.14（wasm 作为独立资源加载，不再 base64 内联）
- lil-gui（调试面板，首次按 F 时动态 `import()`）
- @playwright/test（E2E 回归，`channel: 'chrome'` 复用本机浏览器）

后处理：`EffectComposer` + `RenderPass` + `UnrealBloomPass` + 自定义魔纹扭曲 ShaderPass + `OutputPass` + FXAA。

## 目录约定

```
src/
  core/         SceneManager / PhysicsWorld(含碰撞事件) / ResourceManager / PostProcessing(后处理管线) / QualityGovernor(自动画质)
  materials/    ProceduralTextures(Canvas 分形噪声贴图) / UvUtils(按尺寸烘焙平铺 UV) / MaterialLibrary(共享材质 + 实例色)
  input/        InputTypes(统一接口) / InputManager(键鼠+模式) / MouseInputProvider / OneEuroFilter / GestureStateMachine / HandGestureInputProvider
  player/       PlayerController(第一人称角色控制器)
  environment/  EnvironmentManager(天空/光照/地面) / GrassField(实例化草海+野花) / TreeField(低模树石 BatchedMesh) / SkyDecor(云/远山/太阳)
  factories/    PropFactory(测试刚体) / BuildingFactory(模块化建筑) / TerrainFactory(可切山丘) / HillDecorator(草花实例池)
  slicing/      MeshSlicer(网格切割+分层封盖) / CutPlaneSolver(屏幕轨迹→切割平面) / SliceWorker(Worker 内切割)
  destruction/  DestructionSystem(实体注册、切割替换、唤醒邻居、冲击响应、分级回收) / SupportGraph(建筑接触图)
                / BatchRenderer(按材质 BatchedMesh 合批) / SliceQueue(异步切割队列)
  spell/        CleaveSpell(斩击生命周期) / SpellManager(输入→法术绑定)
  effects/      SpellTrail(速度驱动刀痕+能量流+月牙光刃) / ParticleSystem / SpellEffectManager / MagicCircle(多层符文阵) / Shockwave / SpatialCracks / VirtualHandVisual / CutPreviewLine
  audio/        AudioManager(WebAudio 程序化蓄力/释放/切割/碰撞音)
  debug/        DebugVisuals(切割平面/射线/碰撞体)
  ui/           HUD / DebugPanel(懒加载 lil-gui) / CameraConsentModal(摄像头授权与采集状态)
tests/e2e/       Playwright 回归用例（sandbox.spec.ts 5 条）
tests/evidence/  验收截图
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
- 刀痕：`src/effects/SpellTrail.ts`（Catmull-Rom 重采样 → 投影到相机前 `clamp(aimDistance*0.85, 0.9, 14)` 的带状网格；
  逐顶点 `aSpeed` 控制宽度与热度，`uTime` 驱动能量脊线，笔尖是旋转对齐切线的月牙 Sprite）
- 沿轨迹局部折射：`PostProcessing.setSlash()`（屏幕折线 → `uSlashPts[20]`，逐像素到折线最短距离
  → 沿径向推挤采样 UV + 通道错位；只是后处理采样，不参与切割、不写入深度）
- 魔法阵：`src/effects/MagicCircle.ts`（Canvas 生成三层符文贴图 + 反向旋转 + 展开消散）
- 冲击波与空间裂纹：`src/effects/Shockwave.ts` / `src/effects/SpatialCracks.ts`（面向相机的公告板）
- 草海与树石：`src/environment/GrassField.ts` / `src/environment/TreeField.ts`（InstancedMesh + 顶点着色器风摆）
- 云 / 远山 / 太阳：`src/environment/SkyDecor.ts`
- 音效：`src/audio/AudioManager.ts`；碰撞事件在 `src/core/PhysicsWorld.ts` 的 `collectCollisions`
  （碰撞带 `material: 'stone' | 'wood' | 'soil'`，按材质换滤波与音色；单帧高能碰撞 ≥5 合并成低频隆隆声床）
- 手势输入：`src/input/HandGestureInputProvider.ts`（摄像头 + 30Hz 推理 + 中心 65% 镜像映射 + 24px 前瞻）
  + `GestureStateMachine.ts`（捏合比 r = |#4-#8| / |#5-#17|，0.34 进 / 0.48 出 / 2 帧确认）
  + `OneEuroFilter.ts`（minCutoff 1.2 / beta 0.015）；摄像头授权与切后台释放见 `src/ui/CameraConsentModal.ts`
- 建筑粘接：`src/destruction/SupportGraph.ts`（AABB 接触图 + 接地 BFS；已断开的块标记 severed 后不再传导支撑，
  失去接地路径的连通分量才转 `Dynamic`；`setSupportGraphEnabled(false)` 回退全动态）
- 顿帧：`src/main.ts` 的 `triggerHitStop()`（命中 ≥3 或命中 terrain → 55ms、timeScale 0.08 → 120ms 回 1.0，
  只缩放物理与特效时间步，渲染与输入不受影响）
- 命中筛选：`src/spell/CleaveSpell.ts` 的 `screenFilter`（8 角投影 → 2D 凸包，轨迹折线到凸包距离 ≤ 8px 才算命中）
  + `sampleAimSpan()`（沿轨迹 5 条射线定 [minD, maxD] 深度区间）
- 地质剖面：`MeshSlicer` 的 `CapTint.rockColor` + `emitRockCore`（草皮镶边 → 棕色表土 → 浅灰岩芯，纯顶点色）
- 切割预告线：`src/effects/CutPreviewLine.ts`（轨迹投射到真实表面，纯提示，不参与判定）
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
__MAGIC__.input()                 // { active: 'mouse' | 'hand', cameraReady } 当前输入源
__MAGIC__.injectHandFrame(landmarks21, timestamp)  // 无摄像头注入手部帧，走同一条滤波/状态机/映射链路
__MAGIC__.timeScale()             // { timeScale, hitStop } 顿帧状态
__MAGIC__.setSupportGraph(true|false) // 建筑粘接图开关（false = 旧的全动态行为）
__MAGIC__.support()               // { enabled, nodes } 粘接图节点数
__MAGIC__.batching()              // Phase 9: { enabled, batches, instances, compactions }
__MAGIC__.setBatching(true|false) // Phase 9: 合批 A/B 开关（false = 每个碎块一个 Mesh）
```

`stats()` 在 Phase 9 增加了帧时字段：`frameMs`（本帧应用侧耗时）、`frameP99`（最近 240 帧的 p99）、
`physicsMs`（物理步耗时）。这三个值不含 vsync 等待，比 rAF delta 更能反映真实开销。

> 帧率测量：Chrome 窗口被遮挡时 rAF 会被节流到 ~1 Hz，读数会失真；测性能前必须把浏览器窗口置于前台。
> 窗口不在前台时 rAF delta 会被合成器量化（常见 16.7 / 12.5 ms 台阶），此时看 `frameP99` 更准。

## 已知限制

- 只保证**封闭凸网格**切割正确；凹网格依赖边界环路焊接，尚未针对非流形网格验证。
- 碎块上限 `maxPieces = 420`；超出后按 `volume × 新鲜度 × 休眠 × 1/(dist+2)` 打分淘汰最低分，
  眼前新砍出的碎块不会立刻被回收（休眠碎块权重 0.3，4 秒内权重 10）。
- 建筑模块默认 `Fixed`（Phase 8 起由 `SupportGraph` 判定），只有失去接地路径的连通分量才转 `Dynamic`；
  整环切穿时上层是"落到下层碎块上"而不是垮塌几米，位移量取决于被切层的厚度。
- 山丘截面是草皮镶边 + 棕色表土 + 浅灰岩芯的三层顶点色，不是真实层理。
- 草海与树石是纯装饰：无碰撞体、不参与切割；山丘草花改为共享 `InstancedMesh` 实例池，
  每帧按碎块世界矩阵更新（休眠碎块跳过）。
- 空间裂纹与魔法阵是**面向相机的公告板**：切割平面包含视点，画在平面内会被看成一条线。
- 音效需要用户手势解锁；自动化测试只能验证不报错与开关状态，无法验证实际听感。
- 体积 < 0.04 的碎屑用盒状碰撞体，极薄尖锐碎片的落地姿态可能有轻微偏差；
  大碎块凸包按 2~3 倍降采样，极薄切口处可能有毫米级穿插。
- 合批后每个材质一个 draw call：材质数决定 draw call 数，而不是碎块数；
  代价是 `castShadow` 只能按批次统一（碎屑与建筑同批时同样投影），也无法逐实例关闭阴影。
- `BatchedMesh` 需要批次内几何属性完全一致；跨材质（例如草地表面带顶点色、砖墙不带）必须分成不同批次。
- 300+ 碎块实测 draw calls 约 43（合批关闭时同场景 320+）；`frameP99` 约 5 ms，物理约 1.7~2.1 ms/帧。
- Worker 切割只对**单刀命中 > 4 个实体**启用；其他情况仍在主线程同步切割（避免小刀也付一次消息往返）。
  Worker 里跑的是同一份 `MeshSlicer`，因此切割结果与主线程逐字节一致。
- 被 worker 接管的实体在结果返回前标记 `pendingSlice`，不能被第二刀重复切割；`reset()` 会作废在途任务。
- 广相（包围球）会多算一些实际切不到的实体，因此 `castStroke().cuts` 可能略大于真实产生的碎块数，
  而 `stats().cuts` 只统计真正切出两半的切割。
- Rapier 的 wasm 现在是独立资源（`dist/assets/*.wasm`，1.4 MB），首屏 JS 不再内联 base64；
  静态托管时必须保证 `.wasm` 可访问，否则物理初始化会失败。
- `lil-gui` 首次按 `F` 才下载，因此第一次打开调试面板有几十毫秒延迟（之后缓存在内存里）。
- 云层改为单个 `InstancedMesh`（16 个实例共用一张贴图），固定朝向山谷中心；
  摄像机始终在谷内活动，看不出与逐帧 billboard 的差别。

- 自动画质的降级阈值只在本机验证"不会误触发"，真实低端设备需要复测。
- 刀痕与局部折射都是**屏幕空间**效果：刀痕深度跟随瞄准距离（`clamp(aimDistance*0.85, 0.9, 14)`），
  不再固定 1.8m，但仍是投影到单一深度上的带状网格；折射只做 UV 采样偏移，不产生真实几何变形。
- 局部折射的带宽（半径 = `min(视口宽, 视口高) * 6.5%`，Phase 8 起已归一）仍是固定比例，
  超高 DPR 屏幕上相对观感偏细，需要人工复测。
- 刀痕配色依赖后处理的 ACES 色调映射 + 泛光：关闭后处理后刀痕仍存在，但金色光晕会明显变弱（属预期）。
- 手势阈值（捏合 0.34 / 释放 0.48 / 2 帧确认 / 张开 500ms 与低置信 250ms 取消）是按合成关键点与单机实测标定的，
  未做多人手型标定；手掌大小与握持习惯差异较大时会偏移，需要真人复测再调。
- 30Hz 节流只限制调用频率，`detectForVideo` 仍是同步主线程调用；CPU delegate 下在 300+ 碎块场景可能掉帧。
- 虚拟手部固定在相机前 2.4m、切割预告线贴真实表面但 `depthTest = false`：两者都是叠加显示，不参与遮挡。
- `SupportGraph` 是 AABB 接触近似：切口极薄时两半仍然接触，只切一侧而其他侧面仍接地时结构不会倒；
  "失去接地路径的连通分量 + 释放瞬间外向冲量"才产生倒塌，因此强对称结构需要靠冲量打破静平衡。
- 顿帧只缩放物理与特效的时间步，渲染与输入保持真实时间；`timeScale < 0.2` 的窗口只有 55ms，
  低帧率下可能只被采样到 1~2 帧。
- 三层地质剖面是顶点色的同心分层，不是真实层理，只在横切面朝上时明显。
- 材质音效共用同一份噪声缓冲，差异来自滤波类型与共振频率，未使用真实材质采样。
