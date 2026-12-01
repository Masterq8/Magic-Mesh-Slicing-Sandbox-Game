# Magic Mesh Slicing Sandbox（魔法切割沙盒）

第一人称魔法切割 / 实时场景破坏沙盒。用鼠标或摄像头手势画出轨迹，实时生成三维切割平面，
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
| Phase 7 | MediaPipe 体感手势 + 虚拟手部（1€ 滤波 / 捏合状态机 / 摄像头授权与降级） | ✅ |
| Phase 8 | 斩击顿帧 + 建筑粘接图 + 精准命中 + 材质音效 + 三层地质剖面 | ✅ |
| Phase 9 | BatchedMesh 合批 + Worker 切割队列 + 分级回收 + 首屏瘦身 + Playwright 回归 | ✅ |

## 快速开始

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # tsc --noEmit && vite build
npm run typecheck
npm run test:e2e   # Playwright 5 条回归（使用本机 Chrome，无需下载浏览器）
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
| 左上「体感手势」按钮 | 开启摄像头 → 捏合拇指与食指并划动斩击（首次会说明端侧推理、不上传视频） |
| 手势模式下的键盘 / 鼠标 | 任意按键或点击立即切回鼠标控制 |

## 技术栈

- Vite 6 + TypeScript（strict）
- Three.js r170：渲染、几何、Shader、`BatchedMesh` 合批、EffectComposer 后处理
- @dimforge/rapier3d 0.14：刚体、碰撞、角色控制器、射线查询、碰撞事件（wasm 作为独立资源加载，不再 base64 内联）
- lil-gui：调试面板（首次按 `F` 时动态 `import()`，不进首屏包）
- @playwright/test：E2E 回归（`channel: 'chrome'` 复用本机浏览器）

后处理链路：`RenderPass → UnrealBloom → 自定义魔纹扭曲 ShaderPass（色差 / 径向模糊 / 桶形扭曲 / 暗角 / 释放脉冲 / 沿轨迹局部折射）→ OutputPass(ACES) → FXAA`。

## 目录结构

```
src/
  core/         SceneManager / PhysicsWorld / ResourceManager / PostProcessing / QualityGovernor / rapierWasm（外部 wasm 加载）
  materials/    ProceduralTextures（Canvas 分形噪声贴图）/ UvUtils（按尺寸烘焙平铺 UV）/ MaterialLibrary（共享材质 + 实例色）
  input/        InputTypes（CastInputProvider 接口）/ InputManager / MouseInputProvider / OneEuroFilter / GestureStateMachine / HandGestureInputProvider
  player/       PlayerController（第一人称 + 震屏）
  environment/  EnvironmentManager / GrassField / TreeField（BatchedMesh）/ SkyDecor
  factories/    PropFactory / BuildingFactory / TerrainFactory / HillDecorator（草花实例池）
  slicing/      MeshSlicer（Sutherland-Hodgman + 环路焊接 + 耳切封盖 + 三层剖面）/ CutPlaneSolver / SliceWorker
  destruction/  DestructionSystem（注册 / 切割替换 / 唤醒邻居 / 冲击 / 分级回收 / 切口记录）/ SupportGraph / BatchRenderer / SliceQueue
  spell/        CleaveSpell（蓄力→拖动→释放）/ SpellManager（输入绑定）
  effects/      SpellTrail / ParticleSystem / SpellEffectManager / MagicCircle / Shockwave / SpatialCracks / VirtualHandVisual / CutPreviewLine
  audio/        AudioManager（程序化蓄力/释放/切割/按材质碰撞音 + 坍塌隆隆声床）
  debug/        DebugVisuals（切面 / 射线 / 碰撞体）
  ui/           HUD / DebugPanel（懒加载 lil-gui）/ CameraConsentModal（摄像头授权与采集状态）
public/
  models/       hand_landmarker.task（MediaPipe 手部模型，按需加载）
  mediapipe/    vision wasm（仅开启摄像头时加载，不进首屏包体）
tests/e2e/       Playwright 回归用例（sandbox.spec.ts，5 条）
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
__MAGIC__.input()                 // Phase 7：{ active: 'mouse' | 'hand', cameraReady }
__MAGIC__.injectHandFrame(landmarks21, timestamp)  // Phase 7：无摄像头注入手部帧（同一条滤波/状态机/映射链路）
__MAGIC__.timeScale()             // Phase 8：{ timeScale, hitStop }
__MAGIC__.setSupportGraph(true|false) / support()  // Phase 8：建筑粘接图开关与节点数
__MAGIC__.batching()              // Phase 9：{ enabled, batches, instances, compactions }
__MAGIC__.setBatching(true|false) // Phase 9：合批 A/B 开关（false = 每个碎块一个 Mesh）
__MAGIC__.memory()                // entities/bodies/colliders/geometries/materials/textures/heap
__MAGIC__.quality() / setQualityAuto(false) / applyQuality(0|1|2)
__MAGIC__.reset()
```

