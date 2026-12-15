/**
 * What a trained policy is given and does, as its bundle recorded it: the terms it observes, the
 * action it puts out, what turns that action into force, how long an episode runs and how the
 * scene steps, the command it is told, and what is randomised around it. A scene written in this
 * repository states its contract in a few words of its own and needs none of this; one built
 * from a task carries what the build traced (see the backend's `sim/task_build.py`).
 */

import type { ReactNode } from 'react'
import type { PolicyMeta } from '../shared/scene'

type RecordOf = Record<string, unknown>

const isRecord = (value: unknown): value is RecordOf => !!value && typeof value === 'object' && !Array.isArray(value)
const list = (value: unknown): RecordOf[] => (Array.isArray(value) ? value.filter(isRecord) : [])
const entries = (value: unknown): [string, RecordOf][] =>
  isRecord(value) ? Object.entries(value).filter((pair): pair is [string, RecordOf] => isRecord(pair[1])) : []
const text = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? String(value) : '')

/** What the terms a policy is built from are called, in words; anything else keeps its name. */
const TERM_NAMES: Record<string, string> = {
  base_ang_vel: '角速度',
  projected_gravity: '重力的方向',
  joint_pos: '关节角度',
  joint_vel: '关节速度',
  actions: '上一拍的动作',
  command: '速度指令',
  actuator_force: '执行器的出力',
  gait_phase: '步态相位',
}
const EVENT_NAMES: Record<string, string> = {
  reset_base: '身体的落点、朝向与初速度',
  reset_robot_joints: '关节的初始位置与速度',
  foot_friction: '足底的摩擦系数',
  encoder_bias: '编码器的偏置',
  base_com: '身体重心的偏移',
}
const WHEN: Record<string, string> = { reset: '每一回合', startup: '加载时', interval: '运行中定期', manual: '手动' }
const ACTION_KINDS: Record<string, string> = {
  joint_position: '关节位置目标',
  joint_velocity: '关节速度目标',
  torque: '力矩',
}
/** What an actuator law is in words, by the function the build traced it from; one that is not here keeps the task's own description. */
const LAW_NAMES: Record<string, string> = { ServoCurveActuator: '舵机规律' }
const LAW_WORDS: Record<string, string> = { ServoCurveActuator: 'PD 算出力矩，再按实测的力矩—转速曲线限幅' }
const INTEGRATORS: Record<string, string> = {
  euler: '欧拉法',
  rk4: '四阶龙格库塔',
  implicit: '隐式欧拉',
  implicitfast: '隐式快速法',
}
const SOLVERS: Record<string, string> = { pgs: '投影高斯—赛德尔', cg: '共轭梯度', newton: '牛顿法' }
/** mjlab's `reset_root_state_uniform` draws in this order: pose, then velocity. */
const POSE_AXES = ['x', 'y', 'z', '翻滚', '俯仰', '朝向', 'vx', 'vy', 'vz', 'ωx', 'ωy', 'ωz']
const TWIST_AXES = ['前进', '平移', '转向']
/**
 * mjlab's `UniformVelocityCommand` with `heading_command` draws four more lots after the heading
 * to turn to, in this order (`_resample_command`): each a 0–1 draw against the share of
 * environments that turn to the heading, stand still, are told velocities in the world frame, and
 * only ever go forward. The shares themselves are constants inside the traced graph.
 */
const HEADING_AXES = ['目标朝向', '抽签：朝目标转', '抽签：站着不动', '抽签：按世界坐标系给', '抽签：只往前走']

const number = (value: number): string => String(Number(value.toPrecision(3)))

/** `[lo, hi]` in as few characters as say it: `±0.5`, `0.01 – 0.05`, or nothing at all for `[0, 0]`. */
function range(pair: unknown): string | null {
  if (!Array.isArray(pair) || pair.length !== 2) return null
  const [lo, hi] = [Number(pair[0]), Number(pair[1])]
  if (!(Number.isFinite(lo) && Number.isFinite(hi)) || (lo === 0 && hi === 0)) return null
  return lo === -hi ? `±${number(hi)}` : `${number(lo)} – ${number(hi)}`
}

