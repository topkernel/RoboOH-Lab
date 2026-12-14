# RoboOH-Lab 设计评审

- 评审对象：原始设计文档（RUA 与 ROS 2 补全版），2026-12-14
- 评审日期：2026-12-14
- 评审方法：不依据记忆或印象，逐条对照**可取得的证据**——本机已安装软件的源码与 CLI 帮助、上游仓库源码、npm 包内类型声明、上游文档、包索引元数据
- 配套文档：修正后的可实现设计见 [DESIGN.md](DESIGN.md)

---

## 1. 结论摘要

原始设计的产品定位、分层理念和大方向是站得住的：Ubuntu 训练 / 两端浏览器观看、mjswan 零后端仿真、对齐 uni-robot-agent 的 RUA 分层、WAM（世界动作模型）只标注不裁决，这些都经核实成立，予以保留。

问题集中在**“接口层”**：文档对若干上游工具的接口做了想当然的假设，其中 3 处会导致对应功能按原文无法实现（见 §3 的 R1–R3），另有若干处与真实 CLI/schema 不符。此外文档默认开发机是 NVIDIA + 可直连 Hugging Face，而当前开发机两条都不满足（见 §2），能力判定逻辑需要细化。

| 等级 | 数量 | 含义 |
| --- | --- | --- |
| 阻塞 | 3 | 按原文无法实现，验收条件不可能达成，必须改设计 |
| 重要 | 8 | 能做但按原文做会出错，或接口与事实不符 |
| 一般 | 9 | 缺口、欠定义或有待核实的说法 |

---

## 2. 开发机环境事实

设计文档隐含“Ubuntu = 可训练、有 CUDA、能连 Hub”的假设。当前开发机的实测情况：

| 项 | 文档假设 | 实测（2026-12-14） |
| --- | --- | --- |
| GPU | NVIDIA（pynvml 探测，RTX 3090/4090 举例） | **AMD Radeon RX 7900 XT 20GB** + 核显；无 `nvidia-smi` / `nvcc` |
| 训练后端 | CUDA | conda 环境 `lerobot` 内是 `torch 2.5.1+rocm6.2`，`torch.cuda.is_available()=True`（PyTorch 在 ROCm 上仍把设备叫 `cuda`） |
| LeRobot | 未指定版本 | 0.4.4，`lerobot-train` 可用；未装 onnx / tensorboard / peft / pynvml |
| ROS 2 | 完整 ROS 2 环境 + rosbridge_suite | conda 环境 `ros-humble`（RoboStack），有 `ros2`，**未安装 rosbridge_suite**；`/opt/ros` 不存在 |
| Hugging Face | 可直连 | **`huggingface.co:443` 连接超时**；`hf-mirror.com` 可达；缓存里有 SmolVLM2-500M 骨干和两个数据集，**没有** `lerobot/smolvla_base` |
| 本地 LLM | 1B–4B 量化模型 | Ollama 0.34.2 在跑，仅有 qwen3.8:27b（17.7GB） |
| Node | 未指定 | 22.22.1（mjswan npm 包声明构建需 ≥ 24.19） |

直接后果：文档 §6.1 的 `training_enabled = Linux 且 CUDA 可用` 在本机判不出来（没有 CUDA，但 VLA 经 ROCm 实际可训）。**VLA 与 RL 必须分别判定**，硬件探测必须覆盖非 NVIDIA 情况。

关于 RL 在 AMD 上的可行性需要说准确：mjlab README 写的是 “requires an NVIDIA GPU for training”，PyPI 发行版只依赖 `warp-lang` / `mujoco-warp` 的 CUDA 构建，所以**官方安装方式下本机不可训**。但 `dive-into-embodied-ai` 的 AMD 专区记录了另一条路：在 Radeon AI PRO R9700（`gfx1201`）上从源码编译 `ROCm/warp` 与 `ROCm/mujoco_warp` 实验分支（ROCm Warp 1.13.0+rocm.0、ROCm MuJoCo Warp 3.8.1、mjlab 1.3.0），并打了三处兼容补丁后跑通 PPO，吞吐约 4,000 steps/s（256 envs）。该教程自己把它标为“实验后端……不是 AMD 对所有 Radeon / Instinct 型号的兼容承诺”。本机是 RX 7900 XT、未装 ROCm SDK，走不了这条路。因此能力判定不应看显卡厂商，而应在 mjlab 环境里**实际探测** warp 能否用上 GPU。

---

## 3. 发现清单

