import {HEROES,SKILLS,ITEMS,FOES,GROUPS,MAPS,SOLID,LOOKS,ORDER,xpFor} from './data.js';
import {Battle,newParty,skillsOf,useItem} from './battle.js';
import {FILES} from './files.js';
import * as snd from './audio.js';
const $=s=>document.querySelector(s),q=new URLSearchParams(location.search);
const SAVE='wendlight-save';
export const G={look:ORDER.includes(q.get('look'))?q.get('look'):(localStorage.getItem('wendlight-look')||ORDER[0]),mode:'title',map:'town',x:11,y:8,dir:'down',fx:11,fy:8,moving:0,party:newParty(),inv:{potion:3,ether:1,feather:1},gold:60,flags:{},npcs:[],steps:9,T:0,speed:1,battle:null,battleView:{},busy:0};
export const L=()=>LOOKS[G.look];
const say2=(k)=>L().npc[k];
// ---------- clock: everything waits on game time, so loading a look can pause the game
let paused=0;const waits=[];export const wait=ms=>new Promise(r=>waits.push([G.T+ms,r]));
// ---------- renderers
const R={};let r=null;const loading={};
async function makeR(look){if(R[look])return R[look];return loading[look]??=(async()=>{const m=await import(look==='harvest'?'./render2d.js':'./render3d.js');const o=new m.default(look,G);await o.load(p=>{if(showing===look)$('#load span').style.width=Math.round(p*100)+'%'});R[look]=o;return o})()}
let showing=null;
export async function setLook(look,first){
 if(look===G.look&&!first||showing)return;showing=look;paused++;
 $('#load b').textContent=LOOKS[look].name;$('#load span').style.width='0';if(!R[look])$('#load').classList.add('on');
 try{
  const n=await makeR(look);await theme(look);r?.hide();G.look=look;r=n;localStorage.setItem('wendlight-look',look);
  document.body.className=look+(G.mode==='battle'?' battle':'');r.show();r.setScene();snd.setLook(look);refresh();remakers.slice().forEach(f=>f());
 }catch(e){console.error('look failed',look,e);$('#load b').textContent='This look could not load: '+e.message;await new Promise(z=>setTimeout(z,2500))}
 finally{$('#load').classList.remove('on');showing=null;paused--}
}
// panel picture: cut off the empty margin, then use it as a stretching frame
const themed={};
async function theme(look){const F=FILES[look];if(!themed[look]){const im=new Image();im.src=F['ui-panel'];await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height).data;let a=1e9,b=1e9,e=0,f=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>90){a=Math.min(a,x);b=Math.min(b,y);e=Math.max(e,x);f=Math.max(f,y)}
  const o=document.createElement('canvas');o.width=e-a+1;o.height=f-b+1;o.getContext('2d').drawImage(im,-a,-b);const ff=new FontFace('f-'+look,`url(${F.font})`);await ff.load();document.fonts.add(ff);themed[look]=o.toDataURL()}
 const s=document.documentElement.style;s.setProperty('--panel',`url(${themed[look]})`);s.setProperty('--slice',{harvest:22,gloam:30,outpost:16}[look]);s.setProperty('--font','f-'+look)}
// ---------- input
const held=new Set();let layers=[];const remakers=[];
const KEY={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Enter:'ok',Space:'ok',KeyZ:'ok',KeyE:'ok',Escape:'back',KeyX:'back',Backspace:'back'};
addEventListener('keydown',e=>{snd.unlock();if(e.code.startsWith('Digit')&&ORDER[+e.code[5]-1]){setLook(ORDER[+e.code[5]-1]);return}if(e.code==='KeyM'&&!e.repeat){toggleSound();return}
 const k=KEY[e.code];if(!k)return;e.preventDefault();if(showing)return;if(['up','down','left','right'].includes(k)){held.delete(k);held.add(k)}press(k,e.repeat)});
