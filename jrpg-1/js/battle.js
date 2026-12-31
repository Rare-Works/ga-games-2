// Turn-based fight rules. act() returns a list of events; the screen plays them. No drawing here, so it can be tested alone.
import {HEROES,SKILLS,ITEMS,FOES,xpFor} from './data.js';
export let rnd=Math.random; export const setRnd=f=>{rnd=f};
const H=Object.fromEntries(HEROES.map(h=>[h.id,h]));
export function stats(id,lv){const h=H[id],n=lv-1,g=(a,b)=>Math.round(h[a]+h[b]*n);return{maxHp:g('hp','gHp'),maxMp:g('mp','gMp'),atk:g('atk','gAtk'),def:g('def','gDef'),mag:g('mag','gMag'),spd:g('spd','gSpd')}}
export const skillsOf=h=>H[h.id].skills.filter(s=>s[1]<=h.lv).map(s=>s[0]);
export const newParty=()=>HEROES.map(h=>{const s=stats(h.id,1);return{id:h.id,name:h.name,lv:1,xp:0,hp:s.maxHp,mp:s.maxMp,...s}});
export class Battle{
 constructor(party,inv,group,area){
  this.party=party;this.inv=inv;this.area=area;this.boss=group.includes('boss');this.round=0;this.queue=[];this.stolen={gold:0,items:[]};
  const n={};this.foes=group.map((k,i)=>{const f=FOES[k];n[k]=(n[k]||0)+1;return{key:'f'+i,kind:k,foe:1,hp:f.hp,maxHp:f.hp,mp:99,atk:f.atk,def:f.def,mag:f.mag,spd:f.spd,letter:group.filter(x=>x===k).length>1?' '+'ABC'[n[k]-1]:''}});
  this.heroes=party;party.forEach((h,i)=>{h.key='h'+i;h.guard=0;h.wall=0});
 }
 get all(){return[...this.heroes,...this.foes]}
 by(k){return this.all.find(a=>a.key===k)}
 alive(l){return l.filter(a=>a.hp>0)}
 over(){return !this.alive(this.foes).length?'win':!this.alive(this.heroes).length?'lose':null}
 next(){ // whose turn is it
  for(;;){ if(!this.queue.length){this.round++;this.queue=[...this.alive(this.all),...this.alive(this.foes).filter(f=>f.kind==='boss')].map(a=>[a,a.spd*(.85+rnd()*.3)]).sort((x,y)=>y[1]-x[1]).map(x=>x[0].key)}
   const a=this.by(this.queue.shift()); if(a&&a.hp>0){a.guard=0;a.wall=0;return a} } }
 targets(to){const d=this.heroes.filter(h=>h.hp<=0);return to==='foe'||to==='foes'?this.alive(this.foes):to==='fallen'?d:this.alive(this.heroes)}
 hit(src,t,pow,phys,el){
  let base=phys?src.atk*pow*1.6-t.def*.95:src.mag*pow*1.25-t.def*.35;
  let weak=false;if(t.foe&&el&&FOES[t.kind].weak===el){base*=1.6;weak=true}
  const crit=phys&&rnd()<(src.id==='thief'?.18:.07);if(crit)base*=1.7;
  if(t.guard)base*=.45; if(t.wall)base*=.5;
  const n=Math.max(1,Math.round(base*(.88+rnd()*.24)));t.hp=Math.max(0,t.hp-n);
  return{type:'dmg',to:t.key,n,crit,weak,down:t.hp<=0};
 }
 act(a,c){ // c={cmd:'attack'|'skill'|'item'|'defend'|'run',id,target}
  const ev=[],push=e=>ev.push(e);
  let ts=c.target?[this.by(c.target)]:[];
  if(c.cmd==='defend'){a.guard=1;push({type:'defend',who:a.key});return ev}
  if(c.cmd==='run'){const ok=!this.boss&&rnd()<.72;push({type:'run',ok});this.fled=ok;return ev}
  if(c.cmd==='attack'){
   if(!ts[0]||ts[0].hp<=0)ts=[this.alive(a.foe?this.heroes:this.foes)[0]];
   if(!ts[0])return ev;
   push({type:'strike',who:a.key,to:[ts[0].key],fx:a.foe?'claw':'slash',ranged:0});push(this.hit(a,ts[0],1,1));return ev}
  if(c.cmd==='item'){const it=ITEMS[c.id],t=ts[0];if(!this.inv[c.id]||!t)return ev;this.inv[c.id]--;push({type:'item',who:a.key,id:c.id,to:[t.key],fx:it.fx,sfx:it.sfx});push(useItem(c.id,t));return ev}
  const s=SKILLS[c.id];a.mp-=s.mp||0;
  if(s.to==='foes')ts=this.alive(this.foes);else if(s.to==='allies')ts=this.alive(this.heroes);else if(s.all)ts=this.alive(this.heroes);
  else if(!ts[0]||(ts[0].hp<=0))ts=[this.alive(s.to==='ally'||a.foe?this.heroes:this.foes)[0]];
  ts=ts.filter(Boolean);if(!ts.length)return ev;
  push({type:s.phys?'strike':'cast',who:a.key,to:ts.map(t=>t.key),fx:s.fx,sfx:s.sfx,skill:c.id});
  if(s.guard){ts.forEach(t=>t.wall=1);push({type:'note',to:ts.map(t=>t.key),text:'Guarded'});return ev}
  if(s.steal){const t=ts[0];if(t.robbed)push({type:'msg',text:'Nothing left to take.'});else{t.robbed=1;const f=FOES[t.kind];
    if(rnd()<.45){this.inv[f.drop]=(this.inv[f.drop]||0)+1;this.stolen.items.push(f.drop);push({type:'steal',item:f.drop,to:t.key})}else{const g=Math.round(f.gold*(f.boss?.4:1.3));this.stolen.gold+=g;push({type:'steal',gold:g,to:t.key})}}return ev}
  for(let k=0;k<(s.hits||1);k++)for(const t of ts){
   if(s.heal){const n=Math.min(t.maxHp-t.hp,Math.round(a.mag*s.heal*(.92+rnd()*.16)));t.hp+=n;push({type:'heal',to:t.key,n})}
   else if(t.hp>0)push(this.hit(a,t,s.pow,s.phys,s.el));
  }
  return ev;
 }
 foeTurn(f){ // what a monster decides
  const F=FOES[f.kind],live=this.alive(this.heroes),pick=()=>{const w=live.map(h=>h.id==='knight'?1.7:1);let r=rnd()*w.reduce((a,b)=>a+b,0);for(let i=0;i<live.length;i++){r-=w[i];if(r<=0)return live[i]}return live[0]};
  if(F.boss){
   if(f.charge){f.charge=0;return{cmd:'skill',id:'breath'}}
   f.t=(f.t||0)+1; if(f.t%4===0){f.charge=1;return{cmd:'charge'}}
   if(f.t%4===2)return{cmd:'skill',id:'spit',target:pick().key};
   if(f.hp<f.maxHp*.45&&rnd()<.4)return{cmd:'skill',id:'claw',target:pick().key};
  }else if(F.move&&rnd()<F.rate)return{cmd:'skill',id:F.move,target:pick().key};
  return{cmd:'attack',target:pick().key};
 }
 rewards(){ // after a win
  const xp=this.foes.reduce((s,f)=>s+FOES[f.kind].xp,0),gold=this.foes.reduce((s,f)=>s+FOES[f.kind].gold,0)+this.stolen.gold,ups=[],drops=[];
  for(const f of this.foes)if(!FOES[f.kind].boss&&rnd()<.16){const d=FOES[f.kind].drop;drops.push(d);this.inv[d]=(this.inv[d]||0)+1}
  for(const h of this.heroes){if(h.hp<=0)continue;h.xp+=xp;while(h.xp>=xpFor(h.lv)){h.xp-=xpFor(h.lv);const o={...h};h.lv++;const s=stats(h.id,h.lv);h.hp=Math.min(s.maxHp,h.hp+s.maxHp-h.maxHp+10);h.mp=Math.min(s.maxMp,h.mp+s.maxMp-h.maxMp+4);Object.assign(h,s);
    const learned=H[h.id].skills.filter(x=>x[1]===h.lv).map(x=>x[0]);ups.push({id:h.id,name:h.name,lv:h.lv,from:o,learned})}}
  for(const h of this.heroes)if(h.hp<=0)h.hp=1;
  return{xp,gold,ups,drops};
 }
}
export function useItem(id,t){const it=ITEMS[id];
 if(it.revive){t.hp=Math.round(t.maxHp*it.revive);return{type:'rise',to:t.key,n:t.hp}}
 if(it.mp){const n=Math.min(it.mp,t.maxMp-t.mp);t.mp+=n;return{type:'mp',to:t.key,n}}
 const n=Math.min(it.heal,t.maxHp-t.hp);t.hp+=n;return{type:'heal',to:t.key,n}}
