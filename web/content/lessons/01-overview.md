---
outcome: 第一个练习跑通；自己画的课程地图；环境检查单
time: 讲授 10 分钟 · 上机 18 分钟
---

## 先看一遍：从一句话到一次动作

你对机器人说：「把这件 T 恤叠好。」然后机械臂动了起来：右臂捏住一端翻过去，左臂再翻一次，T 恤叠好了。从这句话到这些动作，中间发生了什么？这门课要回答的就是这个问题——而且不只是讲给你听，中间的每一层你都会亲手搭一遍。

把这条路画出来，是七个站：

1. **一条语言指令** —— 人说的一句话。
1. **Agent 编排** —— 决定调哪个技能、算不算做完。
1. **技能目录** —— 约定它能调用什么。
1. **VLA ⇄ WAM** —— 给出动作：看着画面、听着指令直接出动作（VLA），或者先预测做了会怎样、再出动作（WAM）。
1. **动作契约** —— 动作的名字、类型、维度、频率。
1. **ROS 2 中间件** —— 图像、关节状态往上走，动作指令往下发。
1. **机器人** —— 跑在这套软件栈上的本体。

**RUA 走的是另一条路**：大模型不经过技能和策略，直接对机器人接口发指令。

这张图就是这门课的地图。哪一讲搭哪一层：

| 地图上的一层 | 哪几讲亲手搭 |
| --- | --- |
| 一条语言指令进来 | 第 1、11、12 讲 |
| Agent 编排 | 第 11 讲 |
| 技能目录 | 第 10 讲 |
| VLA ⇄ WAM（给出动作） | 第 4–9 讲 |
| 动作契约 | 第 3 讲 |
| ROS 2 中间件 | 第 2、3 讲 |
| 机器人（本体与底座） | 第 14 讲（部署）；底座细节不展开 |
| RUA：大模型直接对机器人接口发指令 | 第 12、13 讲 |

## 三层与两个脑

一套机器人系统常分成三层。前两层是「小脑」，最后一层是「大脑」：

- **System 0 · 运动控制**（小脑）—— 现成的底座（RoboFrame）负责。指令流怎么变成电机的转动，不是这门课的主要内容。
- **System 1 · 动作策略**（小脑）—— 把看到的、听到的变成动作。重点讲：VLA、世界动作模型。
- **System 2 · 认知与规划**（大脑）—— 重点讲：技能、Agent 编排、RUA。

为什么这样分工？运动控制这一层，以强化学习为代表的方法已经比较成熟。再往上，从动作策略到认知规划，目前是多种范式并存——有的端到端直接出动作，有的先预测结果再动作，有的用 Agent 编排、规划好了再调技能，还有的让大模型直接操作机器人——业内还没有共识。所以这门课把 System 1 和 System 2 讲透，四种范式都讲；底座直接使用和控制，不从零做一个本体。

## 这门课要学的四样东西

- **动作策略** —— 负责怎么动。
- **技能** —— 把策略封装成能调用的能力。
- **Agent 编排** —— 决定调哪个技能、算不算做完。
- **RUA** —— 大模型直接操作机器人。

## 跑在什么上面

它们都跑在**同一套软件栈**上：基于 OpenHarmony，覆盖从大脑到小脑的各个层次。其中两个组件要记住名字：

- **RoboMaestro** —— 负责具身智能体的运行和调度，让感知、决策、规划、控制协同运行。
- **RoboFrame** —— 负责本体抽象，屏蔽不同机器人在硬件和控制接口上的差异。

四周是这些：训练用昇腾等芯片，端侧推理用瑞芯微、后摩等芯片；中间件是 ROS 2；数据与训练接 LeRobot；仿真用 oh_robot_sim（Gazebo、MuJoCo）。

你现在开着的这个网页 **RoboSim**，是在线 Lab 的仿真台——五个台里先做出来的那个。场景、机器人和物理引擎（MuJoCo，编成了浏览器能跑的样子）都在浏览器里，什么都不用装。

## 四种范式，以及它们怎么融合

| 范式 | 一句话 | 典型代表 |
| --- | --- | --- |
| **VLA**（视觉—语言—动作模型） | 看着画面、听着指令，直接输出动作 | SmolVLA、π0 / π0.5、GR00T N1、OpenVLA |
| **WAM**（世界动作模型） | 预测做了之后会怎样，再用预测来指导动作 | DreamZero、GR00T 2 |
| **Agent 编排** | 先规划，再调用已有的技能 | RoboFrame 技能链、Hi Robot |
| **RUA**（Robot-Use Agent） | 大模型直接操作机器人，像操作电脑一样 | OpenRUA、uni-robot-agent、ORA |

四种范式都做出了效果，又没有收敛，所以每一种都学。它们也不是完全独立的：