addEventListener('keyup',e=>held.delete(KEY[e.code]));addEventListener('blur',()=>held.clear());addEventListener('pointerdown',()=>snd.unlock());
function press(k,rep){const t=layers.at(-1);if(t){if(rep&&(k==='ok'||k==='back'))return;t(k);return}if(G.mode==='world'&&!G.busy&&!rep){if(k==='ok')interact();if(k==='back')mainMenu()}}
function toggleSound(){snd.setMuted(!snd.muted);$('#bSound').textContent=snd.muted?'Sound off':'Sound on'}
$('#bSound').onclick=e=>{toggleSound();e.target.blur()};$('#bMenu').onclick=e=>{e.target.blur();if(!layers.length&&G.mode==='world'&&!G.busy)mainMenu();else press('back')};
ORDER.forEach((l,i)=>{const b=document.createElement('button');b.textContent=`${i+1} ${LOOKS[l].name}`;b.title=LOOKS[l].tag;b.dataset.l=l;b.onclick=()=>{b.blur();setLook(l)};$('#looks').append(b)});
// ---------- windows
export const ui={auto:null}; // a self-play script can answer menus here
function layer(fn){layers.push(fn);path=null;return()=>{layers.splice(layers.indexOf(fn),1)}}
// a list of choices. o: {el, head, items:[{label,right,off,tip}], two, onSel, cancel}
export function menu(o){return new Promise(res=>{let sel=Math.max(0,o.start||0),btn=[];
 const draw=()=>{const items=o.items();o.el.innerHTML='';const h=document.createElement('div');h.className='ttl';h.innerHTML=o.head?.()||'';if(h.innerHTML)o.el.append(h);
  const m=document.createElement('div');m.className='menu'+(o.two?' two':'');btn=items.map((it,i)=>{const b=document.createElement('button');b.innerHTML=`<span>${it.label}</span><span>${it.right??''}</span>`;if(it.off)b.classList.add('off');b.onpointerenter=()=>{if(sel!==i){sel=i;mark()}};b.onclick=()=>{sel=i;mark();choose()};m.append(b);return b});o.el.append(m);const t=document.createElement('div');t.className='tip';o.el.append(t);sel=Math.min(sel,items.length-1);mark(1)};
 const mark=quiet=>{const it=o.items()[sel];btn.forEach((b,i)=>b.classList.toggle('sel',i===sel));btn[sel]?.scrollIntoView({block:'nearest'});o.el.querySelector('.tip').textContent=it?.tip||'';o.onSel?.(sel);if(!quiet)snd.sfx('move')};
 const done=v=>{off();remakers.splice(remakers.indexOf(draw),1);o.el.innerHTML='';o.onSel?.(-1);res(v)};
 const choose=()=>{const it=o.items()[sel];if(!it)return;if(it.off){snd.sfx('back');return}snd.sfx(it.sfx||'ok');if(it.stay){it.stay();draw();return}done(sel)};
 const off=layer(k=>{const n=o.items().length,c=o.two?2:1;if(k==='ok')choose();else if(k==='back'){if(o.cancel!==false){snd.sfx('back');done(-1)}}else{if(k==='up')sel=(sel-c+n)%n;if(k==='down')sel=(sel+c)%n;if(k==='left')sel=(sel-1+n)%n;if(k==='right')sel=(sel+1)%n;mark()}});
 remakers.push(draw);draw();if(ui.auto)ui.auto('menu',{choose:i=>{sel=i;choose()},cancel:()=>done(-1),items:o.items,tag:o.tag})})}
async function modal(html,items,o={}){const w=$('#modal'),p=document.createElement('div');const old=[...w.children];old.forEach(x=>x.style.display='none');p.className='panel';const t=document.createElement('div'),m=document.createElement('div');p.append(t,m);w.append(p);w.classList.add('on');if(o.title)w.classList.add('title');const paint=()=>{t.innerHTML=typeof html==='function'?html():html};paint();
 const v=await menu({el:m,items:()=>{paint();return items()},...o});p.remove();old.forEach(x=>x.style.display='');if(!old.length)w.classList.remove('on','title');return v}
export function talk(get){return new Promise(res=>{const b=$('#talk');let i=1,shown=0,timer;const set=()=>{const l=get();b.querySelector('b').textContent=l[0];const s=l[i]||'';clearInterval(timer);shown=0;timer=setInterval(()=>{shown+=2;b.querySelector('p').textContent=s.slice(0,shown);if(shown>=s.length)clearInterval(timer)},16)};
 const draw=()=>set();b.style.display='block';hint('');
 const next=()=>{const l=get();if(shown<(l[i]||'').length){shown=9999;clearInterval(timer);b.querySelector('p').textContent=l[i];return}snd.sfx('ok');if(++i>=l.length){off();b.onclick=null;clearInterval(timer);remakers.splice(remakers.indexOf(draw),1);b.style.display='none';res()}else set()};
 const off=layer(k=>{if(k==='ok'||k==='back')next()});b.onclick=next;remakers.push(draw);set();if(ui.auto)ui.auto('talk',{next:()=>{while(b.onclick)next()}})})}
