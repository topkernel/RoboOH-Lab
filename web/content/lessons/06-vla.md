---
outcome: 语言条件 checkpoint；换指令行为对比；VLA 选型表
time: 讲授 10 分钟 · 上机 28 分钟
---

## 这一讲在地图上的位置

课程地图上「VLA ⇄ WAM 给出动作」的 VLA 半边。上一讲的 ACT 只会「看到什么就做什么」；这一讲的策略多了一个输入——指令。

Lab 现状先说清楚：**训练台和评测台还没做**，微调在你的机器上跑。在 Lab 里先看一个现象：同一个场景、同一台机械臂，两句不同的指令，两种做法。

## 从行为克隆到 VLA

加了语言，加了预训练。语言条件的本质：**指令成为输入的一部分**——「把红布放进筐」和「把蓝布放进筐」是同一个模型的两句不同提示，不用重训。

上一讲的 ACT 学的是（观测 → 动作）；VLA 学的是（画面 + 指令 → 动作）。名字里的三个字母就是这三样：**V** 看画面，**L** 听指令，**A** 出动作。

## 动作分块

策略一次出的不是一个动作，而是一串（chunk）。为什么：动作有前后依赖，一串一起出才连贯。分块长度和控制频率要对上，对不上动作会抖。相邻两块交叠着平均（时间集成），接缝才平。

## SmolVLA

约 4.5 亿参数。视觉语言骨干看画面和指令，动作专家出一串动作。消费级算力能微调——这一讲微调的就是它。

## 家族与选型

SmolVLA、π0 / π0.5、GR00T N1、OpenVLA。选型看四件事：有没有语言条件、算力要多大、能不能跨本体、成熟度。别只看参数量。论文自己说的，各记一句：

| 模型 | 论文报告的 |
| --- | --- |
| **OpenVLA**（2024） | 70 亿参数、开源；在 97 万条真实机器人示范上训练，29 个任务、多种本体上，成功率比它大得多的闭源模型 RT-2-X（55B）还高 16.5 个百分点 |
| **π0**（2024） | 在预训练的视觉语言模型上加一个用「流匹配」出动作的部分；能听人的指令，也能听另一个视觉语言模型的指令 |
| **π0.5**（2025） | 在多种机器人的数据、网络数据等异构数据上一起训练；论文称它是第一个在全新的家里完成清理厨房这类长程精细操作的端到端学习系统 |
| **SmolVLA**（2025） | 一张显卡上训练，消费级显卡甚至 CPU 上部署，用的是社区采集的数据；性能与比它大十倍左右的模型相当 |
| **GR00T N1**（2025） | 开源；双系统——视觉语言模块理解场景和指令，扩散 transformer 实时出动作，两者端到端一起训练 |

## 论文

::paper title="SmolVLA: A Vision-Language-Action Model for Affordable and Efficient Robotics" who="Mustafa Shukor、Dana Aubakirova、Francesco Capuano 等" when="2025" arxiv="2506.01844" says="一个小的视觉—语言—动作模型：一张显卡上训练，消费级显卡甚至 CPU 上部署，用的是社区采集的数据；论文报告它的性能与比它大十倍左右的模型相当。这一讲微调的就是它。"

::paper title="π₀: A Vision-Language-Action Flow Model for General Robot Control" who="Kevin Black、Noah Brown、Danny Driess 等（Physical Intelligence）" when="2024" arxiv="2410.24164" says="在预训练的视觉语言模型上加一个用「流匹配」出动作的部分，在单臂、双臂、移动操作等多种机器人的数据上训练。预训练之后能零样本做任务，既能听人的指令，也能听另一个视觉语言模型的指令——后一点第 11 讲会用到。"

::paper title="π0.5: a Vision-Language-Action Model with Open-World Generalization" who="Physical Intelligence、Kevin Black、Noah Brown 等" when="2025" arxiv="2504.16054" says="在多种机器人的数据、高层语义预测、网络数据等异构数据上一起训练。论文称它是第一个在全新的家里完成清理厨房、整理卧室这类长程精细操作的端到端学习系统。第 7 讲讲泛化时再看它。"

::paper title="GR00T N1: An Open Foundation Model for Generalist Humanoid Robots" who="Johan Bjorck、Fernando Castañeda、Nikita Cherniadev 等（NVIDIA）" when="2025" arxiv="2503.14734" says="开源的视觉—语言—动作模型，双系统设计：视觉语言模块（System 2）理解场景和指令，扩散 transformer（System 1）实时出动作，两者端到端一起训练。它就是第 1 讲「两个脑」的一个例子。"

