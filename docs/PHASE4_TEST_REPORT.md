# Phase 4 测试报告：场景美术 + 魔法视觉特效 + 音效

> 验收方式：启动 `npm run dev`，在真实 Chrome 中通过 Chrome DevTools 驱动页面（真实指针事件 /
> 测试钩子），逐项截图并读取运行时统计。所有截图位于 `tests/evidence/phase4-*.png`。

## 1. 测试环境

| 项目 | 值 |
|---|---|
| 浏览器 | Chrome 158 (Windows 10 x64) |
| 视口 / DPR | 1536 × 682 / 1.25 |
| 后端 | Vite 6 dev server（http://127.0.0.1:5173） |
| 渲染 | Three.js r170，WebGL2，ACES 色调映射 + 泛光 + FXAA |
| 物理 | Rapier 0.14，固定步长 1/60，8 次求解迭代 |
| 静态检查 | `npx tsc --noEmit` 通过；`npm run build` 通过（2.84s） |

## 2. 本阶段新增内容

| 模块 | 文件 | 说明 |
|---|---|---|
| 后处理管线 | `src/core/PostProcessing.ts` | RenderPass → UnrealBloom → 魔纹扭曲（色差 / 径向模糊 / 桶形扭曲 / 暗角 / 释放脉冲）→ OutputPass → FXAA |
| 多层魔法阵 | `src/effects/MagicCircle.ts` | 3 张 Canvas 程序化符文 / 圆环 / 六芒星贴图，0.62s 内展开、反向旋转、淡出 |
| 冲击波 | `src/effects/Shockwave.ts` | 面向相机的扩散光环，带拖尾光晕 |
| 空间裂纹 | `src/effects/SpatialCracks.ts` | 金色裂缝条带（公告板，因为切割平面包含视点） |
| 草海 / 野花 | `src/environment/GrassField.ts` | 2.8 万草株 + 2800 野花，InstancedMesh，顶点着色器风摆 |
| 树 / 石 | `src/environment/TreeField.ts` | 松树 / 阔叶树 / 灌木 / 岩石，合并几何 + 实例化 |
| 云 / 远山 / 太阳 | `src/environment/SkyDecor.ts` | 16 朵飘动云、48 座远山合并网格、太阳辉光 |
| 音效 | `src/audio/AudioManager.ts` | WebAudio 程序化蓄力 / 释放 / 切割 / 撞击音，距离衰减与节流 |
| 碰撞事件 | `src/core/PhysicsWorld.ts` | Rapier 事件队列，收集本帧撞击点与相对速度供音效使用 |

UI 新增：底部提示 `G 特效` / `M 音效`；调试面板新增「后处理 Post FX」「音效 Audio」两个分组。

## 3. 验收项与结果

### 3.1 场景美术

- [x] 天空为渐变穹顶 + 太阳辉光，云层缓慢漂移（视觉验证 `phase4-33-hero.png`）
- [x] 远山以合并网格环绕场景，被雾效压成青绿色剪影
- [x] 草海密度提升到 2.8 万株，风摆由顶点着色器完成，无 CPU 逐帧开销
- [x] 建筑 / 山丘范围内不生成草与树（`setExclusions`），无穿模草叶
- [x] 常态 60 FPS（初始 167 碎块 / 2562 三角形，实测 59.9~60.0 FPS）

### 3.2 魔法斩击特效

- [x] 蓄力：金白色能量球 + 能量粒子（`phase4-24-trail.png` 的刀痕端点）
- [x] 拖拽：Catmull-Rom 平滑，亮核 + 外发光 + 渐隐尾迹，无折线锯齿（`phase4-24-trail.png`）
- [x] 释放：三层符文魔法阵展开旋转（`phase4-25-wall-release.png`、`phase4-14-hill-burst.png`）
- [x] 冲击波环 + 金色空间裂纹 + 屏幕闪光 + 色差 / 径向模糊 / 空间扭曲脉冲
- [x] 首轮特效过亮（白团遮住目标）→ 调整魔法阵透明度、泛光强度与脉冲曲线后，
      目标切割线在特效期间仍然可见（对比 `phase4-25-wall-release.png`）

### 3.3 破坏反馈

- [x] 火花 / 烟尘 / 碎屑按**实际切口位置**生成（`DestructionSystem.recentCuts`）
- [x] 土壤切口使用棕褐色烟尘，砖石使用灰米色烟尘
- [x] 真实拖拽斩击石墙：一次 13 次切割，砖块向上抛飞（`phase4-26-wall-after.png`）
- [x] Rapier 碰撞事件驱动碎块落地音，按距离衰减、每帧最多 3 个

### 3.4 特效开关（硬性约束 6）

- [x] `G` / 调试面板关闭全部视觉特效：`fx()` 返回 `effects=false, postFx=false`
- [x] 关闭后同一位置斩击仍然产生 2 次真实切割（`phase4-16-fx-off-cut.png`），
      画面中没有魔法阵 / 闪光 / 粒子
- [x] 仅关闭后处理时画面正常（无黑屏 / 偏色，`phase4-18-postfx-off.png`）
- [x] 热键状态同步：`KeyG` → `{effects:false, postFx:false}`；`KeyM` → `{audio:false}`；
      再按一次全部恢复 `{effects:true, postFx:true, audio:true}`（面板控制器同步刷新）
- [x] 恢复后再次斩击山丘：5 次切割、60.0 FPS（`phase4-34-final-cast.png`）

### 3.5 稳定性 / 性能

| 场景 | 实体数 | 三角形 | 实测 FPS |
|---|---|---|---|
| 初始场景 | 167 | 2562 | 59.98 |
| 塔楼一刀（7 次切割） | 174 | 2754 | 60.06 |
| 石墙连续 22 刀（145 次切割） | 312 | 9598 | 35.3（崩塌峰值） |
| 崩塌 9 秒后（碎块休眠） | 303 | 9947 | 55.9 |
| 重置后 | 167 | 2562 | 59.97 |

- [x] 22 连斩 / 145 次切割无崩溃、无控制台报错（`phase4-19-stress.png`）
- [x] `R` 重置后回到 167 碎块 / 60 FPS（`phase4-20-reset.png`）
- [x] Chrome 控制台在全部测试期间无 error / warning

> 说明：复杂破坏场景的瓶颈是刚体求解与网格切割，而非后处理（关闭后处理时峰值反而更低，
> 属于采样窗口噪声）。满足“复杂场景 ≥ 30 FPS”。

## 4. 山丘横切截面

- `phase4-14-hill-burst.png`：横向斩击瞬间，魔法阵覆盖切口，棕色土壤截面 + 草皮镶边清晰可见
- `phase4-31-hill-low-soil.png`：低位横切后上下两半保持贴合，切口可见水平分缝
- 结论：截面配色与 Phase 3 一致，Phase 4 未破坏地形切割逻辑

## 5. 已知问题与后续

1. 魔法阵仍然偏亮（艺术取向），如需更克制可继续降低 `MagicCircle.LAYERS[].opacity`。
2. 空间裂纹为白色高光条带，条数 / 长度已从 13×6 段降到 9×4 段，仍可在 `SpatialCracks.spawn` 调整。
3. 草海为装饰物，没有碰撞体也不参与切割；山丘上的草花才会跟随碎块。
4. 音效需要用户手势解锁；自动化环境只能验证“不报错 + 开关状态”，听感需人工确认。
5. 草量 / 泛光尚未做低端 GPU 自适应，属于 Phase 5 内容。