/** `[lo, hi]`, or a list of such: a term's parameters spell a range either way. */
const pairsOf = (value: unknown): unknown[] | null =>
  Array.isArray(value) && value.length > 0 ? (value.every((item) => typeof item === 'number') ? [value] : value) : null

/** A list of ranges with the names of what they range over, leaving out the ones that are nothing. */
function ranges(pairs: unknown, axes: string[] = []): string[] {
  const out: string[] = []
  for (const [index, pair] of (pairsOf(pairs) ?? []).entries()) {
    const shown = range(pair)
    if (shown) out.push(axes[index] ? `${axes[index]} ${shown}` : shown)
  }
  return out
}

/** Where a term's ranges are: the build lists them, or names them among the term's parameters. */
function rangesOf(term: RecordOf, axes: string[] = []): string[] {
  const own = ranges(term.rand_ranges, axes)
  if (own.length > 0) return own
  const params = isRecord(term.params) ? term.params : {}
  for (const [key, value] of Object.entries(params)) {
    if (!/range/.test(key)) continue
    const found = ranges(value, axes)
    if (found.length > 0) return found
  }
  return []
}

/** `mjlab.envs.mdp.observations:joint_pos_rel` → `joint_pos_rel`: the function a term was traced from. */
const functionOf = (func: string): string => func.split(':').pop() ?? func

/** Whether a policy's contract is one to draw: a built one lists its terms. */
export const hasContract = (policy: PolicyMeta | null | undefined): boolean =>
  list(policy?.contract.observations).length > 0 || entries(policy?.contract.actions).length > 0

/** How the scene steps, as the build read it back from the bundle; null for a scene that never said. */
export const physicsOf = (contract: Record<string, unknown>): RecordOf | null =>
  isRecord(contract.physics) ? contract.physics : null

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="contract-part">
      <h4>{title}</h4>
      {children}
    </div>
  )
}

function Lines({ lines }: { lines: (string | null)[] }) {
  const shown = lines.filter((line): line is string => !!line)
  if (shown.length === 0) return null
  return (
    <ul className="contract-lines">
      {shown.map((line, index) => (
        <li key={`${index}:${line}`}>{line}</li>
      ))}
    </ul>
  )
}