const hint=t=>{const h=$('#hint');if(h.textContent!==t)h.textContent=t;h.style.display=t?'block':'none'};
const fade=async(on,cls='')=>{const f=$('#fade');f.className=(on?'on ':'')+cls;await wait(300)};
// ---------- the world
const M=()=>MAPS[G.map];
export function cell(x,y){const m=M();return y<0||x<0||y>=m.h||x>=m.w?'#':m.rows[y][x]}
const doorAt=(x,y)=>M().buildings.find(b=>b.door&&b.door[0]===x&&b.door[1]===y);
export const npcAt=(x,y)=>G.npcs.find(n=>n.x===x&&n.y===y&&!(n.id==='boss'&&G.flags.won)||(n.id==='boss'&&!G.flags.won&&(x===n.x||x===n.x+1)&&y===n.y));
export const objAt=(x,y)=>M().objs.find(o=>o.x===x&&o.y===y&&!o.open);
export function blocked(x,y){return SOLID.has(cell(x,y))||(!M().exits.some(e=>e.x===x&&e.y===y)&&M().buildings.some(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h))||!!objAt(x,y)||!!npcAt(x,y)}
const D={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};let path=null,after=null;
function setMap(k){G.map=k;G.npcs=MAPS[k].npcs.map(n=>({...n,fx:n.x,fy:n.y,hx:n.x,hy:n.y,next:G.T+2000}));path=null}
export function route(tx,ty,near){const key=(x,y)=>x+y*100,from=new Map([[key(G.x,G.y),null]]),qu=[[G.x,G.y]];const ok=(x,y)=>near?Math.abs(x-tx)+Math.abs(y-ty)===1:x===tx&&y===ty;
 while(qu.length){const[x,y]=qu.shift();if(ok(x,y)){const p=[];let c=[x,y];while(from.get(key(...c))){p.unshift(c);c=from.get(key(...c))}return p}
  for(const d of Object.values(D)){const n=[x+d[0],y+d[1]];if(from.has(key(...n))||(blocked(...n)))continue;if(M().exits.some(e=>e.x===n[0]&&e.y===n[1])&&!(n[0]===tx&&n[1]===ty))continue;from.set(key(...n),[x,y]);qu.push(n)}}return null}
export function goTo(x,y){
 // a click on a wall or roof means its door, a click on a head means the person below it
 const bl=M().buildings.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h);if(bl?.door&&!npcAt(x,y))[x,y]=bl.door;else if(bl?.k==='cave')[x,y]=[M().exits.at(-1).x,M().exits.at(-1).y];else if(!npcAt(x,y)&&!objAt(x,y)&&npcAt(x,y+1))y++;
 const use=doorAt(x,y)||npcAt(x,y)||objAt(x,y)||M().buildings.find(b=>b.k==='tower'&&x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h);
 if(use&&!doorAt(x,y)){let best=null;const tx=use.w?[use.x,use.x+1]:[x],ty=use.h?use.y+use.h-1:y;for(const X of tx){const p=route(X,ty,1);if(p&&(!best||p.length<best.p.length))best={p,X}}if(!best)return false;path=best.p;after=()=>{face(best.X,ty);interact()};if(!path.length){path=null;after()}return true}
 const b=doorAt(x,y);if(b){const p=route(x,y+1);if(!p)return false;path=p;after=()=>{G.dir='up';interact()};if(!p.length){path=null;after()}return true}
 path=route(x,y);after=null;return!!path}
const face=(x,y)=>{const a=x-G.x,b=y-G.y;G.dir=Math.abs(a)>Math.abs(b)?(a>0?'right':'left'):b>0?'down':'up'};
function onCanvas(e){if(G.mode!=='world'||layers.length||G.busy||showing)return;const t=r.pickTile(e.clientX,e.clientY);if(t)goTo(...t)}
$('#c2d').addEventListener('pointerdown',onCanvas);$('#c3d').addEventListener('pointerdown',onCanvas);
function step(dir){G.dir=dir;const x=G.x+D[dir][0],y=G.y+D[dir][1];if(dir==='up'&&doorAt(x,y)){interact();return}if(blocked(x,y)){path=null;return}G.ox=G.x;G.oy=G.y;G.x=x;G.y=y;G.moving=1;G.stepT=0}
async function arrive(){const e=M().exits.find(e=>e.x===G.x&&e.y===G.y);if(e){path=null;await travel(e.to,...e.at);return}
 if(M().rate&&!(q.has('peace'))){G.steps-=cell(G.x,G.y)===','?.55:1;if(G.steps<=0){path=null;G.steps=9+Math.random()*9;const g=GROUPS[G.map];let i=Math.random()*g.length|0;if(!G.flags.first){i=0;G.flags.first=1}await fight(g[i],G.map);return}}
 if(path&&!path.length){path=null;const a=after;after=null;a?.()}}