### 阻塞级

#### R1 VLA 的“ONNX 导出 → mjswan 浏览器闭环回放”在当前工具链下无法实现

- **位置**：§8.3、§11 迭代二验收（“提交 SmolVLA 微调 → loss 曲线 → 浏览器 mjswan 回放”）。
- **事实**（两个独立的阻塞点，任一都足以否决）：
  1. LeRobot 0.4.4 没有 SmolVLA → ONNX 的导出路径。在本机 `lerobot` 包源码中检索 `onnx`，只命中 `xvla` 与 `wall_x` 两个无关模型文件；训练环境也没装 `onnx`。
  2. mjswan 的策略接口是“**状态向量 → ONNX → 关节动作**”。`add_policy` 的观测项（`mjswan.envs.mdp.observations`）只有基座角速度、重力投影、关节位置/速度、上一动作、命令等向量项；动作项只支持 `JointPositionActionCfg` 与 `JointEffortActionCfg`；**没有图像观测项，也没有语言输入**。SmolVLA 的输入是 RGB + 本体状态 + 语言 token，输出是 50 步动作块，靠 10 步流匹配去噪得到——它不是这个接口能表达的模型。
- **影响**：迭代二的验收条件不可能达成；若照原文实现一个“导出 ONNX”按钮，只能是一个不工作的按钮。
- **修正**：VLA 回放分级——
  - **一级（承诺）**：训练侧 rollout 媒体。文档 §8.2 本来就写了“关键帧或短片段写入媒体目录”，把它扩展为 VLA 的正式回放路径，两端浏览器都可看。
  - **二级（实验，默认关闭）**：浏览器内 VLA 闭环，需要自建 ONNX 导出 + 浏览器分词器 + 流匹配推理循环，作为独立技术验证项，能力位 `vla_browser_replay` 在验证通过前恒为 `false`，界面上如实说明原因而不是给一个假按钮。
  - 浏览器闭环回放的承诺对象改为 **RL 策略**（mjlab → mjswan，这是 mjswan 的原生路径）。

#### R2 mjswan 公开引擎 API 不提供仿真状态的读出与写入

- **位置**：§4.3（“mjswan 仿真中的关节状态、IMU、相机数据通过桥接发布为 ROS 2 topic”）、§8.2（“训练执行器将仿真状态……以轻量流推送，浏览器端用 mjswan 渲染能力独立绘制”）。
- **事实**：`mjswan@0.14.0` 的 `MjswanEngineState` 只包含运行阶段、命令描述与取值、调试可视化、相机源描述、MDP 的 episode/时间/终止事件、交互模式等；**没有关节角、根位姿、IMU、接触**。引擎对外动词是 `loadScene / setPolicy / play / pause / reset / camera / commands.set / events.fire / captureThumbnail / cameraFeeds.attach`，**没有“从外部设置 qpos”**。mjswan 的定位是策略在浏览器内闭环推理（obs → ONNX → action → step），不是外部状态的渲染器。
- **影响**：ROS 2 桥接按原文发布不了关节状态和 IMU；§8.2 的“浏览器绘制训练端推送的状态”没有入口。
- **修正**：
  - ROS 2 桥接的能力如实拆分：**下行**（ROS → 仿真）用 `commands.set`，可行；**上行**能做相机图像、命令回显、episode 事件；关节状态/IMU 需要走 `EnginePlugins`——自定义观测/命令项可经 `runner.getContext()` 拿到原始 `mjModel`/`mjData`，这是有文档的受信任扩展通道，实现时先做技术验证并在能力声明中如实报告。
  - RL 的训练中可视化改用 mjlab 自带能力：`--video`（训练录像）和 `uv run play --viewer viser`（Web 查看器，可 iframe 嵌入）。
  - RUA 的工具执行同样依赖状态读出，见 R3。

#### R3 RUA 缺少“执行结果回传”通道，LLM 闭环不成立