`stats()` 在 Phase 9 增加了帧时字段：`frameMs`（本帧应用侧耗时）、`frameP99`（最近 240 帧的 p99）、
`physicsMs`（物理步耗时）。这三个值不含 vsync 等待，比 rAF delta 更能反映真实开销。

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
| Phase 7 | `tests/evidence/phase7-hand.png` | 未单独出报告（验收数据见交付说明） |
| Phase 8 | `tests/evidence/phase8-hill-section.png`、`phase8-hill-closeup.png` | 未单独出报告（验收数据见交付说明） |
| Phase 9 | `tests/evidence/phase9-ab-on.png`、`phase9-ab-off.png`、`phase9-batched-cut.png`、`phase9-hill-section.png` | 未单独出报告（验收数据见交付说明） |

## 文档

- `docs/DEVELOPMENT_PLAN.md` — 阶段计划与各阶段交付清单
- `docs/ARCHITECTURE.md` — 数据流、切割链路、命中筛选、特效与性能策略
- `docs/PHASE*_TEST_REPORT.md` — 每阶段实测报告（含帧率、内存回归、已知问题）
- `docs/HANDOFF.md` — **交接总结**（给接手的人 / AI：当前状态、关键位置、验证方法、坑与下一步）
- `AGENTS.md` — 工程约定与硬性约束（给 AI 的工作规则）

## 已知限制（摘要）

- 只保证封闭**凸**网格切割正确；非流形 / 凹网格依赖边界环路焊接，未做正式验证。
- 建筑模块默认是 `Fixed`（零求解开销），只有失去接地路径的连通分量才转 `Dynamic`；
  `SupportGraph` 是 AABB 接触近似，极薄切口两半仍互相接触，强对称结构靠释放瞬间的外向冲量打破静平衡。
- 手势阈值（0.34 / 0.48 / 2 帧 / 500ms）按单机与合成关键点标定，未做多人手型复测。
- 三层地质剖面是顶点色的同心分层，不是真实层理。
- 碎块上限 420；超出后按 `volume × 新鲜度 × 休眠 × 1/(dist+2)` 打分淘汰最低分，眼前新碎块不会被秒删。
- 合批后 draw call 数由**材质数**决定（约 43，关闭合批时 320+）；代价是阴影只能按批次统一。
- Worker 切割只对单刀命中 > 4 个实体启用，其余仍走主线程；被接管的实体标记 `pendingSlice` 不可重复切。
- Rapier 的 wasm 是独立资源（约 1.4 MB），静态托管必须保证 `.wasm` 可访问。
- 刀痕与局部折射是屏幕空间效果：贴脸很近时刀痕偏粗；折射只做 UV 采样偏移，不是几何变形。
- 强破坏场景（300+ 碎块）应用侧 p99 约 5 ms，物理约 1.7~2.1 ms/帧；
  rAF delta 会被 60 Hz 合成器量化（p50 常见 12.5 / 16.7 ms 台阶），因此性能断言看 `frameP99`。