async function travel(to,x,y,dir){G.busy++;await fade(1);setMap(to);place(x,y,dir);G.steps=Math.max(G.steps,7);r.setScene();refresh();snd.music(MAPS[to].music);save();await fade(0);G.busy--}
const place=(x,y,d)=>{G.x=G.fx=x;G.y=G.fy=y;G.dir=d;G.moving=0};
function target(){const[x,y]=[G.x+D[G.dir][0],G.y+D[G.dir][1]];const d=G.dir==='up'&&doorAt(x,y),n=npcAt(x,y),o=objAt(x,y),t=M().buildings.find(b=>b.k==='tower'&&x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h);return{d,n,o,t}}
async function interact(){if(G.busy)return;const{d,n,o,t}=target();G.busy++;path=null;held.clear();try{
 if(n){n.d={up:'down',down:'up',left:'right',right:'left'}[G.dir];const id=n.id==='elder'&&G.flags.won?'elder2':n.id;await talk(()=>say2(id));if(n.id==='innkeep')await inn();else if(n.id==='shopkeep')await shop();else if(n.id==='boss')await fight(['boss'],'boss')}
 else if(d){if(d.k==='inn')await inn();else if(d.k==='shop')await shop();else await talk(()=>['','Locked. Nobody answers.'])}
 else if(o){if(o.k==='chest'){if(!G.flags[o.id]){G.flags[o.id]=1;snd.sfx('coin');G.inv[o.item]=(G.inv[o.item]||0)+o.n;r.opened?.(o);await talk(()=>['',`Found ${o.n} x ${L().items[o.item]}!`]);save()}else await talk(()=>['','Empty.'])}
  else if(o.k==='spring'){snd.sfx('heal');G.party.forEach(h=>{h.hp=h.maxHp;h.mp=h.maxMp});refresh();await talk(()=>['','A quiet light rests here. Everyone\'s HP and MP are full again.','Something very large is breathing in the next room.']);save()}
  else if(o.k==='stall')await shop()}
 else if(t)await talk(()=>['',G.flags.won?`${cap(L().light)} is back where it belongs.`:`This is where ${L().light} should be. It is dark and cold.`]);
 }finally{G.busy--}}
const cap=s=>s[0].toUpperCase()+s.slice(1);
async function inn(){const cost=10;for(;;){const v=await modal(()=>`<h2>${L().inn}</h2><p>A night's rest for the four of you: ${cost} ${L().cur}. You have ${G.gold}.</p>`,()=>[{label:'Rest',off:G.gold<cost,tip:G.gold<cost?'Not enough.':'Fills HP and MP and saves the game.'},{label:'Leave'}],{tag:'inn'});
 if(v!==0)return;G.gold-=cost;await fade(1);snd.music(null);snd.sfx('rest');G.party.forEach(h=>{h.hp=h.maxHp;h.mp=h.maxMp});await wait(1500);snd.music(M().music);refresh();save();await fade(0);await talk(()=>['','Everyone slept well. HP and MP are full. The game is saved.']);return}}
async function shop(){const ids=Object.keys(ITEMS);await modal(()=>`<h2>${L().shop}</h2><p>You have ${G.gold} ${L().cur}.</p>`,()=>[...ids.map(i=>({label:icon(i)+L().items[i]+` <small>(have ${G.inv[i]||0})</small>`,right:ITEMS[i].price,off:G.gold<ITEMS[i].price,tip:ITEMS[i].tip,sfx:'coin',stay:()=>{G.gold-=ITEMS[i].price;G.inv[i]=(G.inv[i]||0)+1;refresh();save()}})),{label:'Leave',sfx:'back'}],{tag:'shop'})}
const icon=i=>G.look==='harvest'?`<img src="${FILES.harvest[ITEMS[i].icon]}" style="height:1.3em;image-rendering:pixelated;vertical-align:-.25em;margin-right:.4em">`:'';
const bar=(v,m,c)=>`<span class="g ${c} ${v<m*.3?'low':''}"><em>${v}/${m}</em><s><i style="width:${v/m*100}%"></i></s></span>`;
const statusRow=(h,extra='')=>`<div class="row ${h.hp<=0?'down':''} ${G.battle&&G.active===h.key?'act':''}"><span>${h.name}<br><small>${L().jobs[h.id]}</small></span><span>Lv ${h.lv}</span>${bar(h.hp,h.maxHp,'')}${bar(h.mp,h.maxMp,'m')}</div>`+extra;
async function mainMenu(){G.busy++;snd.sfx('ok');try{for(;;){const v=await modal(()=>`<h2>${L()[G.map]}</h2>`+G.party.map(h=>statusRow(h,`<div class="row" style="display:block;padding-top:0"><small>Attack ${h.atk} &nbsp; Defense ${h.def} &nbsp; ${L().cmd.magic} ${h.mag} &nbsp; Speed ${h.spd} &nbsp; Next level ${xpFor(h.lv)-h.xp} exp</small></div>`)).join('')+`<p>${G.gold} ${L().cur}</p>`,()=>[{label:L().cmd.items},{label:'How to play'},{label:'Credits'},{label:'Back to title'},{label:'Close'}],{tag:'main'});
  if(v===0)await itemsMenu();else if(v===1)await how();else if(v===2)await credits();else if(v===3){save();location.search=location.search;return}else return}}finally{G.busy--}}