// a sensible player, for testing and for the self-play mode
export function autoPick(b,h){
 const sk=skillsOf(h),can=s=>sk.includes(s)&&h.mp>=SKILLS[s].mp,al=b.alive(b.heroes),fs=b.alive(b.foes),low=[...al].sort((x,y)=>x.hp/x.maxHp-y.hp/y.maxHp)[0],dead=b.heroes.find(x=>x.hp<=0),weak=[...fs].sort((x,y)=>x.hp-y.hp)[0],boss=fs.find(f=>f.kind==='boss');
 if(dead&&b.inv.feather)return{cmd:'item',id:'feather',target:dead.key};
 if(boss&&boss.charge&&!can('healall')&&low.hp/low.maxHp<.7)return{cmd:'defend'};
 if(h.id==='white'){if(can('healall')&&al.filter(x=>x.hp<x.maxHp*.6).length>1)return{cmd:'skill',id:'healall'};if(low.hp<low.maxHp*.5&&can('heal'))return{cmd:'skill',id:'heal',target:low.key};if(can('holy')&&boss&&h.mp>16)return{cmd:'skill',id:'holy',target:boss.key}}
 if(low.hp<low.maxHp*.35&&b.inv.potion)return{cmd:'item',id:'potion',target:low.key};
 if(h.id==='black'){if(boss&&can('ice'))return{cmd:'skill',id:'ice',target:boss.key};if(fs.length>2&&can('bolt'))return{cmd:'skill',id:'bolt'};const m={fire:'fire',ice:'ice'}[FOES[weak.kind].weak];if(m&&can(m)&&weak.hp>12)return{cmd:'skill',id:m,target:weak.key};if(boss&&b.inv.ether)return{cmd:'item',id:'ether',target:h.key}}
 if(h.id==='thief'&&!weak.robbed&&rnd()<.3)return{cmd:'skill',id:'steal',target:weak.key};
 if(h.id==='knight'&&can('cleave')&&weak.hp>25)return{cmd:'skill',id:'cleave',target:weak.key};
 if(h.id==='thief'&&can('twin')&&weak.hp>25)return{cmd:'skill',id:'twin',target:weak.key};
 return{cmd:'attack',target:weak.key};
}
