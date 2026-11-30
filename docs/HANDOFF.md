# 交接总结（给接手的工程师 / AI）

> 这份文档是**当前状态快照**，重点回答三件事：现在是什么样子、关键代码在哪、接下来怎么改不出错。
> 更细的分阶段数据见 `docs/PHASE*_TEST_REPORT.md`，架构原理见 `docs/ARCHITECTURE.md`。

## 1. 一句话现状

`h:\Magic` 是一个可玩的第一人称魔法切割沙盒：鼠标画轨迹 → 三维切面 → 对真实网格做几何切割
（Sutherland-Hodgman + 边界环路焊接 + 耳切封盖）→ 两块各自成为独立 Rapier 刚体，可继续被切。
Phase 0~6 全部完成并通过浏览器实测；Phase 7（摄像头 / MediaPipe 手势）**尚未开始且当前禁止实现**。

- 静态检查：`npx tsc --noEmit` 通过；`npm run build` 通过（bundle ≈ 2.72 MB / gzip ≈ 937 kB）
- 运行时：空场景 100 FPS 上限（100 Hz 显示器），300+ 碎块崩塌窗口约 75 FPS
- 证据：`tests/evidence/phase0~6` 截图 + 各阶段测试报告

## 2. 怎么跑起来 / 怎么验收

```bash
npm install
npm run dev                                  # http://127.0.0.1:5173
node tools/capture-server.mjs                # 另开一个终端：8765 端口，接收画布截图
npm run build && npm run typecheck
```

浏览器端验收脚本（Chrome DevTools MCP / Playwright 均可）：

```js
const M = window.__MAGIC__;
M.setMode('cut');
M.teleport(-11, 1.5, 7); M.lookAt(-11, 1.6, 2);        // 站到石墙前
const before = M.stats().cuts;
M.castStroke([{x:520,y:420},{x:700,y:340},{x:1000,y:250}]);   // 走真实 start/update/release
const after = M.stats().cuts;                            // 应 > before
M.setEffects(false);                                     // 关特效再砍一次，仍应成功
M.fxObjects();                                           // 关闭后应只剩天空太阳 Sprite
await fetch('http://127.0.0.1:8765/', {                  // 存图到 tests/evidence/
  method: 'POST', headers: {'content-type': 'application/json'},
  body: JSON.stringify({ name: 'check.png', data: await M.capture() })
});
```

## 3. 架构数据流

### 3.1 每帧循环（`src/main.ts` 的 `loop`）

```
input（键鼠 / 指针锁）→ PlayerController.update → PhysicsWorld.step → DestructionSystem.sync
→ PlayerController.syncCamera（必须在物理之后、特效之前）
→ EnvironmentManager.update（草海风摆 / 云漂移）
→ 碰撞事件 → AudioManager.impact（每帧只播最响 3 个）
→ CleaveSpell.update（蓄力球跟随光标）
→ SpellEffectManager.update（刀痕 uTime / 粒子 / 法阵 / 冲击波 / 裂纹）
→ QualityGovernor.update（真实帧时间）
→ PostProcessing.render（泛光 → 魔纹扭曲 + 沿轨迹折射 → ACES → FXAA）
```

时钟只读一次：物理与动画用 `min(dt, 0.05)`，帧率统计与自动画质用未截断的真实 dt。

### 3.2 切割链路

```
ScreenPoint[] → CutPlaneSolver.solve()           // 轨迹 2D PCA 主轴两端反投影，cross 得法线
→ DestructionSystem.sliceWithPlane(plane, {direction, speed}, {origin, maxDistance}, screenFilter)
   ├─ 世界包围球 vs 平面
   ├─ 距离 ≤ min(castDistance, 首个命中距离 + 2.5)
   ├─ screenFilter：物体包围盒 8 角投影矩形，轨迹点距矩形 ≤ 16px
   └─ MeshSlicer.slice()：Sutherland-Hodgman 三角面切分 + 边界环路焊接 + 耳切封盖（group 1）
→ 两个新 Mesh + 两个新 Rapier 刚体（非对称冲量 impactResponse / 摩擦 / wakeNear 唤醒邻居）
```

### 3.3 特效链路（Phase 4 + Phase 6）

```
蓄力：SpellEffectManager.updateCharge → 能量球 Sprite + 光标单点折射（post.setSlash 1 个点）
拖动：CleaveSpell.updateCast → effects.updateTrail(stroke, camera, speedNorm)
        ├─ SpellTrail.build：Catmull-Rom → 相机前 1.8m → 带状网格（aSpeed 控制宽/亮）
        ├─ 笔尖月牙 Sprite 按屏幕切线旋转
        ├─ 笔尖撒金色粒子（26ms 节流）
        └─ post.setSlash(stroke, 0.34 + speed*0.62)
释放：castRelease → 冲击环 / 斩击光条 / 魔法阵 / 冲击波 / 空间裂纹 / 火花烟尘 / 全屏闪光 + post.pulse
      同时 effects.clearTrail() → post.clearSlash()，折射强度按 dt*10 平滑回弹到 0
```

## 4. 关键代码位置