async function itemsMenu(){let start=0;for(;;){const ids=Object.keys(ITEMS);const v=await modal(()=>`<h2>${L().cmd.items}</h2>`,()=>ids.map(i=>({label:icon(i)+L().items[i],right:'x '+(G.inv[i]||0),off:!G.inv[i]||i==='feather',tip:ITEMS[i].tip})),{start});if(v<0)return;start=v;const id=ids[v];
 const w=await modal(()=>`<h2>${L().items[id]}</h2><p>Who gets it?</p>`,()=>G.party.map(h=>({label:h.name,right:id==='ether'?`${h.mp}/${h.maxMp} MP`:`${h.hp}/${h.maxHp} HP`,off:id==='ether'?h.mp>=h.maxMp:h.hp>=h.maxHp})));if(w>=0){G.inv[id]--;useItem(id,G.party[w]);snd.sfx(ITEMS[id].sfx);refresh();save()}}}
const how=()=>modal('<h2>How to play</h2><p>Walk: arrow keys or WASD, or click where you want to go.</p><p>Talk, open, choose: Enter, Space or a click. Back or menu: Esc.</p><p>Change the look any time: 1, 2, 3 or the buttons at the top.</p><p>Fights start by themselves outside the town. Paths are safer. Monsters have a weakness, and someone in town knows it.</p><p>When the boss gathers power, defend.</p>',()=>[{label:'Close'}]);
async function credits(){const t=await fetch('credits.md').then(x=>x.text()).catch(()=>''),by={};for(const l of t.split('\n')){const c=l.split('|').map(x=>x.trim());if(c.length<7||!c[1].includes('/'))continue;const[look,slot]=[c[1].split('/')[0],c[1].split('/').at(-1)];const k=`${c[4]}  (${c[5]})`;(by[k]??={s:new Set(),n:[]}).n.push(c[3]);by[k].s.add((/https?:\/\/[^\s|]+/.exec(c[6])||[''])[0].split('/').slice(0,3).join('/'))}
 const esc=x=>x.replace(/[<&]/g,c=>({'<':'&lt;','&':'&amp;'}[c])),h=Object.entries(by).sort((a,b)=>b[1].n.length-a[1].n.length).map(([k,v])=>`<p><b>${esc(k)}</b><br>${esc([...new Set(v.n)].join(', '))}<br>${esc([...v.s].filter(Boolean).join(', '))}</p>`).join('')||'The credits file could not be read. It is ASSET_CREDITS.md in the game folder.';
 await modal(()=>`<h2>Credits</h2><p>All art, music and sound come from free libraries. Town music in ${LOOKS.gloam.name}: "Fantasy Night" by Amacnaughton (CC-BY 4.0).</p><div class="cred">${h}</div>`,()=>[{label:'Close'}])}
export function save(){localStorage.setItem(SAVE,JSON.stringify({map:G.map,x:G.x,y:G.y,dir:G.dir,party:G.party,inv:G.inv,gold:G.gold,flags:G.flags}))}
export function refresh(){document.querySelectorAll('#looks button').forEach(b=>b.classList.toggle('on',b.dataset.l===G.look));document.body.classList.toggle('battle',G.mode==='battle');$('#place').style.display=G.mode==='world'?'block':'none';$('#place').innerHTML=`<b>${L()[G.map]}</b><span>${G.gold} ${L().cur}</span>`;$('#bMenu').style.display=G.mode==='world'?'':'none';if(G.battle){$('#party').innerHTML=G.party.map(h=>statusRow(h)).join('')}tags()}
function tags(){const t=$('#tags');t.innerHTML='';G.tags=[];if(G.mode==='world'&&G.map==='town')for(const b of M().buildings)if(b.label){const s=document.createElement('span');s.textContent=L()[b.label];t.append(s);G.tags.push([s,b])}}
// ---------- fights
const foeName=f=>L().foes[f.kind]+f.letter,nameOf=a=>a.foe?foeName(a):a.name;
function banner(t){const b=$('#banner');b.textContent=t||'';b.style.display=t?'block':'none'}
function pop(key,text,cls){const p=r.anchor(key);if(!p)return;const b=document.createElement('b');b.textContent=text;b.className=cls;b.style.left=p.x+(Math.random()-.5)*p.w*.35+'px';b.style.top=p.y+p.h*.25+'px';$('#pops').append(b);setTimeout(()=>b.remove(),1300)}
let hands=[];function point(keys){hands=keys||[];$('#hand').innerHTML=hands.map(()=>'<i></i>').join('');$('#hand').classList.toggle('on',!!hands.length)}
export async function fight(group,area){
 G.busy++;held.clear();snd.sfx(group[0]==='boss'?'foe':'swing');snd.music(group[0]==='boss'?'boss':'battle');$('#fade').className='on flash';await wait(130);$('#fade').className='';await wait(120);await fade(1);
 const B=new Battle(G.party,G.inv,group,area);G.battle=B;G.mode='battle';G.active=null;r.setScene();refresh();$('#cmd').innerHTML='';hint('');await fade(0);
 snd.sfx('foe');banner(group[0]==='boss'?L().foes.boss:'Monsters appear!');await wait(1000);banner('');
 while(!B.over()&&!B.fled){const a=B.next();G.active=a.key;refresh();if(a.foe)await foeTurn(B,a);else await heroTurn(B,a);G.active=null;refresh()}
 const end=B.fled?'fled':B.over();
 if(end==='win')await victory(B);else if(end==='lose')await defeat();else{banner('You got away!');await wait(900);banner('')}
 await fade(1);G.battle=null;G.mode='world';if(end==='lose'){G.gold=Math.floor(G.gold/2);G.party.forEach(h=>{h.hp=h.maxHp;h.mp=h.maxMp});setMap('town');place(4,6,'down')}
 if(end==='fled')G.party.forEach(h=>{if(h.hp<=0)h.hp=1});
 const won=end==='win'&&B.boss;if(won){G.flags.won=1;setMap('town');place(10,6,'up');G.npcs.find(n=>n.id==='elder').x=11;G.npcs.find(n=>n.id==='elder').fx=11}
 r.setScene();refresh();$('#cmd').innerHTML='';snd.music(won?'win':M().music);save();await fade(0);
 if(end==='lose')await talk(()=>['','You wake up at the '+L().inn+'. Someone carried you home. Half your '+L().cur+' is gone.']);
 if(won)await ending();G.busy--}
