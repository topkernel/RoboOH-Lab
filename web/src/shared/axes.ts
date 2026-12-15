/**
 * What the components of a traced random draw are, in the order mjlab draws them. The bundles
 * built from tasks say how wide each draw is (`rand_ranges`) but not what each one is for: that
 * is only known from the function the term was traced from. Named here once, for the panels of
 * the bench and for the parameter table of the Sim Host.
 */

/** `reset_root_state_uniform`: the pose, then the velocity. */
export const POSE_AXES = ['x', 'y', 'z', '翻滚', '俯仰', '朝向', 'vx', 'vy', 'vz', 'ωx', 'ωy', 'ωz']

/** `UniformVelocityCommand`: the velocity it tells the robot, in its own frame. */
export const TWIST_AXES = ['前进', '平移', '转向']

/**
 * `UniformVelocityCommand` with `heading_command` draws four more lots after the heading to turn
 * to, in this order (`_resample_command`): each a 0–1 draw against the share of environments
 * that turn to the heading, stand still, are told velocities in the world frame, and only ever
 * go forward. The shares themselves are constants inside the traced graph.
 */
export const HEADING_AXES = ['目标朝向', '抽签：朝目标转', '抽签：站着不动', '抽签：按世界坐标系给', '抽签：只往前走']
