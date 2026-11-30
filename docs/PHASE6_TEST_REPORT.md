# Phase 6 测试报告：魔法轨迹与空间扭曲特效

> 验收方式：`npm run dev` 启动后，用 Chrome DevTools 驱动真实页面（真实 `pointerdown/pointermove/pointerup`
> 事件 + 测试钩子），记录运行时状态、帧率并截图。所有截图位于 `tests/evidence/phase6-*.png`。
>
> 本阶段只做**视觉**：刀痕与局部空间折射，不涉及摄像头 / MediaPipe / 手势（顺延 Phase 7）。

## 1. 测试环境

| 项目 | 值 |
|---|---|
| 浏览器 | Chrome（Windows，ANGLE / D3D11，NVIDIA GTX 1650） |
| 视口 / DPR / 画布 | 1536 × 682 / 1.25 / 1920 × 852 |
| 显示器刷新率 | 100 Hz（空场景上限 100 FPS） |
| 后端 | Vite 6 dev server（http://127.0.0.1:5173） |
| 静态检查 | `npx tsc --noEmit` 通过；`npm run build` 通过（2.72 MB bundle / 937 kB gzip） |

> **测量注意**：本机同时开着两个 Chrome 窗口。若把前台给了错误的窗口，rAF 会被节流到约 1 Hz，
> 此时 `stats().fps` 会停留在旧值（`updateStats` 会丢弃 >0.5s 的帧），特效看起来像"卡住不消失"。
> 本报告的数据都是在**标题为 CLEAVE 的那个 Chrome 窗口**置前后采集的，并用页面内 rAF 计数复核过。

## 2. 本阶段新增 / 变更

| 模块 | 文件 | 说明 |
|---|---|---|
| 刀痕网格 | `src/effects/SpellTrail.ts` | Catmull-Rom 重采样 → 投影到相机前 1.8m → 带状网格；新增逐顶点 `aSpeed`（局部指针速度） |
| 刀痕着色 | 同上 | 白热核心 + 金色光晕 + 暗紫外缘三层；`uTime` 驱动的能量脊线沿刀痕向笔尖流动 |
| 笔尖光刃 | 同上 | Canvas 绘制的双层弧形（金晕 + 白热芯）Sprite，按屏幕切线方向旋转，随速度放大 |
| 拖尾粒子 | `src/effects/SpellEffectManager.ts` | 拖动时每 26ms 在笔尖撒 2 颗金色能量粒子（存活约 20 颗，不挤占粒子预算） |
| 局部折射 | `src/core/PostProcessing.ts` | 新增 `uSlashPts[20]` / `uSlashCount` / `uSlashStrength` / `uDistortion`；逐像素求到屏幕折线的最短距离 |
| 折射策略 | 同上 | `exp(-d²/r²)`（r = 视口高 6.5%）→ 沿径向推挤采样 UV，并做轻微通道错位；蓄力单点、拖动整条折线 |
| 联动 | `SpellEffectManager` → `CleaveSpell` | 蓄力：光标单点透镜；拖动：整条轨迹；释放：强度平滑衰减到 0 |
| 调试面板 | `src/ui/DebugPanel.ts` | 后处理分组新增「斩击折射」倍率（0~2.5） |
| 测试钩子 | `src/main.ts` | `warp()` 查看刀痕 / 折射状态，`setDistortion(0\|1)` 做 A/B 对比截图 |

### 关键设计取舍

1. **折射只是后处理采样偏移**。它读取的是已经渲染好的画面，不写深度、不影响任何几何或物理判定，
   因此不可能"遮住破坏结果"或冒充切割（硬性约束 1、6）。
2. **衰减而不是硬切**。`uSlashStrength` 用 `dt*10` 逼近目标值，松手后目标归零，空间是"慢慢回弹"的，
   比瞬间消失更像被撕开又合拢。
3. **刀痕是屏幕空间贴片**。始终在相机前 1.8m，保证任何视角下都稳定可见、不会被地形遮挡；
   代价是近距离贴脸砍时显得偏粗（已记入已知限制）。
4. **像素级带宽固定**。`r = 视口高度 × 6.5%`，在 1920×852 画布上约 55 px，4K 高分屏会相对更细。

## 3. 验收项与结果

### 3.1 刀痕形态

- [x] 宽度随局部指针速度变化：慢划细而稳、快挥粗而烫（`aSpeed` 同时参与宽度与亮度）
- [x] 颜色三层：白热核心、金色光晕、暗紫外缘（`phase6-distortion-closeup-off.png` 近景可辨）
- [x] 能量脊线沿刀痕向笔尖流动，静止握笔时刀痕仍在"呼吸"（`uTime` 持续推进）
- [x] 笔尖有月牙光刃，按屏幕切线旋转，速度越快越大（`phase6-trail-closeup.png` 笔尖亮斑）
- [x] 拖动时笔尖持续漏出金色粒子（`phase6-trail-mid.png` 轨迹末端可见）
- [x] 蓄力阶段：光标处有能量球 + 单点透镜（`phase6-charge.png`）

### 3.2 局部空间扭曲

- [x] 蓄力：光标处单点折射，强度 0.16 → 0.30 随蓄力时间上升（`warp()` 实测 0.29）
- [x] 拖动：整条折线折射，`warp().points = 17`、`strength ≈ 0.79`（速度越快越强）
- [x] 近景 A/B 对比（同一帧、只切 `setDistortion(0|1)`）：
      关闭时墙砖与砌缝笔直；开启时砌缝被"吸"向刀痕并出现极细的彩色描边
      （`phase6-distortion-closeup-off.png` / `phase6-distortion-closeup-on.png`）