async function heroTurn(B,h){const c=$('#cmd');r.lunge(h.key,'step');let start=0,act=null;const cm=L;
 while(!act){const keys=['attack','magic','items','defend','run'];
  const v=await menu({el:c,two:1,start,cancel:false,tag:'cmd',head:()=>`<span>${h.name}, ${cm().jobs[h.id]}</span>`,items:()=>keys.map(k=>({label:cm().cmd[k],off:k==='run'&&B.boss,tip:{attack:'Strike one enemy.',magic:'Use a skill. Costs MP.',items:'Use something from the bag.',defend:'Take less damage until your next turn.',run:B.boss?'No way out.':'Try to get away.'}[k]}))});start=v;const k=keys[v];
  if(k==='defend')act={cmd:'defend'};else if(k==='run')act={cmd:'run'};
  else if(k==='attack'){const t=await aim(B,'foe');if(t)act={cmd:'attack',target:t}}
  else if(k==='magic'){let s2=0;for(;;){const ids=skillsOf(h);const i=await menu({el:c,two:ids.length>3,start:s2,tag:'skill',head:()=>`<span>${cm().cmd.magic}</span><span>MP ${h.mp}</span>`,items:()=>ids.map(id=>({label:cm().skills[id],right:SKILLS[id].mp,off:h.mp<SKILLS[id].mp,tip:h.mp<SKILLS[id].mp?cm().noMp:SKILLS[id].tip}))});if(i<0)break;s2=i;const id=ids[i],to=SKILLS[id].to,t=await aim(B,to);if(t){act={cmd:'skill',id,target:t==='all'?undefined:t};break}}}
  else if(k==='items'){for(;;){const ids=Object.keys(ITEMS);const i=await menu({el:c,tag:'item',head:()=>`<span>${cm().cmd.items}</span>`,items:()=>ids.map(id=>({label:icon(id)+cm().items[id],right:'x '+(B.inv[id]||0),off:!B.inv[id]||(ITEMS[id].revive&&!B.targets('fallen').length),tip:ITEMS[id].tip}))});if(i<0)break;const t=await aim(B,ITEMS[ids[i]].to);if(t){act={cmd:'item',id:ids[i],target:t};break}}}}
 c.innerHTML='';await play(B,B.act(h,act),h)}
async function aim(B,to){const all=to==='foes'||to==='allies',ts=B.targets(to);const hot=$('#hot');hot.innerHTML='';let api=null;const map=ts.map(t=>{const d=document.createElement('div');d.dataset.k=t.key;hot.append(d);return d});G.hot=map;
 const p=menu({el:$('#cmd'),two:!all&&ts.length>3,tag:'aim',head:()=>'<span>Choose a target</span>',items:()=>all?[{label:to==='foes'?'Every enemy':'The whole party'}]:ts.map(t=>({label:nameOf(t),right:t.foe?'':`${t.hp}/${t.maxHp}`})),onSel:i=>{point(i<0?[]:all?ts.map(t=>t.key):[ts[i].key])}});
 const btn=()=>$('#cmd').querySelectorAll('.menu button');map.forEach((d,i)=>{d.onpointerenter=()=>btn()[all?0:i]?.onpointerenter?.();d.onclick=()=>btn()[all?0:i]?.onclick()});
 const v=await p;hot.innerHTML='';G.hot=null;point([]);return v<0?null:all?'all':ts[v].key}
