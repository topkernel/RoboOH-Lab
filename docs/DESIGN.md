# RoboSim 设计文档

- 日期：2026-12-14
- 前置文档：[REVIEW.md](REVIEW.md)（设计评审：事实核实与增补）
- 配套课程：微课《RoboOH 具身智能实战》15 讲，对齐关系见 §10
- 要点：按**仿真台 / 采集台 / 训练台 / 评测台 / 部署台**组织产品与界面（§4、§10）；新增采集与评测两个模块（§5.11、§5.12）；RL 能力改为在 mjlab 环境里实际探测 GPU 后端（§5.4）；场景包清单以 mjswan 代码中的 `manifest.json` 为准（§5.9）

---

## 0. 阅读指引

本文是实现依据。原始设计中经核实成立的内容全部保留；不成立或欠定义的内容在此给出可执行的替代方案。每条接口约定都标注状态：

| 标记 | 含义 |
| --- | --- |
| 已核实 | 对照过上游源码 / CLI 帮助 / 类型声明，且本机可执行验证 |
| 待集成验证 | 对照过上游源码，但本机不具备运行条件（无 NVIDIA GPU、rosbridge 未安装等） |
| 实验性 | 技术路线可行但未验证，默认关闭 |

§9 逐条给出本次交付的实现状态。

## 1. 目标与非目标

**目标**：一个面向初学者的具身智能实验台。机器人仿真在浏览器内运行；数据采集、模型训练与评测围绕同一条工作流展开；VLA 微调在 Ubuntu 本地 GPU 上执行；RL 运控训练在 GPU 上执行，没有 NVIDIA 显卡时在处理器上以较小的规模执行（mjrl-lab）；Windows 仅承担仿真、采集（仿真内）、评测与可视化查看。

**非目标**（写明以免被当作承诺）：

- 不在浏览器里训练模型。
- 不实现 SmolVLA 的 ONNX 导出与浏览器内 VLA 闭环（§5.9.3，实验项）。
- 不提供多用户、鉴权、远程训练。远程训练接口只返回明确的不可用错误。
- 不重新定义 RUA 工具接口；工具语义以 uni-robot-agent 的公开 schema 为准。
- 不对 WAM 的许可状态下结论。
- 首版不提供可编辑的节点图（BotLab 形态）；先做只读链路图。

## 2. 架构总览与关键决策

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ 浏览器                                                                        │
│  主应用（React 19 + Zustand + Vite）                                           │
│  总览 · ①仿真台 · ②采集台 · ③训练台 · ④评测台 · 扩展 · 环境                      │
│  ┌──────────────────────────────┐    ┌───────────────────────────────────┐   │
│  │ 仿真视口（iframe）             │◄──►│ Sim Host（独立入口页）              │   │
│  │ postMessage RPC               │    │  mjswan createEngine（npm 引擎）    │   │
│  └──────────────────────────────┘    │  + RoboSim 插件（状态旁路等）        │   │
│                                      │  自由操纵 / 策略展示 / 录制 / 评测    │   │
│                                      └───────────────────────────────────┘   │
└──────────────┬───────────────────────┬───────────────────────┬───────────────┘
               │ HTTP                  │ SSE（只读事件流）       │ WebSocket
               │                       │ /api/.../stream       │ /ws/sim（工具调用、
               │                       │                       │ 遥测、录制、评测）
┌──────────────▼───────────────────────▼───────────────────────▼───────────────┐
│ 本地后端 RoboSim（FastAPI；不 import torch / mujoco / lerobot / mjlab）      │
│  api/ · platform/ 能力声明 · toolchains 环境注册表 · jobs 作业系统                │
│  metrics 日志归一化 · checkpoints · sim 场景包 · datasets 采集 · eval 评测        │
│  rua 编排 · ros 桥接 · wma                                                       │
└──────────────┬───────────────────────────────────────────────────────────────┘
               │ 子进程（按环境注册表启动）
│  ┌─────────────────────┬───────────────────────┬─────────────────┬───────────┐
│  │ conda: lerobot      │ uv 工程: mjlab          │ conda: ros-humble│ 环境: mjswan│
│  │ lerobot-train       │ uv run train / play /   │ ros2 launch       │ Builder    │
│  │ lerobot-eval        │ list-envs               │ rosbridge_websocket│           │
│  └─────────────────────┴───────────────────────┴─────────────────┴───────────┘
│  conda: mjrl-lab 的环境 ── scripts/train.py（处理器后端：没有 NVIDIA 显卡也能训练强化学习）
│                 └─ 它的任务的回放场景包也在这里构建（mjswan 的 Builder 装在后端自己的目录里）
│  静态托管：web/dist（SPA 与 Sim Host）· /sim/<build_id>/（场景包，两端一致）
└──────────────────────────────────────────────────────────────────────────────┘
```

| # | 决策 | 理由 | 依据 |
| --- | --- | --- | --- |
| D1 | 后端轻依赖，工具链经**环境注册表**以子进程调用 | mjswan 钉 `mujoco==3.11.0`，本机 lerobot 环境是 3.8.1；mjlab 要求 Python < 3.14 | 评审 R10 |
| D2 | 能力按 **OS 硬门槛 ∧ 工具链就绪 ∧ GPU 后端实测** 逐项判定，VLA 与 RL 分开 | 本机 AMD：VLA 经 ROCm 可训；RL 取决于 mjlab 环境里的 warp 是否能用 GPU | 评审 R7、R15、§2 |
| D3 | 浏览器闭环回放的承诺对象是 **状态向量策略**（RL、控制器）；VLA 回放分两级 | mjswan 策略接口无图像/语言输入；LeRobot 无 ONNX 导出 | 评审 R1 |
| D4 | mjswan 以 **Sim Host iframe + npm 引擎**为主，静态站 iframe 为备 | 引擎无 React；npm 包依赖 React 18，会与主应用冲突 | 评审 R11 |
| D5 | 需要读写仿真状态的集成走 **EnginePlugins** | 公开引擎 API 不含 qpos/IMU，也不支持外部写状态 | 评审 R2 |
| D6 | RUA 工具 schema **照搬** uni-robot-agent Clean Mode | “对齐工具语义”是原始设计的既定要求 | 评审 R4 |
| D7 | LeRobot 指标走 **stdout 解析**；mjlab 走 **TensorBoard 事件文件** | LeRobot 0.4.4 不写 TensorBoard | 评审 R5 |
| D8 | 做不到的能力**就地说明原因**，不提供假按钮 | 平台价值是“可被观察”，假按钮比没有更有害 | 评审 R1、R2 |
| D9 | 每个流式通道都有**环形缓冲 + 游标重放** | 长训练断线后曲线不能丢点 | 评审 R18 |
| D10 | 任务 ID、场景能力等**运行时发现**，不硬编码 | Go2 的任务 ID 未获证实 | 评审 R20 |
| D11 | 顶层导航即**工作流**（各工作台），技术模块降为“扩展” | 初学者按流程思考，不按技术思考 | 评审 §6 |
| D12 | 每个场景包附带**来源、许可与策略合约**，并在界面显示 | ONNX 本身不足以说明观测顺序、控制周期等 | BotLab / dive-into-embodied-ai |
| D13 | 强化学习的训练有**两个后端**：mjlab（NVIDIA 显卡）与 mjrl-lab（处理器），作业按后端分派 | 本机是 AMD 显卡，mjlab 的 warp 用不上 GPU；mjrl-lab 的处理器后端实测能训（64 个环境每次迭代 0.6 秒） | 本机实测 2026-12-14；§5.5 |
| D14 | 回放场景包从**任务**用 mjswan 的 Builder 构建，**构建完读回来核对保真度**，不合格就拒绝 | 不保真的场景包照样能加载、能运行、不报错：机器人钉在限位上纹丝不动，回合永不结束。看不出来的错最危险 | 本机实测 2026-12-14；§5.9 |
| D15 | 界面上关于一个策略**练到哪一步**的话，只写**看到过的表现**，并注明是哪一次训练；对不上的策略写「没有记录在案」 | 照任务的意图写说明，等于替策略夸口 | §4.3、§5.9 |

## 3. 仓库结构与运行拓扑

```text
RoboSim/
├── docs/                      DESIGN.md · REVIEW.md
├── server/                    后端（Python ≥ 3.11，包名 RoboSim）
│   ├── pyproject.toml
│   ├── tests/
│   └── src/RoboSim/
│       ├── main.py            create_app()、生命周期、静态挂载
│       ├── settings.py        配置 · store.py 原子 JSON · events.py 事件流
│       ├── toolchains.py      环境注册表：conda / uv / system / disabled
│       ├── platform/          探针（GPU、torch、warp）与能力声明
│       ├── jobs/              作业模型、管理器、执行器（vla / rl / sim_build / dataset_export）
│       ├── metrics/           stdout 解析器、TFRecord 最小读取器
│       ├── checkpoints.py     检查点扫描
│       ├── sim/               场景包清单、内置场景生成、mjswan Builder 构建
│       ├── datasets/          数据集发现、录制接入、LeRobot 导出
│       ├── eval/              评测记录与汇总
│       ├── rua/               工具注册表、规划器、适配器、会话
│       ├── ros/               rosbridge 进程管理
│       ├── wma.py · remote.py · ws.py
│       └── api/               HTTP 路由
├── web/                       前端（React 19 + Vite + TypeScript，pnpm）
│   ├── src/app/               主应用（页面、组件、store、API 客户端）
│   └── src/sim-host/          Sim Host 入口（mjswan 引擎 + 插件 + RPC）
├── assets/                    随仓库分发的静态资产（均为本项目自制，MIT）
│   ├── scenes/                MJCF 场景（倒立摆等）
│   ├── sim/                   预置 ONNX 策略、场景生成配置
│   └── rua_presets/           RUA 预置规划
├── scripts/                   开发与冒烟脚本
└── data/                      运行期数据（不纳入版本库）
    ├── jobs/<job_id>/         job.json · stdout.log · metrics.jsonl · output/ · logs/
    ├── sim/builds/<build_id>/
    ├── datasets/<dataset_id>/
    ├── eval/<evaluation_id>.json
    ├── rua/sessions/<session_id>/
    └── cache/
```

**运行拓扑**：开发时 Vite（5173）把 `/api`、`/ws`、`/sim` 代理到后端（8000）；生产时后端直接托管 `web/dist`，单端口。两端使用同一套后端代码，差异只来自能力声明。

## 4. 产品与界面设计

### 4.1 用户与心智模型

目标用户是没有具身智能背景、但会用浏览器的人；进阶用户在同一界面里展开“高级”选项。

整个产品只讲一个故事——**教机器人做事的四步**：

| 步骤 | 台 | 一句话 | 产出 |
| --- | --- | --- | --- |
| ① | **仿真台** | 先有一个能动起来的机器人 | 一个熟悉的场景 |
| ② | **采集台** | 做示范，攒数据 | 一份数据集 |
| ③ | **训练台** | 让模型从数据（或奖励）里学 | 一个模型（检查点） |
| ④ | **评测台** | 看它学得怎么样 | 一份评测结果 |

四步首尾相接：评测结果回到仿真台里亲手试。强化学习不需要第二步，界面会直接说明“这一步可以跳过”。

### 4.2 信息架构

工作台只有一个窗口，没有可以滚动的页面。面板停靠在画面四周，画面占满剩下的地方（布局与视觉照 BotLab 的工作台，见 §4.9）：

```text
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ ◈ RoboSim  仿真台 采集台 训练台 评测台 部署台        ● 当前场景   [▶ 运行] [演示模式] [看内部] │ 顶栏 44
├─────────────┬──────────────┬───────────────────────────────────────┬─────────┬────────┤
│ 课程与场景    │ 一句话指挥    │ 视口（Sim Host）                       │ 停靠面板  │ 图标栏  │
│ （树）       │ （对话式面板） │  浮层：回合状态 · 操作提示 · 回合结束     │ 链路    │ 仿真   │
│  课程 15 讲   │  建议句       │                                      │ 场景    │ 看内部  │
│  按开发范式   │  想法         │                                      │ 按键    │ 链路   │
│  按本体      │  工具调用     │                                      │         │ 场景   │
│  按模型      │  反馈         │                                      │         │ 按键   │
│  按场景      │  输入框       │                                      │         │        │
├─────────────┴──────────────┴───────────────────────────────────────┴─────────┴────────┤
│ ● 运行中 · 上一回合：任务完成 — …                         后端 未连接 · 引擎 mjswan 0.14.0 │ 状态栏 24
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

