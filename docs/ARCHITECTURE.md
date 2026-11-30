# 技术架构

## 1. 总览

```
输入层                   法术层                  切割层                物理/渲染层
MouseInputProvider ──▶ CleaveSpell ──▶ CutPlaneSolver ──▶ DestructionSystem ──▶ PhysicsWorld
(实现 CastInputProvider)      │                │                    │
                              │                ▼                    ▼
                              └──▶ SpellEffectManager        MeshSlicer（几何切割+封盖）
                                    （轨迹/法阵/粒子）                  │
                                                                      ▼
                                                              Three.js Mesh ×2 + Rapier 刚体 ×2
```

每帧顺序（`src/main.ts`）：

```
look 输入 → PlayerController.update（角色控制器位移）
          → PhysicsWorld.step（固定步长 1/60，可被 timeScale 缩放；同时收集碰撞事件）
          → DestructionSystem.sync（刚体变换回写网格）
          → PlayerController.syncCamera（含震屏）
          → EnvironmentManager.update（草海风摆 / 云漂移）
          → 碰撞事件 → AudioManager.impact（距离衰减）
          → SpellEffectManager.update → QualityGovernor.update（真实帧时间）
          → renderer.info.reset → PostProcessing.render（泛光→魔纹扭曲→色调映射→FXAA）
```

摄像机姿态必须在物理步进**之后**、特效之前更新，因为刀光轨迹与蓄力球都依赖当帧摄像机矩阵。
时钟只读取一次：物理与动画用 `min(dt, 0.05)`，帧率统计与自动画质用未截断的真实 dt，
否则低于 20 FPS 时读数会被钳死在 20。

## 2. 统一输入接口

`src/input/InputTypes.ts`

```ts
interface CastInputProvider {
  onCastStart?(sample: PointerSample): void;
  onCastMove?(sample: PointerSample): void;
  onCastEnd?(sample: PointerSample): void;
  onCastCancel?(): void;
  setEnabled(enabled: boolean): void;
  dispose(): void;
}
```

`PointerSample = { x, y, t }`（屏幕像素 + 高精度时间戳）。
`SpellManager` 只做一件事：把 provider 的四个回调绑到 `CleaveSpell` 的 `startCast / updateCast / releaseCast / cancel`。

后续接入手势时，新增 `HandGestureInputProvider`：
拇指食指捏合 → `onCastStart`，食指尖移动 → `onCastMove`，松开 → `onCastEnd`。
法术、切割、物理层零改动。

## 3. 观察模式 / 切割模式

- `InputManager.mode: 'look' | 'cut'`，两者互斥。
- `look`：请求 Pointer Lock，鼠标位移累加为视角增量。
- `cut`：主动 `exitPointerLock()`，光标自由；**摄像机旋转被禁用**（`PlayerController.lookEnabled = false`），
  蓄力期间连移动也禁用（`moveEnabled = false`），保证平面原点与朝向在整条轨迹期间恒定。
- `Alt` 切换，右键按住临时进入。

## 4. 屏幕轨迹 → 三维切割平面

`CutPlaneSolver.solve(camera, points, aimDistance)`

1. 对轨迹点做 **2D PCA** 求主轴，取主轴上的极值点 A、B（去抖，避免折线影响法线）。
2. A、B 反投影为两条射线，共用摄像机原点。
3. `normal = normalize(cross(dirA, dirB))` —— 两条射线张成的平面必然包含摄像机与整条轨迹。
4. 平面：`setFromNormalAndCoplanarPoint(normal, camera.position)`。

几何含义：屏幕上的水平笔画得到水平切面，竖直笔画得到竖直切面，斜笔画得到斜面；
笔画画在物体上方时，切面会随仰角前移，切在物体上部。**切割方向完全由用户输入决定。**

`aimDistance`：从轨迹中心发射一条射线取首个物理命中距离，用于放置特效与限制作用距离。

## 5. 命中筛选（三层）

只有几何上真正相交且视觉上被"划到"的物体才会被切：

| 层 | 判定 | 代码 |
|---|---|---|
| 1 | 世界包围球与平面相交 | `DestructionSystem.sliceWithPlane` |
| 2 | 距离摄像机 ≤ `min(castDistance, 首个命中距离 + 2.5m)` | 同上 `range` |
| 3 | 物体包围盒 8 角投影成屏幕矩形，轨迹点与矩形距离 ≤ 16px | `CleaveSpell.screenFilter` |