async function foeTurn(B,f){const c=B.foeTurn(f);await wait(260);if(c.cmd==='charge'){r.anim(f.key,'charge');snd.sfx('foe');r.fx('ring',[f.key]);banner(foeName(f)+' is gathering power!');await wait(1300);banner('');return}await play(B,B.act(f,c),f)}
async function play(B,ev,a){let banned=0;for(let i=0;i<ev.length;i++){const e=ev[i];
 if(e.type==='defend'){r.anim(a.key,'defend');pop(a.key,L().cmd.defend,'txt');snd.sfx('ok');await wait(450)}
 else if(e.type==='run'){banner(e.ok?'':'No way through!');if(e.ok){snd.sfx('back');G.party.forEach(h=>h.hp>0&&r.lunge(h.key,'flee'))}await wait(800);banner('')}
 else if(e.type==='item'){banner(L().items[e.id]);banned=1;r.anim(a.key,'item');await wait(420);snd.sfx(e.sfx);r.fx(e.fx,e.to);await wait(330)}
 else if(e.type==='strike'){if(e.skill){banner(L().skills[e.skill]);banned=1}const ranged=!a.foe&&r.ranged?.(a.id);if(!ranged)r.lunge(a.key,e.to[0]);await wait(ranged?120:320);r.anim(a.key,'attack');await wait(r.hitDelay?.(a)??260);snd.sfx(e.sfx||'swing');r.fx(e.fx,e.to);await wait(110)}
 else if(e.type==='cast'){if(e.skill){banner(L().skills[e.skill]);banned=1}r.anim(a.key,'cast');snd.sfx(a.foe?'foe':'ok',.6);await wait(620);snd.sfx(e.sfx);r.fx(e.fx,e.to);await wait(430)}
 else if(e.type==='dmg'){const t=B.by(e.to);pop(e.to,e.n,e.crit||e.weak?'crit':'');if(e.crit)pop(e.to,'Critical!','txt');else if(e.weak)setTimeout(()=>pop(e.to,'Weak!','txt'),160);
   r.anim(e.to,e.down?'fall':'hit');r.shake?.(e.crit||a.kind==='boss'?1:.4);snd.sfx(e.down?'die':'hit');refresh();const more=ev[i+1]?.type==='dmg'&&ev[i+1].to!==e.to;await wait(more?90:e.down?620:420)}
 else if(e.type==='heal'||e.type==='mp'){if(e.n||ev.length<3)pop(e.to,'+'+e.n+(e.type==='mp'?' MP':''),e.type==='mp'?'mp':'good');refresh();await wait(ev[i+1]?90:520)}
 else if(e.type==='rise'){r.anim(e.to,'rise');pop(e.to,'+'+e.n,'good');refresh();await wait(700)}
 else if(e.type==='note'){e.to.forEach(k=>{r.anim(k,'defend');pop(k,e.text,'txt')});await wait(600)}
 else if(e.type==='steal'){snd.sfx('coin');banner(e.gold?`Took ${e.gold} ${L().cur}!`:`Took ${L().items[e.item]}!`);await wait(900)}
 else if(e.type==='msg'){banner(e.text);await wait(800)}}
 if(banned){await wait(160);banner('')}r.lunge(a.key,null);await wait(230);if(a.hp>0&&!a.guard)r.anim(a.key,'idle')}
async function victory(B){snd.music('win');G.party.forEach(h=>h.hp>0&&r.anim(h.key,'win'));const w=B.rewards();G.gold+=w.gold;w.ups.length&&setTimeout(()=>snd.sfx('level'),700);await wait(800);refresh();
 await modal(()=>`<h2>Victory</h2><p>${w.xp} experience &nbsp; ${w.gold} ${L().cur}</p>`+[...w.drops].map(d=>`<p>Found: ${L().items[d]}</p>`).join('')+w.ups.map(u=>{const h=G.party.find(p=>p.id===u.id);return`<p><b style="color:var(--hot);font-weight:400">${u.name} reached level ${u.lv}!</b> HP +${h.maxHp-u.from.maxHp}, MP +${h.maxMp-u.from.maxMp}, attack +${h.atk-u.from.atk}, defense +${h.def-u.from.def}${u.learned.map(s=>`<br>Learned ${L().skills[s]}!`).join('')}</p>`}).join(''),()=>[{label:'Continue'}],{cancel:false,tag:'win'})}
async function defeat(){snd.music(null);snd.sfx('die');banner('The party has fallen...');await wait(2200);banner('')}
async function ending(){r.lightUp?.();snd.sfx('level');await wait(900);await talk(()=>['',`${cap(L().light)} is home again. The dark steps back from ${L().town}.`]);await talk(()=>say2('elder2'));
 const v=await modal(()=>`<div class="c"><h1>The End</h1><p>${L().town} sleeps safely tonight.</p><p>Bram, Odile, Wren and Pip: level ${G.party.map(p=>p.lv).join(', ')}</p></div>`,()=>[{label:'Keep walking around'},{label:'Credits'}],{cancel:false,tag:'end'});if(v===1)await credits();snd.music(M().music)}