- **位置**：§5.2、§9.4。
- **事实**：§9.4 只定义了服务器 → 浏览器的 SSE 流（`tool_call / feedback / decision` 事件）。但 §5.2 的流程是“平台解析工具调用，通过 Adapter 转换为 mjswan 仿真中的动作……执行结果反馈给 LLM”。仿真在浏览器里，LLM 循环在后端——**工具调用需要下行、执行反馈需要上行**，而架构图里唯一的双向通道标注的是 “WebSocket (ROS bridge)”，API 一节没有定义任何浏览器 → 后端的执行反馈消息。若没有仿真接入，文档也没说 `feedback` 事件从哪来。
- **影响**：按 §9 实现出来的后端无从获得 `feedback`，只能伪造。
- **修正**：补充一条 **WebSocket 仿真代理通道**（`/ws/sim`）：浏览器仿真端注册其可执行的工具与状态能力，后端下发 `tool_call`，仿真端回传 `tool_result`（对齐 uni-robot-agent 的反馈字段）；SSE 继续只负责给界面看。没有仿真端接入时回退到“预置反馈回放”，并在界面上明确标注“无仿真执行”。

### 重要级

#### R4 RUA 工具调用示例与 uni-robot-agent 的真实 schema 不符

- **位置**：§5.2 示例 `{"tool": "move_to", "params": {"x": 0.3, "y": 0.1}}`。
- **事实**：uni-robot-agent 的 Clean Mode 工具是 `move / hold / capture_scene / finish`（这一组名称文档写对了）。但真实入参是：
  - `move`：`{profile?, targets: [{arm, pose: [x,y,z,roll,pitch,yaw], gripper? | gripper_opening_m?}], max_steps?: 1..24, position_tolerance_m?, orientation_tolerance_rad?}`
  - `hold`：`{steps?: 1..40}`
  - `capture_scene`：`{cameras?: [...]}`（省略 = 全部视角）
  - `finish`：`{status: "success"|"failure"|"give_up", summary: string}`，两者必填
  - 反馈字段：`call_ok`、`error`、`state{state_version, native_steps, ended}`、`feedback{pose_reached, targets_reached, stop_reason, steps_executed, arms{...}}`、`remaining_steps`、`snapshot_id`、`artifact_error`
- **影响**：既然声明“对齐 uni-robot-agent 工具语义”，`move_to(x, y)` 这种自造格式就不成立；反馈字段也需要对齐，否则“工具调用成功 ≠ 任务成功”这类关键语义无法表达。
- **修正**：平台的工具注册表以真实 schema 为准，LLM 看到的 function schema 与界面时间线展示的调用记录同源。

#### R5 LeRobot 不写 TensorBoard 事件文件

- **位置**：§8.1（“读取 output_dir 下 TensorBoard event 文件”）、§10（“TensorBoard event + W&B 本地/在线”）。
- **事实**：LeRobot 0.4.4 的训练脚本只有两条日志路径——启用 wandb 时走 W&B，否则 `logging.info(train_tracker)` 打到 stdout（并提示 “Logs will be saved locally.”）。训练环境里没有安装 tensorboard，源码中也没有任何 TensorBoard 写入。（对比：mjlab 依赖 `tensorboard>=2.20.0`，确实会写。）
- **另外**：stdout 里的步数是 `format_big_number` 的格式（0 位小数 + K/M 后缀），例如 1200 和 1400 都打成 `step:1K`，**是有损的**。
- **修正**：LeRobot 走 stdout 解析；步数用“指标行序号 × log_freq”精确重建，粗略值只做一致性校验。

#### R6 `lerobot-train` 的调用方式与文档不符

- **位置**：§6.2（“参数包括 `--policy.type=smolvla`、`--policy.device=cuda`、`--output_dir`”）。
- **事实**（本机 0.4.4 的 `--help` 与 `configs/train.py`）：
  - 策略必须通过 `--policy.path=<预训练策略>` 加载（如 `lerobot/smolvla_base`）；只给 `--policy.type=smolvla` 时 `load_vlm_weights` 默认为 False，等价于从零训练专家而不是微调。
  - `output_dir` 已存在且不是 resume 时直接抛 `FileExistsError`——每次作业必须用全新的输出目录。
  - 实际存在的相关开关：`--dataset.repo_id/--dataset.root`、`--steps`、`--batch_size`、`--save_freq`、`--save_checkpoint`、`--log_freq`、`--num_workers`、`--resume`、`--wandb.enable/--wandb.mode`、`--policy.freeze_vision_encoder`（默认 true）、`--policy.train_expert_only`（默认 true）、`--peft.*`（LoRA，属可选额外依赖 `lerobot[peft]`，本机未装）。
- **修正**：命令模板按真实开关生成；LoRA 档位在工具链探测里检查 `peft` 是否可用。

#### R7 硬件探测与能力判定过窄

