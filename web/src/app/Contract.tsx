/**
 * What a trained policy is given and does, as its bundle recorded it: the terms it observes, the
 * action it puts out, the command it is told, and what is randomised around it. A scene written
 * in this repository states its contract in a few words of its own and needs none of this; one
 * built from a task carries what the build traced (see the backend's `sim/task_build.py`).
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
/** mjlab's `reset_root_state_uniform` draws in this order: pose, then velocity. */
const POSE_AXES = ['x', 'y', 'z', '翻滚', '俯仰', '朝向', 'vx', 'vy', 'vz', 'ωx', 'ωy', 'ωz']
const TWIST_AXES = ['前进', '平移', '转向']

const number = (value: number): string => String(Number(value.toPrecision(3)))

/** `[lo, hi]` in as few characters as say it: `±0.5`, `0.01 – 0.05`, or nothing at all for `[0, 0]`. */
function range(pair: unknown): string | null {
  if (!Array.isArray(pair) || pair.length !== 2) return null
  const [lo, hi] = [Number(pair[0]), Number(pair[1])]
  if (!(Number.isFinite(lo) && Number.isFinite(hi)) || (lo === 0 && hi === 0)) return null
  return lo === -hi ? `±${number(hi)}` : `${number(lo)} – ${number(hi)}`
}

/** A list of ranges with the names of what they range over, leaving out the ones that are nothing. */
function ranges(pairs: unknown, axes: string[] = []): string[] {
  const out: string[] = []
  if (!Array.isArray(pairs)) return out
  pairs.forEach((pair, index) => {
    const shown = range(pair)
    if (shown) out.push(axes[index] ? `${axes[index]} ${shown}` : shown)
  })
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
      {shown.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  )
}

export function Contract({ policy }: { policy: PolicyMeta }) {
  const contract = policy.contract
  const observations = list(contract.observations)
  const actions = entries(contract.actions)
  const commands = entries(contract.commands)
  const events = list(contract.events)
  const source = policy.source
  const facts = [
    source.step !== undefined ? `第 ${text(source.step)} 次迭代` : '',
    source.iterations ? `训练了 ${text(source.iterations)} 次` : '',
    source.num_envs ? `${text(source.num_envs)} 个并行环境` : '',
    text(source.device),
  ].filter(Boolean)
  return (
    <>
      {policy.summary && <p>{policy.summary}</p>}
      {facts.length > 0 && (
        <div className="tags contract-facts">
          {facts.map((fact) => (
            <span key={fact} className="tag">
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
      {commands.length > 0 && (
        <Part title="被告知的">
          <Lines
            lines={commands.map(([name, command]) => {
              const again = Array.isArray(command.resampling_time_range)
                ? `每 ${command.resampling_time_range.map(number).join('–')} 秒重新抽一次`
                : ''
              const twist = command.command_field === 'vel_command_b'
              const spans = ranges(command.rand_ranges, twist ? TWIST_AXES : [])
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
              return `${what}：${spans.join('、') || '范围都是 0，等于不随机'}`
            })}
          />
        </Part>
      )}
    </>
  )
}