// ---------- main loop
let last=performance.now();
function frame(now){const real=Math.max(0,Math.min(.05,(now-last)/1000));last=now;if(!paused&&r){const dt=real*G.speed;G.T+=dt*1000;for(let i=waits.length;i--;)if(waits[i][0]<=G.T)waits.splice(i,1)[0][1]();
  if(G.mode==='world')world(dt);if(!frame.quiet)try{r.frame(dt)}catch(e){if(!frame.err)console.error(e);frame.err=e}overlay()}if(!frame.outside)requestAnimationFrame(frame)}
function world(dt){
 if(G.moving){G.stepT+=dt/.19;const k=Math.min(1,G.stepT);G.fx=G.ox+(G.x-G.ox)*k;G.fy=G.oy+(G.y-G.oy)*k;if(k>=1){G.moving=0;arrive()}}
 if(!G.moving&&!G.busy&&!layers.length){const d=[...held].filter(k=>D[k]).at(-1);if(d){path=null;after=null;step(d)}else if(path&&path.length){const n=path.shift();const dir=Object.keys(D).find(k=>D[k][0]===n[0]-G.x&&D[k][1]===n[1]-G.y);if(dir)step(dir);else path=null}}
 G.walk=G.moving;
 for(const n of G.npcs){if(n.roam&&!n.mv&&G.T>n.next&&!G.busy){n.next=G.T+1200+Math.random()*2600;const k=Object.keys(D)[Math.random()*4|0],x=n.x+D[k][0],y=n.y+D[k][1];n.d=k;if(!blocked(x,y)&&!(x===G.x&&y===G.y)&&Math.abs(x-n.hx)+Math.abs(y-n.hy)<4&&!M().exits.some(e=>e.x===x&&e.y===y)){n.ox=n.x;n.oy=n.y;n.x=x;n.y=y;n.mv=1;n.t=0}}
  if(n.mv){n.t+=dt/.34;const k=Math.min(1,n.t);n.fx=n.ox+(n.x-n.ox)*k;n.fy=n.oy+(n.y-n.oy)*k;if(k>=1)n.mv=0}}
 if(!G.busy&&!layers.length&&!G.moving){const t=target();hint(t.n?'Enter: talk':t.o&&['chest','spring','stall'].includes(t.o.k)?'Enter: '+{chest:G.flags[t.o.id]?'look':'open',spring:'rest',stall:'shop'}[t.o.k]:t.t?'Enter: look':'')}else hint('')}
function overlay(){for(const[s,b]of G.tags||[]){const p=r.worldPoint(b.x+(b.k==='inn'||b.k==='shop'?1.5:b.w/2),b.y,1);s.style.left=p.x+'px';s.style.top=p.y+'px';s.style.display=G.mode==='world'&&p.x>0&&p.x<innerWidth&&p.y>20?'':'none'}
 if(hands.length){const els=$('#hand').children;hands.forEach((k,i)=>{const p=r.anchor(k);if(p&&els[i]){els[i].style.left=p.x+'px';els[i].style.top=Math.max(p.y,34)+'px'}})}
 if(G.hot)for(const d of G.hot){const p=r.anchor(d.dataset.k);if(p){d.style.left=p.x+'px';d.style.top=p.y+p.h/2+'px';d.style.width=Math.max(50,p.w)+'px';d.style.height=Math.max(50,p.h)+'px'}}}
// ---------- start
async function title(){G.mode='title';setMap('town');place(11,8,'down');r.setScene();refresh();snd.music('town');const has=localStorage.getItem(SAVE);
 for(;;){const v=await modal(()=>`<h1>Wendlight</h1><p class="c">${L().tag}</p>`,()=>[{label:'New game'},{label:'Continue',off:!has},{label:'How to play'},{label:'Credits'}],{cancel:false,title:1,start:has?1:0,tag:'title'});
  if(v===2){await how();continue}if(v===3){await credits();continue}
  if(v===1){try{const s=JSON.parse(has);for(const k of['party','inv','gold','flags'])G[k]=s[k];setMap(s.map);place(s.x,s.y,s.dir)}catch(e){console.error('save unreadable',e);continue}}
  else{setMap('town');place(...MAPS.town.start,'down')}
  await fade(1);G.mode='world';r.setScene();refresh();snd.music(M().music);await fade(0);
  if(v===0)await talk(()=>['',`${cap(L().light)} has gone out, and ${L().town} is afraid of the dark.`,'Four friends have come to help: Bram, Odile, Wren and Pip.',`Talk to ${say2('elder')[0]} in the square.`]);return}}
window.W={G,ui,frame,fight,goTo,setLook,route,snd,travel,menu,get r(){return r},wait,save,get layers(){return layers.length}};
requestAnimationFrame(frame);
await setLook(G.look,true);
if(q.has('auto'))await import('./auto.js');
title();
// get the other looks ready in the background, one after the other
for(const l of ORDER)if(!R[l]&&!q.has('one')){try{await makeR(l)}catch(e){console.error('background load',l,e);delete loading[l]}}
