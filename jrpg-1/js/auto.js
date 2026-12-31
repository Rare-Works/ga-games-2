// Self-play for testing: open with ?auto=1 (add &speed=6 to go faster). Walks the whole story by itself.
import {autoPick} from './battle.js'; import {FOES,MAPS} from './data.js';
const W=window.W,G=W.G,q=new URLSearchParams(location.search);G.speed=+(q.get('speed')||1);// a worker keeps time, because a tab in the background gets no frames and slow timers
W.frame.quiet=0;const wk=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)']))),tm=[];wk.onmessage=()=>{const n=performance.now();for(let i=tm.length;i--;)if(tm[i][0]<=n)tm.splice(i,1)[0][1]();W.frame.outside=1;const k=Math.max(1,Math.min(60,Math.round((n-(W.lt||n))/16)));W.lt=n;(async()=>{for(let i=0;i<k;i++){W.frame.quiet=i<k-1;W.frame(n-(k-1-i)*16);await null}})()};
const real=ms=>new Promise(r=>tm.push([performance.now()+ms,r]));
export const log=W.log=[];let plan=null;const D=()=>220/Math.min(4,G.speed);
W.ui.auto=async(kind,a)=>{await real(D());if(W.hold)return;if(kind==='talk'){a.next();return}
 const items=a.items();if(a.tag==='title')return a.choose(q.has('continue')?1:0);
 if(a.tag==='cmd'){const h=G.battle.by(G.active);plan=autoPick(G.battle,h);return a.choose({attack:0,skill:1,item:2,defend:3,run:4}[plan.cmd])}
 if(a.tag==='skill'){const {skillsOf}=await import('./battle.js');return a.choose(skillsOf(G.battle.by(G.active)).indexOf(plan.id))}
 if(a.tag==='item')return a.choose(['potion','ether','feather'].indexOf(plan.id));
 if(a.tag==='aim'){if(items.length===1)return a.choose(0);const {SKILLS,ITEMS}=await import('./data.js');const to=plan.cmd==='attack'?'foe':(plan.cmd==='skill'?SKILLS:ITEMS)[plan.id].to;return a.choose(Math.max(0,G.battle.targets(to).findIndex(t=>t.key===plan.target)))}
 if(a.tag==='inn')return a.choose(items[0].off?1:0);
 if(a.tag==='shop'){let n=0;while(G.gold>=12&&(G.inv.potion||0)<8&&n++<8)a.choose(0);return a.choose(3)}
 return a.choose(0)};
const idle=async()=>{while(G.busy||W.layers||G.mode!=='world'||G.moving)await real(40)};
const near=(x,y)=>Math.abs(G.x-x)+Math.abs(G.y-y)<=2;
async function visit(x,y,done){const map=G.map;for(let i=0;i<400;i++){await idle();if(done?done():(i&&near(x,y))||G.map!==map)return;if(!W.goTo(x,y)){log.push('no way to '+x+','+y);return}for(let k=0;k<300;k++){await real(40);if(G.busy||W.layers||(!G.moving&&k>10&&near(x,y)))break}await idle()}log.push('gave up '+x+','+y)}
(async()=>{await real(500);await idle();const t0=Date.now();const say=s=>{log.push(((Date.now()-t0)/1000|0)+'s '+s);console.log('AUTO '+s)};
 for(const [x,y] of[[10,6],[7,9],[14,4],[4,4]])await visit(x,y);say('town done');
 for(let tries=0;!G.flags.won&&tries<6;tries++){
  if(G.map==='town'){await visit(4,4);await visit(14,4);await visit(25,9,()=>G.map!=='town')}
  if(G.map==='field'){if(!G.flags.f1)await visit(3,15,()=>G.flags.f1||G.map!=='field');if(!G.flags.f2)await visit(31,17,()=>G.flags.f2||G.map!=='field');await visit(28,4,()=>G.map!=='field')}say('at '+G.map+' lv '+G.party.map(p=>p.lv));
  if(G.map==='cave'){for(const[x,y,f]of[[19,17,'c1'],[2,18,'c2']])if(!G.flags[f])await visit(x,y,()=>G.flags[f]||G.map!=='cave');if(G.map==='cave')await visit(10,11);say('before boss lv '+G.party.map(p=>p.lv)+' inv '+JSON.stringify(G.inv));if(G.map==='cave')await visit(10,4,()=>G.map!=='cave'||G.flags.won)}say('now '+G.map+' won='+!!G.flags.won)}
 await idle();say('END won='+!!G.flags.won+' '+JSON.stringify(G.party.map(p=>[p.name,p.lv,p.hp])));W.done=true})();