第 3 层是必须的：切割平面是无限平面，没有它的话一次短笔画会切开整个场景。

## 6. 网格切割算法

`src/slicing/MeshSlicer.ts`

```
输入：闭合三角形网格（局部空间） + 局部空间平面
1. 逐顶点算有符号距离（缓存）
2. 三角形分类：全正 → 正侧；全负 → 负侧；跨面 → 裁剪
3. Sutherland-Hodgman 双边裁剪（保留 position/normal/uv 插值）
4. 交点按「无向边」缓存 → 相邻三角形得到 bit 相同的交点，环路焊接才能精确
5. 收集切割边（带方向）→ 按起点索引焊接成闭合环路
6. 环路投影到平面基底做耳切三角化 → 封盖（保证无洞）
7. 面法线 = ±平面法线；正侧盖朝 -n，负侧盖朝 +n
8. 组装单个 geometry：group 0 = 外表面（原材质），group 1 = 截面（独立材质）
9. 用散度定理算体积与质心，把几何平移使质心位于原点
10. 输出两块几何 + 体积
```

**绕序推导**：正侧裁剪多边形的平面边方向为 P→Q，则正侧盖需要 Q→P（反向），负侧盖需要 P→Q（正向），
两者都朝外，因此截面不会出现背面剔除导致的空洞。

**地形截面分层**：`SliceOptions.capTint` 给出「草皮 + 土壤」配色。封盖三角化只用边界点，
如果逐点按深度着色，所有顶点都在外表面上，整块截面会被染成草皮色；因此改为：
封盖整体填土壤色，再沿切割轮廓向内偏移 `band = maxRadii × skin` 生成一圈草皮色带
（`emitTurfBand`，抬升 4mm 避免与封盖共面闪烁）。三角面数只增加约 2×边数，不随细分爆炸。

**源顶点色**：`MeshSlicer` 会透传源网格的 `color` 属性（插值），因此山丘碎块保留草皮渐变；
没有顶点色的物体（砖块、道具）不生成 color 属性，行为与 Phase 1 完全一致。

**为什么用耳切而不是扇形三角化**：凸体切割后截面是凸多边形，扇形足够；但连续切割 + 未来的凹模型会产生凹截面，
耳切同样适用，代价很低。

**退化处理**：单侧体积 < `1e-6` 或某一侧没有三角形时，**整次切割放弃**（不会只保留一半），
避免"贴着边的误切"把物体削掉一层。

## 7. 物理与实体替换

`DestructionSystem`

- 注册：`RigidBodyDesc.dynamic()` + `ColliderDesc.convexHull(顶点)`（凸体精确），失败时回退到包围盒。
  - 体积 < 0.04 的碎屑直接用 cuboid：接触流形更简单，微小碎片看不出差别。
  - 顶点数 > 420 / > 900 的碎块（主要是山体岩层）对凸包顶点 2× / 3× 降采样，构建与接触都更便宜。
  - CCD 只给体积 ≥ 0.4 的大块；砖块与碎屑每步位移远小于自身尺寸，不需要连续碰撞。
- 切割：先 `matrixWorld` 求逆把世界平面转到局部 → 切 → 删除原实体（网格 + 刚体）→ 生成两块 →
  按"刃向 × 平面法线"施加冲量（`impulse = mass × velocity`）+ 小幅随机力矩。
- 质心重定位：几何已按质心平移到原点，刚体放在 `matrixWorld × centroid`，旋转沿用原姿态。
- **唤醒邻居**：`wakeNear(切点, 半径)` 把切口附近的休眠刚体全部唤醒，否则被切断的塔楼上半截会一直悬空。
- **非对称冲击**（`impactResponse`）：按碎块质心在切面之上/之下取不同倍率，`upper` 用于让上半截滑落，
  `lower` + `lowerDamping` 用于让地基/山体下半部保持稳定。`upperLift` 追加竖直速度。
- **摩擦**（`friction`）：建筑 0.85 保证砌体稳定；山丘 0.32 让被切下的岩层能沿切面滑开。
- 碎块上限 `maxPieces = 420`：超限时回收体积最小的碎块并释放其 geometry。
- **阴影分级**：切割产生的碎块中体积 < 0.09 的不再投射阴影（阴影 pass 是 300+ 碎块时最贵的一段）。
- 凸包碰撞体对"平面切割凸体"的结果是精确的，这是第一版能保证物理正确的关键前提。