- VLA 可以当成 Agent 编排里的一个技能。
- WAM 可以先预测做了会怎样，让 VLA 照着出动作；也可以给 VLA 的候选动作打分。
- WAM 和 VLA 还能合进一个模型，既预测未来，又输出动作。

## 论文：先认个脸

这一讲不读论文，先把后面各讲要读的认一遍。每张卡的最后一句话说它在哪一讲用上。

::paper title="OpenVLA: An Open-Source Vision-Language-Action Model" who="Moo Jin Kim、Karl Pertsch、Siddharth Karamcheti 等" when="2024" arxiv="2406.09246" says="一个 70 亿参数的开源视觉—语言—动作模型，在 97 万条真实机器人示范上训练；在 29 个任务、多种本体上，任务成功率比它大得多的闭源模型 RT-2-X（55B）还高 16.5 个百分点。第 6 讲。"

::paper title="π₀: A Vision-Language-Action Flow Model for General Robot Control" who="Kevin Black、Noah Brown、Danny Driess 等（Physical Intelligence）" when="2024" arxiv="2410.24164" says="在预训练的视觉语言模型上加一个用「流匹配」出动作的部分，在单臂、双臂、移动操作等多种机器人的数据上训练。预训练之后能零样本做任务，既能听人的指令，也能听另一个视觉语言模型的指令——后一点第 11 讲会用到。第 6 讲。"

::paper title="π0.5: a Vision-Language-Action Model with Open-World Generalization" who="Physical Intelligence、Kevin Black、Noah Brown 等" when="2025" arxiv="2504.16054" says="在多种机器人的数据、高层语义预测、网络数据等异构数据上一起训练。论文称它是第一个在全新的家里完成清理厨房、整理卧室这类长程精细操作的端到端学习系统。第 6、7 讲。"

::paper title="SmolVLA: A Vision-Language-Action Model for Affordable and Efficient Robotics" who="Mustafa Shukor、Dana Aubakirova、Francesco Capuano 等" when="2025" arxiv="2506.01844" says="一个小的视觉—语言—动作模型：一张显卡上训练，消费级显卡甚至 CPU 上部署，用的是社区采集的数据；论文报告它的性能与比它大十倍左右的模型相当。第 6 讲微调的就是它。"

::paper title="GR00T N1: An Open Foundation Model for Generalist Humanoid Robots" who="Johan Bjorck、Fernando Castañeda、Nikita Cherniadev 等（NVIDIA）" when="2025" arxiv="2503.14734" says="开源的视觉—语言—动作模型，双系统设计：视觉语言模块（System 2）理解场景和指令，扩散 transformer（System 1）实时出动作，两者端到端一起训练。它就是上面「两个脑」的一个例子。第 6 讲。"

::paper title="World Action Models: A Survey" who="Qiuhong Shen、Shihua Zhang、Yue Liao 等" when="2026" arxiv="2606.20781" says="把世界动作模型定义为「做出对未来的预测、并把预测用于动作」的具身模型，并按要生成什么（渲染出的未来、潜在的未来、不生成视频的动作推理）等几条轴线整理已有工作。第 8 讲开讲就读它。"

::paper title="World Action Models are Zero-shot Policies" who="Seonghyeon Ye、Yunhao Ge、Kaiyuan Zheng 等（NVIDIA；模型叫 DreamZero）" when="2026" arxiv="2602.15922" says="在预训练的视频扩散模型上同时预测未来的画面和动作。论文报告：真实机器人实验里，它的泛化是最先进的视觉—语言—动作模型的 2 倍以上。第 8 讲。"

::paper title="Hi Robot: Open-Ended Instruction Following with Hierarchical Vision-Language-Action Models" who="Lucy Xiaoyang Shi、Brian Ichter、Michael Equi 等" when="2025" arxiv="2502.19417" says="分两层：高层的视觉语言模型对着复杂的指令和现场的反馈想下一步做什么，低层的视觉—语言—动作模型把这一步做出来。视觉—语言—动作模型在这里成了被调用的技能。第 10、11 讲。"

::paper title="Robot-Use Agents" who="Isola" when="2026" says="课程大纲把它列为 RUA 的奠基视角。第 12 讲开讲读它。"

::paper title="OpenRUA: Robot-Use Agents Are Zero-Shot Visuomotor Policies" who="Zhaoyang Chu、Earl T. Barr、Claire Le Goues 等" when="2026" arxiv="2610.02459" says="给现成的编程 Agent 一个能访问 ROS 2 的终端，不加专门的抽象、不做任务训练，让它直接当「零样本的视觉运动策略」。论文报告在 CaP-Bench 上成功率 99.0%、在 LIBERO-PRO 上 87.0%。第 12 讲。"

::paper what="文档" title="ROS 2 Humble 官方文档 · Concepts" link="https://docs.ros.org/en/humble/Concepts.html" says="话题、服务、动作、QoS：ROS 2 的通信模型。第 2、3 讲讲概念与用法时对照着看，不读源码。"

