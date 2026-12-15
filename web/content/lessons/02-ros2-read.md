---
outcome: 话题清单表；一个把图像和关节状态对齐落盘的节点
time: 讲授 10 分钟 · 上机 23 分钟
---

## 这一讲在地图上的位置

ROS 2 是中间件：上层和机器人之间的数据都从它这里过——图像、关节状态往上走，动作指令往下发。课程地图上「ROS 2 中间件」这一层，这一讲只管**往上走**：上层要的观测，从这里读出来。下一讲管往下发。

先说清楚 Lab 现在能做什么、不能做什么：Lab 里还没有 ROS 2，也没有网页终端（这一讲和第 3 讲要的网页终端与 ROS 2 话题桥都还没做）。所以这一讲的作业分两处做：在 Lab 里先认一认「上层数据」长什么样；真正的话题清单表和对齐落盘的节点，在本地的仿真或真机上做。

## 节点与话题

- **节点**是干活的进程：相机驱动是一个节点，控制器是一个节点，你写的录制程序也是一个节点。
- **话题**是节点之间收发数据的管道。每条话题有名字（比如 `/camera/image_raw`）、有消息类型（比如 `sensor_msgs/msg/Image`）。谁发、谁收、发什么类型，不用猜，问 ROS 2 就知道：

```bash
ros2 topic list -t                    # 有哪些话题，各是什么消息类型
ros2 topic info <话题> --verbose      # 谁在发、谁在收，各自的 QoS
ros2 topic hz <话题>                  # 每秒来多少条
ros2 topic echo <话题> --once         # 打印一条消息，看它长什么样
```

节点之间不直接认识对方：发布者只往话题里发，订阅者只从话题里取，谁多一个少一个都不影响别的。这就是「中间件」的意思——它是地图上把「机器人」和上面各层隔开的那一层。

## 上层的两条数据线：图像、关节状态

上层要的东西，这一讲只关心两条：**图像**（`sensor_msgs/msg/Image`）和**关节状态**（`sensor_msgs/msg/JointState`）。它们的名字、消息类型、频率，就是上层眼中的机器人——这三样写定了，上层才能换策略、换模型；换一台机器人，只要这三样不变，上面的东西不用动。

消息里除了数据本身还有一个**时间戳**，在 `header.stamp` 里。下一节会用到它。

在 Lab 里，「上层数据」能直接看：仿真宿主每个控制步从引擎读出一组数，交给策略。倒立摆的策略拿到六个数——小车位置、杆角度、小车速度、杆角速度、外力指令、目标位置——顺序是写定的。这六个数就是倒立摆版的「关节状态」。训练出来的策略带着更完整的一份：跳跳的策略读 411 维，每一维是哪路传感器、多长，都写在它的契约里。

## QoS 三件套

同样一条话题，收发两边可以约定服务质量（QoS）。要认得三样：

- **可靠性**：`reliable`（丢了会重传）还是 `best-effort`（丢了就丢了）。
- **持久性**：晚加入的订阅者要不要拿到之前发过的最后几条（`transient_local`），还是只收之后的（`volatile`）。机器人描述这类「发一次就够」的数据用前一种。
- **历史深度**：给订阅者留最近多少条（深度是几）。

怎么选，看数据经不经得起旧：相机的一帧来晚了，不如丢掉去取新的，所以用 `best-effort`；控制的指令和状态必须一条不落，所以用 `reliable`。

**收不到数据有两种原因，长得一样，治法相反：**

1. **发现失败**：根本没连上。ROS 2 的收发交给底层的 DDS，`rmw` 是 ROS 2 与 DDS 之间的接口层，`RMW_IMPLEMENTATION` 选的是哪个 DDS 实现。两端的实现不同、域名（`ROS_DOMAIN_ID`）不同，或者网络不通，就谁也看不见谁。
2. **QoS 不兼容**：连上了，但不匹配。规则是：发布端 `reliable`、订阅端 `best-effort`，能收；反过来，发布端 `best-effort`、订阅端要 `reliable`，收不到——发布端保证不了的事，订阅端偏要它保证。

订阅了却没数据，先 `ros2 topic info <话题> --verbose` 对比两端的 QoS。

## 时间对齐

一帧图像配哪一刻的关节状态？两条话题各来各的：比如相机一秒 30 帧、关节状态一秒 100 条，起点也不同。办法只有一个：**按时间戳配对**——拿一帧图像的 `header.stamp`，去找时间戳最接近的那条关节状态。

配错了会怎样？策略看到的是 50 毫秒前的画面，读到的却是现在的关节位置。它学到的就是「看到的位置」和「实际的位置」差半拍。第 4 讲采数据时，这一步的质量直接决定数据集的质量。

## ROS 2 与 MCP 不在一层

ROS 2 是机器人**内部**的中间件，管的是机器人上各进程之间的数据。MCP（Model Context Protocol）是给 Agent 用的**通用工具面**：大模型通过它调用外部工具。两者不是替代关系：Agent 通过工具面下命令，命令最终还得经 ROS 2 落到机器人上。第 10–13 讲讲技能、Agent 编排和 RUA 时会碰到它们的分工。