`PhysicsWorld` 每帧按刚体数调整求解迭代（> 260 → 4，> 160 → 6，否则 8）：
空场景保持稳定堆叠精度，碎块风暴时把预算让给接触数量。

## 7.1 建筑与地形（Phase 2 / Phase 3）

`BuildingFactory`

- 石墙 8×6 皮砖 + 两端石柱；八角塔楼 8 段 × 7 环 + 雉堞；木屋（石基 / 木柱 / 灰泥墙板 / 木梁 /
  双坡屋顶）；废墟石柱与碎石。共约 150 个独立模块。
- 每块都是独立刚体，初始 `body.sleep()`，模块间留 0.02m 缝 → 施法前绝对静止。
- 材质按 5 类 × 3 档明度缓存，叠加对应的程序化贴图（砖 / 石 / 木 / 灰泥 / 瓦），
  砖块有轻微色差，近看有砂质颗粒，远看能读出砌体分块。

`TerrainFactory`

- 山丘 = 压扁半球 + 平底面，非索引三角面（低多边形着色），闭合可切；
  顶点色从基部到顶部做草皮渐变，`capTint` 描述截面配色。
- 注册后 `HillDecorator` 从外表面上朝上的顶点撒 InstancedMesh 草丛与野花；
  实例是碎块 mesh 的子节点，因此随刚体一起运动；再次切割后按新几何重新采样。
- `lowerDamping = 2.4` + `lower = 0.25` 让山体底部几乎不动，上部 `upper = 2.3` 滑开露出土壤。

## 8. 视觉特效

- **SpellTrail**：轨迹点先 Catmull-Rom 重采样（消除折线），投影到摄像机前
  `clamp(aimDistance*0.85, 0.9, 14)` 的深度（Phase 8 起跟随瞄准距离，线宽同比例缩放），
  沿 `cross(tangent, viewDir)` 挤出带状网格。逐顶点写入 `aSpeed`（局部指针位移 / 14，钳到 0..1），
  同时参与**宽度**与**亮度**：慢划细而稳、快挥粗而烫。着色分三层——白热核心（`pow(s, 4.5)`）、
  金色光晕（`pow(s, 0.85)`）、暗紫外缘（`smoothstep` 的边缘带）；`uTime` 驱动
  `sin(vAlong*30 - uTime*15)` 的能量脊线，从尾端持续向笔尖流动。笔尖另有一个 Canvas 弧形贴图 Sprite，
  按屏幕切线旋转、随速度放大，读作"月牙光刃"；拖动时笔尖每 26ms 撒 2 颗金色粒子。
- **SpellEffectManager**：蓄力球（Sprite，脉动）、释放冲击环（Ring）、斩击光条（Plane + 屏幕对齐）、
  魔法阵 / 冲击波 / 空间裂纹、火花与烟尘、全屏闪光（DOM overlay）。
- **MagicCircle**：3 张 Canvas 程序化贴图（符文环 / 同心圆环 / 六芒星），三层反向旋转；
  释放瞬间从 0.35 倍展开到 1 倍，0.62s 内淡出，避免长时间遮挡破坏结果。
- **Shockwave / SpatialCracks**：都画在**面向相机**的平面上。切割平面包含视点，任何画在平面内的
  光环或裂纹都会被看成一条线，因此必须公告板化。
- **PostProcessing**：`EffectComposer`（HalfFloat）→ UnrealBloom → 自定义扭曲 ShaderPass
  （色差 / 径向模糊 / 桶形扭曲 / 暗角 / 脉冲染色 / **沿轨迹局部折射**）→ OutputPass（ACES + sRGB）→ FXAA。
  渲染到 RT 时 Three.js 会关闭材质内的色调映射，因此必须用 OutputPass 补回。
- **沿轨迹局部折射**（Phase 6）：`SpellEffectManager` 把当前轨迹按等距抽稀到最多 20 个屏幕点，
  经 `setSlash()` 写入 `uSlashPts[20]`；shader 对每个像素求到折线的最短距离，
  `influence = exp(-d²/r²)`（`r = 视口高 6.5%`），再沿"最近点 → 像素"方向推挤采样 UV，
  R/B 通道做极小错位（0.0035 uv）产生色散。它只改采样坐标，不写深度、不参与任何判定，
  因此不会遮挡破坏结果；`uSlashStrength` 用 `dt*10` 逼近目标值，松手后缓慢回弹归零。