## 动手：在 Lab 里叠一件 T 恤

在 Lab 的仿真台里给机器人一句指令，看这句话怎么变成一串动作。先把实话说在前面：**现在把这句话变成动作的，是一份事先写好的计划**（指挥面板上标着「预置计划」），还不是会自己推理的模型——会自己规划的 Agent 在第 11 讲，RUA 在第 12 讲。但从指令往下走的路是真的：每个动作都作为一次工具调用发给仿真，物理引擎算出结果；做没做完由场景自己的**终止条件**说了算，不是计划自己说了算。

实验里的毛巾是三片铰接起来的布片，只能沿两条折线折；抓取用约束代替指尖的摩擦。仿真里省掉的这些，场景面板的「省略了什么」里都列着。

```lab
{
  "title": "第一次下指令",
  "steps": [
    {
      "text": "打开「叠衣服」场景，认一认：两条 SO-ARM101 机械臂隔着一条毛巾面对面。画面下方的条上写着回合数、步数和时间；右边一列是几个面板的开关。",
      "do": { "scene": "arm101_fold" },
      "expect": { "scene": "arm101_fold" }
    },
    {
      "text": "运行「把这件 T 恤叠好」。盯住画面，也看这一步下面冒出来的记录：计划先说它要做什么，再把一次工具调用（`move`）发给仿真，仿真回答两条臂到了哪里。右臂先把毛巾的右端翻过中缝，左臂再把左端翻上去。",
      "do": { "instruction": "把这件 T 恤叠好" },
      "expect": { "asked": true, "endedBy": "folded" }
    },
    {
      "text": "回合结束时画面停住，顶上写着「任务完成」。这是谁说了算？打开「链路」面板：每一个控制步里发生的事、这个场景的两条终止条件，和上一回合是哪一条成立的。",
      "do": { "panel": "flow" },
      "expect": { "panel": "flow", "held": true }
    },
    {
      "text": "离开电脑，**画一张你自己的课程地图**：七个节点，从「一条语言指令」到「机器人」，再把 RUA 那条路画出来；每个节点旁边写一句「它负责什么」。画好了回来勾上。",
      "expect": {}
    },
    {
      "text": "**环境检查单**：三种实操环境各写一个结论——能用，或者写明「没有，用前两种」。在线 Lab：你现在就在里面，这一项已经有了。本地仿真和真实本体怎么做、卡住了看什么，见下面的提示卡。",
      "expect": {}
    }
  ]
}
```

<details>
<summary>提示卡（卡住再看）</summary>

- **Lab 画面是黑的**：先点一下画面拿到控制权；还是黑，多半是渲染后端没起来。
- **本地仿真**：在 LeRobot 的 pusht 环境里，用课程提供的 checkpoint 跑一局策略；再把 oh_robot_sim 起一个空场景，确认能跑。入口是 `gym_pusht/PushT-v0`；没有显示的环境（SSH）开不了窗口，改离屏渲染。引擎选 Gazebo 或 MuJoCo 都行，先起空场景，再加机器人；安装步骤看 oh_robot_sim 的 README 与 DEVELOP。
- **连板子**（写法出自 RoboFrame 仓库的板端文档）：

  ```bash
  hdc list targets                               # 应看到设备
  hdc tmode port 8710                            # 切到网络调试；再用 hdc shell ifconfig 看板端 IP
  ssh root@<板IP>                                # 首次登录前，按仓库文档在板上配一次 sshd
  ls /data/roboframe/scripts/                   # 板端统一环境脚本在这里（以 .env 结尾）
  . /data/roboframe/scripts/<环境脚本>.env      # 加载它，ROS 2 命令从这里来
  ros2 topic list                                # 能列出话题，说明板端的 ROS 2 环境是通的
  ```

- **板端 `ros2 topic list` 报错，或两端互相发现不到**：板端文档用的是 CycloneDDS，两端都设 `export RMW_IMPLEMENTATION=rmw_cyclonedds_cpp`；PC 和板子之间还要 `ROS_DOMAIN_ID` 一致。

</details>

## 验收标准

1. **练习跑通**：画面里出现「任务完成」，截图一张。
1. **课程地图**：七个节点，加上 RUA 那条路；每个节点旁写一句「它负责什么」。
1. **环境检查单**：Lab、本地仿真、真实本体三项各有一个结论——能用，或写明「没有，用前两种」。

## 这一讲和毕业设计

课程地图就是毕业设计的总图。毕业设计要做的「收拾桌面」，走的正是这张图：一句话进来，十几步动作出去，每一步都能在图上找到归属。

## 下一讲

第 2 讲 **ROS 2（上）：数据怎么读**。从地图上的 ROS 2 中间件开始，一层一层往上搭：话题清单怎么列，图像和关节状态怎么订阅进一个节点、对齐了存下来。