## 文档

::paper what="文档" title="ROS 2 Humble 官方文档 · Concepts" link="https://docs.ros.org/en/humble/Concepts.html" says="这一讲对照 Topics、QoS、Discovery 三章；讲通信模型与用法，不读源码。第 3 讲接着看 Services 和 Actions。"

## 动手：先认一认上层数据

先在 Lab 里看清「上层数据」是什么样子，再回到你的机器人上做这一讲的作业。

```lab
{
  "title": "先认一认上层数据",
  "steps": [
    {
      "text": "打开「倒立摆」。平衡控制器每个控制步读杆的角度和角速度，决定往哪边、用多大力推小车。它读到的六个数，就是「往上走」的数据在仿真里的样子。",
      "do": { "scene": "cartpole" },
      "expect": { "scene": "cartpole" }
    },
    {
      "text": "打开「看内部」，找**观测：策略在这一步拿到的**那张表：小车位置、杆角度、小车速度、杆角速度、外力指令、目标位置——策略眼里的整个机器人，不多不少，顺序是写定的。往下是**动作**（一个数，`push_cmd`）和**指令项**（按键、演示脚本、对话指令写的都是这些）。",
      "do": { "internals": true },
      "expect": { "internals": true }
    },
    {
      "text": "再打开「跳跳 · 三足步态」和它的「场景」面板，找**「策略」一栏**：这个训练出来的策略看到什么（每一路观测的名字和长度，一共 411 维）、输出什么（20 个关节的目标位置）、每秒多少拍、每一拍怎么走物理。这是一份写给上层的**契约**——和你真机上要填的话题清单表是一回事。",
      "do": { "scene": "jumper_tripod", "panel": "scene", "internals": false },
      "expect": { "scene": "jumper_tripod", "panel": "scene" }
    },
    {
      "text": "收起面板，回到**你的机器人**（本地仿真或真机）：`ros2 topic list -t`、`ros2 topic info <话题> --verbose`、`ros2 topic hz <话题>`，把上行话题的名字、消息类型、方向、实测频率、QoS 填成**话题清单表**。Lab 里现在没有 ROS 2，这一步在 Lab 外做。",
      "expect": {}
    },
    {
      "text": "写**对齐落盘的节点**：同时订阅图像和关节状态，按时间戳配对，落盘不少于 100 对；回放检查，画面和关节读数对得上。起点在下面的提示卡里。",
      "expect": {}
    },
    {
      "text": "用一句话回答：相机话题该用 best-effort 还是 reliable，为什么？写进你的交付物。",
      "expect": {}
    }
  ]
}
```

<details>
<summary>提示卡（卡住再看）</summary>

- **先给方向**：三条命令回答三个问题——`ros2 topic list -t` 有哪些话题、什么类型；`ros2 topic hz <话题>` 多快；`ros2 topic info <话题> --verbose` 谁在发、谁在收、QoS 是什么。看完这三样，清单表就能填。
- **再给工具**：`ros2 topic echo <话题> --once` 看一帧消息长什么样。图像是 `sensor_msgs/msg/Image`，关节状态是 `sensor_msgs/msg/JointState`，时间戳在 `header.stamp`。
- **写节点的起点**（rclpy）：

  ```python
  import rclpy
  from rclpy.node import Node
  from rclpy.qos import QoSProfile, ReliabilityPolicy
  from sensor_msgs.msg import Image, JointState

  class PairRecorder(Node):
      def __init__(self):
          super().__init__("pair_recorder")
          cam_qos = QoSProfile(depth=10, reliability=ReliabilityPolicy.BEST_EFFORT)
          self.create_subscription(Image, "<图像话题>", self.on_image, cam_qos)
          self.create_subscription(JointState, "<关节状态话题>", self.on_joint, 10)
  ```

  对齐怎么做、存成什么格式，自己定——只要第 4 讲读得出来。
- **订阅了但没数据**：先 `ros2 topic info <话题> --verbose` 对比两端的 QoS。
- **板端看不到话题**：确认两端的 `ROS_DOMAIN_ID` 和 `RMW_IMPLEMENTATION` 一致（板端文档用的是 CycloneDDS：`rmw_cyclonedds_cpp`）。

</details>

## 验收标准

1. **话题清单表**：每条上行话题的名字、消息类型、方向、实测频率、QoS。
1. 节点连续落盘**不少于 100 对**对齐的数据，回放时画面和关节读数对得上。
1. 用一句话回答：相机话题该用 best-effort 还是 reliable，为什么。

## 这一讲和毕业设计的关系

这个节点是毕业设计的**感知入口**。「收拾桌面」里的每一次决策，依据的都是这样读进来的图像和关节状态。

## 下一讲

第 3 讲 **ROS 2（下）：指令怎么发**。数据往上读了，动作怎么往下发：话题、服务、动作三种形态，什么叫动作契约，断流了怎么办。
