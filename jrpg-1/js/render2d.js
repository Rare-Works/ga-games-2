// Harvest look: 16 pixel tiles on a small canvas, blown up without blur.
import {FILES} from './files.js'; import {MAPS} from './data.js';
let cell=null;const F=FILES.harvest,DIR={down:0,up:1,left:2,right:3},rg=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
// sheets: columns, rows, and which pictures make each move
const SH={
 'hero-knight':{c:6,r:5,idle:[rg(1,6),7],attack:[rg(8,13),13],cast:[rg(15,22),11],item:[rg(15,22),11],defend:[[15,16,17,18],9,1],hit:[[23,24,25],9],hd:170},
 'hero-black':{c:6,r:6,idle:[rg(1,6),6],attack:[[10,11,12,13,13,14],12],cast:[rg(16,31),16],item:[rg(16,22),10],defend:[[33,34],4,1],hit:[[34,35,36],9],hd:110,map:{ff3f44:'6f63f2','6e2538':'2f2a78'}},
 'hero-white':{c:6,r:7,idle:[rg(1,8),8],attack:[rg(9,18),17],cast:[[...rg(24,35),36,37,38,39,40],17],item:[rg(24,35),12],defend:[[19,20],6,1],hit:[[20,21,22,23],10],hd:240,map:{ff4446:'f6f7ff','862627':'9aa9cf','6e2538':'6d7ba6'}},
 'hero-thief':{c:8,r:6,idle:[rg(1,8),8],attack:[[9,10,11,12,13,15,16,17,18],16],cast:[rg(20,34),16],item:[rg(20,28),11],defend:[[19,20],5,1],hit:[[44,45,46],9],hd:380,ranged:1},
 'foe-a':{c:5,r:5,idle:[rg(1,5),7],attack:[[6,7,8,9,12,13,17,18,19,20],16],cast:[rg(6,15),13],hit:[[23,24],7],hd:330},
 'foe-b':{c:5,r:7,idle:[rg(1,9),10],attack:[rg(10,20),18],cast:[rg(22,29),12],hit:[[31,32,33],9],hd:380},
 'foe-c':{c:5,r:4,idle:[rg(1,6),8],attack:[[7,8,9,10,11,12],12],cast:[[13,14,15,16,17],9],hit:[[18,19],7],hd:170},
 'boss':{c:5,r:5,idle:[rg(1,6),6],attack:[rg(7,12),11],cast:[rg(13,20),10],charge:[[13,14,15],5,1],hit:[[21,22],7],hd:260}};