- **位置**：§6.1、§6.4、§10（“pynvml”）。
- **事实**：见 §2。pynvml 只认 NVIDIA；本机 `cuda_avail=True` 实为 ROCm。
- **修正**：探测分后端——NVIDIA 用 pynvml，AMD 读 sysfs（`mem_info_vram_total`），再在训练环境里探测 torch 是否可用及其加速类型；`vla_supported` 与 `rl_supported` 分别判定，各自带 `reason`，各自带“怎么才能用上”的提示（RL 在 AMD 上指明需要 ROCm 实验分支，见 §2）。§6.4 的显存档位对 VLA 不限厂商；对 RL 只在 GPU 后端探测通过时才给出推荐。

#### R8 “mjlab-to-mjswan”不是独立工具，且 mjswan 的 mjlab 路径依赖 W&B 云端

- **位置**：§3.1、§8.3。
- **事实**：不存在名为 `mjlab-to-mjswan` 的包；该路径内置在 mjswan 里（`mjswan.Builder.from_mjlab(task_id, run_path=...)`、`add_mjlab_scene`、`add_policy_from_wandb`）。`run_path` 指向 W&B 云端 run，并要求同时装了 mjlab 和 torch。离线训练（`WANDB_MODE=offline`）没有云端 run 可取。
- **补充事实**：mjlab 的 runner **每次保存检查点都会同时导出带元数据的 ONNX**，落在本地日志目录 `{log_root}/{experiment_name}/{时间戳}[_{run_name}]/`。所以离线路径应当用本地检查点 + 本地 ONNX，经 `add_policy` 挂到 `add_mjlab_scene` 的场景上。
- **修正**：构建路径以本地文件为准，W&B 路径作为可选项。

#### R9 能力声明字段不全、命名不一致

- **位置**：§6.1 的 `PlatformCapability` 与 §9.1 的 JSON。
- **事实**：Python 类里是 `reason: str`，JSON 里是 `training_reason`；两者都没有表达“能否构建 mjswan 场景包”“RUA 的 LLM 是否可用”“远程训练是否可用”“各工具链是否就绪”。
- **修正**：统一为 `training_reason`，并补齐 `sim_build_supported`、`rua_llm`、`remote_training_supported`、`toolchains` 等字段，每项都带可读的 `reason`。

#### R10 工具链之间存在版本冲突，平台核心不能与它们同环境

- **位置**：§2 架构、§10。
- **事实**：mjswan 钉 `mujoco==3.11.0`、`onnx>=1.20`，其 npm 包依赖 React 18；mjlab 要求 `mujoco~=3.11.0`、`mujoco-warp~=3.11.0`、Python < 3.14；本机 `lerobot` 环境是 `mujoco 3.8.1`。
- **修正**：平台后端保持轻依赖，通过**环境注册表**调用各工具链（conda 环境 / uv 工程 / 系统路径），启动时探测并缓存各自的可用性。

### 一般级

#### R11 mjswan 的嵌入方式需要定死

- **位置**：§3.2（“通过 iframe 或 npm 包嵌入”）。
- **事实**：mjswan 的无头引擎 `createEngine` 是纯 TS（“no React”），支持“字节进、快照出”，`mjswan/manifest` 可解析构建产物的 `config.json` 并由宿主自己切换场景/策略；单线程 WASM **不需要** COOP/COEP（只有 `mt=True` 需要）。挂在子路径下必须设置 `Builder(base_path=...)`。React 18 依赖会与宿主的 React 19 冲突。
- **补充事实**：mjswan 的文档页与代码已经脱节。文档的“输出结构”一节写的是 `assets/config.json` 与 `<project-id>/assets/<scene-id>/`，而 0.14.0 的代码读取的是根目录的 **`manifest.json`**（带 `format` 版本号，读取器最高认到 11），遇到只有 `assets/config.json` 的旧产物会直接报错要求重新构建。实现以代码为准。
- **修正**：主应用用独立 iframe 承载“Sim Host”页，内部用 npm 引擎，经 `postMessage` RPC 与主应用通信——隔离 React 版本、WASM 与 WebGL 资源；mjswan 构建出的静态站作为零依赖的备用 iframe。平台自制的场景包直接按 `manifest.json` 文档格式生成，与 Builder 产物走同一条加载路径。

#### R12 训练中的行为可视化需要落到具体机制

- **位置**：§8.2。
- **事实**：见 R2。mjlab 有 `--video`（按 `video_interval` 录 `video_length` 帧）与 `play --viewer viser`；LeRobot 的 VLA 需要配置 `--env.*`（gym 环境）才会做评估 rollout。
- **修正**：RL 用 mjlab 自带能力；VLA 的训练中 rollout 依赖评估环境配置，作为可选项而非默认承诺。