- **导航即流程。** 顶栏是五个台的名字：当前所在的亮着，其余标「未开始」。（总览页未做。）
- **左侧的树既是导航，也是课程地图。** 上半是微课的 15 讲（按 8 个模块），讲下挂着它在 Lab 里能打开的场景，每一讲写着 Lab 做到了哪一步、还缺什么；下半把同一批场景按**开发范式**（规则控制、强化学习、模仿学习、VLA、WAM、Agent 编排、RUA）、**本体**、**模型**、**场景**类别各归一遍。节点从数据长出来：课程在 `web/src/app/course.ts`，场景的归类是场景包的 `classification`（讲次、范式、本体），页面不写死。还没有的东西也在树里，如实标「待做」，点开写着差什么。
- **状态点**：绿 = 能打开；琥珀 = 只有一部分；空心 = 还没有。由场景元数据与课程数据在客户端算出，颜色之外还有文字。
- **停靠面板一次一个。** 右侧图标栏的看内部、链路、场景、按键互斥。画面始终至少 460 像素：放不下时左侧的面板让位，后打开的留着。
- **当前场景**贯穿各台：在仿真台选一次，采集台默认用它录制，评测台默认列它的结果（后两者未做）。
- **扩展**：RUA、ROS 2 桥接、WAM、远程训练。这些是进阶能力，不占顶栏。
- **窄屏**：< 1180px 左侧面板默认收起，画面左上角有按钮分别叫出；< 980px 顶栏只留当前的台。触屏布局未做。

### 4.3 设计原则

| # | 原则 | 落实方式 |
| --- | --- | --- |
| P0 | 一切可见 | 每个仿真、每次采集、每次训练，背后的原理、数据和代码都能在原地展开：点一个现象，看到它的数字和产生它的那段代码（§4.5「一切可见」） |
| P1 | 一眼看懂 | 每个页面第一屏回答三个问题：这里是做什么的、我现在能做什么、为什么有些做不了 |
| P2 | 顺着流程走 | 每一步结束都有“下一步 →”按钮，带着上下文跳到下一台 |
| P3 | 默认即合理 | 简单模式只露 3–5 个字段，其余用能力声明算出的默认值；高级选项折叠 |
| P4 | 不藏状态 | 任何不可用都在原地用大白话写清原因与修法；不存在点了没反应的按钮 |
| P5 | 术语可查 | 专业词首次出现带解释（悬浮卡片 + 术语表） |
| P6 | 诚实标注 | 仿真执行 / 预置回放、网页验证 / 真机验证、合成数据 / 真实数据、已核实 / 待验证 |
| P7 | 照着做就行 | 内置示例让用户零配置就能走完四步，不必先装任何训练环境 |

### 4.4 全局框架与通用组件

**框架**：顶栏（44px）→ 工作台主体（停靠的面板 + 视口）→ 状态栏（24px）。整页不滚动，各面板内部滚动。其余四个台沿用同一个外壳。

**通用组件**：

| 组件 | 用途 | 状态 |
| --- | --- | --- |
| `CourseTree` | 左侧的树：课程与四种分类；行有展开、选中与状态点，展开状态记在浏览器里 | 已有（`web/src/app/CourseTree.tsx`） |
| `CommandPanel` | 一句话指挥：建议句、计划的想法、工具调用（点开看参数）、反馈、输入框 | 已有，接的是预置计划 |
| `Dock` | 停靠面板：`FlowPanel` 链路、`DetailPanel` 场景 / 一讲 / 待做项、`KeysPanel` 按键 | 已有 |
| 顶栏的台 | 五个台的名字与状态；运行、重置、演示模式、看内部、载入本地 ONNX、策略 | 已有，只有仿真台能进 |
| `icons` | 一套线宽一致的图标 | 已有 |
| `Term` | 术语（虚线下划线 + 悬浮解释） | 未做 |
| `Callout` | 提示条：info / warning / error，必带“原因”与可选“怎么修” | 未做（仿真宿主的错误消息已是这个形状） |
| `StatusPill` / `RequirementList` / `ContractCard` / `Sparkline` / `LineChart` / `DPad` / `JsonFold` / `Toast` | 见各台 | 未做 |

### 4.5 页面设计