::paper title="OpenVLA: An Open-Source Vision-Language-Action Model" who="Moo Jin Kim、Karl Pertsch、Siddharth Karamcheti 等" when="2024" arxiv="2406.09246" says="一个 70 亿参数的开源视觉—语言—动作模型，在 97 万条真实机器人示范上训练；在 29 个任务、多种本体上，任务成功率比它大得多的闭源模型 RT-2-X（55B）还高 16.5 个百分点。"

::paper what="文档" title="LeRobot 官方文档：lerobot-train、SmolVLA" says="微调命令的出处。这一讲提示卡里的参数名，对着 LeRobot 0.4.4 的命令行帮助和源码核对过。"

## 动手：同一场景，两句指令

```lab
{
  "title": "指令是输入的一部分",
  "steps": [
    {
      "text": "打开「机械臂抓取」，对它说第一句：**把方块放进目标区**。看它怎么做：夹住方块，送到绿色目标区，放下。",
      "do": { "scene": "arm101_pick", "instruction": "把方块放进目标区" },
      "expect": { "scene": "arm101_pick", "asked": true, "endedBy": "placed" }
    },
    {
      "text": "同一个场景，换一句：**把方块举起来**。看它这次怎么做：同样先夹住方块，然后举到半空停住——不去目标区。同一台机械臂、同一个场景，只因为指令不同，做法就不同。这就是「指令是输入的一部分」。这一步下面记着这条指令自己的结论，读一读。",
      "do": { "instruction": "把方块举起来" },
      "expect": { "asked": true, "finished": true }
    },
    {
      "text": "把话说清楚：Lab 里现在把这两句变成动作的，是两份**预置计划**——一句对一份，不是模型。在一个 VLA 里没有「一句对一份」这回事：同一个模型，听着不同的指令，自己出动作。",
      "expect": {}
    },
    {
      "text": "回到你的机器：用第 4 讲带语言字段的数据集微调 SmolVLA（写法在下面的提示卡里），得到一个语言条件 checkpoint，能加载、能推理。",
      "expect": {}
    },
    {
      "text": "在同一场景换两句指令，各录一段：行为不一样吗？交**对比视频**。",
      "expect": {}
    },
    {
      "text": "填 **VLA 选型表**：至少三个候选，按语言条件、算力、跨本体、成熟度四维比较。",
      "expect": {}
    }
  ]
}
```

<details>
<summary>提示卡（卡住再看）</summary>

- **先给方向**：和上一讲是同一对入口（`lerobot-train` / `lerobot-eval`），只把策略换成 SmolVLA，数据集换成带语言字段的版本。
- **依赖**：SmolVLA 的处理器对库版本有要求，装 `pip install "transformers==4.57.6" num2words`。
- **微调的参考写法**：

  ```bash
  lerobot-train \
    --policy.type=smolvla \
    --dataset.repo_id=<你的ID>/<带语言标注的数据集名> \
    --dataset.video_backend=pyav \
    --steps=5000 --save_freq=1000 --batch_size=8 --num_workers=2 \
    --wandb.enable=false --policy.push_to_hub=false
  ```

- **换指令评测**：`lerobot-eval` 的仿真环境不带指令参数，要自己写推理循环。这个版本里现成的单步推理入口是 `lerobot.utils.control_utils.predict_action(...)`，它的 `task` 参数就是指令字符串；策略和前后处理器怎么加载，照着 `lerobot/scripts/lerobot_eval.py` 里的用法抄（`make_policy`、`make_pre_post_processors`，都在 `lerobot/policies/factory.py`）；出来的动作交给第 3 讲的下发节点。
- **显存**：一张 21.5GB 的卡上实测，批大小 8 约占 10.2GB。不够就按 8 → 4 → 2 → 1 降批大小（训练步数相应拉长），或调小输入分辨率（SmolVLA 预处理里的 resize 步骤）。
- **换了指令行为没变**：数据集里语言字段是空的，回去补标注。
- **自己的训练还没跑完**：先用课程提供的基线 checkpoint 做换指令对比，自己的训练完成后回来重做。

</details>

## 验收标准

1. 一个语言条件 checkpoint，能加载、能推理。
1. 同一场景、两句不同指令的**行为对比视频**。
1. **选型表**：至少三个候选，按语言条件、算力、跨本体、成熟度四维比较。

## 这一讲和毕业设计的关系

这个语言条件策略是毕业设计的核心策略。「叠衣服」「收杯子」「扔垃圾」三个子任务，各微调一个，或者一个策略用三句指令切换——第 7 讲的泛化测试会告诉你哪种行得通。

## 下一讲

第 7 讲 **泛化与融合：换指令、换物体、换位置**。训练数据之外还灵不灵：泛化从哪来，四种失败形态，怎么补数据、重训、复测。