#### R13 网络与环境变量注入

- **事实**：huggingface.co 不可达；训练进程默认会去连 Hub 并长时间挂起。
- **修正**：执行器向训练进程注入可配置的 `HF_ENDPOINT`、`HF_HUB_OFFLINE`、超时等环境变量，并在任务事件里显式标记“provisioning（下载/准备）”阶段。

#### R14 WAM 许可状态只能部分核实

- **事实**：经 hf-mirror 取到 Hub 元数据：`license: apache-2.0`，且模型是 `gated: auto`（需要登录并同意条款）。**模型卡一侧的 CC BY-NC-SA 4.0 本机未能核实**——取到的 README 中没有许可字样，GitHub 仓库的 license 字段为 `NOASSERTION`（非标准许可文件）。
- **修正**：界面上的提示如实写“Hub 元数据标注 Apache-2.0；另有非商用许可的说法，状态未决”，不替任何一方下结论；并注明模型为 gated，需用户自行获取权重。

#### R15 “按 `sys.platform` 二分”过于粗糙

- **事实**：Linux 上也可能没有 NVIDIA GPU、没装 rosbridge；Windows 上 pynvml 可用但没有训练栈。
- **修正**：操作系统只作为**硬门槛**（训练、ROS 桥接、mjswan 构建仅在 Linux 暴露），门槛之内再按运行时探测结果分别给出能力与原因。

#### R16 “kernel 预热”的说法未能从上游文档核实

- **事实**：未检索到明确记录该行为的上游文档；但 CUDA 版本不匹配会表现为运行时报错是合理的。
- **修正**：实现为**可选的预热作业**（1 次迭代 × 极少环境数，在正式作业前运行），并在作业阶段里如实显示“预热中 / 第一个指标出现前”，不宣称具体在编译什么。

#### R17 作业系统欠定义

状态机、排队与 GPU 并发、取消（进程组终止）、后端重启后的作业恢复、输出目录分配，文档均未定义。设计文档 §5 给出完整定义。

#### R18 流式通道欠定义

SSE 的事件类型集合、断线重连后的补发（`Last-Event-ID`）、心跳、慢客户端的背压、每作业事件环形缓冲上限，均需定义，否则长时间训练的曲线会丢点。

#### R19 安全边界欠定义

ROS 桥接端口、LLM endpoint URL（服务端请求伪造）、检查点路径（目录穿越）、仿真构建产物的托管路径，都需要校验规则。

#### R20 任务 ID 不能硬编码

mjlab 的任务 ID 形如 `Mjlab-Velocity-Flat-Unitree-G1`；Go2 的确切 ID 检索结果里没有确认。设计上用 `uv run list-envs` 在运行时发现，而不是写死。

---

## 4. 经核实成立、予以保留的内容

- mjswan 的技术栈（MuJoCo WASM + ONNX Runtime Web + three.js）、Apache-2.0 许可、静态产物形态、单线程 WASM 适合回放而不适合训练级并行仿真。
- mjlab 的命令形态 `uv run train <TASK> --env.scene.num-envs N`、`uv run play`、`uv run demo`；官方发行版训练需 NVIDIA GPU（AMD 需 ROCm 实验分支，见 §2）。
- SmolVLA 默认 `freeze_vision_encoder=True`、`train_expert_only=True`；“全量微调在 24GB 卡上不成立”与默认冻结配置一致。
- rosbridge 方案本身可行，默认端口 9090。
- uni-robot-agent 为清华与伯克利开源、MIT 许可、分层为 Agent / Orchestration / Tool / Service / Backend；Clean Mode 工具集为 `move / hold / capture_scene / finish`；“工具调用成功、Agent 完成、任务成功三者相互独立”的原则。
- WAM “平台只标注，不裁决”的原则；远程训练“预留不等于可用”。

## 5. 未能核实、不应作为实现依据的说法

以下说法未找到可取得的证据，实现中不作为依赖，仅作为文档原作者的陈述保留：

- mjlab 的具体吞吐与显存数字（4096 envs、约 60,000 steps/s、约 11GB 等）。
- SmolVLA “约 450M 参数、推理显存 1–2 GB”等数字。
- `robot-unitree-go2-mujoco`、`@io-ai.tech/robot_viewer` 两个项目的架构与“10ms 以内”延迟。
- “MuJoCo Warp 的 GPU kernel 首次运行时 JIT 编译”的上游出处（见 R16）。
- WAM 模型卡的 CC BY-NC-SA 4.0 声明（见 R14）。