#### 总览

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│  让机器人在浏览器里动起来，在电脑上学会新本事。                 [开始新手引导]  │
│                                                                              │
│  ┌─① 仿真台──────────┐  ┌─② 采集台──────────┐  ┌─③ 训练台─────────┐  ┌─④ 评测台────────┐
│  │ 先有一个能动起来的机器人│  │ 做示范，攒数据       │  │ 让模型从数据里学    │  │ 看它学得怎么样     │
│  │ ✓ 2 个场景          │▶│ ○ 还没有数据集       │▶│ ○ 还没有模型        │▶│ ○ 还没有结果       │
│  │ [去仿真台 →]        │  │ [去采集台 →]        │  │ [去训练台 →]       │  │ [去评测台 →]      │
│  └────────────────────┘  └────────────────────┘  └───────────────────┘  └─────────────────┘
│
│  新手四步                                     最近活动                 环境摘要
│  ☑ 在仿真台让机器人动起来                      · job_a  训练中 step 4.2k   Ubuntu · AMD 20GB
│  ☐ 准备一份数据                              · eval_1 已完成 10/10     VLA ✓  RL ✗ (需 NVIDIA)
│  ☐ 完成一次训练                                                        ROS ✗ (未装 rosbridge)
│  ☐ 查看一次评测                                                        [查看环境 →]
└──────────────────────────────────────────────────────────────────────────────┘
```

“新手四步”的勾选状态由平台数据推导（有场景被打开过 / 数据集数 > 0 / 有已完成的训练 / 有已完成的评测），存于浏览器本地。

#### ① 仿真台

```text
┌─────────────┬───────────────┬──────────────────────────────────────────┬────────┬──────┐
│ 资源         │ ✦ 一句话指挥 预置计划│              双臂叠毛巾                   │ 链路   │ 仿真  │
│ ▾ RoboOH… 15讲│               │      任务完成 — 毛巾三折完成并松开           │ 场景   │ 看内部 │
│   ▾ 模块一    │ 想让它做什么？   │                                          │ 观测17维│ 链路  │
│     1 全景…   │ ✦ 把这件T恤叠好  │                                          │ 没有策略 │ 场景  │
│       倒立摆  │ 💬 右臂伸到毛巾… │              （机器人画面）                 │ 动作12维│ 按键  │
│       双臂叠毛巾│ 🔧 调用 move    │                                          │ 物理50Hz│      │
│   ▸ 模块二 …  │ ✓ 到位：1.8毫米… │        点击画面，然后用键盘操作              │ 终止条件│      │
│ ▾ 按开发范式   │ …             │  ● 停在最后一帧 回合2 步330 6.60 s   下一回合  │ 读数   │      │
│ ▾ 按本体      │ [输入一句话   ↑] │                                          │        │      │
└─────────────┴───────────────┴──────────────────────────────────────────┴────────┴──────┘
```

- **左侧的树**（`CourseTree`）：见 §4.2。点一个场景就在视口里打开它；点一讲或一项还没接入的东西，停靠面板显示它的说明。
- **一句话指挥**（`CommandPanel`）：输入一句话，或点一句现成的。现在一句话对应一份事先写好的计划（`presets.ts`，航点与内置演示用的是同一套坐标），计划把工具一个一个发给仿真宿主，想法、调用与反馈逐条显示；面板上写明还没有会自己想办法的 Agent。以后接上规划器，换的只是计划的来源。
- **视口**：仿真宿主的 iframe，占满。上面只浮着三样：底部居中的回合状态（运行中 / 已暂停 / 停在最后一帧，第几回合、第几步、几秒、帧率、实时倍率，加上该场景的「推一下」和「重置」），首次进入的操作提示（收到第一次按键后消失），回合结束时顶上的「任务完成 — …」。
- **回合结束停在最后一帧。** 场景包把每个终止条件设成触发后停住（mjswan 的 `on_fire: freeze`），宿主在停住的那一刻就上报 `episode_end`；「下一回合」（顶栏，或画面里的 R 键）复位并继续。引擎自己的 `play` 会让已结束的回合越过终止条件接着跑，宿主把它拦下来：停着的时候 play 与 reset 都是「开始下一回合」。
- **三种控制方式**：
  - **自由操纵**：键盘写入场景声明的命令项。**松手即停**（发默认指令，物理继续）；**暂停**才冻结物理——两者在界面上分开并解释。仅当画面获得焦点时接收按键，失焦时清零指令。
  - **策略展示**：从场景包里选一个策略；可开启演示模式。**「无策略」**加载纯物理场景，让初学者直观看到有无策略的差别。
  - **对话指挥（RUA）**：一句话指挥面板；目前是预置计划。
- **顶栏**：运行 / 暂停 / 下一回合随回合的状态换，重置，演示模式，看内部，载入本地 ONNX（场景有策略位时才有），策略。
- **载入本地 ONNX**：选一个自己训练出来的 `.onnx` 文件，放进当前场景的策略位跑（§5.8）。策略下拉里多一项「本地 · 文件名」；「链路」面板写明文件、大小、换下了哪个策略、它声明的形状；放不进的文件被拒绝，原因和这个位置要的是什么显示在画面上。
- **停靠面板**：**链路**（只读，借鉴 BotLab）——场景 → 观测 → 策略 → 动作 → 物理五步各自的数字，终止条件哪个成立，一排读数；**场景**——当前场景，或选中的一讲、一项待做的东西；**按键**——键位、松手与暂停的区别、快捷键。
- **看内部**：仿真宿主自带的面板（§4.5 末「一切可见」），从顶栏、图标栏或 I 键打开，占画面右侧；画面不够宽时左边的面板让位。
- **推一下**：施加一次扰动，检验闭环是否真的在工作。场景声明其扰动方式，未声明则不显示。
- **外部接入**（未做）：ROS 2 桥接启停、`ws_url`、话题映射与支持程度。

RUA 时间线中每一轮：

```text
┌ 第 2 轮 ──────────────────────────────────────────────────────┐
│ 🧠 决策   「小车偏右，先向左推一段，让它回到中间。」  本地 LLM · qwen3.8 · 1.8s │
│ 🔧 调用   hold  { "steps": 10 }                                 │
│ ✅ 反馈   仿真执行 · steps_executed 10 · call_ok true              │
└──────────────────────────────────────────────────────────────┘
```

每张卡片标注反馈来源（仿真执行 / 预置反馈）。`finish` 只记录 Agent 的申报，界面写“Agent 申报：成功”，不写“任务成功”。

#### ② 采集台

```text
┌──────────────┬────────────────────────────────────┬───────────────────────┐
│ 我的数据集    │ 数据集详情                          │ 采集新数据              │
│ ▢ pusht      │ 名称 · 来源：下载                    │ ① 场景 [倒立摆 ▾]       │
│   下载 · 2.6k 帧│ 统计：20 条 · 1,200 帧 · 50 fps       │ ② 方式                 │
│ ▢ 平衡示范 #1 │      机器人 — · 相机 视口             │   ○ 我来操纵（键盘）     │
│   仿真 · 20 条 │ 特征：state[4] · action[1] · 视口图像  │   ○ 一键示例数据（合成）  │
│   待转换      │ 质量：每条 2.0 s · 无空条              │ ③ 每条数据的说明 [把小车推回中间] │
│ [+ 导入]     │ 预览：[缩略图缩略图缩略图 …]            │ ④ 条数 [20]  [开始采集]  │
│              │ 格式：RoboSim 原始   [转换为 LeRobot 格式] │                       │
│              │                                    │ ▸ 真机采集（需要硬件）    │
└──────────────┴────────────────────────────────────┴───────────────────────┘
```

- 录制时中间区域切换为实时视口：`第 3/20 条 · 录制中 00:04 · [结束本条] [丢弃] [停止]`，下方是已录条目的缩略图行。
- **一键示例数据**：用场景自带的演示脚本批量生成，带小幅随机扰动；界面标注“合成”。
- **真机采集**（折叠）：经 LeRobot 的采集工具，需要硬件；只显示可用性与将执行的命令。
- **转换为 LeRobot 格式**：创建一个作业，在 lerobot 环境里转换；完成后出现“去训练台 →”。
- 强化学习路径在这里被明确提示“可以跳过”。

#### ③ 训练台

```text
┌─ 开始一次训练 ──────────────────────────────────────────────────────────────┐
│ ┌ 模仿学习（VLA）───────────────┐   ┌ 强化学习（RL）────────────────────────┐ │
│ │ 从示范数据里学。需要一份数据集。 │   │ 从奖励里自己试出来。不需要数据集。       │ │
│ │ ✓ 数据集    3 份可用           │   │ ✓ 训练后端  处理器（mjrl-lab）：没有     │ │
│ │ ✓ GPU       20 GB · 推荐 batch 8 │   │   NVIDIA 显卡也能训练；显卡那条路未配置 │ │
│ │ ✓ LeRobot   0.4.4 已就绪        │   │ ✓ 任务      跳跳 · 三足步态（共 18 个）  │ │
│ │ [选择 →]                       │   │                                       │ │
│ └────────────────────────────────┘   └───────────────────────────────────────┘ │
│  数据集 [平衡示范 #1 ▾]   训练量 [●────] 2,000 步 ≈ 几分钟     ▸ 高级   ▸ 查看命令 │
│                                                             [开始训练]     │
├─ 训练记录 ── [全部] [进行中] [已完成] [失败] ──────────────────────────────────┤
│ job_01  模仿学习 · SmolVLA   ● 训练中   步 4,200 / 20,000   已用 12 分   [查看]   │
│         loss ▁▂▂▃▃▂▁                                                          │
└──────────────────────────────────────────────────────────────────────────────┘
```

- 两张范式卡的 `RequirementList` 由能力声明实时填充；不满足时卡片仍可见（让初学者知道有这条路），但按钮禁用并写明原因。
- **简单模式**只露 3 项：数据/任务、训练量、开始。训练量用步数滑块，旁注预估耗时（由本机历史吞吐估算，没有历史时写“未知”）。强化学习的滑块是迭代次数，旁注写本机实测（处理器：64 个并行环境，每次迭代约 0.6 秒）和一句实话（约 100 次站稳一回合；64 个环境练到近一万次仍跟不上速度指令）。
- **高级**展开全部字段与 `extra_args`；**查看命令**显示将要执行的完整命令行（`JsonFold`）。
- 作业详情（抽屉）：阶段用人话解释（准备数据 → 预热 → 训练 → 收尾）；曲线带一句话说明（“loss 下降 = 模型越来越像示范”）；日志默认折叠；底部是检查点列表，每项带“去评测 →”与“在仿真台回放”（后者仅对支持的检查点可用，VLA 检查点显示不可用原因，旁边没有导出文件的强化学习检查点也一样）。

#### ④ 评测台

```text
┌─ 评测一个模型 ───────────────────────────────────────────────────────────────┐
│ 模型 [倒立摆 · 平衡控制器（内置） ▾]   合约：观测 4 维 · 动作 1 维 · 50 Hz        │
│ 方式                                                                             │
│ ◉ 在浏览器里跑   推荐 · 零安装。跑 N 回合，统计存活时长与终止原因。   回合 [10]  │
│ ○ 服务器评测     lerobot-eval / mjlab play。可用性与原因见右侧。                  │
│ ○ 看录像         回放训练或评测产生的视频。                                      │
│ [开始评测]   □ 同时跑一组“关闭策略”作对照                                         │
├─ 结果 ───────────────────────────────────────────────────────────────────────┤
│            存活 10 s 的回合    平均存活      提前终止原因                           │
│ 开策略        10 / 10        10.0 s       —                                    │
│ 关策略（对照）  0 / 10         0.6 s       杆子倾倒 ×10                           │
│ 网页评测只说明策略在这个仿真里的表现，不代表真机或训练环境的结论。  [去仿真台试试 →] │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **在浏览器里跑**：Sim Host 重置场景并运行策略直到终止或步数上限，重复 N 回合，回报每回合的步数、时长、终止原因。
- **关闭策略对照**：同一批回合在无策略的纯物理场景下再跑一遍，让数字有参照。
- **服务器评测**：VLA 用 `lerobot-eval`，RL 用 mjlab `play`；按能力启用，标注待集成验证。
- **看录像**：列出作业媒体目录里的视频。

#### 扩展 / 环境

- **扩展**：四张卡片——对话指挥（RUA，跳转仿真台）、ROS 2 桥接（状态与启停）、世界动作模型 WAM（许可提示门）、远程训练（预留，不可用）。
- **环境**：操作系统、GPU 与显存、每条工具链，逐项 ✓ / ✗、原因、可复制的修复命令；数据目录与版本；重新检测按钮。

#### 一切可见：每个台看得见什么

这是本实验室区别于「会动的演示」的地方：学习者在页面上看到的每一个现象，都能在原地展开它背后的原理、数据和代码。下表是五个台各自的清单；没做出来的部分在界面上照实标「未实现」，不拿示意图冒充。

| 台 | 原理 | 数据 | 代码 |
| --- | --- | --- | --- |
| ① 仿真台 | 控制回路逐步发生的事：观测 → 策略 → 动作 → 物理 → 终止判定；逆运动学的目标点、工具方向与实际的差，每个关节的目标、实际值和限位，工作范围，以及「这个位姿为什么够不着」；物理模型本身：MJCF 里的刚体、关节、执行器、时间步，以及场景省略了什么；训练出来的策略：它看到什么、输出什么，动作怎么变成力（执行器规律），一回合多长，每一拍几个物理步，随机了什么，构建时 Builder 说过什么 | 此刻的观测向量、动作向量、每个指令项的值、每个终止条件是否成立；回合列表，每一帧都能拖到并联动视口 | 场景的 MJCF 与 `RoboSim.json`；在浏览器里运行的指令项、逆运动学、演示脚本、对话指令工具的源码——所见即所运行；策略的来源与参数 |
| ② 采集台 | 一条演示怎样变成一帧数据：时间对齐、降采样、图像与状态怎样配对 | 数据集的帧表（时间、观测、动作、指令），逐帧回看并与视口联动；按 LeRobot 格式落盘的文件结构；均值方差与覆盖度 | 从按键与指令到落盘这一路的代码与数据集配置 |
| ③ 训练台 | 模型结构（层、参数量、张量形状）、损失的含义、一个 batch 怎样采出来；强化学习另有：奖励由哪几项组成、指令的课程怎样放宽 | 损失曲线、学习率、步数、显存、日志原文、配置全文；强化学习另有：每一项奖励、回合长度、课程等级 | 训练入口与策略定义的源码，指到 LeRobot / mjlab / mjrl-lab 的具体文件与行 |
| ④ 评测台 | 成功率的含义、评测协议（回合数、随机化范围）、失败归因的依据 | 每一回合的结果与轨迹、失败样本；汇总与置信区间 | 评测脚本与归因规则 |
| ⑤ 部署台 | 量化与转换对精度和延迟的影响 | 转换前后的输出对比、延迟预算表 | 转换脚本 |

几条贯彻到底的规矩：

- **所见即所运行。** 页面上展示的代码就是正在浏览器里跑的那一段（源码按原样引入），不是另抄一份的示例。
- **每个数字能追溯。** 界面上的数字写明它来自第几回合、第几步、哪一帧；点一下能跳到那一帧。
- **默认折叠，原地展开。** 第一屏仍然一眼看懂（P1）；想深入的人点开现象旁边的「为什么」。
- **调试中得到的事实也是原理的一部分。** 例如实测出来的机械臂工作范围、某个位姿为什么到不了，做进界面让学员看见，而不是只留在测试脚本里。

### 4.6 新手帮助系统

- **引导模式**开关（顶栏）。首次访问默认开启并弹出三步欢迎说明；状态存于浏览器本地。开启时显示 `GuideBanner`、字段解释与“下一步”按钮；关闭后界面紧凑。
- **术语表**（`Term` 组件与抽屉）：仿真、场景、策略、观测、动作、ONNX、检查点、loss、回合（episode）、数据集、微调、模仿学习、强化学习、VLA、显存、推理后端。
- **内置示例**：仓库自带至少一个零配置场景（倒立摆 + 平衡控制器），让用户不装任何训练环境就能走完仿真 → 采集 → 评测三步。

### 4.7 视觉与交互规范

取自 BotLab 的工作台并在本机量过，变量在 `web/src/app/app.css` 的 `:root`。

| 项 | 规范 |
| --- | --- |
| 基调 | 明亮、克制、紧凑；画面是唯一深色的东西，成为视觉焦点 |
| 色彩 | 中性：底 `#FFFFFF`、悬停 `#F2F2F4`、边 `#ECECEF` / `#D8D8DD`、字 `#1D1D1F` / `#636368` / `#9C9CA1`；强调蓝 `#0071E3`（选中、链接、图标栏当前项）；运行键 `#228364`；运行中 `#34C759`；回合停住 `#E8930C`；警告 `#B56804`；危险 `#C7454D`。各台的识别色暂不使用 |
| 主题 | 目前只有浅色；深色一套变量待做 |
| 字体 | 系统界面字体栈（含 PingFang SC / Microsoft YaHei / Noto Sans CJK SC）；界面 13px，辅助 12 / 11px，面板标题 13–17px；数字用等宽字体与 tabular-nums；日志与命令用等宽字体 |
| 间距与形状 | 4px 栅格；圆角 12 / 8 / 6；以 1px 细边框区分层次，不堆阴影（浮在画面上的元素带一层投影） |
| 动效 | 120–200ms 过渡；遵循 `prefers-reduced-motion` |
| 可达性 | 键盘可达（树的行可用 Tab 到达，Enter 选中，空格展开）；焦点可见；颜色不作为唯一的信息载体；对比度 ≥ 4.5:1 |
| 响应式 | ≥ 1180px 左侧两块面板可同开；< 1180px 左侧面板默认收起；< 980px 顶栏只留当前的台；窗口够宽时画面始终 ≥ 460px |

### 4.8 状态与文案规范

- 所有不可用状态必须是 **原因 + 修法** 两段式，文字来自接口的 `reason` 与 `fix`，界面不改写事实。
- 状态词统一：排队中 / 准备中 / 预热中 / 训练中 / 导出中 / 已完成 / 失败 / 已取消 / 已中断。
- 明确区分并固定措辞：“仿真执行”“预置反馈（无仿真执行）”“合成数据”“网页评测”“待集成验证”。
- 空状态一律给出一个可执行的主按钮，不写“暂无数据”。

### 4.9 对参考方案的取舍

| 来源 | 借鉴 | 不借鉴及原因 |
| --- | --- | --- |
| dive-into-embodied-ai | 先给地图再动手（课程地图就是左侧的树）；零配置内置示例；自由操纵 / 策略展示双模式；松手即停与暂停分离；外力推撞；模型来源与许可随包发布；“网页验证不代表真机验证”的声明；视口下方的读数条（小标签 + 大数字，用在「链路」面板）；浏览器验收清单（§8） | 教程式长文导航——本产品是工具，说明放在面板里 |
| BotLab | **工作台布局**：视口占满、面板贴边停靠、文件树式的左侧导航、右侧图标栏一次一个面板、浮在画面上的状态与操作；链路可视化（只读链路图）；推理后端可见；一键模板；跟随相机与图层切换 | 可编辑节点图作为默认界面——对初学者门槛过高，列为后续 |

## 5. 后端设计

### 5.1 进程模型与依赖边界

- 单进程 uvicorn + asyncio。重活全部在子进程；日志读取用异步读取器。
- 硬依赖仅：`fastapi`、`uvicorn`、`pydantic`、`pydantic-settings`、`httpx`、`tomli-w`。`pynvml` 为可选依赖（缺失时回退 `nvidia-smi`）。
- 后端进程**永不** import `torch` / `mujoco` / `lerobot` / `mjlab` / `mjswan`。需要它们的逻辑一律生成脚本或命令，交由环境注册表启动。
- 不引入数据库与消息队列：记录以 JSON 落盘，重启后可列出。

### 5.2 配置

来源优先级（高 → 低）：环境变量 `RoboSim__<段>__<键>` → TOML 文件（`RoboSim_CONFIG`，否则 `<仓库>/RoboSim.toml`）→ 默认值。

| 配置段 | 关键字段 | 默认 |
| --- | --- | --- |
| `server` | `host`、`port`、`data_dir`、`web_dist`、`assets_dir` | `127.0.0.1`、`8000`、`<仓库>/data`、`<仓库>/web/dist`、`<仓库>/assets` |
| `toolchains.<name>` | `kind`（conda / uv / system / disabled）、`name`、`project`、`conda_root`、`env` | 未配置即 `disabled` |
| `ros_bridge` | `port`、`address`、`host`、`topic_map`、`localhost_only` | `9090`、`""`、`localhost`、`/cmd_vel` 三轴映射、`true` |
| `rua` | `max_turns`、`tool_timeout_s`、`allow_remote_llm`、`default_llm_endpoint` | `12`、`60`、`false`、`http://127.0.0.1:11434/v1` |
| `training` | `max_concurrent_gpu_jobs`、`hf_endpoint`、`hf_hub_offline`、`stall_warn_s` | `1`、空、`false`、`600` |
| `wma` | `endpoint_url`、`ack_required` | 空、`true` |

### 5.3 环境注册表

每个工具链是一个 `Toolchain`：`probe()`（可用性与版本）、`command(argv)`（加启动前缀）、`env()`（启动所需环境变量）。

| kind | 启动方式 | 环境来源 |
| --- | --- | --- |
| `conda` | `<env_root>/bin/<exe>` 直连 | 先执行一次 `conda activate` 捕获环境变量并缓存（RoboStack 的 ROS 环境依赖 `activate.d` 注入的变量） |
| `uv` | `uv run --project <project> <argv>` | 继承，另加 `UV_*` 覆盖 |
| `system` | 直接 `PATH` 查找 | 继承 |
| `disabled` | 不可用，`reason` 说明是被配置关闭 | — |

| 工具链 | 探测内容 | 未通过时的提示 |
| --- | --- | --- |
| lerobot | `lerobot-train` 可执行；`lerobot` 版本；`peft` 是否可选；`torch` 的加速后端与设备名 | 安装命令；LoRA 额外依赖说明 |
| mjlab | `uv` 可用；工程含 `mjlab`；`list-envs` 可列出任务；**`warp` 的首选设备** | 克隆 mjlab 并 `uv sync`；AMD 指明需 ROCm 实验分支 |
| mjswan | `import mjswan, mujoco` 的版本；`node --version` | 建独立环境安装 `mjswan` |
| mjrl（mjrl-lab） | 解释器可用；`project` 指向含 `scripts/train.py` 的仓库；仓库的任务表能读出来（有哪些任务） | 克隆 mjrl-lab 仓库并建好它的环境；在 `RoboSim.toml` 的 `toolchains.mjrl` 写上环境名与仓库根目录 |
| ros | `ros2` 可执行；`ros2 pkg prefix rosbridge_server` 成功 | `conda install -c robostack-staging ros-humble-rosbridge-suite` |

探测结果带 TTL 缓存（默认 30 秒），torch / warp 探测为 300 秒；`POST /api/capabilities/refresh` 强制刷新。

mjswan 是例外：它不要求任何一个环境里有。构建回放场景包时，后端用 `uv pip install --target --no-deps` 把它装进自己的一个目录（`<data>/toolchains/mjswan-py`），脚本把这个目录追加到 `sys.path` 的末尾——任务的环境保持原样，一个 numpy 都不多装（多一个排在 torch 前面的 numpy，会在 warp 深处以崩溃的形式出现）。uv 不可用或够不着索引时退回环境自己装的 mjswan，没有就在构建时说明。

### 5.4 能力声明

`GET /api/capabilities`：

```jsonc
{
  "version": "0.1.0",
  "os": "linux",
  "training_enabled": true,
  "training_reason": "模仿学习：可用；强化学习：可用",
  "vla_supported": true,  "vla_reason": "…",
  "rl_supported": true,   "rl_reason": "mjrl-lab（CPU）：可用，18 个任务",
  "rl_backends": ["cpu"],            // 哪些后端能训练，最好的在前：gpu（mjlab）、cpu（mjrl-lab）
  "rl_fix": null,                    // 不能训练时：第一条修得好的办法
  "collect_sim_supported": true,      // 仿真内采集：有可录制的场景即可
  "collect_real_supported": false,    // 真机采集：lerobot 就绪
  "eval_browser_supported": true,     // 浏览器评测
  "eval_server_supported": false,     // 服务器评测
  "dataset_export_supported": true,   // 转 LeRobot 格式
  "ros_bridge_supported": false, "ros_bridge_reason": "…",
  "sim_build_supported": true,  "sim_build_reason": "可在 mjrl 环境里构建",
  "sim_playback_supported": true,
  "vla_browser_replay_supported": false,
  "rua_supported": true,
  "rua_llm": { "source": "ollama", "available": true, "models": ["qwen3.8:27b"], "reason": "…" },
  "remote_training_supported": false,
  "gpus": [{ "vendor": "amd", "name": "AMD Radeon RX 7900 XT", "vram_gb": 20.0 }],
  "training_tiers": {
    "vla": { "strategy": "frozen", "batch_size": 8 },
    "rl": { "backend": "cpu", "num_envs": 64, "max_iterations": 300, "note": "CPU 后端：64 个并行环境，每次迭代约 0.6 秒，…" }
  },
  "toolchains": { "lerobot": { "available": true, "version": "0.4.4", "reason": "…", "fix": null } }
}
```

| 能力 | 条件 |
| --- | --- |
| `training_enabled` | `vla_supported || rl_supported` |
| `vla_supported` | Linux ∧ lerobot 就绪 ∧ torch 加速后端 ∈ {cuda, rocm} |
| `rl_supported` | Linux ∧（显卡那条路：mjlab 就绪 ∧ mjlab 环境里 `warp` 首选设备不是 CPU；或处理器那条路：mjrl-lab 就绪）。`rl_backends` 列出能用的，gpu 在前 |
| `collect_sim_supported` | 存在标记为可录制的场景 |
| `collect_real_supported` | lerobot 就绪 |
| `eval_browser_supported` | 存在带策略且可评测的场景 |
| `eval_server_supported` | `vla_supported ∨ rl_supported` |
| `dataset_export_supported` | lerobot 就绪 |
| `ros_bridge_supported` | Linux ∧ ros 就绪（含 rosbridge_server） |
| `sim_build_supported` | Linux ∧ 有一个知道任务的环境就绪（mjlab 或 mjrl-lab）；mjswan 由后端装进自己的目录，环境里有没有都行。`sim_build_reason` 写「可在哪个环境里构建」 |

GPU 探测：NVIDIA → `pynvml` 或 `nvidia-smi`；AMD → sysfs `mem_info_vram_total`；名称优先采用训练环境内 torch 报告的设备名。

强化学习的档位（`training_tiers.rl`）按后端给：显卡可用时 `backend: gpu`；否则是处理器上的一次首跑，数字是本机实测（2026-12-14，32 核，`jumper.tripod`）：64 个并行环境每次迭代 0.6 秒；256 个 2.1 秒；1024 个 8.4 秒；4096 个（任务自己的默认值）36 秒、峰值内存 30 GB。`note` 里连同实情一起写：约 100 次站稳一回合，64 个环境练到近一万次仍跟不上速度指令。

显存档位推荐（数字来自原始设计文档，未另行核实，仅作表单默认值）：≥ 24GB：冻结骨干、batch 16–32；16–24GB：batch 8–16；8–16GB：LoRA 或极小 batch（需 `peft`）；< 8GB：提示显存不足。

### 5.5 作业系统

**作业种类**：`vla_train`、`rl_train`、`sim_build`、`dataset_export`、`vla_eval`、`rl_eval`、`dry_run`（假执行器，测试与演示用）。

```text
queued ──▶ running ──▶ completed
  │           │  ▲
  │           │  └─(启动失败)── failed
  ├──▶ cancelled（排队中取消）        running 的阶段 phase:
  └──▶ interrupted（后端重启时仍在排队/运行）  provisioning → [warmup] → training → exporting → finalizing
running ──(退出码 ≠ 0 / 异常)─▶ failed      running ──(cancel)─▶ cancelled
```

**作业模型**：`id`（`job_<ulid>`，同时是输出目录名）、`kind`、`paradigm`（vla / rl / sim / dataset / dry）、`status`、`phase`、`config`、`argv` / `cwd` / `env_overrides`、`exit_code` / `error`、`metrics`（`{count, latest, last_step}`）、`artifacts`（`output_dir`、`checkpoints`、`run_dir`、`videos`、`build_id`）、时间戳。

**执行器协议**：`validate(config)` → `plan(job, config)` 产出有序的阶段（每阶段含 `argv`、`cwd`、`env`、`phase`、`toolchain`——阶段自己声明在哪个工具链的环境里运行，`rl_train` 的两个后端因此可以落在不同的环境）→ `parse_line(stream, line, state)` 产生事件（另有 `poll(job_dir, state)`：没有控制台输出也在写的指标，例如 TensorBoard 事件文件）→ `finalize(job_dir, config, state, succeeded)` 产出 `artifacts`（失败与被取消时也调用一次：把已经留下的东西记下来）。子进程以独立进程组启动；取消时 `SIGTERM` 整组，宽限后 `SIGKILL`（Windows 用 `taskkill /T`）。GPU 作业并发默认 1。启动时把非终态作业改为 `interrupted`。

**VLA 训练配置**（开关已对照 lerobot 0.4.4 的 `--help`）：

| 字段 | 默认 | 对应开关 |
| --- | --- | --- |
| `policy_path` | `lerobot/smolvla_base` | `--policy.path` |
| `dataset.repo_id` / `dataset.root` | 必填 / 空 | `--dataset.repo_id` / `--dataset.root` |
| `steps` / `batch_size` | 20000 / 8 | `--steps` / `--batch_size` |
| `save_freq` / `log_freq` | 5000 / 100 | `--save_freq` / `--log_freq` |
| `num_workers` / `seed` | 4 / 1000 | `--num_workers` / `--seed` |
| `device` | `cuda` | `--policy.device` |
| `freeze_vision_encoder` / `train_expert_only` | true / true | 同名开关 |
| `wandb` | `disabled` | `--wandb.enable=false` 或 `--wandb.mode` |
| `lora` / `lora_rank` | false / 16 | `--peft.method_type=LORA --peft.r` |
| `extra_args` | `[]` | 原样追加；只接受 `--` 开头的 token，不得覆盖固定注入项 |

固定注入：`--output_dir=<data>/jobs/<id>/output`（全新目录，规避 `FileExistsError`）、`--job_name=<id>`。环境变量：`HF_ENDPOINT`、`HF_HUB_OFFLINE`、`HF_HUB_DOWNLOAD_TIMEOUT`、`TOKENIZERS_PARALLELISM=false`。

`rl_train` 有两个执行器，配置里的 `backend` 选：`gpu`（mjlab）、`cpu`（mjrl-lab），或 `auto`（收作业时按这台机器探到的结果定）。

**RL 训练配置 · mjlab 后端**（开关已对照 mjlab 源码；本机没有 NVIDIA 显卡，**待集成验证**）：

| 字段 | 默认 | 对应开关 |
| --- | --- | --- |
| `task` | 必填；提交时与 `list-envs` 结果比对 | 位置参数 |
| `num_envs` | 4096 | `--env.scene.num-envs` |
| `max_iterations` / `save_interval` | 300 / 50 | `--agent.max-iterations` / `--agent.save-interval` |
| `logger` | `tensorboard` | `--agent.logger`；`wandb_offline` 时另设 `WANDB_MODE=offline` |
| `video` / `video_interval` / `video_length` | true / 2000 / 200 | `--video` 等 |
| `gpu_ids` | `[0]` | `--gpu-ids` |
| `warmup` | true | 见下 |

固定注入：`--log-root=<data>/jobs/<id>/logs`、`--agent.experiment-name=<id>`、`--agent.run-name=<id>`；工作目录为 mjlab 工程根。stdout 中 `[INFO] Logging experiment in directory: <path>` 解析为 `run_dir`。

**RL 训练配置 · mjrl-lab 后端**（开关已对照 `scripts/train.py` 与 `_cli.py`，2026-12-14 读，并在本机真实环境里各看过一次运行）：

| 字段 | 默认 | 对应开关 |
| --- | --- | --- |
| `task` | 必填；提交时与仓库的任务表比对，不在表里的拒掉并点名有哪些 | `--task` |
| `num_envs` | 64 | `--num_envs`（下划线） |
| `max_iterations` | 300 | `--max-iterations`（数的是这一次运行做多少次） |
| `extra_args` | `[]` | 原样追加；只接受 `--` 开头的 token，不得覆盖平台定的开关 |

平台定的、写在命令行上的：`--backend native --device cpu --headless --no-tensorboard`。工作目录是作业目录（日志是工作目录下的 `logs/<model>/<task>/<时间戳>`，没有开关可改，这样仓库里不留东西）。仓库里的 `.env` 会给命令行没写的都备默认值——提交的那份指定了资产、场景和 4096 个环境，所以资产和场景在环境变量里钉成空（那个读取器把空当作没设），环境数由平台给。mjlab 后端独有的字段（保存间隔、录像、日志后端、显卡、预热）在这里没有意义：点名要就在提交时拒掉，每一条说清为什么。保存间隔由任务自己的配置定。

**预热作业**：正式作业前先跑 `<task> --agent.max-iterations 1 --env.scene.num-envs 1`，阶段显示为 `warmup`；失败即判定作业失败。它真实触发首次运行所需的编译并提前暴露版本不匹配，但平台不宣称具体在编译什么。只有 mjlab 后端有这一步：处理器后端不需要。

### 5.6 日志归一化

统一记录 `{job_id, step, name, value, timestamp, source}`，写入 `metrics.jsonl` 并以 `metric` 事件推送。

**LeRobot（stdout）**。行格式（已对照源码）：`step:<格式化> smpl:<格式化> ep:<格式化> epch:<x.xx> loss:<avg> grdn:<avg> lr:<sci> updt_s:<avg> data_s:<avg>`。`step` 经 `format_big_number`（0 位小数 + K/M 后缀）是有损的，因此**精确步数 = 首行锚点 + 指标行序号 × log_freq**。指标名映射 `grdn→grad_norm`、`updt_s→update_s`、`data_s→dataloading_s`。另识别 `Checkpoint policy after step N`、`Eval policy at step N`、`Traceback`、`End of training`。

**mjlab 与 mjrl-lab（TensorBoard）**。rsl-rl 的 TensorboardLogger 在 `run_dir` 写 `events.out.tfevents.*`。平台内置 TFRecord + protobuf 线格式的最小读取器（不依赖 tensorboard 包），按文件偏移增量读取。mjrl-lab 的 `--no-tensorboard` 只是不起服务，事件文件照写。

两条只有读出来才发现的规矩：(1) rsl-rl 除了按迭代写的曲线，还把 `Train/mean_reward`、`Train/mean_episode_length` 按**已用秒数**另写一遍（标签以 `/time` 结尾，`logger.py`）——它们不是迭代，读了会把第 120 次迭代报成第 164 步，所以排除；(2) 控制台的 `Learning iteration N/M`、`Mean reward:`、`Mean episode length:`、`Total steps:`、`Steps per second:` 另行解析，给还没有事件文件的头几秒用。

**导出与检查点的对应**。两个 runner 每次保存都把**唯一的一份** ONNX 重写一遍，文件名是运行目录的名字（`<运行目录>/<时间戳>.onnx`），不是步数——曾经被读成「第 50 步」。平台按修改时间配对：它归「不晚于它最后写入、且还没有导出的最新检查点」。只有最新的检查点因此带着可回放的导出；别的检查点，检查点服务如实说「旁边没有找到导出的 ONNX 文件」。

### 5.7 事件流与 SSE

每个流（作业、RUA 会话、ROS 桥接、评测）有一个 `EventLog`：环形缓冲（默认 5000 条）+ 单调 `seq`。SSE 帧 `id: <seq>` / `event` / `data`；连接或重连时按 `Last-Event-ID`（或 `?after=`）补发缓冲中之后的事件再进入实时；订阅者队列满时断开，由客户端带游标重连（D9）；每 15 秒 `: ping`。断流后图表用 `GET /api/jobs/{id}/metrics` 快照恢复。

### 5.8 检查点与回放

| 来源 | 布局（已对照源码） |
| --- | --- |
| LeRobot | `<output>/checkpoints/<6+位步数>/pretrained_model/model.safetensors`，同级 `training_state/training_step.json` |
| mjlab | `<data>/jobs/<id>/logs/<id>*/model_<iter>.pt`；导出只有一份，`<运行目录名>.onnx`，每次保存都重写（§5.6）；另有 `params/*.yaml` |
| mjrl-lab | 工作目录（作业目录）下的 `logs/<model>/<task>/<时间戳>/model_<iter>.pt`；导出是 `<时间戳>.onnx`，同样只有一份 |

**状态向量策略的浏览器回放（已核实，2026-12-14）**：`sim_build` 作业在**检查点训练时的那个环境**里运行后端写出的构建脚本（`sim/task_build.py`）——任务在哪里定义，就只有哪个环境认得它；作业没说过是在哪训的，就从它留下的东西里看（`logs/<model>/<task>/…` 是 mjrl-lab 的）。mjswan 由后端装进自己的目录，脚本把它追加在 `sys.path` 末尾（§5.3）。以本地 ONNX 为准，不依赖 W&B 云端。作业产出 `build_id` 与地址；检查点服务对每个检查点说得出能不能这样回放、不能的话为什么。`POST /api/checkpoints/{id}/replay-build` 是它的 HTTP 入口（2026-12-15 做的，本机从接口走通过一次）。本机真实环境里整条链走通过：提交训练 → 指标 → 检查点 → 回放场景包（10 MB）→ 浏览器里回放。

**在页面里载入自己的 ONNX（已实现，2026-12-15）**：不必先进场景包、不必重新发布网页。`load` 消息可以带 `policy_file`（文件名与字节）。Sim Host 用一个不依赖运行时的最小 protobuf 读取器读出文件自己声明的输入与输出（`web/src/sim-host/onnxMeta.ts`，已和 Python 的 `onnx` 库对着本机全部模型文件核对过），再和策略位的约定核对。核对的规则就是 mjswan `OnnxModule` 喂模型的方式：恰好一个输入（多于一个，引擎没有东西可喂，会静默不跑，所以事前拒绝）；float32；不超过两维时引擎按 `[1, 观测维数]` 喂，所以前导维得是 1 或开放、最后一维等于观测维数（或开放）；三维以上用模型声明的形状，元素数要正好等于观测维数；输出按位置取第一个，float32，展平后的个数等于动作数。有开放维时记下「这一维多长要跑起来才知道」。通过后保留策略位的配置、插件与观测项，只把 ONNX 字节换掉，走 `setPolicy`。引擎拒绝（头的形状对、计算图跑不起来）时场景先放回自己的策略继续跑，再以 `own_policy_failed` 报告这个文件；其它拒绝是 `not_onnx`、`policy_mismatch`、`no_policy_slot`。`loaded`、`state`、`episode_end` 都带着 `policy_file`，本地模型跑出的回合不会记在自带策略名下。文件只在浏览器内存里，不上传。

**VLA 回放（分两级）**：一级（承诺）——训练侧媒体，`GET /api/jobs/{id}/media` 列出，两端可看；二级（实验，默认关闭）——浏览器内闭环，能力位恒为 `false`，接口返回 `501` 并列出阻塞点：(1) LeRobot 无 SmolVLA ONNX 导出；(2) mjswan 策略接口无图像 / 语言观测项；(3) 需浏览器端分词器与流匹配推理循环；(4) 450M 级模型在 ONNX Runtime Web 中的可行性未验证。

### 5.9 仿真层

**场景包**是仿真的分发单元：一个目录、一个基路径 `/sim/<build_id>/`。

| 类型 | 生成方式 | 依赖 | 用途 |
| --- | --- | --- | --- |
| 内置 / 轻量 | `sim.builder` 按 mjswan **文档格式**写 `manifest.json`，MJCF 打成 `.mjz`，配上策略 JSON 与 ONNX，另写 `RoboSim.json` | 仅标准库 | 自有场景，两端皆可生成 |
| mjswan | 在**任务的环境**里运行后端写出的构建脚本，调 `mjswan.Builder`（mjswan 装在后端自己的目录） | 认得任务的环境（mjlab 或 mjrl-lab）；mjswan 0.14.0 | RL 任务连同它的策略的回放：内置的「跳跳 · 三足步态」、检查点的回放作业 |

已核实的事实：mjswan 0.14.0 读取根目录的 `manifest.json`（`format` ≤ 11，`version` 须为发行版本号）；旧式 `assets/config.json` 会被拒绝。两点在浏览器实测中才发现：(1) `policy_joint_names` 只列**策略驱动的关节**——引擎要求其中每个关节都有执行器，否则整个动作映射为空；(2) 动作项的 `actuator_names` 按**策略关节的名字**匹配（正则，沿用 mjlab 的 `find_joints_by_actuator_names`），不是执行器名。任一写错，动作项都被静默跳过：策略有输出，而机器人不动。场景内路径相对 `<project-id>/<scene-id>/`；`.mjz` 是 MJCF 目录树的 ZIP，顶层唯一的 `.xml` 作为入口，解包进 MuJoCo 虚拟文件系统的 `/working`。单线程 WASM 不需要 COOP/COEP；平台对 `/sim/*` 仍附带这两个响应头（对单线程包无副作用）。

**从任务构建回放场景包时，保真靠的是下面几条**（都是 2026-12-14 对着 mjswan 0.14.0 的源码、并在浏览器里跑出来才知道的；D14）：

1. **策略必须点名它驱动哪些关节**（`policy_joint_names`）。任务里由 Python 算的执行器规律——跳跳的舵机：PD 力矩再按实测的力矩—转速曲线限幅——只在关节已知时才被追踪成 ONNX；Builder 从导出文件的元数据（22 个关节）和动作项（20 个）都推断不出来时，只警告一声，然后留下裸的执行器：关节目标被直接当成力矩写出去。脚本按动作项算出关节名（带实体前缀、按关节顺序）连同默认姿态一起传进去。
2. **回合长度用训练时的**。任务的 play 配置把 `episode_length_s` 设成十亿秒。
3. **编码器偏置由构建抽一次**。任务的 `encoder_bias` 事件被 Builder 留给策略自己的配置；场景包没有「启动」可抽。脚本按任务的范围、用策略文件自己的字节做种子给每个驱动的关节抽一次，写进场景包。
4. **物理设置以最终场景为准**。Builder 报的 attach 冲突说的是中间状态；最终场景带着任务自己的 `sim.mujoco`（跳跳：0.005 秒、`implicitfast`、10 次迭代）。浏览器引擎读场景里的 `opt.timestep`，每拍走 `control_dt / timestep` 个物理步（这里是 4），和任务的 `decimation` 一样；执行器规律每个物理步跑一遍。
5. **命令类按类名绑定**。任务自己定义、整段继承 mjlab 某个命令类的类（mjrl-lab 的 `OperatorVelocityCommandCfg` 继承 `UniformVelocityCommandCfg`），要用它自己的名字登记到那个绑定上；不登记，这一项就被跳过，场景包随后在加载时被拒绝：指令观测没有了来源。
6. **不是 mjlab 函数的观测项追踪不了**：任务自己写的观测类（如 `jumper.posture` 的 `StridedHistory`）会让构建停在那一项上并说明原因。这样的策略要回放，MDP 得手写。
7. **Builder 的警告原样留下**：只留 `UserWarning` / `RuntimeWarning`，去掉 torch 导出器每次都说的那几条；同一条警告从几处发出只留一处；写进 `RoboSim.json` 的 `source.notes`，页面按出处折叠显示。

**构建完读回来核对，不合格就拒绝**（脚本加载场景包里的 MuJoCo 模型）：(a) 每个关节位置类的动作项，它点名的关节背后得有力矩规律——动作项自带 PD，或有追踪到的规律覆盖它，或 MuJoCo 的执行器自己按位置驱动；否则就是「裸执行器 + 关节目标」；(b) 场景的物理设置（步长、积分器、求解器、迭代次数、每拍步数）与任务的仿真配置逐项一致。脚本用自己的话报错（`RoboSim_BUILD_FAILED {reason}`），不再截一段 traceback。脚本里只依赖标准库的检查函数可以脱离任务环境单独运行，测试就是这么对着故意不合格的模型跑的。

还有一条同样只有跑起来才看得到：命令项的向量宽度必须恰好等于动作项驱动的关节数，否则整个动作项被静默跳过。

**`RoboSim.json`**（平台自有的场景元数据，与 mjswan 清单分离）：类别标签、一句话介绍、来源与许可、策略合约摘要、自由操纵的按键到命令项映射、演示指令、扰动方式、是否可录制、是否可评测、教程链接。

从任务构建的场景包里，**策略合约**是从追踪出来的 MDP 整理出来的：观测的每一项（一帧几维、堆几帧、来自哪个函数）、动作项（类型、缩放、是否加在默认姿态上、自带 PD 的刚度和阻尼）、指令项（取值范围、多久重抽）、随机化的每一项（什么时候、范围）、终止条件、**执行器规律**（来自哪个函数、管几个关节、任务自己的描述）、**回合长度**、**物理设置**（步长、每拍步数、积分器、求解器、迭代次数）与编码器偏置。后三样清单里没有，是构建结束时脚本汇报的。场景的 `source` 写明从哪个任务、哪个仓库、哪个策略文件构建的、什么时候构建的，以及构建时的提醒。

页面上关于这个策略**练到哪一步**的话，只写看到过的表现，并且只对来源对得上的那一次训练说（D15）：别的策略写「没有记录在案」。

**Sim Host 与宿主的集成面**：公开引擎提供 `commands.set`、`events.fire`、`play/pause/reset`、`captureThumbnail`、`cameraFeeds.attach` 与 MDP 状态；关节 / 根位姿 / 传感器经 `EnginePlugins` 的自定义项读取（`runner.getContext()` 可得 `mjModel` / `mjData`）。Sim Host 在注册时上报 `features`，后端与界面只相信上报的能力。

### 5.10 仿真代理通道 `/ws/sim`

| 方向 | 消息 |
| --- | --- |
| C→S | `register {scene_id, tools[], features[], controls[]}` → `registered {endpoint_id}` |
| S→C | `load {build_id, project_id, scene_id, policy_id\|null}` → `loaded {…}` / `error` |
| S→C | `command {id, value}`、`reset`、`play`、`pause`、`push` |
| S→C | `tool_call {call_id, session_id, name, arguments, timeout_s}` → C→S `tool_result {…}` |
| C→S | `state {episode, time, joint_pos?, root_pos?, …}`（节流遥测） |
| S→C | `record_start {dataset_id, episode_index, task, fps}`；C→S `record_frame {…}`、`record_episode {…}`；S→C `record_stop` |
| S→C | `eval_start {evaluation_id, episodes, max_steps, policy_id}`；C→S `eval_episode {…}`、`eval_done {…}` |
| 双向 | `ping` / `pong` |

主应用 ↔ Sim Host 之间用同样的消息形状经 `postMessage` 转发，Sim Host 自行连接 `/ws/sim`。

### 5.11 采集（采集台）

**数据集来源**：

| 来源 | 识别方式 | 说明 |
| --- | --- | --- |
| `download` | HF 缓存中的 `datasets--<org>--<name>/snapshots/*` 且含 `meta/info.json` | LeRobot 格式，可直接训练 |
| `sim` | `data/datasets/<id>/`，`source = "sim"` | 用户在仿真里操纵录制，RoboSim 原始格式 |
| `synthetic` | 同上，`source = "synthetic"` | 场景演示脚本生成，带随机扰动 |
| `real` | 同上，`source = "real"` | 真机采集（经 LeRobot 工具） |

**RoboSim 原始格式**：`dataset.json`（元数据：场景、fps、特征形状、任务说明、条数）+ `episodes/<6 位序号>.json`（`task`、`obs_state[T, Ds]`、`actions[T, Da]`、`commands[T, Dc]`、`timestamps[T]`、`terminated`、`images: [文件名]`）+ 可选的 JPEG 帧。每条可带一条指令文本，供 VLA 的语言条件使用。

**录制流程**：采集台创建数据集（`POST /api/datasets`）→ 后端经 `/ws/sim` 让 Sim Host 进入录制态 → 每帧上报 `record_frame` → 一条结束上报 `record_episode` 并落盘 → 达到条数或用户停止。**合成数据**走同一条通道，只是指令来自场景的演示脚本而非人。

**转换为 LeRobot 格式**：`POST /api/datasets/{id}/export` 创建 `dataset_export` 作业，在 lerobot 环境运行生成的脚本，用 LeRobot 自身的 `LerobotDataset` 接口写入，避免在后端复刻其格式。转换后数据集标记为“可训练”，训练台的 VLA 表单用 `--dataset.repo_id` + `--dataset.root` 指向它。

**真机采集**：`lerobot-record` 的参数高度依赖具体机器人型号，首版只展示可用性与命令模板，不提供一键启动。

### 5.12 评测（评测台）

**评测记录**：`{id, created_at, subject: {kind: "policy", build_id, policy_id} | {kind: "checkpoint", checkpoint_id}, method, status, config, results, error, job_id}`。

| 方式 | 机制 | 可用性 |
| --- | --- | --- |
| `browser` | Sim Host 重置并运行策略直到终止或步数上限，重复 N 回合，回报每回合的步数、时长、终止原因；可选“关闭策略”对照组 | 存在带策略且可评测的场景 |
| `server` | RL：mjlab `play`。VLA：`lerobot-eval` 只接它内置的几种环境，评测不了自定义场景，需要另写一个在 MuJoCo 里闭环运行策略的服务端运行器。都以作业形式运行 | 依赖对应训练能力；RL **待集成验证**，VLA 的运行器 **待实现** |
| `media` | 列出并播放作业媒体目录里的视频 | 恒可用 |

浏览器评测只说明策略在该仿真场景中的表现，响应体与界面都写明“不代表真机或训练环境的结论”。

### 5.13 RUA

分层对齐 uni-robot-agent：Agent（`rua.llm` + `LlmPlanner`）/ 编排（`rua.session`）/ Tool（`rua.tools`）/ Service（`rua.adapters`）/ Backend（Sim Host 内的执行器）。无 LLM 时用 `PresetPlanner` 按预置文件逐轮产出工具调用。

**工具注册表**（照搬上游 Clean Mode schema）：

| 工具 | 入参 | 必填 | 约束 |
| --- | --- | --- | --- |
| `move` | `profile?`、`targets`、`max_steps?`、`position_tolerance_m?`、`orientation_tolerance_rad?` | `targets` | `targets[]: {arm, pose: [x,y,z,roll,pitch,yaw], gripper? 或 gripper_opening_m?}`；`max_steps` 1–24 |
| `hold` | `steps?` | — | 1–40，默认 1 |
| `capture_scene` | `cameras?` | — | 省略 = 全部视角；不推进物理步 |
| `finish` | `status`、`summary` | 两者 | `status ∈ {success, failure, give_up}` |

反馈结构对齐上游：`call_ok`、`error`、state、feedback、`remaining_steps`、`snapshot_id`、`artifact_error`。**工具调用成功、Agent 完成、任务成功三者相互独立**：`finish` 只记录 Agent 申报，`task_success` 恒为 `null`。

**仿真宿主里的执行细节**（Sim Host 已实现，`web/src/sim-host/tools.ts`）：

- 一步是 0.2 秒，即十个 50 Hz 的控制步，每个结果的 `feedback.step_s` 写明。`max_steps` 只限本次调用；回合的步数预算取自场景的时限终止项。
- `pose` 是捏合点在**世界系**下的位姿，米与固定轴 XYZ 弧度。臂的工具在「底座—目标点」所在的竖直平面内俯仰：请求的 yaw 取目标点的方位角时姿态完全做得到，否则差出的角度如实报在 `orientation_error_rad`。各场景的 `rua.summary` 写明了坐标系、这个约定和实测的工作范围。
- 到位容差默认 1 厘米 / 0.1 弧度——场景自己的航点只隔 2–5 厘米，容差再松手就碰不到东西。带了开度的 `move` 等开度到位才返回；合到 0.5 以下并捏住东西也算到位，`opening_status` 为 `holding`，`held` 给出刚体名。
- `stop_reason` 取 `pose_reached` / `stalled` / `requested_step_budget` / `call_timeout` / `paused` / `aborted` / `native_end`。停滞指 1 秒内位置没有更近 1 毫米、方向没有更近 0.01 弧度。
- 回合在调用中途结束时立即返回 `native_end` 并暂停仿真；state 描述已结束的那个回合，场景若已自动重置则带 `next_episode_started`。随后的 `finish` 归到刚结束的那一回合。
- 参数不合法（臂名、量纲、范围）和仿真暂停，都在执行前以 `planning_rejected` 即时拒绝，`error` 里写明原因。

**会话循环**：初始观测 → 决策 → `tool_call` → 适配器执行 → 反馈 → 写入历史 → 下一轮。终止条件：`finish` / 超过 `max_turns` / 连续无有效工具调用 / 适配器不可用 / 取消。

**适配器**（`auto`）：有已注册且声明支持该工具的仿真端 → `sim`；否则 → `scripted`（预置反馈，字段 `source: "preset"`）。会话响应带 `adapter` 与 `warnings`，界面据此标注。

**LLM 接入**：OpenAI 兼容 `POST {endpoint}/chat/completions`（Ollama 的 `/v1` 即兼容端点），带 `tools` 做 function calling；不支持的端点退化为“输出单个 JSON 对象”的提示模式。默认只允许回环地址。

### 5.14 ROS 2 桥接

仅 Linux。`RosBridgeManager` 管理 `ros2 launch rosbridge_server rosbridge_websocket_launch.xml` 子进程（经 ROS 工具链环境启动，默认 `ROS_LOCALHOST_ONLY=1`），轮询 TCP 端口直至可连。

| 方法 | 路径 | 结果 |
| --- | --- | --- |
| GET | `/api/ros-bridge` | `{supported, status, ws_url, port, pid, reason, fix, log_tail, mappings}` |
| POST | `/api/ros-bridge/start` | `200`；非 Linux `403 {error:"ros_bridge_disabled"}`；未安装 `503 {error:"ros_bridge_not_installed", fix}`；已在运行 `409` |
| POST | `/api/ros-bridge/stop` | `200 {status:"stopped"}` |

话题映射如实区分支持程度：`/cmd_vel` → 速度命令项（支持，要求场景含速度命令组）；相机缩略图、episode 状态（支持）；`/joint_states`、`/imu/data`（需状态旁路插件，**未实现**）。验收不变：外部节点发布 `/cmd_vel`，浏览器中的机器人响应。

### 5.15 WAM（实验性）

进入前必须看到许可提示并确认。提示原文如实表述：Hub 元数据标注 Apache-2.0；另有非商用许可（CC BY-NC-SA 4.0）的说法，状态未决；模型为 gated，需自行获取权重。仅提供外部进程接入与健康检查；任何训练 / 微调入口返回 `501`。

### 5.16 远程训练

`/api/remote/*` 一律 `501 {error:"remote_unavailable"}`。

## 6. API 契约

错误体统一为 `{error: <code>, reason: <可读原因>, [fix]: <修复提示>}`。框架自己拒绝的两种情况也是这副样子：没有的地址 `404 not_found`，路径有而方法不对 `405 method_not_allowed`（带 `Allow`）。

**实现状态（2026-12-15）**：下面前十行（到场景包静态托管为止）已实现，在本机真实环境里启动服务逐个核对过；数据集、评测、RUA、ROS 桥、WMA、远程训练各路径被问到时回答 `501 {error: not_implemented, reason, fix}`（D8：说了没做，不装作有）；`/ws/sim` 未做，`/api/sim/endpoints` 恒为空。每个接口的机器可读说明由服务自己挂在 `/openapi.json` 与 `/docs`。装配在 `lab.py`：一份工具链注册表、一份能力声明、一份场景包注册表、一个作业管理器，接给 HTTP 路由、命令行与测试；入口是 `RoboSim serve`（另有 `capabilities`、`tasks`、`jobs` 三个查询命令）。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/capabilities`、POST `/api/capabilities/refresh` | 能力声明、强制刷新 |
| GET | `/api/overview` | 总览数据：各台的内容计数与最近活动 |
| GET | `/api/system/info` | 版本、数据目录、运行时长、作业与场景的数目 |
| GET | `/api/jobs`、POST `/api/jobs` | 列表；`{paradigm, config, force}` → `202`，能力不足 `403`（`force` 明说后放行，行不行在排计划时见分晓），校验失败 `422` |
| GET | `/api/jobs/{id}`、`/stream`、`/metrics`、`/logs`、`/media`、`/media/{name}` | 详情、SSE（先重放 `after=` 之后的、再续传）、指标快照、日志、媒体 |
| POST | `/api/jobs/{id}/cancel`；DELETE `/api/jobs/{id}` | 取消；删除（`?purge=true` 连同文件），成功 `204` |
| GET | `/api/jobs/schema`、`/api/training/tasks` | 每种作业的配置 JSON Schema 与默认值（强化学习另有按后端的默认值，以及只在 mjlab 脚本里才有的项与原因）；两个后端各自认识的强化学习任务 |
| GET | `/api/checkpoints`；POST `/api/checkpoints/{id}/replay-build` | 检查点列表；回放构建（VLA 返回 `501` 与阻塞点，其余不能回放的 `409` 并说原因） |
| GET | `/api/sim/builds`、`/api/sim/scenes`、`/api/sim/endpoints` | 场景包、场景清单（含 `RoboSim.json`）、已连接的仿真端 |
| GET | `/sim/{build_id}/...` | 场景包静态托管 |
| GET/POST | `/api/datasets`；GET `/api/datasets/{id}`、`/{id}/episodes/{n}` | 数据集列表 / 创建（`{name, scene_id, task, source}`）/ 详情 / 单条 |
| POST | `/api/datasets/{id}/export`；DELETE `/api/datasets/{id}` | 转 LeRobot 格式（作业）；删除 |
| GET/POST | `/api/evaluations`；GET `/api/evaluations/{id}`、`/stream` | 评测列表 / 创建 / 详情 / SSE |
| GET | `/api/rua/tools`、`/api/rua/presets`、`/api/rua/llm/models` | 工具 schema、预置规划、模型列表 |
| POST | `/api/rua/session`；GET `/api/rua/sessions`、`/{id}`、`/{id}/stream`、`/{id}/observations/{file}`；POST `/{id}/cancel` | RUA 会话 |
| GET/POST | `/api/ros-bridge`、`/start`、`/stop` | 见 §5.14 |
| GET/POST | `/api/wma`、`/api/wma/acknowledge`、`/api/wma/health` | 见 §5.15 |
| ANY | `/api/remote/*` | `501` |
| WS | `/ws/sim` | 仿真代理通道（§5.10） |

## 7. 安全与边界

| 风险 | 处理 |
| --- | --- |
| LLM endpoint 造成服务端请求伪造 | 默认仅允许回环地址；`rua.allow_remote_llm` 才放开 |
| 检查点 / 媒体 / 观测路径穿越 | 文件接口把解析后的路径限制在允许的根目录内 |
| ROS 桥接暴露到局域网 | 默认 `ROS_LOCALHOST_ONLY=1` |
| 训练进程残留 | 进程组终止 + 宽限后强杀；后端退出时清理所有子进程 |
| `extra_args` 任意开关 | 只接受 `--` 开头的 token，不得覆盖平台固定注入项 |
| WAM 许可 | 强制提示与确认，不提供训练入口 |
| 第三方场景与权重 | 仓库只分发本项目自制的资产；第三方资源由用户自行导入，界面显示其来源与许可 |

## 8. 测试与验收

**自动化测试**：命令构建逐项断言且有覆盖禁用项的反例；LeRobot 真实格式的指标行与精确步数重建；TFRecord 读取器；能力矩阵（OS × GPU × 工具链 × 两个强化学习后端）；作业生命周期（完成 / 失败 / 取消 / 重启中断）；SSE 补发；RUA 循环与预算；数据集发现与录制落盘；评测汇总；各 `403 / 501 / 503` 的错误体。

强化学习这一线的测试分两层。训练：一个替身的 `scripts/train.py`（认同样的开关、读同样的 `.env`、留同样的目录布局、写同样的指标事件）在**真实的作业管理器**上把整条链走一遍——提交、按迭代出现的指标、检查点、中途取消、失败时说到哪一步。回放：Builder 本身不跑（它要任务的环境），测的是围着它的一切——写给它的脚本与配置、脚本自己的检查函数（对着故意不合格的模型跑）、对它留下的东西做了什么、告诉了页面什么；清单的片段取自一次真实的构建。

**浏览器验收清单**（参照 dive-into-embodied-ai 的在线仿真验收项）：键盘与触屏操纵；松键即停；窗口失焦清零指令；暂停 / 重置；重复加载；加载失败后的重试入口；窄屏布局；浅色与深色。

**迭代验收**：

| 迭代 | 步骤 | 通过标准 |
| --- | --- | --- |
| 一 | 两端打开仿真台 | 内置场景可列出、可播放、可用键盘操纵；行为一致，无后端仿真依赖 |
| 一 | 仿真台 → 采集台 → 评测台走一遍 | 示例数据可生成并落盘；浏览器评测给出带对照的结果 |
| 二 | Ubuntu 提交 SmolVLA 微调 | 曲线步数正确；检查点被识别；Windows 上训练入口禁用且原因可见 |
| 二 | 配置了 mjlab 的 NVIDIA 机器上提交短训练 | 预热先跑；TensorBoard 指标出现；录像进入媒体列表 |
| 二 | 没有 NVIDIA 显卡的机器上（mjrl-lab）提交跳跳的短训练，再从最新的检查点构建回放场景包 | 指标按迭代出现、步数对；检查点被识别，最新的旁边有导出；场景包构建成功、读回来核对通过；浏览器里 20 秒一回合 |
| 三 | Ubuntu 启动 ROS 桥接并发布 `/cmd_vel` | `ws_url` 可连；浏览器中的机器人响应 |
| 三 | 自然语言指令（预置 / 本地 LLM） | 时间线完整呈现 指令 → 工具调用 → 执行反馈 → 下一步决策；执行来源标注清楚 |

## 9. 实施状态

截至 2026-12-15，开发在 `main` 上。「已验证」指有自动化测试，并且在真实浏览器或真实 MuJoCo 里跑过；没有验证的地方照实写。

| 模块 | 状态 | 怎么验证的 |
| --- | --- | --- |
| §5.1–5.3 进程模型、配置、环境注册表 | 已实现 | 测试 |
| §5.4 能力声明（显卡探测覆盖 NVIDIA 与 AMD） | 已实现 | 测试；本机实测 |
| §5.5–5.8 作业系统、日志归一化、事件流、检查点 | 已实现 | 测试；训练命令行逐个参数对照本机 LeRobot 0.4.4 的源码与帮助、mjrl-lab 的 `scripts/train.py`；mjrl-lab 那条路在本机真实环境里整链跑通 |
| §5.9 仿真层：场景包格式、ONNX 写入器、三个内置场景、场景的分类、从任务构建回放场景包 | 已实现 | 测试（212 个通过、4 个另需 onnx）；从任务构建的脚本在本机真实环境里对着 `jumper.tripod` 跑通，构建后的保真度核对通过；倒立摆的策略经真实 ONNX Runtime 求值、场景包经 mjswan 自带的读取器解析；机械臂两个场景在原生 MuJoCo 里演练到完成判据成立 |
| Sim Host（仿真台的内核） | 三个内置场景均已验证：倒立摆；机械臂的逆运动学遥操作、夹爪开合；抓取与双臂叠毛巾两个脚本演示；对话指令的工具 `move` / `hold` / `capture_scene` / `finish`（§5.13）；回合结束停在最后一帧并当场上报；一个真训练过的强化学习策略（跳跳）按训练时的执行器规律、物理步长与回合长度回放 | ZCode 内置浏览器（Chromium），手工操作并读取宿主自己上报的消息；尚无可重跑的自动化测试。逆运动学的控制律另有真实 MuJoCo 下的演练测试，包括实测出来的工作范围 |
| §4.5「一切可见」的内部视图 | 仿真台的第一块已有：控制回路的实时数字、逆运动学的目标与实际及关节限位、场景文件、正在运行的源码；画面里的目标标记；训练出来的策略的合约（看到什么、输出什么、怎么变成力、回合与物理、随机了什么、构建时的提醒）。采集台、训练台、评测台、部署台的内部视图未开始 | ZCode 内置浏览器（Chromium），三个场景手工验证 |
| §4 仿真台的界面 | 第一版已有，是工作台布局：左侧课程树（15 讲与四种分类）、一句话指挥（预置计划）、占满的视口与浮层、链路 / 场景 / 按键三个停靠面板、顶栏与状态栏。按讲次的操作指引与完成校验未开始 | ZCode 内置浏览器（Chromium）：切场景、三句话、演示、下一回合、面板互斥与让位，在 1920×1080、1280×720、1000×700、760×640 四种窗口下看过；手工验证，没有自动化测试 |
| §4 其余四个台的界面 | 未开始 | |
| §5.10 仿真代理通道 `/ws/sim` | 未开始 | |
| §5.11 采集、§5.12 评测 | 未开始 | |
| §5.13 RUA 的编排、§5.14 ROS 2 桥接、§5.15 WAM、§5.16 远程训练 | 未开始 | |
| 强化学习的训练（mjrl-lab，处理器） | 后端已完成：工具链与探针、能力判定（两个后端）、执行器与分派、检查点；提交走 HTTP 接口。训练台的页面未开始 | 替身脚本在真实作业管理器上的端到端测试；本机真实环境里整链跑通（120 次迭代 172 秒，5643 个指标点，四个检查点） |
| 强化学习的回放：跳跳 | 已有：`jumper.tripod` 加一个真训练过的策略 → 场景包 → 浏览器。面板如实写着这个策略站得稳、还跟不上速度指令 | 浏览器里 1000 步 / 20 秒「时间到」、实时 ×1.00；构建后的保真度核对；抓到过一次不保真的场景包并修掉（D14） |
| 载入自己训练的 ONNX（§5.8） | 已有：仿真台顶栏与单独打开的视口页都能选一个本地 `.onnx` 文件，核对后换到当前场景的策略位上跑；拒绝时说明原因；引擎拒绝时放回自带策略 | 无界面 Chromium 里按脚本验证（40 项检查）：同一个随机种子下连换三次策略，和自带策略字节相同的文件回合结局逐位相同（终点 20 个关节位置最大差 0，同一步上的动作 51/51 全同），另一个检查点明显不同（最大差 0.35 弧度，49 个抽样全不同）；三种放不进的文件与一种计算图坏的文件都被拒绝，画面上写着原因和修法 |
| 画面停在回合结束帧时换策略 | 已修（2026-12-15）：原先换完成功却停在第 0 步，要手动点「运行」；现在新策略的第一回合立刻开跑，手动暂停的仍保持暂停 | 同上：倒立摆倒杆后切回「平衡控制器」，三秒半内回到运行中、走到第 184 步 |
| 强化学习的回放：MicroDuck | 未开始：要从上游取资产与任务；树里如实标着「待做」 | |
| 回合结束的文案 | 缺口：界面把不是「时间到」的结束一律写成「任务完成」，倒立摆倒杆也这么写；场景描述里缺「这条终止条件算成功还是失败」一项 | 倒立摆倒杆时在页面上看到 |
| 强化学习的训练与回放：mjlab 后端（NVIDIA 显卡） | 待集成验证：代码与测试都有，本机没有 NVIDIA 显卡 | |
| §6 API 契约与应用装配（`lab.py`、`app.py`、`api/`、`cli.py`） | 已实现：`RoboSim serve` 启动服务，§6 表里到场景包托管为止的接口都有；没做的如实 `501`；`/ws/sim` 未做 | `tests/test_api.py`（FastAPI 的测试客户端，探针是假的、训练执行器换成空跑的）：装配与接线、拒绝的措辞（403 / 422 / 404 / 409 / 501 / 405）、事件流的重放与续传、取消与删除。本机真实环境里 `RoboSim serve` 启动后逐个用 curl 核对，并从接口提交一次跳跳训练（8 个环境、3 次迭代，5 秒，85 个指标点、两个检查点），再从它的检查点构建出回放场景包 |
| 部署成静态网页（GitHub Pages 等） | 已有：构建全用相对路径（`vite build --base ./`），`web/scripts/deploy-pages.mjs` 把构建作为一次提交推到指定分支（分支、远端是参数）；后端不在线时只有仿真台能开，其余的台本来就未开始 | 本机把构建挂在任意三层子路径下用浏览器打开：仿真台加载、倒立摆 120 fps 运行、跳跳加载无报错。GitHub Pages 上发布后实测过：打开、跳跳在线加载并跑完回合、载入本地 ONNX |

真实训练里，mjrl-lab（处理器）的一条已经在本平台里端到端跑过：提交作业、训练出检查点、构建回放场景包、在浏览器里回放。LeRobot 与 mjlab 的还没有：执行器的命令行是对的，但「提交一个作业并训练出检查点」这条链路要在它们各自的环境里验证（本机的 LeRobot 环境没有可用的数据集与权重来源，huggingface.co 不可达；mjlab 要 NVIDIA 显卡）。mjrl-lab 那条已经从 HTTP 接口走通过，训练台的页面还没有。

## 10. 与微课的对齐

Lab 是微课《RoboOH 具身智能实战》的在线实操环境。课程 15 讲、8 个模块，任务驱动、以实践为主，每讲一个实操作业和三条可检查的验收标准。Lab 的组织方式因此定成两条：

**五个工作台。** 课程大纲规定在线 Lab 有仿真台、采集台、训练台、评测台、部署台，§4 的信息架构按此扩展：部署台做模型导出、转换（量化）前后的精度对比与延迟预算；没有板子的学员在那里完成第 14 讲的全部作业。

**操作指引跟着讲次走。** 每一讲在 Lab 里是一串步骤，每一步是「讲一个概念 → 在工作台里做一个真实操作 → 系统确认这一步完成了」。完成条件对着该讲的验收标准来定，能由程序检查；进度保存在浏览器里。作业只给任务和验收标准，不替学员设计方案，这与教案的写法约定一致。左侧的树已经按讲次排好，每一讲写着 Lab 做到了哪一步；步骤与完成校验还没做。

| 讲 | 在 Lab 里要能做的事 | Lab 现状 |
| --- | --- | --- |
| 1 | 仿真台选「叠衣服」，输入一句指令，看到动作序列与「任务完成」；环境检查单 | 一句话指挥里点「把这件 T 恤叠好」就能做到；环境检查单未做 |
| 2 | 网页终端跑 `ros2` 命令；在工作区写节点，订阅图像与关节状态 | 未开始 |
| 3 | 向仿真机器人发关节指令，画面里看动作；给出动作契约表 | 键盘与逆运动学发指令已有；ROS 2 话题桥与动作契约表未做 |
| 4 | 采集台遥操作录 30 条带指令的演示，逐帧回看；数据集解读卡 | 未开始 |
| 5 | 训练台用 ACT 训练；评测台跑不少于 20 局；失败归因四分类 | 作业系统已有；页面与评测未做 |
| 6–7 | 微调 SmolVLA；同一检查点换指令；建测试集、补数据、重训 | 训练执行器已有；评测未做 |
| 8–9 | 世界动作模型的想象与打分 | 未开始 |
| 10–12 | 建技能包并登记；Agent 编排；RUA 回路与授权对照 | 未开始；仿真端的工具调用已有 |
| 13 | 同一任务三条路线对比 | 未开始 |
| 14 | 部署台：转换、精度对比、延迟预算 | 未开始 |
| 15 | 毕业设计「收拾桌面」：叠衣服、收杯子、扔垃圾 | 叠衣服已有；其余未做 |

场景按课程的任务命名：**收杯子、叠衣服、扔垃圾**，以及综合三者的「收拾桌面」。第 1 讲练习里的「把这件 T 恤叠好」对应叠衣服场景。每个场景包的 `classification` 写明它属于哪几讲、哪些开发范式、哪个本体，左侧的树据此归类。

**两条不在课程主线、但 Lab 必须支持的能力：**

- **逆运动学。** 课程把它归为底座细节、不展开推导。Lab 里它是机械臂遥操作的基础：操作者给捏合点的位置和工具俯仰角，`RoboSim_ik` 解出关节目标。界面提供关节空间与笛卡尔空间两种操作方式，教程里作为进阶旁支。
- **强化学习。** 课程以模仿学习为主。Lab 保留强化学习范式：选任务、训练、导出 ONNX、回到浏览器回放并评测——引擎的策略接口正是「状态向量 → ONNX → 关节动作」。用户点名的两个例子是跳跳（Jumper，22 自由度螃蟹机器人）与 MicroDuck。Lab 把它接成两段，各自如实：(1) **训练**有两个后端——mjlab（NVIDIA 显卡）和 mjrl-lab（处理器；本机 `study/jumper` 的仓库，内置 mjlab 与 rsl_rl，训练环境是 conda 的 `jumper`）。后端已完成，本机真实环境里跑通；没有 NVIDIA 显卡的机器也能训练，只是规模小：任务默认 4096 个并行环境，处理器上开 64 个。(2) **回放**把任务连同训练出的策略构建成场景包，浏览器按训练时的样子驱动它。跳跳的 `jumper.tripod` 已有，带着一个处理器上练到迭代 9498 的策略——站得稳，还跟不上速度指令（§5.9、D15）。MicroDuck 要从上游取资产与任务，未开始（2026-12-14）。

**术语**按教案的约定：Agent 不译；WAM = World Action Model（世界动作模型）；System 1 叫「动作策略」，技能是把策略封装成能调用的能力；四种范式并列：VLA、WAM、Agent 编排、RUA。

**由此新增、原设计没有的 Lab 能力：** 网页终端与 ROS 2 话题桥（第 2、3、10–12 讲）；数据集解读卡；评测的失败归因四分类（感知错、策略错、指令理解错、执行与环境错）；测试集（指令文本加场景摆放），失败样本回采集台补录；移动操作模型 LeKiwi（SO-101 装在三轮全向底盘上），为 Agent 控制打基础。
