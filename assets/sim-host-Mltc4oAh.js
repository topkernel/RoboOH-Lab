import{s as yn,b as wn}from"./scripts-oUMxJb5o.js";function sn(o){return new URL(`./vendor/mjswan/${o}`,window.location.href).href}function vn(){return import(sn("mjswan.js"))}function _n(){return import(sn("manifest.js"))}async function we(o,e){let n;try{n=await fetch(o,{cache:"no-cache"})}catch(t){throw new Error(`${e}请求不到（${t.message}）`)}if(!n.ok)throw new Error(`${e}读取失败（HTTP ${n.status}）`);return n.json()}function on(o){const e=o.names;if(typeof e=="number")throw new Error("robosim 插件：这个 MuJoCo 构建把名称表暴露为裸指针，无法读取关节名");return e instanceof ArrayBuffer?new Uint8Array(e):new Uint8Array(e)}function xn(o){const e=on(o),n=new TextDecoder,t=[];for(let s=0;s<o.njnt;s++){const i=o.name_jntadr[s]??0;let r=i;for(;r<e.length&&e[r]!==0;)r++;t.push(n.decode(e.subarray(i,r)))}return t}function jn(o,e){const n=o.indexOf(e);if(n>=0)return n;const t=o.flatMap((s,i)=>s.endsWith(`/${e}`)?[i]:[]);return t.length===1?t[0]??-1:-1}function F(o,e){return jn(xn(o),e)}function kn(o,e){const n=on(o);let t=e;for(;t<n.length&&n[t]!==0;)t++;return new TextDecoder().decode(n.subarray(e,t))}function ve(o,e,n,t){for(let s=0;s<n;s++)if(kn(o,e[s]??0)===t)return s;return-1}function C(o,e,n,t,s){const i=typeof t=="string"?ve(o,e,n,t):-1;if(i<0)throw new Error(`模型里没有${s}「${String(t)}」`);return i}function oe(o){return Array.isArray(o)?o.filter(e=>typeof e=="string"):[]}function Sn(o,e){const n=Array.isArray(o)?o.filter(s=>typeof s=="string"):[],t=n.length>0?n:e;if(t.length===0)throw new Error("robosim 插件：没有可读的关节——请在配置里写 joints，或给策略设 policy_joint_names");return t}function _e(o,e){const n=new Array(e);for(let t=0;t<e;t++)n[t]=o?.[t]??0;return n}function En(o){let e=o>>>0;return()=>{e=e+1831565813>>>0;let n=e;return n=Math.imul(n^n>>>15,n|1),n^=n+Math.imul(n^n>>>7,n|61),((n^n>>>14)>>>0)/4294967296}}const G={next:Math.random,seed(o){this.next=Number.isFinite(o)?En(o):Math.random}};class Tn{tick=0;passes=0;latest=null;rest=[];seen=null;late=[];listeners=new Set;onFrame(e){return this.listeners.add(e),()=>{this.listeners.delete(e)}}noteLate(e){this.late.push(...e)}note(e,n,t,s){this.passes+=1;const i=this.seen;this.seen=e;const r=this.late;if(this.late=[],!i||i.episode!==e.episode)return;const a={tick:++this.tick,time:i.time,jointPos:i.jointPos,jointVel:i.jointVel,qpos:i.qpos,qvel:i.qvel,ctrl:_e(t,s),obs:i.obs,command:i.command,action:Array.from(n)};this.latest=a,this.rest=r;for(const l of this.listeners)l(a)}}const R=new Tn;class Mn{current=null;lastClosed=null;controlDt=0;fired=[];steps(){return this.current?R.tick-this.current.tick:0}seconds(){return this.steps()*this.controlDt}noteReset(e){if(this.current&&this.current.pass===R.passes)return;const n=this.current;this.lastClosed=n?{episode:n.episode,startTick:n.tick,endTick:R.tick,endedBy:this.fired[0]??null}:null,this.current={episode:(n?.episode??0)+1,tick:R.tick,pass:R.passes,jointPos:e},this.fired=[]}noteFired(e,n){this.fired.push({term:e,tick:R.tick,jointPos:n})}}const T=new Mn;class An{size;runner;model;data;qposAdr=[];qvelAdr=[];commandGroup;withVelocity;records;constructor(e,n){const t=e.getContext();if(!t?.mjModel||!t.mjData)throw new Error("RoboSim_joint_state：构造时拿不到 MuJoCo 模型");this.runner=e,this.model=t.mjModel,this.data=t.mjData;const s=Sn(n.joints,e.getPolicyJointNames());for(const r of s){const a=F(t.mjModel,r);if(a<0)throw new Error(`RoboSim_joint_state：模型里没有关节「${r}」`);this.qposAdr.push(t.mjModel.jnt_qposadr[a]??0),this.qvelAdr.push(t.mjModel.jnt_dofadr[a]??0)}this.commandGroup=typeof n.command=="string"?n.command:null,this.withVelocity=n.joint_vel!==!1,this.records=n.tap!==!1;const i=this.commandGroup?t.commandManager?.getCommand(this.commandGroup).length??0:0;this.size=s.length*(this.withVelocity?2:1)+i}compute(e){const n=this.qposAdr.map(r=>this.data.qpos[r]??0),t=this.withVelocity?this.qvelAdr.map(r=>this.data.qvel[r]??0):[],s=this.commandGroup?Array.from(this.runner.getContext()?.commandManager?.getCommand(this.commandGroup)??[]):[],i=[...n,...t,...s];return this.records&&R.note({episode:T.current?.episode??0,time:this.data.time,jointPos:n,jointVel:t,qpos:_e(this.data.qpos,this.model.nq),qvel:_e(this.data.qvel,this.model.nv),obs:i,command:s},this.runner.getLastActions(),this.data.ctrl,this.model.nu),Float32Array.from(i)}}class Rn{data;qposAdr;limit;term;constructor(e,n){const t=n.params??{},s=e.getContext(),i=typeof t.joint=="string"?t.joint:"",r=s?.mjModel?F(s.mjModel,i):-1;if(!s?.mjModel||!s.mjData||r<0)throw new Error(`RoboSim_joint_limit：模型里没有关节「${i}」`);if(this.data=s.mjData,this.qposAdr=s.mjModel.jnt_qposadr[r]??0,this.limit=Number(t.limit),!(this.limit>0))throw new Error("RoboSim_joint_limit：params.limit 必须是正数");this.term=n.name}evaluate(e){const n=this.data.qpos[this.qposAdr]??0;return Math.abs(n)<=this.limit?!1:(T.noteFired(this.term,R.latest?.jointPos??[]),!0)}}function Ie(o,e){if(typeof o=="number"&&Number.isFinite(o))return{lo:o,hi:o,eitherSide:!1};const n=t=>{if(!Array.isArray(t)||t.length!==2)throw new Error(`RoboSim_reset_joints：${e} 应写成 [最小值, 最大值]`);const s=Number(t[0]),i=Number(t[1]);if(!Number.isFinite(s)||!Number.isFinite(i)||s>i)throw new Error(`RoboSim_reset_joints：${e} 不是合法的范围`);return[s,i]};if(Array.isArray(o)){const[t,s]=n(o);return{lo:t,hi:s,eitherSide:!1}}if(o&&typeof o=="object"&&"magnitude"in o){const[t,s]=n(o.magnitude);return{lo:t,hi:s,eitherSide:!0}}throw new Error(`RoboSim_reset_joints：${e} 应是 [最小值, 最大值] 或 { "magnitude": […] }`)}class $n{positions=[];velocities=[];constructor(e){const n=e.params??{};for(const[t,s]of Object.entries(n.position??{}))this.positions.push([t,Ie(s,`position.${t}`)]);for(const[t,s]of Object.entries(n.velocity??{}))this.velocities.push([t,Ie(s,`velocity.${t}`)]);if(this.positions.length===0&&this.velocities.length===0)throw new Error("RoboSim_reset_joints：params 里没有 position 或 velocity")}onReset(e){const{mjModel:n,mjData:t}=e;if(!n||!t)throw new Error("RoboSim_reset_joints：重置时拿不到 MuJoCo 模型");for(const[s,i]of this.positions){const r=F(n,s);if(r<0)throw new Error(`RoboSim_reset_joints：模型里没有关节「${s}」`);const a=i.lo+G.next()*(i.hi-i.lo),l=i.eitherSide&&G.next()<.5?-1:1;t.qpos[n.jnt_qposadr[r]??0]=l*a}for(const[s,i]of this.velocities){const r=F(n,s);if(r<0)throw new Error(`RoboSim_reset_joints：模型里没有关节「${s}」`);t.qvel[n.jnt_dofadr[r]??0]=i.lo+G.next()*(i.hi-i.lo)}T.noteReset(Array.from({length:n.nq},(s,i)=>t.qpos[i]??0))}}const de={observations:{RoboSim_joint_state:An},terminations:{RoboSim_joint_limit:Rn},events:{RoboSim_reset_joints:$n}},u=(o,e)=>o[e]??0,M=(o,e)=>[u(o,e),u(o,e+1),u(o,e+2)],ce=(o,e)=>[u(o,e),u(o,e+3),u(o,e+6)],z=(o,e)=>[o[0]+e[0],o[1]+e[1],o[2]+e[2]],L=(o,e)=>[o[0]-e[0],o[1]-e[1],o[2]-e[2]],V=(o,e)=>[o[0]*e,o[1]*e,o[2]*e],K=(o,e)=>o[0]*e[0]+o[1]*e[1]+o[2]*e[2],W=o=>Math.sqrt(K(o,o)),Q=(o,e)=>[o[1]*e[2]-o[2]*e[1],o[2]*e[0]-o[0]*e[2],o[0]*e[1]-o[1]*e[0]];function ee(o,e,n){return[u(o,e)*n[0]+u(o,e+1)*n[1]+u(o,e+2)*n[2],u(o,e+3)*n[0]+u(o,e+4)*n[1]+u(o,e+5)*n[2],u(o,e+6)*n[0]+u(o,e+7)*n[1]+u(o,e+8)*n[2]]}function he(o,e,n){return[u(o,e)*n[0]+u(o,e+3)*n[1]+u(o,e+6)*n[2],u(o,e+1)*n[0]+u(o,e+4)*n[1]+u(o,e+7)*n[2],u(o,e+2)*n[0]+u(o,e+5)*n[1]+u(o,e+8)*n[2]]}function On(o,e,n){const t=new Array(9).fill(0);for(let s=0;s<3;s++)for(let i=0;i<3;i++)for(let r=0;r<3;r++)t[3*s+i]=(t[3*s+i]??0)+u(o,e+3*r+s)*u(o,n+3*r+i);return t}function xe(o,e){const[n,t,s]=M(o,e),[i,r,a]=M(o,e+3),[l,c,d]=M(o,e+6),f=n+r+d;if(f>0){const m=2*Math.sqrt(f+1);return[.25*m,(c-a)/m,(s-l)/m,(i-t)/m]}if(n>r&&n>d){const m=2*Math.sqrt(1+n-r-d);return[(c-a)/m,.25*m,(t+i)/m,(s+l)/m]}if(r>d){const m=2*Math.sqrt(1+r-n-d);return[(s-l)/m,(t+i)/m,.25*m,(a+c)/m]}const g=2*Math.sqrt(1+d-n-r);return[(i-t)/g,(s+l)/g,(a+c)/g,.25*g]}function rn(o,e){const n=Array.isArray(o)?o.map(Number):[];if(n.length!==3||n.some(t=>!Number.isFinite(t)))throw new Error(`${e} 应写成 [x, y, z]`);return n}function In([,o,e]){return[Math.cos(e)*Math.cos(o),Math.sin(e)*Math.cos(o),-Math.sin(o)]}function Ne(o,e){const n=Math.min(1,Math.max(-1,-u(o,e+6))),t=Math.asin(n);return Math.abs(n)<1-1e-9?[Math.atan2(u(o,e+7),u(o,e+8)),t,Math.atan2(u(o,e+3),u(o,e))]:[0,t,Math.atan2(-u(o,e+1),u(o,e+4))]}function Nn(o,e){const n=e[0]?.length??0;return o.map(t=>Array.from({length:n},(s,i)=>t.reduce((r,a,l)=>r+a*u(e[l]??[],i),0)))}function qn(o){return(o[0]??[]).map((e,n)=>o.map(t=>t[n]??0))}function Pn(o,e){const n=o.length,t=e[0]?.length??0,s=o.map((i,r)=>[...i,...e[r]??[]]);for(let i=0;i<n;i++){let r=i;for(let c=i+1;c<n;c++)Math.abs(u(s[c]??[],i))>Math.abs(u(s[r]??[],i))&&(r=c);const a=s[r]??[];s[r]=s[i]??[],s[i]=a;const l=u(s[i]??[],i);if(Math.abs(l)<1e-12)return null;for(let c=0;c<n;c++){if(c===i)continue;const d=u(s[c]??[],i)/l;if(d!==0)for(let f=i;f<n+t;f++)s[c][f]=u(s[c]??[],f)-d*u(s[i]??[],f)}}return s.map((i,r)=>i.slice(n).map(a=>a/u(i,r)))}class Dn{size;data;bodies;sites;positionWidth;extraWidth;constructor(e,n){const t=e.getContext(),s=t?.mjModel;if(!s||!t?.mjData)throw new Error("RoboSim_body_state：构造时拿不到 MuJoCo 模型");this.data=t.mjData;const i=n.pos??!0;if(this.positionWidth=i===!0?3:i==="xy"?2:0,n.quat&&n.yaw)throw new Error("RoboSim_body_state：quat 与 yaw 只能要一个");this.extraWidth=n.quat?4:n.yaw?1:0,this.bodies=oe(n.bodies).map(r=>C(s,s.name_bodyadr,s.nbody,r,"刚体")),this.sites=oe(n.sites).map(r=>C(s,s.name_siteadr,s.nsite,r,"站点")),this.size=this.bodies.length*(this.positionWidth+this.extraWidth)+3*this.sites.length}compute(e){const n=[];for(const t of this.bodies)this.positionWidth>0&&n.push(u(this.data.xpos,3*t),u(this.data.xpos,3*t+1)),this.positionWidth===3&&n.push(u(this.data.xpos,3*t+2)),this.extraWidth===4?n.push(...xe(this.data.xmat,9*t)):this.extraWidth===1&&n.push(Math.atan2(u(this.data.xmat,9*t+3),u(this.data.xmat,9*t)));for(const t of this.sites)n.push(...M(this.data.site_xpos,3*t));return R.noteLate(n),Float32Array.from(n)}}function Ln(o,e,n,t){if(typeof n.release_joint!="string")return!0;const s=F(o,n.release_joint);if(s<0)throw new Error(`${t}：模型里没有关节「${n.release_joint}」`);return(e.qpos[o.jnt_qposadr[s]??0]??0)>Number(n.release_above)}class an{model;data;params;term;constructor(e,n,t){const s=e.getContext();if(!s?.mjModel||!s.mjData)throw new Error(`${t}：构造时拿不到模型`);this.model=s.mjModel,this.data=s.mjData,this.term=n.name,this.params=n.params??{}}evaluate(e){return!this.satisfied()||!Ln(this.model,this.data,this.params,this.term)?!1:(T.noteFired(this.term,R.latest?.jointPos??[]),!0)}}class Cn extends an{body;site;radius;constructor(e,n){super(e,n,"RoboSim_at_site");const t=n.params??{};if(this.body=C(this.model,this.model.name_bodyadr,this.model.nbody,t.body,"刚体"),this.site=C(this.model,this.model.name_siteadr,this.model.nsite,t.site,"站点"),this.radius=Number(t.radius),!(this.radius>0))throw new Error("RoboSim_at_site：params.radius 必须是正数")}satisfied(){return W(L(M(this.data.xpos,3*this.body),M(this.data.site_xpos,3*this.site)))<this.radius}}class Fn extends an{addresses;min;max;constructor(e,n){super(e,n,"RoboSim_joint_window");const t=n.params??{};if(this.min=Number(t.min),this.max=Number(t.max),this.addresses=oe(t.joints).map(s=>{const i=F(this.model,s);if(i<0)throw new Error(`RoboSim_joint_window：模型里没有关节「${s}」`);return this.model.jnt_qposadr[i]??0}),this.addresses.length===0||!(this.min<=this.max))throw new Error("RoboSim_joint_window：params 需要 joints，以及 min ≤ max")}satisfied(){return this.addresses.every(e=>{const n=this.data.qpos[e]??0;return n>=this.min&&n<=this.max})}}const Bn=Math.PI/180;function me(o){const e=Array.isArray(o)?o.map(Number):[];return e.length===2&&e.every(t=>Number.isFinite(t))?e:[0,0]}class Wn{starts=[];constructor(e){for(const[n,t]of Object.entries(e.params??{})){const s=t??{},i=Array.isArray(s.xy)?s.xy:[];this.starts.push([n,{position:rn(s.pos,`RoboSim_reset_free：${n}.pos`),spread:[me(i[0]),me(i[1])],yaw:me(s.yaw_deg)}])}if(this.starts.length===0)throw new Error("RoboSim_reset_free：params 里没有要复位的自由关节")}onReset(e){const{mjModel:n,mjData:t}=e;if(!n||!t)throw new Error("RoboSim_reset_free：重置时拿不到 MuJoCo 模型");const s=([i,r])=>i+G.next()*(r-i);for(const[i,r]of this.starts){const a=F(n,i);if(a<0)throw new Error(`RoboSim_reset_free：模型里没有关节「${i}」`);const l=n.jnt_qposadr[a]??0,c=n.jnt_dofadr[a]??0,d=Bn*s(r.yaw);t.qpos[l]=r.position[0]+s(r.spread[0]),t.qpos[l+1]=r.position[1]+s(r.spread[1]),t.qpos[l+2]=r.position[2],t.qpos[l+3]=Math.cos(d/2),t.qpos[l+4]=0,t.qpos[l+5]=0,t.qpos[l+6]=Math.sin(d/2);for(let f=0;f<6;f++)t.qvel[c+f]=0}}}const pe={observations:{RoboSim_body_state:Dn},terminations:{RoboSim_at_site:Cn,RoboSim_joint_window:Fn},events:{RoboSim_reset_free:Wn}},Hn=`/**
 * The arm scenes' terms: where a body is, when a task is done, where things start.
 *
 * The backend composes these scenes (\`sim/so101.py\`, \`sim/arm_scenes.py\`) and names these
 * terms in their manifests. They follow mjswan's term protocols the way the terms in
 * \`plugins.ts\` do; the arm's own command, which does the work, is in \`ik.ts\`.
 */

import {
  findJoint,
  random,
  requireNamed,
  strings,
  tap,
  tracker,
  type MjData,
  type MjModel,
  type PolicyState,
  type ResetContext,
  type Runner,
} from './plugins'
import { at, norm, quaternion, sub, triple, vec3, type Vec3 } from './spatial'

type Records = Record<string, unknown>

// ── observations --------------------------------------------------------------------------------

/**
 * \`RoboSim_body_state\` — where bodies and sites are, for a policy to see what is not a joint.
 *
 *   { "name": "RoboSim_body_state", "bodies": ["cube"], "sites": ["goal"] }
 *
 * Each body gives its position (all three; the first two with \`"pos": "xy"\`; none with
 * \`"pos": false\`), then either \`"quat": true\` or \`"yaw": true\` if asked for; each site gives
 * its position. This term records nothing: \`RoboSim_joint_state\` does, once per step.
 */
export class BodyStateObservation {
  readonly size: number
  private readonly data: MjData
  private readonly bodies: number[]
  private readonly sites: number[]
  private readonly positionWidth: number
  private readonly extraWidth: number

  constructor(runner: Runner, config: Records) {
    const context = runner.getContext()
    const model = context?.mjModel
    if (!model || !context?.mjData) throw new Error('RoboSim_body_state：构造时拿不到 MuJoCo 模型')
    this.data = context.mjData
    const position = config.pos ?? true
    this.positionWidth = position === true ? 3 : position === 'xy' ? 2 : 0
    if (config.quat && config.yaw) throw new Error('RoboSim_body_state：quat 与 yaw 只能要一个')
    this.extraWidth = config.quat ? 4 : config.yaw ? 1 : 0
    this.bodies = strings(config.bodies).map((name) =>
      requireNamed(model, model.name_bodyadr, model.nbody, name, '刚体'),
    )
    this.sites = strings(config.sites).map((name) =>
      requireNamed(model, model.name_siteadr, model.nsite, name, '站点'),
    )
    this.size = this.bodies.length * (this.positionWidth + this.extraWidth) + 3 * this.sites.length
  }

  compute(_state: PolicyState): Float32Array {
    const out: number[] = []
    for (const body of this.bodies) {
      if (this.positionWidth > 0) out.push(at(this.data.xpos, 3 * body), at(this.data.xpos, 3 * body + 1))
      if (this.positionWidth === 3) out.push(at(this.data.xpos, 3 * body + 2))
      if (this.extraWidth === 4) out.push(...quaternion(this.data.xmat, 9 * body))
      else if (this.extraWidth === 1) {
        out.push(Math.atan2(at(this.data.xmat, 9 * body + 3), at(this.data.xmat, 9 * body)))
      }
    }
    for (const site of this.sites) out.push(...vec3(this.data.site_xpos, 3 * site))
    // It runs after the joint-state term, which has already noted this step: this is the rest of
    // what the policy is shown, kept for whoever wants the whole observation.
    tap.noteLate(out)
    return Float32Array.from(out)
  }
}

// ── terminations --------------------------------------------------------------------------------

/** Whether the jaw a term names in \`release_joint\` is open past \`release_above\`. */
function released(model: MjModel, data: MjData, params: Records, term: string): boolean {
  if (typeof params.release_joint !== 'string') return true
  const joint = findJoint(model, params.release_joint)
  if (joint < 0) throw new Error(\`\${term}：模型里没有关节「\${params.release_joint}」\`)
  return (data.qpos[model.jnt_qposadr[joint] ?? 0] ?? 0) > Number(params.release_above)
}

/** A termination that ends the episode when \`satisfied()\` says so, reporting the firing. */
abstract class Condition {
  protected readonly model: MjModel
  protected readonly data: MjData
  private readonly params: Records
  private readonly term: string

  constructor(runner: Runner, config: { name: string; params?: Records }, what: string) {
    const context = runner.getContext()
    if (!context?.mjModel || !context.mjData) throw new Error(\`\${what}：构造时拿不到模型\`)
    this.model = context.mjModel
    this.data = context.mjData
    this.term = config.name
    this.params = config.params ?? {}
  }

  evaluate(_state: PolicyState): boolean {
    if (!this.satisfied() || !released(this.model, this.data, this.params, this.term)) return false
    tracker.noteFired(this.term, tap.latest?.jointPos ?? [])
    return true
  }

  protected abstract satisfied(): boolean
}

/**
 * \`RoboSim_at_site\` — the episode ends once a body rests within \`radius\` of a site, released.
 *
 *   { "name": "RoboSim_at_site", "params": { "body": "cube", "site": "goal", "radius": 0.05,
 *     "release_joint": "gripper", "release_above": 0.9 } }
 *
 * Requiring the open jaw is what makes it "put down" rather than "carried over the goal".
 */
export class AtSiteTermination extends Condition {
  private readonly body: number
  private readonly site: number
  private readonly radius: number

  constructor(runner: Runner, config: { name: string; params?: Records }) {
    super(runner, config, 'RoboSim_at_site')
    const params = config.params ?? {}
    this.body = requireNamed(this.model, this.model.name_bodyadr, this.model.nbody, params.body, '刚体')
    this.site = requireNamed(this.model, this.model.name_siteadr, this.model.nsite, params.site, '站点')
    this.radius = Number(params.radius)
    if (!(this.radius > 0)) throw new Error('RoboSim_at_site：params.radius 必须是正数')
  }

  protected satisfied(): boolean {
    return norm(sub(vec3(this.data.xpos, 3 * this.body), vec3(this.data.site_xpos, 3 * this.site))) < this.radius
  }
}

/**
 * \`RoboSim_joint_window\` — the episode ends once every named joint lies within [min, max], released.
 *
 *   { "name": "RoboSim_joint_window", "params": { "joints": ["fold_1", "fold_2"],
 *     "min": -3.6, "max": -2.7, "release_joint": "left_gripper", "release_above": 0.9 } }
 */
export class JointWindowTermination extends Condition {
  private readonly addresses: number[]
  private readonly min: number
  private readonly max: number

  constructor(runner: Runner, config: { name: string; params?: Records }) {
    super(runner, config, 'RoboSim_joint_window')
    const params = config.params ?? {}
    this.min = Number(params.min)
    this.max = Number(params.max)
    this.addresses = strings(params.joints).map((name) => {
      const joint = findJoint(this.model, name)
      if (joint < 0) throw new Error(\`RoboSim_joint_window：模型里没有关节「\${name}」\`)
      return this.model.jnt_qposadr[joint] ?? 0
    })
    if (this.addresses.length === 0 || !(this.min <= this.max)) {
      throw new Error('RoboSim_joint_window：params 需要 joints，以及 min ≤ max')
    }
  }

  protected satisfied(): boolean {
    return this.addresses.every((address) => {
      const value = this.data.qpos[address] ?? 0
      return value >= this.min && value <= this.max
    })
  }
}

// ── events --------------------------------------------------------------------------------------

interface FreeStart {
  position: Vec3
  /** How far the first two coordinates may stray: \`[low, high]\` for x, then for y. */
  spread: [[number, number], [number, number]]
  yaw: [number, number]
}

const DEG = Math.PI / 180

/** A \`[low, high]\` pair as written in a config, or \`[0, 0]\` when it is not one. */
function pair(value: unknown): [number, number] {
  const list = Array.isArray(value) ? value.map(Number) : []
  const ok = list.length === 2 && list.every((entry) => Number.isFinite(entry))
  return ok ? (list as [number, number]) : [0, 0]
}

/**
 * \`RoboSim_reset_free\` — at every episode start, put a free-floating thing back, a little
 * differently each time.
 *
 *   { "name": "RoboSim_reset_free",
 *     "params": { "cube": { "pos": [0.2, -0.05, -0.26], "xy": [[-0.03, 0.03], [-0.04, 0.04]],
 *                          "yaw_deg": [-180, 180] } } }
 *
 * \`pos\` is where it goes, \`xy\` how far each of the first two coordinates may stray, \`yaw_deg\`
 * how it may be turned about the vertical. It lands level and at rest. Runs where the engine
 * already resets, beside \`RoboSim_reset_joints\`, which is the term reporting the episode's start.
 */
export class ResetFreeEvent {
  private readonly starts: [name: string, start: FreeStart][] = []

  constructor(config: { params?: Records }) {
    for (const [name, value] of Object.entries(config.params ?? {})) {
      const spec = (value ?? {}) as Records
      const spread = Array.isArray(spec.xy) ? spec.xy : []
      this.starts.push([
        name,
        {
          position: triple(spec.pos, \`RoboSim_reset_free：\${name}.pos\`),
          spread: [pair(spread[0]), pair(spread[1])],
          yaw: pair(spec.yaw_deg),
        },
      ])
    }
    if (this.starts.length === 0) throw new Error('RoboSim_reset_free：params 里没有要复位的自由关节')
  }

  onReset(context: ResetContext): void {
    const { mjModel, mjData } = context
    if (!mjModel || !mjData) throw new Error('RoboSim_reset_free：重置时拿不到 MuJoCo 模型')
    const draw = ([low, high]: [number, number]): number => low + random.next() * (high - low)
    for (const [name, start] of this.starts) {
      const joint = findJoint(mjModel, name)
      if (joint < 0) throw new Error(\`RoboSim_reset_free：模型里没有关节「\${name}」\`)
      const address = mjModel.jnt_qposadr[joint] ?? 0
      const velocity = mjModel.jnt_dofadr[joint] ?? 0
      const yaw = DEG * draw(start.yaw)
      mjData.qpos[address] = start.position[0] + draw(start.spread[0])
      mjData.qpos[address + 1] = start.position[1] + draw(start.spread[1])
      mjData.qpos[address + 2] = start.position[2]
      mjData.qpos[address + 3] = Math.cos(yaw / 2)
      mjData.qpos[address + 4] = 0
      mjData.qpos[address + 5] = 0
      mjData.qpos[address + 6] = Math.sin(yaw / 2)
      for (let k = 0; k < 6; k++) mjData.qvel[velocity + k] = 0
    }
  }
}

/** What an arm scene's manifest may name, beside the terms every scene has in \`plugins\`. */
export const armPlugins = {
  observations: { RoboSim_body_state: BodyStateObservation },
  terminations: { RoboSim_at_site: AtSiteTermination, RoboSim_joint_window: JointWindowTermination },
  events: { RoboSim_reset_free: ResetFreeEvent },
}
`,zn=`/**
 * The Sim Host: the one simulation engine of its page, and the message protocol around it.
 *
 * It is loaded on its own (\`sim-host.html\`) and usually sits in an iframe. Everything a
 * bench does to a robot passes through here — a person's keys, a chosen policy, an
 * evaluation, a recording, a dialogue agent's tool call — and everything the benches show
 * about the robot comes back out as messages (see shared/protocol.ts).
 *
 * Three rules shape the rest:
 *
 *  - The viewport keeps running without the backend. The backend keeps records; it does not
 *    simulate.
 *  - "Let go" and "pause" are different things. Releasing a key sends the command's default
 *    and physics goes on; only \`pause\` freezes the simulation.
 *  - An episode starts from where its reset put things. What the keys had moved an arm to is
 *    forgotten at a reset, as the engine forgets every command; a demonstration starts over.
 *  - Keys count only while the viewport has focus. Losing focus (or the tab being hidden)
 *    releases every key.
 *  - A key held on a slider that waits for a switch turns the switch on while it is held. A
 *    trained policy's velocity command works that way: off the switch it samples its own
 *    commands, on it follows the sliders.
 */

import type {
  CommandInfo,
  LoadedInfo,
  FromHost,
  OwnPolicy,
  PolicyFile,
  SimFeature,
  SimState,
  TapFrame,
  ToHost,
  WsToHost,
} from '../shared/protocol'
import type { ControlBinding, PolicyRole, SceneMeta, TaskDemo } from '../shared/scene'
import { armPlugins } from './arms'
import { fetchJson, loadEngine, loadManifestReader } from './engine'
import { InternalsPanel, type InternalsView, type LoopView, type SceneFile } from './internals'
import { ikPlugin, ikTerms, type IkCommand } from './ik'
import { describe, onnxSignature, unfit, type OnnxSignature } from './onnxMeta'
import type {
  Bytes,
  ByteSource,
  Catalog,
  EnginePlugins,
  MjswanEngine,
  MjswanEngineState,
  PolicyInput,
  TermActivity,
} from './mjswanTypes'
import { StatusOverlay } from './overlay'
import { plugins, random, tap, tracker } from './plugins'
import { ScriptRunner, scripts, type ScriptArm } from './scripts'
import { readMjz } from './mjz'
import { AgentTools, type ToolContext } from './tools'
import type { Sender, Transport } from './transport'

/** How often the page and the backend are told about the simulation. */
export const STATE_INTERVAL_MS = 100

export class SimHostError extends Error {
  constructor(
    readonly code: string,
    reason: string,
    readonly fix?: string,
  ) {
    super(reason)
    this.name = 'SimHostError'
  }
}

interface Loaded {
  baseUrl: string
  projectId: string
  sceneId: string
  info: LoadedInfo
}

type LoadRequest = Extract<ToHost, { type: 'load' }>

interface Reply {
  (response: FromHost): void
}

/** Reads a document-relative path under \`base\`, an absolute URL ending in a slash. */
const byteSource =
  (base: string): ByteSource =>
  (relPath) =>
  async () => {
    // Revalidated with the server, as the manifest is: a bundle rebuilt in place must not
    // be served from the browser's cache with its old scene or policies.
    const response = await fetch(new URL(relPath, base), { cache: 'no-cache' })
    if (!response.ok) throw new Error(\`场景文件读取失败：\${relPath}（HTTP \${response.status}）\`)
    return response.arrayBuffer()
  }

/** What the key pressed most recently among those held does. */
const lastHeld = (keys: Map<string, ControlBinding>): ControlBinding | undefined => [...keys.values()].at(-1)

const clamp = (value: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, value))

/** The RoboSim terms a scene's manifest may name: those every scene has, and the arm scenes' own. */
const allPlugins: EnginePlugins = {
  observations: { ...plugins.observations, ...armPlugins.observations },
  terminations: { ...plugins.terminations, ...armPlugins.terminations },
  events: { ...plugins.events, ...armPlugins.events },
  commands: { ...ikPlugin.commands },
}

const isTaskDemo = (demo: SceneMeta['demo'] | undefined): demo is TaskDemo => !!demo && 'script' in demo

export function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** The strings under \`value\`, where it is a list of them. */
function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
}

/** Whether anything under \`value\` is a term entry named \`name\`. */
function mentionsTerm(value: unknown, name: string): boolean {
  if (Array.isArray(value)) return value.some((item) => mentionsTerm(item, name))
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return record.name === name || Object.values(record).some((nested) => mentionsTerm(nested, name))
}

/** The observation group the step is recorded through, beside a policy that has no term of
 * ours in what it sees. */
const SIDE_GROUP = 'robosim'

/**
 * A bundle that mjswan's Builder traced states the whole of its policy's input, so nothing can
 * be added to it. The engine computes every observation group each step whether or not the
 * policy reads it, so the step is recorded through a group of our own beside the policy's: the
 * joints the policy acts with, and its command where it has exactly one.
 *
 * Such a bundle names no \`policy_joint_names\` — the engine takes them from the ONNX's own
 * metadata — so the joints are read off the action terms, which list them as mjlab does.
 */
function withSideTap(policy: PolicyInput | null): PolicyInput | null {
  const observations = policy?.config.observations
  if (!policy || !observations || !('actor' in observations)) return policy
  if (mentionsTerm(observations, 'RoboSim_joint_state')) return policy
  const commands = Object.keys(policy.config.commands ?? {})
  const term: Record<string, unknown> = { name: 'RoboSim_joint_state' }
  if (commands.length === 1) term.command = commands[0]
  const driven = Object.values(policy.config.actions ?? {}).flatMap((action) => {
    const names = (action as { actuator_names?: unknown } | null)?.actuator_names
    return Array.isArray(names) ? names.filter((name): name is string => typeof name === 'string') : []
  })
  if (driven.length > 0) term.joints = driven
  return {
    ...policy,
    config: { ...policy.config, observations: { ...observations, [SIDE_GROUP]: [term] } },
  }
}

/** The joints the policy acts with, as a table can name them: without the entity mjlab prefixes. */
const drivenJoints = (policy: PolicyInput | null): string[] =>
  observedJoints(policy).map((joint) => joint.slice(joint.lastIndexOf('/') + 1))

const sideTerm = (policy: PolicyInput | null): Record<string, unknown> | undefined =>
  (policy?.config.observations?.[SIDE_GROUP] as unknown[] | undefined)?.[0] as
    | Record<string, unknown>
    | undefined

/** What mjlab's velocity command calls its axes, in words; anything else goes by its own label. */
const COMMAND_INPUT_NAMES: Record<string, string> = {
  lin_vel_x: '前进速度',
  lin_vel_y: '平移速度',
  ang_vel_z: '转向角速度',
}

/**
 * What the side group observes, named for the tables: a position and a velocity per joint, then
 * the command's inputs. A bundle built from a task describes its policy's input as a whole, so
 * there is nothing in it to name what each step is shown by.
 */
function sideObsOrder(policy: PolicyInput): string[] {
  const names = drivenJoints(policy).flatMap((joint) => [\`\${joint} 位置\`, \`\${joint} 速度\`])
  const group = sideTerm(policy)?.command
  const entry = typeof group === 'string' ? (policy.config.commands?.[group] ?? null) : null
  const inputs = (entry as { ui?: { inputs?: unknown } } | null)?.ui?.inputs
  for (const input of Array.isArray(inputs) ? inputs : []) {
    const { name, label, type } = (input ?? {}) as { name?: string; label?: string; type?: string }
    if ((type === 'slider' || type === 'checkbox') && name) {
      names.push(COMMAND_INPUT_NAMES[name] ?? label ?? name)
    }
  }
  return names
}

/** The joints the policy acts with: the engine's \`policy_joint_names\`. */
function policyNames(policy: PolicyInput | null): string[] {
  return policy?.config.policy_joint_names ?? []
}

/** The joints the policy is shown, i.e. those the benches can plot: the RoboSim observation's
 *  own list where there is one, else the joints it acts with. */
function observedJoints(policy: PolicyInput | null): string[] {
  const sections = Object.values(policy?.config.observations ?? {})
  for (const section of sections) {
    const entries = Array.isArray(section) ? section : ((section as { components?: unknown[] })?.components ?? [])
    for (const entry of entries) {
      const term = entry as { name?: unknown; joints?: unknown } | null
      if (term?.name === 'RoboSim_joint_state' && Array.isArray(term.joints)) {
        const joints = term.joints.filter((joint): joint is string => typeof joint === 'string')
        if (joints.length > 0) return joints
      }
    }
  }
  return policyNames(policy)
}

export class SimHost {
  private engine: MjswanEngine | null = null
  private loaded: Loaded | null = null
  private meta: SceneMeta | null = null
  private controlDt = 0
  /** "event" when the MDP has the RoboSim reset term, else the engine's episode counter. */
  private resetReporting: 'event' | 'engine' = 'engine'
  private lastLoad: LoadRequest | null = null

  // commands, by id "<group>:<input>"
  private commandDefaults = new Map<string, number>()
  private commandLimits = new Map<string, [number, number]>()
  /** What the policy's action is, dimension by dimension, as the tables name it. */
  private actionNames: string[] = []
  /** The sliders that wait for a switch, by switch: \`{"drive:enabled": ["drive:x", "drive:y"]}\`. */
  private gated = new Map<string, string[]>()
  /** Values set through messages, by the demo script or by an agent. */
  private base = new Map<string, number>()
  /** Keys held right now: command → key code → what the key does. */
  private held = new Map<string, Map<string, ControlBinding>>()
  /** The inputs a key moves on or steps through; a new episode finds them back at their defaults. */
  private readonly keyed = new Set<string>()
  private pulse: { command: string; value: number; until: number } | null = null
  private pushSign: 1 | -1 = -1
  /** A demonstration that steps one command input through values. */
  private demo: { nextAt: number; index: number } | null = null
  /** A demonstration the Sim Host performs itself, when the scene has one and it is switched on. */
  private script: ScriptRunner | null = null
  private lastFrameAt = 0
  /** An agent's tools, for the scene in the viewport. Created once; it reads the scene as it changes. */
  private readonly tools: AgentTools
  /** The bodies the scene's policy is shown the position of; an agent is told of them too. */
  private observedBodies: string[] = []
  /** The episode's time limit where the scene has one; how the last episode ended. */
  private episodeLengthS: number | null = null
  private lastEnd: { episode: number; term: string; steps: number } | null = null

  // telemetry
  private frames = 0
  private fpsAt = 0
  private fps = 0
  private realTimeAt = 0
  private realTimeTick = 0
  private realTimeFactor = 0
  private lastStateAt = 0
  /** True while a load is under way: the engine's counters move then, and mean nothing yet. */
  private loading = false
  /** The engine's error already said over the viewport; it stays set until another scene loads. */
  private engineError: string | null = null
  private lastMdpEpisode = -1
  private lastEpisodeTime = 0
  /** The engine's activity log as last read; it only grows at the back. */
  private activitySeen: string[] = []
  private readonly reportedEnds = new Set<number>()

  /** Whatever else must run once per rendered frame: evaluations, recordings, tool calls. */
  readonly frameHooks = new Set<(now: number) => void>()
  private queue: Promise<unknown> = Promise.resolve()
  private readonly status: StatusOverlay
  /** "看内部": the panel over the viewport. It reads the scene as it stands, never a copy of it. */
  private readonly internals: InternalsPanel
  /** The scene's model as it was handed to the engine, to be read again for the panel. */
  private model: Bytes | null = null
  private sceneFiles: Promise<SceneFile[]> | null = null

  constructor(
    private readonly viewport: HTMLElement,
    private readonly transport: Transport,
    private readonly engineVersion: string,
    options: { internalsButton?: boolean } = {},
  ) {
    this.status = new StatusOverlay(viewport)
    this.status.setRetry(() => {
      if (this.lastLoad) this.handle(this.lastLoad, 'app')
    })
    this.tools = new AgentTools(this.toolContext())
    this.internals = new InternalsPanel(
      viewport,
      () => this.internalsView(),
      () => this.readSceneFiles(),
      (open) => this.transport.emitToPage({ type: 'internals', open }),
    )
    if (options.internalsButton === false) this.internals.hideButton()
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.releaseAll)
    document.addEventListener('visibilitychange', this.onVisibility)
    requestAnimationFrame(this.loop)
  }

  /** "看内部" opened or closed from outside, as the address parameters may ask. */
  showInternals(open: boolean): void {
    if (open) this.internals.show()
    else this.internals.hide()
  }

  /** What the internals panel shows, read as the scene stands now. */
  private internalsView(): InternalsView {
    const engine = this.engine
    const state = engine?.getState()
    const frame = this.episodeFrame()
    const info = this.loaded?.info
    const contract = info?.contract ?? {}
    const labels = new Map((info?.terminations ?? []).map((term) => [term.name, term.label]))
    const frozenBy = state?.mdp.frozenBy?.term
    const loop: LoopView = {
      running: state?.phase === 'running',
      heldBy: frozenBy ? (labels.get(frozenBy) ?? this.meta?.terminations[frozenBy] ?? frozenBy) : null,
      episode: tracker.current?.episode ?? state?.mdp.episode ?? 0,
      step: this.episodeSteps(),
      time: engine ? this.episodeTime() : 0,
      controlDt: this.controlDt,
      fps: this.fps,
      realTimeFactor: this.realTimeFactor,
      policy: info?.policy_role === 'policy' ? (info.policy_name ?? info.policy_id) : null,
      // The whole observation: the joint-state term's part, then what the terms after it gave.
      obs: { names: stringList(contract.obs_order), values: frame ? [...frame.obs, ...tap.rest] : [] },
      action: { names: this.actionNames, values: frame?.action ?? [] },
      commands: engine && state ? this.commandInfos(state) : [],
      terminations: (state?.mdp.terminations ?? []).map((term) => ({
        name: term.name,
        label: labels.get(term.name) ?? this.meta?.terminations[term.name] ?? term.name,
        active: term.active,
        timeOut: term.timeOut,
      })),
    }
    const meta = this.meta
    return {
      scene:
        meta && info
          ? {
              key: info.scene_key,
              id: meta.id,
              name: meta.name,
              description: meta.description,
              robot: meta.robot,
              policy: {
                id: info.policy_id,
                name: info.policy_name,
                role: info.policy_role,
                action: typeof contract.action === 'string' ? contract.action : '',
              },
              simplifications: meta.simplifications,
              reset: meta.reset,
            }
          : null,
      loop,
      arms: Object.entries(meta?.rua?.arms ?? {}).flatMap(([name, spec]) =>
        spec.kind === 'ik'
          ? [{ name, arm: this.armTerm(spec.command).snapshot(), gripper: spec.gripper ?? null }]
          : [],
      ),
    }
  }

  /** The scene's own files: the definition it was generated from, and the model in its archive. */
  private readSceneFiles(): Promise<SceneFile[]> {
    if (!this.sceneFiles) {
      const model = this.model
      this.sceneFiles = (async () => {
        if (!model) return []
        const bytes = typeof model === 'function' ? await model() : model
        const files: SceneFile[] = [
          { name: '场景的定义（RoboSim.json 里这个场景的部分）', text: JSON.stringify(this.meta, null, 2) },
        ]
        for (const [name, text] of Object.entries(await readMjz(bytes))) files.push({ name, text })
        return files
      })()
    }
    return this.sceneFiles
  }

  /** What an agent's tools see of the scene in the viewport, read as it is used. */
  private toolContext(): ToolContext {
    const host = this
    return {
      get rua() {
        return host.meta?.rua ?? null
      },
      arm: (command) => this.armTerm(command),
      limits: (id) => this.commandLimits.get(id) ?? [-Infinity, Infinity],
      current: (id) => this.base.get(id) ?? this.commandDefaults.get(id) ?? 0,
      setCommand: (id, value) => this.setCommand(id, value),
      nextFrame: () =>
        new Promise<void>((resolve) => {
          const once = () => {
            this.frameHooks.delete(once)
            resolve()
          }
          this.frameHooks.add(once)
        }),
      episode: () => {
        const mdp = this.needEngine().getState().mdp
        return {
          // Numbered as the page numbers episodes — the tracker's count, which leaves out the
          // resets a load makes — with the engine's own count beside it: that one moves the
          // moment a reset lands, a frame before the tracker is told.
          number: tracker.current?.episode ?? mdp.episode,
          serial: mdp.episode,
          steps: this.episodeSteps(),
          controlDt: this.controlDt,
          lengthS: this.episodeLengthS,
          endedBy: mdp.frozenBy?.term ?? null,
          running: this.engine?.getState().phase === 'running',
          previous: this.lastEnd,
        }
      },
      objects: () => {
        // Every arm term reads the same model, so the first one there is will do.
        const first = Object.values(this.meta?.rua?.arms ?? {}).find((spec) => spec.kind === 'ik')
        if (!first) return {}
        const arm = this.armTerm(first.command)
        return Object.fromEntries(
          this.observedBodies.flatMap((body) => {
            const world = arm.body(body)
            return world ? [[body, world] as const] : []
          }),
        )
      },
      pause: () => this.needEngine().pause(),
      capture: async () => blobToDataUrl(await this.needEngine().captureThumbnail({ maxDim: 640, quality: 0.8 })),
    }
  }

  /** What the loaded scene lets a person or an agent do; null before the first load. */
  get info(): LoadedInfo | null {
    return this.loaded?.info ?? null
  }

  get sceneMeta(): SceneMeta | null {
    return this.meta
  }

  // ── messages ───────────────────────────────────────────────────────────────────────────

  /** One model operation at a time: a load asked for later waits for the one before it. */
  handle(message: WsToHost, from: Sender): void {
    const respond: Reply = (response) => {
      const withId = { ...response, request_id: message.request_id }
      if (from === 'backend') this.transport.emit(withId)
      else this.transport.emitToPage(withId)
    }
    // A tool call may run for seconds, and one runs at a time, on a queue of its own: a ping, a
    // pause or a load is not kept waiting behind an arm's journey.
    if (message.type === 'tool_call') {
      this.tools
        .submit(message)
        .then((outcome) =>
          respond({
            type: 'tool_result',
            call_id: message.call_id,
            session_id: message.session_id,
            source: 'sim',
            ...outcome,
          }),
        )
        .catch((error: unknown) => this.report(error, respond))
      return
    }
    const task = this.queue.then(() => this.dispatch(message, respond))
    this.queue = task.catch(() => undefined)
    task.catch((error: unknown) => this.report(error, respond))
  }

  private report(error: unknown, respond: Reply): void {
    if (error instanceof SimHostError) {
      respond({ type: 'error', code: error.code, reason: error.message, fix: error.fix })
      return
    }
    console.error('[sim-host]', error)
    respond({ type: 'error', code: 'internal', reason: \`仿真端出了错：\${reasonOf(error)}\` })
  }

  private async dispatch(message: WsToHost, respond: Reply): Promise<void> {
    switch (message.type) {
      case 'registered':
        return // the backend's acknowledgement of our register
      case 'hello':
        return respond(this.ready())
      case 'ping':
        return respond({ type: 'pong', nonce: message.nonce })
      case 'load':
        return this.load(message)
      case 'internals':
        return this.showInternals(message.open)
      case 'thumbnail': {
        this.needScene()
        const blob = await this.needEngine().captureThumbnail({ maxDim: 480, quality: 0.8 })
        return respond({ type: 'thumbnail', data_url: await blobToDataUrl(blob) })
      }
    }
    // Everything below acts on the scene in the viewport.
    this.needScene()
    const engine = this.needEngine()
    switch (message.type) {
      case 'command':
        return this.setCommand(message.command, message.value)
      case 'play':
        return this.play()
      case 'pause':
        return engine.pause()
      case 'reset':
        return this.nextEpisode()
      case 'push':
        return this.push()
      case 'demo':
        return this.setDemo(message.enabled)
      default:
        return respond({
          type: 'error',
          code: 'unsupported_message',
          reason: \`仿真端还不认识这种消息：\${String((message as ToHost).type)}\`,
        })
    }
  }

  private ready(): FromHost {
    return { type: 'ready', engine: { name: 'mjswan', version: this.engineVersion } }
  }

  /** Let the page know whether anything is keeping records behind the viewport. */
  announceBackend(connected: boolean): void {
    this.transport.emitToPage({ type: 'backend', connected })
  }

  /** Says something over the viewport for a while: for a page with no controls of its own to show it. */
  notice(message: string): void {
    this.status.notice(message)
  }

  /** Tell the backend which endpoint this is and what it can do for its scene. */
  register(): boolean {
    if (!this.loaded) return false
    const meta = this.meta
    return this.transport.sendToBackend({
      type: 'register',
      scene_key: this.loaded.info.scene_key,
      build_id: this.loaded.info.build_id,
      tools: [
        ...(this.loaded.info.features.includes('rua_move') ? ['move'] : []),
        'hold',
        'capture_scene',
        'finish',
      ],
      features: this.loaded.info.features,
      controls: (meta?.controls ?? []).map((control) => ({ command: control.command, label: control.label })),
    })
  }

  // ── loading ────────────────────────────────────────────────────────────────────────────

  private async load(message: LoadRequest): Promise<void> {
    this.lastLoad = message
    this.loading = true
    try {
      await this.loadScene(message)
    } catch (error) {
      // "Retry" asks for the scene with its own policy: a file that would not go on is not
      // sent again.
      if (message.policy_file && this.lastLoad === message) this.lastLoad = { ...message, policy_file: undefined }
      throw error
    } finally {
      this.loading = false
    }
  }

  private async loadScene(message: LoadRequest): Promise<void> {
    // Whatever an agent had asked of the old scene is not carried into the new one.
    this.tools.abort()
    // The site's own copy of the bundle — \`sim/<build_id>/\` under whatever path the app itself is
    // at — unless the message says it is served from somewhere else.
    const baseUrl = \`\${(message.base_path ?? \`\${import.meta.env.BASE_URL}sim/\${message.build_id}/\`).replace(/\\/+$/, '')}/\`
    // Seeded before the load, because the first episode starts inside it.
    random.seed(message.seed ?? Number.NaN)

    const [document, build] = await Promise.all([
      fetchJson(\`\${baseUrl}manifest.json\`, '场景包的 manifest.json'),
      fetchJson(\`\${baseUrl}RoboSim.json\`, '场景包的 RoboSim.json').catch(() => null),
    ])
    const catalog: Catalog = (await loadManifestReader()).parseManifest(
      document as object,
      byteSource(new URL(baseUrl, window.location.href).href),
    )
    const project = message.project_id ? this.pick(catalog.projects, message.project_id, '工程') : catalog.projects[0]
    if (!project) throw new SimHostError('empty_build', '这个场景包里没有工程')
    const sceneEntry = message.scene_id ? this.pick(project.scenes, message.scene_id, '场景') : project.scenes[0]
    if (!sceneEntry) throw new SimHostError('empty_project', \`工程「\${project.name}」里没有场景\`)
    const sceneMeta = sceneDescription(build, project.id, sceneEntry.id)
    // Asked for by id; not asked for at all, the scene's own choice; null, none.
    const asked = message.policy_id === undefined ? (sceneMeta?.default_policy ?? null) : message.policy_id
    const policyEntry = asked ? this.pick(sceneEntry.policies, asked, '策略') : null
    const described = policyEntry ? sceneMeta?.policies.find((policy) => policy.id === policyEntry.id) : undefined
    const role: PolicyRole | null = policyEntry ? (described?.role ?? 'policy') : null
    // What the page calls them, where it says; the bundle's own names otherwise.
    const sceneName = sceneMeta?.name ?? sceneEntry.name
    const policyName = described?.name ?? policyEntry?.name ?? null

    // \`buildScene()\` resolves the default policy's bytes; the asked-for one is attached here.
    const sceneInput = await sceneEntry.buildScene()
    sceneInput.plugins = { ...sceneInput.plugins, ...allPlugins }
    // What the scene came with for the policy slot.
    const bundled: PolicyInput | null = policyEntry
      ? withSideTap(
          await (async () => {
            const built = await policyEntry.build()
            return { ...built, plugins: { ...built.plugins, ...allPlugins } }
          })(),
        )
      : null
    // A person's own model takes that slot with everything but its bytes kept.
    const contract: Record<string, unknown> = { ...(described?.contract ?? {}) }
    let own = message.policy_file
      ? this.ownPolicy(message.policy_file, bundled, contract, sceneName, policyName)
      : null
    let policyInput: PolicyInput | null = own?.input ?? bundled
    sceneInput.policy = policyInput
    // The panel shows the files of the scene that is being loaded, not of the one before.
    this.model = sceneInput.model
    this.sceneFiles = null
    this.internals.sceneChanged()
    // A termination with a time limit gives the episode its budget; the shortest such wins.
    const limits = Object.values(policyInput?.config.terminations ?? {})
      .map((term) => Number((term as { episode_length_s?: unknown }).episode_length_s))
      .filter((seconds) => seconds > 0)
    this.episodeLengthS = limits.length > 0 ? Math.min(...limits) : null
    this.lastEnd = null
    // The bodies whose position the policy observes, through the RoboSim observation term.
    this.observedBodies = Object.values(policyInput?.config.observations ?? {}).flatMap((section) => {
      const entries = Array.isArray(section) ? section : ((section as { components?: unknown[] })?.components ?? [])
      return entries.flatMap((entry) => {
        const term = entry as { name?: unknown; bodies?: unknown }
        return term?.name === 'RoboSim_body_state' && Array.isArray(term.bodies)
          ? term.bodies.filter((body): body is string => typeof body === 'string')
          : []
      })
    })

    const engine = await this.ensureEngine()
    // A new episode begins inside the load, and the tracker counts from where it starts, so
    // it is cleared here and not after: wiping it afterwards would lose that first episode.
    this.controlDt = sceneInput.controlDt ?? 0
    tracker.controlDt = this.controlDt
    tracker.current = null
    tracker.lastClosed = null
    this.reportedEnds.clear()
    const sameScene =
      this.loaded !== null &&
      this.loaded.baseUrl === baseUrl &&
      this.loaded.projectId === project.id &&
      this.loaded.sceneId === sceneEntry.id
    // Held at an episode's end when its policy is changed, the scene goes on with the new
    // policy's first episode, as a scene newly loaded does; paused by hand, it stays paused.
    const resume = sameScene && engine.getState().mdp.frozenBy != null
    this.status.show(\`正在加载「\${sceneName}」…\`)
    // Set when the slot took a person's own model and the engine could not run it: the scene
    // goes on with its own policy, and the page hears of the file once it is up.
    let failure: SimHostError | null = null
    try {
      if (sameScene) await engine.setPolicy(policyInput)
      else await engine.loadScene(sceneInput)
    } catch (error) {
      if (!own) throw this.loadFailed(sceneName, error)
      // What the file declares of itself fit; its graph did not. The engine keeps nothing of a
      // policy that fails, so the scene's own goes back in rather than none.
      failure = new SimHostError(
        'own_policy_failed',
        \`「\${own.shown.name}」放上了「\${sceneName}」的策略位，引擎却没能运行它：\${reasonOf(error)}\`,
        '文件声明的输入输出是对的，问题在计算图里面。场景已经放回自己的策略在跑；换一个导出的文件再试。',
      )
      policyInput = bundled
      sceneInput.policy = policyInput
      this.status.show(\`「\${own.shown.name}」没能运行，正在放回「\${sceneName}」自己的策略…\`)
      own = null
      try {
        if (sameScene) await engine.setPolicy(policyInput)
        else await engine.loadScene(sceneInput)
      } catch (again) {
        throw this.loadFailed(sceneName, again)
      }
    }

    this.meta = sceneMeta
    this.resetReporting = mentionsTerm(policyInput?.config.events, 'RoboSim_reset_joints') ? 'event' : 'engine'
    this.readCommands(policyInput, engine.getState())
    this.base.clear()
    this.held.clear()
    this.pulse = null
    this.demo = null
    this.script = null
    this.keyed.clear()
    for (const control of sceneMeta?.controls ?? []) {
      if (control.jog || control.toggle) this.keyed.add(control.command)
    }
    if (!sameScene || resume) engine.play()
    this.hideRays(policyInput)

    const state = engine.getState()
    this.actionNames = this.meta?.record?.action_names ?? []
    // Shown by the side group, where there is one: its joints, its command, and the policy's action.
    if (policyInput && sideTerm(policyInput)) {
      contract.obs_order = sideObsOrder(policyInput)
      this.actionNames = drivenJoints(policyInput)
    }
    const running = own?.shown ?? null
    const info: LoadedInfo = {
      scene_key: \`\${message.build_id}:\${project.id}:\${sceneEntry.id}\`,
      build_id: message.build_id,
      project_id: project.id,
      scene_id: sceneEntry.id,
      policy_id: policyEntry?.id ?? null,
      policy_name: running ? \`本地 · \${running.name}\` : policyName,
      policy_role: role,
      policy_file: running,
      features: this.features(policyInput, state),
      contract,
      obs_dim: typeof contract.obs_dim === 'number' ? contract.obs_dim : null,
      act_dim:
        typeof policyInput?.config.policy_num_actions === 'number'
          ? policyInput.config.policy_num_actions
          : policyNames(policyInput).length,
      control_hz: this.controlDt > 0 ? Math.round(1 / this.controlDt) : 0,
      backend: 'wasm',
      joint_names: observedJoints(policyInput),
      commands: this.commandInfos(state),
      terminations: state.mdp.terminations.map((term) => ({
        name: term.name,
        label: sceneMeta?.terminations[term.name] ?? term.name,
      })),
      reset_summary: sceneMeta?.reset?.summary ?? null,
    }
    this.loaded = { baseUrl, projectId: project.id, sceneId: sceneEntry.id, info }
    // Whatever the load did to the engine's counters is not an episode ending: start from here.
    const after = engine.getState().mdp
    this.lastMdpEpisode = after.episode
    // A scene with a reset term of ours reports each episode's start itself, the first one
    // inside the load. One without has to be told, or its first episode counts no steps.
    if (this.resetReporting === 'engine') tracker.noteReset([])
    this.lastEpisodeTime = after.time
    this.activitySeen = after.activity.map(activityKey)
    // Not news any more, if a policy the engine refused left one.
    this.engineError = engine.getState().error?.message ?? null
    this.status.hide()
    this.transport.emit({ type: 'loaded', ...info })
    this.register()
    if (failure) throw failure
  }

  private loadFailed(scene: string, error: unknown): SimHostError {
    this.engineError = this.engine?.getState().error?.message ?? null
    this.status.failed(\`「\${scene}」没能加载\`, reasonOf(error))
    return new SimHostError(
      'load_failed',
      \`场景「\${scene}」没能加载：\${reasonOf(error)}\`,
      '打开浏览器控制台看完整报错；确认场景包完整，或换一个场景。',
    )
  }

  /**
   * A person's own ONNX model for the scene's policy slot: the slot's config, plugins and
   * observation terms, with the file's bytes where the scene's model was. Whether the file
   * belongs there is told from what it declares of itself, before the engine sees it — the
   * engine would turn away most of what does not fit only once it runs, and a model with a
   * second input, having nothing to feed it, would run without.
   */
  private ownPolicy(
    file: PolicyFile,
    bundled: PolicyInput | null,
    contract: Record<string, unknown>,
    scene: string,
    replaces: string | null,
  ): { input: PolicyInput; shown: OwnPolicy } {
    if (!bundled) {
      throw new SimHostError(
        'no_policy_slot',
        \`「\${scene}」这时没有策略在跑，没有位置放「\${file.name}」\`,
        '先从策略菜单给场景选一个策略，再把你的模型换到它的位置上。',
      )
    }
    const bytes: unknown = file.bytes
    if (!bytes || typeof (bytes as ArrayBuffer).byteLength !== 'number') {
      throw new SimHostError('not_onnx', \`「\${file.name}」没有带来文件的内容\`, '重新选一次这个文件。')
    }
    let signature: OnnxSignature
    try {
      signature = onnxSignature(bytes as ArrayBuffer)
    } catch (error) {
      throw new SimHostError(
        'not_onnx',
        \`「\${file.name}」读不出模型：\${reasonOf(error)}\`,
        '这里要的是训练脚本导出的 .onnx 文件。确认没有选错文件，文件也是完整的。',
      )
    }
    const obs = contract.obs_dim
    if (typeof obs !== 'number') {
      throw new SimHostError(
        'policy_mismatch',
        \`「\${scene}」的策略位没有写明观测有多少维，没法核对「\${file.name}」放不放得下\`,
        '这是场景包缺了一项：RoboSim.json 里这个策略的 contract 要写上 obs_dim 和 act_dim。',
      )
    }
    const act = typeof bundled.config.policy_num_actions === 'number' ? bundled.config.policy_num_actions : policyNames(bundled).length
    const fit = unfit(signature, { obs, act })
    if (fit.problem) {
      throw new SimHostError(
        'policy_mismatch',
        \`「\${file.name}」放不进「\${scene}」的策略位：\${fit.problem}。\`,
        \`这个位置要的是：一个 float32 的输入，形状 [1, \${obs}]，也就是 \${obs} 维观测；第一个输出 \${act} 个数，也就是动作。这个文件声明的是：\${signature.inputs.map(describe).join('；') || '没有输入'} → \${signature.outputs.map(describe).join('；') || '没有输出'}。\`,
      )
    }
    return {
      input: { ...bundled, onnx: bytes as ArrayBuffer },
      shown: {
        name: file.name,
        size: (bytes as ArrayBuffer).byteLength,
        replaces,
        signature: { inputs: signature.inputs.map(describe), outputs: signature.outputs.map(describe) },
        open: fit.open,
      },
    }
  }

  /**
   * The rays a sensor casts are the task author's own debugging aid: dozens of magenta lines
   * over the robot. What explains a locomotion policy is its commanded-velocity arrow, which
   * stays.
   */
  private hideRays(policy: PolicyInput | null): void {
    const debug = policy?.config.debug_vis as { sensors?: Record<string, { kind?: unknown }> } | undefined
    for (const [name, sensor] of Object.entries(debug?.sensors ?? {})) {
      // The engine files a drawing under what it draws for: \`sensor:\`, \`reward:\` or \`command:\`.
      if (sensor?.kind === 'raycast') this.engine?.debugVis.set(\`sensor:\${name}\`, false)
    }
  }

  private async ensureEngine(): Promise<MjswanEngine> {
    if (this.engine) return this.engine
    this.status.show('正在启动仿真引擎…')
    try {
      const module = await loadEngine()
      this.engine = await module.createEngine(this.viewport)
    } catch (error) {
      this.status.failed('仿真引擎没能启动', reasonOf(error))
      throw new SimHostError(
        'engine_unavailable',
        \`仿真引擎没能启动：\${reasonOf(error)}\`,
        '需要支持 WebGL 2 的浏览器（较新的 Chrome、Edge 或 Firefox），并且能访问 /vendor/mjswan/ 下的引擎文件。',
      )
    }
    this.engine.subscribe((state) => {
      // Said once. The engine keeps an error until another scene is loaded — a policy it
      // refused, then another that runs, leaves it there — and a load under way reports what
      // went wrong with it in words of its own.
      if (state.error && !this.loading && state.error.message !== this.engineError) {
        this.engineError = state.error.message
        this.status.failed('仿真出错', state.error.message)
      }
    })
    return this.engine
  }

  private needEngine(): MjswanEngine {
    if (!this.engine) throw new SimHostError('no_engine', '仿真引擎还没启动')
    return this.engine
  }

  private needScene(): Loaded {
    if (!this.loaded) throw new SimHostError('no_scene', '还没有加载场景')
    return this.loaded
  }

  private pick<T extends { id: string }>(items: readonly T[], id: string, what: string): T {
    const found = items.find((item) => item.id === id)
    if (!found) {
      const choices = items.map((item) => item.id)
      throw new SimHostError('not_found', \`没有这个\${what}：\${id}\`, \`可选：\${choices.join('、') || '无'}\`)
    }
    return found
  }

  // ── commands ──────────────────────────────────────────────────────────────────────────

  /** What the engine exposes as settable, with each input's declared default and bounds. */
  private readCommands(policy: PolicyInput | null, state: MjswanEngineState): void {
    this.commandDefaults.clear()
    this.commandLimits.clear()
    this.gated.clear()
    const commands = policy?.config.commands ?? {}
    for (const descriptor of state.commands) {
      if (descriptor.type !== 'slider' && descriptor.type !== 'checkbox') continue
      const input = commandInput(commands, descriptor.group, descriptor.id.slice(descriptor.group.length + 1))
      this.commandDefaults.set(descriptor.id, input?.default ?? 0)
      this.commandLimits.set(descriptor.id, [descriptor.min ?? -Infinity, descriptor.max ?? Infinity])
      if (descriptor.enabledWhen) {
        const gate = \`\${descriptor.group}:\${descriptor.enabledWhen}\`
        this.gated.set(gate, [...(this.gated.get(gate) ?? []), descriptor.id])
      }
    }
  }

  private setCommand(id: string, value: number): void {
    if (!Number.isFinite(value)) throw new SimHostError('bad_value', \`指令 \${id} 的值不是数字：\${String(value)}\`)
    if (!this.commandDefaults.has(id)) {
      const choices = [...this.commandDefaults.keys()]
      throw new SimHostError('unknown_command', \`这个场景没有指令项 \${id}\`, \`可设置：\${choices.join('、') || '无'}\`)
    }
    const [lo, hi] = this.commandLimits.get(id) ?? [-Infinity, Infinity]
    this.base.set(id, clamp(value, lo, hi))
  }

  /** What a command should be right now: a held key, else a pulse, else what was set last. */
  private resolveCommand(id: string, now: number): number {
    const keys = this.held.get(id)
    const pressed = keys?.size ? lastHeld(keys) : undefined
    // A jog key moves the input on rather than holding it at a value: where it has got to is in \`base\`.
    if (pressed && !pressed.jog) return pressed.value
    if (this.pulse && this.pulse.command === id && now < this.pulse.until) return this.pulse.value
    return this.base.get(id) ?? this.commandDefaults.get(id) ?? 0
  }

  /** What the jog keys held do over \`seconds\`: each moves its input on by its rate, within its bounds. */
  private jog(seconds: number): void {
    if (!(seconds > 0)) return
    for (const [id, keys] of this.held) {
      const binding = keys.size ? lastHeld(keys) : undefined
      if (!binding?.jog) continue
      const [lo, hi] = this.commandLimits.get(id) ?? [-Infinity, Infinity]
      const current = this.base.get(id) ?? this.commandDefaults.get(id) ?? 0
      this.base.set(id, clamp(current + binding.jog.rate * seconds, lo, hi))
    }
  }

  /**
   * Bring the engine's commands to what they should be. The engine snaps every command back
   * to its default at an episode reset, so this runs every frame; it writes only on a
   * difference, since each write is an event the engine tells its listeners about.
   */
  private applyCommands(now: number): void {
    const engine = this.needEngine()
    const values = engine.getState().commandValues
    for (const id of this.commandDefaults.keys()) {
      let wanted = this.resolveCommand(id, now)
      // A key held on a slider this switch stands over turns the switch on, for as long as it is held.
      if ((this.gated.get(id) ?? []).some((slider) => this.isHeld(slider))) wanted = 1
      if (values[id] !== wanted) engine.commands.set(id, wanted)
    }
  }

  /** Whether a key is down on a command right now. (Its entry in \`held\` outlives the last key.) */
  private isHeld(id: string): boolean {
    return (this.held.get(id)?.size ?? 0) > 0
  }

  private push(): void {
    const spec = this.meta?.push
    if (!spec) throw new SimHostError('no_push', '这个场景没有声明扰动方式，所以没有「推一下」')
    this.pushSign = spec.direction === 'alternate' ? ((-this.pushSign) as 1 | -1) : 1
    this.pulse = { command: spec.command, value: spec.value * this.pushSign, until: performance.now() + spec.hold_s * 1000 }
  }

  private setDemo(enabled: boolean): void {
    const spec = this.meta?.demo
    if (enabled && !spec) throw new SimHostError('no_demo', '这个场景没有自带演示脚本')
    if (isTaskDemo(spec)) return this.setTaskDemo(enabled, spec)
    this.demo = enabled && spec ? { nextAt: performance.now() + spec.interval_s * 1000, index: 0 } : null
    if (spec) this.base.delete(spec.command)
  }

  /**
   * A task the Sim Host performs itself, from the beginning of an episode and again after every
   * reset.
   */
  private setTaskDemo(enabled: boolean, spec: TaskDemo): void {
    const script = enabled ? scripts[spec.script] : undefined
    if (enabled && !script) throw new SimHostError('unknown_script', \`仿真端没有演示脚本「\${spec.script}」\`)
    const clock = () => tap.tick * this.controlDt
    this.script = script ? new ScriptRunner(script, this.scriptArms(), clock) : null
    // Whatever the arm was doing, the task is shown from where an episode starts — and shown
    // moving, where the episode before was held on its last frame.
    if (script) this.nextEpisode()
  }

  /** The arms a script may move: those the scene's \`rua\` drives through \`RoboSim_ik\`, by name. */
  private scriptArms(): Record<string, ScriptArm> {
    const arms: Record<string, ScriptArm> = {}
    for (const [name, spec] of Object.entries(this.meta?.rua?.arms ?? {})) {
      if (spec.kind !== 'ik' || !spec.gripper) continue
      const { command, gripper } = spec
      arms[name] = {
        aim: ([x, y, z], pitch) => {
          for (const [axis, value] of [['x', x], ['y', y], ['z', z], ['pitch', pitch]] as const) {
            this.setCommand(\`\${command}:\${axis}\`, value)
          }
        },
        toBase: (world) => this.armTerm(command).toLocal(world),
        body: (body) => {
          const term = this.armTerm(command)
          const world = term.body(body)
          return world ? term.toLocal(world) : null
        },
        grip: (opening) => this.setCommand(gripper, opening),
      }
    }
    return arms
  }

  /** The scene's \`RoboSim_ik\` term answering to the command group named, looked up as it is used. */
  private armTerm(command: string): IkCommand {
    const term = ikTerms.get(command)
    if (!term) throw new SimHostError('no_ik', \`场景要求逆运动学指令项「\${command}」，引擎里却没有它\`)
    return term
  }

  private runDemo(now: number): void {
    const spec = this.meta?.demo
    if (!spec || isTaskDemo(spec) || !this.demo || now < this.demo.nextAt) return
    const value = spec.values[this.demo.index % Math.max(spec.values.length, 1)]
    if (value !== undefined) this.base.set(spec.command, value)
    this.demo.index += 1
    this.demo.nextAt = now + spec.interval_s * 1000
  }

  // ── keyboard ──────────────────────────────────────────────────────────────────────────

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    // "看内部" is the one key that is the page's and no scene's: it works before a scene is loaded.
    if (event.code === 'KeyI' && !this.meta?.controls.some((control) => control.key === 'KeyI')) {
      if (!event.repeat) this.internals.toggle()
      return
    }
    // A new episode by key: the one way to it where the Sim Host stands on its own page.
    if (event.code === 'KeyR' && !this.meta?.controls.some((control) => control.key === 'KeyR')) {
      event.preventDefault()
      if (this.meta && !event.repeat) this.nextEpisode()
      return
    }
    if (!this.meta) return
    const binding = this.meta.controls.find((control) => control.key === event.code)
    if (!binding) return
    event.preventDefault()
    // The browser repeats a held key's keydown; only the first press is an input.
    if (event.repeat) return
    if (binding.toggle) {
      this.toggle(binding)
    } else {
      let keys = this.held.get(binding.command)
      if (!keys) this.held.set(binding.command, (keys = new Map()))
      if (keys.has(event.code)) return
      keys.set(event.code, binding)
    }
    this.transport.emitToPage({ type: 'input' })
  }

  /** A toggle key: on to whichever of its values the input is not closest to. */
  private toggle(binding: ControlBinding): void {
    const values = binding.toggle?.values ?? []
    if (values.length === 0) return
    const current = this.base.get(binding.command) ?? this.commandDefaults.get(binding.command) ?? 0
    const nearest = values.reduce((best, value) =>
      Math.abs(value - current) < Math.abs(best - current) ? value : best,
    )
    const [lo, hi] = this.commandLimits.get(binding.command) ?? [-Infinity, Infinity]
    const next = values[(values.indexOf(nearest) + 1) % values.length] ?? current
    this.base.set(binding.command, clamp(next, lo, hi))
  }

  private onKeyUp = (event: KeyboardEvent): void => {
    for (const keys of this.held.values()) keys.delete(event.code)
  }

  /** No key outlives the viewport's focus. */
  private releaseAll = (): void => {
    this.held.clear()
  }

  private onVisibility = (): void => {
    if (document.hidden) this.releaseAll()
  }

  // ── the frame loop ────────────────────────────────────────────────────────────────────

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop)
    this.frames += 1
    if (now - this.fpsAt >= 1000) {
      this.fps = (this.frames * 1000) / (now - this.fpsAt)
      this.frames = 0
      this.fpsAt = now
    }
    for (const hook of this.frameHooks) hook(now)
    this.internals.tick(now)
    const elapsed = Math.min(100, now - this.lastFrameAt) / 1000
    this.lastFrameAt = now
    if (!this.engine || this.loading) return
    this.advanceScript()
    this.jog(elapsed)
    this.applyCommands(now)
    this.runDemo(now)
    this.watchEpisodes()
    this.measureRealTime(now)
    if (now - this.lastStateAt >= STATE_INTERVAL_MS) {
      this.lastStateAt = now
      this.emitState()
    }
  }

  /** A script that throws is switched off and said so once: it would otherwise fail at every frame. */
  private advanceScript(): void {
    if (!this.script) return
    try {
      this.script.advance()
    } catch (error) {
      this.script = null
      console.error('[sim-host] the demonstration stopped:', error)
      this.transport.emit({
        type: 'error',
        code: 'script_failed',
        reason: \`演示中断了：\${reasonOf(error)}\`,
        fix: '重新开始演示；若仍中断，打开浏览器控制台看完整报错。',
      })
    }
  }

  private measureRealTime(now: number): void {
    if (this.controlDt <= 0 || now - this.realTimeAt < 1000) return
    const simulated = (tap.tick - this.realTimeTick) * this.controlDt
    this.realTimeFactor = (simulated * 1000) / (now - this.realTimeAt)
    this.realTimeTick = tap.tick
    this.realTimeAt = now
  }

  /**
   * The last step the episode in progress has run. A recorded frame belongs to the episode it
   * was recorded in: right after a reset the last frame on record is still the previous
   * episode's, and reading it as the new one's would show the new episode's number and step
   * count beside the old one's time and joints.
   */
  private episodeFrame(): TapFrame | null {
    const frame = tap.latest
    if (!frame || !tracker.current) return frame
    return frame.tick > tracker.current.tick ? frame : null
  }

  /**
   * Control steps the episode has run. A frame is recorded at the pass after the step it
   * stands for, so while the episode goes on the count is of recorded frames. Held on its
   * last frame there is no next pass: the engine's own clock counts that last step too,
   * whose outcome is the frame on screen.
   */
  private episodeSteps(): number {
    const mdp = this.needEngine().getState().mdp
    return mdp.frozenBy && this.controlDt > 0 ? Math.round(mdp.time / this.controlDt) : tracker.steps()
  }

  /** The episode's clock: its steps times what a step takes, from the same count. */
  private episodeTime(): number {
    return this.episodeSteps() * this.controlDt
  }

  private emitState(): void {
    const state = this.needEngine().getState()
    const frame = this.episodeFrame()
    const payload: SimState = {
      phase: state.phase,
      loading: state.loading,
      policy_id: this.loaded?.info.policy_id ?? null,
      policy_file: this.loaded?.info.policy_file?.name ?? null,
      episode: tracker.current?.episode ?? state.mdp.episode,
      episode_time: this.episodeTime(),
      episode_steps: this.episodeSteps(),
      joint_pos: frame?.jointPos ?? [],
      joint_vel: frame?.jointVel ?? [],
      command: { ...state.commandValues },
      action: frame?.action ?? [],
      fps: Math.round(this.fps),
      real_time_factor: Math.round(this.realTimeFactor * 100) / 100,
      active_terminations: state.mdp.terminations.filter((term) => term.active).map((term) => term.name),
      frozen_by: state.mdp.frozenBy?.term ?? null,
    }
    this.transport.emit({ type: 'state', ...payload })
  }

  // ── episodes ──────────────────────────────────────────────────────────────────────────

  /** Resumes the simulation — or, where an episode is held on its last frame, starts the next. */
  private play(): void {
    const engine = this.needEngine()
    if (engine.getState().mdp.frozenBy) this.nextEpisode()
    else engine.play()
  }

  /**
   * A new episode from where its reset puts things. An episode held on its last frame is left
   * only by this, and plays on: the engine alone would let an ended episode run past its end
   * on \`play\`, and a reset by itself leaves the simulation stopped.
   */
  private nextEpisode(): void {
    const engine = this.needEngine()
    const held = engine.getState().mdp.frozenBy !== null
    engine.reset()
    if (held) engine.play()
  }

  /**
   * The engine's episode counter moves on every reset. It is the end of an episode only
   * when a termination fired; a person pressing "reset", or a policy switch, is not.
   *
   * A scene's terminations hold the episode on its last frame (the bundles set every one to
   * \`on_fire: freeze\`), so an episode ends twice as far as this can see: when it is held, and
   * when the reset that follows closes it. It is reported the first time, while what it ended
   * on is still there to be looked at.
   */
  private watchEpisodes(): void {
    const mdp = this.needEngine().getState().mdp
    const current = tracker.current
    if (mdp.frozenBy && current && !this.reportedEnds.has(current.episode)) {
      this.reportedEnds.add(current.episode)
      this.reportEnd(
        current.episode,
        mdp.frozenBy.term,
        this.episodeSteps(),
        this.episodeFrame()?.jointPos ?? [],
      )
    }
    if (mdp.episode === this.lastMdpEpisode) {
      this.lastEpisodeTime = mdp.time
      return
    }
    const closedNumber = this.lastMdpEpisode
    this.lastMdpEpisode = mdp.episode
    const episodeTime = this.lastEpisodeTime
    this.lastEpisodeTime = mdp.time
    // A new episode begins from where the reset put things.
    for (const id of this.keyed) this.base.delete(id)
    this.script?.restart()
    if (closedNumber < 0) {
      this.activitySeen = mdp.activity.map(activityKey)
      return
    }
    if (this.resetReporting === 'engine') tracker.noteReset(tap.latest?.jointPos ?? [])
    const fresh = this.freshActivity(mdp.activity)
    const closed = tracker.lastClosed
    // The engine's log names a termination by its key in the document ("fallen"), which is
    // what the page knows it by; the RoboSim term only knows its own class's name.
    const byLog = [...fresh].reverse().find(isAnEnding)
    const ended = byLog?.name ?? closed?.endedBy?.term ?? null
    if (!closed || !ended || this.reportedEnds.has(closed.episode)) return
    const steps =
      closed.endTick > closed.startTick ? closed.endTick - closed.startTick : Math.round(episodeTime / this.controlDt)
    this.reportEnd(closed.episode, ended, steps, closed.endedBy?.jointPos ?? [])
  }

  /** Tells the page an episode is over, how, and after how long; the tools read the same. */
  private reportEnd(episode: number, ended: string, steps: number, finalJointPos: number[]): void {
    const end: FromHost = {
      type: 'episode_end',
      episode,
      steps,
      duration_s: steps * this.controlDt,
      terminated_by: ended,
      label: this.meta?.terminations[ended] ?? ended,
      survived: false,
      final_joint_pos: finalJointPos,
      policy_id: this.loaded?.info.policy_id ?? null,
      policy_file: this.loaded?.info.policy_file?.name ?? null,
    }
    this.lastEnd = { episode, term: ended, steps }
    this.transport.emit(end)
  }

  /**
   * What the engine's activity log gained since it was last read. The log only grows at the
   * back and drops from the front past 32 entries, so what was read is a block somewhere in
   * it: align on that block rather than on single entries, which repeat between episodes
   * (the same term at the same episode time).
   */
  private freshActivity(activity: ReadonlyArray<TermActivity>): TermActivity[] {
    const current = activity.map(activityKey)
    let seen = 0
    for (let dropped = 0; dropped <= this.activitySeen.length; dropped++) {
      const kept = this.activitySeen.length - dropped
      let same = true
      for (let i = 0; i < kept; i++) {
        if (this.activitySeen[dropped + i] !== current[i]) {
          same = false
          break
        }
      }
      if (same) {
        seen = kept
        break
      }
    }
    this.activitySeen = current
    return activity.slice(seen)
  }

  // ── what the page may offer ───────────────────────────────────────────────────────────

  private features(policy: PolicyInput | null, state: MjswanEngineState): SimFeature[] {
    const meta = this.meta
    const hasState = mentionsTerm(policy?.config.observations, 'RoboSim_joint_state')
    const hasEpisodes = state.mdp.terminations.length > 0
    const list: SimFeature[] = []
    if (meta?.controls.length) list.push('keyboard')
    if (meta?.push) list.push('push')
    if (meta?.policies.some((p) => p.role === 'policy')) list.push('policy')
    if (meta?.policies.some((p) => p.role === 'none')) list.push('policy_off')
    if (hasState) list.push('state')
    if (hasState && hasEpisodes) list.push('episodes')
    if (meta?.demo) list.push('demo')
    if (hasState && meta?.collectible && meta.record) list.push('record')
    if (hasState && hasEpisodes && meta?.evaluable && meta.policies.some((p) => p.role === 'policy')) list.push('eval')
    if (hasState && meta?.rua && Object.keys(meta.rua.arms).length > 0) list.push('rua_move')
    if (hasState) list.push('rua_hold', 'rua_capture_scene')
    list.push('rua_finish')
    return list
  }

  private commandInfos(state: MjswanEngineState): CommandInfo[] {
    return state.commands
      .filter((command) => command.type === 'slider')
      .map((command) => ({
        id: command.id,
        label: command.label,
        min: command.min ?? 0,
        max: command.max ?? 1,
        step: command.step ?? 0.05,
        value: state.commandValues[command.id] ?? 0,
      }))
  }
}

// ── helpers ─────────────────────────────────────────────────────────────────────────────

/** What tells two log entries apart: everything but the order they came in. */
function activityKey(entry: TermActivity): string {
  return \`\${entry.kind}|\${entry.name}|\${entry.what}|\${entry.time}\`
}

/** A termination firing, as the engine logs it when it ends an episode. */
function isAnEnding(entry: TermActivity): boolean {
  return entry.kind === 'termination' && entry.what !== 'frozen' && !entry.off
}

/** A command group's one input, as the manifest declares it (the engine's list has no default). */
function commandInput(
  commands: Record<string, unknown>,
  group: string,
  name: string,
): { default?: number } | undefined {
  const entry = commands[group] as { ui?: { inputs?: unknown } } | undefined
  const inputs = entry?.ui?.inputs
  if (!Array.isArray(inputs)) return undefined
  const input = inputs.find((item) => (item as { name?: unknown } | null)?.name === name)
  return input && typeof input === 'object' ? (input as { default?: number }) : undefined
}

function sceneDescription(build: unknown, projectId: string, sceneId: string): SceneMeta | null {
  const scenes = (build as { scenes?: unknown } | null)?.scenes
  if (!Array.isArray(scenes)) return null
  const scene = scenes.find(
    (item): item is SceneMeta =>
      !!item &&
      typeof item === 'object' &&
      (item as SceneMeta).project_id === projectId &&
      (item as SceneMeta).id === sceneId,
  )
  return scene ?? null
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return \`data:\${blob.type || 'image/jpeg'};base64,\${btoa(text)}\`
}
`,Vn=`/**
 * \`RoboSim_ik\` — an arm's command: "put the pinch point there, with the tool pitched so" — and
 * the grasp that comes with closing the jaws beside something.
 *
 * It follows mjswan's command-term protocol, read from its 0.14.0 \`core/command/types.ts\` and
 * \`CommandManager.ts\`: \`new (termName, config, context)\`; \`getCommand()\` is the vector the action
 * term reads; \`getUiConfig().inputs\` is what a page may set; \`setValue\` returns what was stored;
 * \`reset()\` at an episode's start, after the reset events moved the joints; \`update(dt)\` once at
 * the end of every control step. Its context carries the MuJoCo module and the live model and
 * data directly.
 *
 * The control law is the one the backend's tests rehearse with real MuJoCo
 * (\`server/tests/arm_control.py\`): the commanded point walks towards its goal at a fixed speed,
 * four damped-least-squares iterations turn it into joint targets, with the joints centred in
 * their ranges wherever the reach leaves room to choose. Targets are given in the arm's own base
 * frame — x ahead, y left, z up, the tool's pitch in degrees, 90 straight down — and carried into
 * the world through the base body's pose. The tool tilts in the vertical plane through the base
 * and the goal: a wrist that only flexes cannot keep tilting one fixed way while the hand goes to
 * the side, and falls centimetres short of all that is off its axis if asked to.
 */

import { findJoint, findNamed, requireNamed, strings, type Indexable, type MjData, type MjModel, type MujocoModule } from './plugins'
import {
  add,
  at,
  column0,
  cross,
  dot,
  multiply,
  norm,
  quaternion,
  relativeRotation,
  rotate,
  scale,
  solve,
  triple,
  sub,
  transpose,
  unrotate,
  vec3,
  type Vec3,
} from './spatial'

type Records = Record<string, unknown>

interface Grasp {
  name: string
  body: number
  /** Where the jaws take the body, in its frame. */
  point: Vec3
  radius: number
  kind: 'weld' | 'connect'
  equality: number
}

export interface Pose {
  /** The pinch point, in the world. */
  point: Vec3
  /** The direction the tool points: a unit vector in the world. */
  axis: Vec3
}

/** The arm as it stands, read out in plain numbers for the internals panel. */
export interface ArmSnapshot {
  joints: string[]
  /** The joint positions the solver has reached, which are what the servos are told to hold. */
  target: number[]
  /** Where the joints actually are. */
  actual: number[]
  low: number[]
  high: number[]
  /** What the four inputs are set to, in the base frame: x, y, z in metres, the pitch in degrees. */
  command: number[]
  goal: Pose
  pose: Pose
  /** The pinch point's distance from its goal in metres, the tool direction's in radians. */
  error: { point: number; axis: number }
  /** The gripper's opening as a fraction of its travel, 0 closed. */
  opening: number
  held: string | null
}

const DEG = Math.PI / 180

const AXES = ['x', 'y', 'z', 'pitch'] as const
type Axis = (typeof AXES)[number]

/** How much a radian of tool direction weighs against a metre of position, as in the rehearsal. */
const ORIENTATION = 0.25
/**
 * The most a direction error counts for, in radians. A tilt the arm cannot have where the hand was
 * put would otherwise pull the hand off that place — asked 12 cm up with the tool pitched 60°, it
 * rose 20 and lay the tool flat — so past this it is asked for, not insisted on.
 */
const TURN_CAP = 0.3
/** The damping of the least squares, and the most a joint may move in one iteration. */
const DAMPING = 0.03
const STEP_LIMIT = 0.25
const EPSILON = 1e-5
/** The goal is shown plain while the hand is further than this from it, faint once it is there. */
const MARK_BEYOND_M = 0.005
const MARK_BEYOND_RAD = 0.05
/** Half the length of the capsule that stands for the tool at the goal, as the scene defines it. */
const TOOL_HALF = 0.035
/** Where a marker is put when it is not to be seen: far below the floor. */
const PARKED: Vec3 = [0, 0, -50]

/** A pair of markers — a bead and a capsule — as bodies of the model. */
interface Markers {
  bead: number
  tool: number
}
/** The jaw's angle, in radians, below which it counts as closed on something, and above which as open. */
const CLOSED_BELOW = 0.2
const OPEN_ABOVE = 0.9

/** Every \`RoboSim_ik\` term by the command group it answers to: how a script or a tool reads an arm. */
export const ikTerms = new Map<string, IkCommand>()

/**
 *   { "name": "RoboSim_ik", "site": "pinch", "joints": [...five...], "gripper_joint": "gripper",
 *     "base": "base", "home": [x, y, z, pitch], "speed": 0.15,
 *     "grasp": { "cube": { "point": [0, 0, 0], "radius": 0.04, "kind": "weld" } },
 *     "ui": { "inputs": [sliders x, y, z, pitch] } }
 *
 * \`getCommand()\` is as many joint targets as there are \`joints\`, in their order, which an action
 * term of type \`joint_position_command\` writes to the servos. Closing the jaw beside a
 * graspable body switches on the constraint the backend put between the jaws and that body —
 * a weld, which carries a rigid thing, or a connect, which holds one point of a cloth and lets
 * it turn — and opening it switches the constraint off.
 */
export class IkCommand {
  private readonly model: MjModel
  private readonly data: MjData
  private readonly mujoco: MujocoModule
  private readonly scratch: MjData
  private readonly jacp: Float64Array
  private readonly jacr: Float64Array
  private readonly jacobianWorks: boolean
  private readonly addresses: number[]
  private readonly dofs: number[]
  private readonly low: number[]
  private readonly high: number[]
  private readonly site: number
  private readonly base: number
  private readonly jaws: number
  private readonly gripper: number
  /** What shows the goal: the faint pair, for a goal the hand is on, and the amber pair for one it is not. */
  private readonly markers: Markers[] | null
  /** The jointed link the markers hang under; their pose is written relative to it. */
  private readonly link: number
  private readonly grasps: Grasp[]
  private readonly inputs: Records[]
  private readonly sliders = new Map<Axis, { min: number; max: number; value: number }>()
  private readonly home: number[]
  private readonly speed: number
  private readonly closedBelow: number
  private readonly openAbove: number
  private readonly outputs: Float32Array
  private readonly names: string[]
  /** The joints the solver has reached, as distinct from where the servos have taken the arm. */
  private q: number[]
  private point: Vec3
  private holding: string | null = null
  private stale = true
  private lastTime = 0

  constructor(
    readonly name: string,
    config: Records,
    context: { mujoco?: MujocoModule | null; mjModel?: MjModel | null; mjData?: MjData | null },
  ) {
    const model = context.mjModel
    if (!model || !context.mjData || !context.mujoco) throw new Error('RoboSim_ik：构造时拿不到 MuJoCo 模型或模块')
    this.model = model
    this.data = context.mjData
    this.mujoco = context.mujoco
    this.scratch = new context.mujoco.MjData(model)
    this.jacp = new Float64Array(3 * model.nv)
    this.jacr = new Float64Array(3 * model.nv)

    const joints = strings(config.joints)
    const indices = joints.map((joint) => findJoint(model, joint))
    if (indices.length === 0 || indices.some((index) => index < 0)) {
      throw new Error(\`RoboSim_ik：模型里没有这些关节：\${joints.join('、')}\`)
    }
    this.addresses = indices.map((index) => model.jnt_qposadr[index] ?? 0)
    this.dofs = indices.map((index) => model.jnt_dofadr[index] ?? 0)
    this.low = indices.map((index) => at(model.jnt_range, 2 * index))
    this.high = indices.map((index) => at(model.jnt_range, 2 * index + 1))
    this.site = requireNamed(model, model.name_siteadr, model.nsite, config.site, '站点')
    this.base = requireNamed(model, model.name_bodyadr, model.nbody, config.base, '刚体')
    const prefix = String(config.gripper_joint).slice(0, -'gripper'.length)
    this.gripper = findJoint(model, String(config.gripper_joint))
    if (this.gripper < 0) throw new Error(\`RoboSim_ik：模型里没有关节「\${String(config.gripper_joint)}」\`)
    this.jaws = requireNamed(model, model.name_bodyadr, model.nbody, \`\${prefix}gripper\`, '刚体')
    this.markers = this.findMarkers(prefix)
    this.link = this.markers ? (this.model.body_parentid[this.markers[0]?.bead ?? 0] ?? 0) : -1
    this.speed = Number(config.speed) > 0 ? Number(config.speed) : 0.1
    this.closedBelow = config.gripper_closed_below === undefined ? CLOSED_BELOW : Number(config.gripper_closed_below)
    this.openAbove = config.gripper_open_above === undefined ? OPEN_ABOVE : Number(config.gripper_open_above)
    this.home = Array.isArray(config.home) ? config.home.map(Number) : [0, 0, 0, 90]
    this.names = joints
    this.outputs = new Float32Array(joints.length)
    this.q = this.addresses.map((address) => this.data.qpos[address] ?? 0)
    this.point = this.pose(this.q).point
    this.jacobianWorks = this.probeJacobian()

    this.inputs = ((config.ui as Records | undefined)?.inputs ?? []) as Records[]
    if (this.inputs.length !== AXES.length) throw new Error('RoboSim_ik：需要 x、y、z、pitch 四个输入')
    for (const input of this.inputs) {
      const axis = String(input.name) as Axis
      if (!AXES.includes(axis)) throw new Error(\`RoboSim_ik：不认识的输入「\${String(input.name)}」\`)
      this.sliders.set(axis, { min: Number(input.min), max: Number(input.max), value: Number(input.default) })
    }
    this.grasps = Object.entries((config.grasp ?? {}) as Records).map(([held, value]): Grasp => {
      const spec = (value ?? {}) as Records
      return {
        name: held,
        body: requireNamed(model, model.name_bodyadr, model.nbody, held, '刚体'),
        point: triple(spec.point ?? [0, 0, 0], \`RoboSim_ik：grasp.\${held}.point\`),
        radius: Number(spec.radius),
        kind: spec.kind === 'connect' ? 'connect' : 'weld',
        equality: requireNamed(model, model.name_eqadr, model.neq, \`grip_\${prefix}gripper_\${held}\`, '抓取约束'),
      }
    })
    ikTerms.set(name, this)
  }

  // -- what the engine calls ---------------------------------------------------------------------

  getCommand(): Float32Array {
    return this.outputs
  }

  getUiConfig(): { inputs: Records[] } {
    return { inputs: this.inputs.slice() }
  }

  getUiValue(inputName: string): number | undefined {
    return this.sliders.get(inputName as Axis)?.value
  }

  setValue(inputName: string, value: number): number {
    const slider = this.sliders.get(inputName as Axis)
    if (!slider) return 0
    slider.value = Math.min(slider.max, Math.max(slider.min, value))
    return slider.value
  }

  /** An episode begins: aim home again, with nothing held. The reset event puts the arm there. */
  reset(): void {
    AXES.forEach((axis, k) => this.setValue(axis, this.home[k] ?? 0))
    this.holding = null
    this.stale = true
  }

  update(dt: number): void {
    if (!(dt > 0)) return
    if (this.stale || this.data.time < this.lastTime) this.resync()
    this.lastTime = this.data.time

    // The commanded point walks towards its goal at a fixed speed.
    const goal = this.goal()
    const move = this.speed * dt
    const towards = sub(goal.point, this.point)
    const distance = norm(towards)
    this.point = distance > move ? add(this.point, scale(towards, move / distance)) : goal.point

    const n = this.q.length
    for (let iteration = 0; iteration < 4; iteration++) {
      const current = this.pose(this.q)
      const jacobian = this.jacobian(current)
      const transposed = transpose(jacobian)
      const normal = multiply(jacobian, transposed)
      for (let k = 0; k < normal.length; k++) normal[k]![k] = (normal[k]![k] ?? 0) + DAMPING * DAMPING
      const turn = cross(current.axis, goal.axis)
      const size = norm(turn)
      const error = [
        ...sub(this.point, current.point),
        ...scale(size > TURN_CAP ? scale(turn, TURN_CAP / size) : turn, ORIENTATION),
      ]
      // One elimination serves the error and every column of J: (J Jᵀ + λ²I)⁻¹ [J | e].
      const solved = solve(normal, jacobian.map((row, r) => [...row, error[r] ?? 0]))
      if (!solved) break
      // Centring pulls each joint to the middle of its range; only its part in the null space
      // of the reach is kept, so the pinch point goes where it was told and nowhere else.
      const centre = this.q.map((value, k) => {
        const span = (this.high[k] ?? 1) - (this.low[k] ?? 0)
        return (0.3 * (((this.low[k] ?? 0) + (this.high[k] ?? 0)) / 2 - value)) / span
      })
      const carried = jacobian.map((row) => row.reduce((sum, value, l) => sum + value * (centre[l] ?? 0), 0))
      for (let k = 0; k < n; k++) {
        const task = (transposed[k] ?? []).reduce((sum, value, r) => sum + value * at(solved[r] ?? [], n), 0)
        let spare = centre[k] ?? 0
        for (let r = 0; r < 6; r++) spare -= at(solved[r] ?? [], k) * (carried[r] ?? 0)
        const step = Math.max(-STEP_LIMIT, Math.min(STEP_LIMIT, task + spare))
        this.q[k] = Math.min(this.high[k] ?? 0, Math.max(this.low[k] ?? 0, (this.q[k] ?? 0) + step))
      }
    }
    for (let k = 0; k < this.q.length; k++) this.outputs[k] = this.q[k] ?? 0
    this.manageGrasp()
    this.markGoal()
  }

  dispose(): void {
    ikTerms.delete(this.name)
  }

  // -- what a script or a page may ask ----------------------------------------------------------

  /** Where a point of the world lies in the arm's base frame. */
  toLocal(world: Vec3): Vec3 {
    return unrotate(this.data.xmat, 9 * this.base, sub(world, vec3(this.data.xpos, 3 * this.base)))
  }

  /** Where a point of the arm's base frame lies in the world. */
  toWorld(local: Vec3): Vec3 {
    return add(vec3(this.data.xpos, 3 * this.base), rotate(this.data.xmat, 9 * this.base, local))
  }

  /** Where a direction of the world points in the arm's base frame. */
  toLocalDirection(world: Vec3): Vec3 {
    return unrotate(this.data.xmat, 9 * this.base, world)
  }

  /** The goal as the sliders and the base's pose currently put it, in the world. */
  goal(): Pose {
    const x = this.sliders.get('x')?.value ?? 0
    const y = this.sliders.get('y')?.value ?? 0
    const z = this.sliders.get('z')?.value ?? 0
    const pitch = (this.sliders.get('pitch')?.value ?? 90) * DEG
    const offset = 9 * this.base
    // Down and away from the base, as far as the pitch goes: tilted towards where the goal lies.
    const bearing = Math.atan2(y, x)
    return {
      point: add(vec3(this.data.xpos, 3 * this.base), rotate(this.data.xmat, offset, [x, y, z])),
      axis: rotate(this.data.xmat, offset, [
        Math.cos(pitch) * Math.cos(bearing),
        Math.cos(pitch) * Math.sin(bearing),
        -Math.sin(pitch),
      ]),
    }
  }

  /**
   * Where the arm really is: the pinch point and the tool direction, read from the simulation.
   * The direction is the site's x-axis, the first *column* of its rotation: its first row is the
   * same numbers only where that rotation happens to be symmetric, which hid the difference until
   * an arm was stood round the other way.
   */
  actual(): Pose {
    return { point: vec3(this.data.site_xpos, 3 * this.site), axis: column0(this.data.site_xmat, 9 * this.site) }
  }

  /** The scene's marker bodies by name, faint pair first, where the model has them; else none. */
  private findMarkers(prefix: string): Markers[] | null {
    const body = (suffix: string): number =>
      findNamed(this.model, this.model.name_bodyadr, this.model.nbody, \`\${prefix}\${suffix}\`)
    const pairs = ['', '_off'].map((suffix): Markers => ({
      bead: body(\`ik_goal\${suffix}\`),
      tool: body(\`ik_tool\${suffix}\`),
    }))
    return pairs.some((pair) => pair.bead < 0 || pair.tool < 0) ? null : pairs
  }

  /**
   * Show where the arm was asked to go: a bead on the goal point, and a capsule for the tool
   * behind it along the tool's direction. Faint while the hand is on them; amber once it is not,
   * which is the picture of a goal the arm cannot reach. The other pair is kept out of sight.
   *
   * The markers hang under the arm's first link, and what is written is their pose in that
   * link's frame: where they must sit for the next step to put them at the goal in the world.
   * (They hang there, and not loose in the world, because the engine's viewer redraws only
   * bodies with a jointed ancestor; the rest it draws once, where they start.)
   */
  private markGoal(): void {
    const markers = this.markers
    if (!markers || this.link < 0) return
    const goal = this.goal()
    const { point, axis } = this.error()
    const shown = point > MARK_BEYOND_M || axis > MARK_BEYOND_RAD ? 1 : 0
    // The tool comes down from the wrist: the capsule lies behind the point, along its direction.
    const tool = add(goal.point, scale(goal.axis, -TOOL_HALF))
    const rotation = 9 * this.link
    // The link's axes as read in the world: its rotation's three columns.
    const frame: Vec3[] = [0, 1, 2].map((k) => column0(this.data.xmat, rotation + k))
    const here = vec3(this.data.xpos, 3 * this.link)
    // A frame whose z-axis is the tool's direction; x across it, y completing the right hand.
    // The axis it is taken across is whichever of the world's lies least along the tool's.
    const upright: Vec3 = [0, 0, 1]
    const ahead: Vec3 = [1, 0, 0]
    const side = cross(Math.abs(goal.axis[2] ?? 0) < 0.9 ? upright : ahead, goal.axis)
    const across = scale(side, 1 / norm(side))
    const turned: Vec3[] = [across, cross(goal.axis, across), goal.axis]
    markers.forEach((pair, k) => {
      const present = k === shown
      this.hang(pair.bead, present ? goal.point : PARKED, here, frame)
      this.hang(pair.tool, present ? tool : PARKED, here, frame)
      // The link's rotation transposed, times the tool's frame: row by row, a flat 3×3.
      const zero: Vec3 = [0, 0, 0]
      const local = turned.flatMap((_, row) =>
        turned.map((_, col) => dot(frame[row] ?? zero, turned[col] ?? zero)),
      )
      write(quaternion(local, 0), this.model.body_quat, 4 * pair.tool)
    })
  }

  /** Where a marker must sit in the link's frame to be at \`world\` after the next step. */
  private hang(body: number, world: Vec3, link: Vec3, frame: Vec3[]): void {
    const offset = sub(world, link)
    write(frame.map((axis) => dot(axis, offset)), this.model.body_pos, 3 * body)
  }

  /** Everything the internals panel shows of this arm, read as it is now. */
  snapshot(): ArmSnapshot {
    return {
      joints: this.names,
      target: Array.from(this.outputs),
      actual: this.addresses.map((address) => this.data.qpos[address] ?? 0),
      low: this.low,
      high: this.high,
      command: AXES.map((axis) => this.sliders.get(axis)?.value ?? 0),
      goal: this.goal(),
      pose: this.actual(),
      error: this.error(),
      opening: this.opening(),
      held: this.holding,
    }
  }

  /** The pinch site's rotation in the world, nine row-major numbers. */
  actualRotation(): number[] {
    return Array.from({ length: 9 }, (_, k) => at(this.data.site_xmat, 9 * this.site + k))
  }

  /** The gripper as it is, not as it was told: its opening as a fraction of its travel, 0 closed. */
  opening(): number {
    const low = at(this.model.jnt_range, 2 * this.gripper)
    const span = at(this.model.jnt_range, 2 * this.gripper + 1) - low
    return span > 0 ? (this.jaw() - low) / span : 0
  }

  /** How far the arm is from its goal: the pinch point in metres, the tool direction in radians. */
  error(): { point: number; axis: number } {
    const actual = this.actual()
    const goal = this.goal()
    return {
      point: norm(sub(actual.point, goal.point)),
      axis: Math.acos(Math.min(1, Math.max(-1, dot(actual.axis, goal.axis)))),
    }
  }

  /** How far the commanded point still has to travel before it reaches its goal. */
  remaining(): number {
    return norm(sub(this.goal().point, this.point))
  }

  /** Where the body named is in the world; \`null\` if the model has no such body. */
  body(name: string): Vec3 | null {
    const found = findNamed(this.model, this.model.name_bodyadr, this.model.nbody, name)
    return found < 0 ? null : vec3(this.data.xpos, 3 * found)
  }

  /** The jaw's angle: near its low end it is closed, near its high end open. */
  jaw(): number {
    return this.data.qpos[this.model.jnt_qposadr[this.gripper] ?? 0] ?? 0
  }

  get held(): string | null {
    return this.holding
  }

  // -- inside ------------------------------------------------------------------------------------

  /** The pinch point and tool direction at joint values \`q\`: kinematics on the scratch data. */
  private pose(q: readonly number[]): Pose {
    this.addresses.forEach((address, k) => {
      this.scratch.qpos[address] = q[k] ?? 0
    })
    this.mujoco.mj_kinematics(this.model, this.scratch)
    this.mujoco.mj_comPos(this.model, this.scratch)
    return {
      point: vec3(this.scratch.site_xpos, 3 * this.site),
      axis: column0(this.scratch.site_xmat, 9 * this.site),
    }
  }

  /** Whether this MuJoCo build's \`mj_jacSite\` fills the arrays it is handed. */
  private probeJacobian(): boolean {
    try {
      this.jacp.fill(0)
      this.mujoco.mj_jacSite(this.model, this.scratch, this.jacp, this.jacr, this.site)
      return this.jacp.some((value) => value !== 0)
    } catch {
      return false
    }
  }

  /** The 6×n Jacobian at the solver's joints: three rows of translation, three of rotation (scaled). */
  private jacobian(current: Pose): number[][] {
    const n = this.q.length
    const rows = Array.from({ length: 6 }, () => new Array<number>(n).fill(0))
    if (this.jacobianWorks) {
      this.pose(this.q)
      this.mujoco.mj_jacSite(this.model, this.scratch, this.jacp, this.jacr, this.site)
      this.dofs.forEach((dof, k) => {
        for (let r = 0; r < 3; r++) {
          rows[r]![k] = at(this.jacp, 3 * dof + r)
          rows[r + 3]![k] = ORIENTATION * at(this.jacr, 3 * dof + r)
        }
      })
      return rows
    }
    // Finite differences of the pose: slower, and as exact as the solver needs.
    for (let k = 0; k < n; k++) {
      const q = this.q.slice()
      const forward = (q[k] ?? 0) + EPSILON <= (this.high[k] ?? 0)
      q[k] = (q[k] ?? 0) + (forward ? EPSILON : -EPSILON)
      const moved = this.pose(q)
      const sign = forward ? 1 : -1
      const turn = cross(current.axis, moved.axis)
      for (let r = 0; r < 3; r++) {
        rows[r]![k] = (sign * ((moved.point[r] ?? 0) - (current.point[r] ?? 0))) / EPSILON
        rows[r + 3]![k] = (ORIENTATION * sign * (turn[r] ?? 0)) / EPSILON
      }
    }
    return rows
  }

  /** After a reset the joints are wherever the reset event put them: start the solver from there. */
  private resync(): void {
    this.q = this.addresses.map((address) => this.data.qpos[address] ?? 0)
    this.point = this.pose(this.q).point
    for (let k = 0; k < this.q.length; k++) this.outputs[k] = this.q[k] ?? 0
    this.holding = null
    this.stale = false
  }

  private manageGrasp(): void {
    const jaw = this.jaw()
    if (this.holding === null) {
      if (jaw >= this.closedBelow) return
      const pinch = vec3(this.data.site_xpos, 3 * this.site)
      const grasp = this.grasps.find((candidate) => {
        const taken = add(
          vec3(this.data.xpos, 3 * candidate.body),
          rotate(this.data.xmat, 9 * candidate.body, candidate.point),
        )
        return norm(sub(taken, pinch)) < candidate.radius
      })
      if (!grasp) return
      const slot = 11 * grasp.equality
      if (grasp.kind === 'weld') {
        // The body as it lies this instant, in the jaws' frame: nothing of the anchor, then
        // its position, then its rotation as a quaternion.
        const between = sub(vec3(this.data.xpos, 3 * grasp.body), vec3(this.data.xpos, 3 * this.jaws))
        const pose = [0, 0, 0, ...unrotate(this.data.xmat, 9 * this.jaws, between)]
        const rotation = quaternion(relativeRotation(this.data.xmat, 9 * this.jaws, 9 * grasp.body), 0)
        ;[...pose, ...rotation].forEach((value, k) => {
          this.model.eq_data[slot + k] = value
        })
      } else {
        // One point in the jaws — the pinch site — held to one point of the cloth.
        for (let k = 0; k < 3; k++) {
          this.model.eq_data[slot + k] = at(this.model.site_pos, 3 * this.site + k)
          this.model.eq_data[slot + 3 + k] = grasp.point[k] ?? 0
        }
      }
      this.data.eq_active[grasp.equality] = 1
      this.holding = grasp.name
    } else if (jaw > this.openAbove) {
      const held = this.grasps.find((candidate) => candidate.name === this.holding)
      if (held) this.data.eq_active[held.equality] = 0
      this.holding = null
    }
  }
}

function write(values: readonly number[], into: Indexable, at: number): void {
  values.forEach((value, k) => {
    into[at + k] = value
  })
}

/** The one command an arm scene's manifest may name. */
export const ikPlugin = { commands: { RoboSim_ik: IkCommand } }
`,Un=`/**
 * RoboSim's MDP terms for mjswan (design D5).
 *
 * The engine's public API neither exposes joint state nor lets a host write it, so state is
 * read where the engine already assembles it — inside the policy's own observation pass —
 * and written where it already randomises episodes — in a reset event. A scene opts in by
 * naming these terms in its manifest, under the names exported in \`plugins\` at the bottom.
 *
 * The classes are not imported from mjswan: that package ships its plugin base classes as
 * TypeScript sources, and pulling them in would mean bundling a second copy of the engine.
 * They follow its protocols structurally, checked against mjswan 0.14.0's \`core/\` sources:
 *
 *   observation  new Term(runner, entry)   size · compute(state)
 *   termination  new Term(runner, config)  evaluate(state)
 *   event        new Term(config)          onReset(context)
 *
 * \`runner.getContext()\` yields \`{ mjModel, mjData, commandManager }\`; \`state\` is what the
 * policy is fed, its \`jointPos\` / \`jointVel\` ordered by the policy's \`policy_joint_names\`.
 */

import type { TapFrame } from '../shared/protocol'

// ── structural views of what the engine hands a term ─────────────────────────────────────

export interface Indexable {
  [index: number]: number
}

export interface MjModel {
  njnt: number
  nq: number
  nv: number
  nu: number
  /** The model's name table, NUL-separated. */
  names: ArrayLike<number> | ArrayBuffer
  nbody: number
  nsite: number
  neq: number
  name_jntadr: Indexable
  name_bodyadr: Indexable
  name_siteadr: Indexable
  name_eqadr: Indexable
  jnt_qposadr: Indexable
  jnt_dofadr: Indexable
  jnt_type: Indexable
  jnt_range: Indexable
  /** A site's position in its body's frame; an equality constraint's data, 11 numbers each. */
  site_pos: Indexable
  eq_data: Indexable
  /** Each body's parent, and its pose in the parent's frame — three numbers, then four (w, x, y, z). */
  body_parentid: Indexable
  body_pos: Indexable
  body_quat: Indexable
}

export interface MjData {
  qpos: Indexable
  qvel: Indexable
  ctrl: Indexable
  /** Seconds since the episode began: \`mj_resetData\` zeroes it. */
  time: number
  /** World poses: body positions and 3×3 rotations, site positions, the switched-on equalities. */
  xpos: Indexable
  xmat: Indexable
  site_xpos: Indexable
  site_xmat: Indexable
  eq_active: Indexable
}

/** The MuJoCo module a command term is handed: enough to do kinematics on a scratch \`MjData\`. */
export interface MujocoModule {
  MjData: new (model: MjModel) => MjData
  mj_kinematics(model: MjModel, data: MjData): void
  mj_comPos(model: MjModel, data: MjData): void
  mj_jacSite(
    model: MjModel,
    data: MjData,
    jacp: Float64Array,
    jacr: Float64Array,
    site: number,
  ): unknown
}

interface CommandManager {
  /** The named term's current vector. */
  getCommand(group: string): Float32Array
}

export interface RunnerContext {
  mjModel: MjModel | null
  mjData: MjData | null
  commandManager?: CommandManager | null
  mujoco?: MujocoModule | null
}

export interface Runner {
  getContext(): RunnerContext | null
  getPolicyJointNames(): string[]
  getLastActions(): Float32Array
}

export interface PolicyState {
  jointPos: Float32Array
  jointVel?: Float32Array
}

export interface ResetContext {
  mjModel: MjModel | null
  mjData: MjData | null
}

export function nameTable(model: MjModel): Uint8Array {
  const raw: unknown = model.names
  if (typeof raw === 'number') {
    throw new Error('robosim 插件：这个 MuJoCo 构建把名称表暴露为裸指针，无法读取关节名')
  }
  return raw instanceof ArrayBuffer ? new Uint8Array(raw) : new Uint8Array(raw as ArrayLike<number>)
}

/** Joint names in model order, decoded the way the engine's own \`PolicyStateBuilder\` does. */
export function jointNames(model: MjModel): string[] {
  const bytes = nameTable(model)
  const decoder = new TextDecoder()
  const names: string[] = []
  for (let joint = 0; joint < model.njnt; joint++) {
    const start = model.name_jntadr[joint] ?? 0
    let end = start
    while (end < bytes.length && bytes[end] !== 0) end++
    names.push(decoder.decode(bytes.subarray(start, end)))
  }
  return names
}

/** Where \`name\` is in a list: by itself, else by its last segment (mjlab writes \`robot/joint\`). */
function indexByName(names: string[], name: string): number {
  const exact = names.indexOf(name)
  if (exact >= 0) return exact
  const bySuffix = names.flatMap((other, index) => (other.endsWith(\`/\${name}\`) ? [index] : []))
  return bySuffix.length === 1 ? (bySuffix[0] ?? -1) : -1
}

/** Where a joint is in the model: by its name, else by the last segment of it. -1 if absent. */
export function findJoint(model: MjModel, name: string): number {
  return indexByName(jointNames(model), name)
}

/** The NUL-terminated string at \`start\` in the model's name table. */
function nameAt(model: MjModel, start: number): string {
  const bytes = nameTable(model)
  let end = start
  while (end < bytes.length && bytes[end] !== 0) end++
  return new TextDecoder().decode(bytes.subarray(start, end))
}

/** Where \`name\` is among the \`count\` objects whose names start at \`starts[i]\`; -1 if absent. */
export function findNamed(model: MjModel, starts: Indexable, count: number, name: string): number {
  for (let index = 0; index < count; index++) {
    if (nameAt(model, starts[index] ?? 0) === name) return index
  }
  return -1
}

/** A model object by name, or a thrown error naming what the scene asked for. */
export function requireNamed(
  model: MjModel,
  starts: Indexable,
  count: number,
  name: unknown,
  what: string,
): number {
  const found = typeof name === 'string' ? findNamed(model, starts, count, name) : -1
  if (found < 0) throw new Error(\`模型里没有\${what}「\${String(name)}」\`)
  return found
}

/** \`value\` as a list of strings: what a term's \`bodies\` or \`sites\` is written as. */
export function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

/** The joints a term reads: those it names, else the policy's own; never none. */
function jointList(named: unknown, policyJoints: string[]): string[] {
  const names = Array.isArray(named) ? named.filter((name): name is string => typeof name === 'string') : []
  const joints = names.length > 0 ? names : policyJoints
  if (joints.length === 0) {
    throw new Error('robosim 插件：没有可读的关节——请在配置里写 joints，或给策略设 policy_joint_names')
  }
  return joints
}

function copy(source: Indexable | undefined, length: number): number[] {
  const out = new Array<number>(length)
  for (let i = 0; i < length; i++) out[i] = source?.[i] ?? 0
  return out
}

// ── random numbers ───────────────────────────────────────────────────────────────────────

/** mulberry32: small, seedable, and plenty for where an episode starts. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The reset randomisation's source. Unseeded it is \`Math.random\`; seeded, a run repeats. */
export const random: { next: () => number; seed: (seed: number) => void } = {
  next: Math.random,
  seed(seed) {
    this.next = Number.isFinite(seed) ? mulberry32(seed) : Math.random
  },
}

// ── the state tap ────────────────────────────────────────────────────────────────────────

/** One pass of the observation: what the policy saw, before its action existed. */
interface Seen {
  episode: number
  time: number
  /** The policy joints' positions and velocities, in the policy's order. */
  jointPos: number[]
  jointVel: number[]
  qpos: number[]
  qvel: number[]
  obs: number[]
  command: number[]
}

/**
 * Where the observation term leaves what it saw, once per control step, and where the rest
 * of the Sim Host reads it. A frame pairs step *t*'s observation with the action the policy
 * produced from it, which is why a frame is one step behind: at step *t + 1* the runner
 * holds the action it stored at step *t*.
 */
export class StateTap {
  /** Control steps the policy has run since the Sim Host started. */
  tick = 0
  /** Observation passes since the Sim Host started, counted whether or not a frame was recorded. */
  passes = 0
  latest: TapFrame | null = null
  /**
   * What the observation terms after the joint-state one gave at the step of \`latest\`: the rest
   * of what the policy was shown, in the order the terms ran. A recorded frame carries only the
   * joint-state term's part; together the two are the whole observation.
   */
  rest: number[] = []
  private seen: Seen | null = null
  /** Being gathered for the step in progress. */
  private late: number[] = []
  private readonly listeners = new Set<(frame: TapFrame) => void>()

  onFrame(listener: (frame: TapFrame) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * Called by every observation term that runs after the joint-state one, with what it gave: the
   * joint-state term runs first at each step, which is when what was gathered belongs to the
   * step before and is taken.
   */
  noteLate(values: readonly number[]): void {
    this.late.push(...values)
  }

  /** Called by the observation term at every control step, before the policy runs. */
  note(seen: Seen, lastAction: Float32Array, ctrl: Indexable | undefined, nu: number): void {
    this.passes += 1
    const previous = this.seen
    this.seen = seen
    const rest = this.late
    this.late = []
    if (!previous || previous.episode !== seen.episode) return // a reset came between: no action followed
    const frame: TapFrame = {
      tick: ++this.tick,
      time: previous.time,
      jointPos: previous.jointPos,
      jointVel: previous.jointVel,
      qpos: previous.qpos,
      qvel: previous.qvel,
      ctrl: copy(ctrl, nu),
      obs: previous.obs,
      command: previous.command,
      action: Array.from(lastAction),
    }
    this.latest = frame
    this.rest = rest
    for (const listener of this.listeners) listener(frame)
  }
}

export const tap = new StateTap()

// ── episodes ─────────────────────────────────────────────────────────────────────────────

export interface EpisodeStart {
  /** Which episode this is since the Sim Host started; the first is 1. */
  episode: number
  /** The control step, and the observation pass, the episode began at. */
  tick: number
  pass: number
  /** The joint positions the episode starts from. */
  jointPos: number[]
}

export interface FiredTermination {
  term: string
  tick: number
  jointPos: number[]
}

/** An episode that has just been closed by a reset. */
export interface ClosedEpisode {
  episode: number
  startTick: number
  endTick: number
  /** The RoboSim termination that ended it, when one did. */
  endedBy: FiredTermination | null
}

/**
 * Counts an episode's steps and remembers which RoboSim termination ended it. A reset event
 * term reports starts as they happen; for a scene without one the Sim Host reports them from
 * the engine's own episode counter. A scene may have several reset terms — one per arm, say —
 * and each of them reports the same start: it is counted once. Reporting an end to the page is
 * the Sim Host's job: only it can tell a termination's reset from a person pressing "reset".
 */
export class EpisodeTracker {
  current: EpisodeStart | null = null
  lastClosed: ClosedEpisode | null = null
  /** Seconds per control step; the Sim Host sets it from the document. */
  controlDt = 0
  private fired: FiredTermination[] = []

  /** Steps the current episode has run. */
  steps(): number {
    return this.current ? tap.tick - this.current.tick : 0
  }

  seconds(): number {
    return this.steps() * this.controlDt
  }

  /** An episode begins from \`jointPos\`. Called by whichever path the scene allows, at every reset. */
  noteReset(jointPos: number[]): void {
    // Every reset term reports within one control step, between two observation passes: a report
    // in the pass the last one came from is that same reset again.
    if (this.current && this.current.pass === tap.passes) return
    const previous = this.current
    this.lastClosed = previous
      ? { episode: previous.episode, startTick: previous.tick, endTick: tap.tick, endedBy: this.fired[0] ?? null }
      : null
    this.current = { episode: (previous?.episode ?? 0) + 1, tick: tap.tick, pass: tap.passes, jointPos }
    this.fired = []
  }

  /** A RoboSim termination's condition turned true, this step. */
  noteFired(term: string, jointPos: number[]): void {
    this.fired.push({ term, tick: tap.tick, jointPos })
  }
}

export const tracker = new EpisodeTracker()

// ── the terms ────────────────────────────────────────────────────────────────────────────

/**
 * \`RoboSim_joint_state\` — what the policy is given: named joints' positions, their
 * velocities, then the current vector of one command group.
 *
 *   { "name": "RoboSim_joint_state", "joints": ["slider", "hinge"], "command": "drive" }
 *
 * Joints are named because a policy's own \`policy_joint_names\` are only the ones it drives
 * (the engine requires an actuator behind each): a joint nothing drives — a pole hinged on
 * a cart — is observed here. Without \`joints\` the policy's own are read; \`command\` and
 * \`joint_vel\` are optional.
 */
export class JointStateObservation {
  readonly size: number
  private readonly runner: Runner
  private readonly model: MjModel
  private readonly data: MjData
  private readonly qposAdr: number[] = []
  private readonly qvelAdr: number[] = []
  private readonly commandGroup: string | null
  private readonly withVelocity: boolean
  /** Whether this term is the one that records each step's state; a second joint term is not. */
  private readonly records: boolean

  constructor(runner: Runner, config: Record<string, unknown>) {
    const context = runner.getContext()
    if (!context?.mjModel || !context.mjData) {
      throw new Error('RoboSim_joint_state：构造时拿不到 MuJoCo 模型')
    }
    this.runner = runner
    this.model = context.mjModel
    this.data = context.mjData
    const names = jointList(config.joints, runner.getPolicyJointNames())
    for (const name of names) {
      const joint = findJoint(context.mjModel, name)
      if (joint < 0) throw new Error(\`RoboSim_joint_state：模型里没有关节「\${name}」\`)
      this.qposAdr.push(context.mjModel.jnt_qposadr[joint] ?? 0)
      this.qvelAdr.push(context.mjModel.jnt_dofadr[joint] ?? 0)
    }
    this.commandGroup = typeof config.command === 'string' ? config.command : null
    this.withVelocity = config.joint_vel !== false
    this.records = config.tap !== false
    const commands = this.commandGroup ? (context.commandManager?.getCommand(this.commandGroup).length ?? 0) : 0
    this.size = names.length * (this.withVelocity ? 2 : 1) + commands
  }

  compute(_state: PolicyState): Float32Array {
    const jointPos = this.qposAdr.map((adr) => this.data.qpos[adr] ?? 0)
    const jointVel = this.withVelocity ? this.qvelAdr.map((adr) => this.data.qvel[adr] ?? 0) : []
    const command = this.commandGroup
      ? Array.from(this.runner.getContext()?.commandManager?.getCommand(this.commandGroup) ?? [])
      : []
    const obs = [...jointPos, ...jointVel, ...command]
    if (!this.records) return Float32Array.from(obs)
    tap.note(
      {
        episode: tracker.current?.episode ?? 0,
        time: this.data.time,
        jointPos,
        jointVel,
        qpos: copy(this.data.qpos, this.model.nq),
        qvel: copy(this.data.qvel, this.model.nv),
        obs,
        command,
      },
      this.runner.getLastActions(),
      this.data.ctrl,
      this.model.nu,
    )
    return Float32Array.from(obs)
  }
}

/**
 * \`RoboSim_joint_limit\` — the episode ends once a joint's position leaves [-limit, limit].
 *
 *   { "name": "RoboSim_joint_limit", "params": { "joint": "hinge", "limit": 0.35 } }
 */
export class JointLimitTermination {
  private readonly data: MjData
  private readonly qposAdr: number
  private readonly limit: number
  private readonly term: string

  constructor(runner: Runner, config: { name: string; params?: Record<string, unknown> }) {
    const params = config.params ?? {}
    const context = runner.getContext()
    const joint = typeof params.joint === 'string' ? params.joint : ''
    const index = context?.mjModel ? findJoint(context.mjModel, joint) : -1
    if (!context?.mjModel || !context.mjData || index < 0) {
      throw new Error(\`RoboSim_joint_limit：模型里没有关节「\${joint}」\`)
    }
    this.data = context.mjData
    this.qposAdr = context.mjModel.jnt_qposadr[index] ?? 0
    this.limit = Number(params.limit)
    if (!(this.limit > 0)) {
      throw new Error('RoboSim_joint_limit：params.limit 必须是正数')
    }
    this.term = config.name
  }

  evaluate(_state: PolicyState): boolean {
    const value = this.data.qpos[this.qposAdr] ?? 0
    if (Math.abs(value) <= this.limit) return false
    // What the joints were as the episode ended, as the last observation read them.
    tracker.noteFired(this.term, tap.latest?.jointPos ?? [])
    return true
  }
}

interface ValueRange {
  lo: number
  hi: number
  /** Draw the magnitude, then pick a side at random. */
  eitherSide: boolean
}

/** A number, \`[lo, hi]\`, or \`{ "magnitude": [lo, hi] }\` for a value as likely one way as the other. */
function rangeOf(spec: unknown, where: string): ValueRange {
  if (typeof spec === 'number' && Number.isFinite(spec)) return { lo: spec, hi: spec, eitherSide: false }
  const pair = (value: unknown): [number, number] => {
    if (!Array.isArray(value) || value.length !== 2) {
      throw new Error(\`RoboSim_reset_joints：\${where} 应写成 [最小值, 最大值]\`)
    }
    const lo = Number(value[0])
    const hi = Number(value[1])
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo > hi) {
      throw new Error(\`RoboSim_reset_joints：\${where} 不是合法的范围\`)
    }
    return [lo, hi]
  }
  if (Array.isArray(spec)) {
    const [lo, hi] = pair(spec)
    return { lo, hi, eitherSide: false }
  }
  if (spec && typeof spec === 'object' && 'magnitude' in spec) {
    const [lo, hi] = pair((spec as { magnitude: unknown }).magnitude)
    return { lo, hi, eitherSide: true }
  }
  throw new Error(\`RoboSim_reset_joints：\${where} 应是 [最小值, 最大值] 或 { "magnitude": […] }\`)
}

/**
 * \`RoboSim_reset_joints\` — at every episode start, draw starting values for named joints.
 *
 *   { "name": "RoboSim_reset_joints",
 *     "params": { "position": { "hinge": { "magnitude": [0.05, 0.2] } },
 *                 "velocity": { "slider": [-0.3, 0.3], "wrist_roll": 0.0 } } }
 *
 * A range is uniform within \`[lo, hi]\`; a \`magnitude\` range draws the size and then one of
 * the two signs; a single number is exactly that value, as the arm scenes write for a servo
 * that starts at rest. Runs where the engine already resets: after the physics state is reset,
 * before the policy, the actions and the commands are.
 */
export class ResetJointsEvent {
  private readonly positions: [name: string, range: ValueRange][] = []
  private readonly velocities: [name: string, range: ValueRange][] = []

  constructor(config: { params?: Record<string, unknown> }) {
    const params = config.params ?? {}
    for (const [joint, spec] of Object.entries(params.position ?? {})) {
      this.positions.push([joint, rangeOf(spec, \`position.\${joint}\`)])
    }
    for (const [joint, spec] of Object.entries(params.velocity ?? {})) {
      this.velocities.push([joint, rangeOf(spec, \`velocity.\${joint}\`)])
    }
    if (this.positions.length === 0 && this.velocities.length === 0) {
      throw new Error('RoboSim_reset_joints：params 里没有 position 或 velocity')
    }
  }

  onReset(context: ResetContext): void {
    const { mjModel, mjData } = context
    if (!mjModel || !mjData) throw new Error('RoboSim_reset_joints：重置时拿不到 MuJoCo 模型')
    for (const [name, range] of this.positions) {
      const joint = findJoint(mjModel, name)
      if (joint < 0) throw new Error(\`RoboSim_reset_joints：模型里没有关节「\${name}」\`)
      const magnitude = range.lo + random.next() * (range.hi - range.lo)
      const sign = range.eitherSide && random.next() < 0.5 ? -1 : 1
      mjData.qpos[mjModel.jnt_qposadr[joint] ?? 0] = sign * magnitude
    }
    for (const [name, range] of this.velocities) {
      const joint = findJoint(mjModel, name)
      if (joint < 0) throw new Error(\`RoboSim_reset_joints：模型里没有关节「\${name}」\`)
      mjData.qvel[mjModel.jnt_dofadr[joint] ?? 0] = range.lo + random.next() * (range.hi - range.lo)
    }
    tracker.noteReset(Array.from({ length: mjModel.nq }, (_, i) => mjData.qpos[i] ?? 0))
  }
}

/** What a scene's manifest may name. Registered with every load; instance-scoped, no globals. */
export const plugins = {
  observations: { RoboSim_joint_state: JointStateObservation },
  terminations: { RoboSim_joint_limit: JointLimitTermination },
  events: { RoboSim_reset_joints: ResetJointsEvent },
}
`,Jn=`/**
 * What the arm scenes' demonstrations do, step by step, and the runner that plays them.
 *
 * A script is a generator: it moves an arm or its gripper, then \`yield\`s how many seconds of
 * simulation to let pass before its next move. Each is the browser's second writing of what the
 * backend rehearses with real MuJoCo (\`server/tests/test_arm_scenes.py\`) — the same waypoints
 * and the same pauses, with the scene's own numbers — so that what is seen here is what was
 * checked there. A scene asks for one by name in its \`RoboSim.json\`: \`"demo": {"script": "pick_cube"}\`.
 */

import type { Vec3 } from './spatial'

/** What a script may do to one arm. */
export interface ScriptArm {
  /**
   * Aim the pinch point at \`local\`, in the arm's base frame — x ahead, y left, z up, in metres —
   * with the tool pitched so many degrees down.
   */
  aim(local: readonly [number, number, number], pitch: number): void
  /** Where a point of the world lies in the arm's base frame. */
  toBase(world: Vec3): Vec3
  /** Where a body is, in the arm's base frame; \`null\` if the model has no such body. */
  body(name: string): Vec3 | null
  /** The gripper's opening: 0 closed, 1 open. */
  grip(opening: number): void
}

type Step = Generator<number>

/** \`yield n\` lets n seconds of simulation pass before the next move. */
export type Script = (arms: Record<string, ScriptArm>) => Step

// -- the scenes' numbers, as the backend defines them in sim/so101.py ---------------------------------

/** The table top in an arm's base frame: the base stands 28 cm above it. */
export const TABLE = -0.28
export const HOME: readonly [number, number, number] = [0.22, 0.0, -0.16]
export const HOME_PITCH = 60
/**
 * The way down to, and up from, a grasp: how high the pinch point is above it, and the tool's
 * pitch there. The wrist allows the tool to be vertical only within 2 cm of the table, so it
 * tilts as it rises.
 */
export const SWOOP: readonly (readonly [number, number])[] = [
  [0, 90],
  [0.016, 80],
  [0.046, 70],
  [0.078, 60],
]
/** Where the cube is put down. */
export const CUBE_GOAL: readonly [number, number] = [0.21, 0.11]

/** One of the towel's three panels, along x. */
export const PANEL = 0.08
/** From a crease to where an end of the towel is pinched. */
export const REACH = PANEL - 0.014
/**
 * Where the two arms of the fold scene stand in the world: so far apart along x, each facing
 * the other. As the backend mounts them (\`Arm(...)\` in \`tests/test_arm_scenes.py\`).
 */
export const FOLD_BASES = {
  left: { x: -0.26, yaw: 0 },
  right: { x: 0.26, yaw: Math.PI },
} as const

// -- the tasks --------------------------------------------------------------------------------------

/** Down to a grasp at (x, y), or up from one, the way over the wrist's limits that \`SWOOP\` lists. */
function* swoop(arm: ScriptArm, x: number, y: number, up: boolean): Step {
  for (const [rise, pitch] of up ? SWOOP : SWOOP.slice().reverse()) {
    // 2.2 cm above the table is where the pinch point is as the jaws close on a cube lying flat.
    arm.aim([x, y, TABLE + 0.022 + rise], pitch)
    yield rise < 0.08 ? 1.3 : 1.6
  }
}

/** One arm takes the cube wherever the episode put it and sets it down in the goal. */
export const pick_cube: Script = function* ({ arm }) {
  if (!arm) throw new Error('抓取演示需要一条名为 arm 的机械臂')
  arm.aim(HOME, HOME_PITCH)
  yield 1.0
  const cube = arm.body('cube')
  if (!cube) throw new Error('抓取演示：模型里没有刚体「cube」')
  const [x, y] = cube
  arm.aim([x, y, TABLE + 0.1], HOME_PITCH)
  yield 2.0
  yield* swoop(arm, x, y, false)
  arm.grip(0)
  yield 0.8
  yield* swoop(arm, x, y, true)
  arm.aim([CUBE_GOAL[0], CUBE_GOAL[1], TABLE + 0.1], HOME_PITCH)
  yield 2.4
  yield* swoop(arm, CUBE_GOAL[0], CUBE_GOAL[1], false)
  arm.grip(0.9)
  yield 0.8
  yield* swoop(arm, CUBE_GOAL[0], CUBE_GOAL[1], true)
  arm.aim(HOME, HOME_PITCH)
}

/**
 * The pinched end of one side's outer panel, carried round a half circle over its crease
 * towards the middle of the table.
 */
function* carry(arm: ScriptArm, side: 1 | -1, angles: readonly number[]): Step {
  for (const angle of angles) {
    const along = PANEL / 2 + REACH * Math.cos(angle)
    const height = TABLE + 0.006 + REACH * Math.sin(angle) + (0.014 * (1 - Math.cos(angle))) / 2
    const pitch = height < TABLE + 0.03 ? 90 : height < TABLE + 0.06 ? 80 : 70
    arm.aim(arm.toBase([side * along, 0, height]), pitch)
    yield 1.5
  }
}

/**
 * The towel's ends are taken in turn over their creases: the right third onto the middle, the
 * left third on top of that.
 */
export const fold_towel: Script = function* ({ left, right }) {
  if (!left || !right) throw new Error('叠毛巾演示需要两条机械臂，名为 left 与 right')
  const approach = [0.9, 0.45, 0]
  const foldOver = [0.5, 1.0, 1.57, 2.1, 2.6, 3.0]

  left.aim(HOME, HOME_PITCH)
  right.aim(HOME, HOME_PITCH)
  yield 1.0
  // Above the end each arm will take, in its own base frame.
  right.aim([0.154, 0, TABLE + 0.07], 75)
  yield 2.2
  yield* carry(right, 1, approach)
  right.grip(0)
  yield 0.8
  yield* carry(right, 1, foldOver)
  right.grip(0.9)
  yield 1.2
  // Back out of the way while the other arm takes its end.
  right.aim([0.286, 0, TABLE + 0.1], HOME_PITCH)
  yield 1.8
  left.aim([0.154, 0, TABLE + 0.07], 75)
  yield 2.4
  yield* carry(left, -1, approach)
  left.grip(0)
  yield 0.8
  yield* carry(left, -1, foldOver)
  left.grip(0.9)
  yield 1.2
}

/** The scripts a scene may ask for by name. */
export const scripts: Record<string, Script> = { pick_cube, fold_towel }

// -- the runner -------------------------------------------------------------------------------------

/**
 * Plays one script against the simulation's clock, and starts it over at every episode: an
 * episode that ends resets the scene, and the task is shown again from the beginning.
 */
export class ScriptRunner {
  private steps: Iterator<number> | null = null
  /** Simulation time at which the script's next move is due. */
  private due = 0

  constructor(
    private readonly script: Script,
    private readonly arms: Record<string, ScriptArm>,
    private readonly clock: () => number,
  ) {
    this.restart()
  }

  restart(): void {
    this.steps = this.script(this.arms)
    this.due = this.clock()
  }

  /** Makes every move whose time has come. */
  advance(): void {
    while (this.steps && this.clock() >= this.due) {
      const next = this.steps.next()
      if (next.done) {
        this.steps = null
        break
      }
      // Each pause counts from the time its move was due, so a late frame does not shorten it,
      // and from no earlier than now, so a late move still gets its whole pause.
      this.due = Math.max(this.due, this.clock()) + next.value
    }
  }
}
`,Gn=`/**
 * The tools a dialogue agent has in an arm scene — \`move\`, \`hold\`, \`capture_scene\`, \`finish\` — as the
 * Sim Host performs them.
 *
 * Their names, arguments and the shape of their results follow Open-RUA's uni-robot-agent (its
 * "Clean Mode"), so that its planner can drive these scenes as it drives any other. A pose is the
 * grasp site's in the world, \`[x, y, z, roll, pitch, yaw]\`: metres, and fixed-axis XYZ radians. A
 * move is limited in steps, and an episode in its length. And a result says three separate things:
 * whether the call ran (\`call_ok\`), whether the arm arrived (\`feedback\`) — and nothing about whether
 * the task is done, which only \`finish\` records, as the agent's own claim.
 *
 * One thing is this host's own: how long a step is. The schema allows a move at most 24 steps, and
 * the arm's control runs at 50 Hz, so a step here is a fifth of a second — ten control steps — which
 * every result states (\`feedback.step_s\`) for whoever writes the agent's briefing.
 *
 * The arm reaches its pinch point in a vertical plane only, with a pitch between level and straight
 * down. So a target's rotation is taken as the direction its x-axis asks for, brought to the nearest
 * pitch the arm has, and the angle left over is reported as the orientation error, never hidden.
 */

import type { RuaArm } from '../shared/scene'
import { eulerXyz, dot, norm, sub, xAxisOf, type Vec3 } from './spatial'
import type { IkCommand } from './ik'

type Records = Record<string, unknown>

/** One step of a tool call: ten of the arm's 50 Hz control steps. */
export const TOOL_STEP_S = 0.2
const CONTROL_STEPS_PER_STEP = 10
const MAX_MOVE_STEPS = 24
const MAX_HOLD_STEPS = 40
/** What counts as having arrived, where the call does not say: a centimetre and six degrees. These
 * scenes' own waypoints are two to five centimetres apart, so a call allowed to stop two
 * centimetres short would never put the hand on anything. */
const POSITION_TOLERANCE_M = 0.01
const ORIENTATION_TOLERANCE_RAD = 0.1
/** What counts as the gripper having reached an opening that was asked for. */
const OPENING_TOLERANCE = 0.05
/** A command below this is a close: answered by holding something, at whatever opening it leaves the jaws. */
const CLOSING_BELOW = 0.5
/** A move is stalled when, for this long, the hand has come neither a millimetre closer to its goal
 * nor a hundredth of a radian nearer its direction. */
const STALL_M = 0.001
const STALL_RAD = 0.01
const STALL_S = 1
/** How many control steps a fresh episode has run at its first frame. */
const FRESH_STEPS = 1
const RAD = 180 / Math.PI
const FINISH_STATUSES = ['success', 'failure', 'give_up']

/** What the tools need from the scene in the viewport; the Sim Host provides it. */
export interface ToolContext {
  /** The scene's \`rua\` binding: the arms a call may address, by name. */
  rua: { arms: Record<string, RuaArm> } | null
  /** The \`RoboSim_ik\` term behind a command group; throws when the scene has none. */
  arm(command: string): IkCommand
  /** An input's bounds, and what it is set to now. */
  limits(id: string): [number, number]
  current(id: string): number
  setCommand(id: string, value: number): void
  /** Resolves after the next rendered frame. */
  nextFrame(): Promise<void>
  /** The episode as it stands: its number, how far it has run, how long it may, and how the one before ended. */
  episode(): {
    /** The episode's number as the page counts them. */
    number: number
    /** The engine's own count of episodes: it moves the moment a reset lands. */
    serial: number
    /** Control steps run so far. */
    steps: number
    controlDt: number
    lengthS: number | null
    /** The termination that has ended this episode, where the scene holds it on its last frame. */
    endedBy: string | null
    /** Whether the simulation is running. A held frame is not; neither is a paused one. */
    running: boolean
    /** How the episode before this one ended: its number, its termination, and the control steps it had run. */
    previous: { episode: number; term: string; steps: number } | null
  }
  /** Where the things the scene's policy observes are, in the world, by body name. */
  objects(): Record<string, Vec3>
  /** Stops the simulation where it is: an episode that ended under a tool's hand must not run on. */
  pause(): void
  /** The viewport as it is, as a data URL. */
  capture(): Promise<string>
}

export interface ToolCall {
  call_id: string
  session_id: string
  name: string
  arguments: Records
  timeout_s: number
}

/** What the Sim Host wraps into a \`tool_result\`. */
export interface ToolOutcome {
  call_ok: boolean
  error: string | null
  state: Records
  feedback: Records
  /** Steps of the episode's budget left, where it has a budget. */
  remaining_steps: number | null
  elapsed_ms: number
}

/** A call that cannot be run: its argument named, so that the agent can fix it. */
class Rejected extends Error {}

/** What a call waits on, and when it has waited long enough. */
interface Guard {
  generation: number
  /** \`performance.now()\` after which the call is given up. */
  until: number
}

const round = (value: number): number => Math.round(value * 1e5) / 1e5
const rounded = (values: number[]): number[] => values.map(round)

/** \`args[name]\` as an integer within \`[low, high]\`, or \`fallback\` when it is left out. */
function whole(args: Records, name: string, fallback: number, low: number, high: number): number {
  if (args[name] === undefined || args[name] === null) return fallback
  const value = Number(args[name])
  if (!Number.isInteger(value) || value < low || value > high) {
    throw new Rejected(\`\${name} 应是 \${low}–\${high} 的整数\`)
  }
  return value
}

/** \`args[name]\` as a positive number, or \`fallback\` when it is left out. */
function positive(args: Records, name: string, fallback: number): number {
  if (args[name] === undefined || args[name] === null) return fallback
  const value = Number(args[name])
  if (!(value > 0)) throw new Rejected(\`\${name} 应是正数\`)
  return value
}

/** Six finite numbers, as a pose is written. */
function poseOf(value: unknown, where: string): { position: Vec3; angles: Vec3 } {
  const list = Array.isArray(value) ? value.map(Number) : []
  if (list.length !== 6 || list.some((entry) => !Number.isFinite(entry))) {
    throw new Rejected(\`\${where} 应写成 [x, y, z, roll, pitch, yaw]：世界坐标下的米与弧度\`)
  }
  return { position: [list[0] ?? 0, list[1] ?? 0, list[2] ?? 0], angles: [list[3] ?? 0, list[4] ?? 0, list[5] ?? 0] }
}

/** How the gripper stands against the opening a call asked for. */
type Opening = 'not_requested' | 'reached' | 'holding' | 'pending'

/** Where the hand is against one target. */
interface Arrival {
  pose_reached: boolean
  position_error_m: number
  orientation_error_rad: number
  opening: Opening
}

interface Target {
  name: string
  arm: IkCommand
  gripper: string
  /** What was asked for, in the world. */
  position: Vec3
  axis: Vec3
  /** The opening asked for, or null to leave the gripper's command as it is. */
  opening: number | null
  /** Where the arm was actually sent: the goal clipped to what the arm has. */
  sent: Vec3
}

/**
 * The tools, one set per loaded scene. Calls run one at a time — a scene has one pair of hands —
 * each against the episode as it was when the call began.
 */
export class AgentTools {
  /** What the agent said of the episode it finished, and which episode that was. */
  claim: { episode: number; status: string; summary: string } | null = null
  private claimEpisode = -1
  private queue: Promise<unknown> = Promise.resolve()
  /** Bumped when the scene changes under a call, which then gives up at its next frame. */
  private generation = 0

  constructor(private readonly context: ToolContext) {}

  /** Runs one call once any call before it is done. */
  submit(call: ToolCall): Promise<ToolOutcome> {
    const run = this.queue.then(() => this.execute(call, this.generation))
    this.queue = run.catch(() => undefined)
    return run
  }

  /** Leaves every call waiting: the scene is being changed or closed. */
  abort(): void {
    this.generation += 1
    this.claim = null
  }

  private async execute(call: ToolCall, generation: number): Promise<ToolOutcome> {
    const started = performance.now()
    const until = started + this.timeoutOf(call.timeout_s)
    const guard = { generation, until }
    try {
      return await this.perform(call, guard, started)
    } catch (error) {
      if (!(error instanceof Rejected)) throw error
      return this.failed(error.message, 'planning_rejected', started)
    }
  }

  /** A call that did not run, said in the shape of one that did. */
  private failed(error: string, reason: string, started: number): ToolOutcome {
    return {
      call_ok: false,
      error,
      state: this.state(),
      feedback: { stop_reason: reason, no_execution: true, step_s: TOOL_STEP_S },
      remaining_steps: this.remainingSteps(),
      elapsed_ms: Math.round(performance.now() - started),
    }
  }

  private async perform(call: ToolCall, guard: Guard, started: number): Promise<ToolOutcome> {
    const episode = this.context.episode()
    if (this.claimEpisode !== episode.number) {
      this.claimEpisode = episode.number
      this.claim = null
    }
    const outcome =
      call.name === 'move'
        ? await this.move(call.arguments, guard)
        : call.name === 'hold'
          ? await this.hold(call.arguments, guard)
          : call.name === 'capture_scene'
            ? await this.capture(call.arguments)
            : call.name === 'finish'
              ? this.finish(call.arguments)
              : null
    if (!outcome) throw new Rejected(\`这个场景没有工具「\${call.name}」\`)
    // An episode that ended under the call is the one to describe, not the next one the scene
    // has already begun: ended, by what, and with no budget left. Where the scene went straight
    // on, the arms and objects cannot be brought back: they are the next episode's, and said so.
    const after = this.context.episode()
    const previous = after.previous
    // Where the scene holds the episode on its last frame, the engine still says what ended
    // it and how far it had run; where it has reset already, only the Sim Host's report does.
    const held = after.endedBy !== null
    const state: Records =
      outcome.feedback.stop_reason === 'native_end'
        ? {
            ...this.state(),
            episode: episode.number,
            ended: true,
            terminated_by: after.endedBy ?? previous?.term ?? null,
            native_steps: held ? after.steps : (previous?.steps ?? 0),
            ...(previous?.episode === episode.number && after.serial !== episode.serial
              ? { next_episode_started: Math.max(after.number, episode.number + 1) }
              : {}),
          }
        : this.state()
    return {
      call_ok: true,
      error: null,
      state,
      ...outcome,
      remaining_steps: outcome.feedback.stop_reason === 'native_end' ? 0 : this.remainingSteps(),
      elapsed_ms: Math.round(performance.now() - started),
    }
  }

  private timeoutOf(seconds: number): number {
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 30_000
  }

  // -- move ---------------------------------------------------------------------------------------

  private async move(args: Records, guard: Guard): Promise<{ feedback: Records }> {
    if (!Array.isArray(args.targets) || args.targets.length === 0) throw new Rejected('move 需要 targets，至少一个')
    // What is asked is checked before whether it can be run: a target that is nonsense is the
    // thing to fix, whatever state the simulation is in.
    const maxSteps = whole(args, 'max_steps', MAX_MOVE_STEPS, 1, MAX_MOVE_STEPS)
    const positionTolerance = positive(args, 'position_tolerance_m', POSITION_TOLERANCE_M)
    const orientationTolerance = positive(args, 'orientation_tolerance_rad', ORIENTATION_TOLERANCE_RAD)
    const targets = args.targets.map((target, index) => this.plan(target, index))
    this.needsMotion()

    // Every target is commanded at once: a list of two coordinates the two arms' steps, and is not
    // an order in time.
    for (const target of targets) {
      const local = target.arm.toLocal(target.sent)
      const aimed: readonly (readonly [string, number])[] = [
        ['x', local[0] ?? 0],
        ['y', local[1] ?? 0],
        ['z', local[2] ?? 0],
        ['pitch', this.pitchOf(target)],
      ]
      for (const [axis, value] of aimed) this.context.setCommand(\`\${this.commandOf(target)}:\${axis}\`, value)
      if (target.opening !== null) this.context.setCommand(target.gripper, target.opening)
    }

    const start = this.context.episode()
    const deadline = start.steps + maxSteps * CONTROL_STEPS_PER_STEP
    let closest = Infinity
    let closestAt = start.steps
    let straightest = Infinity
    let straightestAt = start.steps
    let reason = 'requested_step_budget'
    const measure = () => targets.map((target) => this.arrival(target, positionTolerance, orientationTolerance))
    // Kept from the last pass before anything ended the call, so that an episode that has already
    // reset under the hand does not get measured as if it were the one that was being worked on.
    let arrivals = measure()
    for (;;) {
      const now = this.context.episode()
      if (now.serial !== start.serial || now.endedBy !== null) {
        // The episode is over, whether the scene holds it or has already started another. Where
        // it holds the last frame, the hand is measured there, not one frame before the end.
        if (now.endedBy !== null) arrivals = measure()
        this.context.pause()
        reason = 'native_end'
        break
      }
      // Someone paused the simulation under the call: say so, rather than wait out its timeout.
      if (!now.running) {
        reason = 'paused'
        break
      }
      if (guard.generation !== this.generation) {
        reason = 'aborted'
        break
      }
      arrivals = measure()
      const worst = Math.max(...arrivals.map((arrival) => arrival.position_error_m))
      const wildest = Math.max(...arrivals.map((arrival) => arrival.orientation_error_rad))
      if (worst < closest - STALL_M) {
        closest = worst
        closestAt = now.steps
      }
      if (wildest < straightest - STALL_RAD) {
        straightest = wildest
        straightestAt = now.steps
      }
      // The call is over once the hand is there and the gripper, if it was asked, has its opening:
      // a close that returns before the jaws have shut would hand back a hand holding nothing.
      if (arrivals.every((arrival) => arrival.pose_reached && arrival.opening !== 'pending')) {
        reason = 'pose_reached'
        break
      }
      if (
        Math.min(now.steps - closestAt, now.steps - straightestAt) >= STALL_S / now.controlDt
      ) {
        reason = 'stalled'
        break
      }
      if (now.steps >= deadline) break
      if (performance.now() > guard.until) {
        reason = 'call_timeout'
        break
      }
      await this.context.nextFrame()
    }
    const end = this.context.episode()
    const poseReached = arrivals.every((arrival) => arrival.pose_reached)
    const openingsAsked = targets.some((target) => target.opening !== null)
    const openingsReached = arrivals.every((arrival) => arrival.opening !== 'pending')
    const steps = Math.min(maxSteps, Math.max(0, Math.ceil((end.steps - start.steps) / CONTROL_STEPS_PER_STEP)))
    const arms: Records = {}
    targets.forEach((target, index) => {
      const arrival = arrivals[index]
      if (!arrival) return
      const measured = target.arm.opening()
      arms[target.name] = {
        pose_reached: arrival.pose_reached,
        actual_pose: [...target.arm.actual().point.map(round), ...eulerXyz(target.arm.actualRotation(), 0).map(round)],
        target_position: rounded(target.position),
        execution_target_position: rounded(target.sent),
        position_error_m: arrival.position_error_m,
        orientation_error_rad: arrival.orientation_error_rad,
        position_tolerance_m: positionTolerance,
        orientation_tolerance_rad: orientationTolerance,
        opening_reached: arrival.opening === 'not_requested' ? null : arrival.opening !== 'pending',
        opening_status: arrival.opening,
        actual_gripper: round(measured),
        target_gripper: target.opening,
        gripper_command_submitted: target.opening !== null,
        /** What the jaws hold, as the simulation knows it; null when nothing. */
        held: target.arm.held,
      }
    })
    return {
      feedback: {
        step_s: TOOL_STEP_S,
        stop_reason: reason,
        pose_reached: poseReached,
        targets_reached: poseReached && (openingsAsked ? openingsReached : null),
        steps_executed: steps,
        executed_native_steps: end.steps - start.steps,
        no_execution: false,
        arms,
      },
    }
  }

  /** A call that moves something needs a simulation that is running; a paused one would only make it wait. */
  private needsMotion(): void {
    const episode = this.context.episode()
    if (episode.endedBy !== null) throw new Rejected(\`这一回合已由「\${episode.endedBy}」结束：要先重置，才能再动\`)
    if (!episode.running) throw new Rejected('仿真是暂停的：要先让它继续，才能再动')
  }

  /** One target checked and brought to what the arm can be asked for. */
  private plan(value: unknown, index: number): Target {
    const where = \`targets[\${index}]\`
    if (!value || typeof value !== 'object') throw new Rejected(\`\${where} 应是一个对象\`)
    const target = value as Records
    const name = String(target.arm)
    const spec = this.context.rua?.arms[name]
    if (!spec || spec.kind !== 'ik' || !spec.gripper) throw new Rejected(\`没有名为「\${name}」的机械臂\`)
    const arm = this.context.arm(spec.command)
    if (target.gripper_opening_m !== undefined) {
      throw new Rejected('这个场景的夹爪没有标定开口距离：请用 0–1 的归一化开度 gripper')
    }
    let opening: number | null = null
    if (target.gripper !== undefined && target.gripper !== null) {
      opening = Number(target.gripper)
      if (!(opening >= 0 && opening <= 1)) throw new Rejected(\`\${where}.gripper 应是 0–1 的开度，0 为合上\`)
    }
    const { position, angles } = poseOf(target.pose, \`\${where}.pose\`)
    // The goal is clipped to the arm's reach, and said to be: an error against the request stays an error.
    const local = arm.toLocal(position)
    const sent = [0, 1, 2].map((k) => {
      const [low, high] = this.context.limits(\`\${spec.command}:\${['x', 'y', 'z'][k] ?? ''}\`)
      return Math.min(high, Math.max(low, local[k] ?? 0))
    }) as Vec3
    const planned: Target = { name, arm, gripper: spec.gripper, position, axis: xAxisOf(angles), opening, sent }
    planned.sent = arm.toWorld(sent)
    return planned
  }

  /**
   * The tool pitch, in degrees down from level, nearest to the direction the target's x-axis asks
   * for. The arm tilts its tool in the vertical plane through its base and the goal, so what is
   * matched is the direction's share along that plane; whatever points across it is left over.
   */
  private pitchOf(target: Target): number {
    const [low, high] = this.context.limits(\`\${this.commandOf(target)}:pitch\`)
    const local = target.arm.toLocal(target.sent)
    const bearing = Math.atan2(local[1] ?? 0, local[0] ?? 0)
    const [x, y, z] = target.arm.toLocalDirection(target.axis)
    const along = (x ?? 0) * Math.cos(bearing) + (y ?? 0) * Math.sin(bearing)
    return Math.min(high, Math.max(low, Math.atan2(-(z ?? 0), along) * RAD))
  }

  private commandOf(target: Target): string {
    return String(this.context.rua?.arms[target.name]?.command)
  }

  /** How far the hand is from one target, and whether that is within the tolerances. */
  private arrival(target: Target, positionTolerance: number, orientationTolerance: number): Arrival {
    const actual = target.arm.actual()
    const positionError = norm(sub(actual.point, target.position))
    const orientationError = Math.acos(Math.min(1, Math.max(-1, dot(actual.axis, target.axis))))
    const poseReached = positionError <= positionTolerance && orientationError <= orientationTolerance
    // A close is answered by holding something, at whatever opening that leaves the jaws: to wait
    // for them to shut further would be to wait for them to crush it.
    const opening = target.arm.opening()
    const closingOnSomething =
      target.opening !== null && target.opening < CLOSING_BELOW && opening < CLOSING_BELOW && target.arm.held !== null
    const status: Opening =
      target.opening === null
        ? 'not_requested'
        : closingOnSomething
          ? 'holding'
          : Math.abs(opening - target.opening) <= OPENING_TOLERANCE
            ? 'reached'
            : 'pending'
    return {
      pose_reached: poseReached,
      position_error_m: round(positionError),
      orientation_error_rad: round(orientationError),
      opening: status,
    }
  }

  // -- hold, capture_scene, finish -----------------------------------------------------------------

  /** Keeps everything as it is while the simulation runs on for the steps asked. */
  private async hold(args: Records, guard: Guard): Promise<{ feedback: Records }> {
    const steps = whole(args, 'steps', 1, 1, MAX_HOLD_STEPS)
    this.needsMotion()
    const start = this.context.episode()
    const deadline = start.steps + steps * CONTROL_STEPS_PER_STEP
    let reason = 'requested_step_budget'
    for (;;) {
      const now = this.context.episode()
      if (now.serial !== start.serial || now.endedBy !== null) {
        this.context.pause()
        reason = 'native_end'
        break
      }
      // Someone paused the simulation under the call: say so, rather than wait out its timeout.
      if (!now.running) {
        reason = 'paused'
        break
      }
      if (guard.generation !== this.generation) {
        reason = 'aborted'
        break
      }
      if (now.steps >= deadline) break
      if (performance.now() > guard.until) {
        reason = 'call_timeout'
        break
      }
      await this.context.nextFrame()
    }
    const end = this.context.episode()
    return {
      feedback: {
        step_s: TOOL_STEP_S,
        stop_reason: reason,
        steps_executed: Math.min(steps, Math.max(0, Math.ceil((end.steps - start.steps) / CONTROL_STEPS_PER_STEP))),
        executed_native_steps: end.steps - start.steps,
        // Steps ran, though nothing was commanded: a hold keeps the gripper's order as it was.
        no_execution: false,
        commands_submitted: false,
      },
    }
  }

  private async capture(args: Records): Promise<{ feedback: Records }> {
    // The viewport is the one camera; it is not advanced for the picture.
    const asked = args.cameras
    if (Array.isArray(asked) && asked.length > 0 && !asked.includes('viewport')) {
      throw new Rejected('这个场景只有 viewport 一个视角')
    }
    return { feedback: { cameras: [{ name: 'viewport', image: await this.context.capture() }] } }
  }

  private finish(args: Records): { feedback: Records } {
    const status = String(args.status)
    if (!FINISH_STATUSES.includes(status)) {
      throw new Rejected(\`status 应是 \${FINISH_STATUSES.join('、')} 之一\`)
    }
    const summary = typeof args.summary === 'string' ? args.summary.trim() : ''
    if (!summary) throw new Rejected('finish 需要 summary：用一句话说明做到了什么、凭什么判断')
    // A finish that follows the end of an episode speaks of that episode, where the scene has
    // already begun the next and it has not moved yet: the claim is not the new episode's.
    const episode = this.context.episode()
    const previous = episode.previous
    const about =
      previous && previous.episode === episode.number - 1 && episode.steps <= FRESH_STEPS
        ? previous.episode
        : episode.number
    this.claim = { episode: about, status, summary }
    return {
      feedback: {
        status,
        summary,
        episode: about,
        // Whether the task succeeded is the scene's to say, by its own end conditions.
        task_success: null,
      },
    }
  }

  // -- what every result carries -------------------------------------------------------------------

  private state(): Records {
    const episode = this.context.episode()
    const arms: Records = {}
    for (const [name, spec] of Object.entries(this.context.rua?.arms ?? {})) {
      if (spec.kind !== 'ik' || !spec.gripper) continue
      const arm = this.context.arm(spec.command)
      arms[name] = {
        pose: [...arm.actual().point.map(round), ...eulerXyz(arm.actualRotation(), 0).map(round)],
        gripper: round(arm.opening()),
        gripper_command: round(this.context.current(spec.gripper)),
        held: arm.held,
      }
    }
    return {
      episode: episode.number,
      native_steps: episode.steps,
      ended: episode.endedBy !== null,
      terminated_by: episode.endedBy,
      step_s: TOOL_STEP_S,
      arms,
      objects: Object.fromEntries(Object.entries(this.context.objects()).map(([name, at]) => [name, rounded(at)])),
    }
  }

  private remainingSteps(): number | null {
    const episode = this.context.episode()
    if (episode.lengthS === null) return null
    return Math.max(0, Math.round((episode.lengthS - episode.steps * episode.controlDt) / TOOL_STEP_S))
  }
}

`,Kn=[{file:"plugins.ts",what:"每个控制步看到的状态：观测项、指令项、回合的记录",text:Un},{file:"arms.ts",what:"一个回合怎样算结束、每回合开始时怎样复位",text:Hn},{file:"ik.ts",what:"逆运动学：捏合点与工具俯仰 → 关节目标；夹爪与抓取",text:Vn},{file:"scripts.ts",what:"演示脚本：抓取放置、双臂叠毛巾",text:Jn},{file:"tools.ts",what:"对话指令的工具：move / hold / capture_scene / finish",text:Gn},{file:"host.ts",what:"仿真宿主：帧循环、按键、回合上报",text:zn}];class Xn{constructor(e,n,t,s=()=>{}){this.view=n,this.files=t,this.onChange=s,this.button=h("button","RoboSim-internals-toggle","看内部"),this.button.type="button",this.button.title="这一刻的数字、场景文件和正在运行的代码（快捷键 I）",this.button.setAttribute("aria-expanded","false"),this.button.setAttribute("aria-controls","RoboSim-internals"),this.button.addEventListener("click",()=>this.toggle());const i=h("button","RoboSim-internals-close","收起");i.type="button",i.addEventListener("click",()=>this.hide());const r=h("header","RoboSim-internals-head");r.append(h("strong","","看内部"),h("p","RoboSim-internals-lead","画面里正在发生的事，连同它的数字、场景文件和正在运行的代码。"),i),this.body=h("div","RoboSim-internals-body"),this.drawer=h("aside","RoboSim-internals"),this.drawer.hidden=!0,this.drawer.id="RoboSim-internals",this.drawer.setAttribute("aria-label","看内部"),this.drawer.append(r,this.body),e.append(this.button,this.drawer)}view;files;onChange;button;drawer;body;updates=[];latest={scene:null,loop:Yn(),arms:[]};builtFor="";open=!1;drawnAt=0;hideButton(){this.button.hidden=!0}get isOpen(){return this.open}toggle(){this.open?this.hide():this.show()}show(){this.open||(this.open=!0,this.drawer.hidden=!1,this.button.classList.add("is-open"),this.button.setAttribute("aria-expanded","true"),this.draw(performance.now(),!0),this.onChange(!0))}hide(){this.open&&(this.open=!1,this.drawer.hidden=!0,this.button.classList.remove("is-open"),this.button.setAttribute("aria-expanded","false"),this.onChange(!1))}tick(e){this.open&&this.draw(e,!1)}sceneChanged(){this.builtFor=""}draw(e,n){if(!n&&e-this.drawnAt<200)return;this.drawnAt=e,this.latest=this.view();const t=this.latest,s=[t.scene?.key??"",t.loop.obs.names.join(","),t.loop.action.names.join(","),t.loop.commands.map(i=>i.id).join(","),t.arms.map(({name:i,arm:r})=>`${i}:${r.joints.join(",")}`).join(";")].join("|");s!==this.builtFor&&(this.builtFor=s,this.updates.length=0,this.body.replaceChildren(),t.scene&&this.body.append(Zn(t.scene)),this.body.append(et(()=>this.latest.loop,this.updates)),t.arms.forEach((i,r)=>{const a=()=>this.latest.arms[r];this.body.append(st(()=>a()?.name??"",()=>a()?.arm,()=>a()?.gripper??null,()=>this.latest.loop.commands,this.updates))}),this.body.append(it(this.files),at()));for(const i of this.updates)i()}}function Yn(){return{running:!1,heldBy:null,episode:0,step:0,time:0,controlDt:0,fps:0,realTimeFactor:0,policy:null,obs:{names:[],values:[]},action:{names:[],values:[]},commands:[],terminations:[]}}function Zn(o){const e=h("details","RoboSim-internals-section");e.open=!0,e.append(h("summary","",`场景：${o.name}`));const n=[["标识",`${o.key}`],["机器人",o.robot??"（未写明）"],["策略",Qn(o.policy)],["它做什么",o.description],["每回合开始",o.reset?.summary??"（未写明）"]];if(o.reset?.note&&n.push(["要知道",o.reset.note]),e.append(lt(n)),o.simplifications.length>0){const t=h("p","RoboSim-internals-label","这个场景省略了什么"),s=h("ul","RoboSim-internals-list");for(const i of o.simplifications)s.append(h("li","",i));e.append(t,s)}return e}function Qn(o){if(!o.id)return"不带策略：机器人只受物理约束";const e=o.name??o.id;return o.role==="policy"?`${e}（${o.id}）`:`${e}：动作来自人的按键、演示脚本或对话指令，不来自网络`}function et(o,e){const n=h("details","RoboSim-internals-section");n.open=!0,n.append(h("summary","","这一步：观测 → 策略 → 动作 → 物理 → 终止判定"));const t=h("div","RoboSim-internals-strip"),s=h("span","RoboSim-internals-node"),i=h("span","RoboSim-internals-node"),r=h("span","RoboSim-internals-node"),a=h("span","RoboSim-internals-node"),l=h("span","RoboSim-internals-node");for(const g of[s,i,r])t.append(g,h("i","","→"));t.append(a,h("i","","→"),l),n.append(t),e.push(()=>{const g=o();s.textContent=`观测 ${g.obs.values.length} 维`,i.textContent=g.policy?`策略 ${g.policy}`:"没有策略",r.textContent=`动作 ${g.action.values.length} 维`,a.textContent=`物理 ${g.controlDt>0?Math.round(1/g.controlDt):"?"} Hz`;const m=g.terminations.filter(b=>b.active).map(b=>b.label);l.textContent=m.length>0?`终止判定：${m.join("、")}`:"终止判定：都不成立",l.classList.toggle("is-on",m.length>0)});const c=h("p","RoboSim-internals-status");n.append(c),e.push(()=>{const g=o(),m=g.realTimeFactor>0?` · 实时 ×${g.realTimeFactor.toFixed(2)}`:"",b=g.heldBy?`回合结束，停在最后一帧 — ${g.heldBy}（R 键开始下一回合）`:g.running?"运行中":"已暂停";c.textContent=`第 ${g.episode} 回合 · 第 ${g.step} 步 · ${g.time.toFixed(2)} 秒 · ${b} · ${Math.round(g.fps)} fps${m}`,c.classList.toggle("is-paused",!g.running)});const d=o(),f=(g,m)=>g.length>0?g.length:m.length;return n.append(qe("观测：策略在这一步拿到的",()=>o().obs.names,()=>o().obs.values,f(d.obs.values,d.obs.names),e)),n.append(qe("动作：策略对上面的观测的回答",()=>o().action.names,()=>o().action.values,f(d.action.values,d.action.names),e)),n.append(nt(()=>o().commands,e)),n.append(tt(()=>o().terminations,e)),n}function qe(o,e,n,t,s){const i=h("div","RoboSim-internals-block");i.append(h("p","RoboSim-internals-label",o));const r=re(["#","含义","值"],t,3);return s.push(()=>{const a=e(),l=n(),c=l.length>0?l.length:a.length;for(let d=0;d<c;d++)r.cells[d]?.[0]?.replaceChildren(h("span","",String(d+1))),r.cells[d]?.[1]?.replaceChildren(h("span","",a[d]??"—")),r.cells[d]?.[2]?.replaceChildren(h("span","RoboSim-internals-num",I(l[d])))}),i.append(r.root),i}function nt(o,e){const n=o(),t=h("div","RoboSim-internals-block");if(t.append(h("p","RoboSim-internals-label","指令项：按键、演示脚本和对话指令写的都是这些")),n.length===0)return t.append(h("p","RoboSim-internals-empty","这个场景没有指令项")),t;const s=re(["指令","此刻的值","范围"],n.length,3),i=n.map(({min:r,max:a})=>ln(r,a));return n.forEach(({min:r,max:a},l)=>s.cells[l]?.[2]?.append(i[l]??h("span"),h("span","RoboSim-internals-bar-limits",`${ie(r)} … ${ie(a)}`))),e.push(()=>{o().forEach((r,a)=>{s.cells[a]?.[0]?.replaceChildren(h("span","",`${r.label}（${r.id}）`)),s.cells[a]?.[1]?.replaceChildren(h("span","RoboSim-internals-num",I(r.value))),i[a]?.set(r.value)})}),t.append(s.root),t}function tt(o,e){const n=h("div","RoboSim-internals-block");if(n.append(h("p","RoboSim-internals-label","终止条件：任何一条成立，这一回合就结束")),o().length===0)return n.append(h("p","RoboSim-internals-empty","这个场景没有终止条件")),n;const t=re(["条件","此刻"],o().length,2);return e.push(()=>{o().forEach((s,i)=>{t.cells[i]?.[0]?.replaceChildren(h("span","",`${s.label}（${s.name}）`));const r=h("span",s.active?"is-on":"",s.active?"成立":"不成立");t.cells[i]?.[1]?.replaceChildren(r)})}),n.append(t.root),n}function st(o,e,n,t,s){const i=()=>t().find(m=>m.id===n()),r=h("details","RoboSim-internals-section");r.open=!0;const a=h("summary","","机械臂");r.append(a),s.push(()=>{a.textContent=`机械臂「${o()}」：指令 → 逆运动学 → 关节`});const l=h("p","RoboSim-internals-fact"),c=h("p","RoboSim-internals-fact"),d=h("p","RoboSim-internals-fact"),f=h("p","RoboSim-internals-short");s.push(()=>{const m=e();if(!m)return;l.replaceChildren(h("span","RoboSim-internals-label","捏合点"),document.createTextNode(`目标 ${Pe(m.goal.point)} · 实际 ${Pe(m.pose.point)} · 相差 ${dt(m.error.point)}`));const b=De(m.goal.axis),p=De(m.pose.axis);c.replaceChildren(h("span","RoboSim-internals-label","工具"),document.createTextNode(`俯仰：指令 ${I(m.command[3])}° · 实际 ${p.toFixed(1)}°（目标 ${b.toFixed(1)}°）· 方向相差 ${ct(m.error.axis)}`));const x=m.held?`捏着 ${m.held}`:"空着",j=i();d.replaceChildren(h("span","RoboSim-internals-label","夹爪"),document.createTextNode(`指令 ${I(j?.value)} · 实际开度 ${Math.max(0,m.opening).toFixed(2)}（0 合上，1 全开）· ${x}`));const w=m.error.point<=.01&&m.error.axis<=.1;f.hidden=w});const g=h("p","RoboSim-internals-fact");return s.push(()=>{const m=e();m&&g.replaceChildren(h("span","RoboSim-internals-label","指令"),document.createTextNode(`x ${I(m.command[0])} · y ${I(m.command[1])} · z ${I(m.command[2])} 米（相对底座）· 俯仰 ${I(m.command[3])}°`))}),f.append(document.createTextNode("手没有到达目标。它停在能到的地方；差多少见上两行，顶着限位的关节在下面标出。"),h("span","RoboSim-internals-note","这个臂竖直的工具只在贴近桌面时做得到，越靠近底座越要竖直。")),r.append(l,c,g,d,f,ot(e,s)),r}function ot(o,e){const n=o(),t=h("div","RoboSim-internals-block");t.append(h("p","RoboSim-internals-label","关节：逆运动学解出的目标，和伺服实际到达的位置"));const s=re(["关节","目标","实际","在行程里的位置（弧度）"],n?.joints.length??0,4),i=(n?.joints??[]).map((r,a)=>ln(n?.low[a]??0,n?.high[a]??0));return(n?.joints??[]).forEach((r,a)=>s.cells[a]?.[3]?.append(i[a]??h("span"),h("span","RoboSim-internals-bar-limits",`${ie(n?.low[a])} … ${ie(n?.high[a])}`))),e.push(()=>{const r=o();r&&r.joints.forEach((a,l)=>{const c=r.low[l]??0,d=r.high[l]??0,f=r.actual[l]??0;s.cells[l]?.[0]?.replaceChildren(h("span","",a)),s.cells[l]?.[1]?.replaceChildren(h("span","RoboSim-internals-num",I(r.target[l]))),s.cells[l]?.[2]?.replaceChildren(h("span","RoboSim-internals-num",I(f))),i[l]?.set(f),s.cells[l]?.[0]?.classList.toggle("is-limit",f<=c+.0175||f>=d-.0175)})}),t.append(s.root,h("p","RoboSim-internals-note","标红的关节已经到了限位。角度的单位是弧度。")),t}function it(o){const e=h("details","RoboSim-internals-section");e.append(h("summary","","场景文件：它运行的模型，和它由以生成的定义"));const n=h("div");return n.append(h("p","RoboSim-internals-empty","展开后读取…")),e.append(n),e.addEventListener("toggle",()=>{!e.open||n.childElementCount>1||(n.replaceChildren(),o().then(t=>{n.replaceChildren(),t.length===0&&n.append(h("p","RoboSim-internals-empty","读不到场景文件"));for(const s of t)n.append(rt(s))}).catch(t=>{n.replaceChildren(h("p","RoboSim-internals-empty is-failed",`读取失败：${String(t)}`))}))}),e}function rt(o){const e=h("details","RoboSim-internals-file");return e.append(h("summary","",o.name),cn(o.text.split(`
`))),e}function at(){const o=h("details","RoboSim-internals-section");o.append(h("summary","","正在运行的代码：就是这个仓库里的源文件")),o.append(h("p","RoboSim-internals-note","按原样读入，没有另抄一份。文件在 web/src/sim-host/ 下，带行号。"));for(const e of Kn){const n=h("details","RoboSim-internals-file");n.append(h("summary","",`${e.file}　${e.what}`),cn(e.text.replace(/\n$/,"").split(`
`))),o.append(n)}return o}function h(o,e="",n){const t=document.createElement(o);return t.className=e,n!==void 0&&(t.textContent=n),t}function lt(o){const e=h("dl","RoboSim-internals-facts");for(const[n,t]of o)e.append(h("dt","",n),h("dd","",t));return e}function re(o,e,n){const t=h("table","RoboSim-internals-table"),s=h("tr");for(const r of o){const a=h("th","",r);a.scope="col",s.append(a)}t.append(s);const i=[];for(let r=0;r<e;r++){const a=h("tr"),l=[];for(let c=0;c<n;c++){const d=h("td");l.push(d),a.append(d)}i.push(l),t.append(a)}return{root:t,cells:i}}function ln(o,e){const n=h("span","RoboSim-internals-bar"),t=h("i");return n.append(t),n.set=s=>{const i=e-o,r=i>0?Math.min(1,Math.max(0,(s-o)/i)):.5;t.style.left=`${r*100}%`},n}function ie(o){return o===void 0||!Number.isFinite(o)?"—":o.toFixed(2).replace("-0.00","0.00")}function I(o){if(o===void 0||!Number.isFinite(o))return"—";const e=Math.abs(o)>=100?1:Math.abs(o)>=10?2:Math.abs(o)>=1?3:4,n=o.toFixed(e);return n===`-${0 .toFixed(e)}`?0 .toFixed(e):n}const dn=180/Math.PI,Pe=o=>`(${I(o[0])}, ${I(o[1])}, ${I(o[2])})`,dt=o=>`${(o*1e3).toFixed(1)} 毫米`,ct=o=>`${(o*dn).toFixed(1)}°`,De=o=>Math.asin(Math.min(1,Math.max(-1,-(o[2]??0))))*dn;function cn(o){const e=String(o.length).length,n=h("pre","RoboSim-internals-code");return n.textContent=o.map((t,s)=>`${String(s+1).padStart(e)}  ${t}`).join(`
`),n}const ht=Math.PI/180,ne=["x","y","z","pitch"],ue=.25,Le=.3,Ce=.03,Fe=.25,U=1e-5,mt=.005,pt=.05,Be=[0,0,-50],ut=.2,ft=.9,je=new Map;class gt{constructor(e,n,t){this.name=e;const s=t.mjModel;if(!s||!t.mjData||!t.mujoco)throw new Error("RoboSim_ik：构造时拿不到 MuJoCo 模型或模块");this.model=s,this.data=t.mjData,this.mujoco=t.mujoco,this.scratch=new t.mujoco.MjData(s),this.jacp=new Float64Array(3*s.nv),this.jacr=new Float64Array(3*s.nv);const i=oe(n.joints),r=i.map(l=>F(s,l));if(r.length===0||r.some(l=>l<0))throw new Error(`RoboSim_ik：模型里没有这些关节：${i.join("、")}`);this.addresses=r.map(l=>s.jnt_qposadr[l]??0),this.dofs=r.map(l=>s.jnt_dofadr[l]??0),this.low=r.map(l=>u(s.jnt_range,2*l)),this.high=r.map(l=>u(s.jnt_range,2*l+1)),this.site=C(s,s.name_siteadr,s.nsite,n.site,"站点"),this.base=C(s,s.name_bodyadr,s.nbody,n.base,"刚体");const a=String(n.gripper_joint).slice(0,-7);if(this.gripper=F(s,String(n.gripper_joint)),this.gripper<0)throw new Error(`RoboSim_ik：模型里没有关节「${String(n.gripper_joint)}」`);if(this.jaws=C(s,s.name_bodyadr,s.nbody,`${a}gripper`,"刚体"),this.markers=this.findMarkers(a),this.link=this.markers?this.model.body_parentid[this.markers[0]?.bead??0]??0:-1,this.speed=Number(n.speed)>0?Number(n.speed):.1,this.closedBelow=n.gripper_closed_below===void 0?ut:Number(n.gripper_closed_below),this.openAbove=n.gripper_open_above===void 0?ft:Number(n.gripper_open_above),this.home=Array.isArray(n.home)?n.home.map(Number):[0,0,0,90],this.names=i,this.outputs=new Float32Array(i.length),this.q=this.addresses.map(l=>this.data.qpos[l]??0),this.point=this.pose(this.q).point,this.jacobianWorks=this.probeJacobian(),this.inputs=n.ui?.inputs??[],this.inputs.length!==ne.length)throw new Error("RoboSim_ik：需要 x、y、z、pitch 四个输入");for(const l of this.inputs){const c=String(l.name);if(!ne.includes(c))throw new Error(`RoboSim_ik：不认识的输入「${String(l.name)}」`);this.sliders.set(c,{min:Number(l.min),max:Number(l.max),value:Number(l.default)})}this.grasps=Object.entries(n.grasp??{}).map(([l,c])=>{const d=c??{};return{name:l,body:C(s,s.name_bodyadr,s.nbody,l,"刚体"),point:rn(d.point??[0,0,0],`RoboSim_ik：grasp.${l}.point`),radius:Number(d.radius),kind:d.kind==="connect"?"connect":"weld",equality:C(s,s.name_eqadr,s.neq,`grip_${a}gripper_${l}`,"抓取约束")}}),je.set(e,this)}name;model;data;mujoco;scratch;jacp;jacr;jacobianWorks;addresses;dofs;low;high;site;base;jaws;gripper;markers;link;grasps;inputs;sliders=new Map;home;speed;closedBelow;openAbove;outputs;names;q;point;holding=null;stale=!0;lastTime=0;getCommand(){return this.outputs}getUiConfig(){return{inputs:this.inputs.slice()}}getUiValue(e){return this.sliders.get(e)?.value}setValue(e,n){const t=this.sliders.get(e);return t?(t.value=Math.min(t.max,Math.max(t.min,n)),t.value):0}reset(){ne.forEach((e,n)=>this.setValue(e,this.home[n]??0)),this.holding=null,this.stale=!0}update(e){if(!(e>0))return;(this.stale||this.data.time<this.lastTime)&&this.resync(),this.lastTime=this.data.time;const n=this.goal(),t=this.speed*e,s=L(n.point,this.point),i=W(s);this.point=i>t?z(this.point,V(s,t/i)):n.point;const r=this.q.length;for(let a=0;a<4;a++){const l=this.pose(this.q),c=this.jacobian(l),d=qn(c),f=Nn(c,d);for(let w=0;w<f.length;w++)f[w][w]=(f[w][w]??0)+Ce*Ce;const g=Q(l.axis,n.axis),m=W(g),b=[...L(this.point,l.point),...V(m>Le?V(g,Le/m):g,ue)],p=Pn(f,c.map((w,v)=>[...w,b[v]??0]));if(!p)break;const x=this.q.map((w,v)=>{const N=(this.high[v]??1)-(this.low[v]??0);return .3*(((this.low[v]??0)+(this.high[v]??0))/2-w)/N}),j=c.map(w=>w.reduce((v,N,S)=>v+N*(x[S]??0),0));for(let w=0;w<r;w++){const v=(d[w]??[]).reduce((y,A,E)=>y+A*u(p[E]??[],r),0);let N=x[w]??0;for(let y=0;y<6;y++)N-=u(p[y]??[],w)*(j[y]??0);const S=Math.max(-Fe,Math.min(Fe,v+N));this.q[w]=Math.min(this.high[w]??0,Math.max(this.low[w]??0,(this.q[w]??0)+S))}}for(let a=0;a<this.q.length;a++)this.outputs[a]=this.q[a]??0;this.manageGrasp(),this.markGoal()}dispose(){je.delete(this.name)}toLocal(e){return he(this.data.xmat,9*this.base,L(e,M(this.data.xpos,3*this.base)))}toWorld(e){return z(M(this.data.xpos,3*this.base),ee(this.data.xmat,9*this.base,e))}toLocalDirection(e){return he(this.data.xmat,9*this.base,e)}goal(){const e=this.sliders.get("x")?.value??0,n=this.sliders.get("y")?.value??0,t=this.sliders.get("z")?.value??0,s=(this.sliders.get("pitch")?.value??90)*ht,i=9*this.base,r=Math.atan2(n,e);return{point:z(M(this.data.xpos,3*this.base),ee(this.data.xmat,i,[e,n,t])),axis:ee(this.data.xmat,i,[Math.cos(s)*Math.cos(r),Math.cos(s)*Math.sin(r),-Math.sin(s)])}}actual(){return{point:M(this.data.site_xpos,3*this.site),axis:ce(this.data.site_xmat,9*this.site)}}findMarkers(e){const n=s=>ve(this.model,this.model.name_bodyadr,this.model.nbody,`${e}${s}`),t=["","_off"].map(s=>({bead:n(`ik_goal${s}`),tool:n(`ik_tool${s}`)}));return t.some(s=>s.bead<0||s.tool<0)?null:t}markGoal(){const e=this.markers;if(!e||this.link<0)return;const n=this.goal(),{point:t,axis:s}=this.error(),i=t>mt||s>pt?1:0,r=z(n.point,V(n.axis,-.035)),a=9*this.link,l=[0,1,2].map(p=>ce(this.data.xmat,a+p)),c=M(this.data.xpos,3*this.link),d=[0,0,1],f=[1,0,0],g=Q(Math.abs(n.axis[2]??0)<.9?d:f,n.axis),m=V(g,1/W(g)),b=[m,Q(n.axis,m),n.axis];e.forEach((p,x)=>{const j=x===i;this.hang(p.bead,j?n.point:Be,c,l),this.hang(p.tool,j?r:Be,c,l);const w=[0,0,0],v=b.flatMap((N,S)=>b.map((y,A)=>K(l[S]??w,b[A]??w)));We(xe(v,0),this.model.body_quat,4*p.tool)})}hang(e,n,t,s){const i=L(n,t);We(s.map(r=>K(r,i)),this.model.body_pos,3*e)}snapshot(){return{joints:this.names,target:Array.from(this.outputs),actual:this.addresses.map(e=>this.data.qpos[e]??0),low:this.low,high:this.high,command:ne.map(e=>this.sliders.get(e)?.value??0),goal:this.goal(),pose:this.actual(),error:this.error(),opening:this.opening(),held:this.holding}}actualRotation(){return Array.from({length:9},(e,n)=>u(this.data.site_xmat,9*this.site+n))}opening(){const e=u(this.model.jnt_range,2*this.gripper),n=u(this.model.jnt_range,2*this.gripper+1)-e;return n>0?(this.jaw()-e)/n:0}error(){const e=this.actual(),n=this.goal();return{point:W(L(e.point,n.point)),axis:Math.acos(Math.min(1,Math.max(-1,K(e.axis,n.axis))))}}remaining(){return W(L(this.goal().point,this.point))}body(e){const n=ve(this.model,this.model.name_bodyadr,this.model.nbody,e);return n<0?null:M(this.data.xpos,3*n)}jaw(){return this.data.qpos[this.model.jnt_qposadr[this.gripper]??0]??0}get held(){return this.holding}pose(e){return this.addresses.forEach((n,t)=>{this.scratch.qpos[n]=e[t]??0}),this.mujoco.mj_kinematics(this.model,this.scratch),this.mujoco.mj_comPos(this.model,this.scratch),{point:M(this.scratch.site_xpos,3*this.site),axis:ce(this.scratch.site_xmat,9*this.site)}}probeJacobian(){try{return this.jacp.fill(0),this.mujoco.mj_jacSite(this.model,this.scratch,this.jacp,this.jacr,this.site),this.jacp.some(e=>e!==0)}catch{return!1}}jacobian(e){const n=this.q.length,t=Array.from({length:6},()=>new Array(n).fill(0));if(this.jacobianWorks)return this.pose(this.q),this.mujoco.mj_jacSite(this.model,this.scratch,this.jacp,this.jacr,this.site),this.dofs.forEach((s,i)=>{for(let r=0;r<3;r++)t[r][i]=u(this.jacp,3*s+r),t[r+3][i]=ue*u(this.jacr,3*s+r)}),t;for(let s=0;s<n;s++){const i=this.q.slice(),r=(i[s]??0)+U<=(this.high[s]??0);i[s]=(i[s]??0)+(r?U:-U);const a=this.pose(i),l=r?1:-1,c=Q(e.axis,a.axis);for(let d=0;d<3;d++)t[d][s]=l*((a.point[d]??0)-(e.point[d]??0))/U,t[d+3][s]=ue*l*(c[d]??0)/U}return t}resync(){this.q=this.addresses.map(e=>this.data.qpos[e]??0),this.point=this.pose(this.q).point;for(let e=0;e<this.q.length;e++)this.outputs[e]=this.q[e]??0;this.holding=null,this.stale=!1}manageGrasp(){const e=this.jaw();if(this.holding===null){if(e>=this.closedBelow)return;const n=M(this.data.site_xpos,3*this.site),t=this.grasps.find(i=>{const r=z(M(this.data.xpos,3*i.body),ee(this.data.xmat,9*i.body,i.point));return W(L(r,n))<i.radius});if(!t)return;const s=11*t.equality;if(t.kind==="weld"){const i=L(M(this.data.xpos,3*t.body),M(this.data.xpos,3*this.jaws)),r=[0,0,0,...he(this.data.xmat,9*this.jaws,i)],a=xe(On(this.data.xmat,9*this.jaws,9*t.body),0);[...r,...a].forEach((l,c)=>{this.model.eq_data[s+c]=l})}else for(let i=0;i<3;i++)this.model.eq_data[s+i]=u(this.model.site_pos,3*this.site+i),this.model.eq_data[s+3+i]=t.point[i]??0;this.data.eq_active[t.equality]=1,this.holding=t.name}else if(e>this.openAbove){const n=this.grasps.find(t=>t.name===this.holding);n&&(this.data.eq_active[n.equality]=0),this.holding=null}}}function We(o,e,n){o.forEach((t,s)=>{e[n+s]=t})}const bt={commands:{RoboSim_ik:gt}},yt={1:"float32",2:"uint8",3:"int8",4:"uint16",5:"int16",6:"int32",7:"int64",8:"string",9:"bool",10:"float16",11:"float64"},He=1,Te=new TextDecoder;class Z{constructor(e){this.bytes=e}bytes;at=0;get done(){return this.at>=this.bytes.length}byte(){const e=this.bytes[this.at];if(e===void 0)throw new Error("文件在一个字段中间就结束了");return this.at+=1,e}varint(){let e=0;for(let n=0;;n+=7){const t=this.byte();if(e+=(t&127)*2**n,!(t&128))return e}}chunk(){const e=this.varint(),n=this.at+e;if(n>this.bytes.length)throw new Error("文件在一个字段中间就结束了");const t=this.bytes.subarray(this.at,n);return this.at=n,t}skip(e){if(e===0)this.varint();else if(e===1)this.fixed(8);else if(e===2)this.chunk();else if(e===5)this.fixed(4);else throw new Error("读不懂这个文件：不是 ONNX 模型")}fixed(e){if(this.at+e>this.bytes.length)throw new Error("文件在一个字段中间就结束了");this.at+=e}fields(e){for(;!this.done;){const n=this.varint();e(Math.floor(n/8),n%8,this)}}}function X(o,e){const n=[];return new Z(o).fields((t,s,i)=>{t===e&&s===2?n.push(i.chunk()):i.skip(s)}),n}function ze(o,e){let n="";return new Z(o).fields((t,s,i)=>{t===e&&s===2?n=Te.decode(i.chunk()):i.skip(s)}),n}function wt(o){let e=null;return new Z(o).fields((n,t,s)=>{n===1&&t===0?e=s.varint():n===2&&t===2?e=Te.decode(s.chunk()):s.skip(t)}),e}function vt(o){const e={elementType:0,dims:[]},n=X(o,1)[0];return new Z(n??new Uint8Array(0)).fields((t,s,i)=>{t===1&&s===0?e.elementType=i.varint():t===2&&s===2?e.dims=X(i.chunk(),1).map(wt):i.skip(s)}),e}function _t(o){const e={name:"",elementType:0,dims:[]};return new Z(o).fields((n,t,s)=>{n===1&&t===2?e.name=Te.decode(s.chunk()):n===2&&t===2?Object.assign(e,vt(s.chunk())):s.skip(t)}),e}function xt(o){const e=X(new Uint8Array(o),7)[0];if(!e)throw new Error("这个文件里没有计算图，不是 ONNX 模型");const n=new Set(X(e,5).map(s=>ze(s,1))),t=s=>X(e,s).filter(i=>!n.has(ze(i,1))).map(_t);return{inputs:t(11),outputs:t(12)}}const ke=o=>yt[o]??`类型 ${o}`,Se=o=>`[${o.map(e=>typeof e=="number"?e:e||"?").join(", ")}]`,te=o=>`${o.name||"（未命名）"}: ${ke(o.elementType)} ${Se(o.dims)}`;function jt(o,e){const n=o.some(s=>typeof s!="number"),t=o.map(s=>typeof s=="number"?s:1);return o.length>2?{ok:t.reduce((s,i)=>s*i,1)===e,open:n}:o.length<2||t[0]!==1?{ok:!1,open:n}:{ok:o[1]===e||typeof o[1]!="number",open:n}}function kt(o,e){const n=o.some(s=>typeof s!="number"),t=o.reduce((s,i)=>s*(typeof i=="number"?i:1),1);return{ok:n||t===e,open:n}}function St(o,e){const[n,...t]=o.inputs,[s]=o.outputs;let i=!1;return{problem:(()=>{if(!n)return"它没有声明输入";if(t.length)return`它要 ${o.inputs.length} 个输入（${o.inputs.map(c=>c.name).join("、")}），而策略位只有一个观测向量可给`;if(n.elementType!==He)return`它的输入是 ${ke(n.elementType)}，策略位给的是 float32`;const a=jt(n.dims,e.obs);if(i=a.open,!a.ok)return`它的输入是 ${Se(n.dims)}，放不下 ${e.obs} 维的观测`;if(!s)return"它没有声明输出";if(s.elementType!==He)return`它的输出是 ${ke(s.elementType)}，场景要的是 float32 的动作`;const l=kt(s.dims,e.act);return i||=l.open,l.ok?null:`它的输出是 ${Se(s.dims)}，不是 ${e.act} 个动作`})(),open:i}}class Et{element;text;retry;onRetry=null;constructor(e){this.element=document.createElement("div"),this.element.className="RoboSim-sim-status",this.element.hidden=!0,this.text=document.createElement("span"),this.text.className="RoboSim-sim-status-text",this.retry=document.createElement("button"),this.retry.type="button",this.retry.className="RoboSim-sim-retry",this.retry.textContent="重试",this.retry.hidden=!0,this.retry.addEventListener("click",()=>this.onRetry?.()),this.element.append(this.text,this.retry),e.append(this.element)}setRetry(e){this.onRetry=e}show(e){this.text.textContent=e,this.element.classList.remove("is-failed","is-notice"),this.retry.hidden=!0,this.element.hidden=!1}failed(e,n){this.text.textContent=`${e}。${n}`,this.element.classList.remove("is-notice"),this.element.classList.add("is-failed"),this.retry.hidden=this.onRetry===null,this.element.hidden=!1}notice(e,n=12e3){this.text.textContent=e,this.element.classList.remove("is-failed"),this.element.classList.add("is-notice"),this.retry.hidden=!0,this.element.hidden=!1,window.setTimeout(()=>{this.element.classList.contains("is-notice")&&this.text.textContent===e&&this.hide()},n)}hide(){this.element.hidden=!0}}const Tt=/\.(xml|json|txt|obj|mtl|yaml|yml)$/i,Mt=101010256,At=33639248;async function Rt(o){const e=new DataView(o),n=o.byteLength-22;let t=-1;for(let l=n;l>=Math.max(0,n-65535);l--)if(e.getUint32(l,!0)===Mt){t=l;break}if(t<0)throw new Error("不是 mjz（zip）文件：找不到文件目录");const s=e.getUint16(t+10,!0);let i=e.getUint32(t+16,!0);const r=new TextDecoder,a={};for(let l=0;l<s;l++){if(e.getUint32(i,!0)!==At)throw new Error("mjz 的文件目录读不懂");const c=e.getUint16(i+10,!0),d=e.getUint32(i+20,!0),f=e.getUint16(i+28,!0),g=e.getUint16(i+30,!0),m=e.getUint16(i+32,!0),b=e.getUint32(i+42,!0),p=r.decode(new Uint8Array(o,i+46,f));if(i+=46+f+g+m,!Tt.test(p))continue;const x=b+30+e.getUint16(b+26,!0)+e.getUint16(b+28,!0),j=o.slice(x,x+d);a[p]=r.decode(c===0?j:await $t(j))}return a}async function $t(o){const e=new Blob([o]).stream().pipeThrough(new DecompressionStream("deflate-raw"));return new Response(e).arrayBuffer()}const J=.2,se=10,Ve=24,Ot=40,It=.01,Nt=.1,qt=.05,Ue=.5,Pt=.001,Dt=.01,Lt=1,Ct=1,Ft=180/Math.PI,Je=["success","failure","give_up"];class $ extends Error{}const P=o=>Math.round(o*1e5)/1e5,fe=o=>o.map(P);function Ge(o,e,n,t,s){if(o[e]===void 0||o[e]===null)return n;const i=Number(o[e]);if(!Number.isInteger(i)||i<t||i>s)throw new $(`${e} 应是 ${t}–${s} 的整数`);return i}function Ke(o,e,n){if(o[e]===void 0||o[e]===null)return n;const t=Number(o[e]);if(!(t>0))throw new $(`${e} 应是正数`);return t}function Bt(o,e){const n=Array.isArray(o)?o.map(Number):[];if(n.length!==6||n.some(t=>!Number.isFinite(t)))throw new $(`${e} 应写成 [x, y, z, roll, pitch, yaw]：世界坐标下的米与弧度`);return{position:[n[0]??0,n[1]??0,n[2]??0],angles:[n[3]??0,n[4]??0,n[5]??0]}}class Wt{constructor(e){this.context=e}context;claim=null;claimEpisode=-1;queue=Promise.resolve();generation=0;submit(e){const n=this.queue.then(()=>this.execute(e,this.generation));return this.queue=n.catch(()=>{}),n}abort(){this.generation+=1,this.claim=null}async execute(e,n){const t=performance.now(),s=t+this.timeoutOf(e.timeout_s),i={generation:n,until:s};try{return await this.perform(e,i,t)}catch(r){if(!(r instanceof $))throw r;return this.failed(r.message,"planning_rejected",t)}}failed(e,n,t){return{call_ok:!1,error:e,state:this.state(),feedback:{stop_reason:n,no_execution:!0,step_s:J},remaining_steps:this.remainingSteps(),elapsed_ms:Math.round(performance.now()-t)}}async perform(e,n,t){const s=this.context.episode();this.claimEpisode!==s.number&&(this.claimEpisode=s.number,this.claim=null);const i=e.name==="move"?await this.move(e.arguments,n):e.name==="hold"?await this.hold(e.arguments,n):e.name==="capture_scene"?await this.capture(e.arguments):e.name==="finish"?this.finish(e.arguments):null;if(!i)throw new $(`这个场景没有工具「${e.name}」`);const r=this.context.episode(),a=r.previous,l=r.endedBy!==null;return{call_ok:!0,error:null,state:i.feedback.stop_reason==="native_end"?{...this.state(),episode:s.number,ended:!0,terminated_by:r.endedBy??a?.term??null,native_steps:l?r.steps:a?.steps??0,...a?.episode===s.number&&r.serial!==s.serial?{next_episode_started:Math.max(r.number,s.number+1)}:{}}:this.state(),...i,remaining_steps:i.feedback.stop_reason==="native_end"?0:this.remainingSteps(),elapsed_ms:Math.round(performance.now()-t)}}timeoutOf(e){return Number.isFinite(e)&&e>0?e*1e3:3e4}async move(e,n){if(!Array.isArray(e.targets)||e.targets.length===0)throw new $("move 需要 targets，至少一个");const t=Ge(e,"max_steps",Ve,1,Ve),s=Ke(e,"position_tolerance_m",It),i=Ke(e,"orientation_tolerance_rad",Nt),r=e.targets.map((y,A)=>this.plan(y,A));this.needsMotion();for(const y of r){const A=y.arm.toLocal(y.sent),E=[["x",A[0]??0],["y",A[1]??0],["z",A[2]??0],["pitch",this.pitchOf(y)]];for(const[O,H]of E)this.context.setCommand(`${this.commandOf(y)}:${O}`,H);y.opening!==null&&this.context.setCommand(y.gripper,y.opening)}const a=this.context.episode(),l=a.steps+t*se;let c=1/0,d=a.steps,f=1/0,g=a.steps,m="requested_step_budget";const b=()=>r.map(y=>this.arrival(y,s,i));let p=b();for(;;){const y=this.context.episode();if(y.serial!==a.serial||y.endedBy!==null){y.endedBy!==null&&(p=b()),this.context.pause(),m="native_end";break}if(!y.running){m="paused";break}if(n.generation!==this.generation){m="aborted";break}p=b();const A=Math.max(...p.map(O=>O.position_error_m)),E=Math.max(...p.map(O=>O.orientation_error_rad));if(A<c-Pt&&(c=A,d=y.steps),E<f-Dt&&(f=E,g=y.steps),p.every(O=>O.pose_reached&&O.opening!=="pending")){m="pose_reached";break}if(Math.min(y.steps-d,y.steps-g)>=Lt/y.controlDt){m="stalled";break}if(y.steps>=l)break;if(performance.now()>n.until){m="call_timeout";break}await this.context.nextFrame()}const x=this.context.episode(),j=p.every(y=>y.pose_reached),w=r.some(y=>y.opening!==null),v=p.every(y=>y.opening!=="pending"),N=Math.min(t,Math.max(0,Math.ceil((x.steps-a.steps)/se))),S={};return r.forEach((y,A)=>{const E=p[A];if(!E)return;const O=y.arm.opening();S[y.name]={pose_reached:E.pose_reached,actual_pose:[...y.arm.actual().point.map(P),...Ne(y.arm.actualRotation(),0).map(P)],target_position:fe(y.position),execution_target_position:fe(y.sent),position_error_m:E.position_error_m,orientation_error_rad:E.orientation_error_rad,position_tolerance_m:s,orientation_tolerance_rad:i,opening_reached:E.opening==="not_requested"?null:E.opening!=="pending",opening_status:E.opening,actual_gripper:P(O),target_gripper:y.opening,gripper_command_submitted:y.opening!==null,held:y.arm.held}}),{feedback:{step_s:J,stop_reason:m,pose_reached:j,targets_reached:j&&(w?v:null),steps_executed:N,executed_native_steps:x.steps-a.steps,no_execution:!1,arms:S}}}needsMotion(){const e=this.context.episode();if(e.endedBy!==null)throw new $(`这一回合已由「${e.endedBy}」结束：要先重置，才能再动`);if(!e.running)throw new $("仿真是暂停的：要先让它继续，才能再动")}plan(e,n){const t=`targets[${n}]`;if(!e||typeof e!="object")throw new $(`${t} 应是一个对象`);const s=e,i=String(s.arm),r=this.context.rua?.arms[i];if(!r||r.kind!=="ik"||!r.gripper)throw new $(`没有名为「${i}」的机械臂`);const a=this.context.arm(r.command);if(s.gripper_opening_m!==void 0)throw new $("这个场景的夹爪没有标定开口距离：请用 0–1 的归一化开度 gripper");let l=null;if(s.gripper!==void 0&&s.gripper!==null&&(l=Number(s.gripper),!(l>=0&&l<=1)))throw new $(`${t}.gripper 应是 0–1 的开度，0 为合上`);const{position:c,angles:d}=Bt(s.pose,`${t}.pose`),f=a.toLocal(c),g=[0,1,2].map(b=>{const[p,x]=this.context.limits(`${r.command}:${["x","y","z"][b]??""}`);return Math.min(x,Math.max(p,f[b]??0))}),m={name:i,arm:a,gripper:r.gripper,position:c,axis:In(d),opening:l,sent:g};return m.sent=a.toWorld(g),m}pitchOf(e){const[n,t]=this.context.limits(`${this.commandOf(e)}:pitch`),s=e.arm.toLocal(e.sent),i=Math.atan2(s[1]??0,s[0]??0),[r,a,l]=e.arm.toLocalDirection(e.axis),c=(r??0)*Math.cos(i)+(a??0)*Math.sin(i);return Math.min(t,Math.max(n,Math.atan2(-(l??0),c)*Ft))}commandOf(e){return String(this.context.rua?.arms[e.name]?.command)}arrival(e,n,t){const s=e.arm.actual(),i=W(L(s.point,e.position)),r=Math.acos(Math.min(1,Math.max(-1,K(s.axis,e.axis)))),a=i<=n&&r<=t,l=e.arm.opening(),c=e.opening!==null&&e.opening<Ue&&l<Ue&&e.arm.held!==null,d=e.opening===null?"not_requested":c?"holding":Math.abs(l-e.opening)<=qt?"reached":"pending";return{pose_reached:a,position_error_m:P(i),orientation_error_rad:P(r),opening:d}}async hold(e,n){const t=Ge(e,"steps",1,1,Ot);this.needsMotion();const s=this.context.episode(),i=s.steps+t*se;let r="requested_step_budget";for(;;){const l=this.context.episode();if(l.serial!==s.serial||l.endedBy!==null){this.context.pause(),r="native_end";break}if(!l.running){r="paused";break}if(n.generation!==this.generation){r="aborted";break}if(l.steps>=i)break;if(performance.now()>n.until){r="call_timeout";break}await this.context.nextFrame()}const a=this.context.episode();return{feedback:{step_s:J,stop_reason:r,steps_executed:Math.min(t,Math.max(0,Math.ceil((a.steps-s.steps)/se))),executed_native_steps:a.steps-s.steps,no_execution:!1,commands_submitted:!1}}}async capture(e){const n=e.cameras;if(Array.isArray(n)&&n.length>0&&!n.includes("viewport"))throw new $("这个场景只有 viewport 一个视角");return{feedback:{cameras:[{name:"viewport",image:await this.context.capture()}]}}}finish(e){const n=String(e.status);if(!Je.includes(n))throw new $(`status 应是 ${Je.join("、")} 之一`);const t=typeof e.summary=="string"?e.summary.trim():"";if(!t)throw new $("finish 需要 summary：用一句话说明做到了什么、凭什么判断");const s=this.context.episode(),i=s.previous,r=i&&i.episode===s.number-1&&s.steps<=Ct?i.episode:s.number;return this.claim={episode:r,status:n,summary:t},{feedback:{status:n,summary:t,episode:r,task_success:null}}}state(){const e=this.context.episode(),n={};for(const[t,s]of Object.entries(this.context.rua?.arms??{})){if(s.kind!=="ik"||!s.gripper)continue;const i=this.context.arm(s.command);n[t]={pose:[...i.actual().point.map(P),...Ne(i.actualRotation(),0).map(P)],gripper:P(i.opening()),gripper_command:P(this.context.current(s.gripper)),held:i.held}}return{episode:e.number,native_steps:e.steps,ended:e.endedBy!==null,terminated_by:e.endedBy,step_s:J,arms:n,objects:Object.fromEntries(Object.entries(this.context.objects()).map(([t,s])=>[t,fe(s)]))}}remainingSteps(){const e=this.context.episode();return e.lengthS===null?null:Math.max(0,Math.round((e.lengthS-e.steps*e.controlDt)/J))}}const Ht=100;class k extends Error{constructor(e,n,t){super(n),this.code=e,this.fix=t,this.name="SimHostError"}code;fix}const zt=o=>e=>async()=>{const n=await fetch(new URL(e,o),{cache:"no-cache"});if(!n.ok)throw new Error(`场景文件读取失败：${e}（HTTP ${n.status}）`);return n.arrayBuffer()},Xe=o=>[...o.values()].at(-1),ge=(o,e,n)=>Math.min(n,Math.max(e,o)),Ye={observations:{...de.observations,...pe.observations},terminations:{...de.terminations,...pe.terminations},events:{...de.events,...pe.events},commands:{...bt.commands}},Ze=o=>!!o&&"script"in o;function B(o){return o instanceof Error?o.message:String(o)}function Vt(o){return Array.isArray(o)?o.filter(e=>typeof e=="string"):[]}function Y(o,e){if(Array.isArray(o))return o.some(t=>Y(t,e));if(!o||typeof o!="object")return!1;const n=o;return n.name===e||Object.values(n).some(t=>Y(t,e))}const hn="robosim";function Ut(o){const e=o?.config.observations;if(!o||!e||!("actor"in e)||Y(e,"RoboSim_joint_state"))return o;const n=Object.keys(o.config.commands??{}),t={name:"RoboSim_joint_state"};n.length===1&&(t.command=n[0]);const s=Object.values(o.config.actions??{}).flatMap(i=>{const r=i?.actuator_names;return Array.isArray(r)?r.filter(a=>typeof a=="string"):[]});return s.length>0&&(t.joints=s),{...o,config:{...o.config,observations:{...e,[hn]:[t]}}}}const mn=o=>un(o).map(e=>e.slice(e.lastIndexOf("/")+1)),pn=o=>o?.config.observations?.[hn]?.[0],Jt={lin_vel_x:"前进速度",lin_vel_y:"平移速度",ang_vel_z:"转向角速度"};function Gt(o){const e=mn(o).flatMap(i=>[`${i} 位置`,`${i} 速度`]),n=pn(o)?.command,s=(typeof n=="string"?o.config.commands?.[n]??null:null)?.ui?.inputs;for(const i of Array.isArray(s)?s:[]){const{name:r,label:a,type:l}=i??{};(l==="slider"||l==="checkbox")&&r&&e.push(Jt[r]??a??r)}return e}function Ee(o){return o?.config.policy_joint_names??[]}function un(o){const e=Object.values(o?.config.observations??{});for(const n of e){const t=Array.isArray(n)?n:n?.components??[];for(const s of t){const i=s;if(i?.name==="RoboSim_joint_state"&&Array.isArray(i.joints)){const r=i.joints.filter(a=>typeof a=="string");if(r.length>0)return r}}}return Ee(o)}class Kt{constructor(e,n,t,s={}){this.viewport=e,this.transport=n,this.engineVersion=t,this.status=new Et(e),this.status.setRetry(()=>{this.lastLoad&&this.handle(this.lastLoad,"app")}),this.tools=new Wt(this.toolContext()),this.internals=new Xn(e,()=>this.internalsView(),()=>this.readSceneFiles(),i=>this.transport.emitToPage({type:"internals",open:i})),s.internalsButton===!1&&this.internals.hideButton(),window.addEventListener("keydown",this.onKeyDown),window.addEventListener("keyup",this.onKeyUp),window.addEventListener("blur",this.releaseAll),document.addEventListener("visibilitychange",this.onVisibility),requestAnimationFrame(this.loop)}viewport;transport;engineVersion;engine=null;loaded=null;meta=null;controlDt=0;resetReporting="engine";lastLoad=null;commandDefaults=new Map;commandLimits=new Map;actionNames=[];gated=new Map;base=new Map;held=new Map;keyed=new Set;pulse=null;pushSign=-1;demo=null;script=null;lastFrameAt=0;tools;observedBodies=[];episodeLengthS=null;lastEnd=null;frames=0;fpsAt=0;fps=0;realTimeAt=0;realTimeTick=0;realTimeFactor=0;lastStateAt=0;loading=!1;engineError=null;lastMdpEpisode=-1;lastEpisodeTime=0;activitySeen=[];reportedEnds=new Set;frameHooks=new Set;queue=Promise.resolve();status;internals;model=null;sceneFiles=null;showInternals(e){e?this.internals.show():this.internals.hide()}internalsView(){const e=this.engine,n=e?.getState(),t=this.episodeFrame(),s=this.loaded?.info,i=s?.contract??{},r=new Map((s?.terminations??[]).map(d=>[d.name,d.label])),a=n?.mdp.frozenBy?.term,l={running:n?.phase==="running",heldBy:a?r.get(a)??this.meta?.terminations[a]??a:null,episode:T.current?.episode??n?.mdp.episode??0,step:this.episodeSteps(),time:e?this.episodeTime():0,controlDt:this.controlDt,fps:this.fps,realTimeFactor:this.realTimeFactor,policy:s?.policy_role==="policy"?s.policy_name??s.policy_id:null,obs:{names:Vt(i.obs_order),values:t?[...t.obs,...R.rest]:[]},action:{names:this.actionNames,values:t?.action??[]},commands:e&&n?this.commandInfos(n):[],terminations:(n?.mdp.terminations??[]).map(d=>({name:d.name,label:r.get(d.name)??this.meta?.terminations[d.name]??d.name,active:d.active,timeOut:d.timeOut}))},c=this.meta;return{scene:c&&s?{key:s.scene_key,id:c.id,name:c.name,description:c.description,robot:c.robot,policy:{id:s.policy_id,name:s.policy_name,role:s.policy_role,action:typeof i.action=="string"?i.action:""},simplifications:c.simplifications,reset:c.reset}:null,loop:l,arms:Object.entries(c?.rua?.arms??{}).flatMap(([d,f])=>f.kind==="ik"?[{name:d,arm:this.armTerm(f.command).snapshot(),gripper:f.gripper??null}]:[])}}readSceneFiles(){if(!this.sceneFiles){const e=this.model;this.sceneFiles=(async()=>{if(!e)return[];const n=typeof e=="function"?await e():e,t=[{name:"场景的定义（RoboSim.json 里这个场景的部分）",text:JSON.stringify(this.meta,null,2)}];for(const[s,i]of Object.entries(await Rt(n)))t.push({name:s,text:i});return t})()}return this.sceneFiles}toolContext(){const e=this;return{get rua(){return e.meta?.rua??null},arm:n=>this.armTerm(n),limits:n=>this.commandLimits.get(n)??[-1/0,1/0],current:n=>this.base.get(n)??this.commandDefaults.get(n)??0,setCommand:(n,t)=>this.setCommand(n,t),nextFrame:()=>new Promise(n=>{const t=()=>{this.frameHooks.delete(t),n()};this.frameHooks.add(t)}),episode:()=>{const n=this.needEngine().getState().mdp;return{number:T.current?.episode??n.episode,serial:n.episode,steps:this.episodeSteps(),controlDt:this.controlDt,lengthS:this.episodeLengthS,endedBy:n.frozenBy?.term??null,running:this.engine?.getState().phase==="running",previous:this.lastEnd}},objects:()=>{const n=Object.values(this.meta?.rua?.arms??{}).find(s=>s.kind==="ik");if(!n)return{};const t=this.armTerm(n.command);return Object.fromEntries(this.observedBodies.flatMap(s=>{const i=t.body(s);return i?[[s,i]]:[]}))},pause:()=>this.needEngine().pause(),capture:async()=>Qe(await this.needEngine().captureThumbnail({maxDim:640,quality:.8}))}}get info(){return this.loaded?.info??null}get sceneMeta(){return this.meta}handle(e,n){const t=i=>{const r={...i,request_id:e.request_id};n==="backend"?this.transport.emit(r):this.transport.emitToPage(r)};if(e.type==="tool_call"){this.tools.submit(e).then(i=>t({type:"tool_result",call_id:e.call_id,session_id:e.session_id,source:"sim",...i})).catch(i=>this.report(i,t));return}const s=this.queue.then(()=>this.dispatch(e,t));this.queue=s.catch(()=>{}),s.catch(i=>this.report(i,t))}report(e,n){if(e instanceof k){n({type:"error",code:e.code,reason:e.message,fix:e.fix});return}console.error("[sim-host]",e),n({type:"error",code:"internal",reason:`仿真端出了错：${B(e)}`})}async dispatch(e,n){switch(e.type){case"registered":return;case"hello":return n(this.ready());case"ping":return n({type:"pong",nonce:e.nonce});case"load":return this.load(e);case"internals":return this.showInternals(e.open);case"thumbnail":{this.needScene();const s=await this.needEngine().captureThumbnail({maxDim:480,quality:.8});return n({type:"thumbnail",data_url:await Qe(s)})}}this.needScene();const t=this.needEngine();switch(e.type){case"command":return this.setCommand(e.command,e.value);case"play":return this.play();case"pause":return t.pause();case"reset":return this.nextEpisode();case"push":return this.push();case"demo":return this.setDemo(e.enabled);default:return n({type:"error",code:"unsupported_message",reason:`仿真端还不认识这种消息：${String(e.type)}`})}}ready(){return{type:"ready",engine:{name:"mjswan",version:this.engineVersion}}}announceBackend(e){this.transport.emitToPage({type:"backend",connected:e})}notice(e){this.status.notice(e)}register(){if(!this.loaded)return!1;const e=this.meta;return this.transport.sendToBackend({type:"register",scene_key:this.loaded.info.scene_key,build_id:this.loaded.info.build_id,tools:[...this.loaded.info.features.includes("rua_move")?["move"]:[],"hold","capture_scene","finish"],features:this.loaded.info.features,controls:(e?.controls??[]).map(n=>({command:n.command,label:n.label}))})}async load(e){this.lastLoad=e,this.loading=!0;try{await this.loadScene(e)}catch(n){throw e.policy_file&&this.lastLoad===e&&(this.lastLoad={...e,policy_file:void 0}),n}finally{this.loading=!1}}async loadScene(e){this.tools.abort();const n=`${(e.base_path??`./sim/${e.build_id}/`).replace(/\/+$/,"")}/`;G.seed(e.seed??Number.NaN);const[t,s]=await Promise.all([we(`${n}manifest.json`,"场景包的 manifest.json"),we(`${n}RoboSim.json`,"场景包的 RoboSim.json").catch(()=>null)]),i=(await _n()).parseManifest(t,zt(new URL(n,window.location.href).href)),r=e.project_id?this.pick(i.projects,e.project_id,"工程"):i.projects[0];if(!r)throw new k("empty_build","这个场景包里没有工程");const a=e.scene_id?this.pick(r.scenes,e.scene_id,"场景"):r.scenes[0];if(!a)throw new k("empty_project",`工程「${r.name}」里没有场景`);const l=Zt(s,r.id,a.id),c=e.policy_id===void 0?l?.default_policy??null:e.policy_id,d=c?this.pick(a.policies,c,"策略"):null,f=d?l?.policies.find(_=>_.id===d.id):void 0,g=d?f?.role??"policy":null,m=l?.name??a.name,b=f?.name??d?.name??null,p=await a.buildScene();p.plugins={...p.plugins,...Ye};const x=d?Ut(await(async()=>{const _=await d.build();return{..._,plugins:{..._.plugins,...Ye}}})()):null,j={...f?.contract??{}};let w=e.policy_file?this.ownPolicy(e.policy_file,x,j,m,b):null,v=w?.input??x;p.policy=v,this.model=p.model,this.sceneFiles=null,this.internals.sceneChanged();const N=Object.values(v?.config.terminations??{}).map(_=>Number(_.episode_length_s)).filter(_=>_>0);this.episodeLengthS=N.length>0?Math.min(...N):null,this.lastEnd=null,this.observedBodies=Object.values(v?.config.observations??{}).flatMap(_=>(Array.isArray(_)?_:_?.components??[]).flatMap(gn=>{const le=gn;return le?.name==="RoboSim_body_state"&&Array.isArray(le.bodies)?le.bodies.filter(bn=>typeof bn=="string"):[]}));const S=await this.ensureEngine();this.controlDt=p.controlDt??0,T.controlDt=this.controlDt,T.current=null,T.lastClosed=null,this.reportedEnds.clear();const y=this.loaded!==null&&this.loaded.baseUrl===n&&this.loaded.projectId===r.id&&this.loaded.sceneId===a.id,A=y&&S.getState().mdp.frozenBy!=null;this.status.show(`正在加载「${m}」…`);let E=null;try{y?await S.setPolicy(v):await S.loadScene(p)}catch(_){if(!w)throw this.loadFailed(m,_);E=new k("own_policy_failed",`「${w.shown.name}」放上了「${m}」的策略位，引擎却没能运行它：${B(_)}`,"文件声明的输入输出是对的，问题在计算图里面。场景已经放回自己的策略在跑；换一个导出的文件再试。"),v=x,p.policy=v,this.status.show(`「${w.shown.name}」没能运行，正在放回「${m}」自己的策略…`),w=null;try{y?await S.setPolicy(v):await S.loadScene(p)}catch(Oe){throw this.loadFailed(m,Oe)}}this.meta=l,this.resetReporting=Y(v?.config.events,"RoboSim_reset_joints")?"event":"engine",this.readCommands(v,S.getState()),this.base.clear(),this.held.clear(),this.pulse=null,this.demo=null,this.script=null,this.keyed.clear();for(const _ of l?.controls??[])(_.jog||_.toggle)&&this.keyed.add(_.command);(!y||A)&&S.play(),this.hideRays(v);const O=S.getState();this.actionNames=this.meta?.record?.action_names??[],v&&pn(v)&&(j.obs_order=Gt(v),this.actionNames=mn(v));const H=w?.shown??null,$e={scene_key:`${e.build_id}:${r.id}:${a.id}`,build_id:e.build_id,project_id:r.id,scene_id:a.id,policy_id:d?.id??null,policy_name:H?`本地 · ${H.name}`:b,policy_role:g,policy_file:H,features:this.features(v,O),contract:j,obs_dim:typeof j.obs_dim=="number"?j.obs_dim:null,act_dim:typeof v?.config.policy_num_actions=="number"?v.config.policy_num_actions:Ee(v).length,control_hz:this.controlDt>0?Math.round(1/this.controlDt):0,backend:"wasm",joint_names:un(v),commands:this.commandInfos(O),terminations:O.mdp.terminations.map(_=>({name:_.name,label:l?.terminations[_.name]??_.name})),reset_summary:l?.reset?.summary??null};this.loaded={baseUrl:n,projectId:r.id,sceneId:a.id,info:$e};const ae=S.getState().mdp;if(this.lastMdpEpisode=ae.episode,this.resetReporting==="engine"&&T.noteReset([]),this.lastEpisodeTime=ae.time,this.activitySeen=ae.activity.map(be),this.engineError=S.getState().error?.message??null,this.status.hide(),this.transport.emit({type:"loaded",...$e}),this.register(),E)throw E}loadFailed(e,n){return this.engineError=this.engine?.getState().error?.message??null,this.status.failed(`「${e}」没能加载`,B(n)),new k("load_failed",`场景「${e}」没能加载：${B(n)}`,"打开浏览器控制台看完整报错；确认场景包完整，或换一个场景。")}ownPolicy(e,n,t,s,i){if(!n)throw new k("no_policy_slot",`「${s}」这时没有策略在跑，没有位置放「${e.name}」`,"先从策略菜单给场景选一个策略，再把你的模型换到它的位置上。");const r=e.bytes;if(!r||typeof r.byteLength!="number")throw new k("not_onnx",`「${e.name}」没有带来文件的内容`,"重新选一次这个文件。");let a;try{a=xt(r)}catch(f){throw new k("not_onnx",`「${e.name}」读不出模型：${B(f)}`,"这里要的是训练脚本导出的 .onnx 文件。确认没有选错文件，文件也是完整的。")}const l=t.obs_dim;if(typeof l!="number")throw new k("policy_mismatch",`「${s}」的策略位没有写明观测有多少维，没法核对「${e.name}」放不放得下`,"这是场景包缺了一项：RoboSim.json 里这个策略的 contract 要写上 obs_dim 和 act_dim。");const c=typeof n.config.policy_num_actions=="number"?n.config.policy_num_actions:Ee(n).length,d=St(a,{obs:l,act:c});if(d.problem)throw new k("policy_mismatch",`「${e.name}」放不进「${s}」的策略位：${d.problem}。`,`这个位置要的是：一个 float32 的输入，形状 [1, ${l}]，也就是 ${l} 维观测；第一个输出 ${c} 个数，也就是动作。这个文件声明的是：${a.inputs.map(te).join("；")||"没有输入"} → ${a.outputs.map(te).join("；")||"没有输出"}。`);return{input:{...n,onnx:r},shown:{name:e.name,size:r.byteLength,replaces:i,signature:{inputs:a.inputs.map(te),outputs:a.outputs.map(te)},open:d.open}}}hideRays(e){const n=e?.config.debug_vis;for(const[t,s]of Object.entries(n?.sensors??{}))s?.kind==="raycast"&&this.engine?.debugVis.set(`sensor:${t}`,!1)}async ensureEngine(){if(this.engine)return this.engine;this.status.show("正在启动仿真引擎…");try{const e=await vn();this.engine=await e.createEngine(this.viewport)}catch(e){throw this.status.failed("仿真引擎没能启动",B(e)),new k("engine_unavailable",`仿真引擎没能启动：${B(e)}`,"需要支持 WebGL 2 的浏览器（较新的 Chrome、Edge 或 Firefox），并且能访问 /vendor/mjswan/ 下的引擎文件。")}return this.engine.subscribe(e=>{e.error&&!this.loading&&e.error.message!==this.engineError&&(this.engineError=e.error.message,this.status.failed("仿真出错",e.error.message))}),this.engine}needEngine(){if(!this.engine)throw new k("no_engine","仿真引擎还没启动");return this.engine}needScene(){if(!this.loaded)throw new k("no_scene","还没有加载场景");return this.loaded}pick(e,n,t){const s=e.find(i=>i.id===n);if(!s){const i=e.map(r=>r.id);throw new k("not_found",`没有这个${t}：${n}`,`可选：${i.join("、")||"无"}`)}return s}readCommands(e,n){this.commandDefaults.clear(),this.commandLimits.clear(),this.gated.clear();const t=e?.config.commands??{};for(const s of n.commands){if(s.type!=="slider"&&s.type!=="checkbox")continue;const i=Yt(t,s.group,s.id.slice(s.group.length+1));if(this.commandDefaults.set(s.id,i?.default??0),this.commandLimits.set(s.id,[s.min??-1/0,s.max??1/0]),s.enabledWhen){const r=`${s.group}:${s.enabledWhen}`;this.gated.set(r,[...this.gated.get(r)??[],s.id])}}}setCommand(e,n){if(!Number.isFinite(n))throw new k("bad_value",`指令 ${e} 的值不是数字：${String(n)}`);if(!this.commandDefaults.has(e)){const i=[...this.commandDefaults.keys()];throw new k("unknown_command",`这个场景没有指令项 ${e}`,`可设置：${i.join("、")||"无"}`)}const[t,s]=this.commandLimits.get(e)??[-1/0,1/0];this.base.set(e,ge(n,t,s))}resolveCommand(e,n){const t=this.held.get(e),s=t?.size?Xe(t):void 0;return s&&!s.jog?s.value:this.pulse&&this.pulse.command===e&&n<this.pulse.until?this.pulse.value:this.base.get(e)??this.commandDefaults.get(e)??0}jog(e){if(e>0)for(const[n,t]of this.held){const s=t.size?Xe(t):void 0;if(!s?.jog)continue;const[i,r]=this.commandLimits.get(n)??[-1/0,1/0],a=this.base.get(n)??this.commandDefaults.get(n)??0;this.base.set(n,ge(a+s.jog.rate*e,i,r))}}applyCommands(e){const n=this.needEngine(),t=n.getState().commandValues;for(const s of this.commandDefaults.keys()){let i=this.resolveCommand(s,e);(this.gated.get(s)??[]).some(r=>this.isHeld(r))&&(i=1),t[s]!==i&&n.commands.set(s,i)}}isHeld(e){return(this.held.get(e)?.size??0)>0}push(){const e=this.meta?.push;if(!e)throw new k("no_push","这个场景没有声明扰动方式，所以没有「推一下」");this.pushSign=e.direction==="alternate"?-this.pushSign:1,this.pulse={command:e.command,value:e.value*this.pushSign,until:performance.now()+e.hold_s*1e3}}setDemo(e){const n=this.meta?.demo;if(e&&!n)throw new k("no_demo","这个场景没有自带演示脚本");if(Ze(n))return this.setTaskDemo(e,n);this.demo=e&&n?{nextAt:performance.now()+n.interval_s*1e3,index:0}:null,n&&this.base.delete(n.command)}setTaskDemo(e,n){const t=e?yn[n.script]:void 0;if(e&&!t)throw new k("unknown_script",`仿真端没有演示脚本「${n.script}」`);const s=()=>R.tick*this.controlDt;this.script=t?new wn(t,this.scriptArms(),s):null,t&&this.nextEpisode()}scriptArms(){const e={};for(const[n,t]of Object.entries(this.meta?.rua?.arms??{})){if(t.kind!=="ik"||!t.gripper)continue;const{command:s,gripper:i}=t;e[n]={aim:([r,a,l],c)=>{for(const[d,f]of[["x",r],["y",a],["z",l],["pitch",c]])this.setCommand(`${s}:${d}`,f)},toBase:r=>this.armTerm(s).toLocal(r),body:r=>{const a=this.armTerm(s),l=a.body(r);return l?a.toLocal(l):null},grip:r=>this.setCommand(i,r)}}return e}armTerm(e){const n=je.get(e);if(!n)throw new k("no_ik",`场景要求逆运动学指令项「${e}」，引擎里却没有它`);return n}runDemo(e){const n=this.meta?.demo;if(!n||Ze(n)||!this.demo||e<this.demo.nextAt)return;const t=n.values[this.demo.index%Math.max(n.values.length,1)];t!==void 0&&this.base.set(n.command,t),this.demo.index+=1,this.demo.nextAt=e+n.interval_s*1e3}onKeyDown=e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(e.code==="KeyI"&&!this.meta?.controls.some(t=>t.key==="KeyI")){e.repeat||this.internals.toggle();return}if(e.code==="KeyR"&&!this.meta?.controls.some(t=>t.key==="KeyR")){e.preventDefault(),this.meta&&!e.repeat&&this.nextEpisode();return}if(!this.meta)return;const n=this.meta.controls.find(t=>t.key===e.code);if(n&&(e.preventDefault(),!e.repeat)){if(n.toggle)this.toggle(n);else{let t=this.held.get(n.command);if(t||this.held.set(n.command,t=new Map),t.has(e.code))return;t.set(e.code,n)}this.transport.emitToPage({type:"input"})}};toggle(e){const n=e.toggle?.values??[];if(n.length===0)return;const t=this.base.get(e.command)??this.commandDefaults.get(e.command)??0,s=n.reduce((l,c)=>Math.abs(c-t)<Math.abs(l-t)?c:l),[i,r]=this.commandLimits.get(e.command)??[-1/0,1/0],a=n[(n.indexOf(s)+1)%n.length]??t;this.base.set(e.command,ge(a,i,r))}onKeyUp=e=>{for(const n of this.held.values())n.delete(e.code)};releaseAll=()=>{this.held.clear()};onVisibility=()=>{document.hidden&&this.releaseAll()};loop=e=>{requestAnimationFrame(this.loop),this.frames+=1,e-this.fpsAt>=1e3&&(this.fps=this.frames*1e3/(e-this.fpsAt),this.frames=0,this.fpsAt=e);for(const t of this.frameHooks)t(e);this.internals.tick(e);const n=Math.min(100,e-this.lastFrameAt)/1e3;this.lastFrameAt=e,!(!this.engine||this.loading)&&(this.advanceScript(),this.jog(n),this.applyCommands(e),this.runDemo(e),this.watchEpisodes(),this.measureRealTime(e),e-this.lastStateAt>=Ht&&(this.lastStateAt=e,this.emitState()))};advanceScript(){if(this.script)try{this.script.advance()}catch(e){this.script=null,console.error("[sim-host] the demonstration stopped:",e),this.transport.emit({type:"error",code:"script_failed",reason:`演示中断了：${B(e)}`,fix:"重新开始演示；若仍中断，打开浏览器控制台看完整报错。"})}}measureRealTime(e){if(this.controlDt<=0||e-this.realTimeAt<1e3)return;const n=(R.tick-this.realTimeTick)*this.controlDt;this.realTimeFactor=n*1e3/(e-this.realTimeAt),this.realTimeTick=R.tick,this.realTimeAt=e}episodeFrame(){const e=R.latest;return!e||!T.current||e.tick>T.current.tick?e:null}episodeSteps(){const e=this.needEngine().getState().mdp;return e.frozenBy&&this.controlDt>0?Math.round(e.time/this.controlDt):T.steps()}episodeTime(){return this.episodeSteps()*this.controlDt}emitState(){const e=this.needEngine().getState(),n=this.episodeFrame(),t={phase:e.phase,loading:e.loading,policy_id:this.loaded?.info.policy_id??null,policy_file:this.loaded?.info.policy_file?.name??null,episode:T.current?.episode??e.mdp.episode,episode_time:this.episodeTime(),episode_steps:this.episodeSteps(),joint_pos:n?.jointPos??[],joint_vel:n?.jointVel??[],command:{...e.commandValues},action:n?.action??[],fps:Math.round(this.fps),real_time_factor:Math.round(this.realTimeFactor*100)/100,active_terminations:e.mdp.terminations.filter(s=>s.active).map(s=>s.name),frozen_by:e.mdp.frozenBy?.term??null};this.transport.emit({type:"state",...t})}play(){const e=this.needEngine();e.getState().mdp.frozenBy?this.nextEpisode():e.play()}nextEpisode(){const e=this.needEngine(),n=e.getState().mdp.frozenBy!==null;e.reset(),n&&e.play()}watchEpisodes(){const e=this.needEngine().getState().mdp,n=T.current;if(e.frozenBy&&n&&!this.reportedEnds.has(n.episode)&&(this.reportedEnds.add(n.episode),this.reportEnd(n.episode,e.frozenBy.term,this.episodeSteps(),this.episodeFrame()?.jointPos??[])),e.episode===this.lastMdpEpisode){this.lastEpisodeTime=e.time;return}const t=this.lastMdpEpisode;this.lastMdpEpisode=e.episode;const s=this.lastEpisodeTime;this.lastEpisodeTime=e.time;for(const d of this.keyed)this.base.delete(d);if(this.script?.restart(),t<0){this.activitySeen=e.activity.map(be);return}this.resetReporting==="engine"&&T.noteReset(R.latest?.jointPos??[]);const i=this.freshActivity(e.activity),r=T.lastClosed,l=[...i].reverse().find(Xt)?.name??r?.endedBy?.term??null;if(!r||!l||this.reportedEnds.has(r.episode))return;const c=r.endTick>r.startTick?r.endTick-r.startTick:Math.round(s/this.controlDt);this.reportEnd(r.episode,l,c,r.endedBy?.jointPos??[])}reportEnd(e,n,t,s){const i={type:"episode_end",episode:e,steps:t,duration_s:t*this.controlDt,terminated_by:n,label:this.meta?.terminations[n]??n,survived:!1,final_joint_pos:s,policy_id:this.loaded?.info.policy_id??null,policy_file:this.loaded?.info.policy_file?.name??null};this.lastEnd={episode:e,term:n,steps:t},this.transport.emit(i)}freshActivity(e){const n=e.map(be);let t=0;for(let s=0;s<=this.activitySeen.length;s++){const i=this.activitySeen.length-s;let r=!0;for(let a=0;a<i;a++)if(this.activitySeen[s+a]!==n[a]){r=!1;break}if(r){t=i;break}}return this.activitySeen=n,e.slice(t)}features(e,n){const t=this.meta,s=Y(e?.config.observations,"RoboSim_joint_state"),i=n.mdp.terminations.length>0,r=[];return t?.controls.length&&r.push("keyboard"),t?.push&&r.push("push"),t?.policies.some(a=>a.role==="policy")&&r.push("policy"),t?.policies.some(a=>a.role==="none")&&r.push("policy_off"),s&&r.push("state"),s&&i&&r.push("episodes"),t?.demo&&r.push("demo"),s&&t?.collectible&&t.record&&r.push("record"),s&&i&&t?.evaluable&&t.policies.some(a=>a.role==="policy")&&r.push("eval"),s&&t?.rua&&Object.keys(t.rua.arms).length>0&&r.push("rua_move"),s&&r.push("rua_hold","rua_capture_scene"),r.push("rua_finish"),r}commandInfos(e){return e.commands.filter(n=>n.type==="slider").map(n=>({id:n.id,label:n.label,min:n.min??0,max:n.max??1,step:n.step??.05,value:e.commandValues[n.id]??0}))}}function be(o){return`${o.kind}|${o.name}|${o.what}|${o.time}`}function Xt(o){return o.kind==="termination"&&o.what!=="frozen"&&!o.off}function Yt(o,e,n){const s=o[e]?.ui?.inputs;if(!Array.isArray(s))return;const i=s.find(r=>r?.name===n);return i&&typeof i=="object"?i:void 0}function Zt(o,e,n){const t=o?.scenes;return Array.isArray(t)?t.find(i=>!!i&&typeof i=="object"&&i.project_id===e&&i.id===n)??null:null}async function Qe(o){const e=new Uint8Array(await o.arrayBuffer());let n="";for(let t=0;t<e.length;t+=32768)n+=String.fromCharCode(...e.subarray(t,t+32768));return`data:${o.type||"image/jpeg"};base64,${btoa(n)}`}const en=1e3;function ye(o,e){try{o()}catch(n){e("[sim-host] a listener failed:",n)}}function Qt(o={}){const e=o.log??(()=>{}),n=o.mirror??(()=>{});let t=null,s=null;const i=[],r=(b,p)=>{t?ye(()=>t?.(b,p),e):(i.push([b,p]),i.length>en&&i.splice(0,en/2))},a=window.parent!==window?window.parent:window.opener??null;window.addEventListener("message",b=>{if(!a||b.source!==a)return;if(b.origin!==window.location.origin){e("[sim-host] ignored a message from another origin:",b.origin);return}const p=b.data;p&&typeof p=="object"&&typeof p.type=="string"&&r(p,"app")});let l=null,c=null,d=1e3,f=!1;function g(){if(f||l)return;const b=`${window.location.protocol==="https:"?"wss":"ws"}://${window.location.host}/ws/sim`;let p;try{p=new WebSocket(b)}catch(x){e("[sim-host] backend socket could not be opened:",x.message),m();return}p.addEventListener("open",()=>{p===l&&(d=1e3,ye(()=>s?.(!0),e))}),p.addEventListener("message",x=>{const j=x.data;if(typeof j=="string")try{const w=JSON.parse(j);w&&typeof w.type=="string"&&r(w,"backend")}catch{e("[sim-host] backend sent something that is not JSON")}}),p.addEventListener("error",()=>p.close()),p.addEventListener("close",()=>{p===l&&(l=null,ye(()=>s?.(!1),e),m())}),l=p}function m(){f||c||(d=Math.min(d*2,15e3),c=setTimeout(()=>{c=null,g()},d))}return g(),{get onMessage(){return t},set onMessage(b){for(t=b;b&&i.length;){const p=i.shift();p&&r(p[0],p[1])}},get onBackendChange(){return s},set onBackendChange(b){s=b},emit(b){n(b),a&&a.postMessage(b,window.location.origin),l?.readyState===WebSocket.OPEN&&l.send(JSON.stringify(b))},emitToPage(b){n(b),a&&a.postMessage(b,window.location.origin)},sendToBackend(b){return l?.readyState!==WebSocket.OPEN?!1:(l.send(JSON.stringify(b)),!0)},get backendConnected(){return l?.readyState===WebSocket.OPEN},close(){f=!0,c&&clearTimeout(c),l?.close(),l=null}}}const Me=document.getElementById("viewport");if(!Me)throw new Error("sim-host.html 缺少 #viewport");async function es(){try{return(await we("./vendor/mjswan/vendor.json","引擎信息")).version??"未知版本"}catch{return"未知版本"}}const Ae=window.parent===window&&!window.opener;let nn=-1/0,fn=null;const Re=Qt({log:(...o)=>console.debug(...o),mirror:o=>{fn?.(o),Ae&&(o.type!=="state"?console.info("[仿真视口]",o):performance.now()-nn>=1e3&&(nn=performance.now(),console.debug("[仿真视口]",o)))}}),q=new Kt(Me,Re,await es(),{internalsButton:Ae});Re.onMessage=(o,e)=>q.handle(o,e);Re.onBackendChange=o=>{o&&q.register(),q.announceBackend(o)};async function ns(o){const e=q.info;e&&q.handle({type:"load",build_id:e.build_id,project_id:e.project_id,scene_id:e.scene_id,...e.policy_id?{policy_id:e.policy_id}:{},policy_file:{name:o.name,bytes:await o.arrayBuffer()}},"app")}if(Ae){const o=document.createElement("button"),e=document.createElement("input");o.type="button",o.className="RoboSim-own-policy",o.textContent="载入 ONNX",o.title="选一个自己训练出来的 .onnx 文件，放到这个场景的策略位上跑",o.hidden=!0,e.type="file",e.accept=".onnx",e.hidden=!0,o.addEventListener("click",()=>e.click()),e.addEventListener("change",()=>{const t=e.files?.[0];e.value="",t&&ns(t)}),Me.append(e,o);const n=new Set(["not_onnx","policy_mismatch","no_policy_slot","own_policy_failed"]);fn=t=>{if(t.type==="loaded"&&(o.hidden=!q.sceneMeta?.policies.length),t.type==="loaded"&&t.policy_file){const{name:s,replaces:i}=t.policy_file;q.notice(`正在跑你的模型「${s}」${i?`，放在「${i}」的位置上`:""}。`)}else t.type==="error"&&n.has(t.code)&&q.notice(`${t.reason}${t.fix?` ${t.fix}`:""}`)}}const D=new URLSearchParams(window.location.search),tn=D.get("build");if(tn){const o=Number(D.get("seed"));q.handle({type:"load",build_id:tn,project_id:D.get("project"),scene_id:D.get("scene"),...D.has("policy")?{policy_id:D.get("policy")==="none"?null:D.get("policy")}:{},...D.has("seed")&&Number.isFinite(o)?{seed:o}:{}},"app"),D.get("demo")==="1"&&q.handle({type:"demo",enabled:!0},"app"),D.get("internals")==="1"&&q.showInternals(!0)}
