import {FILES} from './files.js';
const SFX=['move','ok','back','swing','hit','fire','ice','bolt','heal','coin','level','die','foe','rest'],MUS=['town','field','battle','boss','win'];
let ctx,master,musG,sfxG,look,want=null,cur=null;const bank={};export let muted=false;
export function unlock(){if(!ctx){ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination);musG=ctx.createGain();musG.gain.value=.5;musG.connect(master);sfxG=ctx.createGain();sfxG.gain.value=.8;sfxG.connect(master);master.gain.value=muted?0:1;if(look)setLook(look)}if(ctx.state==='suspended')ctx.resume()}
export function setMuted(m){muted=m;if(ctx)master.gain.setTargetAtTime(m?0:1,ctx.currentTime,.03)}
function measure(b){const d=b.getChannelData(0),n=d.length;let a=0,z=n-1,s=0,c=0;while(a<n&&Math.abs(d[a])<.004)a++;while(z>a&&Math.abs(d[z])<.004)z--;for(let i=a;i<z;i+=7){s+=d[i]*d[i];c++}return{a:a/b.sampleRate,z:(z+1)/b.sampleRate,rms:Math.sqrt(s/Math.max(1,c))}}
function get(l,k){const id=l+k;return bank[id]??=fetch(FILES[l][k]).then(r=>{if(!r.ok)throw Error(k);return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).then(b=>({b,...measure(b)})).catch(e=>{console.error('sound failed',l,k,e);return null})}
export function setLook(l){look=l;if(!ctx)return;SFX.forEach(s=>get(l,'sfx-'+s));MUS.forEach(m=>get(l,'mus-'+m));if(want){const w=want;want=null;music(w)}}
export async function music(name){if(want===name)return;want=name;if(!ctx||!look)return;const l=look;const s=name&&await get(l,'mus-'+name);if(want!==name||l!==look)return;
 const t=ctx.currentTime;if(cur){cur.g.gain.cancelScheduledValues(t);cur.g.gain.setTargetAtTime(0,t,.18);cur.n.stop(t+1);cur=null}if(!s)return;
 const n=ctx.createBufferSource(),g=ctx.createGain();n.buffer=s.b;n.loop=name!=='win'||s.z-s.a>20;n.loopStart=s.a;n.loopEnd=s.z;g.gain.value=0;g.gain.setTargetAtTime(Math.min(2.2,.13/s.rms),t,.12);n.connect(g).connect(musG);n.loop?n.start(t+.02,s.a):n.start(t+.02,s.a,s.z-s.a);cur={n,g,name,look:l}}
let last={};
export async function sfx(k,vol=1){if(!ctx||!look)return;const now=performance.now();if(now-(last[k]||0)<45)return;last[k]=now;const s=await get(look,'sfx-'+k);if(!s)return;const n=ctx.createBufferSource(),g=ctx.createGain();n.buffer=s.b;g.gain.value=vol*Math.min(3,.16/Math.max(.01,s.rms))*(k==='move'?.45:1);n.connect(g).connect(sfxG);n.start(0,s.a,Math.min(3.2,s.z-s.a));const len=s.z-s.a;if(len>3)g.gain.setTargetAtTime(0,ctx.currentTime+2.4,.2)}
export const status=()=>({ctx:ctx?.state,look,want,playing:cur&&cur.look+':'+cur.name,loop:cur&&[cur.n.loopStart,cur.n.loopEnd,cur.n.buffer.duration]});
export async function checkAll(l){const r={};for(const k of[...SFX.map(s=>'sfx-'+s),...MUS.map(m=>'mus-'+m)]){const s=await get(l,k);r[k]=s?`${(s.z-s.a).toFixed(1)}s rms ${s.rms.toFixed(3)}`:'FAILED'}return r}