核实手段本身的限制：本机无法直连 huggingface.co，WAM 的核实经 hf-mirror 间接完成；mjlab 与 mjswan 的 Python 构建侧无法在本机运行验证（无 NVIDIA GPU），相关设计标注为“待集成验证”。

---

## 6. 增补：关于按工作台组织产品（2026-12-14）

评审初稿完成后，项目方提出按“仿真台 / 采集台 / 训练台 / 评测台”四个工作台组织产品，并要求界面以初学者“一看就会”为目标，参考 BotLab 与 dive-into-embodied-ai。以下是据此补充的核实与判断；配套课程在此之上还有部署台，共五个台，落地设计见 [DESIGN.md](DESIGN.md) §4、§10。

### 6.1 两个参考方案是什么

| 参考 | 是什么 | 与本项目的关系 |
| --- | --- | --- |
| [dive-into-embodied-ai](https://github.com/datawhalechina/dive-into-embodied-ai) | Datawhale 的开源教程（文档站 + 实战代码），不是平台产品 | 其“在线仿真”是一个零配置的浏览器仿真页，交互设计可直接参考 |
| BotLab（站点内产品名 MotionCanvas） | 地瓜机器人（D-Robotics）的浏览器端**节点图实验台**，闭源，无可复核源码 | 形态上最接近本项目的仿真层：观测 → 张量处理 → ONNX 推理 → 控制 → MuJoCo 步进 |

“BotLab”这个名字没有唯一匹配。GitHub 上不存在同名且覆盖“采集—仿真—训练—评测”的开源平台；以上采用的是 `ImChong/Robotics_Notebooks` 维基条目中记录、地址为 `botlab.enkeebot.com` 的那个。若项目方指的是另一个项目，界面设计里“借鉴节点图链路可视化”这一条需要复核。

### 6.2 判断

**应当采用工作台式的组织，并作为顶层导航。** 理由：

1. 原始设计的界面按技术模块切分（训练 / 回放 / RUA / ROS / WAM），是开发者视角；初学者的心智模型是工作流——“先有个能动的机器人 → 示范几遍 → 拿去学 → 看学得怎样”。仿真、采集、训练、评测四个工作台正是这四步；课程大纲在此之上还有部署台，见设计文档 §10。
2. dive-into-embodied-ai 的组织方式印证了这一点：先给“学习地图”，再让人直接动手，强调“不必等所有理论学完”。
3. 它还暴露了原始设计的一个功能缺口：**采集与评测在原始设计中并不存在**。原文只有仿真、训练、回放，以及 RUA / ROS / WAM 三个附加模块。没有“数据从哪来”和“练完怎么判断好坏”，训练闭环是不完整的。

代价是新增采集、评测、部署三个模块的设计与实现量。处理原则与全文一致：做得到的真做，做不到的如实标注，不放假按钮。

### 6.3 从两个参考中提炼的做法

**来自 dive-into-embodied-ai 的在线仿真：**

- 两种使用模式：**自由操纵**（键盘与触屏方向键转成运动指令）与**策略展示**（自动发送演示指令）。两者都以“策略在跑”为前提，区别只在指令来自人还是来自脚本。
- 区分“停止”与“暂停”：停止是发零速度指令，物理继续；暂停才冻结物理。
- 提供**外力推撞**，用来直观检验闭环是否真的在工作。
- 每个模型写明来源、权重哈希与许可证，并声明“该网页验证不代表真机或训练效果验证”。
- 浏览器验收覆盖键盘与触屏、松键、窗口失焦、暂停/重置、重复加载、加载失败重试、窄屏、深浅色。

**来自 BotLab：**

- 把“观测 → 处理 → 推理 → 控制 → 仿真步进”画成**可见的链路**，并把当前推理后端（WebGPU，回退 WASM）显示给用户。
- 一键模板，打开就能跑。
- 一条重要提醒（出自同源的 dive-into-embodied-ai 文档）：**ONNX 文件本身不足以确定观测顺序、坐标系、归一化、动作缩放、关节顺序、控制周期与重置方式**——这些“策略合约”必须显式声明并让用户看得到。

**不照搬的地方：** BotLab 的可编辑节点图对初学者门槛过高，本项目先做**只读链路图**；可编辑节点图留作后续。