- **ParticleSystem**：单 draw call 的点精灵池，加色混合，按寿命衰减尺寸与颜色。
- 全部走 `SpellEffectManager.enabled` 开关（`G`）；关闭后 `CleaveSpell` 仍会正常算平面、切网格、加冲量。

## 8.1 场景美术

- **GrassField**：InstancedMesh（2.8 万草株 / 2800 野花），顶点色 + 实例色做色相扰动；
  `onBeforeCompile` 注入风摆（读取 `instanceMatrix[3].xyz` 作为相位），单 draw call。
- **TreeField**：松树 / 阔叶树 / 灌木 / 岩石，各自合并几何后实例化，避开建筑与山丘。
- **SkyDecor**：16 个云 Sprite 缓慢绕 Y 漂移，48 座圆锥远山合并为一个网格，太阳 Sprite 沿主光方向放置。
- **EnvironmentManager.setExclusions**：建筑与山丘锚点转成排除圆（山丘用椭圆收缩 0.96），
  场景重置后重建草海与树木。

## 8.2 音效

- **AudioManager**：WebAudio 程序化合成（噪声缓冲 + 带通/低通扫频 + 正弦冲击），
  无外部音频素材；首次 pointerdown / keydown 时解锁 AudioContext，未解锁或关闭时全部静默。
- **碰撞音**：`PhysicsWorld` 用 `RAPIER.EventQueue` 收集 `started` 碰撞事件，
  按相对速度过滤（<1.3 m/s 忽略），每帧只播最响 3 个，`AudioManager` 再做 22ms 节流与距离衰减。

## 9. 资源生命周期

`ResourceManager` 登记 geometry / material / texture。
`DestructionSystem.removeEntity` 会 `releaseGeometry`；场景重置时清空实体并重新生成道具。
PropFactory / BuildingFactory 按颜色缓存材质，`ProceduralTextures` 缓存 7 张 Canvas 贴图，
重复重置不会累积材质或贴图（20 次重置后计数完全一致）。

## 9.1 程序化材质

- `ProceduralTextures`：每张 256×256，Canvas 先铺多层**可平铺分形值噪声**（格点环绕，接缝不可见），
  再叠加砂点 / 卵石 / 瓦垄 / 木结等特征。全部为灰度图，材质 `color` 决定色相，避免双重染色变脏。
- `UvUtils.tileBoxUv(geometry, w, h, d, tilesPerMeter)`：`BoxGeometry` 每个面只有 0..1 UV，
  按该面真实尺寸换算成"每米固定平铺次数"，因此 1m 小砖与 6.8m 屋面板的颗粒大小一致。
- `scaleUv` 处理圆柱 / 球 / 圆锥；山丘在生成顶点时直接写入 `x/2, z/2` 的平面 UV。
- 切割后的碎块保留原 UV（`MeshSlicer` 透传并插值），所以切口两侧的砖缝与木纹仍然连续；
  截面 UV 由切割平面基底投影生成，土壤纹理不会随碎块平移而跳变。
- 山丘切面 = `capTint` 土壤色 × 土壤噪声；草皮镶边同上，因此"独立截面材质"这一定性约束仍然成立。

## 9.2 自动画质

`QualityGovernor` 用 2s 窗口统计真实 FPS：

| 档位 | 触发 | 草量 | 阴影图 |
|---|---|---|---|
| 高 | 默认 | 1.0 | 2048 |
| 中 | < 47 FPS 一个窗口 | 0.6 | 1024 |
| 低 | < 34 FPS 一个窗口 | 0.35 | 512 |

- 降级后 3 个窗口内不再判定；连续 3 个 ≥ 56 FPS 的窗口才回升一档，避免抖动。
- 只调草量与阴影分辨率，**从不自动关闭后处理或魔法特效**：那两个开关的语义必须由用户掌握。
- `GrassField.setDensity` 会重新均匀撒点而不是截断实例数，否则草海会留下一个"秃环"。

## 10. 后续阶段接入点

| 阶段 | 接入位置 |
|---|---|
| 性能（可选） | 碎块 `BatchedMesh` / 按材质合并、低端设备真机调阈值 |
| Phase 7 手势 | 新增 `HandGestureInputProvider`，实现 `CastInputProvider`（禁止在本阶段实现） |
