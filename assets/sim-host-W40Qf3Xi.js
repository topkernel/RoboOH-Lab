import{T as ot,H as rt,P as at,s as lt,e as dt}from"./scripts-BNHQ-R09.js";function Dn(s){return new URL(`./vendor/mjswan/${s}`,window.location.href).href}function ct(){return import(Dn("mjswan.js"))}function ht(){return import(Dn("manifest.js"))}async function mt(s,e){return JSON.parse(await Fe(s,e))}async function Fe(s,e){let n;try{n=await fetch(s,{cache:"no-cache"})}catch(t){throw new Error(`${e}请求不到（${t.message}）`)}if(!n.ok)throw new Error(`${e}读取失败（HTTP ${n.status}）`);return n.text()}function qn(s){const e=s.names;if(typeof e=="number")throw new Error("robosim 插件：这个 MuJoCo 构建把名称表暴露为裸指针，无法读取关节名");return e instanceof ArrayBuffer?new Uint8Array(e):new Uint8Array(e)}function pt(s){const e=qn(s),n=new TextDecoder,t=[];for(let i=0;i<s.njnt;i++){const o=s.name_jntadr[i]??0;let r=o;for(;r<e.length&&e[r]!==0;)r++;t.push(n.decode(e.subarray(o,r)))}return t}function ut(s,e){const n=s.indexOf(e);if(n>=0)return n;const t=s.flatMap((i,o)=>i.endsWith(`/${e}`)?[o]:[]);return t.length===1?t[0]??-1:-1}function ee(s,e){return ut(pt(s),e)}function ft(s,e){const n=qn(s);let t=e;for(;t<n.length&&n[t]!==0;)t++;return new TextDecoder().decode(n.subarray(e,t))}function Be(s,e,n,t){for(let i=0;i<n;i++)if(ft(s,e[i]??0)===t)return i;return-1}function Q(s,e,n,t,i){const o=typeof t=="string"?Be(s,e,n,t):-1;if(o<0)throw new Error(`模型里没有${i}「${String(t)}」`);return o}function ve(s){return Array.isArray(s)?s.filter(e=>typeof e=="string"):[]}function gt(s,e){const n=Array.isArray(s)?s.filter(i=>typeof i=="string"):[],t=n.length>0?n:e;if(t.length===0)throw new Error("robosim 插件：没有可读的关节——请在配置里写 joints，或给策略设 policy_joint_names");return t}function We(s,e){const n=new Array(e);for(let t=0;t<e;t++)n[t]=s?.[t]??0;return n}function bt(s){let e=s>>>0;return()=>{e=e+1831565813>>>0;let n=e;return n=Math.imul(n^n>>>15,n|1),n^=n+Math.imul(n^n>>>7,n|61),((n^n>>>14)>>>0)/4294967296}}const ae={next:Math.random,seed(s){this.next=Number.isFinite(s)?bt(s):Math.random}};class yt{tick=0;passes=0;latest=null;rest=[];seen=null;late=[];listeners=new Set;onFrame(e){return this.listeners.add(e),()=>{this.listeners.delete(e)}}noteLate(e){this.late.push(...e)}note(e,n,t,i){this.passes+=1;const o=this.seen;this.seen=e;const r=this.late;if(this.late=[],!o||o.episode!==e.episode)return;const a={tick:++this.tick,time:o.time,jointPos:o.jointPos,jointVel:o.jointVel,qpos:o.qpos,qvel:o.qvel,ctrl:We(t,i),obs:o.obs,command:o.command,action:Array.from(n)};this.latest=a,this.rest=r;for(const l of this.listeners)l(a)}}const U=new yt;class wt{current=null;lastClosed=null;controlDt=0;fired=[];steps(){return this.current?U.tick-this.current.tick:0}seconds(){return this.steps()*this.controlDt}noteReset(e){if(this.current&&this.current.pass===U.passes)return;const n=this.current;this.lastClosed=n?{episode:n.episode,startTick:n.tick,endTick:U.tick,endedBy:this.fired[0]??null}:null,this.current={episode:(n?.episode??0)+1,tick:U.tick,pass:U.passes,jointPos:e},this.fired=[]}noteFired(e,n){this.fired.push({term:e,tick:U.tick,jointPos:n})}}const W=new wt;class vt{size;runner;model;data;qposAdr=[];qvelAdr=[];commandGroup;withVelocity;records;constructor(e,n){const t=e.getContext();if(!t?.mjModel||!t.mjData)throw new Error("RoboSim_joint_state：构造时拿不到 MuJoCo 模型");this.runner=e,this.model=t.mjModel,this.data=t.mjData;const i=gt(n.joints,e.getPolicyJointNames());for(const r of i){const a=ee(t.mjModel,r);if(a<0)throw new Error(`RoboSim_joint_state：模型里没有关节「${r}」`);this.qposAdr.push(t.mjModel.jnt_qposadr[a]??0),this.qvelAdr.push(t.mjModel.jnt_dofadr[a]??0)}this.commandGroup=typeof n.command=="string"?n.command:null,this.withVelocity=n.joint_vel!==!1,this.records=n.tap!==!1;const o=this.commandGroup?t.commandManager?.getCommand(this.commandGroup).length??0:0;this.size=i.length*(this.withVelocity?2:1)+o}compute(e){const n=this.qposAdr.map(r=>this.data.qpos[r]??0),t=this.withVelocity?this.qvelAdr.map(r=>this.data.qvel[r]??0):[],i=this.commandGroup?Array.from(this.runner.getContext()?.commandManager?.getCommand(this.commandGroup)??[]):[],o=[...n,...t,...i];return this.records&&U.note({episode:W.current?.episode??0,time:this.data.time,jointPos:n,jointVel:t,qpos:We(this.data.qpos,this.model.nq),qvel:We(this.data.qvel,this.model.nv),obs:o,command:i},this.runner.getLastActions(),this.data.ctrl,this.model.nu),Float32Array.from(o)}}class _t{data;qposAdr;limit;term;constructor(e,n){const t=n.params??{},i=e.getContext(),o=typeof t.joint=="string"?t.joint:"",r=i?.mjModel?ee(i.mjModel,o):-1;if(!i?.mjModel||!i.mjData||r<0)throw new Error(`RoboSim_joint_limit：模型里没有关节「${o}」`);if(this.data=i.mjData,this.qposAdr=i.mjModel.jnt_qposadr[r]??0,this.limit=Number(t.limit),!(this.limit>0))throw new Error("RoboSim_joint_limit：params.limit 必须是正数");this.term=n.name}evaluate(e){const n=this.data.qpos[this.qposAdr]??0;return Math.abs(n)<=this.limit?!1:(W.noteFired(this.term,U.latest?.jointPos??[]),!0)}}function sn(s,e){if(typeof s=="number"&&Number.isFinite(s))return{lo:s,hi:s,eitherSide:!1};const n=t=>{if(!Array.isArray(t)||t.length!==2)throw new Error(`RoboSim_reset_joints：${e} 应写成 [最小值, 最大值]`);const i=Number(t[0]),o=Number(t[1]);if(!Number.isFinite(i)||!Number.isFinite(o)||i>o)throw new Error(`RoboSim_reset_joints：${e} 不是合法的范围`);return[i,o]};if(Array.isArray(s)){const[t,i]=n(s);return{lo:t,hi:i,eitherSide:!1}}if(s&&typeof s=="object"&&"magnitude"in s){const[t,i]=n(s.magnitude);return{lo:t,hi:i,eitherSide:!0}}throw new Error(`RoboSim_reset_joints：${e} 应是 [最小值, 最大值] 或 { "magnitude": […] }`)}class kt{positions=[];velocities=[];constructor(e){const n=e.params??{};for(const[t,i]of Object.entries(n.position??{}))this.positions.push([t,sn(i,`position.${t}`)]);for(const[t,i]of Object.entries(n.velocity??{}))this.velocities.push([t,sn(i,`velocity.${t}`)]);if(this.positions.length===0&&this.velocities.length===0)throw new Error("RoboSim_reset_joints：params 里没有 position 或 velocity")}onReset(e){const{mjModel:n,mjData:t}=e;if(!n||!t)throw new Error("RoboSim_reset_joints：重置时拿不到 MuJoCo 模型");for(const[i,o]of this.positions){const r=ee(n,i);if(r<0)throw new Error(`RoboSim_reset_joints：模型里没有关节「${i}」`);const a=o.lo+ae.next()*(o.hi-o.lo),l=o.eitherSide&&ae.next()<.5?-1:1;t.qpos[n.jnt_qposadr[r]??0]=l*a}for(const[i,o]of this.velocities){const r=ee(n,i);if(r<0)throw new Error(`RoboSim_reset_joints：模型里没有关节「${i}」`);t.qvel[n.jnt_dofadr[r]??0]=o.lo+ae.next()*(o.hi-o.lo)}W.noteReset(Array.from({length:n.nq},(i,o)=>t.qpos[o]??0))}}const Te={observations:{RoboSim_joint_state:vt},terminations:{RoboSim_joint_limit:_t},events:{RoboSim_reset_joints:kt}},E=(s,e)=>s[e]??0,H=(s,e)=>[E(s,e),E(s,e+1),E(s,e+2)],Ae=(s,e)=>[E(s,e),E(s,e+3),E(s,e+6)],te=(s,e)=>[s[0]+e[0],s[1]+e[1],s[2]+e[2]],Z=(s,e)=>[s[0]-e[0],s[1]-e[1],s[2]-e[2]],se=(s,e)=>[s[0]*e,s[1]*e,s[2]*e],le=(s,e)=>s[0]*e[0]+s[1]*e[1]+s[2]*e[2],ne=s=>Math.sqrt(le(s,s)),ue=(s,e)=>[s[1]*e[2]-s[2]*e[1],s[2]*e[0]-s[0]*e[2],s[0]*e[1]-s[1]*e[0]];function fe(s,e,n){return[E(s,e)*n[0]+E(s,e+1)*n[1]+E(s,e+2)*n[2],E(s,e+3)*n[0]+E(s,e+4)*n[1]+E(s,e+5)*n[2],E(s,e+6)*n[0]+E(s,e+7)*n[1]+E(s,e+8)*n[2]]}function Re(s,e,n){return[E(s,e)*n[0]+E(s,e+3)*n[1]+E(s,e+6)*n[2],E(s,e+1)*n[0]+E(s,e+4)*n[1]+E(s,e+7)*n[2],E(s,e+2)*n[0]+E(s,e+5)*n[1]+E(s,e+8)*n[2]]}function jt(s,e,n){const t=new Array(9).fill(0);for(let i=0;i<3;i++)for(let o=0;o<3;o++)for(let r=0;r<3;r++)t[3*i+o]=(t[3*i+o]??0)+E(s,e+3*r+i)*E(s,n+3*r+o);return t}function He(s,e){const[n,t,i]=H(s,e),[o,r,a]=H(s,e+3),[l,h,c]=H(s,e+6),p=n+r+c;if(p>0){const m=2*Math.sqrt(p+1);return[.25*m,(h-a)/m,(i-l)/m,(o-t)/m]}if(n>r&&n>c){const m=2*Math.sqrt(1+n-r-c);return[(h-a)/m,.25*m,(t+o)/m,(i+l)/m]}if(r>c){const m=2*Math.sqrt(1+r-n-c);return[(i-l)/m,(t+o)/m,.25*m,(a+h)/m]}const d=2*Math.sqrt(1+c-n-r);return[(o-t)/d,(i+l)/d,(a+h)/d,.25*d]}function Cn(s,e){const n=Array.isArray(s)?s.map(Number):[];if(n.length!==3||n.some(t=>!Number.isFinite(t)))throw new Error(`${e} 应写成 [x, y, z]`);return n}function xt([,s,e]){return[Math.cos(e)*Math.cos(s),Math.sin(e)*Math.cos(s),-Math.sin(s)]}function on(s,e){const n=Math.min(1,Math.max(-1,-E(s,e+6))),t=Math.asin(n);return Math.abs(n)<1-1e-9?[Math.atan2(E(s,e+7),E(s,e+8)),t,Math.atan2(E(s,e+3),E(s,e))]:[0,t,Math.atan2(-E(s,e+1),E(s,e+4))]}function St(s,e){const n=e[0]?.length??0;return s.map(t=>Array.from({length:n},(i,o)=>t.reduce((r,a,l)=>r+a*E(e[l]??[],o),0)))}function Et(s){return(s[0]??[]).map((e,n)=>s.map(t=>t[n]??0))}function Tt(s,e){const n=s.length,t=e[0]?.length??0,i=s.map((o,r)=>[...o,...e[r]??[]]);for(let o=0;o<n;o++){let r=o;for(let h=o+1;h<n;h++)Math.abs(E(i[h]??[],o))>Math.abs(E(i[r]??[],o))&&(r=h);const a=i[r]??[];i[r]=i[o]??[],i[o]=a;const l=E(i[o]??[],o);if(Math.abs(l)<1e-12)return null;for(let h=0;h<n;h++){if(h===o)continue;const c=E(i[h]??[],o)/l;if(c!==0)for(let p=o;p<n+t;p++)i[h][p]=E(i[h]??[],p)-c*E(i[o]??[],p)}}return i.map((o,r)=>o.slice(n).map(a=>a/E(o,r)))}class At{size;data;bodies;sites;positionWidth;extraWidth;constructor(e,n){const t=e.getContext(),i=t?.mjModel;if(!i||!t?.mjData)throw new Error("RoboSim_body_state：构造时拿不到 MuJoCo 模型");this.data=t.mjData;const o=n.pos??!0;if(this.positionWidth=o===!0?3:o==="xy"?2:0,n.quat&&n.yaw)throw new Error("RoboSim_body_state：quat 与 yaw 只能要一个");this.extraWidth=n.quat?4:n.yaw?1:0,this.bodies=ve(n.bodies).map(r=>Q(i,i.name_bodyadr,i.nbody,r,"刚体")),this.sites=ve(n.sites).map(r=>Q(i,i.name_siteadr,i.nsite,r,"站点")),this.size=this.bodies.length*(this.positionWidth+this.extraWidth)+3*this.sites.length}compute(e){const n=[];for(const t of this.bodies)this.positionWidth>0&&n.push(E(this.data.xpos,3*t),E(this.data.xpos,3*t+1)),this.positionWidth===3&&n.push(E(this.data.xpos,3*t+2)),this.extraWidth===4?n.push(...He(this.data.xmat,9*t)):this.extraWidth===1&&n.push(Math.atan2(E(this.data.xmat,9*t+3),E(this.data.xmat,9*t)));for(const t of this.sites)n.push(...H(this.data.site_xpos,3*t));return U.noteLate(n),Float32Array.from(n)}}function Rt(s,e,n,t){if(typeof n.release_joint!="string")return!0;const i=ee(s,n.release_joint);if(i<0)throw new Error(`${t}：模型里没有关节「${n.release_joint}」`);return(e.qpos[s.jnt_qposadr[i]??0]??0)>Number(n.release_above)}class Fn{model;data;params;term;constructor(e,n,t){const i=e.getContext();if(!i?.mjModel||!i.mjData)throw new Error(`${t}：构造时拿不到模型`);this.model=i.mjModel,this.data=i.mjData,this.term=n.name,this.params=n.params??{}}evaluate(e){return!this.satisfied()||!Rt(this.model,this.data,this.params,this.term)?!1:(W.noteFired(this.term,U.latest?.jointPos??[]),!0)}}class Mt extends Fn{body;site;radius;constructor(e,n){super(e,n,"RoboSim_at_site");const t=n.params??{};if(this.body=Q(this.model,this.model.name_bodyadr,this.model.nbody,t.body,"刚体"),this.site=Q(this.model,this.model.name_siteadr,this.model.nsite,t.site,"站点"),this.radius=Number(t.radius),!(this.radius>0))throw new Error("RoboSim_at_site：params.radius 必须是正数")}satisfied(){return ne(Z(H(this.data.xpos,3*this.body),H(this.data.site_xpos,3*this.site)))<this.radius}}class $t extends Fn{addresses;min;max;constructor(e,n){super(e,n,"RoboSim_joint_window");const t=n.params??{};if(this.min=Number(t.min),this.max=Number(t.max),this.addresses=ve(t.joints).map(i=>{const o=ee(this.model,i);if(o<0)throw new Error(`RoboSim_joint_window：模型里没有关节「${i}」`);return this.model.jnt_qposadr[o]??0}),this.addresses.length===0||!(this.min<=this.max))throw new Error("RoboSim_joint_window：params 需要 joints，以及 min ≤ max")}satisfied(){return this.addresses.every(e=>{const n=this.data.qpos[e]??0;return n>=this.min&&n<=this.max})}}const Ot=Math.PI/180;function Me(s){const e=Array.isArray(s)?s.map(Number):[];return e.length===2&&e.every(t=>Number.isFinite(t))?e:[0,0]}class It{starts=[];constructor(e){for(const[n,t]of Object.entries(e.params??{})){const i=t??{},o=Array.isArray(i.xy)?i.xy:[];this.starts.push([n,{position:Cn(i.pos,`RoboSim_reset_free：${n}.pos`),spread:[Me(o[0]),Me(o[1])],yaw:Me(i.yaw_deg)}])}if(this.starts.length===0)throw new Error("RoboSim_reset_free：params 里没有要复位的自由关节")}onReset(e){const{mjModel:n,mjData:t}=e;if(!n||!t)throw new Error("RoboSim_reset_free：重置时拿不到 MuJoCo 模型");const i=([o,r])=>o+ae.next()*(r-o);for(const[o,r]of this.starts){const a=ee(n,o);if(a<0)throw new Error(`RoboSim_reset_free：模型里没有关节「${o}」`);const l=n.jnt_qposadr[a]??0,h=n.jnt_dofadr[a]??0,c=Ot*i(r.yaw);t.qpos[l]=r.position[0]+i(r.spread[0]),t.qpos[l+1]=r.position[1]+i(r.spread[1]),t.qpos[l+2]=r.position[2],t.qpos[l+3]=Math.cos(c/2),t.qpos[l+4]=0,t.qpos[l+5]=0,t.qpos[l+6]=Math.sin(c/2);for(let p=0;p<6;p++)t.qvel[h+p]=0}}}const $e={observations:{RoboSim_body_state:At},terminations:{RoboSim_at_site:Mt,RoboSim_joint_window:$t},events:{RoboSim_reset_free:It}},Bn=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/,Nt=s=>s.trim().split(/\s+/).every(e=>Bn.test(e));function Lt(s){const e={tag:"",attrs:{},children:[],parent:null};let n=e,t=0;for(;t<s.length;){const i=s.indexOf("<",t);if(i<0)break;if(s.startsWith("<!--",i)){const p=s.indexOf("-->",i+4);t=p<0?s.length:p+3;continue}let o="",r=-1;for(let p=i+1;p<s.length;p++){const d=s[p];if(o)d===o&&(o="");else if(d==='"'||d==="'")o=d;else if(d===">"){r=p;break}}if(r<0)break;t=r+1;const a=s.slice(i+1,r);if(a.startsWith("/")){const p=a.slice(1).trim();for(let d=n;d.parent;d=d.parent)if(d.tag===p){n=d.parent;break}continue}if(a.startsWith("!")||a.startsWith("?"))continue;const l=/^\s*([^\s/>]+)/.exec(a)?.[1];if(!l)continue;const h={tag:l,attrs:{},children:[],parent:n},c=/([^\s=/>]+)\s*=\s*(["'])(.*?)\2/g;c.lastIndex=a.indexOf(l)+l.length;for(let p=c.exec(a);p;p=c.exec(a)){const d=p[2]??'"';h.attrs[p[1]??""]={value:p[3]??"",at:i+1+p.index+p[0].indexOf(d)+1}}n.children.push(h),a.trimEnd().endsWith("/")||(n=h)}return e}function Wn(s){return[s,...s.children.flatMap(Wn)]}const Oe=(s,e)=>{for(let n=s.parent;n;n=n.parent)if(n.tag===e)return!0;return!1},rn=[["range","活动范围"],["damping","阻尼"],["armature","转子惯量"],["frictionloss","摩擦"],["stiffness","弹簧刚度"],["actuatorfrcrange","能受的力范围"]],an=[["ctrlrange","控制范围"],["forcerange","力范围"],["kp","位置增益 kp"],["kv","速度增益 kv"],["gear","传动比"]],ln=new Set(["motor","position","general","velocity","intvelocity","damper","adhesion","muscle"]);function Pt(s){const e=Lt(s),n=e.children[0]??e,t=Wn(n),o=(n.children.find(d=>d.tag==="compiler")?.attrs.angle?.value??"degree")==="radian"?"弧度":"度",r=d=>d==="slide"?"米":o,a=new Map;for(const d of t)d.tag==="joint"&&!Oe(d,"default")&&d.attrs.name&&a.set(d.attrs.name.value,d.attrs.type?.value??"hinge");const l=(d,m)=>{const g=a.get(d.attrs.joint?.value??"");if(g)return d.tag==="position"&&m==="控制范围"?r(g):g==="slide"?"牛":"牛·米"},h=[],c=(d,m,g,w,f={})=>{if(!g||!Nt(g.value))return;const v=[],b=[];for(const _ of g.value.matchAll(/\S+/g))v.push(_[0]),b.push({start:g.at+(_.index??0),end:g.at+(_.index??0)+_[0].length});h.push({id:d,label:m,tokens:v,spans:b,group:w,...f})},p=(d,m,g,w)=>{const f=m==="joint"?rn:an;for(const[v,b]of f){const _=m==="joint"?v==="range"?r(d.attrs.type?.value):v==="actuatorfrcrange"?l(d,b):void 0:l(d,b);c(`${m}[${g}].${v}`,`${m==="joint"?"关节":"执行器"}「${g}」的${b}`,d.attrs[v],w,{..._?{unit:_}:{},...v.endsWith("range")?{hint:"下限 上限"}:{}})}};for(const d of t)if(!Oe(d,"default")){if(d.tag==="option"){c("option.timestep","物理步长",d.attrs.timestep,"物理与时间",{unit:"秒",note:"每推进一步物理用多少秒。一个控制拍里有「控制周期 ÷ 物理步长」步。"}),c("option.gravity","重力加速度",d.attrs.gravity,"物理与时间",{unit:"米 / 秒²",hint:"x y z 三个方向"});continue}if(d.tag==="joint"&&d.attrs.name){p(d,"joint",d.attrs.name.value,"关节");continue}if(ln.has(d.tag)&&Oe(d,"actuator")&&d.attrs.name){p(d,d.tag,d.attrs.name.value,"执行器");continue}d.tag==="body"&&d.parent?.tag==="worldbody"&&d.attrs.name&&c(`body[${d.attrs.name.value}].pos`,`「${d.attrs.name.value}」的位置`,d.attrs.pos,"物体与位置",{unit:"米",hint:"x y z"}),d.tag==="geom"&&d.attrs.name&&d.attrs.mass&&c(`geom[${d.attrs.name.value}].mass`,`几何体「${d.attrs.name.value}」的质量`,d.attrs.mass,"物体与位置",{unit:"千克"})}for(const d of t){if(d.tag!=="default")continue;let m="根";for(let g=d;g&&g.tag==="default";g=g.parent){const w=g.attrs.class?.value;if(w){m=w;break}}for(const g of d.children){const w=g.tag==="joint"?"关节":ln.has(g.tag)?"执行器":void 0;if(w)for(const[f,v]of g.tag==="joint"?rn:an){const b=g.tag==="joint"?f==="range"?o:void 0:l(g,v);c(`default[${m}].${g.tag}.${f}`,`默认值「${m}」：${w}的${v}`,g.attrs[f],"默认值",{...b?{unit:b}:{},note:`凡是没有单独写这一项的${w}都用它`,...f.endsWith("range")?{hint:"下限 上限"}:{}})}}}return h}const N=s=>s&&typeof s=="object"&&!Array.isArray(s)?s:{};function Dt(s,e,n){const t=N(s).projects;if(!Array.isArray(t))return null;for(const[i,o]of t.entries()){if(N(o).id!==e)continue;const r=N(o).scenes;if(!Array.isArray(r))return null;for(const[a,l]of r.entries())if(N(l).id===n)return{path:`projects.${i}.scenes.${a}`,value:N(l)}}return null}function qt(s){const e=new Map;let n=0;const t=()=>{for(;n<s.length&&` 	\r
`.includes(s[n]??"");)n++};function i(){throw new Error(`不是 JSON（第 ${n+1} 个字符处）`)}const o=()=>{n++;let l="";for(;;){const h=s[n];if(h===void 0&&i(),n++,h==='"')return l;if(h==="\\"){const c=s[n];if(n++,c==="u"){n+=4;continue}l+=c??"";continue}l+=h}},r=l=>{s.startsWith(l,n)||i(),n+=l.length},a=l=>{t();const h=s[n];if(h==="{"){if(n++,t(),s[n]==="}"){n++;return}for(;;){t(),s[n]!=='"'&&i();const p=o();if(t(),s[n]!==":"&&i(),n++,a(l?`${l}.${p}`:p),t(),s[n]===","){n++;continue}if(s[n]==="}"){n++;return}i()}}if(h==="["){if(n++,t(),s[n]==="]"){n++;return}for(let p=0;;p++){if(a(`${l}.${p}`),t(),s[n]===","){n++;continue}if(s[n]==="]"){n++;return}i()}}if(h==='"'){o();return}if(h==="t")return r("true");if(h==="f")return r("false");if(h==="n")return r("null");const c=/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(s.slice(n,n+40));c||i(),e.set(l,{start:n,end:n+c[0].length}),n+=c[0].length};return a(""),e}const dn={limit:"阈值",min:"下限",max:"上限",limit_angle:"倾倒的角度阈值",radius:"判定的半径",release_above:"松开时夹爪的开度要高于",position_range:"位置的随机范围",velocity_range:"速度的随机范围",ranges:"随机范围",bias_range:"偏置的随机范围"},cn={pos:"位置",xy:"位置的随机范围",yaw_deg:"朝向的随机范围",position:"位置",velocity:"速度"},hn=s=>["joint_position","joint_position_reference","joint_position_command"].includes(String(s)),Ct={limit:"弧度",limit_angle:"弧度",radius:"米",yaw_deg:"度"};function Ft(s,e,n,t={}){let i,o;try{i=JSON.parse(s),o=qt(s)}catch{return{parameters:[]}}const r=Dt(i,e,n);if(!r)return{parameters:[]};const a=[],l=[],h=b=>{l.includes(b)||l.push(b)},c=(b,_,S,T,y={})=>{const k=Array.isArray(_)?_:[_];if(k.length===0||!k.every(A=>typeof A=="number"))return;const x=k.map((A,L)=>o.get(Array.isArray(_)?`${r.path}.${b}.${L}`:`${r.path}.${b}`));if(x.some(A=>!A))return;const j=x.filter(A=>A!==void 0);a.push({id:`manifest:${b}`,label:S,tokens:j.map(A=>s.slice(A.start,A.end)),spans:j,group:T,...y})},p={hint:"下限 上限"},d=(b,_,S,T)=>{Array.isArray(_)&&_.forEach((y,k)=>{Array.isArray(y)&&y.length===2&&y.every(x=>typeof x=="number")&&y[0]===y[1]?g+=1:c(`${b}.${k}`,y,S(k),T,p)})},m=r.value;let g=0;const w=m.control_dt;typeof w=="number"&&w>0&&c("control_dt",w,"控制周期","时间",{unit:"秒",note:`每一拍 ${w} 秒，每秒 ${Math.round(1/w)} 拍。RoboSim.json 里策略的约定写着每秒多少拍，改了这里也要改那里。`});const f=Array.isArray(m.mdps)?m.mdps:[];f.forEach((b,_)=>{const S=N(b),T=f.length>1&&typeof S.id=="string"?`（${S.id}）`:"",y=`mdps.${_}`;for(const[k,x]of Object.entries(N(S.commands))){const j=N(x),A=`${y}.commands.${k}`,L=N(j.ui).inputs;Array.isArray(L)&&L.forEach((D,O)=>{const q=N(D);if(q.type!=="slider")return;const C=`指令「${String(q.label??q.name??`第 ${O+1} 项`)}」`;c(`${A}.ui.inputs.${O}.min`,q.min,`${C}的下限${T}`,"指令",{note:"滑块拨不到这个范围之外"}),c(`${A}.ui.inputs.${O}.max`,q.max,`${C}的上限${T}`,"指令",{note:"滑块拨不到这个范围之外"}),c(`${A}.ui.inputs.${O}.default`,q.default,`${C}的默认值${T}`,"指令",{note:"松手、每一回合开始时都回到它"}),c(`${A}.ui.inputs.${O}.step`,q.step,`${C}的步长${T}`,"指令")}),j.name==="RoboSim_ik"&&(c(`${A}.speed`,j.speed,`指令「${k}」：手移动的速度${T}`,"指令",{unit:"米 / 秒"}),c(`${A}.home`,j.home,`指令「${k}」：每一回合开始时手的位置${T}`,"指令",{hint:"x y z（米） 俯仰（度）"})),Array.isArray(j.resampling_time_range)&&c(`${A}.resampling_time_range`,j.resampling_time_range,`指令「${k}」隔多久重新抽一次${T}`,"指令",{unit:"秒",hint:"下限 上限"});const B=j.command_field==="vel_command_b"?[...ot,...rt]:[];d(`${A}.rand_ranges`,j.rand_ranges,D=>`指令「${k}」每一回合随机抽样的范围：${B[D]??`第 ${D+1} 个分量`}${T}`,"指令")}for(const[k,x]of Object.entries(N(S.actions))){const j=N(x),A=`动作项「${k}」`,L=`${y}.actions.${k}`,B=hn(j.type)?"策略的回答乘上它，加到默认位置和偏移上，才是关节目标":"策略的回答乘上它，才是执行器要给的";if(j.scale&&typeof j.scale=="object"&&!Array.isArray(j.scale))for(const[D,O]of Object.entries(N(j.scale)))c(`${L}.scale.${D}`,O,`${A}对关节「${D.slice(D.lastIndexOf("/")+1)}」的缩放${T}`,"动作",{note:B});else c(`${L}.scale`,j.scale,`${A}的缩放${T}`,"动作",{note:B});c(`${L}.offset`,j.offset,`${A}的偏移${T}`,"动作",{note:"加上它"})}for(const[k,x]of Object.entries(N(S.terminations))){const j=N(x),A=`终止条件「${t[k]??k}」`,L=`${y}.terminations.${k}`;c(`${L}.episode_length_s`,j.episode_length_s,`回合长度${T}`,"终止条件",{unit:"秒",note:"时间到，这一回合就结束，记作「时间到」"});const B=[[A,N(j.params),L,void 0]];if(Array.isArray(j.lanes)){const D=typeof j.fused=="string"?j.fused:"追踪出来的算子";h(`终止条件「${j.lanes.map(O=>String(N(O).name??k)).join("」「")}」的判定在追踪出来的算子里（${D}），阈值和「时间到」的拍数都在算子里；表里标「不起作用」的数是导出时记下的，改了算子不变。`),j.lanes.forEach((O,q)=>{const C=N(O);B.push([`终止条件「${String(C.name??k)}」`,N(C.params),`${L}.lanes.${q}`,`判定在算子里（${D}），这个数只是导出时记下的：改了不起作用`])})}for(const[D,O,q,C]of B)for(const[I,M]of Object.entries(O))c(`${q}.params.${I}`,M,`${D}：${dn[I]??I}${T}`,"终止条件",{unit:Ct[I],...Array.isArray(M)?p:{},...C?{locked:C}:{}})}Array.isArray(S.events)&&S.events.forEach((k,x)=>{const j=N(k),L=`事件「${String(j.name??`第 ${x+1} 个`)}」`,B=`${y}.events.${x}`,D=j.name==="reset_base"?at:[],O=typeof j.onnx=="string"?`这个事件按算子运行（${j.onnx}），随机数从上面「随机抽样的范围」里抽；这个数是导出时记下的，改了不起作用`:j.native===!0?`这个事件没有算子，运行时引擎另行处理；这个数是导出时记下的，改了不起作用${typeof j.reason=="string"?`（${j.reason}）`:""}`:void 0;O&&h("带算子的事件只读「随机抽样的范围」；它们的其余参数是导出时记下的，表里标「不起作用」。"),d(`${B}.rand_ranges`,j.rand_ranges,I=>`${L}随机抽样的范围：${D[I]??`第 ${I+1} 个分量`}`,"每一回合开始时");const q=I=>{if(j.name==="RoboSim_reset_joints"){const[M="",z="",F]=I;return`关节「${z}」的${M==="velocity"?"速度":"位置"}${F?"的大小":""}`}if(j.name==="RoboSim_reset_free"){const[M="",z="",F]=I,pe=z==="pos"?"位置":cn[z]??`「${z}」`;return`「${M}」的${pe}${F===void 0?"":`：${["前后","左右"][Number(F)]??`第 ${Number(F)+1} 个`}`}`}return I.map((M,z)=>(I[z-1]==="xy"?["前后","左右"][Number(M)]:void 0)??cn[M]??dn[M]??`「${M}」`).join(" ")},C=(I,M)=>{if(I&&typeof I=="object"&&!Array.isArray(I))for(const[z,F]of Object.entries(N(I)))C(F,[...M,z]);else{const z=M.some(F=>F.endsWith("_deg"))?"度":void 0;c(`${B}.params.${M.join(".")}`,I,`${L}：${q(M)}${T}`,"每一回合开始时",{...z?{unit:z}:{},...Array.isArray(I)?p:{},...O?{locked:O}:{}})}};C(N(j.params),[])})});const v=f.some(b=>Object.values(N(N(b).actions)).some(_=>hn(N(_).type)));return Array.isArray(m.policies)&&m.policies.forEach((b,_)=>{const S=N(b),T=String(S.id??`第 ${_+1} 个`),y=Array.isArray(S.policy_joint_names)?S.policy_joint_names.map(String):[],k=(j,A,L,B)=>{Array.isArray(S[j])&&S[j].forEach((D,O)=>{const q=String(y[O]??`第 ${O+1} 个`).slice(String(y[O]??"").lastIndexOf("/")+1);c(`policies.${_}.${j}.${O}`,D,`策略「${T}」：关节「${q}」的${A}`,"策略的约定",{note:L,...B?{locked:B}:{}})})},x=v?void 0:"这个场景没有位置类的动作项，引擎不读它：改了不起作用";k("default_joint_pos","默认位置","位置类动作项的目标从这里起算：目标 = 默认位置 + 偏移 + 缩放 × 策略的回答",x),k("encoder_bias","编码器偏置","关节目标再减去它：策略是按带着这点偏差的读数练出来的",x)}),g>0&&h(`另有 ${g} 个随机抽样的范围是 0…0（等于不随机），没有列出；要让它们随机，在下面的文件里把那一对数改开。`),l.length>0?{parameters:a,notes:l}:{parameters:a}}function Bt(s,e){const n=s.trim().split(/[\s,，]+/).filter(Boolean);if(n.length!==e)return null;const t=[];for(const i of n){if(!Bn.test(i))return null;t.push(i)}return t}function Wt(s,e,n){let t=s;for(let i=e.length-1;i>=0;i--){const o=e[i],r=n[i];!o||r===void 0||(t=t.slice(0,o.start)+r+t.slice(o.end))}return t}const Ht=`/**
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
`,Ut=`/**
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
 *  - The scene runs on files — its model, the bundle's manifest, the Lab's own description of
 *    it — and those can be changed in the page. A change is kept in the browser, goes into
 *    every load of that bundle from then on, and is refused as a whole if the scene will not
 *    load with it: the scene then runs on the files as they were, and says why.
 */

import type {
  BundleEdits,
  CommandInfo,
  FileEdit,
  FileWhere,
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
import { fetchText, loadEngine, loadManifestReader } from './engine'
import { InternalsPanel, type InternalsView, type LoopView, type SceneFile, type SceneFiles, type SceneNote } from './internals'
import { ikPlugin, ikTerms, type IkCommand } from './ik'
import { binaryCount, readMjz, rewriteMjz } from './mjz'
import { describe, onnxSignature, unfit, type OnnxSignature } from './onnxMeta'
import type {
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
  /** Built on changed files. A policy swapped in place leaves the model as it was built. */
  rebuilt: boolean
}

/** One bundle's documents as the scene in the viewport was loaded from them. */
interface SceneBundle {
  /** An absolute URL ending in a slash. */
  baseUrl: string
  buildId: string
  /** The scene's own names in the manifest, as asked for or taken as the bundle's first. */
  projectId: string
  sceneId: string
  /** As published. */
  published: { manifest: string; meta: string | null }
  /** As the scene runs on them. */
  edits: BundleEdits
  /** The scene's archive, by its path in the bundle. */
  archive: string | null
}

type LoadRequest = Extract<ToHost, { type: 'load' }>

interface Reply {
  (response: FromHost): void
}

/** Reads a file of a bundle under \`base\`, an absolute URL ending in a slash. */
async function fetchBytes(base: string, relPath: string): Promise<ArrayBuffer> {
  // Revalidated with the server, as the manifest is: a bundle rebuilt in place must not be
  // served from the browser's cache with its old scene or policies.
  const response = await fetch(new URL(relPath, base), { cache: 'no-cache' })
  if (!response.ok) throw new Error(\`场景文件读取失败：\${relPath}（HTTP \${response.status}）\`)
  return response.arrayBuffer()
}

/** Where the browser keeps the description files changed in the page, by bundle. */
const EDITS_KEY = 'robosim.lab.edits'

/** Said with every refusal of changed files: what became of the scene, and the way back. */
const EDIT_FIX =
  '场景已经按改动之前的文件重新加载。回到「看内部 → 场景文件」改好再应用，或把文件改回发布时的内容。'
/** Said where what was refused had been kept from an earlier visit: it is not kept any more. */
const EDIT_FORGOTTEN =
  '浏览器里保存的这些修改没能加载，已经去掉了；场景按发布时的文件在运行。要再改，回到「看内部 → 场景文件」。'

/** A text file the panel will not offer to change: larger than any description file here. */
const LARGEST_EDITABLE = 200_000

const hasEdits = (edits: BundleEdits): boolean =>
  edits.manifest !== undefined || edits.meta !== undefined || Object.keys(edits.archives ?? {}).length > 0

/** The description files a browser kept for each bundle; only what reads back as edits. */
function keptEdits(): Map<string, BundleEdits> {
  const kept = new Map<string, BundleEdits>()
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(EDITS_KEY) ?? '{}')
    const byBuild = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {}
    for (const [build, value] of Object.entries(byBuild)) {
      const edits = cleanEdits(value)
      if (hasEdits(edits)) kept.set(build, edits)
    }
  } catch {
    // Nothing kept that can be read — or nowhere to keep anything.
  }
  return kept
}

/** Of what came as changes, only the text: a message is taken as it arrives. */
function cleanEdits(value: unknown): BundleEdits {
  const records = (held: unknown): Record<string, unknown> =>
    held && typeof held === 'object' ? (held as Record<string, unknown>) : {}
  const texts = (held: unknown): Record<string, string> =>
    Object.fromEntries(Object.entries(records(held)).filter((pair): pair is [string, string] => typeof pair[1] === 'string'))
  const record = records(value)
  const edits: BundleEdits = {}
  if (typeof record.manifest === 'string') edits.manifest = record.manifest
  if (typeof record.meta === 'string') edits.meta = record.meta
  const archives: Record<string, Record<string, string>> = {}
  for (const [archive, entries] of Object.entries(records(record.archives))) {
    const files = texts(entries)
    if (Object.keys(files).length > 0) archives[archive] = files
  }
  if (Object.keys(archives).length > 0) edits.archives = archives
  return edits
}

/** The edits a set of changes makes of the ones before: a file's text replaced, or put back. */
function mergeEdits(before: BundleEdits, changes: readonly FileEdit[]): BundleEdits {
  const edits: BundleEdits = { ...before }
  const put = (file: 'manifest' | 'meta', text: string | null): void => {
    if (text === null) delete edits[file]
    else edits[file] = text
  }
  // The archive maps are copied before a file is set in one: \`before\` stays as it was.
  const archives: Record<string, Record<string, string>> = Object.fromEntries(
    Object.entries(before.archives ?? {}).map(([archive, entries]) => [archive, { ...entries }]),
  )
  for (const { where, text } of changes) {
    if (where.kind === 'manifest' || where.kind === 'meta') put(where.kind, text)
    else {
      const entries = archives[where.archive] ?? {}
      if (text === null) delete entries[where.entry]
      else entries[where.entry] = text
      if (Object.keys(entries).length > 0) archives[where.archive] = entries
      else delete archives[where.archive]
    }
  }
  if (Object.keys(archives).length > 0) edits.archives = archives
  else delete edits.archives
  return edits
}

/** A changed JSON document. One that is not JSON is refused here, before anything is loaded. */
function editedJson(text: string, name: string): unknown {
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new SimHostError(
      'bad_edit',
      \`改过的 \${name} 读不出来：\${reasonOf(error)}\`,
      '多半是多了或少了逗号、引号或括号没配上。' + EDIT_FIX,
    )
  }
}

/** The Lab's description of a bundle as published: none where there is none, or none that is JSON. */
function publishedMeta(text: string | null): unknown {
  try {
    return text === null ? null : JSON.parse(text)
  } catch {
    return null
  }
}

/** The scene's archive, by its path in the bundle, as the manifest names it. */
function archiveOf(document: unknown, projectId: string, sceneId: string): string | null {
  const projects = (document as { projects?: unknown } | null)?.projects
  if (!Array.isArray(projects)) return null
  const project = projects.find((item) => (item as { id?: unknown } | null)?.id === projectId) as
    | { scenes?: unknown }
    | undefined
  const scene = (project?.scenes as unknown[] | undefined)?.find(
    (item) => (item as { id?: unknown } | null)?.id === sceneId,
  ) as { scene?: unknown } | undefined
  return typeof scene?.scene === 'string' ? \`\${projectId}/\${sceneId}/\${scene.scene}\` : null
}

/** The files a person changed, as the page names them. */
function editedNames(
  edits: BundleEdits,
  published: { manifest: string; meta: string | null },
  archive: string | null,
  /** The archive's text files as published; read only where files of it were changed. */
  publishedFiles: Record<string, string>,
): string[] {
  const names: string[] = []
  if (edits.manifest !== undefined && edits.manifest !== published.manifest) names.push('manifest.json')
  if (edits.meta !== undefined && edits.meta !== published.meta) names.push('RoboSim.json')
  if (archive === null) return names
  for (const [entry, text] of Object.entries(edits.archives?.[archive] ?? {})) {
    if (text !== publishedFiles[entry]) names.push(entryName(archive, entry))
  }
  return names
}

/** A file of an archive as the page names it. */
function entryName(archive: string, entry: string): string {
  return \`\${archive.slice(archive.lastIndexOf('/') + 1)} 里的 \${entry}\`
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
  /** The request the scene showing was loaded by, as asked: a change to its files is a change to it. */
  private shown: LoadRequest | null = null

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
  /** The bundle the scene in the viewport was loaded from, as published and as changed. */
  private bundle: SceneBundle | null = null
  private sceneFiles: Promise<SceneFiles> | null = null
  /** The description files a person changed, by bundle; kept in the browser across visits. */
  private readonly kept: Map<string, BundleEdits> = keptEdits()
  /** How many scenes have been loaded: what the panel draws once per load is drawn again for each. */
  private loads = 0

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
      { apply: (changes) => this.applyEdits(changes) },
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
      loads: this.loads,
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
              edits: info.edits,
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

  /** The scene's own files, as the scene runs on them: as published where nobody changed them. */
  private readSceneFiles(): Promise<SceneFiles> {
    if (!this.sceneFiles) this.sceneFiles = this.sceneFilesOf()
    return this.sceneFiles
  }

  private async sceneFilesOf(): Promise<SceneFiles> {
    const bundle = this.bundle
    if (!bundle) return { build_id: '', files: [], scene: { project_id: '', scene_id: '', terminations: {} } }
    const { edits, published, archive } = bundle
    const files: (SceneFile | SceneNote)[] = []
    if (this.meta) {
      files.push({
        name: 'RoboSim.json 里这个场景的部分',
        what: '整个 RoboSim.json 里属于这个场景的那一段，单独列出来好找。要改，改下面的整个文件。',
        text: JSON.stringify(this.meta, null, 2),
        published: '',
        where: null,
      })
    }
    // A document the bundle does not have, and nobody added, is not listed.
    const document = (where: FileWhere, name: string, what: string, was: string | null, now: string | undefined): void => {
      const text = now ?? was
      if (text !== null) files.push({ name, what, text, published: was, where })
    }
    document(
      { kind: 'manifest' },
      'manifest.json',
      '场景包的清单：每个场景有哪些策略，观测、动作、指令、终止条件各由哪些项组成。引擎读的就是它。',
      published.manifest,
      edits.manifest,
    )
    document(
      { kind: 'meta' },
      'RoboSim.json',
      'RoboSim 对场景的说明：名字、描述、按键绑的是哪条指令、终止条件的中文名、每回合从哪里开始。页面和「看内部」读它，引擎不读。',
      published.meta,
      edits.meta,
    )
    if (archive && archive.endsWith('.mjz')) {
      const bytes = await fetchBytes(bundle.baseUrl, archive)
      const was = await readMjz(bytes)
      const now = edits.archives?.[archive] ?? {}
      for (const entry of [...new Set([...Object.keys(was), ...Object.keys(now)])]) {
        const text = now[entry] ?? was[entry] ?? ''
        files.push({
          name: entryName(archive, entry),
          what: '场景的模型（MJCF）：机器人、物体、关节、执行器、重力、时间步长。引擎按这个文件建模型。',
          text,
          published: was[entry] ?? null,
          // Too large to be worked on in a box on a page.
          where: text.length <= LARGEST_EDITABLE ? { kind: 'archive', archive, entry } : null,
        })
      }
      const others = binaryCount(bytes)
      if (others > 0) {
        files.push({
          name: \`\${archive.slice(archive.lastIndexOf('/') + 1)} 里的二进制文件\`,
          text: \`另有 \${others} 个二进制文件（网格、贴图等）。这里原样带着走，不改。\`,
        })
      }
    } else if (archive) {
      files.push({
        name: archive.slice(archive.lastIndexOf('/') + 1),
        text: '模型是编译过的二进制文件，这里看不到内容，也改不了。',
      })
    }
    // The networks are not files of text: said once, under them all.
    files.push({
      name: '策略的网络（policy/*.onnx）与追踪出来的算子（mdp/ 下）',
      text: '训练时导出的二进制，不在这里改。要换一个网络，用顶栏的「载入本地 ONNX」。',
    })
    return {
      build_id: bundle.buildId,
      files,
      scene: { project_id: bundle.projectId, scene_id: bundle.sceneId, terminations: this.meta?.terminations ?? {} },
    }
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
    const reply: Reply = (response) => {
      const withId = { ...response, request_id: message.request_id }
      if (from === 'backend') this.transport.emit(withId)
      else this.transport.emitToPage(withId)
    }
    this.settled(message, reply).catch((error: unknown) => this.report(error, reply))
  }

  /**
   * A load asked for from inside the viewport — a person changing the scene's files — told
   * to the page as any other, and answered here once it is over: resolved when the scene is
   * up on what was asked for, rejected with what went wrong.
   */
  private ask(message: WsToHost): Promise<void> {
    const reply: Reply = (response) => this.transport.emitToPage(response)
    return this.settled(message, reply).catch((error: unknown) => {
      this.report(error, reply)
      throw error
    })
  }

  /** Runs the message once the one before it is done; rejects with what its handling threw. */
  private settled(message: WsToHost, reply: Reply): Promise<void> {
    // A tool call may run for seconds, and one runs at a time, on a queue of its own: a ping, a
    // pause or a load is not kept waiting behind an arm's journey.
    if (message.type === 'tool_call') {
      return this.tools
        .submit(message)
        .then((outcome) =>
          reply({
            type: 'tool_result',
            call_id: message.call_id,
            session_id: message.session_id,
            source: 'sim',
            ...outcome,
          }),
        )
    }
    const task = this.queue.then(() => this.dispatch(message, reply))
    this.queue = task.catch(() => undefined)
    return task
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
    const { edits, before } = this.askEdits(message)
    // Edits named in the message replace the ones kept for the bundle, and are kept from then
    // on: a later load that names none — a retry, a policy switch — finds them there.
    this.lastLoad = { ...message, edits: undefined }
    this.loading = true
    let up = false
    try {
      await this.loadScene(message, edits)
      up = true
    } catch (error) {
      // Said after the fact where the scene is up all the same: on its own policy, a person's
      // model having failed; on the files as they were, changed files having been refused.
      const saidLate = error instanceof SimHostError && error.code === 'own_policy_failed'
      if (saidLate) up = true
      if (!(error instanceof SimHostError) || error.code !== 'bad_edit') throw error
      // What to go on with: what was kept before this message asked for changes of its own. A
      // message that named none loaded what was kept, and that would not load: nothing is kept
      // then, and the scene runs as published — nobody is left with a bundle they cannot open.
      const back = message.edits === undefined ? {} : before
      this.keepEdits(message.build_id, back)
      this.status.show('改过的文件没能加载，正在放回原来的文件…')
      await this.loadScene(message, back)
      up = true
      throw hasEdits(before) && !hasEdits(back) ? new SimHostError('bad_edit', error.message, EDIT_FORGOTTEN) : error
    } finally {
      this.loading = false
      // "Retry" asks for the scene with its own policy: a file that did not go on is not sent again.
      if (this.lastLoad.policy_file && this.lastLoad.policy_file.name !== this.loaded?.info.policy_file?.name) {
        this.lastLoad = { ...this.lastLoad, policy_file: undefined }
      }
      if (up) this.shown = this.lastLoad
    }
  }

  /** The edits the message asks to load with; those kept for its bundle where it names none. */
  private askEdits(message: LoadRequest): { edits: BundleEdits; before: BundleEdits } {
    const before = this.kept.get(message.build_id) ?? {}
    if (message.edits === undefined) return { edits: before, before }
    const edits = message.edits === null ? {} : cleanEdits(message.edits)
    if (!this.keepEdits(message.build_id, edits)) {
      throw new SimHostError(
        'edits_unkept',
        '浏览器里存不下这些修改：这个页面的本地存储满了，或者被挡住了',
        '修改要存在这个浏览器里，下次打开才还在，所以这些修改没有应用。清掉一些网站数据再试。',
      )
    }
    return { edits, before }
  }

  /**
   * Keeps a bundle's changed files in the browser, in place of whatever was kept. False where
   * there was no room for them, and then nothing has changed.
   */
  private keepEdits(build: string, edits: BundleEdits): boolean {
    const had = this.kept.get(build)
    try {
      if (hasEdits(edits)) this.kept.set(build, edits)
      else this.kept.delete(build)
      if (this.kept.size > 0) localStorage.setItem(EDITS_KEY, JSON.stringify(Object.fromEntries(this.kept)))
      else localStorage.removeItem(EDITS_KEY)
      return true
    } catch {
      if (had) this.kept.set(build, had)
      else this.kept.delete(build)
      return false
    }
  }

  /**
   * Changes the scene's description files and loads the scene again on them. Each change
   * names a file and its new text, null being the file as published; null in place of all of
   * them puts every file of the bundle back.
   */
  applyEdits(changes: readonly FileEdit[] | null): Promise<void> {
    const { build_id } = this.needScene().info
    // Asked for as it was asked for: a project and a scene left to the bundle's default are
    // left so again, and so are the policy, the seed and a person's own model — so that what
    // the change does is seen against the episode before it.
    const shown = this.shown
    if (!shown || shown.build_id !== build_id) throw new SimHostError('no_scene', '这个场景不是这样加载进来的，改不了它的文件')
    const edits = changes === null ? null : mergeEdits(this.kept.get(build_id) ?? {}, changes)
    return this.ask({ ...shown, edits })
  }

  private async loadScene(message: LoadRequest, edits: BundleEdits): Promise<void> {
    // Whatever an agent had asked of the old scene is not carried into the new one.
    this.tools.abort()
    // The site's own copy of the bundle — \`sim/<build_id>/\` under whatever path the app itself is
    // at — unless the message says it is served from somewhere else.
    const baseUrl = \`\${(message.base_path ?? \`\${import.meta.env.BASE_URL}sim/\${message.build_id}/\`).replace(/\\/+$/, '')}/\`
    const absolute = new URL(baseUrl, window.location.href).href
    // Seeded before the load, because the first episode starts inside it.
    random.seed(message.seed ?? Number.NaN)

    // Each file of the bundle is fetched once per load, whoever asks: the manifest's reader,
    // the engine, the look taken at a changed archive.
    const fetched = new Map<string, Promise<ArrayBuffer>>()
    const bytes = (relPath: string): Promise<ArrayBuffer> => {
      let got = fetched.get(relPath)
      if (!got) fetched.set(relPath, (got = fetchBytes(absolute, relPath)))
      return got
    }
    const source: ByteSource = (relPath) => {
      // An archive with changed files is the published one, rewritten around them.
      const changed = edits.archives?.[relPath]
      return changed && Object.keys(changed).length > 0
        ? async () => rewriteMjz(await bytes(relPath), changed)
        : async () => bytes(relPath)
    }

    const [manifestText, metaText] = await Promise.all([
      fetchText(\`\${baseUrl}manifest.json\`, '场景包的 manifest.json'),
      fetchText(\`\${baseUrl}RoboSim.json\`, '场景包的 RoboSim.json').catch(() => null),
    ])
    const published = { manifest: manifestText, meta: metaText }
    const manifest = edits.manifest === undefined ? JSON.parse(manifestText) : editedJson(edits.manifest, 'manifest.json')
    const catalog: Catalog = await (async () => {
      const reader = await loadManifestReader()
      try {
        return reader.parseManifest(manifest, source)
      } catch (error) {
        // The reader refuses paths outside the bundle and names it does not know: in a manifest
        // a person changed, that is the change's doing.
        if (edits.manifest === undefined) throw error
        throw new SimHostError('bad_edit', \`改过的 manifest.json 引擎的清单读取器不接受：\${reasonOf(error)}\`, EDIT_FIX)
      }
    })()
    // What is asked for by id. In a manifest a person changed, something not being there is
    // the change's doing.
    const askedFor = <T>(find: () => T): T => {
      try {
        return find()
      } catch (error) {
        if (edits.manifest === undefined || !(error instanceof SimHostError)) throw error
        throw new SimHostError('bad_edit', \`改过的 manifest.json 里找不到所要的：\${error.message}\`, EDIT_FIX)
      }
    }
    const project = askedFor(() =>
      message.project_id ? this.pick(catalog.projects, message.project_id, '工程') : catalog.projects[0],
    )
    if (!project) throw new SimHostError('empty_build', '这个场景包里没有工程')
    const sceneEntry = askedFor(() =>
      message.scene_id ? this.pick(project.scenes, message.scene_id, '场景') : project.scenes[0],
    )
    if (!sceneEntry) throw new SimHostError('empty_project', \`工程「\${project.name}」里没有场景\`)
    // The Lab's own description: what a scene says of itself to the page. None at all, or
    // none that is JSON as published, is no description; one that is not JSON, when changed,
    // is refused.
    const build: unknown = edits.meta !== undefined ? editedJson(edits.meta, 'RoboSim.json') : publishedMeta(metaText)
    const sceneMeta = sceneDescription(build, project.id, sceneEntry.id)
    // Asked for by id; not asked for at all, the scene's own choice; null, none.
    const asked = message.policy_id === undefined ? (sceneMeta?.default_policy ?? null) : message.policy_id
    const policyEntry = askedFor(() => (asked ? this.pick(sceneEntry.policies, asked, '策略') : null))
    const described = policyEntry ? sceneMeta?.policies.find((policy) => policy.id === policyEntry.id) : undefined
    const role: PolicyRole | null = policyEntry ? (described?.role ?? 'policy') : null
    // What the page calls them, where it says; the bundle's own names otherwise.
    const sceneName = sceneMeta?.name ?? sceneEntry.name
    const policyName = described?.name ?? policyEntry?.name ?? null

    // Changed files go into the archive where they are, never beside what it has: the engine
    // takes the last XML at the archive's root for the model, so one added there would be
    // read in its place.
    const archive = archiveOf(manifest, project.id, sceneEntry.id)
    const archiveEdits = archive === null ? undefined : edits.archives?.[archive]
    let publishedFiles: Record<string, string> = {}
    if (archive !== null && archiveEdits && Object.keys(archiveEdits).length > 0) {
      publishedFiles = await readMjz(await bytes(archive))
      const unknown = Object.keys(archiveEdits).filter((entry) => !(entry in publishedFiles))
      if (unknown.length > 0) {
        const name = archive.slice(archive.lastIndexOf('/') + 1)
        throw new SimHostError(
          'bad_edit',
          \`\${name} 里没有「\${unknown.join('、')}」：这里只改归档里已有的文件，不新增\`,
          EDIT_FIX,
        )
      }
    }
    // Whether the scene that is showing is the one asked for.
    const sameScene =
      this.loaded !== null &&
      this.loaded.baseUrl === baseUrl &&
      this.loaded.projectId === project.id &&
      this.loaded.sceneId === sceneEntry.id
    // Changed files the engine reads: the model, or the policy's definition. On them the
    // scene is built again. So it is when there are none now but the scene that is showing
    // was built on some: they stay in its model and its policy until it is built again.
    const changed = edits.manifest !== undefined || Object.keys(archiveEdits ?? {}).length > 0
    const rebuild = changed || (sameScene && this.loaded?.rebuilt === true)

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
    // Held at an episode's end when its policy is changed, the scene goes on with the new
    // policy's first episode, as a scene newly loaded does; paused by hand, it stays paused.
    const standing = engine.getState()
    const resume = sameScene && standing.mdp.frozenBy != null
    this.status.show(\`正在加载「\${sceneName}」…\`)
    /** Puts a policy in the engine: the scene built again around it, or else the policy swapped in place. */
    const install = async (policy: PolicyInput | null): Promise<void> => {
      sceneInput.policy = policy
      if (sameScene && !rebuild) await engine.setPolicy(policy)
      else await engine.loadScene(sceneInput)
    }
    /** Why the engine would not run what it was given. Changed files come first: the scene will be loaded again without what was changed since, which is for the caller to do. */
    const blame = (error: unknown): SimHostError =>
      changed
        ? new SimHostError('bad_edit', \`改过的文件放进「\${sceneName}」后引擎没能加载：\${reasonOf(error)}\`, EDIT_FIX)
        : this.loadFailed(sceneName, error)
    // Set when the slot took a person's own model and the engine could not run it: the scene
    // goes on with its own policy, and the page hears of the file once it is up.
    let failure: SimHostError | null = null
    try {
      await install(policyInput)
    } catch (error) {
      if (!own) throw blame(error)
      // What the file declares of itself fit; its graph did not. The engine keeps nothing of a
      // policy that fails, so the scene's own goes back in rather than none.
      failure = new SimHostError(
        'own_policy_failed',
        \`「\${own.shown.name}」放上了「\${sceneName}」的策略位，引擎却没能运行它：\${reasonOf(error)}\`,
        '文件声明的输入输出是对的，问题在计算图里面。场景已经放回自己的策略在跑；换一个导出的文件再试。',
      )
      policyInput = bundled
      this.status.show(\`「\${own.shown.name}」没能运行，正在放回「\${sceneName}」自己的策略…\`)
      own = null
      try {
        await install(policyInput)
      } catch (again) {
        throw blame(again)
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
    // A scene built again comes up running, whatever it was: paused by hand, it is paused again.
    else if (rebuild && standing.phase === 'paused') engine.pause()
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
      edits: editedNames(edits, published, archive, publishedFiles),
    }
    this.loaded = { baseUrl, projectId: project.id, sceneId: sceneEntry.id, info, rebuilt: changed }
    this.bundle = { baseUrl: absolute, buildId: message.build_id, projectId: project.id, sceneId: sceneEntry.id, published, edits, archive }
    // The panel reads the files of the scene that is up now, and draws itself again for it.
    this.sceneFiles = null
    this.loads += 1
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
      edits: [...(this.loaded?.info.edits ?? [])],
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
`,zt=`/**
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
`,Vt=`/**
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
`,Jt=`/**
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
`,Gt=`/**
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

`;class Kt{typed=new Map;outcome=null;pending=!1;open=!1;openGroups=new Map}const Ie=(s,e)=>`${s}|${JSON.stringify(e)}`,Xt="RoboSim 场景描述文件的修改",Yt=s=>s instanceof Error?s.message:String(s);function Zt(s){const e=s&&typeof s=="object"?s:null;return e?e.kind==="manifest"||e.kind==="meta"?!0:e.kind==="archive"&&typeof e.archive=="string"&&typeof e.entry=="string":!1}function Qt(s,e){let n;try{n=JSON.parse(s)}catch(o){return`不是 JSON（${Yt(o)}）`}const t=n&&typeof n=="object"?n:null;if(!t||!Array.isArray(t.files))return"不是「导出修改」写出来的文件";if(t.build_id!==e)return`是给场景包「${String(t.build_id)}」的，这里是「${e}」`;const i=[];for(const o of t.files){const r=o&&typeof o=="object"?o:null;if(!r||!Zt(r.where)||typeof r.text!="string")return"里有一项不是「哪个文件、什么文字」";i.push({where:r.where,text:r.text})}return i}const es=[{file:"plugins.ts",what:"每个控制步看到的状态：观测项、指令项、回合的记录",text:Vt},{file:"arms.ts",what:"一个回合怎样算结束、每回合开始时怎样复位",text:Ht},{file:"ik.ts",what:"逆运动学：捏合点与工具俯仰 → 关节目标；夹爪与抓取",text:zt},{file:"scripts.ts",what:"演示脚本：抓取放置、双臂叠毛巾",text:Jt},{file:"tools.ts",what:"对话指令的工具：move / hold / capture_scene / finish",text:Gt},{file:"host.ts",what:"仿真宿主：帧循环、按键、回合上报",text:Ut}];class ns{constructor(e,n,t,i,o=()=>{}){this.view=n,this.files=t,this.edits=i,this.onChange=o,this.button=u("button","RoboSim-internals-toggle","看内部"),this.button.type="button",this.button.title="这一刻的数字、场景文件和正在运行的代码（快捷键 I）",this.button.setAttribute("aria-expanded","false"),this.button.setAttribute("aria-controls","RoboSim-internals"),this.button.addEventListener("click",()=>this.toggle());const r=u("button","RoboSim-internals-close","收起");r.type="button",r.addEventListener("click",()=>this.hide());const a=u("header","RoboSim-internals-head");a.append(u("strong","","看内部"),u("p","RoboSim-internals-lead","画面里正在发生的事，连同它的数字、场景文件和正在运行的代码。"),r),this.body=u("div","RoboSim-internals-body"),this.drawer=u("aside","RoboSim-internals"),this.drawer.hidden=!0,this.drawer.id="RoboSim-internals",this.drawer.setAttribute("aria-label","看内部"),this.drawer.append(a,this.body),e.append(this.button,this.drawer)}view;files;edits;onChange;button;drawer;body;updates=[];latest={scene:null,loop:ts(),arms:[],loads:0};builtFor="";open=!1;drawnAt=0;drafts=new Kt;hideButton(){this.button.hidden=!0}get isOpen(){return this.open}toggle(){this.open?this.hide():this.show()}show(){this.open||(this.open=!0,this.drawer.hidden=!1,this.button.classList.add("is-open"),this.button.setAttribute("aria-expanded","true"),this.draw(performance.now(),!0),this.onChange(!0))}hide(){this.open&&(this.open=!1,this.drawer.hidden=!0,this.button.classList.remove("is-open"),this.button.setAttribute("aria-expanded","false"),this.onChange(!1))}tick(e){this.open&&this.draw(e,!1)}draw(e,n){if(!n&&e-this.drawnAt<200)return;this.drawnAt=e,this.latest=this.view();const t=this.latest,i=[t.loads,t.scene?.key??"",t.loop.obs.names.join(","),t.loop.action.names.join(","),t.loop.commands.map(o=>o.id).join(","),t.arms.map(({name:o,arm:r})=>`${o}:${r.joints.join(",")}`).join(";")].join("|");i!==this.builtFor&&(this.builtFor=i,this.updates.length=0,this.body.replaceChildren(),t.scene&&this.body.append(ss(t.scene)),this.body.append(os(()=>this.latest.loop,this.updates)),t.arms.forEach((o,r)=>{const a=()=>this.latest.arms[r];this.body.append(ls(()=>a()?.name??"",()=>a()?.arm,()=>a()?.gripper??null,()=>this.latest.loop.commands,this.updates))}),this.body.append(cs(this.files,this.edits,this.drafts,this.updates),bs()));for(const o of this.updates)o()}}function ts(){return{running:!1,heldBy:null,episode:0,step:0,time:0,controlDt:0,fps:0,realTimeFactor:0,policy:null,obs:{names:[],values:[]},action:{names:[],values:[]},commands:[],terminations:[]}}function ss(s){const e=u("details","RoboSim-internals-section");e.open=!0,e.append(u("summary","",`场景：${s.name}`));const n=[["标识",`${s.key}`],["机器人",s.robot??"（未写明）"],["策略",is(s.policy)],["它做什么",s.description],["每回合开始",s.reset?.summary??"（未写明）"],["描述文件",s.edits.length>0?`改过 ${s.edits.length} 个：${s.edits.join("、")}`:"和发布时的一样"]];if(s.reset?.note&&n.push(["要知道",s.reset.note]),e.append(ys(n)),s.simplifications.length>0){const t=u("p","RoboSim-internals-label","这个场景省略了什么"),i=u("ul","RoboSim-internals-list");for(const o of s.simplifications)i.append(u("li","",o));e.append(t,i)}return e}function is(s){if(!s.id)return"不带策略：机器人只受物理约束";const e=s.name??s.id;return s.role==="policy"?`${e}（${s.id}）`:`${e}：动作来自人的按键、演示脚本或对话指令，不来自网络`}function os(s,e){const n=u("details","RoboSim-internals-section");n.open=!0,n.append(u("summary","","这一步：观测 → 策略 → 动作 → 物理 → 终止判定"));const t=u("div","RoboSim-internals-strip"),i=u("span","RoboSim-internals-node"),o=u("span","RoboSim-internals-node"),r=u("span","RoboSim-internals-node"),a=u("span","RoboSim-internals-node"),l=u("span","RoboSim-internals-node");for(const d of[i,o,r])t.append(d,u("i","","→"));t.append(a,u("i","","→"),l),n.append(t),e.push(()=>{const d=s();i.textContent=`观测 ${d.obs.values.length} 维`,o.textContent=d.policy?`策略 ${d.policy}`:"没有策略",r.textContent=`动作 ${d.action.values.length} 维`,a.textContent=`物理 ${d.controlDt>0?Math.round(1/d.controlDt):"?"} Hz`;const m=d.terminations.filter(g=>g.active).map(g=>g.label);l.textContent=m.length>0?`终止判定：${m.join("、")}`:"终止判定：都不成立",l.classList.toggle("is-on",m.length>0)});const h=u("p","RoboSim-internals-status");n.append(h),e.push(()=>{const d=s(),m=d.realTimeFactor>0?` · 实时 ×${d.realTimeFactor.toFixed(2)}`:"",g=d.heldBy?`回合结束，停在最后一帧 — ${d.heldBy}（R 键开始下一回合）`:d.running?"运行中":"已暂停";h.textContent=`第 ${d.episode} 回合 · 第 ${d.step} 步 · ${d.time.toFixed(2)} 秒 · ${g} · ${Math.round(d.fps)} fps${m}`,h.classList.toggle("is-paused",!d.running)});const c=s(),p=(d,m)=>d.length>0?d.length:m.length;return n.append(mn("观测：策略在这一步拿到的",()=>s().obs.names,()=>s().obs.values,p(c.obs.values,c.obs.names),e)),n.append(mn("动作：策略对上面的观测的回答",()=>s().action.names,()=>s().action.values,p(c.action.values,c.action.names),e)),n.append(rs(()=>s().commands,e)),n.append(as(()=>s().terminations,e)),n}function mn(s,e,n,t,i){const o=u("div","RoboSim-internals-block");o.append(u("p","RoboSim-internals-label",s));const r=he(["#","含义","值"],t,3);return i.push(()=>{const a=e(),l=n(),h=l.length>0?l.length:a.length;for(let c=0;c<h;c++)r.cells[c]?.[0]?.replaceChildren(u("span","",String(c+1))),r.cells[c]?.[1]?.replaceChildren(u("span","",a[c]??"—")),r.cells[c]?.[2]?.replaceChildren(u("span","RoboSim-internals-num",J(l[c])))}),o.append(r.root),o}function rs(s,e){const n=s(),t=u("div","RoboSim-internals-block");if(t.append(u("p","RoboSim-internals-label","指令项：按键、演示脚本和对话指令写的都是这些")),n.length===0)return t.append(u("p","RoboSim-internals-empty","这个场景没有指令项")),t;const i=he(["指令","此刻的值","范围"],n.length,3),o=n.map(({min:r,max:a})=>Hn(r,a));return n.forEach(({min:r,max:a},l)=>i.cells[l]?.[2]?.append(o[l]??u("span"),u("span","RoboSim-internals-bar-limits",`${_e(r)} … ${_e(a)}`))),e.push(()=>{s().forEach((r,a)=>{i.cells[a]?.[0]?.replaceChildren(u("span","",`${r.label}（${r.id}）`)),i.cells[a]?.[1]?.replaceChildren(u("span","RoboSim-internals-num",J(r.value))),o[a]?.set(r.value)})}),t.append(i.root),t}function as(s,e){const n=u("div","RoboSim-internals-block");if(n.append(u("p","RoboSim-internals-label","终止条件：任何一条成立，这一回合就结束")),s().length===0)return n.append(u("p","RoboSim-internals-empty","这个场景没有终止条件")),n;const t=he(["条件","此刻"],s().length,2);return e.push(()=>{s().forEach((i,o)=>{t.cells[o]?.[0]?.replaceChildren(u("span","",`${i.label}（${i.name}）`));const r=u("span",i.active?"is-on":"",i.active?"成立":"不成立");t.cells[o]?.[1]?.replaceChildren(r)})}),n.append(t.root),n}function ls(s,e,n,t,i){const o=()=>t().find(m=>m.id===n()),r=u("details","RoboSim-internals-section");r.open=!0;const a=u("summary","","机械臂");r.append(a),i.push(()=>{a.textContent=`机械臂「${s()}」：指令 → 逆运动学 → 关节`});const l=u("p","RoboSim-internals-fact"),h=u("p","RoboSim-internals-fact"),c=u("p","RoboSim-internals-fact"),p=u("p","RoboSim-internals-short");i.push(()=>{const m=e();if(!m)return;l.replaceChildren(u("span","RoboSim-internals-label","捏合点"),document.createTextNode(`目标 ${pn(m.goal.point)} · 实际 ${pn(m.pose.point)} · 相差 ${ws(m.error.point)}`));const g=un(m.goal.axis),w=un(m.pose.axis);h.replaceChildren(u("span","RoboSim-internals-label","工具"),document.createTextNode(`俯仰：指令 ${J(m.command[3])}° · 实际 ${w.toFixed(1)}°（目标 ${g.toFixed(1)}°）· 方向相差 ${vs(m.error.axis)}`));const f=m.held?`捏着 ${m.held}`:"空着",v=o();c.replaceChildren(u("span","RoboSim-internals-label","夹爪"),document.createTextNode(`指令 ${J(v?.value)} · 实际开度 ${Math.max(0,m.opening).toFixed(2)}（0 合上，1 全开）· ${f}`));const b=m.error.point<=.01&&m.error.axis<=.1;p.hidden=b});const d=u("p","RoboSim-internals-fact");return i.push(()=>{const m=e();m&&d.replaceChildren(u("span","RoboSim-internals-label","指令"),document.createTextNode(`x ${J(m.command[0])} · y ${J(m.command[1])} · z ${J(m.command[2])} 米（相对底座）· 俯仰 ${J(m.command[3])}°`))}),p.append(document.createTextNode("手没有到达目标。它停在能到的地方；差多少见上两行，顶着限位的关节在下面标出。"),u("span","RoboSim-internals-note","这个臂竖直的工具只在贴近桌面时做得到，越靠近底座越要竖直。")),r.append(l,h,d,c,p,ds(e,i)),r}function ds(s,e){const n=s(),t=u("div","RoboSim-internals-block");t.append(u("p","RoboSim-internals-label","关节：逆运动学解出的目标，和伺服实际到达的位置"));const i=he(["关节","目标","实际","在行程里的位置（弧度）"],n?.joints.length??0,4),o=(n?.joints??[]).map((r,a)=>Hn(n?.low[a]??0,n?.high[a]??0));return(n?.joints??[]).forEach((r,a)=>i.cells[a]?.[3]?.append(o[a]??u("span"),u("span","RoboSim-internals-bar-limits",`${_e(n?.low[a])} … ${_e(n?.high[a])}`))),e.push(()=>{const r=s();r&&r.joints.forEach((a,l)=>{const h=r.low[l]??0,c=r.high[l]??0,p=r.actual[l]??0;i.cells[l]?.[0]?.replaceChildren(u("span","",a)),i.cells[l]?.[1]?.replaceChildren(u("span","RoboSim-internals-num",J(r.target[l]))),i.cells[l]?.[2]?.replaceChildren(u("span","RoboSim-internals-num",J(p))),o[l]?.set(p),i.cells[l]?.[0]?.classList.toggle("is-limit",p<=h+.0175||p>=c-.0175)})}),t.append(i.root,u("p","RoboSim-internals-note","标红的关节已经到了限位。角度的单位是弧度。")),t}function cs(s,e,n,t){const i=u("details","RoboSim-internals-section");i.open=n.open,i.append(u("summary","","场景文件：它运行的模型，和它由以生成的定义 — 能看，也能改"));const o=u("div"),r=u("p","RoboSim-internals-empty","展开后读取…");o.append(r),i.append(o);let a=!1;const l=()=>{a||(a=!0,s().then(h=>hs(o,h,e,n,t)).catch(h=>{o.replaceChildren(u("p","RoboSim-internals-empty is-failed",`读取失败：${String(h)}`))}))};return i.addEventListener("toggle",()=>{n.open=i.open,i.open&&l()}),n.open&&l(),i}function hs(s,e,n,t,i){s.replaceChildren();const o=e.build_id,r=u("button","RoboSim-internals-button is-primary","应用并重新加载"),a=u("button","RoboSim-internals-button","全部恢复原样"),l=u("button","RoboSim-internals-button","导出修改"),h=u("button","RoboSim-internals-button","导入修改"),c=u("input"),p=u("p","RoboSim-internals-outcome");c.type="file",c.accept=".json,application/json",c.hidden=!0,c.setAttribute("aria-label","要导入的修改文件");const d=u("div","RoboSim-internals-toolbar");d.append(r,a,l,h,c),s.append(u("p","RoboSim-internals-note is-lead","这些是这个场景赖以运行的描述文件。每个文件上面的参数表列的是文件里有名字的数：在这里改，写进的是下面文件里的那几个字符，别处照旧；也可以直接在框里改。点「应用并重新加载」，场景就按改过的文件重新加载。修改保存在这个浏览器里（按场景包），下次打开还在，也能导出成一份文件带到别处导入；引擎不认的修改会被拒绝，场景照旧按改动之前的文件运行，原因写在下面。"),d,p),i.push(()=>{r.disabled=a.disabled=l.disabled=h.disabled=t.pending,p.textContent=t.outcome?.text??"",p.hidden=t.outcome===null,p.classList.toggle("is-failed",t.outcome!==null&&!t.outcome.ok)});const m=async(f,v)=>{t.pending=!0,t.outcome={ok:!0,text:"正在按这些文件重新加载场景…"};try{await n.apply(f),t.outcome={ok:!0,text:v}}catch(b){t.outcome={ok:!1,text:b instanceof Error?b.message:String(b)}}finally{t.pending=!1}},g=[];for(const f of e.files){if(!("where"in f)){s.append(u("p","RoboSim-internals-plain",`${f.name}：${f.text}`));continue}if(f.where===null){const A=u("details","RoboSim-internals-file");A.append(u("summary","",f.name),u("p","RoboSim-internals-note",f.what),zn(f.text.split(`
`))),s.append(A);continue}const v=Ie(o,f.where),b=t.typed.get(v);b!==void 0&&b===f.text&&t.typed.delete(v);const _=u("textarea","RoboSim-internals-edit");_.value=b??f.text,_.spellcheck=!1,_.setAttribute("wrap","off"),_.setAttribute("aria-label",f.name);const S=u("span","RoboSim-internals-badge is-unsaved","还没应用"),T=()=>{const A=_.value!==f.text;S.hidden=!A,A?t.typed.set(v,_.value):t.typed.delete(v)};_.addEventListener("input",T),T();const y=u("button","RoboSim-internals-button is-small","改回发布时的内容");y.type="button",y.disabled=f.published===null,y.addEventListener("click",()=>{_.value=f.published??"",T()});const k=u("p","RoboSim-internals-filehead");k.append(u("strong","",f.name)),f.text!==f.published&&k.append(u("span","RoboSim-internals-badge is-edited","已修改")),k.append(S,y);const x=u("div","RoboSim-internals-editfile");x.append(k,u("p","RoboSim-internals-note",f.what),_);const j=ms(f,e.scene);j&&x.insertBefore(gs(j,_,t,v),_),s.append(x),g.push({file:f,area:_,note:T})}r.type="button",r.addEventListener("click",()=>{const f=g.flatMap(({file:v,area:b})=>v.where===null||b.value===v.text?[]:[{where:v.where,text:b.value===v.published?null:b.value}]);if(f.length===0){t.outcome={ok:!0,text:"这些文件和场景正在用的一样，没有要应用的改动。"};return}m(f,`已按改过的 ${f.length} 个文件重新加载。`)}),a.type="button",a.addEventListener("click",()=>{if(window.confirm("把这个场景包里改过的描述文件全部改回发布时的内容，并重新加载场景？")){for(const f of t.typed.keys())f.startsWith(`${o}|`)&&t.typed.delete(f);m(null,"已全部改回发布时的文件，场景重新加载了。")}}),l.type="button",l.addEventListener("click",()=>{const f=e.files.flatMap(b=>"where"in b&&b.where!==null&&b.text!==b.published?[{where:b.where,text:b.text}]:[]);if(f.length===0){t.outcome={ok:!0,text:"没有改过的文件，没有什么可导出。"};return}const v=u("a");v.href=URL.createObjectURL(new Blob([JSON.stringify({format:Xt,build_id:o,files:f},null,2)],{type:"application/json"})),v.download=`${o}.edits.json`,v.click(),setTimeout(()=>URL.revokeObjectURL(v.href),1e3),t.outcome={ok:!0,text:`导出了 ${f.length} 个文件的修改：${v.download}${g.some(({file:b,area:_})=>_.value!==b.text)?"（框里还没应用的改动不在里面）":""}`}}),h.type="button",h.addEventListener("click",()=>c.click()),c.addEventListener("change",()=>{const f=c.files?.[0];c.value="",f&&f.text().then(v=>w(v,f.name))});const w=async(f,v)=>{const b=Qt(f,o);if(typeof b=="string"){t.outcome={ok:!1,text:`「${v}」导入不了：${b}`};return}for(const{where:_,text:S}of b){const T=g.find(({file:y})=>y.where!==null&&Ie(o,y.where)===Ie(o,_));T&&(T.area.value=S,T.note())}await m(b,`导入了 ${b.length} 个文件的修改，场景按它们重新加载。`)}}function ms(s,e){return s.where===null?null:s.where.kind==="manifest"?n=>Ft(n,e.project_id,e.scene_id,e.terminations):s.where.kind==="archive"?n=>/^\s*(<\?xml|<!--|<mujoco)/.test(n)?{parameters:Pt(n)}:{parameters:[]}:null}let ps=0;const us=s=>new Map(s.map(e=>[e.id,e])),fs=(s,e)=>s.size===e.length&&e.every(({parameter:n})=>{const t=s.get(n.id);return t!==void 0&&t.label===n.label&&t.group===n.group&&t.locked===n.locked});function gs(s,e,n,t){const i=u("div","RoboSim-internals-params");let o=[],r=0,a=!1;const l=p=>{const d=p.parameter.tokens.length,m=Bt(p.input.value,d);if(m===null){p.input.classList.add("is-invalid"),p.input.setAttribute("aria-invalid","true"),p.input.title=`要 ${d} 个数，用空格隔开`;return}if(p.input.classList.remove("is-invalid"),p.input.removeAttribute("aria-invalid"),p.input.title=p.parameter.note??"",m.join(" ")===p.parameter.tokens.join(" "))return;const g=e.scrollTop,w=e.scrollLeft;a=!0;try{e.value=Wt(e.value,p.parameter.spans,m),e.dispatchEvent(new Event("input",{bubbles:!0}))}finally{a=!1}e.scrollTop=g,e.scrollLeft=w,c()},h=p=>{i.replaceChildren(),o=[],i.hidden=p.parameters.length===0;const d=new Map;for(const m of p.parameters)d.set(m.group,[...d.get(m.group)??[],m]);for(const[m,g]of d){const w=`${t}|${m}`,f=u("details","RoboSim-internals-params-group"),v=n.openGroups.get(w);f.open=v!==void 0?v:g.length<=10;let b=!0;f.addEventListener("toggle",()=>{b||n.openGroups.set(w,f.open)}),window.setTimeout(()=>{b=!1},0),f.append(u("summary","",`${m}（${g.length}）`));const _=he(["参数","值","单位"],g.length,3);g.forEach((S,T)=>{const y=_.cells[T]??[],k=u("span",S.note?"is-noted":"",S.label);k.title=S.note??"",y[0]?.append(k);const x=u("input","RoboSim-internals-param");x.type="text",x.value=S.tokens.join(" "),x.spellcheck=!1,x.setAttribute("aria-label",S.label);const j={parameter:S,input:x};if(S.locked){x.disabled=!0,x.title=S.locked;const A=u("span","RoboSim-internals-badge is-locked","不起作用");A.title=S.locked,y[1]?.append(x,A)}else x.title=S.note??"",x.addEventListener("input",()=>l(j)),x.addEventListener("blur",()=>{x.value=j.parameter.tokens.join(" "),x.title=j.parameter.note??"",x.classList.remove("is-invalid"),x.removeAttribute("aria-invalid")}),y[1]?.append(x);if(S.hint){const A=u("small","RoboSim-internals-hint",S.hint);A.id=`RoboSim-param-hint-${++ps}`,x.setAttribute("aria-describedby",A.id),y[1]?.append(A)}y[2]?.append(u("span","RoboSim-internals-unit",S.unit??"")),o.push(j)}),f.append(_.root),i.append(f)}for(const m of p.notes??[])i.append(u("p","RoboSim-internals-note",m))},c=()=>{const p=s(e.value),d=us(p.parameters);if(!fs(d,o)){h(p);return}o.forEach(m=>{m.parameter=d.get(m.parameter.id)??m.parameter,m.input.classList.remove("is-invalid"),m.input.removeAttribute("aria-invalid"),document.activeElement!==m.input&&(m.input.value=m.parameter.tokens.join(" "))})};return e.addEventListener("input",()=>{a||(window.clearTimeout(r),r=window.setTimeout(c,250))}),h(s(e.value)),i}function bs(){const s=u("details","RoboSim-internals-section");s.append(u("summary","","正在运行的代码：就是这个仓库里的源文件")),s.append(u("p","RoboSim-internals-note","按原样读入，没有另抄一份。文件在 web/src/sim-host/ 下，带行号。"));for(const e of es){const n=u("details","RoboSim-internals-file");n.append(u("summary","",`${e.file}　${e.what}`),zn(e.text.replace(/\n$/,"").split(`
`))),s.append(n)}return s}function u(s,e="",n){const t=document.createElement(s);return t.className=e,n!==void 0&&(t.textContent=n),t}function ys(s){const e=u("dl","RoboSim-internals-facts");for(const[n,t]of s)e.append(u("dt","",n),u("dd","",t));return e}function he(s,e,n){const t=u("table","RoboSim-internals-table"),i=u("tr");for(const r of s){const a=u("th","",r);a.scope="col",i.append(a)}t.append(i);const o=[];for(let r=0;r<e;r++){const a=u("tr"),l=[];for(let h=0;h<n;h++){const c=u("td");l.push(c),a.append(c)}o.push(l),t.append(a)}return{root:t,cells:o}}function Hn(s,e){const n=u("span","RoboSim-internals-bar"),t=u("i");return n.append(t),n.set=i=>{const o=e-s,r=o>0?Math.min(1,Math.max(0,(i-s)/o)):.5;t.style.left=`${r*100}%`},n}function _e(s){return s===void 0||!Number.isFinite(s)?"—":s.toFixed(2).replace("-0.00","0.00")}function J(s){if(s===void 0||!Number.isFinite(s))return"—";const e=Math.abs(s)>=100?1:Math.abs(s)>=10?2:Math.abs(s)>=1?3:4,n=s.toFixed(e);return n===`-${0 .toFixed(e)}`?0 .toFixed(e):n}const Un=180/Math.PI,pn=s=>`(${J(s[0])}, ${J(s[1])}, ${J(s[2])})`,ws=s=>`${(s*1e3).toFixed(1)} 毫米`,vs=s=>`${(s*Un).toFixed(1)}°`,un=s=>Math.asin(Math.min(1,Math.max(-1,-(s[2]??0))))*Un;function zn(s){const e=String(s.length).length,n=u("pre","RoboSim-internals-code");return n.textContent=s.map((t,i)=>`${String(i+1).padStart(e)}  ${t}`).join(`
`),n}const _s=Math.PI/180,ge=["x","y","z","pitch"],Ne=.25,fn=.3,gn=.03,bn=.25,ie=1e-5,ks=.005,js=.05,yn=[0,0,-50],xs=.2,Ss=.9,Ue=new Map;class Es{constructor(e,n,t){this.name=e;const i=t.mjModel;if(!i||!t.mjData||!t.mujoco)throw new Error("RoboSim_ik：构造时拿不到 MuJoCo 模型或模块");this.model=i,this.data=t.mjData,this.mujoco=t.mujoco,this.scratch=new t.mujoco.MjData(i),this.jacp=new Float64Array(3*i.nv),this.jacr=new Float64Array(3*i.nv);const o=ve(n.joints),r=o.map(l=>ee(i,l));if(r.length===0||r.some(l=>l<0))throw new Error(`RoboSim_ik：模型里没有这些关节：${o.join("、")}`);this.addresses=r.map(l=>i.jnt_qposadr[l]??0),this.dofs=r.map(l=>i.jnt_dofadr[l]??0),this.low=r.map(l=>E(i.jnt_range,2*l)),this.high=r.map(l=>E(i.jnt_range,2*l+1)),this.site=Q(i,i.name_siteadr,i.nsite,n.site,"站点"),this.base=Q(i,i.name_bodyadr,i.nbody,n.base,"刚体");const a=String(n.gripper_joint).slice(0,-7);if(this.gripper=ee(i,String(n.gripper_joint)),this.gripper<0)throw new Error(`RoboSim_ik：模型里没有关节「${String(n.gripper_joint)}」`);if(this.jaws=Q(i,i.name_bodyadr,i.nbody,`${a}gripper`,"刚体"),this.markers=this.findMarkers(a),this.link=this.markers?this.model.body_parentid[this.markers[0]?.bead??0]??0:-1,this.speed=Number(n.speed)>0?Number(n.speed):.1,this.closedBelow=n.gripper_closed_below===void 0?xs:Number(n.gripper_closed_below),this.openAbove=n.gripper_open_above===void 0?Ss:Number(n.gripper_open_above),this.home=Array.isArray(n.home)?n.home.map(Number):[0,0,0,90],this.names=o,this.outputs=new Float32Array(o.length),this.q=this.addresses.map(l=>this.data.qpos[l]??0),this.point=this.pose(this.q).point,this.jacobianWorks=this.probeJacobian(),this.inputs=n.ui?.inputs??[],this.inputs.length!==ge.length)throw new Error("RoboSim_ik：需要 x、y、z、pitch 四个输入");for(const l of this.inputs){const h=String(l.name);if(!ge.includes(h))throw new Error(`RoboSim_ik：不认识的输入「${String(l.name)}」`);this.sliders.set(h,{min:Number(l.min),max:Number(l.max),value:Number(l.default)})}this.grasps=Object.entries(n.grasp??{}).map(([l,h])=>{const c=h??{};return{name:l,body:Q(i,i.name_bodyadr,i.nbody,l,"刚体"),point:Cn(c.point??[0,0,0],`RoboSim_ik：grasp.${l}.point`),radius:Number(c.radius),kind:c.kind==="connect"?"connect":"weld",equality:Q(i,i.name_eqadr,i.neq,`grip_${a}gripper_${l}`,"抓取约束")}}),Ue.set(e,this)}name;model;data;mujoco;scratch;jacp;jacr;jacobianWorks;addresses;dofs;low;high;site;base;jaws;gripper;markers;link;grasps;inputs;sliders=new Map;home;speed;closedBelow;openAbove;outputs;names;q;point;holding=null;stale=!0;lastTime=0;getCommand(){return this.outputs}getUiConfig(){return{inputs:this.inputs.slice()}}getUiValue(e){return this.sliders.get(e)?.value}setValue(e,n){const t=this.sliders.get(e);return t?(t.value=Math.min(t.max,Math.max(t.min,n)),t.value):0}reset(){ge.forEach((e,n)=>this.setValue(e,this.home[n]??0)),this.holding=null,this.stale=!0}update(e){if(!(e>0))return;(this.stale||this.data.time<this.lastTime)&&this.resync(),this.lastTime=this.data.time;const n=this.goal(),t=this.speed*e,i=Z(n.point,this.point),o=ne(i);this.point=o>t?te(this.point,se(i,t/o)):n.point;const r=this.q.length;for(let a=0;a<4;a++){const l=this.pose(this.q),h=this.jacobian(l),c=Et(h),p=St(h,c);for(let b=0;b<p.length;b++)p[b][b]=(p[b][b]??0)+gn*gn;const d=ue(l.axis,n.axis),m=ne(d),g=[...Z(this.point,l.point),...se(m>fn?se(d,fn/m):d,Ne)],w=Tt(p,h.map((b,_)=>[...b,g[_]??0]));if(!w)break;const f=this.q.map((b,_)=>{const S=(this.high[_]??1)-(this.low[_]??0);return .3*(((this.low[_]??0)+(this.high[_]??0))/2-b)/S}),v=h.map(b=>b.reduce((_,S,T)=>_+S*(f[T]??0),0));for(let b=0;b<r;b++){const _=(c[b]??[]).reduce((y,k,x)=>y+k*E(w[x]??[],r),0);let S=f[b]??0;for(let y=0;y<6;y++)S-=E(w[y]??[],b)*(v[y]??0);const T=Math.max(-bn,Math.min(bn,_+S));this.q[b]=Math.min(this.high[b]??0,Math.max(this.low[b]??0,(this.q[b]??0)+T))}}for(let a=0;a<this.q.length;a++)this.outputs[a]=this.q[a]??0;this.manageGrasp(),this.markGoal()}dispose(){Ue.delete(this.name)}toLocal(e){return Re(this.data.xmat,9*this.base,Z(e,H(this.data.xpos,3*this.base)))}toWorld(e){return te(H(this.data.xpos,3*this.base),fe(this.data.xmat,9*this.base,e))}toLocalDirection(e){return Re(this.data.xmat,9*this.base,e)}goal(){const e=this.sliders.get("x")?.value??0,n=this.sliders.get("y")?.value??0,t=this.sliders.get("z")?.value??0,i=(this.sliders.get("pitch")?.value??90)*_s,o=9*this.base,r=Math.atan2(n,e);return{point:te(H(this.data.xpos,3*this.base),fe(this.data.xmat,o,[e,n,t])),axis:fe(this.data.xmat,o,[Math.cos(i)*Math.cos(r),Math.cos(i)*Math.sin(r),-Math.sin(i)])}}actual(){return{point:H(this.data.site_xpos,3*this.site),axis:Ae(this.data.site_xmat,9*this.site)}}findMarkers(e){const n=i=>Be(this.model,this.model.name_bodyadr,this.model.nbody,`${e}${i}`),t=["","_off"].map(i=>({bead:n(`ik_goal${i}`),tool:n(`ik_tool${i}`)}));return t.some(i=>i.bead<0||i.tool<0)?null:t}markGoal(){const e=this.markers;if(!e||this.link<0)return;const n=this.goal(),{point:t,axis:i}=this.error(),o=t>ks||i>js?1:0,r=te(n.point,se(n.axis,-.035)),a=9*this.link,l=[0,1,2].map(w=>Ae(this.data.xmat,a+w)),h=H(this.data.xpos,3*this.link),c=[0,0,1],p=[1,0,0],d=ue(Math.abs(n.axis[2]??0)<.9?c:p,n.axis),m=se(d,1/ne(d)),g=[m,ue(n.axis,m),n.axis];e.forEach((w,f)=>{const v=f===o;this.hang(w.bead,v?n.point:yn,h,l),this.hang(w.tool,v?r:yn,h,l);const b=[0,0,0],_=g.flatMap((S,T)=>g.map((y,k)=>le(l[T]??b,g[k]??b)));wn(He(_,0),this.model.body_quat,4*w.tool)})}hang(e,n,t,i){const o=Z(n,t);wn(i.map(r=>le(r,o)),this.model.body_pos,3*e)}snapshot(){return{joints:this.names,target:Array.from(this.outputs),actual:this.addresses.map(e=>this.data.qpos[e]??0),low:this.low,high:this.high,command:ge.map(e=>this.sliders.get(e)?.value??0),goal:this.goal(),pose:this.actual(),error:this.error(),opening:this.opening(),held:this.holding}}actualRotation(){return Array.from({length:9},(e,n)=>E(this.data.site_xmat,9*this.site+n))}opening(){const e=E(this.model.jnt_range,2*this.gripper),n=E(this.model.jnt_range,2*this.gripper+1)-e;return n>0?(this.jaw()-e)/n:0}error(){const e=this.actual(),n=this.goal();return{point:ne(Z(e.point,n.point)),axis:Math.acos(Math.min(1,Math.max(-1,le(e.axis,n.axis))))}}remaining(){return ne(Z(this.goal().point,this.point))}body(e){const n=Be(this.model,this.model.name_bodyadr,this.model.nbody,e);return n<0?null:H(this.data.xpos,3*n)}jaw(){return this.data.qpos[this.model.jnt_qposadr[this.gripper]??0]??0}get held(){return this.holding}pose(e){return this.addresses.forEach((n,t)=>{this.scratch.qpos[n]=e[t]??0}),this.mujoco.mj_kinematics(this.model,this.scratch),this.mujoco.mj_comPos(this.model,this.scratch),{point:H(this.scratch.site_xpos,3*this.site),axis:Ae(this.scratch.site_xmat,9*this.site)}}probeJacobian(){try{return this.jacp.fill(0),this.mujoco.mj_jacSite(this.model,this.scratch,this.jacp,this.jacr,this.site),this.jacp.some(e=>e!==0)}catch{return!1}}jacobian(e){const n=this.q.length,t=Array.from({length:6},()=>new Array(n).fill(0));if(this.jacobianWorks)return this.pose(this.q),this.mujoco.mj_jacSite(this.model,this.scratch,this.jacp,this.jacr,this.site),this.dofs.forEach((i,o)=>{for(let r=0;r<3;r++)t[r][o]=E(this.jacp,3*i+r),t[r+3][o]=Ne*E(this.jacr,3*i+r)}),t;for(let i=0;i<n;i++){const o=this.q.slice(),r=(o[i]??0)+ie<=(this.high[i]??0);o[i]=(o[i]??0)+(r?ie:-ie);const a=this.pose(o),l=r?1:-1,h=ue(e.axis,a.axis);for(let c=0;c<3;c++)t[c][i]=l*((a.point[c]??0)-(e.point[c]??0))/ie,t[c+3][i]=Ne*l*(h[c]??0)/ie}return t}resync(){this.q=this.addresses.map(e=>this.data.qpos[e]??0),this.point=this.pose(this.q).point;for(let e=0;e<this.q.length;e++)this.outputs[e]=this.q[e]??0;this.holding=null,this.stale=!1}manageGrasp(){const e=this.jaw();if(this.holding===null){if(e>=this.closedBelow)return;const n=H(this.data.site_xpos,3*this.site),t=this.grasps.find(o=>{const r=te(H(this.data.xpos,3*o.body),fe(this.data.xmat,9*o.body,o.point));return ne(Z(r,n))<o.radius});if(!t)return;const i=11*t.equality;if(t.kind==="weld"){const o=Z(H(this.data.xpos,3*t.body),H(this.data.xpos,3*this.jaws)),r=[0,0,0,...Re(this.data.xmat,9*this.jaws,o)],a=He(jt(this.data.xmat,9*this.jaws,9*t.body),0);[...r,...a].forEach((l,h)=>{this.model.eq_data[i+h]=l})}else for(let o=0;o<3;o++)this.model.eq_data[i+o]=E(this.model.site_pos,3*this.site+o),this.model.eq_data[i+3+o]=t.point[o]??0;this.data.eq_active[t.equality]=1,this.holding=t.name}else if(e>this.openAbove){const n=this.grasps.find(t=>t.name===this.holding);n&&(this.data.eq_active[n.equality]=0),this.holding=null}}}function wn(s,e,n){s.forEach((t,i)=>{e[n+i]=t})}const Ts={commands:{RoboSim_ik:Es}},Vn=/\.(xml|json|txt|obj|mtl|yaml|yml)$/i,Jn=101010256,Gn=33639248,As=67324752,Le=2048;function Ke(s){const e=new DataView(s),n=s.byteLength-22;let t=-1;for(let l=n;l>=Math.max(0,n-65535);l--)if(e.getUint32(l,!0)===Jn){t=l;break}if(t<0)throw new Error("不是 mjz（zip）文件：找不到文件目录");const i=e.getUint16(t+10,!0);let o=e.getUint32(t+16,!0);const r=new TextDecoder,a=[];for(let l=0;l<i;l++){if(e.getUint32(o,!0)!==Gn)throw new Error("mjz 的文件目录读不懂");const h=e.getUint16(o+28,!0),c=e.getUint16(o+30,!0),p=e.getUint16(o+32,!0),d=e.getUint32(o+42,!0),m={name:r.decode(new Uint8Array(s,o+46,h)),method:e.getUint16(o+10,!0),crc:e.getUint32(o+16,!0),packed:e.getUint32(o+20,!0),size:e.getUint32(o+24,!0),flags:e.getUint16(o+8,!0),time:e.getUint16(o+12,!0),date:e.getUint16(o+14,!0),attrs:e.getUint32(o+38,!0),data:d+30+e.getUint16(d+26,!0)+e.getUint16(d+28,!0)};a.push(m),o+=46+h+c+p}return a}async function vn(s){const e={};for(const n of Ke(s)){if(!Vn.test(n.name))continue;const t=s.slice(n.data,n.data+n.packed);e[n.name]=new TextDecoder().decode(n.method===0?t:await Ms(t))}return e}function Rs(s){return Ke(s).filter(e=>!Vn.test(e.name)&&!e.name.endsWith("/")).length}async function Ms(s){const e=new Blob([s]).stream().pipeThrough(new DecompressionStream("deflate-raw"));return new Response(e).arrayBuffer()}const $s=Uint32Array.from({length:256},(s,e)=>{let n=e;for(let t=0;t<8;t++)n=n&1?3988292384^n>>>1:n>>>1;return n>>>0});function Os(s){let e=4294967295;for(let n=0;n<s.length;n++)e=($s[(e^(s[n]??0))&255]??0)^e>>>8;return(e^4294967295)>>>0}function Is(s,e){const n=Ke(s),t=new Map(Object.entries(e));for(const f of t.keys())if(!n.some(v=>v.name===f))throw new Error(`归档里没有「${f}」，这里只改已有的文件`);const i=()=>{throw new Error("改过的场景包太大了，这里重新打包不了")},o=new TextEncoder,r=[],a=[];let l=0,h=0;const c=(f,v,b,_,S)=>{const T=o.encode(f.name);l+30+T.length+S.length>=4294967295&&i();const y=new DataView(new ArrayBuffer(30));y.setUint32(0,As,!0),y.setUint16(4,20,!0),y.setUint16(6,f.flags&Le,!0),y.setUint16(8,v,!0),y.setUint16(10,f.time,!0),y.setUint16(12,f.date,!0),y.setUint32(14,b,!0),y.setUint32(18,S.length,!0),y.setUint32(22,_,!0),y.setUint16(26,T.length,!0);const k=new DataView(new ArrayBuffer(46));k.setUint32(0,Gn,!0),k.setUint16(4,20,!0),k.setUint16(6,20,!0),k.setUint16(8,f.flags&Le,!0),k.setUint16(10,v,!0),k.setUint16(12,f.time,!0),k.setUint16(14,f.date,!0),k.setUint32(16,b,!0),k.setUint32(20,S.length,!0),k.setUint32(24,_,!0),k.setUint16(28,T.length,!0),k.setUint32(38,f.attrs,!0),k.setUint32(42,l,!0),r.push(new Uint8Array(y.buffer),T,S),a.push(new Uint8Array(k.buffer),T),l+=30+T.length+S.length,h+=46+T.length},p=(f,v)=>{const b=o.encode(v);c(f,0,Os(b),b.length,b)};let d=0;for(const f of n){const v=t.get(f.name);v===void 0?c(f,f.method,f.crc,f.size,new Uint8Array(s,f.data,f.packed)):p({...f,flags:f.flags|Le},v),d+=1}(d>65535||l+h>=4294967295)&&i();const m=new DataView(new ArrayBuffer(22));m.setUint32(0,Jn,!0),m.setUint16(8,d,!0),m.setUint16(10,d,!0),m.setUint32(12,h,!0),m.setUint32(16,l,!0);const g=new Uint8Array(l+h+22);let w=0;for(const f of[...r,...a,new Uint8Array(m.buffer)])g.set(f,w),w+=f.length;return g.buffer}const Ns={1:"float32",2:"uint8",3:"int8",4:"uint16",5:"int16",6:"int32",7:"int64",8:"string",9:"bool",10:"float16",11:"float64"},_n=1,Xe=new TextDecoder;class me{constructor(e){this.bytes=e}bytes;at=0;get done(){return this.at>=this.bytes.length}byte(){const e=this.bytes[this.at];if(e===void 0)throw new Error("文件在一个字段中间就结束了");return this.at+=1,e}varint(){let e=0;for(let n=0;;n+=7){const t=this.byte();if(e+=(t&127)*2**n,!(t&128))return e}}chunk(){const e=this.varint(),n=this.at+e;if(n>this.bytes.length)throw new Error("文件在一个字段中间就结束了");const t=this.bytes.subarray(this.at,n);return this.at=n,t}skip(e){if(e===0)this.varint();else if(e===1)this.fixed(8);else if(e===2)this.chunk();else if(e===5)this.fixed(4);else throw new Error("读不懂这个文件：不是 ONNX 模型")}fixed(e){if(this.at+e>this.bytes.length)throw new Error("文件在一个字段中间就结束了");this.at+=e}fields(e){for(;!this.done;){const n=this.varint();e(Math.floor(n/8),n%8,this)}}}function de(s,e){const n=[];return new me(s).fields((t,i,o)=>{t===e&&i===2?n.push(o.chunk()):o.skip(i)}),n}function kn(s,e){let n="";return new me(s).fields((t,i,o)=>{t===e&&i===2?n=Xe.decode(o.chunk()):o.skip(i)}),n}function Ls(s){let e=null;return new me(s).fields((n,t,i)=>{n===1&&t===0?e=i.varint():n===2&&t===2?e=Xe.decode(i.chunk()):i.skip(t)}),e}function Ps(s){const e={elementType:0,dims:[]},n=de(s,1)[0];return new me(n??new Uint8Array(0)).fields((t,i,o)=>{t===1&&i===0?e.elementType=o.varint():t===2&&i===2?e.dims=de(o.chunk(),1).map(Ls):o.skip(i)}),e}function Ds(s){const e={name:"",elementType:0,dims:[]};return new me(s).fields((n,t,i)=>{n===1&&t===2?e.name=Xe.decode(i.chunk()):n===2&&t===2?Object.assign(e,Ps(i.chunk())):i.skip(t)}),e}function qs(s){const e=de(new Uint8Array(s),7)[0];if(!e)throw new Error("这个文件里没有计算图，不是 ONNX 模型");const n=new Set(de(e,5).map(i=>kn(i,1))),t=i=>de(e,i).filter(o=>!n.has(kn(o,1))).map(Ds);return{inputs:t(11),outputs:t(12)}}const ze=s=>Ns[s]??`类型 ${s}`,Ve=s=>`[${s.map(e=>typeof e=="number"?e:e||"?").join(", ")}]`,be=s=>`${s.name||"（未命名）"}: ${ze(s.elementType)} ${Ve(s.dims)}`;function Cs(s,e){const n=s.some(i=>typeof i!="number"),t=s.map(i=>typeof i=="number"?i:1);return s.length>2?{ok:t.reduce((i,o)=>i*o,1)===e,open:n}:s.length<2||t[0]!==1?{ok:!1,open:n}:{ok:s[1]===e||typeof s[1]!="number",open:n}}function Fs(s,e){const n=s.some(i=>typeof i!="number"),t=s.reduce((i,o)=>i*(typeof o=="number"?o:1),1);return{ok:n||t===e,open:n}}function Bs(s,e){const[n,...t]=s.inputs,[i]=s.outputs;let o=!1;return{problem:(()=>{if(!n)return"它没有声明输入";if(t.length)return`它要 ${s.inputs.length} 个输入（${s.inputs.map(h=>h.name).join("、")}），而策略位只有一个观测向量可给`;if(n.elementType!==_n)return`它的输入是 ${ze(n.elementType)}，策略位给的是 float32`;const a=Cs(n.dims,e.obs);if(o=a.open,!a.ok)return`它的输入是 ${Ve(n.dims)}，放不下 ${e.obs} 维的观测`;if(!i)return"它没有声明输出";if(i.elementType!==_n)return`它的输出是 ${ze(i.elementType)}，场景要的是 float32 的动作`;const l=Fs(i.dims,e.act);return o||=l.open,l.ok?null:`它的输出是 ${Ve(i.dims)}，不是 ${e.act} 个动作`})(),open:o}}class Ws{element;text;retry;onRetry=null;constructor(e){this.element=document.createElement("div"),this.element.className="RoboSim-sim-status",this.element.hidden=!0,this.text=document.createElement("span"),this.text.className="RoboSim-sim-status-text",this.retry=document.createElement("button"),this.retry.type="button",this.retry.className="RoboSim-sim-retry",this.retry.textContent="重试",this.retry.hidden=!0,this.retry.addEventListener("click",()=>this.onRetry?.()),this.element.append(this.text,this.retry),e.append(this.element)}setRetry(e){this.onRetry=e}show(e){this.text.textContent=e,this.element.classList.remove("is-failed","is-notice"),this.retry.hidden=!0,this.element.hidden=!1}failed(e,n){this.text.textContent=`${e}。${n}`,this.element.classList.remove("is-notice"),this.element.classList.add("is-failed"),this.retry.hidden=this.onRetry===null,this.element.hidden=!1}notice(e,n=12e3){this.text.textContent=e,this.element.classList.remove("is-failed"),this.element.classList.add("is-notice"),this.retry.hidden=!0,this.element.hidden=!1,window.setTimeout(()=>{this.element.classList.contains("is-notice")&&this.text.textContent===e&&this.hide()},n)}hide(){this.element.hidden=!0}}const oe=.2,ye=10,jn=24,Hs=40,Us=.01,zs=.1,Vs=.05,xn=.5,Js=.001,Gs=.01,Ks=1,Xs=1,Ys=180/Math.PI,Sn=["success","failure","give_up"];class V extends Error{}const X=s=>Math.round(s*1e5)/1e5,Pe=s=>s.map(X);function En(s,e,n,t,i){if(s[e]===void 0||s[e]===null)return n;const o=Number(s[e]);if(!Number.isInteger(o)||o<t||o>i)throw new V(`${e} 应是 ${t}–${i} 的整数`);return o}function Tn(s,e,n){if(s[e]===void 0||s[e]===null)return n;const t=Number(s[e]);if(!(t>0))throw new V(`${e} 应是正数`);return t}function Zs(s,e){const n=Array.isArray(s)?s.map(Number):[];if(n.length!==6||n.some(t=>!Number.isFinite(t)))throw new V(`${e} 应写成 [x, y, z, roll, pitch, yaw]：世界坐标下的米与弧度`);return{position:[n[0]??0,n[1]??0,n[2]??0],angles:[n[3]??0,n[4]??0,n[5]??0]}}class Qs{constructor(e){this.context=e}context;claim=null;claimEpisode=-1;queue=Promise.resolve();generation=0;submit(e){const n=this.queue.then(()=>this.execute(e,this.generation));return this.queue=n.catch(()=>{}),n}abort(){this.generation+=1,this.claim=null}async execute(e,n){const t=performance.now(),i=t+this.timeoutOf(e.timeout_s),o={generation:n,until:i};try{return await this.perform(e,o,t)}catch(r){if(!(r instanceof V))throw r;return this.failed(r.message,"planning_rejected",t)}}failed(e,n,t){return{call_ok:!1,error:e,state:this.state(),feedback:{stop_reason:n,no_execution:!0,step_s:oe},remaining_steps:this.remainingSteps(),elapsed_ms:Math.round(performance.now()-t)}}async perform(e,n,t){const i=this.context.episode();this.claimEpisode!==i.number&&(this.claimEpisode=i.number,this.claim=null);const o=e.name==="move"?await this.move(e.arguments,n):e.name==="hold"?await this.hold(e.arguments,n):e.name==="capture_scene"?await this.capture(e.arguments):e.name==="finish"?this.finish(e.arguments):null;if(!o)throw new V(`这个场景没有工具「${e.name}」`);const r=this.context.episode(),a=r.previous,l=r.endedBy!==null;return{call_ok:!0,error:null,state:o.feedback.stop_reason==="native_end"?{...this.state(),episode:i.number,ended:!0,terminated_by:r.endedBy??a?.term??null,native_steps:l?r.steps:a?.steps??0,...a?.episode===i.number&&r.serial!==i.serial?{next_episode_started:Math.max(r.number,i.number+1)}:{}}:this.state(),...o,remaining_steps:o.feedback.stop_reason==="native_end"?0:this.remainingSteps(),elapsed_ms:Math.round(performance.now()-t)}}timeoutOf(e){return Number.isFinite(e)&&e>0?e*1e3:3e4}async move(e,n){if(!Array.isArray(e.targets)||e.targets.length===0)throw new V("move 需要 targets，至少一个");const t=En(e,"max_steps",jn,1,jn),i=Tn(e,"position_tolerance_m",Us),o=Tn(e,"orientation_tolerance_rad",zs),r=e.targets.map((y,k)=>this.plan(y,k));this.needsMotion();for(const y of r){const k=y.arm.toLocal(y.sent),x=[["x",k[0]??0],["y",k[1]??0],["z",k[2]??0],["pitch",this.pitchOf(y)]];for(const[j,A]of x)this.context.setCommand(`${this.commandOf(y)}:${j}`,A);y.opening!==null&&this.context.setCommand(y.gripper,y.opening)}const a=this.context.episode(),l=a.steps+t*ye;let h=1/0,c=a.steps,p=1/0,d=a.steps,m="requested_step_budget";const g=()=>r.map(y=>this.arrival(y,i,o));let w=g();for(;;){const y=this.context.episode();if(y.serial!==a.serial||y.endedBy!==null){y.endedBy!==null&&(w=g()),this.context.pause(),m="native_end";break}if(!y.running){m="paused";break}if(n.generation!==this.generation){m="aborted";break}w=g();const k=Math.max(...w.map(j=>j.position_error_m)),x=Math.max(...w.map(j=>j.orientation_error_rad));if(k<h-Js&&(h=k,c=y.steps),x<p-Gs&&(p=x,d=y.steps),w.every(j=>j.pose_reached&&j.opening!=="pending")){m="pose_reached";break}if(Math.min(y.steps-c,y.steps-d)>=Ks/y.controlDt){m="stalled";break}if(y.steps>=l)break;if(performance.now()>n.until){m="call_timeout";break}await this.context.nextFrame()}const f=this.context.episode(),v=w.every(y=>y.pose_reached),b=r.some(y=>y.opening!==null),_=w.every(y=>y.opening!=="pending"),S=Math.min(t,Math.max(0,Math.ceil((f.steps-a.steps)/ye))),T={};return r.forEach((y,k)=>{const x=w[k];if(!x)return;const j=y.arm.opening();T[y.name]={pose_reached:x.pose_reached,actual_pose:[...y.arm.actual().point.map(X),...on(y.arm.actualRotation(),0).map(X)],target_position:Pe(y.position),execution_target_position:Pe(y.sent),position_error_m:x.position_error_m,orientation_error_rad:x.orientation_error_rad,position_tolerance_m:i,orientation_tolerance_rad:o,opening_reached:x.opening==="not_requested"?null:x.opening!=="pending",opening_status:x.opening,actual_gripper:X(j),target_gripper:y.opening,gripper_command_submitted:y.opening!==null,held:y.arm.held}}),{feedback:{step_s:oe,stop_reason:m,pose_reached:v,targets_reached:v&&(b?_:null),steps_executed:S,executed_native_steps:f.steps-a.steps,no_execution:!1,arms:T}}}needsMotion(){const e=this.context.episode();if(e.endedBy!==null)throw new V(`这一回合已由「${e.endedBy}」结束：要先重置，才能再动`);if(!e.running)throw new V("仿真是暂停的：要先让它继续，才能再动")}plan(e,n){const t=`targets[${n}]`;if(!e||typeof e!="object")throw new V(`${t} 应是一个对象`);const i=e,o=String(i.arm),r=this.context.rua?.arms[o];if(!r||r.kind!=="ik"||!r.gripper)throw new V(`没有名为「${o}」的机械臂`);const a=this.context.arm(r.command);if(i.gripper_opening_m!==void 0)throw new V("这个场景的夹爪没有标定开口距离：请用 0–1 的归一化开度 gripper");let l=null;if(i.gripper!==void 0&&i.gripper!==null&&(l=Number(i.gripper),!(l>=0&&l<=1)))throw new V(`${t}.gripper 应是 0–1 的开度，0 为合上`);const{position:h,angles:c}=Zs(i.pose,`${t}.pose`),p=a.toLocal(h),d=[0,1,2].map(g=>{const[w,f]=this.context.limits(`${r.command}:${["x","y","z"][g]??""}`);return Math.min(f,Math.max(w,p[g]??0))}),m={name:o,arm:a,gripper:r.gripper,position:h,axis:xt(c),opening:l,sent:d};return m.sent=a.toWorld(d),m}pitchOf(e){const[n,t]=this.context.limits(`${this.commandOf(e)}:pitch`),i=e.arm.toLocal(e.sent),o=Math.atan2(i[1]??0,i[0]??0),[r,a,l]=e.arm.toLocalDirection(e.axis),h=(r??0)*Math.cos(o)+(a??0)*Math.sin(o);return Math.min(t,Math.max(n,Math.atan2(-(l??0),h)*Ys))}commandOf(e){return String(this.context.rua?.arms[e.name]?.command)}arrival(e,n,t){const i=e.arm.actual(),o=ne(Z(i.point,e.position)),r=Math.acos(Math.min(1,Math.max(-1,le(i.axis,e.axis)))),a=o<=n&&r<=t,l=e.arm.opening(),h=e.opening!==null&&e.opening<xn&&l<xn&&e.arm.held!==null,c=e.opening===null?"not_requested":h?"holding":Math.abs(l-e.opening)<=Vs?"reached":"pending";return{pose_reached:a,position_error_m:X(o),orientation_error_rad:X(r),opening:c}}async hold(e,n){const t=En(e,"steps",1,1,Hs);this.needsMotion();const i=this.context.episode(),o=i.steps+t*ye;let r="requested_step_budget";for(;;){const l=this.context.episode();if(l.serial!==i.serial||l.endedBy!==null){this.context.pause(),r="native_end";break}if(!l.running){r="paused";break}if(n.generation!==this.generation){r="aborted";break}if(l.steps>=o)break;if(performance.now()>n.until){r="call_timeout";break}await this.context.nextFrame()}const a=this.context.episode();return{feedback:{step_s:oe,stop_reason:r,steps_executed:Math.min(t,Math.max(0,Math.ceil((a.steps-i.steps)/ye))),executed_native_steps:a.steps-i.steps,no_execution:!1,commands_submitted:!1}}}async capture(e){const n=e.cameras;if(Array.isArray(n)&&n.length>0&&!n.includes("viewport"))throw new V("这个场景只有 viewport 一个视角");return{feedback:{cameras:[{name:"viewport",image:await this.context.capture()}]}}}finish(e){const n=String(e.status);if(!Sn.includes(n))throw new V(`status 应是 ${Sn.join("、")} 之一`);const t=typeof e.summary=="string"?e.summary.trim():"";if(!t)throw new V("finish 需要 summary：用一句话说明做到了什么、凭什么判断");const i=this.context.episode(),o=i.previous,r=o&&o.episode===i.number-1&&i.steps<=Xs?o.episode:i.number;return this.claim={episode:r,status:n,summary:t},{feedback:{status:n,summary:t,episode:r,task_success:null}}}state(){const e=this.context.episode(),n={};for(const[t,i]of Object.entries(this.context.rua?.arms??{})){if(i.kind!=="ik"||!i.gripper)continue;const o=this.context.arm(i.command);n[t]={pose:[...o.actual().point.map(X),...on(o.actualRotation(),0).map(X)],gripper:X(o.opening()),gripper_command:X(this.context.current(i.gripper)),held:o.held}}return{episode:e.number,native_steps:e.steps,ended:e.endedBy!==null,terminated_by:e.endedBy,step_s:oe,arms:n,objects:Object.fromEntries(Object.entries(this.context.objects()).map(([t,i])=>[t,Pe(i)]))}}remainingSteps(){const e=this.context.episode();return e.lengthS===null?null:Math.max(0,Math.round((e.lengthS-e.steps*e.controlDt)/oe))}}const ei=100;class $ extends Error{constructor(e,n,t){super(n),this.code=e,this.fix=t,this.name="SimHostError"}code;fix}async function An(s,e){const n=await fetch(new URL(e,s),{cache:"no-cache"});if(!n.ok)throw new Error(`场景文件读取失败：${e}（HTTP ${n.status}）`);return n.arrayBuffer()}const Je="robosim.lab.edits",re="场景已经按改动之前的文件重新加载。回到「看内部 → 场景文件」改好再应用，或把文件改回发布时的内容。",ni="浏览器里保存的这些修改没能加载，已经去掉了；场景按发布时的文件在运行。要再改，回到「看内部 → 场景文件」。",ti=2e5,we=s=>s.manifest!==void 0||s.meta!==void 0||Object.keys(s.archives??{}).length>0;function si(){const s=new Map;try{const e=JSON.parse(localStorage.getItem(Je)??"{}"),n=e&&typeof e=="object"?e:{};for(const[t,i]of Object.entries(n)){const o=Kn(i);we(o)&&s.set(t,o)}}catch{}return s}function Kn(s){const e=r=>r&&typeof r=="object"?r:{},n=r=>Object.fromEntries(Object.entries(e(r)).filter(a=>typeof a[1]=="string")),t=e(s),i={};typeof t.manifest=="string"&&(i.manifest=t.manifest),typeof t.meta=="string"&&(i.meta=t.meta);const o={};for(const[r,a]of Object.entries(e(t.archives))){const l=n(a);Object.keys(l).length>0&&(o[r]=l)}return Object.keys(o).length>0&&(i.archives=o),i}function ii(s,e){const n={...s},t=(o,r)=>{r===null?delete n[o]:n[o]=r},i=Object.fromEntries(Object.entries(s.archives??{}).map(([o,r])=>[o,{...r}]));for(const{where:o,text:r}of e)if(o.kind==="manifest"||o.kind==="meta")t(o.kind,r);else{const a=i[o.archive]??{};r===null?delete a[o.entry]:a[o.entry]=r,Object.keys(a).length>0?i[o.archive]=a:delete i[o.archive]}return Object.keys(i).length>0?n.archives=i:delete n.archives,n}function Rn(s,e){try{return JSON.parse(s)}catch(n){throw new $("bad_edit",`改过的 ${e} 读不出来：${G(n)}`,"多半是多了或少了逗号、引号或括号没配上。"+re)}}function oi(s){try{return s===null?null:JSON.parse(s)}catch{return null}}function ri(s,e,n){const t=s?.projects;if(!Array.isArray(t))return null;const o=t.find(r=>r?.id===e)?.scenes?.find(r=>r?.id===n);return typeof o?.scene=="string"?`${e}/${n}/${o.scene}`:null}function ai(s,e,n,t){const i=[];if(s.manifest!==void 0&&s.manifest!==e.manifest&&i.push("manifest.json"),s.meta!==void 0&&s.meta!==e.meta&&i.push("RoboSim.json"),n===null)return i;for(const[o,r]of Object.entries(s.archives?.[n]??{}))r!==t[o]&&i.push(Xn(n,o));return i}function Xn(s,e){return`${s.slice(s.lastIndexOf("/")+1)} 里的 ${e}`}const Mn=s=>[...s.values()].at(-1),De=(s,e,n)=>Math.min(n,Math.max(e,s)),$n={observations:{...Te.observations,...$e.observations},terminations:{...Te.terminations,...$e.terminations},events:{...Te.events,...$e.events},commands:{...Ts.commands}},On=s=>!!s&&"script"in s;function G(s){return s instanceof Error?s.message:String(s)}function li(s){return Array.isArray(s)?s.filter(e=>typeof e=="string"):[]}function ce(s,e){if(Array.isArray(s))return s.some(t=>ce(t,e));if(!s||typeof s!="object")return!1;const n=s;return n.name===e||Object.values(n).some(t=>ce(t,e))}const Yn="robosim";function di(s){const e=s?.config.observations;if(!s||!e||!("actor"in e)||ce(e,"RoboSim_joint_state"))return s;const n=Object.keys(s.config.commands??{}),t={name:"RoboSim_joint_state"};n.length===1&&(t.command=n[0]);const i=Object.values(s.config.actions??{}).flatMap(o=>{const r=o?.actuator_names;return Array.isArray(r)?r.filter(a=>typeof a=="string"):[]});return i.length>0&&(t.joints=i),{...s,config:{...s.config,observations:{...e,[Yn]:[t]}}}}const Zn=s=>et(s).map(e=>e.slice(e.lastIndexOf("/")+1)),Qn=s=>s?.config.observations?.[Yn]?.[0],ci={lin_vel_x:"前进速度",lin_vel_y:"平移速度",ang_vel_z:"转向角速度"};function hi(s){const e=Zn(s).flatMap(o=>[`${o} 位置`,`${o} 速度`]),n=Qn(s)?.command,i=(typeof n=="string"?s.config.commands?.[n]??null:null)?.ui?.inputs;for(const o of Array.isArray(i)?i:[]){const{name:r,label:a,type:l}=o??{};(l==="slider"||l==="checkbox")&&r&&e.push(ci[r]??a??r)}return e}function Ge(s){return s?.config.policy_joint_names??[]}function et(s){const e=Object.values(s?.config.observations??{});for(const n of e){const t=Array.isArray(n)?n:n?.components??[];for(const i of t){const o=i;if(o?.name==="RoboSim_joint_state"&&Array.isArray(o.joints)){const r=o.joints.filter(a=>typeof a=="string");if(r.length>0)return r}}}return Ge(s)}class mi{constructor(e,n,t,i={}){this.viewport=e,this.transport=n,this.engineVersion=t,this.status=new Ws(e),this.status.setRetry(()=>{this.lastLoad&&this.handle(this.lastLoad,"app")}),this.tools=new Qs(this.toolContext()),this.internals=new ns(e,()=>this.internalsView(),()=>this.readSceneFiles(),{apply:o=>this.applyEdits(o)},o=>this.transport.emitToPage({type:"internals",open:o})),i.internalsButton===!1&&this.internals.hideButton(),window.addEventListener("keydown",this.onKeyDown),window.addEventListener("keyup",this.onKeyUp),window.addEventListener("blur",this.releaseAll),document.addEventListener("visibilitychange",this.onVisibility),requestAnimationFrame(this.loop)}viewport;transport;engineVersion;engine=null;loaded=null;meta=null;controlDt=0;resetReporting="engine";lastLoad=null;shown=null;commandDefaults=new Map;commandLimits=new Map;actionNames=[];gated=new Map;base=new Map;held=new Map;keyed=new Set;pulse=null;pushSign=-1;demo=null;script=null;lastFrameAt=0;tools;observedBodies=[];episodeLengthS=null;lastEnd=null;frames=0;fpsAt=0;fps=0;realTimeAt=0;realTimeTick=0;realTimeFactor=0;lastStateAt=0;loading=!1;engineError=null;lastMdpEpisode=-1;lastEpisodeTime=0;activitySeen=[];reportedEnds=new Set;frameHooks=new Set;queue=Promise.resolve();status;internals;bundle=null;sceneFiles=null;kept=si();loads=0;showInternals(e){e?this.internals.show():this.internals.hide()}internalsView(){const e=this.engine,n=e?.getState(),t=this.episodeFrame(),i=this.loaded?.info,o=i?.contract??{},r=new Map((i?.terminations??[]).map(c=>[c.name,c.label])),a=n?.mdp.frozenBy?.term,l={running:n?.phase==="running",heldBy:a?r.get(a)??this.meta?.terminations[a]??a:null,episode:W.current?.episode??n?.mdp.episode??0,step:this.episodeSteps(),time:e?this.episodeTime():0,controlDt:this.controlDt,fps:this.fps,realTimeFactor:this.realTimeFactor,policy:i?.policy_role==="policy"?i.policy_name??i.policy_id:null,obs:{names:li(o.obs_order),values:t?[...t.obs,...U.rest]:[]},action:{names:this.actionNames,values:t?.action??[]},commands:e&&n?this.commandInfos(n):[],terminations:(n?.mdp.terminations??[]).map(c=>({name:c.name,label:r.get(c.name)??this.meta?.terminations[c.name]??c.name,active:c.active,timeOut:c.timeOut}))},h=this.meta;return{loads:this.loads,scene:h&&i?{key:i.scene_key,id:h.id,name:h.name,description:h.description,robot:h.robot,policy:{id:i.policy_id,name:i.policy_name,role:i.policy_role,action:typeof o.action=="string"?o.action:""},simplifications:h.simplifications,reset:h.reset,edits:i.edits}:null,loop:l,arms:Object.entries(h?.rua?.arms??{}).flatMap(([c,p])=>p.kind==="ik"?[{name:c,arm:this.armTerm(p.command).snapshot(),gripper:p.gripper??null}]:[])}}readSceneFiles(){return this.sceneFiles||(this.sceneFiles=this.sceneFilesOf()),this.sceneFiles}async sceneFilesOf(){const e=this.bundle;if(!e)return{build_id:"",files:[],scene:{project_id:"",scene_id:"",terminations:{}}};const{edits:n,published:t,archive:i}=e,o=[];this.meta&&o.push({name:"RoboSim.json 里这个场景的部分",what:"整个 RoboSim.json 里属于这个场景的那一段，单独列出来好找。要改，改下面的整个文件。",text:JSON.stringify(this.meta,null,2),published:"",where:null});const r=(a,l,h,c,p)=>{const d=p??c;d!==null&&o.push({name:l,what:h,text:d,published:c,where:a})};if(r({kind:"manifest"},"manifest.json","场景包的清单：每个场景有哪些策略，观测、动作、指令、终止条件各由哪些项组成。引擎读的就是它。",t.manifest,n.manifest),r({kind:"meta"},"RoboSim.json","RoboSim 对场景的说明：名字、描述、按键绑的是哪条指令、终止条件的中文名、每回合从哪里开始。页面和「看内部」读它，引擎不读。",t.meta,n.meta),i&&i.endsWith(".mjz")){const a=await An(e.baseUrl,i),l=await vn(a),h=n.archives?.[i]??{};for(const p of[...new Set([...Object.keys(l),...Object.keys(h)])]){const d=h[p]??l[p]??"";o.push({name:Xn(i,p),what:"场景的模型（MJCF）：机器人、物体、关节、执行器、重力、时间步长。引擎按这个文件建模型。",text:d,published:l[p]??null,where:d.length<=ti?{kind:"archive",archive:i,entry:p}:null})}const c=Rs(a);c>0&&o.push({name:`${i.slice(i.lastIndexOf("/")+1)} 里的二进制文件`,text:`另有 ${c} 个二进制文件（网格、贴图等）。这里原样带着走，不改。`})}else i&&o.push({name:i.slice(i.lastIndexOf("/")+1),text:"模型是编译过的二进制文件，这里看不到内容，也改不了。"});return o.push({name:"策略的网络（policy/*.onnx）与追踪出来的算子（mdp/ 下）",text:"训练时导出的二进制，不在这里改。要换一个网络，用顶栏的「载入本地 ONNX」。"}),{build_id:e.buildId,files:o,scene:{project_id:e.projectId,scene_id:e.sceneId,terminations:this.meta?.terminations??{}}}}toolContext(){const e=this;return{get rua(){return e.meta?.rua??null},arm:n=>this.armTerm(n),limits:n=>this.commandLimits.get(n)??[-1/0,1/0],current:n=>this.base.get(n)??this.commandDefaults.get(n)??0,setCommand:(n,t)=>this.setCommand(n,t),nextFrame:()=>new Promise(n=>{const t=()=>{this.frameHooks.delete(t),n()};this.frameHooks.add(t)}),episode:()=>{const n=this.needEngine().getState().mdp;return{number:W.current?.episode??n.episode,serial:n.episode,steps:this.episodeSteps(),controlDt:this.controlDt,lengthS:this.episodeLengthS,endedBy:n.frozenBy?.term??null,running:this.engine?.getState().phase==="running",previous:this.lastEnd}},objects:()=>{const n=Object.values(this.meta?.rua?.arms??{}).find(i=>i.kind==="ik");if(!n)return{};const t=this.armTerm(n.command);return Object.fromEntries(this.observedBodies.flatMap(i=>{const o=t.body(i);return o?[[i,o]]:[]}))},pause:()=>this.needEngine().pause(),capture:async()=>In(await this.needEngine().captureThumbnail({maxDim:640,quality:.8}))}}get info(){return this.loaded?.info??null}get sceneMeta(){return this.meta}handle(e,n){const t=i=>{const o={...i,request_id:e.request_id};n==="backend"?this.transport.emit(o):this.transport.emitToPage(o)};this.settled(e,t).catch(i=>this.report(i,t))}ask(e){const n=t=>this.transport.emitToPage(t);return this.settled(e,n).catch(t=>{throw this.report(t,n),t})}settled(e,n){if(e.type==="tool_call")return this.tools.submit(e).then(i=>n({type:"tool_result",call_id:e.call_id,session_id:e.session_id,source:"sim",...i}));const t=this.queue.then(()=>this.dispatch(e,n));return this.queue=t.catch(()=>{}),t}report(e,n){if(e instanceof $){n({type:"error",code:e.code,reason:e.message,fix:e.fix});return}console.error("[sim-host]",e),n({type:"error",code:"internal",reason:`仿真端出了错：${G(e)}`})}async dispatch(e,n){switch(e.type){case"registered":return;case"hello":return n(this.ready());case"ping":return n({type:"pong",nonce:e.nonce});case"load":return this.load(e);case"internals":return this.showInternals(e.open);case"thumbnail":{this.needScene();const i=await this.needEngine().captureThumbnail({maxDim:480,quality:.8});return n({type:"thumbnail",data_url:await In(i)})}}this.needScene();const t=this.needEngine();switch(e.type){case"command":return this.setCommand(e.command,e.value);case"play":return this.play();case"pause":return t.pause();case"reset":return this.nextEpisode();case"push":return this.push();case"demo":return this.setDemo(e.enabled);default:return n({type:"error",code:"unsupported_message",reason:`仿真端还不认识这种消息：${String(e.type)}`})}}ready(){return{type:"ready",engine:{name:"mjswan",version:this.engineVersion}}}announceBackend(e){this.transport.emitToPage({type:"backend",connected:e})}notice(e){this.status.notice(e)}register(){if(!this.loaded)return!1;const e=this.meta;return this.transport.sendToBackend({type:"register",scene_key:this.loaded.info.scene_key,build_id:this.loaded.info.build_id,tools:[...this.loaded.info.features.includes("rua_move")?["move"]:[],"hold","capture_scene","finish"],features:this.loaded.info.features,controls:(e?.controls??[]).map(n=>({command:n.command,label:n.label}))})}async load(e){const{edits:n,before:t}=this.askEdits(e);this.lastLoad={...e,edits:void 0},this.loading=!0;let i=!1;try{await this.loadScene(e,n),i=!0}catch(o){if(o instanceof $&&o.code==="own_policy_failed"&&(i=!0),!(o instanceof $)||o.code!=="bad_edit")throw o;const a=e.edits===void 0?{}:t;throw this.keepEdits(e.build_id,a),this.status.show("改过的文件没能加载，正在放回原来的文件…"),await this.loadScene(e,a),i=!0,we(t)&&!we(a)?new $("bad_edit",o.message,ni):o}finally{this.loading=!1,this.lastLoad.policy_file&&this.lastLoad.policy_file.name!==this.loaded?.info.policy_file?.name&&(this.lastLoad={...this.lastLoad,policy_file:void 0}),i&&(this.shown=this.lastLoad)}}askEdits(e){const n=this.kept.get(e.build_id)??{};if(e.edits===void 0)return{edits:n,before:n};const t=e.edits===null?{}:Kn(e.edits);if(!this.keepEdits(e.build_id,t))throw new $("edits_unkept","浏览器里存不下这些修改：这个页面的本地存储满了，或者被挡住了","修改要存在这个浏览器里，下次打开才还在，所以这些修改没有应用。清掉一些网站数据再试。");return{edits:t,before:n}}keepEdits(e,n){const t=this.kept.get(e);try{return we(n)?this.kept.set(e,n):this.kept.delete(e),this.kept.size>0?localStorage.setItem(Je,JSON.stringify(Object.fromEntries(this.kept))):localStorage.removeItem(Je),!0}catch{return t?this.kept.set(e,t):this.kept.delete(e),!1}}applyEdits(e){const{build_id:n}=this.needScene().info,t=this.shown;if(!t||t.build_id!==n)throw new $("no_scene","这个场景不是这样加载进来的，改不了它的文件");const i=e===null?null:ii(this.kept.get(n)??{},e);return this.ask({...t,edits:i})}async loadScene(e,n){this.tools.abort();const t=`${(e.base_path??`./sim/${e.build_id}/`).replace(/\/+$/,"")}/`,i=new URL(t,window.location.href).href;ae.seed(e.seed??Number.NaN);const o=new Map,r=R=>{let P=o.get(R);return P||o.set(R,P=An(i,R)),P},a=R=>{const P=n.archives?.[R];return P&&Object.keys(P).length>0?async()=>Is(await r(R),P):async()=>r(R)},[l,h]=await Promise.all([Fe(`${t}manifest.json`,"场景包的 manifest.json"),Fe(`${t}RoboSim.json`,"场景包的 RoboSim.json").catch(()=>null)]),c={manifest:l,meta:h},p=n.manifest===void 0?JSON.parse(l):Rn(n.manifest,"manifest.json"),d=await(async()=>{const R=await ht();try{return R.parseManifest(p,a)}catch(P){throw n.manifest===void 0?P:new $("bad_edit",`改过的 manifest.json 引擎的清单读取器不接受：${G(P)}`,re)}})(),m=R=>{try{return R()}catch(P){throw n.manifest===void 0||!(P instanceof $)?P:new $("bad_edit",`改过的 manifest.json 里找不到所要的：${P.message}`,re)}},g=m(()=>e.project_id?this.pick(d.projects,e.project_id,"工程"):d.projects[0]);if(!g)throw new $("empty_build","这个场景包里没有工程");const w=m(()=>e.scene_id?this.pick(g.scenes,e.scene_id,"场景"):g.scenes[0]);if(!w)throw new $("empty_project",`工程「${g.name}」里没有场景`);const f=n.meta!==void 0?Rn(n.meta,"RoboSim.json"):oi(h),v=fi(f,g.id,w.id),b=e.policy_id===void 0?v?.default_policy??null:e.policy_id,_=m(()=>b?this.pick(w.policies,b,"策略"):null),S=_?v?.policies.find(R=>R.id===_.id):void 0,T=_?S?.role??"policy":null,y=v?.name??w.name,k=S?.name??_?.name??null,x=ri(p,g.id,w.id),j=x===null?void 0:n.archives?.[x];let A={};if(x!==null&&j&&Object.keys(j).length>0){A=await vn(await r(x));const R=Object.keys(j).filter(P=>!(P in A));if(R.length>0){const P=x.slice(x.lastIndexOf("/")+1);throw new $("bad_edit",`${P} 里没有「${R.join("、")}」：这里只改归档里已有的文件，不新增`,re)}}const L=this.loaded!==null&&this.loaded.baseUrl===t&&this.loaded.projectId===g.id&&this.loaded.sceneId===w.id,B=n.manifest!==void 0||Object.keys(j??{}).length>0,D=B||L&&this.loaded?.rebuilt===!0,O=await w.buildScene();O.plugins={...O.plugins,...$n};const q=_?di(await(async()=>{const R=await _.build();return{...R,plugins:{...R.plugins,...$n}}})()):null,C={...S?.contract??{}};let I=e.policy_file?this.ownPolicy(e.policy_file,q,C,y,k):null,M=I?.input??q;O.policy=M;const z=Object.values(M?.config.terminations??{}).map(R=>Number(R.episode_length_s)).filter(R=>R>0);this.episodeLengthS=z.length>0?Math.min(...z):null,this.lastEnd=null,this.observedBodies=Object.values(M?.config.observations??{}).flatMap(R=>(Array.isArray(R)?R:R?.components??[]).flatMap(st=>{const Ee=st;return Ee?.name==="RoboSim_body_state"&&Array.isArray(Ee.bodies)?Ee.bodies.filter(it=>typeof it=="string"):[]}));const F=await this.ensureEngine();this.controlDt=O.controlDt??0,W.controlDt=this.controlDt,W.current=null,W.lastClosed=null,this.reportedEnds.clear();const pe=F.getState(),tt=L&&pe.mdp.frozenBy!=null;this.status.show(`正在加载「${y}」…`);const en=async R=>{O.policy=R,L&&!D?await F.setPolicy(R):await F.loadScene(O)},nn=R=>B?new $("bad_edit",`改过的文件放进「${y}」后引擎没能加载：${G(R)}`,re):this.loadFailed(y,R);let ke=null;try{await en(M)}catch(R){if(!I)throw nn(R);ke=new $("own_policy_failed",`「${I.shown.name}」放上了「${y}」的策略位，引擎却没能运行它：${G(R)}`,"文件声明的输入输出是对的，问题在计算图里面。场景已经放回自己的策略在跑；换一个导出的文件再试。"),M=q,this.status.show(`「${I.shown.name}」没能运行，正在放回「${y}」自己的策略…`),I=null;try{await en(M)}catch(P){throw nn(P)}}this.meta=v,this.resetReporting=ce(M?.config.events,"RoboSim_reset_joints")?"event":"engine",this.readCommands(M,F.getState()),this.base.clear(),this.held.clear(),this.pulse=null,this.demo=null,this.script=null,this.keyed.clear();for(const R of v?.controls??[])(R.jog||R.toggle)&&this.keyed.add(R.command);!L||tt?F.play():D&&pe.phase==="paused"&&F.pause(),this.hideRays(M);const je=F.getState();this.actionNames=this.meta?.record?.action_names??[],M&&Qn(M)&&(C.obs_order=hi(M),this.actionNames=Zn(M));const xe=I?.shown??null,tn={scene_key:`${e.build_id}:${g.id}:${w.id}`,build_id:e.build_id,project_id:g.id,scene_id:w.id,policy_id:_?.id??null,policy_name:xe?`本地 · ${xe.name}`:k,policy_role:T,policy_file:xe,features:this.features(M,je),contract:C,obs_dim:typeof C.obs_dim=="number"?C.obs_dim:null,act_dim:typeof M?.config.policy_num_actions=="number"?M.config.policy_num_actions:Ge(M).length,control_hz:this.controlDt>0?Math.round(1/this.controlDt):0,backend:"wasm",joint_names:et(M),commands:this.commandInfos(je),terminations:je.mdp.terminations.map(R=>({name:R.name,label:v?.terminations[R.name]??R.name})),reset_summary:v?.reset?.summary??null,edits:ai(n,c,x,A)};this.loaded={baseUrl:t,projectId:g.id,sceneId:w.id,info:tn,rebuilt:B},this.bundle={baseUrl:i,buildId:e.build_id,projectId:g.id,sceneId:w.id,published:c,edits:n,archive:x},this.sceneFiles=null,this.loads+=1;const Se=F.getState().mdp;if(this.lastMdpEpisode=Se.episode,this.resetReporting==="engine"&&W.noteReset([]),this.lastEpisodeTime=Se.time,this.activitySeen=Se.activity.map(qe),this.engineError=F.getState().error?.message??null,this.status.hide(),this.transport.emit({type:"loaded",...tn}),this.register(),ke)throw ke}loadFailed(e,n){return this.engineError=this.engine?.getState().error?.message??null,this.status.failed(`「${e}」没能加载`,G(n)),new $("load_failed",`场景「${e}」没能加载：${G(n)}`,"打开浏览器控制台看完整报错；确认场景包完整，或换一个场景。")}ownPolicy(e,n,t,i,o){if(!n)throw new $("no_policy_slot",`「${i}」这时没有策略在跑，没有位置放「${e.name}」`,"先从策略菜单给场景选一个策略，再把你的模型换到它的位置上。");const r=e.bytes;if(!r||typeof r.byteLength!="number")throw new $("not_onnx",`「${e.name}」没有带来文件的内容`,"重新选一次这个文件。");let a;try{a=qs(r)}catch(p){throw new $("not_onnx",`「${e.name}」读不出模型：${G(p)}`,"这里要的是训练脚本导出的 .onnx 文件。确认没有选错文件，文件也是完整的。")}const l=t.obs_dim;if(typeof l!="number")throw new $("policy_mismatch",`「${i}」的策略位没有写明观测有多少维，没法核对「${e.name}」放不放得下`,"这是场景包缺了一项：RoboSim.json 里这个策略的 contract 要写上 obs_dim 和 act_dim。");const h=typeof n.config.policy_num_actions=="number"?n.config.policy_num_actions:Ge(n).length,c=Bs(a,{obs:l,act:h});if(c.problem)throw new $("policy_mismatch",`「${e.name}」放不进「${i}」的策略位：${c.problem}。`,`这个位置要的是：一个 float32 的输入，形状 [1, ${l}]，也就是 ${l} 维观测；第一个输出 ${h} 个数，也就是动作。这个文件声明的是：${a.inputs.map(be).join("；")||"没有输入"} → ${a.outputs.map(be).join("；")||"没有输出"}。`);return{input:{...n,onnx:r},shown:{name:e.name,size:r.byteLength,replaces:o,signature:{inputs:a.inputs.map(be),outputs:a.outputs.map(be)},open:c.open}}}hideRays(e){const n=e?.config.debug_vis;for(const[t,i]of Object.entries(n?.sensors??{}))i?.kind==="raycast"&&this.engine?.debugVis.set(`sensor:${t}`,!1)}async ensureEngine(){if(this.engine)return this.engine;this.status.show("正在启动仿真引擎…");try{const e=await ct();this.engine=await e.createEngine(this.viewport)}catch(e){throw this.status.failed("仿真引擎没能启动",G(e)),new $("engine_unavailable",`仿真引擎没能启动：${G(e)}`,"需要支持 WebGL 2 的浏览器（较新的 Chrome、Edge 或 Firefox），并且能访问 /vendor/mjswan/ 下的引擎文件。")}return this.engine.subscribe(e=>{e.error&&!this.loading&&e.error.message!==this.engineError&&(this.engineError=e.error.message,this.status.failed("仿真出错",e.error.message))}),this.engine}needEngine(){if(!this.engine)throw new $("no_engine","仿真引擎还没启动");return this.engine}needScene(){if(!this.loaded)throw new $("no_scene","还没有加载场景");return this.loaded}pick(e,n,t){const i=e.find(o=>o.id===n);if(!i){const o=e.map(r=>r.id);throw new $("not_found",`没有这个${t}：${n}`,`可选：${o.join("、")||"无"}`)}return i}readCommands(e,n){this.commandDefaults.clear(),this.commandLimits.clear(),this.gated.clear();const t=e?.config.commands??{};for(const i of n.commands){if(i.type!=="slider"&&i.type!=="checkbox")continue;const o=ui(t,i.group,i.id.slice(i.group.length+1));if(this.commandDefaults.set(i.id,o?.default??0),this.commandLimits.set(i.id,[i.min??-1/0,i.max??1/0]),i.enabledWhen){const r=`${i.group}:${i.enabledWhen}`;this.gated.set(r,[...this.gated.get(r)??[],i.id])}}}setCommand(e,n){if(!Number.isFinite(n))throw new $("bad_value",`指令 ${e} 的值不是数字：${String(n)}`);if(!this.commandDefaults.has(e)){const o=[...this.commandDefaults.keys()];throw new $("unknown_command",`这个场景没有指令项 ${e}`,`可设置：${o.join("、")||"无"}`)}const[t,i]=this.commandLimits.get(e)??[-1/0,1/0];this.base.set(e,De(n,t,i))}resolveCommand(e,n){const t=this.held.get(e),i=t?.size?Mn(t):void 0;return i&&!i.jog?i.value:this.pulse&&this.pulse.command===e&&n<this.pulse.until?this.pulse.value:this.base.get(e)??this.commandDefaults.get(e)??0}jog(e){if(e>0)for(const[n,t]of this.held){const i=t.size?Mn(t):void 0;if(!i?.jog)continue;const[o,r]=this.commandLimits.get(n)??[-1/0,1/0],a=this.base.get(n)??this.commandDefaults.get(n)??0;this.base.set(n,De(a+i.jog.rate*e,o,r))}}applyCommands(e){const n=this.needEngine(),t=n.getState().commandValues;for(const i of this.commandDefaults.keys()){let o=this.resolveCommand(i,e);(this.gated.get(i)??[]).some(r=>this.isHeld(r))&&(o=1),t[i]!==o&&n.commands.set(i,o)}}isHeld(e){return(this.held.get(e)?.size??0)>0}push(){const e=this.meta?.push;if(!e)throw new $("no_push","这个场景没有声明扰动方式，所以没有「推一下」");this.pushSign=e.direction==="alternate"?-this.pushSign:1,this.pulse={command:e.command,value:e.value*this.pushSign,until:performance.now()+e.hold_s*1e3}}setDemo(e){const n=this.meta?.demo;if(e&&!n)throw new $("no_demo","这个场景没有自带演示脚本");if(On(n))return this.setTaskDemo(e,n);this.demo=e&&n?{nextAt:performance.now()+n.interval_s*1e3,index:0}:null,n&&this.base.delete(n.command)}setTaskDemo(e,n){const t=e?lt[n.script]:void 0;if(e&&!t)throw new $("unknown_script",`仿真端没有演示脚本「${n.script}」`);const i=()=>U.tick*this.controlDt;this.script=t?new dt(t,this.scriptArms(),i):null,t&&this.nextEpisode()}scriptArms(){const e={};for(const[n,t]of Object.entries(this.meta?.rua?.arms??{})){if(t.kind!=="ik"||!t.gripper)continue;const{command:i,gripper:o}=t;e[n]={aim:([r,a,l],h)=>{for(const[c,p]of[["x",r],["y",a],["z",l],["pitch",h]])this.setCommand(`${i}:${c}`,p)},toBase:r=>this.armTerm(i).toLocal(r),body:r=>{const a=this.armTerm(i),l=a.body(r);return l?a.toLocal(l):null},grip:r=>this.setCommand(o,r)}}return e}armTerm(e){const n=Ue.get(e);if(!n)throw new $("no_ik",`场景要求逆运动学指令项「${e}」，引擎里却没有它`);return n}runDemo(e){const n=this.meta?.demo;if(!n||On(n)||!this.demo||e<this.demo.nextAt)return;const t=n.values[this.demo.index%Math.max(n.values.length,1)];t!==void 0&&this.base.set(n.command,t),this.demo.index+=1,this.demo.nextAt=e+n.interval_s*1e3}onKeyDown=e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(e.code==="KeyI"&&!this.meta?.controls.some(t=>t.key==="KeyI")){e.repeat||this.internals.toggle();return}if(e.code==="KeyR"&&!this.meta?.controls.some(t=>t.key==="KeyR")){e.preventDefault(),this.meta&&!e.repeat&&this.nextEpisode();return}if(!this.meta)return;const n=this.meta.controls.find(t=>t.key===e.code);if(n&&(e.preventDefault(),!e.repeat)){if(n.toggle)this.toggle(n);else{let t=this.held.get(n.command);if(t||this.held.set(n.command,t=new Map),t.has(e.code))return;t.set(e.code,n)}this.transport.emitToPage({type:"input"})}};toggle(e){const n=e.toggle?.values??[];if(n.length===0)return;const t=this.base.get(e.command)??this.commandDefaults.get(e.command)??0,i=n.reduce((l,h)=>Math.abs(h-t)<Math.abs(l-t)?h:l),[o,r]=this.commandLimits.get(e.command)??[-1/0,1/0],a=n[(n.indexOf(i)+1)%n.length]??t;this.base.set(e.command,De(a,o,r))}onKeyUp=e=>{for(const n of this.held.values())n.delete(e.code)};releaseAll=()=>{this.held.clear()};onVisibility=()=>{document.hidden&&this.releaseAll()};loop=e=>{requestAnimationFrame(this.loop),this.frames+=1,e-this.fpsAt>=1e3&&(this.fps=this.frames*1e3/(e-this.fpsAt),this.frames=0,this.fpsAt=e);for(const t of this.frameHooks)t(e);this.internals.tick(e);const n=Math.min(100,e-this.lastFrameAt)/1e3;this.lastFrameAt=e,!(!this.engine||this.loading)&&(this.advanceScript(),this.jog(n),this.applyCommands(e),this.runDemo(e),this.watchEpisodes(),this.measureRealTime(e),e-this.lastStateAt>=ei&&(this.lastStateAt=e,this.emitState()))};advanceScript(){if(this.script)try{this.script.advance()}catch(e){this.script=null,console.error("[sim-host] the demonstration stopped:",e),this.transport.emit({type:"error",code:"script_failed",reason:`演示中断了：${G(e)}`,fix:"重新开始演示；若仍中断，打开浏览器控制台看完整报错。"})}}measureRealTime(e){if(this.controlDt<=0||e-this.realTimeAt<1e3)return;const n=(U.tick-this.realTimeTick)*this.controlDt;this.realTimeFactor=n*1e3/(e-this.realTimeAt),this.realTimeTick=U.tick,this.realTimeAt=e}episodeFrame(){const e=U.latest;return!e||!W.current||e.tick>W.current.tick?e:null}episodeSteps(){const e=this.needEngine().getState().mdp;return e.frozenBy&&this.controlDt>0?Math.round(e.time/this.controlDt):W.steps()}episodeTime(){return this.episodeSteps()*this.controlDt}emitState(){const e=this.needEngine().getState(),n=this.episodeFrame(),t={phase:e.phase,loading:e.loading,policy_id:this.loaded?.info.policy_id??null,policy_file:this.loaded?.info.policy_file?.name??null,episode:W.current?.episode??e.mdp.episode,episode_time:this.episodeTime(),episode_steps:this.episodeSteps(),joint_pos:n?.jointPos??[],joint_vel:n?.jointVel??[],command:{...e.commandValues},action:n?.action??[],fps:Math.round(this.fps),real_time_factor:Math.round(this.realTimeFactor*100)/100,active_terminations:e.mdp.terminations.filter(i=>i.active).map(i=>i.name),frozen_by:e.mdp.frozenBy?.term??null};this.transport.emit({type:"state",...t})}play(){const e=this.needEngine();e.getState().mdp.frozenBy?this.nextEpisode():e.play()}nextEpisode(){const e=this.needEngine(),n=e.getState().mdp.frozenBy!==null;e.reset(),n&&e.play()}watchEpisodes(){const e=this.needEngine().getState().mdp,n=W.current;if(e.frozenBy&&n&&!this.reportedEnds.has(n.episode)&&(this.reportedEnds.add(n.episode),this.reportEnd(n.episode,e.frozenBy.term,this.episodeSteps(),this.episodeFrame()?.jointPos??[])),e.episode===this.lastMdpEpisode){this.lastEpisodeTime=e.time;return}const t=this.lastMdpEpisode;this.lastMdpEpisode=e.episode;const i=this.lastEpisodeTime;this.lastEpisodeTime=e.time;for(const c of this.keyed)this.base.delete(c);if(this.script?.restart(),t<0){this.activitySeen=e.activity.map(qe);return}this.resetReporting==="engine"&&W.noteReset(U.latest?.jointPos??[]);const o=this.freshActivity(e.activity),r=W.lastClosed,l=[...o].reverse().find(pi)?.name??r?.endedBy?.term??null;if(!r||!l||this.reportedEnds.has(r.episode))return;const h=r.endTick>r.startTick?r.endTick-r.startTick:Math.round(i/this.controlDt);this.reportEnd(r.episode,l,h,r.endedBy?.jointPos??[])}reportEnd(e,n,t,i){const o={type:"episode_end",episode:e,steps:t,duration_s:t*this.controlDt,terminated_by:n,label:this.meta?.terminations[n]??n,survived:!1,final_joint_pos:i,policy_id:this.loaded?.info.policy_id??null,policy_file:this.loaded?.info.policy_file?.name??null,edits:[...this.loaded?.info.edits??[]]};this.lastEnd={episode:e,term:n,steps:t},this.transport.emit(o)}freshActivity(e){const n=e.map(qe);let t=0;for(let i=0;i<=this.activitySeen.length;i++){const o=this.activitySeen.length-i;let r=!0;for(let a=0;a<o;a++)if(this.activitySeen[i+a]!==n[a]){r=!1;break}if(r){t=o;break}}return this.activitySeen=n,e.slice(t)}features(e,n){const t=this.meta,i=ce(e?.config.observations,"RoboSim_joint_state"),o=n.mdp.terminations.length>0,r=[];return t?.controls.length&&r.push("keyboard"),t?.push&&r.push("push"),t?.policies.some(a=>a.role==="policy")&&r.push("policy"),t?.policies.some(a=>a.role==="none")&&r.push("policy_off"),i&&r.push("state"),i&&o&&r.push("episodes"),t?.demo&&r.push("demo"),i&&t?.collectible&&t.record&&r.push("record"),i&&o&&t?.evaluable&&t.policies.some(a=>a.role==="policy")&&r.push("eval"),i&&t?.rua&&Object.keys(t.rua.arms).length>0&&r.push("rua_move"),i&&r.push("rua_hold","rua_capture_scene"),r.push("rua_finish"),r}commandInfos(e){return e.commands.filter(n=>n.type==="slider").map(n=>({id:n.id,label:n.label,min:n.min??0,max:n.max??1,step:n.step??.05,value:e.commandValues[n.id]??0}))}}function qe(s){return`${s.kind}|${s.name}|${s.what}|${s.time}`}function pi(s){return s.kind==="termination"&&s.what!=="frozen"&&!s.off}function ui(s,e,n){const i=s[e]?.ui?.inputs;if(!Array.isArray(i))return;const o=i.find(r=>r?.name===n);return o&&typeof o=="object"?o:void 0}function fi(s,e,n){const t=s?.scenes;return Array.isArray(t)?t.find(o=>!!o&&typeof o=="object"&&o.project_id===e&&o.id===n)??null:null}async function In(s){const e=new Uint8Array(await s.arrayBuffer());let n="";for(let t=0;t<e.length;t+=32768)n+=String.fromCharCode(...e.subarray(t,t+32768));return`data:${s.type||"image/jpeg"};base64,${btoa(n)}`}const Nn=1e3;function Ce(s,e){try{s()}catch(n){e("[sim-host] a listener failed:",n)}}function gi(s={}){const e=s.log??(()=>{}),n=s.mirror??(()=>{});let t=null,i=null;const o=[],r=(g,w)=>{t?Ce(()=>t?.(g,w),e):(o.push([g,w]),o.length>Nn&&o.splice(0,Nn/2))},a=window.parent!==window?window.parent:window.opener??null;window.addEventListener("message",g=>{if(!a||g.source!==a)return;if(g.origin!==window.location.origin){e("[sim-host] ignored a message from another origin:",g.origin);return}const w=g.data;w&&typeof w=="object"&&typeof w.type=="string"&&r(w,"app")});let l=null,h=null,c=1e3,p=!1;function d(){if(p||l)return;const g=`${window.location.protocol==="https:"?"wss":"ws"}://${window.location.host}/ws/sim`;let w;try{w=new WebSocket(g)}catch(f){e("[sim-host] backend socket could not be opened:",f.message),m();return}w.addEventListener("open",()=>{w===l&&(c=1e3,Ce(()=>i?.(!0),e))}),w.addEventListener("message",f=>{const v=f.data;if(typeof v=="string")try{const b=JSON.parse(v);b&&typeof b.type=="string"&&r(b,"backend")}catch{e("[sim-host] backend sent something that is not JSON")}}),w.addEventListener("error",()=>w.close()),w.addEventListener("close",()=>{w===l&&(l=null,Ce(()=>i?.(!1),e),m())}),l=w}function m(){p||h||(c=Math.min(c*2,15e3),h=setTimeout(()=>{h=null,d()},c))}return d(),{get onMessage(){return t},set onMessage(g){for(t=g;g&&o.length;){const w=o.shift();w&&r(w[0],w[1])}},get onBackendChange(){return i},set onBackendChange(g){i=g},emit(g){n(g),a&&a.postMessage(g,window.location.origin),l?.readyState===WebSocket.OPEN&&l.send(JSON.stringify(g))},emitToPage(g){n(g),a&&a.postMessage(g,window.location.origin)},sendToBackend(g){return l?.readyState!==WebSocket.OPEN?!1:(l.send(JSON.stringify(g)),!0)},get backendConnected(){return l?.readyState===WebSocket.OPEN},close(){p=!0,h&&clearTimeout(h),l?.close(),l=null}}}const Ye=document.getElementById("viewport");if(!Ye)throw new Error("sim-host.html 缺少 #viewport");async function bi(){try{return(await mt("./vendor/mjswan/vendor.json","引擎信息")).version??"未知版本"}catch{return"未知版本"}}const Ze=window.parent===window&&!window.opener;let Ln=-1/0,nt=null;const Qe=gi({log:(...s)=>console.debug(...s),mirror:s=>{nt?.(s),Ze&&(s.type!=="state"?console.info("[仿真视口]",s):performance.now()-Ln>=1e3&&(Ln=performance.now(),console.debug("[仿真视口]",s)))}}),K=new mi(Ye,Qe,await bi(),{internalsButton:Ze});Qe.onMessage=(s,e)=>K.handle(s,e);Qe.onBackendChange=s=>{s&&K.register(),K.announceBackend(s)};async function yi(s){const e=K.info;e&&K.handle({type:"load",build_id:e.build_id,project_id:e.project_id,scene_id:e.scene_id,...e.policy_id?{policy_id:e.policy_id}:{},policy_file:{name:s.name,bytes:await s.arrayBuffer()}},"app")}if(Ze){const s=document.createElement("button"),e=document.createElement("input");s.type="button",s.className="RoboSim-own-policy",s.textContent="载入 ONNX",s.title="选一个自己训练出来的 .onnx 文件，放到这个场景的策略位上跑",s.hidden=!0,e.type="file",e.accept=".onnx",e.hidden=!0,s.addEventListener("click",()=>e.click()),e.addEventListener("change",()=>{const t=e.files?.[0];e.value="",t&&yi(t)}),Ye.append(e,s);const n=new Set(["not_onnx","policy_mismatch","no_policy_slot","own_policy_failed","bad_edit","edits_unkept"]);nt=t=>{if(t.type==="loaded"&&(s.hidden=!K.sceneMeta?.policies.length),t.type==="loaded"&&t.policy_file){const{name:i,replaces:o}=t.policy_file;K.notice(`正在跑你的模型「${i}」${o?`，放在「${o}」的位置上`:""}。`)}else t.type==="error"&&n.has(t.code)&&K.notice(`${t.reason}${t.fix?` ${t.fix}`:""}`)}}const Y=new URLSearchParams(window.location.search),Pn=Y.get("build");if(Pn){const s=Number(Y.get("seed"));K.handle({type:"load",build_id:Pn,project_id:Y.get("project"),scene_id:Y.get("scene"),...Y.has("policy")?{policy_id:Y.get("policy")==="none"?null:Y.get("policy")}:{},...Y.has("seed")&&Number.isFinite(s)?{seed:s}:{}},"app"),Y.get("demo")==="1"&&K.handle({type:"demo",enabled:!0},"app"),Y.get("internals")==="1"&&K.showInternals(!0)}
