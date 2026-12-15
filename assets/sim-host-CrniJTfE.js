import{T as gt,H as bt,P as yt,s as wt,e as vt}from"./scripts-BNHQ-R09.js";function Vn(s){return new URL(`./vendor/mjswan/${s}`,window.location.href).href}function _t(){return import(Vn("mjswan.js"))}function kt(){return import(Vn("manifest.js"))}async function Jn(s,e){return JSON.parse(await He(s,e))}async function He(s,e){let n;try{n=await fetch(s,{cache:"no-cache"})}catch(t){throw new Error(`${e}请求不到（${t.message}）`)}if(!n.ok)throw new Error(`${e}读取失败（HTTP ${n.status}）`);return n.text()}function Gn(s){const e=s.names;if(typeof e=="number")throw new Error("robosim 插件：这个 MuJoCo 构建把名称表暴露为裸指针，无法读取关节名");return e instanceof ArrayBuffer?new Uint8Array(e):new Uint8Array(e)}function jt(s){const e=Gn(s),n=new TextDecoder,t=[];for(let i=0;i<s.njnt;i++){const o=s.name_jntadr[i]??0;let r=o;for(;r<e.length&&e[r]!==0;)r++;t.push(n.decode(e.subarray(o,r)))}return t}function xt(s,e){const n=s.indexOf(e);if(n>=0)return n;const t=s.flatMap((i,o)=>i.endsWith(`/${e}`)?[o]:[]);return t.length===1?t[0]??-1:-1}function ne(s,e){return xt(jt(s),e)}function St(s,e){const n=Gn(s);let t=e;for(;t<n.length&&n[t]!==0;)t++;return new TextDecoder().decode(n.subarray(e,t))}function Ve(s,e,n,t){for(let i=0;i<n;i++)if(St(s,e[i]??0)===t)return i;return-1}function ee(s,e,n,t,i){const o=typeof t=="string"?Ve(s,e,n,t):-1;if(o<0)throw new Error(`模型里没有${i}「${String(t)}」`);return o}function Se(s){return Array.isArray(s)?s.filter(e=>typeof e=="string"):[]}function Et(s,e){const n=Array.isArray(s)?s.filter(i=>typeof i=="string"):[],t=n.length>0?n:e;if(t.length===0)throw new Error("robosim 插件：没有可读的关节——请在配置里写 joints，或给策略设 policy_joint_names");return t}function Je(s,e){const n=new Array(e);for(let t=0;t<e;t++)n[t]=s?.[t]??0;return n}function Tt(s){let e=s>>>0;return()=>{e=e+1831565813>>>0;let n=e;return n=Math.imul(n^n>>>15,n|1),n^=n+Math.imul(n^n>>>7,n|61),((n^n>>>14)>>>0)/4294967296}}const ce={next:Math.random,seed(s){this.next=Number.isFinite(s)?Tt(s):Math.random}};class At{tick=0;passes=0;latest=null;rest=[];seen=null;late=[];listeners=new Set;onFrame(e){return this.listeners.add(e),()=>{this.listeners.delete(e)}}noteLate(e){this.late.push(...e)}note(e,n,t,i){this.passes+=1;const o=this.seen;this.seen=e;const r=this.late;if(this.late=[],!o||o.episode!==e.episode)return;const a={tick:++this.tick,time:o.time,jointPos:o.jointPos,jointVel:o.jointVel,qpos:o.qpos,qvel:o.qvel,ctrl:Je(t,i),obs:o.obs,command:o.command,action:Array.from(n)};this.latest=a,this.rest=r;for(const l of this.listeners)l(a)}}const H=new At;class Rt{current=null;lastClosed=null;controlDt=0;fired=[];steps(){return this.current?H.tick-this.current.tick:0}seconds(){return this.steps()*this.controlDt}noteReset(e){if(this.current&&this.current.pass===H.passes)return;const n=this.current;this.lastClosed=n?{episode:n.episode,startTick:n.tick,endTick:H.tick,endedBy:this.fired[0]??null}:null,this.current={episode:(n?.episode??0)+1,tick:H.tick,pass:H.passes,jointPos:e},this.fired=[]}noteFired(e,n){this.fired.push({term:e,tick:H.tick,jointPos:n})}}const z=new Rt;class $t{size;runner;model;data;qposAdr=[];qvelAdr=[];commandGroup;withVelocity;records;constructor(e,n){const t=e.getContext();if(!t?.mjModel||!t.mjData)throw new Error("RoboSim_joint_state：构造时拿不到 MuJoCo 模型");this.runner=e,this.model=t.mjModel,this.data=t.mjData;const i=Et(n.joints,e.getPolicyJointNames());for(const r of i){const a=ne(t.mjModel,r);if(a<0)throw new Error(`RoboSim_joint_state：模型里没有关节「${r}」`);this.qposAdr.push(t.mjModel.jnt_qposadr[a]??0),this.qvelAdr.push(t.mjModel.jnt_dofadr[a]??0)}this.commandGroup=typeof n.command=="string"?n.command:null,this.withVelocity=n.joint_vel!==!1,this.records=n.tap!==!1;const o=this.commandGroup?t.commandManager?.getCommand(this.commandGroup).length??0:0;this.size=i.length*(this.withVelocity?2:1)+o}compute(e){const n=this.qposAdr.map(r=>this.data.qpos[r]??0),t=this.withVelocity?this.qvelAdr.map(r=>this.data.qvel[r]??0):[],i=this.commandGroup?Array.from(this.runner.getContext()?.commandManager?.getCommand(this.commandGroup)??[]):[],o=[...n,...t,...i];return this.records&&H.note({episode:z.current?.episode??0,time:this.data.time,jointPos:n,jointVel:t,qpos:Je(this.data.qpos,this.model.nq),qvel:Je(this.data.qvel,this.model.nv),obs:o,command:i},this.runner.getLastActions(),this.data.ctrl,this.model.nu),Float32Array.from(o)}}class Mt{data;qposAdr;limit;term;constructor(e,n){const t=n.params??{},i=e.getContext(),o=typeof t.joint=="string"?t.joint:"",r=i?.mjModel?ne(i.mjModel,o):-1;if(!i?.mjModel||!i.mjData||r<0)throw new Error(`RoboSim_joint_limit：模型里没有关节「${o}」`);if(this.data=i.mjData,this.qposAdr=i.mjModel.jnt_qposadr[r]??0,this.limit=Number(t.limit),!(this.limit>0))throw new Error("RoboSim_joint_limit：params.limit 必须是正数");this.term=n.name}evaluate(e){const n=this.data.qpos[this.qposAdr]??0;return Math.abs(n)<=this.limit?!1:(z.noteFired(this.term,H.latest?.jointPos??[]),!0)}}function cn(s,e){if(typeof s=="number"&&Number.isFinite(s))return{lo:s,hi:s,eitherSide:!1};const n=t=>{if(!Array.isArray(t)||t.length!==2)throw new Error(`RoboSim_reset_joints：${e} 应写成 [最小值, 最大值]`);const i=Number(t[0]),o=Number(t[1]);if(!Number.isFinite(i)||!Number.isFinite(o)||i>o)throw new Error(`RoboSim_reset_joints：${e} 不是合法的范围`);return[i,o]};if(Array.isArray(s)){const[t,i]=n(s);return{lo:t,hi:i,eitherSide:!1}}if(s&&typeof s=="object"&&"magnitude"in s){const[t,i]=n(s.magnitude);return{lo:t,hi:i,eitherSide:!0}}throw new Error(`RoboSim_reset_joints：${e} 应是 [最小值, 最大值] 或 { "magnitude": […] }`)}class Ot{positions=[];velocities=[];constructor(e){const n=e.params??{};for(const[t,i]of Object.entries(n.position??{}))this.positions.push([t,cn(i,`position.${t}`)]);for(const[t,i]of Object.entries(n.velocity??{}))this.velocities.push([t,cn(i,`velocity.${t}`)]);if(this.positions.length===0&&this.velocities.length===0)throw new Error("RoboSim_reset_joints：params 里没有 position 或 velocity")}onReset(e){const{mjModel:n,mjData:t}=e;if(!n||!t)throw new Error("RoboSim_reset_joints：重置时拿不到 MuJoCo 模型");for(const[i,o]of this.positions){const r=ne(n,i);if(r<0)throw new Error(`RoboSim_reset_joints：模型里没有关节「${i}」`);const a=o.lo+ce.next()*(o.hi-o.lo),l=o.eitherSide&&ce.next()<.5?-1:1;t.qpos[n.jnt_qposadr[r]??0]=l*a}for(const[i,o]of this.velocities){const r=ne(n,i);if(r<0)throw new Error(`RoboSim_reset_joints：模型里没有关节「${i}」`);t.qvel[n.jnt_dofadr[r]??0]=o.lo+ce.next()*(o.hi-o.lo)}z.noteReset(Array.from({length:n.nq},(i,o)=>t.qpos[o]??0))}}const Ie={observations:{RoboSim_joint_state:$t},terminations:{RoboSim_joint_limit:Mt},events:{RoboSim_reset_joints:Ot}},E=(s,e)=>s[e]??0,U=(s,e)=>[E(s,e),E(s,e+1),E(s,e+2)],Ne=(s,e)=>[E(s,e),E(s,e+3),E(s,e+6)],oe=(s,e)=>[s[0]+e[0],s[1]+e[1],s[2]+e[2]],Z=(s,e)=>[s[0]-e[0],s[1]-e[1],s[2]-e[2]],re=(s,e)=>[s[0]*e,s[1]*e,s[2]*e],he=(s,e)=>s[0]*e[0]+s[1]*e[1]+s[2]*e[2],te=s=>Math.sqrt(he(s,s)),ye=(s,e)=>[s[1]*e[2]-s[2]*e[1],s[2]*e[0]-s[0]*e[2],s[0]*e[1]-s[1]*e[0]];function we(s,e,n){return[E(s,e)*n[0]+E(s,e+1)*n[1]+E(s,e+2)*n[2],E(s,e+3)*n[0]+E(s,e+4)*n[1]+E(s,e+5)*n[2],E(s,e+6)*n[0]+E(s,e+7)*n[1]+E(s,e+8)*n[2]]}function Le(s,e,n){return[E(s,e)*n[0]+E(s,e+3)*n[1]+E(s,e+6)*n[2],E(s,e+1)*n[0]+E(s,e+4)*n[1]+E(s,e+7)*n[2],E(s,e+2)*n[0]+E(s,e+5)*n[1]+E(s,e+8)*n[2]]}function It(s,e,n){const t=new Array(9).fill(0);for(let i=0;i<3;i++)for(let o=0;o<3;o++)for(let r=0;r<3;r++)t[3*i+o]=(t[3*i+o]??0)+E(s,e+3*r+i)*E(s,n+3*r+o);return t}function Ge(s,e){const[n,t,i]=U(s,e),[o,r,a]=U(s,e+3),[l,c,d]=U(s,e+6),m=n+r+d;if(m>0){const p=2*Math.sqrt(m+1);return[.25*p,(c-a)/p,(i-l)/p,(o-t)/p]}if(n>r&&n>d){const p=2*Math.sqrt(1+n-r-d);return[(c-a)/p,.25*p,(t+o)/p,(i+l)/p]}if(r>d){const p=2*Math.sqrt(1+r-n-d);return[(i-l)/p,(t+o)/p,.25*p,(a+c)/p]}const h=2*Math.sqrt(1+d-n-r);return[(o-t)/h,(i+l)/h,(a+c)/h,.25*h]}function Kn(s,e){const n=Array.isArray(s)?s.map(Number):[];if(n.length!==3||n.some(t=>!Number.isFinite(t)))throw new Error(`${e} 应写成 [x, y, z]`);return n}function Nt([,s,e]){return[Math.cos(e)*Math.cos(s),Math.sin(e)*Math.cos(s),-Math.sin(s)]}function hn(s,e){const n=Math.min(1,Math.max(-1,-E(s,e+6))),t=Math.asin(n);return Math.abs(n)<1-1e-9?[Math.atan2(E(s,e+7),E(s,e+8)),t,Math.atan2(E(s,e+3),E(s,e))]:[0,t,Math.atan2(-E(s,e+1),E(s,e+4))]}function Lt(s,e){const n=e[0]?.length??0;return s.map(t=>Array.from({length:n},(i,o)=>t.reduce((r,a,l)=>r+a*E(e[l]??[],o),0)))}function Pt(s){return(s[0]??[]).map((e,n)=>s.map(t=>t[n]??0))}function Dt(s,e){const n=s.length,t=e[0]?.length??0,i=s.map((o,r)=>[...o,...e[r]??[]]);for(let o=0;o<n;o++){let r=o;for(let c=o+1;c<n;c++)Math.abs(E(i[c]??[],o))>Math.abs(E(i[r]??[],o))&&(r=c);const a=i[r]??[];i[r]=i[o]??[],i[o]=a;const l=E(i[o]??[],o);if(Math.abs(l)<1e-12)return null;for(let c=0;c<n;c++){if(c===o)continue;const d=E(i[c]??[],o)/l;if(d!==0)for(let m=o;m<n+t;m++)i[c][m]=E(i[c]??[],m)-d*E(i[o]??[],m)}}return i.map((o,r)=>o.slice(n).map(a=>a/E(o,r)))}class Bt{size;data;bodies;sites;positionWidth;extraWidth;constructor(e,n){const t=e.getContext(),i=t?.mjModel;if(!i||!t?.mjData)throw new Error("RoboSim_body_state：构造时拿不到 MuJoCo 模型");this.data=t.mjData;const o=n.pos??!0;if(this.positionWidth=o===!0?3:o==="xy"?2:0,n.quat&&n.yaw)throw new Error("RoboSim_body_state：quat 与 yaw 只能要一个");this.extraWidth=n.quat?4:n.yaw?1:0,this.bodies=Se(n.bodies).map(r=>ee(i,i.name_bodyadr,i.nbody,r,"刚体")),this.sites=Se(n.sites).map(r=>ee(i,i.name_siteadr,i.nsite,r,"站点")),this.size=this.bodies.length*(this.positionWidth+this.extraWidth)+3*this.sites.length}compute(e){const n=[];for(const t of this.bodies)this.positionWidth>0&&n.push(E(this.data.xpos,3*t),E(this.data.xpos,3*t+1)),this.positionWidth===3&&n.push(E(this.data.xpos,3*t+2)),this.extraWidth===4?n.push(...Ge(this.data.xmat,9*t)):this.extraWidth===1&&n.push(Math.atan2(E(this.data.xmat,9*t+3),E(this.data.xmat,9*t)));for(const t of this.sites)n.push(...U(this.data.site_xpos,3*t));return H.noteLate(n),Float32Array.from(n)}}function qt(s,e,n,t){if(typeof n.release_joint!="string")return!0;const i=ne(s,n.release_joint);if(i<0)throw new Error(`${t}：模型里没有关节「${n.release_joint}」`);return(e.qpos[s.jnt_qposadr[i]??0]??0)>Number(n.release_above)}class Xn{model;data;params;term;constructor(e,n,t){const i=e.getContext();if(!i?.mjModel||!i.mjData)throw new Error(`${t}：构造时拿不到模型`);this.model=i.mjModel,this.data=i.mjData,this.term=n.name,this.params=n.params??{}}evaluate(e){return!this.satisfied()||!qt(this.model,this.data,this.params,this.term)?!1:(z.noteFired(this.term,H.latest?.jointPos??[]),!0)}}class Ct extends Xn{body;site;radius;constructor(e,n){super(e,n,"RoboSim_at_site");const t=n.params??{};if(this.body=ee(this.model,this.model.name_bodyadr,this.model.nbody,t.body,"刚体"),this.site=ee(this.model,this.model.name_siteadr,this.model.nsite,t.site,"站点"),this.radius=Number(t.radius),!(this.radius>0))throw new Error("RoboSim_at_site：params.radius 必须是正数")}satisfied(){return te(Z(U(this.data.xpos,3*this.body),U(this.data.site_xpos,3*this.site)))<this.radius}}class Ft extends Xn{addresses;min;max;constructor(e,n){super(e,n,"RoboSim_joint_window");const t=n.params??{};if(this.min=Number(t.min),this.max=Number(t.max),this.addresses=Se(t.joints).map(i=>{const o=ne(this.model,i);if(o<0)throw new Error(`RoboSim_joint_window：模型里没有关节「${i}」`);return this.model.jnt_qposadr[o]??0}),this.addresses.length===0||!(this.min<=this.max))throw new Error("RoboSim_joint_window：params 需要 joints，以及 min ≤ max")}satisfied(){return this.addresses.every(e=>{const n=this.data.qpos[e]??0;return n>=this.min&&n<=this.max})}}const Wt=Math.PI/180;function Pe(s){const e=Array.isArray(s)?s.map(Number):[];return e.length===2&&e.every(t=>Number.isFinite(t))?e:[0,0]}class zt{starts=[];constructor(e){for(const[n,t]of Object.entries(e.params??{})){const i=t??{},o=Array.isArray(i.xy)?i.xy:[];this.starts.push([n,{position:Kn(i.pos,`RoboSim_reset_free：${n}.pos`),spread:[Pe(o[0]),Pe(o[1])],yaw:Pe(i.yaw_deg)}])}if(this.starts.length===0)throw new Error("RoboSim_reset_free：params 里没有要复位的自由关节")}onReset(e){const{mjModel:n,mjData:t}=e;if(!n||!t)throw new Error("RoboSim_reset_free：重置时拿不到 MuJoCo 模型");const i=([o,r])=>o+ce.next()*(r-o);for(const[o,r]of this.starts){const a=ne(n,o);if(a<0)throw new Error(`RoboSim_reset_free：模型里没有关节「${o}」`);const l=n.jnt_qposadr[a]??0,c=n.jnt_dofadr[a]??0,d=Wt*i(r.yaw);t.qpos[l]=r.position[0]+i(r.spread[0]),t.qpos[l+1]=r.position[1]+i(r.spread[1]),t.qpos[l+2]=r.position[2],t.qpos[l+3]=Math.cos(d/2),t.qpos[l+4]=0,t.qpos[l+5]=0,t.qpos[l+6]=Math.sin(d/2);for(let m=0;m<6;m++)t.qvel[c+m]=0}}}const De={observations:{RoboSim_body_state:Bt},terminations:{RoboSim_at_site:Ct,RoboSim_joint_window:Ft},events:{RoboSim_reset_free:zt}},Yn=101010256,Zn=33639248,Ut=67324752,mn=2048;function Te(s){const e=new DataView(s),n=s.byteLength-22;let t=-1;for(let l=n;l>=Math.max(0,n-65535);l--)if(e.getUint32(l,!0)===Yn){t=l;break}if(t<0)throw new Error("不是 zip 文件：找不到文件目录");const i=e.getUint16(t+10,!0);let o=e.getUint32(t+16,!0);const r=new TextDecoder,a=[];for(let l=0;l<i;l++){if(e.getUint32(o,!0)!==Zn)throw new Error("zip 的文件目录读不懂");const c=e.getUint16(o+28,!0),d=e.getUint16(o+30,!0),m=e.getUint16(o+32,!0),h=e.getUint32(o+42,!0),p={name:r.decode(new Uint8Array(s,o+46,c)),method:e.getUint16(o+10,!0),crc:e.getUint32(o+16,!0),packed:e.getUint32(o+20,!0),size:e.getUint32(o+24,!0),flags:e.getUint16(o+8,!0),time:e.getUint16(o+12,!0),date:e.getUint16(o+14,!0),attrs:e.getUint32(o+38,!0),data:h+30+e.getUint16(h+26,!0)+e.getUint16(h+28,!0)};a.push(p),o+=46+c+d+m}return a}async function Qn(s){const e=new Blob([s]).stream().pipeThrough(new DecompressionStream("deflate-raw"));return new Response(e).arrayBuffer()}async function Ht(s){const e=new Blob([s]).stream().pipeThrough(new CompressionStream("deflate-raw"));return new Response(e).arrayBuffer()}const Vt=Uint32Array.from({length:256},(s,e)=>{let n=e;for(let t=0;t<8;t++)n=n&1?3988292384^n>>>1:n>>>1;return n>>>0});function Jt(s){let e=4294967295;for(let n=0;n<s.length;n++)e=(Vt[(e^(s[n]??0))&255]??0)^e>>>8;return(e^4294967295)>>>0}async function et(s){const e=()=>{throw new Error("打出来的压缩包太大了，这里打包不了（超过 4 GB 或 65535 个文件）")},n=new TextEncoder,t=[],i=[];let o=0,r=0;for(const d of s){let m=d.data,h=d.packed?.method??(d.stored?0:8);const p=d.packed?.crc??Jt(d.data),g=d.packed?.size??m.byteLength;if(!d.packed&&!d.stored){const _=new Uint8Array(await Ht(d.data));_.byteLength<m.byteLength?m=_:h=0}const y=n.encode(d.name);o+30+y.length+m.byteLength>=4294967295&&e();const j=new DataView(new ArrayBuffer(30));j.setUint32(0,Ut,!0),j.setUint16(4,20,!0),j.setUint16(6,mn,!0),j.setUint16(8,h,!0),j.setUint16(10,d.time??0,!0),j.setUint16(12,d.date??0,!0),j.setUint32(14,p,!0),j.setUint32(18,m.byteLength,!0),j.setUint32(22,g,!0),j.setUint16(26,y.length,!0);const S=new DataView(new ArrayBuffer(46));S.setUint32(0,Zn,!0),S.setUint16(4,20,!0),S.setUint16(6,20,!0),S.setUint16(8,mn,!0),S.setUint16(10,h,!0),S.setUint16(12,d.time??0,!0),S.setUint16(14,d.date??0,!0),S.setUint32(16,p,!0),S.setUint32(20,m.byteLength,!0),S.setUint32(24,g,!0),S.setUint16(28,y.length,!0),S.setUint32(38,d.attrs??0,!0),S.setUint32(42,o,!0),t.push(new Uint8Array(j.buffer),y,m),i.push(new Uint8Array(S.buffer),y),o+=30+y.length+m.byteLength,r+=46+y.length}(s.length>65535||o+r>=4294967295)&&e();const a=new DataView(new ArrayBuffer(22));a.setUint32(0,Yn,!0),a.setUint16(8,s.length,!0),a.setUint16(10,s.length,!0),a.setUint32(12,r,!0),a.setUint32(16,o,!0);const l=new Uint8Array(o+r+22);let c=0;for(const d of[...t,...i,new Uint8Array(a.buffer)])l.set(d,c),c+=d.length;return l.buffer}const Ke=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/,Gt=s=>typeof s=="string"&&s.length>0&&!s.startsWith("/")&&!s.includes("\\")&&!s.split("/").includes("..");async function Kt(s,e){const n=new Map;for(const a of Te(s)){if(a.name.endsWith("/")||a.name.startsWith("__MACOSX/")||a.name.endsWith("/.DS_Store")||a.name===".DS_Store")continue;const l=s.slice(a.data,a.data+a.packed);n.set(a.name,new Uint8Array(a.method===0?l:await Qn(l)))}const t=[...n.keys()],i=t[0]?.split("/")[0]??"",o=i!==""&&t.every(a=>a.startsWith(`${i}/`));if(o){const a=[...n].map(([l,c])=>[l.slice(i.length+1),c]);n.clear();for(const[l,c]of a)n.set(l,c)}if(!n.has("manifest.json"))throw new Error("最外层没有 manifest.json，不是场景包：要「另存为场景包」存出来的 zip，或者把一个场景包目录压成的 zip");const r=o&&Ke.test(i)?i:e.replace(/\.[^.]*$/,"").replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^[._-]+|[._-]+$/g,"");if(!Ke.test(r))throw new Error(`场景包的名字只能是字母、数字、点、横线和下划线，开头是字母或数字：从「${e}」里取不出这样的名字`);return{id:r,files:n}}function Xt(s,e){return et(e.map(([n,t])=>({name:`${s}/${n}`,data:t,stored:n.endsWith(".mjz")})))}const Yt=s=>`${JSON.stringify({files:[...s].sort()},null,2)}
`;function Zt(s){let e;try{e=JSON.parse(s)}catch{throw new Error("场景包的 files.json 读不出来：不是 JSON")}const n=e?.files;if(!Array.isArray(n)||n.length===0||!n.every(Gt))throw new Error("场景包的 files.json 不是一份文件清单");return n}const nt=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/,Qt=s=>s.trim().split(/\s+/).every(e=>nt.test(e));function es(s){const e={tag:"",attrs:{},children:[],parent:null};let n=e,t=0;for(;t<s.length;){const i=s.indexOf("<",t);if(i<0)break;if(s.startsWith("<!--",i)){const m=s.indexOf("-->",i+4);t=m<0?s.length:m+3;continue}let o="",r=-1;for(let m=i+1;m<s.length;m++){const h=s[m];if(o)h===o&&(o="");else if(h==='"'||h==="'")o=h;else if(h===">"){r=m;break}}if(r<0)break;t=r+1;const a=s.slice(i+1,r);if(a.startsWith("/")){const m=a.slice(1).trim();for(let h=n;h.parent;h=h.parent)if(h.tag===m){n=h.parent;break}continue}if(a.startsWith("!")||a.startsWith("?"))continue;const l=/^\s*([^\s/>]+)/.exec(a)?.[1];if(!l)continue;const c={tag:l,attrs:{},children:[],parent:n},d=/([^\s=/>]+)\s*=\s*(["'])(.*?)\2/g;d.lastIndex=a.indexOf(l)+l.length;for(let m=d.exec(a);m;m=d.exec(a)){const h=m[2]??'"';c.attrs[m[1]??""]={value:m[3]??"",at:i+1+m.index+m[0].indexOf(h)+1}}n.children.push(c),a.trimEnd().endsWith("/")||(n=c)}return e}function tt(s){return[s,...s.children.flatMap(tt)]}const Be=(s,e)=>{for(let n=s.parent;n;n=n.parent)if(n.tag===e)return!0;return!1},pn=[["range","活动范围"],["damping","阻尼"],["armature","转子惯量"],["frictionloss","摩擦"],["stiffness","弹簧刚度"],["actuatorfrcrange","能受的力范围"]],un=[["ctrlrange","控制范围"],["forcerange","力范围"],["kp","位置增益 kp"],["kv","速度增益 kv"],["gear","传动比"]],fn=new Set(["motor","position","general","velocity","intvelocity","damper","adhesion","muscle"]);function ns(s){const e=es(s),n=e.children[0]??e,t=tt(n),o=(n.children.find(h=>h.tag==="compiler")?.attrs.angle?.value??"degree")==="radian"?"弧度":"度",r=h=>h==="slide"?"米":o,a=new Map;for(const h of t)h.tag==="joint"&&!Be(h,"default")&&h.attrs.name&&a.set(h.attrs.name.value,h.attrs.type?.value??"hinge");const l=(h,p)=>{const g=a.get(h.attrs.joint?.value??"");if(g)return h.tag==="position"&&p==="控制范围"?r(g):g==="slide"?"牛":"牛·米"},c=[],d=(h,p,g,y,j={})=>{if(!g||!Qt(g.value))return;const S=[],_=[];for(const A of g.value.matchAll(/\S+/g))S.push(A[0]),_.push({start:g.at+(A.index??0),end:g.at+(A.index??0)+A[0].length});c.push({id:h,label:p,tokens:S,spans:_,group:y,...j})},m=(h,p,g,y)=>{const j=p==="joint"?pn:un;for(const[S,_]of j){const A=p==="joint"?S==="range"?r(h.attrs.type?.value):S==="actuatorfrcrange"?l(h,_):void 0:l(h,_);d(`${p}[${g}].${S}`,`${p==="joint"?"关节":"执行器"}「${g}」的${_}`,h.attrs[S],y,{...A?{unit:A}:{},...S.endsWith("range")?{hint:"下限 上限"}:{}})}};for(const h of t)if(!Be(h,"default")){if(h.tag==="option"){d("option.timestep","物理步长",h.attrs.timestep,"物理与时间",{unit:"秒",note:"每推进一步物理用多少秒。一个控制拍里有「控制周期 ÷ 物理步长」步。"}),d("option.gravity","重力加速度",h.attrs.gravity,"物理与时间",{unit:"米 / 秒²",hint:"x y z 三个方向"});continue}if(h.tag==="joint"&&h.attrs.name){m(h,"joint",h.attrs.name.value,"关节");continue}if(fn.has(h.tag)&&Be(h,"actuator")&&h.attrs.name){m(h,h.tag,h.attrs.name.value,"执行器");continue}h.tag==="body"&&h.parent?.tag==="worldbody"&&h.attrs.name&&d(`body[${h.attrs.name.value}].pos`,`「${h.attrs.name.value}」的位置`,h.attrs.pos,"物体与位置",{unit:"米",hint:"x y z"}),h.tag==="geom"&&h.attrs.name&&h.attrs.mass&&d(`geom[${h.attrs.name.value}].mass`,`几何体「${h.attrs.name.value}」的质量`,h.attrs.mass,"物体与位置",{unit:"千克"})}for(const h of t){if(h.tag!=="default")continue;let p="根";for(let g=h;g&&g.tag==="default";g=g.parent){const y=g.attrs.class?.value;if(y){p=y;break}}for(const g of h.children){const y=g.tag==="joint"?"关节":fn.has(g.tag)?"执行器":void 0;if(y)for(const[j,S]of g.tag==="joint"?pn:un){const _=g.tag==="joint"?j==="range"?o:void 0:l(g,S);d(`default[${p}].${g.tag}.${j}`,`默认值「${p}」：${y}的${S}`,g.attrs[j],"默认值",{..._?{unit:_}:{},note:`凡是没有单独写这一项的${y}都用它`,...j.endsWith("range")?{hint:"下限 上限"}:{}})}}}return c}const N=s=>s&&typeof s=="object"&&!Array.isArray(s)?s:{};function ts(s,e,n){const t=N(s).projects;if(!Array.isArray(t))return null;for(const[i,o]of t.entries()){if(N(o).id!==e)continue;const r=N(o).scenes;if(!Array.isArray(r))return null;for(const[a,l]of r.entries())if(N(l).id===n)return{path:`projects.${i}.scenes.${a}`,value:N(l)}}return null}function ss(s){const e=new Map;let n=0;const t=()=>{for(;n<s.length&&` 	\r
`.includes(s[n]??"");)n++};function i(){throw new Error(`不是 JSON（第 ${n+1} 个字符处）`)}const o=()=>{n++;let l="";for(;;){const c=s[n];if(c===void 0&&i(),n++,c==='"')return l;if(c==="\\"){const d=s[n];if(n++,d==="u"){n+=4;continue}l+=d??"";continue}l+=c}},r=l=>{s.startsWith(l,n)||i(),n+=l.length},a=l=>{t();const c=s[n];if(c==="{"){if(n++,t(),s[n]==="}"){n++;return}for(;;){t(),s[n]!=='"'&&i();const m=o();if(t(),s[n]!==":"&&i(),n++,a(l?`${l}.${m}`:m),t(),s[n]===","){n++;continue}if(s[n]==="}"){n++;return}i()}}if(c==="["){if(n++,t(),s[n]==="]"){n++;return}for(let m=0;;m++){if(a(`${l}.${m}`),t(),s[n]===","){n++;continue}if(s[n]==="]"){n++;return}i()}}if(c==='"'){o();return}if(c==="t")return r("true");if(c==="f")return r("false");if(c==="n")return r("null");const d=/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(s.slice(n,n+40));d||i(),e.set(l,{start:n,end:n+d[0].length}),n+=d[0].length};return a(""),e}const gn={limit:"阈值",min:"下限",max:"上限",limit_angle:"倾倒的角度阈值",radius:"判定的半径",release_above:"松开时夹爪的开度要高于",position_range:"位置的随机范围",velocity_range:"速度的随机范围",ranges:"随机范围",bias_range:"偏置的随机范围"},bn={pos:"位置",xy:"位置的随机范围",yaw_deg:"朝向的随机范围",position:"位置",velocity:"速度"},yn=s=>["joint_position","joint_position_reference","joint_position_command"].includes(String(s)),is={limit:"弧度",limit_angle:"弧度",radius:"米",yaw_deg:"度"};function os(s,e,n,t={}){let i,o;try{i=JSON.parse(s),o=ss(s)}catch{return{parameters:[]}}const r=ts(i,e,n);if(!r)return{parameters:[]};const a=[],l=[],c=_=>{l.includes(_)||l.push(_)},d=(_,A,b,k,f={})=>{const w=Array.isArray(A)?A:[A];if(w.length===0||!w.every(T=>typeof T=="number"))return;const x=w.map((T,I)=>o.get(Array.isArray(A)?`${r.path}.${_}.${I}`:`${r.path}.${_}`));if(x.some(T=>!T))return;const v=x.filter(T=>T!==void 0);a.push({id:`manifest:${_}`,label:b,tokens:v.map(T=>s.slice(T.start,T.end)),spans:v,group:k,...f})},m={hint:"下限 上限"},h=(_,A,b,k)=>{Array.isArray(A)&&A.forEach((f,w)=>{Array.isArray(f)&&f.length===2&&f.every(x=>typeof x=="number")&&f[0]===f[1]?g+=1:d(`${_}.${w}`,f,b(w),k,m)})},p=r.value;let g=0;const y=p.control_dt;typeof y=="number"&&y>0&&d("control_dt",y,"控制周期","时间",{unit:"秒",note:`每一拍 ${y} 秒，每秒 ${Math.round(1/y)} 拍。RoboSim.json 里策略的约定写着每秒多少拍，改了这里也要改那里。`});const j=Array.isArray(p.mdps)?p.mdps:[];j.forEach((_,A)=>{const b=N(_),k=j.length>1&&typeof b.id=="string"?`（${b.id}）`:"",f=`mdps.${A}`;for(const[w,x]of Object.entries(N(b.commands))){const v=N(x),T=`${f}.commands.${w}`,I=N(v.ui).inputs;Array.isArray(I)&&I.forEach((L,M)=>{const W=N(L);if(W.type!=="slider")return;const C=`指令「${String(W.label??W.name??`第 ${M+1} 项`)}」`;d(`${T}.ui.inputs.${M}.min`,W.min,`${C}的下限${k}`,"指令",{note:"滑块拨不到这个范围之外"}),d(`${T}.ui.inputs.${M}.max`,W.max,`${C}的上限${k}`,"指令",{note:"滑块拨不到这个范围之外"}),d(`${T}.ui.inputs.${M}.default`,W.default,`${C}的默认值${k}`,"指令",{note:"松手、每一回合开始时都回到它"}),d(`${T}.ui.inputs.${M}.step`,W.step,`${C}的步长${k}`,"指令")}),v.name==="RoboSim_ik"&&(d(`${T}.speed`,v.speed,`指令「${w}」：手移动的速度${k}`,"指令",{unit:"米 / 秒"}),d(`${T}.home`,v.home,`指令「${w}」：每一回合开始时手的位置${k}`,"指令",{hint:"x y z（米） 俯仰（度）"})),Array.isArray(v.resampling_time_range)&&d(`${T}.resampling_time_range`,v.resampling_time_range,`指令「${w}」隔多久重新抽一次${k}`,"指令",{unit:"秒",hint:"下限 上限"});const q=v.command_field==="vel_command_b"?[...gt,...bt]:[];h(`${T}.rand_ranges`,v.rand_ranges,L=>`指令「${w}」每一回合随机抽样的范围：${q[L]??`第 ${L+1} 个分量`}${k}`,"指令")}for(const[w,x]of Object.entries(N(b.actions))){const v=N(x),T=`动作项「${w}」`,I=`${f}.actions.${w}`,q=yn(v.type)?"策略的回答乘上它，加到默认位置和偏移上，才是关节目标":"策略的回答乘上它，才是执行器要给的";if(v.scale&&typeof v.scale=="object"&&!Array.isArray(v.scale))for(const[L,M]of Object.entries(N(v.scale)))d(`${I}.scale.${L}`,M,`${T}对关节「${L.slice(L.lastIndexOf("/")+1)}」的缩放${k}`,"动作",{note:q});else d(`${I}.scale`,v.scale,`${T}的缩放${k}`,"动作",{note:q});d(`${I}.offset`,v.offset,`${T}的偏移${k}`,"动作",{note:"加上它"})}for(const[w,x]of Object.entries(N(b.terminations))){const v=N(x),T=`终止条件「${t[w]??w}」`,I=`${f}.terminations.${w}`;d(`${I}.episode_length_s`,v.episode_length_s,`回合长度${k}`,"终止条件",{unit:"秒",note:"时间到，这一回合就结束，记作「时间到」"});const q=[[T,N(v.params),I,void 0]];if(Array.isArray(v.lanes)){const L=typeof v.fused=="string"?v.fused:"追踪出来的算子";c(`终止条件「${v.lanes.map(M=>String(N(M).name??w)).join("」「")}」的判定在追踪出来的算子里（${L}），阈值和「时间到」的拍数都在算子里；表里标「不起作用」的数是导出时记下的，改了算子不变。`),v.lanes.forEach((M,W)=>{const C=N(M);q.push([`终止条件「${String(C.name??w)}」`,N(C.params),`${I}.lanes.${W}`,`判定在算子里（${L}），这个数只是导出时记下的：改了不起作用`])})}for(const[L,M,W,C]of q)for(const[P,B]of Object.entries(M))d(`${W}.params.${P}`,B,`${L}：${gn[P]??P}${k}`,"终止条件",{unit:is[P],...Array.isArray(B)?m:{},...C?{locked:C}:{}})}Array.isArray(b.events)&&b.events.forEach((w,x)=>{const v=N(w),I=`事件「${String(v.name??`第 ${x+1} 个`)}」`,q=`${f}.events.${x}`,L=v.name==="reset_base"?yt:[],M=typeof v.onnx=="string"?`这个事件按算子运行（${v.onnx}），随机数从上面「随机抽样的范围」里抽；这个数是导出时记下的，改了不起作用`:v.native===!0?`这个事件没有算子，运行时引擎另行处理；这个数是导出时记下的，改了不起作用${typeof v.reason=="string"?`（${v.reason}）`:""}`:void 0;M&&c("带算子的事件只读「随机抽样的范围」；它们的其余参数是导出时记下的，表里标「不起作用」。"),h(`${q}.rand_ranges`,v.rand_ranges,P=>`${I}随机抽样的范围：${L[P]??`第 ${P+1} 个分量`}`,"每一回合开始时");const W=P=>{if(v.name==="RoboSim_reset_joints"){const[B="",F="",O]=P;return`关节「${F}」的${B==="velocity"?"速度":"位置"}${O?"的大小":""}`}if(v.name==="RoboSim_reset_free"){const[B="",F="",O]=P,ge=F==="pos"?"位置":bn[F]??`「${F}」`;return`「${B}」的${ge}${O===void 0?"":`：${["前后","左右"][Number(O)]??`第 ${Number(O)+1} 个`}`}`}return P.map((B,F)=>(P[F-1]==="xy"?["前后","左右"][Number(B)]:void 0)??bn[B]??gn[B]??`「${B}」`).join(" ")},C=(P,B)=>{if(P&&typeof P=="object"&&!Array.isArray(P))for(const[F,O]of Object.entries(N(P)))C(O,[...B,F]);else{const F=B.some(O=>O.endsWith("_deg"))?"度":void 0;d(`${q}.params.${B.join(".")}`,P,`${I}：${W(B)}${k}`,"每一回合开始时",{...F?{unit:F}:{},...Array.isArray(P)?m:{},...M?{locked:M}:{}})}};C(N(v.params),[])})});const S=j.some(_=>Object.values(N(N(_).actions)).some(A=>yn(N(A).type)));return Array.isArray(p.policies)&&p.policies.forEach((_,A)=>{const b=N(_),k=String(b.id??`第 ${A+1} 个`),f=Array.isArray(b.policy_joint_names)?b.policy_joint_names.map(String):[],w=(v,T,I,q)=>{Array.isArray(b[v])&&b[v].forEach((L,M)=>{const W=String(f[M]??`第 ${M+1} 个`).slice(String(f[M]??"").lastIndexOf("/")+1);d(`policies.${A}.${v}.${M}`,L,`策略「${k}」：关节「${W}」的${T}`,"策略的约定",{note:I,...q?{locked:q}:{}})})},x=S?void 0:"这个场景没有位置类的动作项，引擎不读它：改了不起作用";w("default_joint_pos","默认位置","位置类动作项的目标从这里起算：目标 = 默认位置 + 偏移 + 缩放 × 策略的回答",x),w("encoder_bias","编码器偏置","关节目标再减去它：策略是按带着这点偏差的读数练出来的",x)}),g>0&&c(`另有 ${g} 个随机抽样的范围是 0…0（等于不随机），没有列出；要让它们随机，在下面的文件里把那一对数改开。`),l.length>0?{parameters:a,notes:l}:{parameters:a}}function rs(s,e){const n=s.trim().split(/[\s,，]+/).filter(Boolean);if(n.length!==e)return null;const t=[];for(const i of n){if(!nt.test(i))return null;t.push(i)}return t}function as(s,e,n){let t=s;for(let i=e.length-1;i>=0;i--){const o=e[i],r=n[i];!o||r===void 0||(t=t.slice(0,o.start)+r+t.slice(o.end))}return t}const ls=`/**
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
`,ds=`/**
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
  BundleAccount,
  BundleEdits,
  BundleFile,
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
import { BUNDLE_ID, fileList, fileListText, packBundle, unpackBundle, type BundleFiles } from './bundle'
import { fetchJson, fetchText, loadEngine, loadManifestReader } from './engine'
import { InternalsPanel, type InternalsView, type LoopView, type SavedBundle, type SceneFile, type SceneFiles, type SceneNote } from './internals'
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
  /** The bundle's files, where a person opened it from their own: nothing is fetched for it. */
  local: BundleFiles | null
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
const BUNDLE_FIX =
  '场景包是「看内部 → 场景文件」里「另存为场景包」存出来的 zip（或者把一个场景包目录压成的 zip），名字只能用字母、数字、点、横线和下划线，并且不能和站点上已有的重名。'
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

/** A bundle's account of itself as a page shows a scene by it: its name and its scenes that are objects with a name; none where there is none. */
function bundleAccount(build: unknown): BundleAccount | null {
  const record = build as { name?: unknown; description?: unknown; scenes?: unknown } | null
  const scenes = (Array.isArray(record?.scenes) ? record.scenes : []).filter(
    (item): item is SceneMeta => !!item && typeof item === 'object' && typeof (item as SceneMeta).id === 'string',
  )
  if (typeof record?.name !== 'string' || scenes.length === 0) return null
  return { name: record.name, description: typeof record.description === 'string' ? record.description : '', scenes }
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
  /** Bundles opened from a person's own files, by the name taken from the file; they live as long as the page. */
  private readonly local = new Map<string, BundleFiles>()
  /** What names the site's own bundles have, once asked; read from \`sim/index.json\`, where there is one. */
  private siteBundles: Promise<Set<string>> | null = null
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
      { apply: (changes) => this.applyEdits(changes), saveBundle: (id) => this.saveBundle(id), openBundle: (file) => this.openBundle(file) },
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

  /**
   * A bundle a person picked, kept under the name its zip gives itself. That name is refused
   * where the site has a bundle of its own by it: the two would be taken for one.
   */
  private async takeBundle(file: BundleFile): Promise<string> {
    try {
      const unpacked = await unpackBundle(file.bytes, file.name)
      const id = unpacked.id
      if ((await this.siteBundleNames()).has(id)) {
        throw new Error(\`它的名字「\${id}」和这个站点上的一个场景包一样，打开后会和它分不清：另存时换个名字\`)
      }
      this.local.set(id, unpacked.files)
      return id
    } catch (error) {
      throw new SimHostError('bad_bundle', \`打不开「\${file.name}」：\${reasonOf(error)}\`, BUNDLE_FIX)
    }
  }

  /** The names of the bundles the site hosts; none where it says. */
  private siteBundleNames(): Promise<Set<string>> {
    if (!this.siteBundles) {
      this.siteBundles = fetchJson(\`\${import.meta.env.BASE_URL}sim/index.json\`, '场景包的索引')
        .then((index: unknown) => {
          const builds = (index as { builds?: unknown } | null)?.builds
          return new Set(Array.isArray(builds) ? builds.filter((id): id is string => typeof id === 'string') : [])
        })
        .catch(() => new Set<string>())
    }
    return this.siteBundles
  }

  /** A file of a bundle as published: from the person's own copy where they opened it from one. */
  private fileBytes(bundle: SceneBundle, relPath: string): Promise<ArrayBuffer> {
    const own = bundle.local?.get(relPath)
    return own ? Promise.resolve(own.slice().buffer as ArrayBuffer) : fetchBytes(bundle.baseUrl, relPath)
  }

  /**
   * The bundle as the scene runs on it, packed to be kept or given away under a name of its
   * own. Every file travels: the ones a person changed as they are now — in it they are the
   * published ones — and the rest as published.
   */
  async saveBundle(buildId: string): Promise<SavedBundle> {
    const bundle = this.bundle
    if (!bundle) throw new SimHostError('no_scene', '还没有加载场景，没有场景包可存')
    const id = buildId.trim()
    if (id === bundle.buildId) {
      throw new SimHostError('bad_bundle', \`「\${id}」是正在用的场景包的名字：另存要换一个，不然放回站点时会把原来那份盖掉\`, BUNDLE_FIX)
    }
    if (!BUNDLE_ID.test(id)) {
      throw new SimHostError('bad_bundle', '场景包的名字只能用字母、数字、点、横线和下划线，开头要是字母或数字，至多 64 个字符', BUNDLE_FIX)
    }
    if ((await this.siteBundleNames()).has(id)) {
      throw new SimHostError('bad_bundle', \`这个站点上已经有叫「\${id}」的场景包：另存要换一个名字，免得和它分不清\`, BUNDLE_FIX)
    }
    const encoder = new TextEncoder()
    // Every file of the bundle, by the list it was published with, or by what the person's own copy holds.
    const listed = bundle.local ? [...bundle.local.keys()] : fileList(await fetchText(\`\${bundle.baseUrl}files.json\`, '场景包的文件清单 files.json'))
    const names = [...new Set([...listed.filter((name) => name !== 'files.json'), 'files.json'])].sort()
    const files: [string, Uint8Array][] = []
    for (const name of names) {
      if (name === 'files.json') files.push([name, encoder.encode(fileListText(names))])
      else if (name === 'manifest.json') files.push([name, encoder.encode(bundle.edits.manifest ?? bundle.published.manifest)])
      else if (name === 'RoboSim.json') {
        const meta = bundle.edits.meta ?? bundle.published.meta
        if (meta !== null) files.push([name, encoder.encode(meta)])
      } else if (name === bundle.archive && bundle.edits.archives?.[name] && Object.keys(bundle.edits.archives[name] ?? {}).length > 0) {
        files.push([name, new Uint8Array(await rewriteMjz(await this.fileBytes(bundle, name), bundle.edits.archives[name] ?? {}))])
      } else files.push([name, new Uint8Array(await this.fileBytes(bundle, name))])
    }
    const bytes = await packBundle(id, files)
    return { name: \`\${id}.zip\`, bytes, files: files.length, changed: this.loaded?.info.edits ?? [] }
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
      const bytes = await this.fileBytes(bundle, archive)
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
    // A bundle from a person's own files is unpacked here, once, and named as its zip names itself.
    if (message.bundle_file) message = { ...message, build_id: await this.takeBundle(message.bundle_file), bundle_file: undefined }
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
   * Loads the first scene of a bundle a person picked, from their own files, on the scene's own
   * policy. The bundle is kept for as long as the page lives, under the name its zip gives it.
   */
  openBundle(file: File): Promise<void> {
    return file
      .arrayBuffer()
      .then((bytes) => this.ask({ type: 'load', build_id: '', project_id: null, scene_id: null, bundle_file: { name: file.name, bytes } }))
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
    // …or from a person's own files, where the bundle was opened from them in this page.
    const local = this.local.get(message.build_id) ?? null
    const baseUrl = \`\${(message.base_path ?? \`\${import.meta.env.BASE_URL}sim/\${message.build_id}/\`).replace(/\\/+$/, '')}/\`
    const absolute = local === null ? new URL(baseUrl, window.location.href).href : null
    // Seeded before the load, because the first episode starts inside it.
    random.seed(message.seed ?? Number.NaN)

    // Each file of the bundle is read once per load, whoever asks: the manifest's reader, the
    // engine, the look taken at a changed archive.
    const fetched = new Map<string, Promise<ArrayBuffer>>()
    const bytes = (relPath: string): Promise<ArrayBuffer> => {
      let got = fetched.get(relPath)
      if (!got) {
        const own = local?.get(relPath)
        fetched.set(relPath, (got = own ? Promise.resolve(own.slice().buffer as ArrayBuffer) : fetchBytes(absolute ?? baseUrl, relPath)))
      }
      return got
    }
    const source: ByteSource = (relPath) => {
      // An archive with changed files is the published one, rewritten around them.
      const changed = edits.archives?.[relPath]
      return changed && Object.keys(changed).length > 0
        ? async () => rewriteMjz(await bytes(relPath), changed)
        : async () => bytes(relPath)
    }

    /** A document of the bundle: from the person's copy, or the site's; none where the bundle has none. */
    const document = async (name: string, what: string): Promise<string> =>
      local !== null
        ? new TextDecoder().decode(await bytes(name))
        : fetchText(\`\${baseUrl}\${name}\`, what).catch(async (error: unknown) => {
            // Not on the site: a bundle opened from a person's files does not outlive its page.
            // The site's index says which bundles it has where it says at all; a server that
            // answers otherwise for a file it has not (a development server answers 500) is read
            // by the index then.
            const said = reasonOf(error)
            // (\`fetchText\` says the status in parentheses of its own: full-width ones.)
            const status = /HTTP (\\d+)）/.exec(said)?.[1]
            const known = message.base_path === undefined && status !== undefined ? await this.siteBundleNames() : null
            if (status === '404' || (known !== null && known.size > 0 && !known.has(message.build_id))) {
              throw new SimHostError(
                'no_bundle',
                \`这个站点上没有场景包「\${message.build_id}」。从本地打开的场景包只在打开它的那个页面里有效，刷新之后要重新打开。\`,
              )
            }
            throw error
          })
    const [manifestText, metaText] = await Promise.all([
      document('manifest.json', '场景包的 manifest.json'),
      local !== null && !local.has('RoboSim.json') ? Promise.resolve(null) : document('RoboSim.json', '场景包的 RoboSim.json').catch(() => null),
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
      bundle: bundleAccount(build),
      local: local !== null,
    }
    this.loaded = { baseUrl: local === null ? baseUrl : \`local:\${message.build_id}/\`, projectId: project.id, sceneId: sceneEntry.id, info, rebuilt: changed }
    this.bundle = {
      baseUrl: absolute ?? \`local:\${message.build_id}/\`,
      buildId: message.build_id,
      projectId: project.id,
      sceneId: sceneEntry.id,
      published,
      edits,
      archive,
      local,
    }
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
      demo: this.script !== null || this.demo !== null,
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
`,cs=`/**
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
`,hs=`/**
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
`,ms=`/**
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
`,ps=`/**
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

`;class us{typed=new Map;outcome=null;pending=!1;open=!1;openGroups=new Map}const qe=(s,e)=>`${s}|${JSON.stringify(e)}`,fs="RoboSim 场景描述文件的修改",st=s=>s instanceof Error?s.message:String(s),gs=s=>{const e=s?.fix;return`${st(s)}${typeof e=="string"&&e?` ${e}`:""}`};function wn(s,e){const n=u("a");n.href=URL.createObjectURL(s),n.download=e,n.click(),setTimeout(()=>URL.revokeObjectURL(n.href),1e3)}function bs(s){const e=s&&typeof s=="object"?s:null;return e?e.kind==="manifest"||e.kind==="meta"?!0:e.kind==="archive"&&typeof e.archive=="string"&&typeof e.entry=="string":!1}function ys(s,e){let n;try{n=JSON.parse(s)}catch(o){return`不是 JSON（${st(o)}）`}const t=n&&typeof n=="object"?n:null;if(!t||!Array.isArray(t.files))return"不是「导出修改」写出来的文件";if(t.build_id!==e)return`是给场景包「${String(t.build_id)}」的，这里是「${e}」`;const i=[];for(const o of t.files){const r=o&&typeof o=="object"?o:null;if(!r||!bs(r.where)||typeof r.text!="string")return"里有一项不是「哪个文件、什么文字」";i.push({where:r.where,text:r.text})}return i}const ws=[{file:"plugins.ts",what:"每个控制步看到的状态：观测项、指令项、回合的记录",text:hs},{file:"arms.ts",what:"一个回合怎样算结束、每回合开始时怎样复位",text:ls},{file:"ik.ts",what:"逆运动学：捏合点与工具俯仰 → 关节目标；夹爪与抓取",text:cs},{file:"scripts.ts",what:"演示脚本：抓取放置、双臂叠毛巾",text:ms},{file:"tools.ts",what:"对话指令的工具：move / hold / capture_scene / finish",text:ps},{file:"host.ts",what:"仿真宿主：帧循环、按键、回合上报",text:ds}];class vs{constructor(e,n,t,i,o=()=>{}){this.view=n,this.files=t,this.edits=i,this.onChange=o,this.button=u("button","RoboSim-internals-toggle","看内部"),this.button.type="button",this.button.title="这一刻的数字、场景文件和正在运行的代码（快捷键 I）",this.button.setAttribute("aria-expanded","false"),this.button.setAttribute("aria-controls","RoboSim-internals"),this.button.addEventListener("click",()=>this.toggle());const r=u("button","RoboSim-internals-close","收起");r.type="button",r.addEventListener("click",()=>this.hide());const a=u("header","RoboSim-internals-head");a.append(u("strong","","看内部"),u("p","RoboSim-internals-lead","画面里正在发生的事，连同它的数字、场景文件和正在运行的代码。"),r),this.body=u("div","RoboSim-internals-body"),this.drawer=u("aside","RoboSim-internals"),this.drawer.hidden=!0,this.drawer.id="RoboSim-internals",this.drawer.setAttribute("aria-label","看内部"),this.drawer.append(a,this.body),e.append(this.button,this.drawer)}view;files;edits;onChange;button;drawer;body;updates=[];latest={scene:null,loop:_s(),arms:[],loads:0};builtFor="";open=!1;drawnAt=0;drafts=new us;hideButton(){this.button.hidden=!0}get isOpen(){return this.open}toggle(){this.open?this.hide():this.show()}show(){this.open||(this.open=!0,this.drawer.hidden=!1,this.button.classList.add("is-open"),this.button.setAttribute("aria-expanded","true"),this.draw(performance.now(),!0),this.onChange(!0))}hide(){this.open&&(this.open=!1,this.drawer.hidden=!0,this.button.classList.remove("is-open"),this.button.setAttribute("aria-expanded","false"),this.onChange(!1))}tick(e){this.open&&this.draw(e,!1)}draw(e,n){if(!n&&e-this.drawnAt<200)return;this.drawnAt=e,this.latest=this.view();const t=this.latest,i=[t.loads,t.scene?.key??"",t.loop.obs.names.join(","),t.loop.action.names.join(","),t.loop.commands.map(o=>o.id).join(","),t.arms.map(({name:o,arm:r})=>`${o}:${r.joints.join(",")}`).join(";")].join("|");i!==this.builtFor&&(this.builtFor=i,this.updates.length=0,this.body.replaceChildren(),t.scene&&this.body.append(ks(t.scene)),this.body.append(xs(()=>this.latest.loop,this.updates)),t.arms.forEach((o,r)=>{const a=()=>this.latest.arms[r];this.body.append(Ts(()=>a()?.name??"",()=>a()?.arm,()=>a()?.gripper??null,()=>this.latest.loop.commands,this.updates))}),this.body.append(Rs(this.files,this.edits,this.drafts,this.updates),Ps()));for(const o of this.updates)o()}}function _s(){return{running:!1,heldBy:null,episode:0,step:0,time:0,controlDt:0,fps:0,realTimeFactor:0,policy:null,obs:{names:[],values:[]},action:{names:[],values:[]},commands:[],terminations:[]}}function ks(s){const e=u("details","RoboSim-internals-section");e.open=!0,e.append(u("summary","",`场景：${s.name}`));const n=[["标识",`${s.key}`],["机器人",s.robot??"（未写明）"],["策略",js(s.policy)],["它做什么",s.description],["每回合开始",s.reset?.summary??"（未写明）"],["描述文件",s.edits.length>0?`改过 ${s.edits.length} 个：${s.edits.join("、")}`:"和发布时的一样"]];if(s.reset?.note&&n.push(["要知道",s.reset.note]),e.append(Ds(n)),s.simplifications.length>0){const t=u("p","RoboSim-internals-label","这个场景省略了什么"),i=u("ul","RoboSim-internals-list");for(const o of s.simplifications)i.append(u("li","",o));e.append(t,i)}return e}function js(s){if(!s.id)return"不带策略：机器人只受物理约束";const e=s.name??s.id;return s.role==="policy"?`${e}（${s.id}）`:`${e}：动作来自人的按键、演示脚本或对话指令，不来自网络`}function xs(s,e){const n=u("details","RoboSim-internals-section");n.open=!0,n.append(u("summary","","这一步：观测 → 策略 → 动作 → 物理 → 终止判定"));const t=u("div","RoboSim-internals-strip"),i=u("span","RoboSim-internals-node"),o=u("span","RoboSim-internals-node"),r=u("span","RoboSim-internals-node"),a=u("span","RoboSim-internals-node"),l=u("span","RoboSim-internals-node");for(const h of[i,o,r])t.append(h,u("i","","→"));t.append(a,u("i","","→"),l),n.append(t),e.push(()=>{const h=s();i.textContent=`观测 ${h.obs.values.length} 维`,o.textContent=h.policy?`策略 ${h.policy}`:"没有策略",r.textContent=`动作 ${h.action.values.length} 维`,a.textContent=`物理 ${h.controlDt>0?Math.round(1/h.controlDt):"?"} Hz`;const p=h.terminations.filter(g=>g.active).map(g=>g.label);l.textContent=p.length>0?`终止判定：${p.join("、")}`:"终止判定：都不成立",l.classList.toggle("is-on",p.length>0)});const c=u("p","RoboSim-internals-status");n.append(c),e.push(()=>{const h=s(),p=h.realTimeFactor>0?` · 实时 ×${h.realTimeFactor.toFixed(2)}`:"",g=h.heldBy?`回合结束，停在最后一帧 — ${h.heldBy}（R 键开始下一回合）`:h.running?"运行中":"已暂停";c.textContent=`第 ${h.episode} 回合 · 第 ${h.step} 步 · ${h.time.toFixed(2)} 秒 · ${g} · ${Math.round(h.fps)} fps${p}`,c.classList.toggle("is-paused",!h.running)});const d=s(),m=(h,p)=>h.length>0?h.length:p.length;return n.append(vn("观测：策略在这一步拿到的",()=>s().obs.names,()=>s().obs.values,m(d.obs.values,d.obs.names),e)),n.append(vn("动作：策略对上面的观测的回答",()=>s().action.names,()=>s().action.values,m(d.action.values,d.action.names),e)),n.append(Ss(()=>s().commands,e)),n.append(Es(()=>s().terminations,e)),n}function vn(s,e,n,t,i){const o=u("div","RoboSim-internals-block");o.append(u("p","RoboSim-internals-label",s));const r=ue(["#","含义","值"],t,3);return i.push(()=>{const a=e(),l=n(),c=l.length>0?l.length:a.length;for(let d=0;d<c;d++)r.cells[d]?.[0]?.replaceChildren(u("span","",String(d+1))),r.cells[d]?.[1]?.replaceChildren(u("span","",a[d]??"—")),r.cells[d]?.[2]?.replaceChildren(u("span","RoboSim-internals-num",G(l[d])))}),o.append(r.root),o}function Ss(s,e){const n=s(),t=u("div","RoboSim-internals-block");if(t.append(u("p","RoboSim-internals-label","指令项：按键、演示脚本和对话指令写的都是这些")),n.length===0)return t.append(u("p","RoboSim-internals-empty","这个场景没有指令项")),t;const i=ue(["指令","此刻的值","范围"],n.length,3),o=n.map(({min:r,max:a})=>it(r,a));return n.forEach(({min:r,max:a},l)=>i.cells[l]?.[2]?.append(o[l]??u("span"),u("span","RoboSim-internals-bar-limits",`${Ee(r)} … ${Ee(a)}`))),e.push(()=>{s().forEach((r,a)=>{i.cells[a]?.[0]?.replaceChildren(u("span","",`${r.label}（${r.id}）`)),i.cells[a]?.[1]?.replaceChildren(u("span","RoboSim-internals-num",G(r.value))),o[a]?.set(r.value)})}),t.append(i.root),t}function Es(s,e){const n=u("div","RoboSim-internals-block");if(n.append(u("p","RoboSim-internals-label","终止条件：任何一条成立，这一回合就结束")),s().length===0)return n.append(u("p","RoboSim-internals-empty","这个场景没有终止条件")),n;const t=ue(["条件","此刻"],s().length,2);return e.push(()=>{s().forEach((i,o)=>{t.cells[o]?.[0]?.replaceChildren(u("span","",`${i.label}（${i.name}）`));const r=u("span",i.active?"is-on":"",i.active?"成立":"不成立");t.cells[o]?.[1]?.replaceChildren(r)})}),n.append(t.root),n}function Ts(s,e,n,t,i){const o=()=>t().find(p=>p.id===n()),r=u("details","RoboSim-internals-section");r.open=!0;const a=u("summary","","机械臂");r.append(a),i.push(()=>{a.textContent=`机械臂「${s()}」：指令 → 逆运动学 → 关节`});const l=u("p","RoboSim-internals-fact"),c=u("p","RoboSim-internals-fact"),d=u("p","RoboSim-internals-fact"),m=u("p","RoboSim-internals-short");i.push(()=>{const p=e();if(!p)return;l.replaceChildren(u("span","RoboSim-internals-label","捏合点"),document.createTextNode(`目标 ${_n(p.goal.point)} · 实际 ${_n(p.pose.point)} · 相差 ${Bs(p.error.point)}`));const g=kn(p.goal.axis),y=kn(p.pose.axis);c.replaceChildren(u("span","RoboSim-internals-label","工具"),document.createTextNode(`俯仰：指令 ${G(p.command[3])}° · 实际 ${y.toFixed(1)}°（目标 ${g.toFixed(1)}°）· 方向相差 ${qs(p.error.axis)}`));const j=p.held?`捏着 ${p.held}`:"空着",S=o();d.replaceChildren(u("span","RoboSim-internals-label","夹爪"),document.createTextNode(`指令 ${G(S?.value)} · 实际开度 ${Math.max(0,p.opening).toFixed(2)}（0 合上，1 全开）· ${j}`));const _=p.error.point<=.01&&p.error.axis<=.1;m.hidden=_});const h=u("p","RoboSim-internals-fact");return i.push(()=>{const p=e();p&&h.replaceChildren(u("span","RoboSim-internals-label","指令"),document.createTextNode(`x ${G(p.command[0])} · y ${G(p.command[1])} · z ${G(p.command[2])} 米（相对底座）· 俯仰 ${G(p.command[3])}°`))}),m.append(document.createTextNode("手没有到达目标。它停在能到的地方；差多少见上两行，顶着限位的关节在下面标出。"),u("span","RoboSim-internals-note","这个臂竖直的工具只在贴近桌面时做得到，越靠近底座越要竖直。")),r.append(l,c,h,d,m,As(e,i)),r}function As(s,e){const n=s(),t=u("div","RoboSim-internals-block");t.append(u("p","RoboSim-internals-label","关节：逆运动学解出的目标，和伺服实际到达的位置"));const i=ue(["关节","目标","实际","在行程里的位置（弧度）"],n?.joints.length??0,4),o=(n?.joints??[]).map((r,a)=>it(n?.low[a]??0,n?.high[a]??0));return(n?.joints??[]).forEach((r,a)=>i.cells[a]?.[3]?.append(o[a]??u("span"),u("span","RoboSim-internals-bar-limits",`${Ee(n?.low[a])} … ${Ee(n?.high[a])}`))),e.push(()=>{const r=s();r&&r.joints.forEach((a,l)=>{const c=r.low[l]??0,d=r.high[l]??0,m=r.actual[l]??0;i.cells[l]?.[0]?.replaceChildren(u("span","",a)),i.cells[l]?.[1]?.replaceChildren(u("span","RoboSim-internals-num",G(r.target[l]))),i.cells[l]?.[2]?.replaceChildren(u("span","RoboSim-internals-num",G(m))),o[l]?.set(m),i.cells[l]?.[0]?.classList.toggle("is-limit",m<=c+.0175||m>=d-.0175)})}),t.append(i.root,u("p","RoboSim-internals-note","标红的关节已经到了限位。角度的单位是弧度。")),t}function Rs(s,e,n,t){const i=u("details","RoboSim-internals-section");i.open=n.open,i.append(u("summary","","场景文件：它运行的模型，和它由以生成的定义 — 能看，也能改"));const o=u("div"),r=u("p","RoboSim-internals-empty","展开后读取…");o.append(r),i.append(o);let a=!1;const l=()=>{a||(a=!0,s().then(c=>$s(o,c,e,n,t)).catch(c=>{o.replaceChildren(u("p","RoboSim-internals-empty is-failed",`读取失败：${String(c)}`))}))};return i.addEventListener("toggle",()=>{n.open=i.open,i.open&&l()}),n.open&&l(),i}function $s(s,e,n,t,i){s.replaceChildren();const o=e.build_id,r=u("button","RoboSim-internals-button is-primary","应用并重新加载"),a=u("button","RoboSim-internals-button","全部恢复原样"),l=u("button","RoboSim-internals-button","导出修改"),c=u("button","RoboSim-internals-button","导入修改"),d=u("button","RoboSim-internals-button","另存为场景包"),m=u("button","RoboSim-internals-button","打开场景包"),h=u("input"),p=u("input"),g=u("p","RoboSim-internals-outcome");p.type="file",p.accept=".json,application/json",p.hidden=!0,p.setAttribute("aria-label","要导入的修改文件"),h.type="file",h.accept=".zip,application/zip",h.hidden=!0,h.setAttribute("aria-label","要打开的场景包");const y=u("div","RoboSim-internals-toolbar");y.append(r,a,l,c,d,m,h,p),s.append(u("p","RoboSim-internals-note is-lead","这些是这个场景赖以运行的描述文件。每个文件上面的参数表列的是文件里有名字的数：在这里改，写进的是下面文件里的那几个字符，别处照旧；也可以直接在框里改。点「应用并重新加载」，场景就按改过的文件重新加载。修改保存在这个浏览器里（按场景包），下次打开还在，能导出成一份修改文件带到别处导入；「另存为场景包」则把整个场景包连同修改存成一个新的（zip），别人打开它就是改过的样子，不再有「已修改」。引擎不认的修改会被拒绝，场景照旧按改动之前的文件运行，原因写在下面。"),y,g),i.push(()=>{r.disabled=a.disabled=l.disabled=c.disabled=d.disabled=m.disabled=t.pending,g.textContent=t.outcome?.text??"",g.hidden=t.outcome===null,g.classList.toggle("is-failed",t.outcome!==null&&!t.outcome.ok)});const j=async(b,k)=>{t.pending=!0,t.outcome={ok:!0,text:"正在按这些文件重新加载场景…"};try{await n.apply(b),t.outcome={ok:!0,text:k}}catch(f){t.outcome={ok:!1,text:f instanceof Error?f.message:String(f)}}finally{t.pending=!1}},S=[];for(const b of e.files){if(!("where"in b)){s.append(u("p","RoboSim-internals-plain",`${b.name}：${b.text}`));continue}if(b.where===null){const M=u("details","RoboSim-internals-file");M.append(u("summary","",b.name),u("p","RoboSim-internals-note",b.what),rt(b.text.split(`
`))),s.append(M);continue}const k=qe(o,b.where),f=t.typed.get(k);f!==void 0&&f===b.text&&t.typed.delete(k);const w=u("textarea","RoboSim-internals-edit");w.value=f??b.text,w.spellcheck=!1,w.setAttribute("wrap","off"),w.setAttribute("aria-label",b.name);const x=u("span","RoboSim-internals-badge is-unsaved","还没应用"),v=()=>{const M=w.value!==b.text;x.hidden=!M,M?t.typed.set(k,w.value):t.typed.delete(k)};w.addEventListener("input",v),v();const T=u("button","RoboSim-internals-button is-small","改回发布时的内容");T.type="button",T.disabled=b.published===null,T.addEventListener("click",()=>{w.value=b.published??"",v()});const I=u("p","RoboSim-internals-filehead");I.append(u("strong","",b.name)),b.text!==b.published&&I.append(u("span","RoboSim-internals-badge is-edited","已修改")),I.append(x,T);const q=u("div","RoboSim-internals-editfile");q.append(I,u("p","RoboSim-internals-note",b.what),w);const L=Ms(b,e.scene);L&&q.insertBefore(Ls(L,w,t,k),w),s.append(q),S.push({file:b,area:w,note:v})}r.type="button",r.addEventListener("click",()=>{const b=S.flatMap(({file:k,area:f})=>k.where===null||f.value===k.text?[]:[{where:k.where,text:f.value===k.published?null:f.value}]);if(b.length===0){t.outcome={ok:!0,text:"这些文件和场景正在用的一样，没有要应用的改动。"};return}j(b,`已按改过的 ${b.length} 个文件重新加载。`)}),a.type="button",a.addEventListener("click",()=>{if(window.confirm("把这个场景包里改过的描述文件全部改回发布时的内容，并重新加载场景？")){for(const b of t.typed.keys())b.startsWith(`${o}|`)&&t.typed.delete(b);j(null,"已全部改回发布时的文件，场景重新加载了。")}}),l.type="button",l.addEventListener("click",()=>{const b=e.files.flatMap(f=>"where"in f&&f.where!==null&&f.text!==f.published?[{where:f.where,text:f.text}]:[]);if(b.length===0){t.outcome={ok:!0,text:"没有改过的文件，没有什么可导出。"};return}const k=`${o}.edits.json`;wn(new Blob([JSON.stringify({format:fs,build_id:o,files:b},null,2)],{type:"application/json"}),k),t.outcome={ok:!0,text:`导出了 ${b.length} 个文件的修改：${k}${S.some(({file:f,area:w})=>w.value!==f.text)?"（框里还没应用的改动不在里面）":""}`}}),c.type="button",c.addEventListener("click",()=>p.click());const _=async(b,k)=>{t.pending=!0,t.outcome={ok:!0,text:b};try{t.outcome={ok:!0,text:await k()}}catch(f){t.outcome={ok:!1,text:gs(f)}}finally{t.pending=!1}};d.type="button",d.title="把整个场景包（模型、清单、策略的网络）连同你的修改存成一个 zip：别人打开它，看到的就是改过的样子",d.addEventListener("click",()=>{const b=e.files.some(w=>"where"in w&&w.text!==w.published),k=window.prompt("另存为场景包：给它起个名字（zip 里最外层文件夹的名字，放回站点时也是它的名字）。只能用字母、数字、点、横线和下划线，开头是字母或数字。",`${o}${b?"-edited":"-copy"}`);if(k===null)return;const f=k.trim();_("正在把这个场景包连同修改打成一个 zip…",async()=>{const w=await n.saveBundle(f);wn(new Blob([w.bytes],{type:"application/zip"}),w.name);const x=w.bytes.byteLength>=1048576?`${(w.bytes.byteLength/1048576).toFixed(1)} MB`:`${Math.max(1,Math.round(w.bytes.byteLength/1024))} KB`;return`已另存为「${w.name}」（${w.files} 个文件，${x}）${w.changed.length>0?`，改过的 ${w.changed.length} 个文件在里面已是改过的样子，打开它不再标「已修改」`:""}。要给别人用：把解压出来的 \`${f}/\` 放进站点的 sim/ 目录，在 sim/index.json 的 builds 里加上 \`${f}\`，重新部署；或者点「打开场景包」在这个页面里打开这个 zip（只在这次打开期间有效）。`})}),m.type="button",m.title="打开一个场景包（zip）：在这里保存的场景包，或者把一个场景包目录压成的 zip。它只在这个页面里有效，刷新之后要重新打开。",m.addEventListener("click",()=>h.click()),h.addEventListener("change",()=>{const b=h.files?.[0];h.value="",b&&_("正在打开场景包…",async()=>(await n.openBundle(b),`已打开场景包「${b.name}」。它来自你的文件，只在这个页面里有效；它的文件在上面，和发布时的一样，没有修改。`))}),p.addEventListener("change",()=>{const b=p.files?.[0];p.value="",b&&b.text().then(k=>A(k,b.name))});const A=async(b,k)=>{const f=ys(b,o);if(typeof f=="string"){t.outcome={ok:!1,text:`「${k}」导入不了：${f}`};return}for(const{where:w,text:x}of f){const v=S.find(({file:T})=>T.where!==null&&qe(o,T.where)===qe(o,w));v&&(v.area.value=x,v.note())}await j(f,`导入了 ${f.length} 个文件的修改，场景按它们重新加载。`)}}function Ms(s,e){return s.where===null?null:s.where.kind==="manifest"?n=>os(n,e.project_id,e.scene_id,e.terminations):s.where.kind==="archive"?n=>/^\s*(<\?xml|<!--|<mujoco)/.test(n)?{parameters:ns(n)}:{parameters:[]}:null}let Os=0;const Is=s=>new Map(s.map(e=>[e.id,e])),Ns=(s,e)=>s.size===e.length&&e.every(({parameter:n})=>{const t=s.get(n.id);return t!==void 0&&t.label===n.label&&t.group===n.group&&t.locked===n.locked});function Ls(s,e,n,t){const i=u("div","RoboSim-internals-params");let o=[],r=0,a=!1;const l=m=>{const h=m.parameter.tokens.length,p=rs(m.input.value,h);if(p===null){m.input.classList.add("is-invalid"),m.input.setAttribute("aria-invalid","true"),m.input.title=`要 ${h} 个数，用空格隔开`;return}if(m.input.classList.remove("is-invalid"),m.input.removeAttribute("aria-invalid"),m.input.title=m.parameter.note??"",p.join(" ")===m.parameter.tokens.join(" "))return;const g=e.scrollTop,y=e.scrollLeft;a=!0;try{e.value=as(e.value,m.parameter.spans,p),e.dispatchEvent(new Event("input",{bubbles:!0}))}finally{a=!1}e.scrollTop=g,e.scrollLeft=y,d()},c=m=>{i.replaceChildren(),o=[],i.hidden=m.parameters.length===0;const h=new Map;for(const p of m.parameters)h.set(p.group,[...h.get(p.group)??[],p]);for(const[p,g]of h){const y=`${t}|${p}`,j=u("details","RoboSim-internals-params-group"),S=n.openGroups.get(y);j.open=S!==void 0?S:g.length<=10;let _=!0;j.addEventListener("toggle",()=>{_||n.openGroups.set(y,j.open)}),window.setTimeout(()=>{_=!1},0),j.append(u("summary","",`${p}（${g.length}）`));const A=ue(["参数","值","单位"],g.length,3);g.forEach((b,k)=>{const f=A.cells[k]??[],w=u("span",b.note?"is-noted":"",b.label);w.title=b.note??"",f[0]?.append(w);const x=u("input","RoboSim-internals-param");x.type="text",x.value=b.tokens.join(" "),x.spellcheck=!1,x.setAttribute("aria-label",b.label);const v={parameter:b,input:x};if(b.locked){x.disabled=!0,x.title=b.locked;const T=u("span","RoboSim-internals-badge is-locked","不起作用");T.title=b.locked,f[1]?.append(x,T)}else x.title=b.note??"",x.addEventListener("input",()=>l(v)),x.addEventListener("blur",()=>{x.value=v.parameter.tokens.join(" "),x.title=v.parameter.note??"",x.classList.remove("is-invalid"),x.removeAttribute("aria-invalid")}),f[1]?.append(x);if(b.hint){const T=u("small","RoboSim-internals-hint",b.hint);T.id=`RoboSim-param-hint-${++Os}`,x.setAttribute("aria-describedby",T.id),f[1]?.append(T)}f[2]?.append(u("span","RoboSim-internals-unit",b.unit??"")),o.push(v)}),j.append(A.root),i.append(j)}for(const p of m.notes??[])i.append(u("p","RoboSim-internals-note",p))},d=()=>{const m=s(e.value),h=Is(m.parameters);if(!Ns(h,o)){c(m);return}o.forEach(p=>{p.parameter=h.get(p.parameter.id)??p.parameter,p.input.classList.remove("is-invalid"),p.input.removeAttribute("aria-invalid"),document.activeElement!==p.input&&(p.input.value=p.parameter.tokens.join(" "))})};return e.addEventListener("input",()=>{a||(window.clearTimeout(r),r=window.setTimeout(d,250))}),c(s(e.value)),i}function Ps(){const s=u("details","RoboSim-internals-section");s.append(u("summary","","正在运行的代码：就是这个仓库里的源文件")),s.append(u("p","RoboSim-internals-note","按原样读入，没有另抄一份。文件在 web/src/sim-host/ 下，带行号。"));for(const e of ws){const n=u("details","RoboSim-internals-file");n.append(u("summary","",`${e.file}　${e.what}`),rt(e.text.replace(/\n$/,"").split(`
`))),s.append(n)}return s}function u(s,e="",n){const t=document.createElement(s);return t.className=e,n!==void 0&&(t.textContent=n),t}function Ds(s){const e=u("dl","RoboSim-internals-facts");for(const[n,t]of s)e.append(u("dt","",n),u("dd","",t));return e}function ue(s,e,n){const t=u("table","RoboSim-internals-table"),i=u("tr");for(const r of s){const a=u("th","",r);a.scope="col",i.append(a)}t.append(i);const o=[];for(let r=0;r<e;r++){const a=u("tr"),l=[];for(let c=0;c<n;c++){const d=u("td");l.push(d),a.append(d)}o.push(l),t.append(a)}return{root:t,cells:o}}function it(s,e){const n=u("span","RoboSim-internals-bar"),t=u("i");return n.append(t),n.set=i=>{const o=e-s,r=o>0?Math.min(1,Math.max(0,(i-s)/o)):.5;t.style.left=`${r*100}%`},n}function Ee(s){return s===void 0||!Number.isFinite(s)?"—":s.toFixed(2).replace("-0.00","0.00")}function G(s){if(s===void 0||!Number.isFinite(s))return"—";const e=Math.abs(s)>=100?1:Math.abs(s)>=10?2:Math.abs(s)>=1?3:4,n=s.toFixed(e);return n===`-${0 .toFixed(e)}`?0 .toFixed(e):n}const ot=180/Math.PI,_n=s=>`(${G(s[0])}, ${G(s[1])}, ${G(s[2])})`,Bs=s=>`${(s*1e3).toFixed(1)} 毫米`,qs=s=>`${(s*ot).toFixed(1)}°`,kn=s=>Math.asin(Math.min(1,Math.max(-1,-(s[2]??0))))*ot;function rt(s){const e=String(s.length).length,n=u("pre","RoboSim-internals-code");return n.textContent=s.map((t,i)=>`${String(i+1).padStart(e)}  ${t}`).join(`
`),n}const Cs=Math.PI/180,ve=["x","y","z","pitch"],Ce=.25,jn=.3,xn=.03,Sn=.25,ae=1e-5,Fs=.005,Ws=.05,En=[0,0,-50],zs=.2,Us=.9,Xe=new Map;class Hs{constructor(e,n,t){this.name=e;const i=t.mjModel;if(!i||!t.mjData||!t.mujoco)throw new Error("RoboSim_ik：构造时拿不到 MuJoCo 模型或模块");this.model=i,this.data=t.mjData,this.mujoco=t.mujoco,this.scratch=new t.mujoco.MjData(i),this.jacp=new Float64Array(3*i.nv),this.jacr=new Float64Array(3*i.nv);const o=Se(n.joints),r=o.map(l=>ne(i,l));if(r.length===0||r.some(l=>l<0))throw new Error(`RoboSim_ik：模型里没有这些关节：${o.join("、")}`);this.addresses=r.map(l=>i.jnt_qposadr[l]??0),this.dofs=r.map(l=>i.jnt_dofadr[l]??0),this.low=r.map(l=>E(i.jnt_range,2*l)),this.high=r.map(l=>E(i.jnt_range,2*l+1)),this.site=ee(i,i.name_siteadr,i.nsite,n.site,"站点"),this.base=ee(i,i.name_bodyadr,i.nbody,n.base,"刚体");const a=String(n.gripper_joint).slice(0,-7);if(this.gripper=ne(i,String(n.gripper_joint)),this.gripper<0)throw new Error(`RoboSim_ik：模型里没有关节「${String(n.gripper_joint)}」`);if(this.jaws=ee(i,i.name_bodyadr,i.nbody,`${a}gripper`,"刚体"),this.markers=this.findMarkers(a),this.link=this.markers?this.model.body_parentid[this.markers[0]?.bead??0]??0:-1,this.speed=Number(n.speed)>0?Number(n.speed):.1,this.closedBelow=n.gripper_closed_below===void 0?zs:Number(n.gripper_closed_below),this.openAbove=n.gripper_open_above===void 0?Us:Number(n.gripper_open_above),this.home=Array.isArray(n.home)?n.home.map(Number):[0,0,0,90],this.names=o,this.outputs=new Float32Array(o.length),this.q=this.addresses.map(l=>this.data.qpos[l]??0),this.point=this.pose(this.q).point,this.jacobianWorks=this.probeJacobian(),this.inputs=n.ui?.inputs??[],this.inputs.length!==ve.length)throw new Error("RoboSim_ik：需要 x、y、z、pitch 四个输入");for(const l of this.inputs){const c=String(l.name);if(!ve.includes(c))throw new Error(`RoboSim_ik：不认识的输入「${String(l.name)}」`);this.sliders.set(c,{min:Number(l.min),max:Number(l.max),value:Number(l.default)})}this.grasps=Object.entries(n.grasp??{}).map(([l,c])=>{const d=c??{};return{name:l,body:ee(i,i.name_bodyadr,i.nbody,l,"刚体"),point:Kn(d.point??[0,0,0],`RoboSim_ik：grasp.${l}.point`),radius:Number(d.radius),kind:d.kind==="connect"?"connect":"weld",equality:ee(i,i.name_eqadr,i.neq,`grip_${a}gripper_${l}`,"抓取约束")}}),Xe.set(e,this)}name;model;data;mujoco;scratch;jacp;jacr;jacobianWorks;addresses;dofs;low;high;site;base;jaws;gripper;markers;link;grasps;inputs;sliders=new Map;home;speed;closedBelow;openAbove;outputs;names;q;point;holding=null;stale=!0;lastTime=0;getCommand(){return this.outputs}getUiConfig(){return{inputs:this.inputs.slice()}}getUiValue(e){return this.sliders.get(e)?.value}setValue(e,n){const t=this.sliders.get(e);return t?(t.value=Math.min(t.max,Math.max(t.min,n)),t.value):0}reset(){ve.forEach((e,n)=>this.setValue(e,this.home[n]??0)),this.holding=null,this.stale=!0}update(e){if(!(e>0))return;(this.stale||this.data.time<this.lastTime)&&this.resync(),this.lastTime=this.data.time;const n=this.goal(),t=this.speed*e,i=Z(n.point,this.point),o=te(i);this.point=o>t?oe(this.point,re(i,t/o)):n.point;const r=this.q.length;for(let a=0;a<4;a++){const l=this.pose(this.q),c=this.jacobian(l),d=Pt(c),m=Lt(c,d);for(let _=0;_<m.length;_++)m[_][_]=(m[_][_]??0)+xn*xn;const h=ye(l.axis,n.axis),p=te(h),g=[...Z(this.point,l.point),...re(p>jn?re(h,jn/p):h,Ce)],y=Dt(m,c.map((_,A)=>[..._,g[A]??0]));if(!y)break;const j=this.q.map((_,A)=>{const b=(this.high[A]??1)-(this.low[A]??0);return .3*(((this.low[A]??0)+(this.high[A]??0))/2-_)/b}),S=c.map(_=>_.reduce((A,b,k)=>A+b*(j[k]??0),0));for(let _=0;_<r;_++){const A=(d[_]??[]).reduce((f,w,x)=>f+w*E(y[x]??[],r),0);let b=j[_]??0;for(let f=0;f<6;f++)b-=E(y[f]??[],_)*(S[f]??0);const k=Math.max(-Sn,Math.min(Sn,A+b));this.q[_]=Math.min(this.high[_]??0,Math.max(this.low[_]??0,(this.q[_]??0)+k))}}for(let a=0;a<this.q.length;a++)this.outputs[a]=this.q[a]??0;this.manageGrasp(),this.markGoal()}dispose(){Xe.delete(this.name)}toLocal(e){return Le(this.data.xmat,9*this.base,Z(e,U(this.data.xpos,3*this.base)))}toWorld(e){return oe(U(this.data.xpos,3*this.base),we(this.data.xmat,9*this.base,e))}toLocalDirection(e){return Le(this.data.xmat,9*this.base,e)}goal(){const e=this.sliders.get("x")?.value??0,n=this.sliders.get("y")?.value??0,t=this.sliders.get("z")?.value??0,i=(this.sliders.get("pitch")?.value??90)*Cs,o=9*this.base,r=Math.atan2(n,e);return{point:oe(U(this.data.xpos,3*this.base),we(this.data.xmat,o,[e,n,t])),axis:we(this.data.xmat,o,[Math.cos(i)*Math.cos(r),Math.cos(i)*Math.sin(r),-Math.sin(i)])}}actual(){return{point:U(this.data.site_xpos,3*this.site),axis:Ne(this.data.site_xmat,9*this.site)}}findMarkers(e){const n=i=>Ve(this.model,this.model.name_bodyadr,this.model.nbody,`${e}${i}`),t=["","_off"].map(i=>({bead:n(`ik_goal${i}`),tool:n(`ik_tool${i}`)}));return t.some(i=>i.bead<0||i.tool<0)?null:t}markGoal(){const e=this.markers;if(!e||this.link<0)return;const n=this.goal(),{point:t,axis:i}=this.error(),o=t>Fs||i>Ws?1:0,r=oe(n.point,re(n.axis,-.035)),a=9*this.link,l=[0,1,2].map(y=>Ne(this.data.xmat,a+y)),c=U(this.data.xpos,3*this.link),d=[0,0,1],m=[1,0,0],h=ye(Math.abs(n.axis[2]??0)<.9?d:m,n.axis),p=re(h,1/te(h)),g=[p,ye(n.axis,p),n.axis];e.forEach((y,j)=>{const S=j===o;this.hang(y.bead,S?n.point:En,c,l),this.hang(y.tool,S?r:En,c,l);const _=[0,0,0],A=g.flatMap((b,k)=>g.map((f,w)=>he(l[k]??_,g[w]??_)));Tn(Ge(A,0),this.model.body_quat,4*y.tool)})}hang(e,n,t,i){const o=Z(n,t);Tn(i.map(r=>he(r,o)),this.model.body_pos,3*e)}snapshot(){return{joints:this.names,target:Array.from(this.outputs),actual:this.addresses.map(e=>this.data.qpos[e]??0),low:this.low,high:this.high,command:ve.map(e=>this.sliders.get(e)?.value??0),goal:this.goal(),pose:this.actual(),error:this.error(),opening:this.opening(),held:this.holding}}actualRotation(){return Array.from({length:9},(e,n)=>E(this.data.site_xmat,9*this.site+n))}opening(){const e=E(this.model.jnt_range,2*this.gripper),n=E(this.model.jnt_range,2*this.gripper+1)-e;return n>0?(this.jaw()-e)/n:0}error(){const e=this.actual(),n=this.goal();return{point:te(Z(e.point,n.point)),axis:Math.acos(Math.min(1,Math.max(-1,he(e.axis,n.axis))))}}remaining(){return te(Z(this.goal().point,this.point))}body(e){const n=Ve(this.model,this.model.name_bodyadr,this.model.nbody,e);return n<0?null:U(this.data.xpos,3*n)}jaw(){return this.data.qpos[this.model.jnt_qposadr[this.gripper]??0]??0}get held(){return this.holding}pose(e){return this.addresses.forEach((n,t)=>{this.scratch.qpos[n]=e[t]??0}),this.mujoco.mj_kinematics(this.model,this.scratch),this.mujoco.mj_comPos(this.model,this.scratch),{point:U(this.scratch.site_xpos,3*this.site),axis:Ne(this.scratch.site_xmat,9*this.site)}}probeJacobian(){try{return this.jacp.fill(0),this.mujoco.mj_jacSite(this.model,this.scratch,this.jacp,this.jacr,this.site),this.jacp.some(e=>e!==0)}catch{return!1}}jacobian(e){const n=this.q.length,t=Array.from({length:6},()=>new Array(n).fill(0));if(this.jacobianWorks)return this.pose(this.q),this.mujoco.mj_jacSite(this.model,this.scratch,this.jacp,this.jacr,this.site),this.dofs.forEach((i,o)=>{for(let r=0;r<3;r++)t[r][o]=E(this.jacp,3*i+r),t[r+3][o]=Ce*E(this.jacr,3*i+r)}),t;for(let i=0;i<n;i++){const o=this.q.slice(),r=(o[i]??0)+ae<=(this.high[i]??0);o[i]=(o[i]??0)+(r?ae:-ae);const a=this.pose(o),l=r?1:-1,c=ye(e.axis,a.axis);for(let d=0;d<3;d++)t[d][i]=l*((a.point[d]??0)-(e.point[d]??0))/ae,t[d+3][i]=Ce*l*(c[d]??0)/ae}return t}resync(){this.q=this.addresses.map(e=>this.data.qpos[e]??0),this.point=this.pose(this.q).point;for(let e=0;e<this.q.length;e++)this.outputs[e]=this.q[e]??0;this.holding=null,this.stale=!1}manageGrasp(){const e=this.jaw();if(this.holding===null){if(e>=this.closedBelow)return;const n=U(this.data.site_xpos,3*this.site),t=this.grasps.find(o=>{const r=oe(U(this.data.xpos,3*o.body),we(this.data.xmat,9*o.body,o.point));return te(Z(r,n))<o.radius});if(!t)return;const i=11*t.equality;if(t.kind==="weld"){const o=Z(U(this.data.xpos,3*t.body),U(this.data.xpos,3*this.jaws)),r=[0,0,0,...Le(this.data.xmat,9*this.jaws,o)],a=Ge(It(this.data.xmat,9*this.jaws,9*t.body),0);[...r,...a].forEach((l,c)=>{this.model.eq_data[i+c]=l})}else for(let o=0;o<3;o++)this.model.eq_data[i+o]=E(this.model.site_pos,3*this.site+o),this.model.eq_data[i+3+o]=t.point[o]??0;this.data.eq_active[t.equality]=1,this.holding=t.name}else if(e>this.openAbove){const n=this.grasps.find(t=>t.name===this.holding);n&&(this.data.eq_active[n.equality]=0),this.holding=null}}}function Tn(s,e,n){s.forEach((t,i)=>{e[n+i]=t})}const Vs={commands:{RoboSim_ik:Hs}},at=/\.(xml|json|txt|obj|mtl|yaml|yml)$/i;async function An(s){const e={};for(const n of Te(s)){if(!at.test(n.name))continue;const t=s.slice(n.data,n.data+n.packed);e[n.name]=new TextDecoder().decode(n.method===0?t:await Qn(t))}return e}function Js(s){return Te(s).filter(e=>!at.test(e.name)&&!e.name.endsWith("/")).length}async function Rn(s,e){const n=Te(s),t=new Map(Object.entries(e));for(const o of t.keys())if(!n.some(r=>r.name===o))throw new Error(`归档里没有「${o}」，这里只改已有的文件`);const i=new TextEncoder;return et(n.map(o=>{const r=t.get(o.name);return r===void 0?{name:o.name,data:new Uint8Array(s,o.data,o.packed),packed:{method:o.method,crc:o.crc,size:o.size},time:o.time,date:o.date,attrs:o.attrs}:{name:o.name,data:i.encode(r),time:o.time,date:o.date,attrs:o.attrs}}))}const Gs={1:"float32",2:"uint8",3:"int8",4:"uint16",5:"int16",6:"int32",7:"int64",8:"string",9:"bool",10:"float16",11:"float64"},$n=1,nn=new TextDecoder;class fe{constructor(e){this.bytes=e}bytes;at=0;get done(){return this.at>=this.bytes.length}byte(){const e=this.bytes[this.at];if(e===void 0)throw new Error("文件在一个字段中间就结束了");return this.at+=1,e}varint(){let e=0;for(let n=0;;n+=7){const t=this.byte();if(e+=(t&127)*2**n,!(t&128))return e}}chunk(){const e=this.varint(),n=this.at+e;if(n>this.bytes.length)throw new Error("文件在一个字段中间就结束了");const t=this.bytes.subarray(this.at,n);return this.at=n,t}skip(e){if(e===0)this.varint();else if(e===1)this.fixed(8);else if(e===2)this.chunk();else if(e===5)this.fixed(4);else throw new Error("读不懂这个文件：不是 ONNX 模型")}fixed(e){if(this.at+e>this.bytes.length)throw new Error("文件在一个字段中间就结束了");this.at+=e}fields(e){for(;!this.done;){const n=this.varint();e(Math.floor(n/8),n%8,this)}}}function me(s,e){const n=[];return new fe(s).fields((t,i,o)=>{t===e&&i===2?n.push(o.chunk()):o.skip(i)}),n}function Mn(s,e){let n="";return new fe(s).fields((t,i,o)=>{t===e&&i===2?n=nn.decode(o.chunk()):o.skip(i)}),n}function Ks(s){let e=null;return new fe(s).fields((n,t,i)=>{n===1&&t===0?e=i.varint():n===2&&t===2?e=nn.decode(i.chunk()):i.skip(t)}),e}function Xs(s){const e={elementType:0,dims:[]},n=me(s,1)[0];return new fe(n??new Uint8Array(0)).fields((t,i,o)=>{t===1&&i===0?e.elementType=o.varint():t===2&&i===2?e.dims=me(o.chunk(),1).map(Ks):o.skip(i)}),e}function Ys(s){const e={name:"",elementType:0,dims:[]};return new fe(s).fields((n,t,i)=>{n===1&&t===2?e.name=nn.decode(i.chunk()):n===2&&t===2?Object.assign(e,Xs(i.chunk())):i.skip(t)}),e}function Zs(s){const e=me(new Uint8Array(s),7)[0];if(!e)throw new Error("这个文件里没有计算图，不是 ONNX 模型");const n=new Set(me(e,5).map(i=>Mn(i,1))),t=i=>me(e,i).filter(o=>!n.has(Mn(o,1))).map(Ys);return{inputs:t(11),outputs:t(12)}}const Ye=s=>Gs[s]??`类型 ${s}`,Ze=s=>`[${s.map(e=>typeof e=="number"?e:e||"?").join(", ")}]`,_e=s=>`${s.name||"（未命名）"}: ${Ye(s.elementType)} ${Ze(s.dims)}`;function Qs(s,e){const n=s.some(i=>typeof i!="number"),t=s.map(i=>typeof i=="number"?i:1);return s.length>2?{ok:t.reduce((i,o)=>i*o,1)===e,open:n}:s.length<2||t[0]!==1?{ok:!1,open:n}:{ok:s[1]===e||typeof s[1]!="number",open:n}}function ei(s,e){const n=s.some(i=>typeof i!="number"),t=s.reduce((i,o)=>i*(typeof o=="number"?o:1),1);return{ok:n||t===e,open:n}}function ni(s,e){const[n,...t]=s.inputs,[i]=s.outputs;let o=!1;return{problem:(()=>{if(!n)return"它没有声明输入";if(t.length)return`它要 ${s.inputs.length} 个输入（${s.inputs.map(c=>c.name).join("、")}），而策略位只有一个观测向量可给`;if(n.elementType!==$n)return`它的输入是 ${Ye(n.elementType)}，策略位给的是 float32`;const a=Qs(n.dims,e.obs);if(o=a.open,!a.ok)return`它的输入是 ${Ze(n.dims)}，放不下 ${e.obs} 维的观测`;if(!i)return"它没有声明输出";if(i.elementType!==$n)return`它的输出是 ${Ye(i.elementType)}，场景要的是 float32 的动作`;const l=ei(i.dims,e.act);return o||=l.open,l.ok?null:`它的输出是 ${Ze(i.dims)}，不是 ${e.act} 个动作`})(),open:o}}class ti{element;text;retry;onRetry=null;constructor(e){this.element=document.createElement("div"),this.element.className="RoboSim-sim-status",this.element.hidden=!0,this.text=document.createElement("span"),this.text.className="RoboSim-sim-status-text",this.retry=document.createElement("button"),this.retry.type="button",this.retry.className="RoboSim-sim-retry",this.retry.textContent="重试",this.retry.hidden=!0,this.retry.addEventListener("click",()=>this.onRetry?.()),this.element.append(this.text,this.retry),e.append(this.element)}setRetry(e){this.onRetry=e}show(e){this.text.textContent=e,this.element.classList.remove("is-failed","is-notice"),this.retry.hidden=!0,this.element.hidden=!1}failed(e,n){this.text.textContent=`${e}。${n}`,this.element.classList.remove("is-notice"),this.element.classList.add("is-failed"),this.retry.hidden=this.onRetry===null,this.element.hidden=!1}notice(e,n=12e3){this.text.textContent=e,this.element.classList.remove("is-failed"),this.element.classList.add("is-notice"),this.retry.hidden=!0,this.element.hidden=!1,window.setTimeout(()=>{this.element.classList.contains("is-notice")&&this.text.textContent===e&&this.hide()},n)}hide(){this.element.hidden=!0}}const le=.2,ke=10,On=24,si=40,ii=.01,oi=.1,ri=.05,In=.5,ai=.001,li=.01,di=1,ci=1,hi=180/Math.PI,Nn=["success","failure","give_up"];class V extends Error{}const X=s=>Math.round(s*1e5)/1e5,Fe=s=>s.map(X);function Ln(s,e,n,t,i){if(s[e]===void 0||s[e]===null)return n;const o=Number(s[e]);if(!Number.isInteger(o)||o<t||o>i)throw new V(`${e} 应是 ${t}–${i} 的整数`);return o}function Pn(s,e,n){if(s[e]===void 0||s[e]===null)return n;const t=Number(s[e]);if(!(t>0))throw new V(`${e} 应是正数`);return t}function mi(s,e){const n=Array.isArray(s)?s.map(Number):[];if(n.length!==6||n.some(t=>!Number.isFinite(t)))throw new V(`${e} 应写成 [x, y, z, roll, pitch, yaw]：世界坐标下的米与弧度`);return{position:[n[0]??0,n[1]??0,n[2]??0],angles:[n[3]??0,n[4]??0,n[5]??0]}}class pi{constructor(e){this.context=e}context;claim=null;claimEpisode=-1;queue=Promise.resolve();generation=0;submit(e){const n=this.queue.then(()=>this.execute(e,this.generation));return this.queue=n.catch(()=>{}),n}abort(){this.generation+=1,this.claim=null}async execute(e,n){const t=performance.now(),i=t+this.timeoutOf(e.timeout_s),o={generation:n,until:i};try{return await this.perform(e,o,t)}catch(r){if(!(r instanceof V))throw r;return this.failed(r.message,"planning_rejected",t)}}failed(e,n,t){return{call_ok:!1,error:e,state:this.state(),feedback:{stop_reason:n,no_execution:!0,step_s:le},remaining_steps:this.remainingSteps(),elapsed_ms:Math.round(performance.now()-t)}}async perform(e,n,t){const i=this.context.episode();this.claimEpisode!==i.number&&(this.claimEpisode=i.number,this.claim=null);const o=e.name==="move"?await this.move(e.arguments,n):e.name==="hold"?await this.hold(e.arguments,n):e.name==="capture_scene"?await this.capture(e.arguments):e.name==="finish"?this.finish(e.arguments):null;if(!o)throw new V(`这个场景没有工具「${e.name}」`);const r=this.context.episode(),a=r.previous,l=r.endedBy!==null;return{call_ok:!0,error:null,state:o.feedback.stop_reason==="native_end"?{...this.state(),episode:i.number,ended:!0,terminated_by:r.endedBy??a?.term??null,native_steps:l?r.steps:a?.steps??0,...a?.episode===i.number&&r.serial!==i.serial?{next_episode_started:Math.max(r.number,i.number+1)}:{}}:this.state(),...o,remaining_steps:o.feedback.stop_reason==="native_end"?0:this.remainingSteps(),elapsed_ms:Math.round(performance.now()-t)}}timeoutOf(e){return Number.isFinite(e)&&e>0?e*1e3:3e4}async move(e,n){if(!Array.isArray(e.targets)||e.targets.length===0)throw new V("move 需要 targets，至少一个");const t=Ln(e,"max_steps",On,1,On),i=Pn(e,"position_tolerance_m",ii),o=Pn(e,"orientation_tolerance_rad",oi),r=e.targets.map((f,w)=>this.plan(f,w));this.needsMotion();for(const f of r){const w=f.arm.toLocal(f.sent),x=[["x",w[0]??0],["y",w[1]??0],["z",w[2]??0],["pitch",this.pitchOf(f)]];for(const[v,T]of x)this.context.setCommand(`${this.commandOf(f)}:${v}`,T);f.opening!==null&&this.context.setCommand(f.gripper,f.opening)}const a=this.context.episode(),l=a.steps+t*ke;let c=1/0,d=a.steps,m=1/0,h=a.steps,p="requested_step_budget";const g=()=>r.map(f=>this.arrival(f,i,o));let y=g();for(;;){const f=this.context.episode();if(f.serial!==a.serial||f.endedBy!==null){f.endedBy!==null&&(y=g()),this.context.pause(),p="native_end";break}if(!f.running){p="paused";break}if(n.generation!==this.generation){p="aborted";break}y=g();const w=Math.max(...y.map(v=>v.position_error_m)),x=Math.max(...y.map(v=>v.orientation_error_rad));if(w<c-ai&&(c=w,d=f.steps),x<m-li&&(m=x,h=f.steps),y.every(v=>v.pose_reached&&v.opening!=="pending")){p="pose_reached";break}if(Math.min(f.steps-d,f.steps-h)>=di/f.controlDt){p="stalled";break}if(f.steps>=l)break;if(performance.now()>n.until){p="call_timeout";break}await this.context.nextFrame()}const j=this.context.episode(),S=y.every(f=>f.pose_reached),_=r.some(f=>f.opening!==null),A=y.every(f=>f.opening!=="pending"),b=Math.min(t,Math.max(0,Math.ceil((j.steps-a.steps)/ke))),k={};return r.forEach((f,w)=>{const x=y[w];if(!x)return;const v=f.arm.opening();k[f.name]={pose_reached:x.pose_reached,actual_pose:[...f.arm.actual().point.map(X),...hn(f.arm.actualRotation(),0).map(X)],target_position:Fe(f.position),execution_target_position:Fe(f.sent),position_error_m:x.position_error_m,orientation_error_rad:x.orientation_error_rad,position_tolerance_m:i,orientation_tolerance_rad:o,opening_reached:x.opening==="not_requested"?null:x.opening!=="pending",opening_status:x.opening,actual_gripper:X(v),target_gripper:f.opening,gripper_command_submitted:f.opening!==null,held:f.arm.held}}),{feedback:{step_s:le,stop_reason:p,pose_reached:S,targets_reached:S&&(_?A:null),steps_executed:b,executed_native_steps:j.steps-a.steps,no_execution:!1,arms:k}}}needsMotion(){const e=this.context.episode();if(e.endedBy!==null)throw new V(`这一回合已由「${e.endedBy}」结束：要先重置，才能再动`);if(!e.running)throw new V("仿真是暂停的：要先让它继续，才能再动")}plan(e,n){const t=`targets[${n}]`;if(!e||typeof e!="object")throw new V(`${t} 应是一个对象`);const i=e,o=String(i.arm),r=this.context.rua?.arms[o];if(!r||r.kind!=="ik"||!r.gripper)throw new V(`没有名为「${o}」的机械臂`);const a=this.context.arm(r.command);if(i.gripper_opening_m!==void 0)throw new V("这个场景的夹爪没有标定开口距离：请用 0–1 的归一化开度 gripper");let l=null;if(i.gripper!==void 0&&i.gripper!==null&&(l=Number(i.gripper),!(l>=0&&l<=1)))throw new V(`${t}.gripper 应是 0–1 的开度，0 为合上`);const{position:c,angles:d}=mi(i.pose,`${t}.pose`),m=a.toLocal(c),h=[0,1,2].map(g=>{const[y,j]=this.context.limits(`${r.command}:${["x","y","z"][g]??""}`);return Math.min(j,Math.max(y,m[g]??0))}),p={name:o,arm:a,gripper:r.gripper,position:c,axis:Nt(d),opening:l,sent:h};return p.sent=a.toWorld(h),p}pitchOf(e){const[n,t]=this.context.limits(`${this.commandOf(e)}:pitch`),i=e.arm.toLocal(e.sent),o=Math.atan2(i[1]??0,i[0]??0),[r,a,l]=e.arm.toLocalDirection(e.axis),c=(r??0)*Math.cos(o)+(a??0)*Math.sin(o);return Math.min(t,Math.max(n,Math.atan2(-(l??0),c)*hi))}commandOf(e){return String(this.context.rua?.arms[e.name]?.command)}arrival(e,n,t){const i=e.arm.actual(),o=te(Z(i.point,e.position)),r=Math.acos(Math.min(1,Math.max(-1,he(i.axis,e.axis)))),a=o<=n&&r<=t,l=e.arm.opening(),c=e.opening!==null&&e.opening<In&&l<In&&e.arm.held!==null,d=e.opening===null?"not_requested":c?"holding":Math.abs(l-e.opening)<=ri?"reached":"pending";return{pose_reached:a,position_error_m:X(o),orientation_error_rad:X(r),opening:d}}async hold(e,n){const t=Ln(e,"steps",1,1,si);this.needsMotion();const i=this.context.episode(),o=i.steps+t*ke;let r="requested_step_budget";for(;;){const l=this.context.episode();if(l.serial!==i.serial||l.endedBy!==null){this.context.pause(),r="native_end";break}if(!l.running){r="paused";break}if(n.generation!==this.generation){r="aborted";break}if(l.steps>=o)break;if(performance.now()>n.until){r="call_timeout";break}await this.context.nextFrame()}const a=this.context.episode();return{feedback:{step_s:le,stop_reason:r,steps_executed:Math.min(t,Math.max(0,Math.ceil((a.steps-i.steps)/ke))),executed_native_steps:a.steps-i.steps,no_execution:!1,commands_submitted:!1}}}async capture(e){const n=e.cameras;if(Array.isArray(n)&&n.length>0&&!n.includes("viewport"))throw new V("这个场景只有 viewport 一个视角");return{feedback:{cameras:[{name:"viewport",image:await this.context.capture()}]}}}finish(e){const n=String(e.status);if(!Nn.includes(n))throw new V(`status 应是 ${Nn.join("、")} 之一`);const t=typeof e.summary=="string"?e.summary.trim():"";if(!t)throw new V("finish 需要 summary：用一句话说明做到了什么、凭什么判断");const i=this.context.episode(),o=i.previous,r=o&&o.episode===i.number-1&&i.steps<=ci?o.episode:i.number;return this.claim={episode:r,status:n,summary:t},{feedback:{status:n,summary:t,episode:r,task_success:null}}}state(){const e=this.context.episode(),n={};for(const[t,i]of Object.entries(this.context.rua?.arms??{})){if(i.kind!=="ik"||!i.gripper)continue;const o=this.context.arm(i.command);n[t]={pose:[...o.actual().point.map(X),...hn(o.actualRotation(),0).map(X)],gripper:X(o.opening()),gripper_command:X(this.context.current(i.gripper)),held:o.held}}return{episode:e.number,native_steps:e.steps,ended:e.endedBy!==null,terminated_by:e.endedBy,step_s:le,arms:n,objects:Object.fromEntries(Object.entries(this.context.objects()).map(([t,i])=>[t,Fe(i)]))}}remainingSteps(){const e=this.context.episode();return e.lengthS===null?null:Math.max(0,Math.round((e.lengthS-e.steps*e.controlDt)/le))}}const ui=100;class $ extends Error{constructor(e,n,t){super(n),this.code=e,this.fix=t,this.name="SimHostError"}code;fix}async function Dn(s,e){const n=await fetch(new URL(e,s),{cache:"no-cache"});if(!n.ok)throw new Error(`场景文件读取失败：${e}（HTTP ${n.status}）`);return n.arrayBuffer()}const Qe="robosim.lab.edits",je="场景包是「看内部 → 场景文件」里「另存为场景包」存出来的 zip（或者把一个场景包目录压成的 zip），名字只能用字母、数字、点、横线和下划线，并且不能和站点上已有的重名。",de="场景已经按改动之前的文件重新加载。回到「看内部 → 场景文件」改好再应用，或把文件改回发布时的内容。",fi="浏览器里保存的这些修改没能加载，已经去掉了；场景按发布时的文件在运行。要再改，回到「看内部 → 场景文件」。",gi=2e5,xe=s=>s.manifest!==void 0||s.meta!==void 0||Object.keys(s.archives??{}).length>0;function bi(){const s=new Map;try{const e=JSON.parse(localStorage.getItem(Qe)??"{}"),n=e&&typeof e=="object"?e:{};for(const[t,i]of Object.entries(n)){const o=lt(i);xe(o)&&s.set(t,o)}}catch{}return s}function lt(s){const e=r=>r&&typeof r=="object"?r:{},n=r=>Object.fromEntries(Object.entries(e(r)).filter(a=>typeof a[1]=="string")),t=e(s),i={};typeof t.manifest=="string"&&(i.manifest=t.manifest),typeof t.meta=="string"&&(i.meta=t.meta);const o={};for(const[r,a]of Object.entries(e(t.archives))){const l=n(a);Object.keys(l).length>0&&(o[r]=l)}return Object.keys(o).length>0&&(i.archives=o),i}function yi(s,e){const n={...s},t=(o,r)=>{r===null?delete n[o]:n[o]=r},i=Object.fromEntries(Object.entries(s.archives??{}).map(([o,r])=>[o,{...r}]));for(const{where:o,text:r}of e)if(o.kind==="manifest"||o.kind==="meta")t(o.kind,r);else{const a=i[o.archive]??{};r===null?delete a[o.entry]:a[o.entry]=r,Object.keys(a).length>0?i[o.archive]=a:delete i[o.archive]}return Object.keys(i).length>0?n.archives=i:delete n.archives,n}function Bn(s,e){try{return JSON.parse(s)}catch(n){throw new $("bad_edit",`改过的 ${e} 读不出来：${J(n)}`,"多半是多了或少了逗号、引号或括号没配上。"+de)}}function wi(s){const e=s,n=(Array.isArray(e?.scenes)?e.scenes:[]).filter(t=>!!t&&typeof t=="object"&&typeof t.id=="string");return typeof e?.name!="string"||n.length===0?null:{name:e.name,description:typeof e.description=="string"?e.description:"",scenes:n}}function vi(s){try{return s===null?null:JSON.parse(s)}catch{return null}}function _i(s,e,n){const t=s?.projects;if(!Array.isArray(t))return null;const o=t.find(r=>r?.id===e)?.scenes?.find(r=>r?.id===n);return typeof o?.scene=="string"?`${e}/${n}/${o.scene}`:null}function ki(s,e,n,t){const i=[];if(s.manifest!==void 0&&s.manifest!==e.manifest&&i.push("manifest.json"),s.meta!==void 0&&s.meta!==e.meta&&i.push("RoboSim.json"),n===null)return i;for(const[o,r]of Object.entries(s.archives?.[n]??{}))r!==t[o]&&i.push(dt(n,o));return i}function dt(s,e){return`${s.slice(s.lastIndexOf("/")+1)} 里的 ${e}`}const qn=s=>[...s.values()].at(-1),We=(s,e,n)=>Math.min(n,Math.max(e,s)),Cn={observations:{...Ie.observations,...De.observations},terminations:{...Ie.terminations,...De.terminations},events:{...Ie.events,...De.events},commands:{...Vs.commands}},Fn=s=>!!s&&"script"in s;function J(s){return s instanceof Error?s.message:String(s)}function ji(s){return Array.isArray(s)?s.filter(e=>typeof e=="string"):[]}function pe(s,e){if(Array.isArray(s))return s.some(t=>pe(t,e));if(!s||typeof s!="object")return!1;const n=s;return n.name===e||Object.values(n).some(t=>pe(t,e))}const ct="robosim";function xi(s){const e=s?.config.observations;if(!s||!e||!("actor"in e)||pe(e,"RoboSim_joint_state"))return s;const n=Object.keys(s.config.commands??{}),t={name:"RoboSim_joint_state"};n.length===1&&(t.command=n[0]);const i=Object.values(s.config.actions??{}).flatMap(o=>{const r=o?.actuator_names;return Array.isArray(r)?r.filter(a=>typeof a=="string"):[]});return i.length>0&&(t.joints=i),{...s,config:{...s.config,observations:{...e,[ct]:[t]}}}}const ht=s=>pt(s).map(e=>e.slice(e.lastIndexOf("/")+1)),mt=s=>s?.config.observations?.[ct]?.[0],Si={lin_vel_x:"前进速度",lin_vel_y:"平移速度",ang_vel_z:"转向角速度"};function Ei(s){const e=ht(s).flatMap(o=>[`${o} 位置`,`${o} 速度`]),n=mt(s)?.command,i=(typeof n=="string"?s.config.commands?.[n]??null:null)?.ui?.inputs;for(const o of Array.isArray(i)?i:[]){const{name:r,label:a,type:l}=o??{};(l==="slider"||l==="checkbox")&&r&&e.push(Si[r]??a??r)}return e}function en(s){return s?.config.policy_joint_names??[]}function pt(s){const e=Object.values(s?.config.observations??{});for(const n of e){const t=Array.isArray(n)?n:n?.components??[];for(const i of t){const o=i;if(o?.name==="RoboSim_joint_state"&&Array.isArray(o.joints)){const r=o.joints.filter(a=>typeof a=="string");if(r.length>0)return r}}}return en(s)}class Ti{constructor(e,n,t,i={}){this.viewport=e,this.transport=n,this.engineVersion=t,this.status=new ti(e),this.status.setRetry(()=>{this.lastLoad&&this.handle(this.lastLoad,"app")}),this.tools=new pi(this.toolContext()),this.internals=new vs(e,()=>this.internalsView(),()=>this.readSceneFiles(),{apply:o=>this.applyEdits(o),saveBundle:o=>this.saveBundle(o),openBundle:o=>this.openBundle(o)},o=>this.transport.emitToPage({type:"internals",open:o})),i.internalsButton===!1&&this.internals.hideButton(),window.addEventListener("keydown",this.onKeyDown),window.addEventListener("keyup",this.onKeyUp),window.addEventListener("blur",this.releaseAll),document.addEventListener("visibilitychange",this.onVisibility),requestAnimationFrame(this.loop)}viewport;transport;engineVersion;engine=null;loaded=null;meta=null;controlDt=0;resetReporting="engine";lastLoad=null;shown=null;commandDefaults=new Map;commandLimits=new Map;actionNames=[];gated=new Map;base=new Map;held=new Map;keyed=new Set;pulse=null;pushSign=-1;demo=null;script=null;lastFrameAt=0;tools;observedBodies=[];episodeLengthS=null;lastEnd=null;frames=0;fpsAt=0;fps=0;realTimeAt=0;realTimeTick=0;realTimeFactor=0;lastStateAt=0;loading=!1;engineError=null;lastMdpEpisode=-1;lastEpisodeTime=0;activitySeen=[];reportedEnds=new Set;frameHooks=new Set;queue=Promise.resolve();status;internals;bundle=null;sceneFiles=null;kept=bi();local=new Map;siteBundles=null;loads=0;showInternals(e){e?this.internals.show():this.internals.hide()}internalsView(){const e=this.engine,n=e?.getState(),t=this.episodeFrame(),i=this.loaded?.info,o=i?.contract??{},r=new Map((i?.terminations??[]).map(d=>[d.name,d.label])),a=n?.mdp.frozenBy?.term,l={running:n?.phase==="running",heldBy:a?r.get(a)??this.meta?.terminations[a]??a:null,episode:z.current?.episode??n?.mdp.episode??0,step:this.episodeSteps(),time:e?this.episodeTime():0,controlDt:this.controlDt,fps:this.fps,realTimeFactor:this.realTimeFactor,policy:i?.policy_role==="policy"?i.policy_name??i.policy_id:null,obs:{names:ji(o.obs_order),values:t?[...t.obs,...H.rest]:[]},action:{names:this.actionNames,values:t?.action??[]},commands:e&&n?this.commandInfos(n):[],terminations:(n?.mdp.terminations??[]).map(d=>({name:d.name,label:r.get(d.name)??this.meta?.terminations[d.name]??d.name,active:d.active,timeOut:d.timeOut}))},c=this.meta;return{loads:this.loads,scene:c&&i?{key:i.scene_key,id:c.id,name:c.name,description:c.description,robot:c.robot,policy:{id:i.policy_id,name:i.policy_name,role:i.policy_role,action:typeof o.action=="string"?o.action:""},simplifications:c.simplifications,reset:c.reset,edits:i.edits}:null,loop:l,arms:Object.entries(c?.rua?.arms??{}).flatMap(([d,m])=>m.kind==="ik"?[{name:d,arm:this.armTerm(m.command).snapshot(),gripper:m.gripper??null}]:[])}}async takeBundle(e){try{const n=await Kt(e.bytes,e.name),t=n.id;if((await this.siteBundleNames()).has(t))throw new Error(`它的名字「${t}」和这个站点上的一个场景包一样，打开后会和它分不清：另存时换个名字`);return this.local.set(t,n.files),t}catch(n){throw new $("bad_bundle",`打不开「${e.name}」：${J(n)}`,je)}}siteBundleNames(){return this.siteBundles||(this.siteBundles=Jn("./sim/index.json","场景包的索引").then(e=>{const n=e?.builds;return new Set(Array.isArray(n)?n.filter(t=>typeof t=="string"):[])}).catch(()=>new Set)),this.siteBundles}fileBytes(e,n){const t=e.local?.get(n);return t?Promise.resolve(t.slice().buffer):Dn(e.baseUrl,n)}async saveBundle(e){const n=this.bundle;if(!n)throw new $("no_scene","还没有加载场景，没有场景包可存");const t=e.trim();if(t===n.buildId)throw new $("bad_bundle",`「${t}」是正在用的场景包的名字：另存要换一个，不然放回站点时会把原来那份盖掉`,je);if(!Ke.test(t))throw new $("bad_bundle","场景包的名字只能用字母、数字、点、横线和下划线，开头要是字母或数字，至多 64 个字符",je);if((await this.siteBundleNames()).has(t))throw new $("bad_bundle",`这个站点上已经有叫「${t}」的场景包：另存要换一个名字，免得和它分不清`,je);const i=new TextEncoder,o=n.local?[...n.local.keys()]:Zt(await He(`${n.baseUrl}files.json`,"场景包的文件清单 files.json")),r=[...new Set([...o.filter(c=>c!=="files.json"),"files.json"])].sort(),a=[];for(const c of r)if(c==="files.json")a.push([c,i.encode(Yt(r))]);else if(c==="manifest.json")a.push([c,i.encode(n.edits.manifest??n.published.manifest)]);else if(c==="RoboSim.json"){const d=n.edits.meta??n.published.meta;d!==null&&a.push([c,i.encode(d)])}else c===n.archive&&n.edits.archives?.[c]&&Object.keys(n.edits.archives[c]??{}).length>0?a.push([c,new Uint8Array(await Rn(await this.fileBytes(n,c),n.edits.archives[c]??{}))]):a.push([c,new Uint8Array(await this.fileBytes(n,c))]);const l=await Xt(t,a);return{name:`${t}.zip`,bytes:l,files:a.length,changed:this.loaded?.info.edits??[]}}readSceneFiles(){return this.sceneFiles||(this.sceneFiles=this.sceneFilesOf()),this.sceneFiles}async sceneFilesOf(){const e=this.bundle;if(!e)return{build_id:"",files:[],scene:{project_id:"",scene_id:"",terminations:{}}};const{edits:n,published:t,archive:i}=e,o=[];this.meta&&o.push({name:"RoboSim.json 里这个场景的部分",what:"整个 RoboSim.json 里属于这个场景的那一段，单独列出来好找。要改，改下面的整个文件。",text:JSON.stringify(this.meta,null,2),published:"",where:null});const r=(a,l,c,d,m)=>{const h=m??d;h!==null&&o.push({name:l,what:c,text:h,published:d,where:a})};if(r({kind:"manifest"},"manifest.json","场景包的清单：每个场景有哪些策略，观测、动作、指令、终止条件各由哪些项组成。引擎读的就是它。",t.manifest,n.manifest),r({kind:"meta"},"RoboSim.json","RoboSim 对场景的说明：名字、描述、按键绑的是哪条指令、终止条件的中文名、每回合从哪里开始。页面和「看内部」读它，引擎不读。",t.meta,n.meta),i&&i.endsWith(".mjz")){const a=await this.fileBytes(e,i),l=await An(a),c=n.archives?.[i]??{};for(const m of[...new Set([...Object.keys(l),...Object.keys(c)])]){const h=c[m]??l[m]??"";o.push({name:dt(i,m),what:"场景的模型（MJCF）：机器人、物体、关节、执行器、重力、时间步长。引擎按这个文件建模型。",text:h,published:l[m]??null,where:h.length<=gi?{kind:"archive",archive:i,entry:m}:null})}const d=Js(a);d>0&&o.push({name:`${i.slice(i.lastIndexOf("/")+1)} 里的二进制文件`,text:`另有 ${d} 个二进制文件（网格、贴图等）。这里原样带着走，不改。`})}else i&&o.push({name:i.slice(i.lastIndexOf("/")+1),text:"模型是编译过的二进制文件，这里看不到内容，也改不了。"});return o.push({name:"策略的网络（policy/*.onnx）与追踪出来的算子（mdp/ 下）",text:"训练时导出的二进制，不在这里改。要换一个网络，用顶栏的「载入本地 ONNX」。"}),{build_id:e.buildId,files:o,scene:{project_id:e.projectId,scene_id:e.sceneId,terminations:this.meta?.terminations??{}}}}toolContext(){const e=this;return{get rua(){return e.meta?.rua??null},arm:n=>this.armTerm(n),limits:n=>this.commandLimits.get(n)??[-1/0,1/0],current:n=>this.base.get(n)??this.commandDefaults.get(n)??0,setCommand:(n,t)=>this.setCommand(n,t),nextFrame:()=>new Promise(n=>{const t=()=>{this.frameHooks.delete(t),n()};this.frameHooks.add(t)}),episode:()=>{const n=this.needEngine().getState().mdp;return{number:z.current?.episode??n.episode,serial:n.episode,steps:this.episodeSteps(),controlDt:this.controlDt,lengthS:this.episodeLengthS,endedBy:n.frozenBy?.term??null,running:this.engine?.getState().phase==="running",previous:this.lastEnd}},objects:()=>{const n=Object.values(this.meta?.rua?.arms??{}).find(i=>i.kind==="ik");if(!n)return{};const t=this.armTerm(n.command);return Object.fromEntries(this.observedBodies.flatMap(i=>{const o=t.body(i);return o?[[i,o]]:[]}))},pause:()=>this.needEngine().pause(),capture:async()=>Wn(await this.needEngine().captureThumbnail({maxDim:640,quality:.8}))}}get info(){return this.loaded?.info??null}get sceneMeta(){return this.meta}handle(e,n){const t=i=>{const o={...i,request_id:e.request_id};n==="backend"?this.transport.emit(o):this.transport.emitToPage(o)};this.settled(e,t).catch(i=>this.report(i,t))}ask(e){const n=t=>this.transport.emitToPage(t);return this.settled(e,n).catch(t=>{throw this.report(t,n),t})}settled(e,n){if(e.type==="tool_call")return this.tools.submit(e).then(i=>n({type:"tool_result",call_id:e.call_id,session_id:e.session_id,source:"sim",...i}));const t=this.queue.then(()=>this.dispatch(e,n));return this.queue=t.catch(()=>{}),t}report(e,n){if(e instanceof $){n({type:"error",code:e.code,reason:e.message,fix:e.fix});return}console.error("[sim-host]",e),n({type:"error",code:"internal",reason:`仿真端出了错：${J(e)}`})}async dispatch(e,n){switch(e.type){case"registered":return;case"hello":return n(this.ready());case"ping":return n({type:"pong",nonce:e.nonce});case"load":return this.load(e);case"internals":return this.showInternals(e.open);case"thumbnail":{this.needScene();const i=await this.needEngine().captureThumbnail({maxDim:480,quality:.8});return n({type:"thumbnail",data_url:await Wn(i)})}}this.needScene();const t=this.needEngine();switch(e.type){case"command":return this.setCommand(e.command,e.value);case"play":return this.play();case"pause":return t.pause();case"reset":return this.nextEpisode();case"push":return this.push();case"demo":return this.setDemo(e.enabled);default:return n({type:"error",code:"unsupported_message",reason:`仿真端还不认识这种消息：${String(e.type)}`})}}ready(){return{type:"ready",engine:{name:"mjswan",version:this.engineVersion}}}announceBackend(e){this.transport.emitToPage({type:"backend",connected:e})}notice(e){this.status.notice(e)}register(){if(!this.loaded)return!1;const e=this.meta;return this.transport.sendToBackend({type:"register",scene_key:this.loaded.info.scene_key,build_id:this.loaded.info.build_id,tools:[...this.loaded.info.features.includes("rua_move")?["move"]:[],"hold","capture_scene","finish"],features:this.loaded.info.features,controls:(e?.controls??[]).map(n=>({command:n.command,label:n.label}))})}async load(e){e.bundle_file&&(e={...e,build_id:await this.takeBundle(e.bundle_file),bundle_file:void 0});const{edits:n,before:t}=this.askEdits(e);this.lastLoad={...e,edits:void 0},this.loading=!0;let i=!1;try{await this.loadScene(e,n),i=!0}catch(o){if(o instanceof $&&o.code==="own_policy_failed"&&(i=!0),!(o instanceof $)||o.code!=="bad_edit")throw o;const a=e.edits===void 0?{}:t;throw this.keepEdits(e.build_id,a),this.status.show("改过的文件没能加载，正在放回原来的文件…"),await this.loadScene(e,a),i=!0,xe(t)&&!xe(a)?new $("bad_edit",o.message,fi):o}finally{this.loading=!1,this.lastLoad.policy_file&&this.lastLoad.policy_file.name!==this.loaded?.info.policy_file?.name&&(this.lastLoad={...this.lastLoad,policy_file:void 0}),i&&(this.shown=this.lastLoad)}}askEdits(e){const n=this.kept.get(e.build_id)??{};if(e.edits===void 0)return{edits:n,before:n};const t=e.edits===null?{}:lt(e.edits);if(!this.keepEdits(e.build_id,t))throw new $("edits_unkept","浏览器里存不下这些修改：这个页面的本地存储满了，或者被挡住了","修改要存在这个浏览器里，下次打开才还在，所以这些修改没有应用。清掉一些网站数据再试。");return{edits:t,before:n}}keepEdits(e,n){const t=this.kept.get(e);try{return xe(n)?this.kept.set(e,n):this.kept.delete(e),this.kept.size>0?localStorage.setItem(Qe,JSON.stringify(Object.fromEntries(this.kept))):localStorage.removeItem(Qe),!0}catch{return t?this.kept.set(e,t):this.kept.delete(e),!1}}openBundle(e){return e.arrayBuffer().then(n=>this.ask({type:"load",build_id:"",project_id:null,scene_id:null,bundle_file:{name:e.name,bytes:n}}))}applyEdits(e){const{build_id:n}=this.needScene().info,t=this.shown;if(!t||t.build_id!==n)throw new $("no_scene","这个场景不是这样加载进来的，改不了它的文件");const i=e===null?null:yi(this.kept.get(n)??{},e);return this.ask({...t,edits:i})}async loadScene(e,n){this.tools.abort();const t=this.local.get(e.build_id)??null,i=`${(e.base_path??`./sim/${e.build_id}/`).replace(/\/+$/,"")}/`,o=t===null?new URL(i,window.location.href).href:null;ce.seed(e.seed??Number.NaN);const r=new Map,a=R=>{let D=r.get(R);if(!D){const se=t?.get(R);r.set(R,D=se?Promise.resolve(se.slice().buffer):Dn(o??i,R))}return D},l=R=>{const D=n.archives?.[R];return D&&Object.keys(D).length>0?async()=>Rn(await a(R),D):async()=>a(R)},c=async(R,D)=>t!==null?new TextDecoder().decode(await a(R)):He(`${i}${R}`,D).catch(async se=>{const ie=J(se),be=/HTTP (\d+)）/.exec(ie)?.[1],Oe=e.base_path===void 0&&be!==void 0?await this.siteBundleNames():null;throw be==="404"||Oe!==null&&Oe.size>0&&!Oe.has(e.build_id)?new $("no_bundle",`这个站点上没有场景包「${e.build_id}」。从本地打开的场景包只在打开它的那个页面里有效，刷新之后要重新打开。`):se}),[d,m]=await Promise.all([c("manifest.json","场景包的 manifest.json"),t!==null&&!t.has("RoboSim.json")?Promise.resolve(null):c("RoboSim.json","场景包的 RoboSim.json").catch(()=>null)]),h={manifest:d,meta:m},p=n.manifest===void 0?JSON.parse(d):Bn(n.manifest,"manifest.json"),g=await(async()=>{const R=await kt();try{return R.parseManifest(p,l)}catch(D){throw n.manifest===void 0?D:new $("bad_edit",`改过的 manifest.json 引擎的清单读取器不接受：${J(D)}`,de)}})(),y=R=>{try{return R()}catch(D){throw n.manifest===void 0||!(D instanceof $)?D:new $("bad_edit",`改过的 manifest.json 里找不到所要的：${D.message}`,de)}},j=y(()=>e.project_id?this.pick(g.projects,e.project_id,"工程"):g.projects[0]);if(!j)throw new $("empty_build","这个场景包里没有工程");const S=y(()=>e.scene_id?this.pick(j.scenes,e.scene_id,"场景"):j.scenes[0]);if(!S)throw new $("empty_project",`工程「${j.name}」里没有场景`);const _=n.meta!==void 0?Bn(n.meta,"RoboSim.json"):vi(m),A=$i(_,j.id,S.id),b=e.policy_id===void 0?A?.default_policy??null:e.policy_id,k=y(()=>b?this.pick(S.policies,b,"策略"):null),f=k?A?.policies.find(R=>R.id===k.id):void 0,w=k?f?.role??"policy":null,x=A?.name??S.name,v=f?.name??k?.name??null,T=_i(p,j.id,S.id),I=T===null?void 0:n.archives?.[T];let q={};if(T!==null&&I&&Object.keys(I).length>0){q=await An(await a(T));const R=Object.keys(I).filter(D=>!(D in q));if(R.length>0){const D=T.slice(T.lastIndexOf("/")+1);throw new $("bad_edit",`${D} 里没有「${R.join("、")}」：这里只改归档里已有的文件，不新增`,de)}}const L=this.loaded!==null&&this.loaded.baseUrl===i&&this.loaded.projectId===j.id&&this.loaded.sceneId===S.id,M=n.manifest!==void 0||Object.keys(I??{}).length>0,W=M||L&&this.loaded?.rebuilt===!0,C=await S.buildScene();C.plugins={...C.plugins,...Cn};const P=k?xi(await(async()=>{const R=await k.build();return{...R,plugins:{...R.plugins,...Cn}}})()):null,B={...f?.contract??{}};let F=e.policy_file?this.ownPolicy(e.policy_file,P,B,x,v):null,O=F?.input??P;C.policy=O;const ge=Object.values(O?.config.terminations??{}).map(R=>Number(R.episode_length_s)).filter(R=>R>0);this.episodeLengthS=ge.length>0?Math.min(...ge):null,this.lastEnd=null,this.observedBodies=Object.values(O?.config.observations??{}).flatMap(R=>(Array.isArray(R)?R:R?.components??[]).flatMap(se=>{const ie=se;return ie?.name==="RoboSim_body_state"&&Array.isArray(ie.bodies)?ie.bodies.filter(be=>typeof be=="string"):[]}));const Q=await this.ensureEngine();this.controlDt=C.controlDt??0,z.controlDt=this.controlDt,z.current=null,z.lastClosed=null,this.reportedEnds.clear();const rn=Q.getState(),ft=L&&rn.mdp.frozenBy!=null;this.status.show(`正在加载「${x}」…`);const an=async R=>{C.policy=R,L&&!W?await Q.setPolicy(R):await Q.loadScene(C)},ln=R=>M?new $("bad_edit",`改过的文件放进「${x}」后引擎没能加载：${J(R)}`,de):this.loadFailed(x,R);let Ae=null;try{await an(O)}catch(R){if(!F)throw ln(R);Ae=new $("own_policy_failed",`「${F.shown.name}」放上了「${x}」的策略位，引擎却没能运行它：${J(R)}`,"文件声明的输入输出是对的，问题在计算图里面。场景已经放回自己的策略在跑；换一个导出的文件再试。"),O=P,this.status.show(`「${F.shown.name}」没能运行，正在放回「${x}」自己的策略…`),F=null;try{await an(O)}catch(D){throw ln(D)}}this.meta=A,this.resetReporting=pe(O?.config.events,"RoboSim_reset_joints")?"event":"engine",this.readCommands(O,Q.getState()),this.base.clear(),this.held.clear(),this.pulse=null,this.demo=null,this.script=null,this.keyed.clear();for(const R of A?.controls??[])(R.jog||R.toggle)&&this.keyed.add(R.command);!L||ft?Q.play():W&&rn.phase==="paused"&&Q.pause(),this.hideRays(O);const Re=Q.getState();this.actionNames=this.meta?.record?.action_names??[],O&&mt(O)&&(B.obs_order=Ei(O),this.actionNames=ht(O));const $e=F?.shown??null,dn={scene_key:`${e.build_id}:${j.id}:${S.id}`,build_id:e.build_id,project_id:j.id,scene_id:S.id,policy_id:k?.id??null,policy_name:$e?`本地 · ${$e.name}`:v,policy_role:w,policy_file:$e,features:this.features(O,Re),contract:B,obs_dim:typeof B.obs_dim=="number"?B.obs_dim:null,act_dim:typeof O?.config.policy_num_actions=="number"?O.config.policy_num_actions:en(O).length,control_hz:this.controlDt>0?Math.round(1/this.controlDt):0,backend:"wasm",joint_names:pt(O),commands:this.commandInfos(Re),terminations:Re.mdp.terminations.map(R=>({name:R.name,label:A?.terminations[R.name]??R.name})),reset_summary:A?.reset?.summary??null,edits:ki(n,h,T,q),bundle:wi(_),local:t!==null};this.loaded={baseUrl:t===null?i:`local:${e.build_id}/`,projectId:j.id,sceneId:S.id,info:dn,rebuilt:M},this.bundle={baseUrl:o??`local:${e.build_id}/`,buildId:e.build_id,projectId:j.id,sceneId:S.id,published:h,edits:n,archive:T,local:t},this.sceneFiles=null,this.loads+=1;const Me=Q.getState().mdp;if(this.lastMdpEpisode=Me.episode,this.resetReporting==="engine"&&z.noteReset([]),this.lastEpisodeTime=Me.time,this.activitySeen=Me.activity.map(ze),this.engineError=Q.getState().error?.message??null,this.status.hide(),this.transport.emit({type:"loaded",...dn}),this.register(),Ae)throw Ae}loadFailed(e,n){return this.engineError=this.engine?.getState().error?.message??null,this.status.failed(`「${e}」没能加载`,J(n)),new $("load_failed",`场景「${e}」没能加载：${J(n)}`,"打开浏览器控制台看完整报错；确认场景包完整，或换一个场景。")}ownPolicy(e,n,t,i,o){if(!n)throw new $("no_policy_slot",`「${i}」这时没有策略在跑，没有位置放「${e.name}」`,"先从策略菜单给场景选一个策略，再把你的模型换到它的位置上。");const r=e.bytes;if(!r||typeof r.byteLength!="number")throw new $("not_onnx",`「${e.name}」没有带来文件的内容`,"重新选一次这个文件。");let a;try{a=Zs(r)}catch(m){throw new $("not_onnx",`「${e.name}」读不出模型：${J(m)}`,"这里要的是训练脚本导出的 .onnx 文件。确认没有选错文件，文件也是完整的。")}const l=t.obs_dim;if(typeof l!="number")throw new $("policy_mismatch",`「${i}」的策略位没有写明观测有多少维，没法核对「${e.name}」放不放得下`,"这是场景包缺了一项：RoboSim.json 里这个策略的 contract 要写上 obs_dim 和 act_dim。");const c=typeof n.config.policy_num_actions=="number"?n.config.policy_num_actions:en(n).length,d=ni(a,{obs:l,act:c});if(d.problem)throw new $("policy_mismatch",`「${e.name}」放不进「${i}」的策略位：${d.problem}。`,`这个位置要的是：一个 float32 的输入，形状 [1, ${l}]，也就是 ${l} 维观测；第一个输出 ${c} 个数，也就是动作。这个文件声明的是：${a.inputs.map(_e).join("；")||"没有输入"} → ${a.outputs.map(_e).join("；")||"没有输出"}。`);return{input:{...n,onnx:r},shown:{name:e.name,size:r.byteLength,replaces:o,signature:{inputs:a.inputs.map(_e),outputs:a.outputs.map(_e)},open:d.open}}}hideRays(e){const n=e?.config.debug_vis;for(const[t,i]of Object.entries(n?.sensors??{}))i?.kind==="raycast"&&this.engine?.debugVis.set(`sensor:${t}`,!1)}async ensureEngine(){if(this.engine)return this.engine;this.status.show("正在启动仿真引擎…");try{const e=await _t();this.engine=await e.createEngine(this.viewport)}catch(e){throw this.status.failed("仿真引擎没能启动",J(e)),new $("engine_unavailable",`仿真引擎没能启动：${J(e)}`,"需要支持 WebGL 2 的浏览器（较新的 Chrome、Edge 或 Firefox），并且能访问 /vendor/mjswan/ 下的引擎文件。")}return this.engine.subscribe(e=>{e.error&&!this.loading&&e.error.message!==this.engineError&&(this.engineError=e.error.message,this.status.failed("仿真出错",e.error.message))}),this.engine}needEngine(){if(!this.engine)throw new $("no_engine","仿真引擎还没启动");return this.engine}needScene(){if(!this.loaded)throw new $("no_scene","还没有加载场景");return this.loaded}pick(e,n,t){const i=e.find(o=>o.id===n);if(!i){const o=e.map(r=>r.id);throw new $("not_found",`没有这个${t}：${n}`,`可选：${o.join("、")||"无"}`)}return i}readCommands(e,n){this.commandDefaults.clear(),this.commandLimits.clear(),this.gated.clear();const t=e?.config.commands??{};for(const i of n.commands){if(i.type!=="slider"&&i.type!=="checkbox")continue;const o=Ri(t,i.group,i.id.slice(i.group.length+1));if(this.commandDefaults.set(i.id,o?.default??0),this.commandLimits.set(i.id,[i.min??-1/0,i.max??1/0]),i.enabledWhen){const r=`${i.group}:${i.enabledWhen}`;this.gated.set(r,[...this.gated.get(r)??[],i.id])}}}setCommand(e,n){if(!Number.isFinite(n))throw new $("bad_value",`指令 ${e} 的值不是数字：${String(n)}`);if(!this.commandDefaults.has(e)){const o=[...this.commandDefaults.keys()];throw new $("unknown_command",`这个场景没有指令项 ${e}`,`可设置：${o.join("、")||"无"}`)}const[t,i]=this.commandLimits.get(e)??[-1/0,1/0];this.base.set(e,We(n,t,i))}resolveCommand(e,n){const t=this.held.get(e),i=t?.size?qn(t):void 0;return i&&!i.jog?i.value:this.pulse&&this.pulse.command===e&&n<this.pulse.until?this.pulse.value:this.base.get(e)??this.commandDefaults.get(e)??0}jog(e){if(e>0)for(const[n,t]of this.held){const i=t.size?qn(t):void 0;if(!i?.jog)continue;const[o,r]=this.commandLimits.get(n)??[-1/0,1/0],a=this.base.get(n)??this.commandDefaults.get(n)??0;this.base.set(n,We(a+i.jog.rate*e,o,r))}}applyCommands(e){const n=this.needEngine(),t=n.getState().commandValues;for(const i of this.commandDefaults.keys()){let o=this.resolveCommand(i,e);(this.gated.get(i)??[]).some(r=>this.isHeld(r))&&(o=1),t[i]!==o&&n.commands.set(i,o)}}isHeld(e){return(this.held.get(e)?.size??0)>0}push(){const e=this.meta?.push;if(!e)throw new $("no_push","这个场景没有声明扰动方式，所以没有「推一下」");this.pushSign=e.direction==="alternate"?-this.pushSign:1,this.pulse={command:e.command,value:e.value*this.pushSign,until:performance.now()+e.hold_s*1e3}}setDemo(e){const n=this.meta?.demo;if(e&&!n)throw new $("no_demo","这个场景没有自带演示脚本");if(Fn(n))return this.setTaskDemo(e,n);this.demo=e&&n?{nextAt:performance.now()+n.interval_s*1e3,index:0}:null,n&&this.base.delete(n.command)}setTaskDemo(e,n){const t=e?wt[n.script]:void 0;if(e&&!t)throw new $("unknown_script",`仿真端没有演示脚本「${n.script}」`);const i=()=>H.tick*this.controlDt;this.script=t?new vt(t,this.scriptArms(),i):null,t&&this.nextEpisode()}scriptArms(){const e={};for(const[n,t]of Object.entries(this.meta?.rua?.arms??{})){if(t.kind!=="ik"||!t.gripper)continue;const{command:i,gripper:o}=t;e[n]={aim:([r,a,l],c)=>{for(const[d,m]of[["x",r],["y",a],["z",l],["pitch",c]])this.setCommand(`${i}:${d}`,m)},toBase:r=>this.armTerm(i).toLocal(r),body:r=>{const a=this.armTerm(i),l=a.body(r);return l?a.toLocal(l):null},grip:r=>this.setCommand(o,r)}}return e}armTerm(e){const n=Xe.get(e);if(!n)throw new $("no_ik",`场景要求逆运动学指令项「${e}」，引擎里却没有它`);return n}runDemo(e){const n=this.meta?.demo;if(!n||Fn(n)||!this.demo||e<this.demo.nextAt)return;const t=n.values[this.demo.index%Math.max(n.values.length,1)];t!==void 0&&this.base.set(n.command,t),this.demo.index+=1,this.demo.nextAt=e+n.interval_s*1e3}onKeyDown=e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(e.code==="KeyI"&&!this.meta?.controls.some(t=>t.key==="KeyI")){e.repeat||this.internals.toggle();return}if(e.code==="KeyR"&&!this.meta?.controls.some(t=>t.key==="KeyR")){e.preventDefault(),this.meta&&!e.repeat&&this.nextEpisode();return}if(!this.meta)return;const n=this.meta.controls.find(t=>t.key===e.code);if(n&&(e.preventDefault(),!e.repeat)){if(n.toggle)this.toggle(n);else{let t=this.held.get(n.command);if(t||this.held.set(n.command,t=new Map),t.has(e.code))return;t.set(e.code,n)}this.transport.emitToPage({type:"input"})}};toggle(e){const n=e.toggle?.values??[];if(n.length===0)return;const t=this.base.get(e.command)??this.commandDefaults.get(e.command)??0,i=n.reduce((l,c)=>Math.abs(c-t)<Math.abs(l-t)?c:l),[o,r]=this.commandLimits.get(e.command)??[-1/0,1/0],a=n[(n.indexOf(i)+1)%n.length]??t;this.base.set(e.command,We(a,o,r))}onKeyUp=e=>{for(const n of this.held.values())n.delete(e.code)};releaseAll=()=>{this.held.clear()};onVisibility=()=>{document.hidden&&this.releaseAll()};loop=e=>{requestAnimationFrame(this.loop),this.frames+=1,e-this.fpsAt>=1e3&&(this.fps=this.frames*1e3/(e-this.fpsAt),this.frames=0,this.fpsAt=e);for(const t of this.frameHooks)t(e);this.internals.tick(e);const n=Math.min(100,e-this.lastFrameAt)/1e3;this.lastFrameAt=e,!(!this.engine||this.loading)&&(this.advanceScript(),this.jog(n),this.applyCommands(e),this.runDemo(e),this.watchEpisodes(),this.measureRealTime(e),e-this.lastStateAt>=ui&&(this.lastStateAt=e,this.emitState()))};advanceScript(){if(this.script)try{this.script.advance()}catch(e){this.script=null,console.error("[sim-host] the demonstration stopped:",e),this.transport.emit({type:"error",code:"script_failed",reason:`演示中断了：${J(e)}`,fix:"重新开始演示；若仍中断，打开浏览器控制台看完整报错。"})}}measureRealTime(e){if(this.controlDt<=0||e-this.realTimeAt<1e3)return;const n=(H.tick-this.realTimeTick)*this.controlDt;this.realTimeFactor=n*1e3/(e-this.realTimeAt),this.realTimeTick=H.tick,this.realTimeAt=e}episodeFrame(){const e=H.latest;return!e||!z.current||e.tick>z.current.tick?e:null}episodeSteps(){const e=this.needEngine().getState().mdp;return e.frozenBy&&this.controlDt>0?Math.round(e.time/this.controlDt):z.steps()}episodeTime(){return this.episodeSteps()*this.controlDt}emitState(){const e=this.needEngine().getState(),n=this.episodeFrame(),t={phase:e.phase,loading:e.loading,policy_id:this.loaded?.info.policy_id??null,policy_file:this.loaded?.info.policy_file?.name??null,episode:z.current?.episode??e.mdp.episode,episode_time:this.episodeTime(),episode_steps:this.episodeSteps(),joint_pos:n?.jointPos??[],joint_vel:n?.jointVel??[],command:{...e.commandValues},action:n?.action??[],fps:Math.round(this.fps),real_time_factor:Math.round(this.realTimeFactor*100)/100,active_terminations:e.mdp.terminations.filter(i=>i.active).map(i=>i.name),frozen_by:e.mdp.frozenBy?.term??null,demo:this.script!==null||this.demo!==null};this.transport.emit({type:"state",...t})}play(){const e=this.needEngine();e.getState().mdp.frozenBy?this.nextEpisode():e.play()}nextEpisode(){const e=this.needEngine(),n=e.getState().mdp.frozenBy!==null;e.reset(),n&&e.play()}watchEpisodes(){const e=this.needEngine().getState().mdp,n=z.current;if(e.frozenBy&&n&&!this.reportedEnds.has(n.episode)&&(this.reportedEnds.add(n.episode),this.reportEnd(n.episode,e.frozenBy.term,this.episodeSteps(),this.episodeFrame()?.jointPos??[])),e.episode===this.lastMdpEpisode){this.lastEpisodeTime=e.time;return}const t=this.lastMdpEpisode;this.lastMdpEpisode=e.episode;const i=this.lastEpisodeTime;this.lastEpisodeTime=e.time;for(const d of this.keyed)this.base.delete(d);if(this.script?.restart(),t<0){this.activitySeen=e.activity.map(ze);return}this.resetReporting==="engine"&&z.noteReset(H.latest?.jointPos??[]);const o=this.freshActivity(e.activity),r=z.lastClosed,l=[...o].reverse().find(Ai)?.name??r?.endedBy?.term??null;if(!r||!l||this.reportedEnds.has(r.episode))return;const c=r.endTick>r.startTick?r.endTick-r.startTick:Math.round(i/this.controlDt);this.reportEnd(r.episode,l,c,r.endedBy?.jointPos??[])}reportEnd(e,n,t,i){const o={type:"episode_end",episode:e,steps:t,duration_s:t*this.controlDt,terminated_by:n,label:this.meta?.terminations[n]??n,survived:!1,final_joint_pos:i,policy_id:this.loaded?.info.policy_id??null,policy_file:this.loaded?.info.policy_file?.name??null,edits:[...this.loaded?.info.edits??[]]};this.lastEnd={episode:e,term:n,steps:t},this.transport.emit(o)}freshActivity(e){const n=e.map(ze);let t=0;for(let i=0;i<=this.activitySeen.length;i++){const o=this.activitySeen.length-i;let r=!0;for(let a=0;a<o;a++)if(this.activitySeen[i+a]!==n[a]){r=!1;break}if(r){t=o;break}}return this.activitySeen=n,e.slice(t)}features(e,n){const t=this.meta,i=pe(e?.config.observations,"RoboSim_joint_state"),o=n.mdp.terminations.length>0,r=[];return t?.controls.length&&r.push("keyboard"),t?.push&&r.push("push"),t?.policies.some(a=>a.role==="policy")&&r.push("policy"),t?.policies.some(a=>a.role==="none")&&r.push("policy_off"),i&&r.push("state"),i&&o&&r.push("episodes"),t?.demo&&r.push("demo"),i&&t?.collectible&&t.record&&r.push("record"),i&&o&&t?.evaluable&&t.policies.some(a=>a.role==="policy")&&r.push("eval"),i&&t?.rua&&Object.keys(t.rua.arms).length>0&&r.push("rua_move"),i&&r.push("rua_hold","rua_capture_scene"),r.push("rua_finish"),r}commandInfos(e){return e.commands.filter(n=>n.type==="slider").map(n=>({id:n.id,label:n.label,min:n.min??0,max:n.max??1,step:n.step??.05,value:e.commandValues[n.id]??0}))}}function ze(s){return`${s.kind}|${s.name}|${s.what}|${s.time}`}function Ai(s){return s.kind==="termination"&&s.what!=="frozen"&&!s.off}function Ri(s,e,n){const i=s[e]?.ui?.inputs;if(!Array.isArray(i))return;const o=i.find(r=>r?.name===n);return o&&typeof o=="object"?o:void 0}function $i(s,e,n){const t=s?.scenes;return Array.isArray(t)?t.find(o=>!!o&&typeof o=="object"&&o.project_id===e&&o.id===n)??null:null}async function Wn(s){const e=new Uint8Array(await s.arrayBuffer());let n="";for(let t=0;t<e.length;t+=32768)n+=String.fromCharCode(...e.subarray(t,t+32768));return`data:${s.type||"image/jpeg"};base64,${btoa(n)}`}const zn=1e3;function Ue(s,e){try{s()}catch(n){e("[sim-host] a listener failed:",n)}}function Mi(s={}){const e=s.log??(()=>{}),n=s.mirror??(()=>{});let t=null,i=null;const o=[],r=(g,y)=>{t?Ue(()=>t?.(g,y),e):(o.push([g,y]),o.length>zn&&o.splice(0,zn/2))},a=window.parent!==window?window.parent:window.opener??null;window.addEventListener("message",g=>{if(!a||g.source!==a)return;if(g.origin!==window.location.origin){e("[sim-host] ignored a message from another origin:",g.origin);return}const y=g.data;y&&typeof y=="object"&&typeof y.type=="string"&&r(y,"app")});let l=null,c=null,d=1e3,m=!1;function h(){if(m||l)return;const g=`${window.location.protocol==="https:"?"wss":"ws"}://${window.location.host}/ws/sim`;let y;try{y=new WebSocket(g)}catch(j){e("[sim-host] backend socket could not be opened:",j.message),p();return}y.addEventListener("open",()=>{y===l&&(d=1e3,Ue(()=>i?.(!0),e))}),y.addEventListener("message",j=>{const S=j.data;if(typeof S=="string")try{const _=JSON.parse(S);_&&typeof _.type=="string"&&r(_,"backend")}catch{e("[sim-host] backend sent something that is not JSON")}}),y.addEventListener("error",()=>y.close()),y.addEventListener("close",()=>{y===l&&(l=null,Ue(()=>i?.(!1),e),p())}),l=y}function p(){m||c||(d=Math.min(d*2,15e3),c=setTimeout(()=>{c=null,h()},d))}return h(),{get onMessage(){return t},set onMessage(g){for(t=g;g&&o.length;){const y=o.shift();y&&r(y[0],y[1])}},get onBackendChange(){return i},set onBackendChange(g){i=g},emit(g){n(g),a&&a.postMessage(g,window.location.origin),l?.readyState===WebSocket.OPEN&&l.send(JSON.stringify(g))},emitToPage(g){n(g),a&&a.postMessage(g,window.location.origin)},sendToBackend(g){return l?.readyState!==WebSocket.OPEN?!1:(l.send(JSON.stringify(g)),!0)},get backendConnected(){return l?.readyState===WebSocket.OPEN},close(){m=!0,c&&clearTimeout(c),l?.close(),l=null}}}const tn=document.getElementById("viewport");if(!tn)throw new Error("sim-host.html 缺少 #viewport");async function Oi(){try{return(await Jn("./vendor/mjswan/vendor.json","引擎信息")).version??"未知版本"}catch{return"未知版本"}}const sn=window.parent===window&&!window.opener;let Un=-1/0,ut=null;const on=Mi({log:(...s)=>console.debug(...s),mirror:s=>{ut?.(s),sn&&(s.type!=="state"?console.info("[仿真视口]",s):performance.now()-Un>=1e3&&(Un=performance.now(),console.debug("[仿真视口]",s)))}}),K=new Ti(tn,on,await Oi(),{internalsButton:sn});on.onMessage=(s,e)=>K.handle(s,e);on.onBackendChange=s=>{s&&K.register(),K.announceBackend(s)};async function Ii(s){const e=K.info;e&&K.handle({type:"load",build_id:e.build_id,project_id:e.project_id,scene_id:e.scene_id,...e.policy_id?{policy_id:e.policy_id}:{},policy_file:{name:s.name,bytes:await s.arrayBuffer()}},"app")}if(sn){const s=document.createElement("button"),e=document.createElement("input");s.type="button",s.className="RoboSim-own-policy",s.textContent="载入 ONNX",s.title="选一个自己训练出来的 .onnx 文件，放到这个场景的策略位上跑",s.hidden=!0,e.type="file",e.accept=".onnx",e.hidden=!0,s.addEventListener("click",()=>e.click()),e.addEventListener("change",()=>{const r=e.files?.[0];e.value="",r&&Ii(r)});const n=document.createElement("button"),t=document.createElement("input");n.type="button",n.className="RoboSim-own-policy",n.textContent="打开场景包",n.title="打开一个场景包（zip）：在这里用「另存为场景包」存出来的，或者把一个场景包目录压成的。它只在这个页面里有效，刷新之后要重新打开。",t.type="file",t.accept=".zip,application/zip",t.hidden=!0,t.setAttribute("aria-label","要打开的场景包"),n.addEventListener("click",()=>t.click()),t.addEventListener("change",()=>{const r=t.files?.[0];t.value="",r&&K.openBundle(r).catch(()=>{})});const i=document.createElement("div");i.className="RoboSim-own-tools",i.append(n,t,e,s),tn.append(i);const o=new Set(["not_onnx","policy_mismatch","no_policy_slot","own_policy_failed","bad_edit","edits_unkept","bad_bundle","no_bundle"]);ut=r=>{if(r.type==="loaded"&&(s.hidden=!K.sceneMeta?.policies.length),r.type==="loaded"&&r.local&&K.notice(`正在跑你打开的场景包「${r.build_id}」：它只在这个页面里有效，刷新之后要重新打开。`),r.type==="loaded"&&r.policy_file){const{name:a,replaces:l}=r.policy_file;K.notice(`正在跑你的模型「${a}」${l?`，放在「${l}」的位置上`:""}。`)}else r.type==="error"&&o.has(r.code)&&K.notice(`${r.reason}${r.fix?` ${r.fix}`:""}`)}}const Y=new URLSearchParams(window.location.search),Hn=Y.get("build");if(Hn){const s=Number(Y.get("seed"));K.handle({type:"load",build_id:Hn,project_id:Y.get("project"),scene_id:Y.get("scene"),...Y.has("policy")?{policy_id:Y.get("policy")==="none"?null:Y.get("policy")}:{},...Y.has("seed")&&Number.isFinite(s)?{seed:s}:{}},"app"),Y.get("demo")==="1"&&K.handle({type:"demo",enabled:!0},"app"),Y.get("internals")==="1"&&K.showInternals(!0)}