| 关心什么 | 去哪里看 |
|---|---|
| 切面怎么来的 | `src/slicing/CutPlaneSolver.ts`（眼睛 + 轨迹两端射线张成的平面；`aimDistance` 用射线命中定深度） |
| 网格怎么切、怎么封盖 | `src/slicing/MeshSlicer.ts`（`capTint` 土壤色、`emitTurfBand` 草皮镶边） |
| 切完怎么变刚体、冲击多大 | `src/destruction/DestructionSystem.ts`（`impactResponse` / `friction` / `wakeNear` / `maxPieces`） |
| 命中筛选（为什么只切划到的） | `src/spell/CleaveSpell.ts` 的 `screenFilter` + `resolveAimDistance` |
| 建筑 / 山丘怎么造 | `src/factories/BuildingFactory.ts` / `TerrainFactory.ts` + `HillDecorator.ts` |
| 刀痕与笔尖 | `src/effects/SpellTrail.ts` |
| 局部空间折射 | `src/core/PostProcessing.ts`（`slashBend()` / `setSlash()` / `uSlashStrength`） |
| 特效总开关 | `src/effects/SpellEffectManager.ts` 的 `setEnabled` 与各 `enabled` 早退 |
| 性能策略 | `DestructionSystem`（碎屑 cuboid 碰撞体 / 大块凸包降采样 / 小碎块不投影 / CCD 分级）+ `PhysicsWorld.tuneSolver` |
| 自动画质 | `src/core/QualityGovernor.ts`（只降草量与阴影分辨率，绝不自动关特效） |
| 调试面板 | `src/ui/DebugPanel.ts`（含「斩击折射」滑杆） |
| 测试钩子 | `src/main.ts` 的 `exposeTestHook()` |

## 5. 已验证的数据（可直接引用）

### Phase 6（本次）

| 场景 | 帧率（页面内 rAF 计数） |
|---|---|
| 空场景 | 100.3 FPS |
| 拖动中（折射强度 0.79 / 17 个轨迹点 / 刀痕 81 点） | 99.0 FPS（折射开销 ≈ 1.3 FPS） |
| 斩击后 1s（179 碎块下落） | 87.3 FPS |

- 释放后 864ms 内全部法术对象退出可见列表（`fxObjects()` 11 → 2）
- `setEffects(false)` 后同一轨迹仍产生 12 次真实切割；`fxObjects()` 只剩太阳 Sprite
- 10 次 `reset()`：167 实体 / 169 刚体 / 169 碰撞体 / 161 几何 / 45 材质 / 7 贴图（与 Phase 5 基线完全一致）

### Phase 5（性能基线）

- 17 连斩（156 次切割 / 323 刚体）崩塌窗口平均 75.1 FPS，p99 帧 21.3 ms
- 20 次重置资源计数不变；自动画质三档 草量 1 / 0.6 / 0.35，阴影 2048 / 1024 / 512

## 6. 工程约定（`AGENTS.md` 的硬性约束）

1. 切割必须是真几何切割，禁止 Shader 裁剪 / 隐藏模型 / 粒子冒充。
2. 切口必须封盖且为独立材质（geometry group 1）。
3. 切开的两块必须是独立刚体，可继续被切。
4. 输入层与法术层解耦：新输入源只实现 `CastInputProvider` 的
   `onCastStart / onCastMove / onCastEnd / onCastCancel`，不改 `CleaveSpell` 核心。
5. 观察 / 切割模式互斥，切割期间锁定摄像机。
6. 视觉特效可一键关闭（`G`），关闭后切割与物理照常，且特效不得遮挡破坏结果。
7. 不把代码堆进单个文件；音效未解锁时静默跳过。
8. 每步改完跑 `npx tsc --noEmit`；阶段结束要有浏览器实测 + 截图 + 文档。

## 7. 容易踩的坑

1. **帧率读数失真**：Chrome 窗口被遮挡（或被别的窗口抢到前台）时 `requestAnimationFrame` 会被节流到 ~1 Hz。
   此时 `stats().fps` 停在旧值、特效看起来"卡住不消失"（因为特效按 dt 推进，而 dt 被 clamp 到 0.05）。
   本机就同时开过两个 Chrome 窗口，把前台给错窗口会导致全部测量作废。测性能前确认标题是 `CLEAVE …` 的窗口在前台。
2. **HMR 残留**：长时间热更新会留下旧模块实例的动画循环与特效对象，出现"关闭特效仍有魔法阵"的假象。
   验收前整页刷新。
3. **截图坐标换算**：画布 backing store = CSS 尺寸 × DPR（本机 1.25），用 `toDataURL` 得到的 PNG
   要比指针坐标乘 DPR，否则裁剪会切到别的位置。
4. **取图流程**：`__MAGIC__.capture()` 的 Promise 在渲染循环内 resolve（避免 `preserveDrawingBuffer`）；
   必须先把 `node tools/capture-server.mjs` 跑起来（8765），否则保存截图会失败。
5. **Rapier 初始化**：`PhysicsWorld.init()` 必须 `await`，否则刚体创建会炸。
6. **TS strict**：没有 `any` 逃生口，事件对象与可选字段都要显式收窄。

## 8. 下一步（Phase 7 手势，当前禁止实现）

接入点已经预留好：

```
新建 src/input/HandGestureInputProvider.ts
  implements CastInputProvider
  ├─ 摄像头 / MediaPipe Hands 初始化（用户手势后请求权限）
  ├─ 捏合开始 → onCastStart({x, y, t})
  ├─ 移动     → onCastMove({x, y, t})
  ├─ 张开     → onCastEnd({x, y, t})
  └─ 丢失     → onCastCancel()
在 src/main.ts 里按开关替换 MouseInputProvider 即可，CleaveSpell 一行都不用改。
```

约束：虚拟手部与手势骨架只是视觉层，必须能被 `G` / 调试面板关掉；关闭后切割与物理照常。

## 9. 可选优化（不属于任何阶段）

1. 碎块合批（`BatchedMesh` / 按材质合并）继续压低绘制调用（当前 300+ 碎块时 735~760）。
2. 低端设备真机复测自动画质阈值曲线。
3. 山丘截面的岩石层与纹理分层（当前是土壤色 + 草皮镶边）。
4. 刀痕改成按世界深度投影（当前固定在相机前 1.8m，贴脸时偏粗）。
5. 拖尾粒子按距离补点，避免快速连斩时笔尖粒子断续。