- [x] 释放后 864ms 内全部法术对象退出可见列表（`fxObjects()` 从 11 降回 2）
- [x] 折射不遮挡切割结果：释放 0.15s 的截图里切口清晰可见（`phase6-release.png`）

### 3.3 性能

页面内 rAF 计数（每次 1.2s，Chrome 前台）：

| 场景 | 帧率 | 说明 |
|---|---|---|
| 空场景（石墙前站定） | 100.3 FPS | 显示器上限 |
| 拖动中（折射强度 0.79 / 17 个轨迹点 / 刀痕 81 点） | 99.0 FPS | 折射 shader 的额外开销约 1.3 FPS |
| 斩击后 1s（179 碎块下落中） | 87.3 FPS | 与 Phase 5 同规模一致，主要开销是物理与碎块绘制 |

- [x] 局部折射只在 `uSlashStrength > 0.003` 时进入采样分支，静止时零开销
- [x] 刀痕仍是单个带状 Mesh + 1 个 Sprite，不新增逐帧 draw call 爆炸（drawCalls 351~369）

### 3.4 特效一键关闭（硬性约束 6）

- [x] `setEffects(false)` 后 `warp()` 返回 `{ enabled:false, strength:0 }`，折射与刀痕立即失效
- [x] 同一位置、同一轨迹仍然产生真实切割：本轮 12 次切割（`phase6-effects-off.png`）
- [x] `fxObjects()` 只剩天空太阳 Sprite（场景装饰），无刀痕 / 魔法阵 / 冲击波 / 裂纹 / 粒子残留
- [x] `setEffects(true)` 后一切恢复，`fx()` 返回 `{ effects:true, postFx:true, audio:true }`
- [x] 只关后处理（`setPostFx(false)`）时刀痕仍在，只是没有泛光，切割照常

### 3.5 重置内存回归

连续 10 次 `__MAGIC__.reset()`：

| 指标 | Phase 5 基线 | 本轮重置后 |
|---|---|---|
| 实体数 | 167 | 167 |
| 刚体 / 碰撞体 | 169 / 169 | 169 / 169 |
| 几何体 | 161 | 161 |
| 材质 | 45 | 45 |
| 贴图 | 7 | 7 |

- [x] 新增的月牙贴图由 `SpellTrail` 自己持有并随 `dispose()` 释放，不进入 `ResourceManager` 计数
- [x] 重置后 `warp().trail = 0`、`trailVisible = false`，无残留刀痕

### 3.6 回归验证（Phase 1~5 未被破坏）

- [x] 石墙 / 塔楼 / 木屋 / 废墟 / 山丘的切割、倒塌、土壤截面全部正常
- [x] `screenFilter` 命中过滤仍生效：只切被轨迹划过的模块
- [x] `R` 重置、`G` 特效开关、`M` 静音、Alt / 右键切割模式正常
- [x] 音效开关状态正常，无报错

## 4. 证据截图

| 文件 | 内容 |
|---|---|
| `phase6-charge.png` | 蓄力：光标能量球 + 单点空间透镜 |
| `phase6-trail-mid.png` | 拖动中：刀痕全貌 + 沿轨迹折射 + 拖尾粒子 |
| `phase6-trail-closeup.png` | 刀痕近景（未缩放裁剪） |
| `phase6-distortion-closeup-off.png` | 墙面近景，折射关闭（基准） |
| `phase6-distortion-closeup-on.png` | 同一帧，折射开启（砌缝被弯曲） |
| `phase6-distortion-off.png` / `phase6-distortion-on.png` | 上述对比的广角版 |
| `phase6-release.png` | 释放瞬间：光条 / 魔法阵 / 冲击波 / 裂纹 + 切口 |
| `phase6-cut-settled.png` | 特效全部消散后的墙体切割结果 |
| `phase6-wall-cut.png` | 切口近景（碎块错位、土壤色截面） |
| `phase6-effects-off.png` | 关闭全部特效后仍被真实切开的墙体 |

## 5. 本阶段修改的文件

- 修改：`src/effects/SpellTrail.ts`（重写着色与几何：速度属性、能量流、月牙 Sprite、`headPosition`）
- 修改：`src/core/PostProcessing.ts`（屏幕折线折射、`setSlash` / `clearSlash`、`settings.distortion`）
- 修改：`src/effects/SpellEffectManager.ts`（`PostPulse` 接口扩展、蓄力/拖动/清空联动、拖尾粒子）
- 修改：`src/ui/DebugPanel.ts`（「斩击折射」滑杆）
- 修改：`src/main.ts`（测试钩子 `warp()` / `setDistortion()`）
- 文档：`docs/DEVELOPMENT_PLAN.md`、`AGENTS.md`、本报告

## 6. 已知问题

1. 刀痕贴在相机前 1.8m，近距离贴脸施法时显得偏粗（屏幕空间贴片的固有代价）。
2. 折射是 UV 采样偏移，不是几何变形；带宽按视口高度固定，4K 屏相对更细，需真机确认观感。
3. 刀痕的金色依赖后处理的 ACES 色调映射与泛光；关掉后处理时颜色会偏白、光晕变弱（属预期）。
4. 拖尾粒子是 26ms 节流，快速连斩时笔尖粒子会略有断续，尚未做按距离补点。
5. 音效与手感（震屏幅度、折射强度）仍需人工主观确认。