const FX={fire:4,boom:6,ice:5,bolt:6,heal:7,holy:6,slash:5,cut:6,claw:4,smoke:5};
const img=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error('picture '+src));i.src=src});
const hex=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));
function swap(im,map){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height),p=d.data,m=Object.entries(map).map(([a,b])=>[hex(a),hex(b)]);for(let i=0;i<p.length;i+=4)for(const[a,b]of m)if(Math.abs(p[i]-a[0])+Math.abs(p[i+1]-a[1])+Math.abs(p[i+2]-a[2])<14){p[i]=b[0];p[i+1]=b[1];p[i+2]=b[2];break}g.putImageData(d,0,0);return c}
function solid(im){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);return c}
export default class{
 constructor(look,G){cell=(x,y)=>{const m=MAPS[G.map];return x<0||y<0||x>=m.w||y>=m.h?'#':m.rows[y][x]};this.G=G;this.c=document.querySelector('#c2d');this.g=this.c.getContext('2d');this.im={};this.fxs=[];this.act={};this.sh=0;this.t=0}
 async load(p){const names=Object.keys(F).filter(k=>/^(hero|foe|boss|bg|fx|walk|icon-chest|tiles)/.test(k));let n=0;await Promise.all(names.map(async k=>{let i=await img(F[k]);if(SH[k]?.map)i=swap(i,SH[k].map);this.im[k]=i;p(++n/names.length)}));
  for(const k in SH){const s=SH[k],i=this.im[k];s.w=i.width/s.c;s.h=i.height/s.r;const c=document.createElement('canvas');c.width=s.w;c.height=s.h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0,s.w,s.h,0,0,s.w,s.h);const d=g.getImageData(0,0,c.width,c.height).data;let a=1e9,b=1e9,e=0,f=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>50){a=Math.min(a,x);e=Math.max(e,x);b=Math.min(b,y);f=Math.max(f,y)}s.box=[a,b,e,f+1];s.white=solid(i)}}
 show(){this.c.style.display='block'}hide(){this.c.style.display='none'}
 setScene(){this.act={};this.fxs=[];this.ground=null;const B=this.G.battle;if(B){for(const a of B.all){this.act[a.key]={name:a.hp>0?'idle':'down',t:0,x:null,off:Math.random()*2,gone:a.foe&&a.hp<=0?1:0}}if(this.G.active)this.lunge(this.G.active,'step')}else this.paint()}
 size(sc){const w=Math.ceil(innerWidth/sc),h=Math.ceil(innerHeight/sc);if(this.c.width!==w||this.c.height!==h){this.c.width=w;this.c.height=h}this.S=sc;this.c.style.width=w*sc+'px';this.c.style.height=h*sc+'px';this.g.imageSmoothingEnabled=false}
 tile(g,n,x,y,w=1,h=1){n--;g.drawImage(this.im.tiles,n%28*16,(n/28|0)*16,w*16,h*16,Math.round(x),Math.round(y),w*16,h*16)}
 // quarter tiles pick the right edge from a 3x3 block whose top left tile is n
 auto(g,n,x,y,is){for(let qy=0;qy<2;qy++)for(let qx=0;qx<2;qx++){const h=is(x+(qx?1:-1),y),v=is(x,y+(qy?1:-1));const tx=h?1:qx*2,ty=v?1:qy*2;const k=n-1+tx+ty*28;g.drawImage(this.im.tiles,k%28*16+qx*8,(k/28|0)*16+qy*8,8,8,x*16+qx*8,y*16+qy*8,8,8)}}
 paint(){const G=this.G,m=MAPS[G.map],c=document.createElement('canvas');c.width=m.w*16;c.height=m.h*16;const g=c.getContext('2d');g.imageSmoothingEnabled=false;let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;this.sp=[];const add=(y,f)=>this.sp.push({y,f});
  const is=ch=>(x,y)=>{const X=Math.max(0,Math.min(m.w-1,x)),Y=Math.max(0,Math.min(m.h-1,y));return cell(X,Y)===ch};const path=is(','),wat=is('W'),wall=(x,y)=>cell(x,y)==='#';
  for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){const ch=cell(x,y),X=x*16,Y=y*16;
   if(G.map==='cave'){
    if(ch==='#'){g.fillStyle='#000';g.fillRect(X,Y,16,16);const N=!wall(x,y-1),S=!wall(x,y+1),W=!wall(x-1,y),E=!wall(x+1,y);const d=(a,b)=>!wall(x+a,y+b);
     let t=0;if(S)t=856;else if(N)t=E?969:W?971:968;else if(E)t=883;else if(W)t=888;else if(d(1,1))t=855;else if(d(-1,1))t=860;else if(d(1,-1))t=967;else if(d(-1,-1))t=972;if(t)this.tile(g,t,X,Y)}
    else{this.tile(g,913,X,Y);if(!wall(x,y)&&wall(x,y-1)){g.fillStyle='#2a183855';g.fillRect(X,Y,16,5)}}
    continue}
   const field=G.map==='field';
   if(field)g.drawImage(this.im.tiles,18*16+5,10*16+5,4,4,X,Y,16,16);else this.tile(g,331,X,Y);
   if(field){if(rnd()<.07)this.tile(g,[340,396,452,141,430][rnd()*5|0],X,Y)}else if(ch==='.'&&rnd()<.1)this.tile(g,[225,141,226,227,424,425][rnd()*6|0],X,Y);
   if(ch===','){if(field)this.auto(g,357,x,y,path);else this.auto(g,441,x,y,path)}
   if(ch==='W')this.auto(g,216,x,y,wat);
   if(ch==='T'){const n=field?287:(rnd()<.75?281:287);const jx=((rnd()*5)|0)-2;add(Y+15,g=>this.tile(g,n,X-8+jx,Y-16,2,2))}
   if(ch==='R')add(Y+15,g=>this.tile(g,293,X-8,Y-16,2,2));
   if(ch==='f')add(Y+14,g=>this.tile(g,51,X,Y));
   if(ch==='p')add(Y+14,g=>this.tile(g,424,X,Y))}
  for(const b of m.buildings){const X=b.x*16,Y=b.y*16,B=Y+b.h*16-2;
   if(b.k==='tower')add(B,g=>{const on=G.flags.won;if(on){g.save();g.globalAlpha=.16+.06*Math.sin(this.t*3);g.fillStyle='#c8f4ff';for(const r of[34,25,16]){g.beginPath();g.arc(X+16,Y+30,r,0,7);g.fill()}g.restore()}this.tile(g,on?83:27,X,Y+16,2,1);this.tile(g,on?111:55,X,Y+32,2,1)});
   else if(b.k==='cave')add(Y,g=>{const cx=b.x*16+32;this.tile(g,293,cx-14,Y+16,2,2);this.tile(g,293,cx+14,Y+16,2,2);this.tile(g,90,cx,Y+48,2,1);for(let i=0;i<5;i++)this.tile(g,295,cx-32+i*16,Y+18+(i%2)*3,2,2)});
   else{const n={inn:1,shop:13,a:5,b:9}[b.k];add(B,g=>this.tile(g,n,X,Y,4,3))}}
  for(const o of m.objs){const X=o.x*16,Y=o.y*16,one=(n,w=1,h=1)=>add(Y+15,g=>this.tile(g,n,X-(w-1)*8,Y-(h-1)*16,w,h));
   if(o.k==='chest')add(Y+14,g=>{g.save();if(G.flags[o.id])g.globalAlpha=.45;g.drawImage(this.im['icon-chest'],0,0,16,16,X,Y,16,16);g.restore()});
   else if(o.k==='gate')add(Y-2,g=>this.tile(g,85,X-24,Y-30,3,2));
   else if(o.k==='torch'||o.k==='lamp')add(Y+15,g=>{this.tile(g,o.k==='lamp'?116:345,X,Y);});
   else if(o.k==='spring')add(Y+15,g=>{g.save();g.globalAlpha=.35+.15*Math.sin(this.t*3);g.fillStyle='#8fd8ff';g.beginPath();g.arc(X+8,Y+8,15,0,7);g.fill();g.restore();this.tile(g,343,X,Y)});
   else one({well:200,stall:180,propA:98,propB:173,propC:G.map==='cave'?373:424}[o.k])}
  this.ground=c}
 walker(g,k,x,y,d,mv,ph=0){const i=this.im[k]||this.im['walk-kid'],f=mv?(Math.floor(this.t*8+ph)%4):0;g.fillStyle='#0004';g.fillRect(Math.round(x)+3,Math.round(y)+13,10,3);g.drawImage(i,DIR[d]*16,f*16,16,16,Math.round(x),Math.round(y)-2,16,16)}
 frame(dt){this.t+=dt;this.G.battle?this.battle(dt):this.world()}
 world(){const G=this.G,g=this.g,m=MAPS[G.map];this.size(Math.max(2,Math.round(innerHeight/225)));if(!this.ground)return;const w=this.c.width,h=this.c.height,mw=m.w*16,mh=m.h*16;
  const cl=(v,a,b)=>a>b?(a+b)/2:Math.max(a,Math.min(b,v));const cx=this.cx=Math.round(cl(G.fx*16+8-w/2,0,mw-w)),cy=this.cy=Math.round(cl(G.fy*16+8-h/2,0,mh-h));
  g.setTransform(1,0,0,1,0,0);g.fillStyle={town:'#2f7d2e',field:'#ffa95a',cave:'#000'}[G.map];g.fillRect(0,0,w,h);g.translate(-cx,-cy);g.drawImage(this.ground,0,0);
  const l=[...this.sp];l.push({y:G.fy*16+14,f:g=>this.walker(g,'walk-hero',G.fx*16,G.fy*16,G.dir,G.moving)});
  for(const n of G.npcs){if(n.id==='boss'){if(!G.flags.won)l.push({y:n.y*16+15,f:g=>{const s=SH.boss,f=(this.t*5|0)%6;g.drawImage(this.im.boss,f%5*s.w,(f/5|0)*s.h,s.w,s.h,n.x*16+16-s.w*.25,n.y*16+16-s.h*.5+2,s.w*.5,s.h*.5)}});continue}
   l.push({y:n.fy*16+14,f:g=>this.walker(g,{elder:'walk-elder',innkeep:'walk-inn',shopkeep:'walk-shop',kid:'walk-kid',guard:'walk-guard'}[n.id],n.fx*16,n.fy*16,n.d,n.mv)})}
  l.sort((a,b)=>a.y-b.y).forEach(s=>s.f(g));
  if(m.dark){g.setTransform(1,0,0,1,0,0);const X=G.fx*16+8-cx,Y=G.fy*16+8-cy,q=g.createRadialGradient(X,Y,30,X,Y,150);q.addColorStop(0,'#0a042000');q.addColorStop(1,'#0a0420c8');g.fillStyle=q;g.fillRect(0,0,w,h)}}
 pickTile(x,y){return[Math.floor((x/this.S+this.cx)/16),Math.floor((y/this.S+this.cy)/16)]}
 worldPoint(x,y,up=0){return{x:(x*16+8-this.cx)*this.S,y:(y*16-this.cy-up*2)*this.S}}
 // ---- fights
 home(a){const B=this.G.battle,w=this.c.width,h=this.c.height,top=h*.34,bot=h-(document.querySelector('#fight').offsetHeight||innerHeight*.3)/this.S-4;
  if(!a.foe){const i=B.heroes.indexOf(a),k=(i+.6)/4;return{x:w*(.665+.06*i),y:top+(bot-top)*(.22+.78*k)}}
  if(a.kind==='boss')return{x:w*.25,y:top+(bot-top)*.8};const n=B.foes.length,i=B.foes.indexOf(a),k=n===1?.6:i/(n-1);return{x:w*(n===3?[.3,.13,.31][i]:[.27,.17][i]??.22),y:top+(bot-top)*(.34+.6*k)}}
 pos(a){const s=this.act[a.key],h=this.home(a);if(s.x===null){s.x=0;s.y=0;s.tx=0;s.ty=0}return{x:h.x+s.x*this.c.width,y:h.y+s.y*this.c.height}}
 anim(key,name){const s=this.act[key];if(!s)return;if(name==='rise'){s.name='idle';s.t=0;s.rise=1;return}if(s.name==='down'&&name!=='idle')return;s.name=name==='fall'?'fall':name;s.t=0;if(name==='hit'||name==='fall')s.flash=.16}
 lunge(key,to){const B=this.G.battle,s=this.act[key];if(!s||!B)return;const a=B.by(key),dir=a.foe?1:-1;if(s.x===null){s.x=0;s.y=0}if(to==='flee'){s.tx=.6;s.ty=0;s.flip=1;return}if(!to){s.tx=0;s.ty=0;return}if(to==='step'){s.tx=dir*.035;s.ty=0;return}const t=B.by(to),A=this.home(a),T=this.home(t),near=(this.half(a)+this.half(t))*.8;s.tx=(T.x-dir*near-A.x)/this.c.width;s.ty=(T.y+1-A.y)/this.c.height}
 half(a){const s=SH[a.foe?a.kind==='boss'?'boss':'foe-'+a.kind:'hero-'+a.id];return(s.box[2]-s.box[0])/2}
 ranged(id){return SH['hero-'+id]?.ranged}hitDelay(a){return SH[a.foe?a.kind==='boss'?'boss':'foe-'+a.kind:'hero-'+a.id].hd}
 fx(kind,keys){keys.forEach((k,i)=>this.fxs.push({kind,k,t:-i*.07}))}
 shake(v){this.sh=Math.max(this.sh,v*5)}
 lightUp(){}opened(){}
 anchor(key){const B=this.G.battle,a=B?.by(key);if(!a||!this.act[key])return null;const p=this.pos(a),s=SH[a.foe?a.kind==='boss'?'boss':'foe-'+a.kind:'hero-'+a.id],h=s.box[3]-s.box[1];return{x:p.x*this.S,y:(p.y-h)*this.S,w:(s.box[2]-s.box[0])*this.S,h:h*this.S}}
 battle(dt){const G=this.G,B=G.battle,g=this.g;this.size(Math.max(1,Math.round(innerHeight/430*2)/2));const w=this.c.width,h=this.c.height;g.setTransform(1,0,0,1,0,0);const bg=this.im[B.area==='boss'?'bg-boss':B.area==='cave'?'bg-cave':'bg-field'],k=Math.max(1,h/480),bw=Math.round(640*k),bh=480*k,x0=Math.round((w-bw)/2);
  this.sh*=Math.exp(-dt*9);g.translate(Math.round((Math.random()-.5)*this.sh),Math.round((Math.random()-.5)*this.sh));const y0=Math.min(0,Math.round((h-bh)*.35));g.drawImage(bg,x0,y0,bw,bh);
  for(const s of[-1,1])if(x0>0){g.save();g.translate(s<0?x0:x0+bw*2,y0);g.scale(-1,1);g.drawImage(bg,0,0,bw,bh);g.restore()}
  const list=B.all.filter(a=>!this.act[a.key]?.gone).sort((a,b)=>this.pos(a).y-this.pos(b).y);
  for(const a of list){const s=this.act[a.key],kind=a.foe?a.kind==='boss'?'boss':'foe-'+a.kind:'hero-'+a.id,S=SH[kind],e=1-Math.exp(-dt*13);s.t+=dt;s.x+=((s.tx||0)-s.x)*e;s.y+=((s.ty||0)-s.y)*e;s.flash=Math.max(0,(s.flash||0)-dt);const p=this.pos(a);
   let nm=s.name,A=S[nm]||S.idle;if(nm==='win')A=S.idle;if(nm==='fall'||nm==='down')A=S.hit;const[fr,fps,hold]=A;let i=Math.floor((s.t+(nm==='idle'?s.off:0))*fps);if(nm==='idle'||nm==='win'||hold)i=hold&&nm!=='charge'?Math.min(i,fr.length-1):i%fr.length;else if(i>=fr.length){if(nm!=='fall'&&nm!=='down'){s.name='idle';s.t=0}i=nm==='fall'||nm==='down'?fr.length-1:0;}
   const f=(s.name==='idle'&&nm!=='idle'&&!hold?S.idle[0][0]:fr[i])-1,ax=(S.box[0]+S.box[2])/2,ay=S.box[3];let y=p.y,al=1,rot=0;
   if(nm==='win')y-=Math.abs(Math.sin(s.t*7+s.off))*9;
   if(nm==='fall'||nm==='down'){const q=nm==='down'?1:Math.min(1,s.t/.35);rot=(a.foe?-1:1)*q*1.45;if(a.foe){al=Math.max(0,1-Math.max(0,s.t-.35)/.5);if(al<=0)s.gone=1}else if(q>=1)s.name='down'}
   g.save();g.globalAlpha=.3*al;g.fillStyle='#000';g.beginPath();g.ellipse(Math.round(p.x),Math.round(p.y)-1,(S.box[2]-S.box[0])*.45,5,0,0,7);g.fill();g.globalAlpha=al;g.translate(Math.round(p.x),Math.round(y));if(rot){g.translate(0,-6*Math.abs(rot));g.rotate(rot)}if(s.flip)g.scale(-1,1);
   g.drawImage(s.flash>0?S.white:this.im[kind],f%S.c*S.w,(f/S.c|0)*S.h,S.w,S.h,-Math.round(ax),-ay,S.w,S.h);
   if(a.hp>0&&(a.guard||a.wall)){g.globalAlpha=.5+.2*Math.sin(this.t*6);g.strokeStyle='#ffe98a';g.lineWidth=2;g.beginPath();g.ellipse(0,-(ay-S.box[1])/2,(S.box[2]-S.box[0])*.6,(ay-S.box[1])*.62,0,0,7);g.stroke()}
   if(a.charge){g.globalAlpha=.25+.15*Math.sin(this.t*14);g.fillStyle='#ff7a30';g.beginPath();g.arc(0,-(ay-S.box[1])/2,(ay-S.box[1])*.75,0,7);g.fill()}g.restore()}
  for(const e of this.fxs){e.t+=dt;if(e.t<0)continue;const kd=e.kind==='dark'?'smoke':e.kind==='ring'?'holy':e.kind,n=FX[kd],I=this.im['fx-'+kd],a=B.by(e.k);if(!I||!a){e.done=1;continue}const i=Math.floor(e.t*(kd==='boom'||kd==='holy'?11:12));if(i>=n){e.done=1;continue}const p=this.pos(a),S=SH[a.foe?a.kind==='boss'?'boss':'foe-'+a.kind:'hero-'+a.id],hh=S.box[3]-S.box[1],fw=I.width/n,sc=a.kind==='boss'?1.7:kd==='boom'?1.6:1.15;
   g.save();if(e.kind==='dark')g.filter='hue-rotate(230deg) saturate(3)';g.drawImage(I,i*fw,0,fw,I.height,Math.round(p.x-fw*sc/2),Math.round((kd==='fire'?p.y-I.height*sc+4:p.y-hh/2-I.height*sc/2)),fw*sc,I.height*sc);g.restore()}
  this.fxs=this.fxs.filter(e=>!e.done)}
}