export function Contract({ policy }: { policy: PolicyMeta }) {
  const contract = policy.contract
  const observations = list(contract.observations)
  const actions = entries(contract.actions)
  const laws = entries(contract.actuators)
  const physics = physicsOf(contract)
  const bias = isRecord(contract.encoder_bias) ? contract.encoder_bias : null
  const commands = entries(contract.commands)
  const events = list(contract.events)
  const source = policy.source
  const facts = [
    // A policy's step is the iteration its checkpoint was saved after: `model_9498.pt` is iteration 9498.
    source.step !== undefined ? `迭代 ${text(source.step)}` : '',
    source.iterations ? `共 ${text(source.iterations)} 次迭代` : '',
    source.num_envs ? `${text(source.num_envs)} 个并行环境` : '',
    text(source.device),
  ].filter(Boolean)
  const hz = Number(contract.control_hz)
  const seconds = Number(contract.episode_length_s)
  // What turns an action into force: a law traced from the task's own actuator, or the action's own PD.
  const drive = [
    ...actions
      .filter(([, action]) => action.stiffness !== undefined)
      .map(
        ([name, action]) =>
          `动作项自带的 PD（${name}）：刚度 ${text(action.stiffness)}${action.damping === undefined ? '' : `，阻尼 ${text(action.damping)}`}`,
      ),
    ...laws.map(([name, law]) => {
      const kind = functionOf(text(law.func))
      return `${LAW_NAMES[kind] ?? name}（${text(law.joints)} 个关节）：${LAW_WORDS[kind] ?? text(law.doc)}`
    }),
  ]
  return (
    <>
      {policy.summary && <p>{policy.summary}</p>}
      {facts.length > 0 && (
        <div className="tags contract-facts">
          {facts.map((fact, index) => (
            <span key={`${index}:${fact}`} className="tag">
              {fact}
            </span>
          ))}
        </div>
      )}
      <dl className="contract-totals">
        <div>
          <dt>它看到的</dt>
          <dd>
            {text(contract.obs_dim)} <small>维</small>
          </dd>
        </div>
        <div>
          <dt>它输出的</dt>
          <dd>
            {text(contract.act_dim)} <small>维</small>
          </dd>
        </div>
        <div>
          <dt>每秒</dt>
          <dd>
            {text(contract.control_hz)} <small>次</small>
          </dd>
        </div>
      </dl>
      {observations.length > 0 && (
        <Part title="看到的每一项">
          <table className="contract-table">
            <thead>
              <tr>
                <th>项</th>
                <th>每帧</th>
                <th>帧数</th>
                <th>来自</th>
              </tr>
            </thead>
            <tbody>
              {observations.map((term, index) => {
                const frames = Number(term.history_length) || 1
                return (
                  <tr key={`${text(term.name)}:${index}`}>
                    <td title={text(term.doc) || undefined}>{TERM_NAMES[text(term.name)] ?? text(term.name)}</td>
                    <td>{text(term.size)}</td>
                    <td>{frames > 1 ? frames : '1'}</td>
                    <td>
                      <code>{functionOf(text(term.func))}</code>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Part>
      )}
      {actions.length > 0 && (
        <Part title="输出的是什么">
          <Lines
            lines={actions.map(([name, action]) => {
              const kind = ACTION_KINDS[text(action.type)] ?? text(action.type)
              const scale = Array.isArray(action.scale) ? action.scale.map(number).join(' / ') : number(Number(action.scale))
              const how = action.use_default_offset === true ? `加在默认姿态上，每 1 相当于 ${scale} 弧度` : `每个目标 ${scale}`
              return `${kind}（${name}）：${text(action.actuators)} 个执行器，${how}`
            })}
          />
        </Part>
      )}
      {drive.length > 0 && (
        <Part title="怎么变成力">
          <Lines lines={drive} />
        </Part>
      )}
      {(seconds > 0 || physics) && (
        <Part title="回合与物理">
          <Lines
            lines={[
              seconds > 0 && hz > 0 ? `一回合 ${number(seconds)} 秒（${Math.round(seconds * hz)} 拍），到点停住，等下一回合` : '',
              physics
                ? `每一拍 ${physics.substeps !== undefined ? `${text(physics.substeps)} 个物理步 × ${number(Number(physics.timestep))} 秒` : number(Number(physics.timestep))}`
                : '',
              physics
                ? `${INTEGRATORS[text(physics.integrator)] ?? text(physics.integrator)}积分，${SOLVERS[text(physics.solver)] ?? text(physics.solver)}求解，最多迭代 ${text(physics.iterations)} 次`
                : '',
            ]}
          />
        </Part>
      )}
      {commands.length > 0 && (
        <Part title="被告知的">
          <Lines
            lines={commands.map(([name, command]) => {
              const again = Array.isArray(command.resampling_time_range)
                ? `每 ${command.resampling_time_range.map(number).join('–')} 秒重新抽一次`
                : ''
              const twist = command.command_field === 'vel_command_b'
              const spans = ranges(command.rand_ranges, twist ? [...TWIST_AXES, ...HEADING_AXES] : [])
              return `速度指令（${name}）：${[spans.join('、'), again].filter(Boolean).join('；') || '由场景给定'}`
            })}
          />
        </Part>
      )}
      {events.length > 0 && (
        <Part title="随机了什么">
          <Lines
            lines={events.map((event) => {
              const axes = event.name === 'reset_base' ? POSE_AXES : []
              const spans = rangesOf(event, axes)
              const what = `${EVENT_NAMES[text(event.name)] ?? text(event.name)}（${WHEN[text(event.mode)] ?? text(event.mode)}）`
              // The Builder leaves the encoder bias to the policy's own config: the build drew one
              // and wrote it into the bundle, where the page cannot read it back value by value.
              const fixed =
                event.name === 'encoder_bias' && bias && Array.isArray(bias.range)
                  ? `${range(bias.range) ?? ''}，回放用的那一次抽的值固定在场景包里`
                  : ''
              return `${what}：${fixed || spans.join('、') || '范围都是 0，等于不随机'}`
            })}
          />
        </Part>
      )}
    </>
  )
}
