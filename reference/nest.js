// Giyotina kesish: oddiy qatorli usul vs ko'p urinishli giyotina usuli (ikkala usul bir xil buyurtmada)
const S=require('./engine.js');let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,ri=(a,b)=>Math.floor(a+rnd()*(b-a+1));
const L=2730,B=1810,K=4,KN=['tokcha','shtanga','tortma'];
function guil(items,rot,fit,split){const sh=[];for(const[a,b]of items){let best=null;
  sh.forEach((f,si)=>f.free.forEach((r,ri)=>{for(const[w,h]of rot?[[a,b],[b,a]]:[[a,b]]){if(w<=r.w&&h<=r.h){const s=fit==='area'?r.w*r.h-w*h:fit==='short'?Math.min(r.w-w,r.h-h):Math.max(r.w-w,r.h-h);if(!best||si<best.si||(si===best.si&&s<best.s))best={s,si,ri,w,h}}}}));
  if(!best){sh.push({free:[{x:0,y:0,w:L,h:B}],put:[]});const o=a<=L&&b<=B?[a,b]:null;if(!o)return null;best={si:sh.length-1,ri:0,w:a,h:b}}
  const f=sh[best.si],r=f.free.splice(best.ri,1)[0],{w,h}=best;f.put.push({x:r.x,y:r.y,w,h});const rw=r.w-w-K,rh=r.h-h-K,hz=split==='min'?rw<rh:split==='max'?rw>=rh:split==='h';
  if(hz){if(rw>0)f.free.push({x:r.x+w+K,y:r.y,w:rw,h});if(rh>0)f.free.push({x:r.x,y:r.y+h+K,w:r.w,h:rh})}else{if(rw>0)f.free.push({x:r.x+w+K,y:r.y,w:rw,h:r.h});if(rh>0)f.free.push({x:r.x,y:r.y+h+K,w,h:rh})}}return sh}
const key={area:i=>i[0]*i[1],b:i=>i[1]*1e4+i[0],a:i=>i[0]*1e4+i[1]};
function opt(items,rot){let best=null;for(const k in key){const it=[...items].sort((x,y)=>key[k](y)-key[k](x));for(const f of['area','short','long'])for(const s of['min','max','h','v']){const r=guil(it,rot,f,s);if(r&&(!best||r.length<best.length))best=r}}
  const lb=Math.ceil(items.reduce((s,i)=>s+i[0]*i[1],0)/(L*B));for(let t=0;t<150&&best.length>lb;t++){const it=[...items].sort((x,y)=>key.area(y)*(.6+rnd()*.8)-key.area(x)*(.6+rnd()*.8));const r=guil(it,rot,['area','short','long'][t%3],['min','max','h','v'][t%4]);if(r&&r.length<best.length)best=r}return best}
const ex=(l,k)=>l.filter(r=>r.kind===k).flatMap(r=>Array(r.q).fill([r.a,r.b]));
function valid(sh,n){let c=0;for(const s of sh){c+=s.put.length;for(let i=0;i<s.put.length;i++){const p=s.put[i];if(p.x+p.w>L+.01||p.y+p.h>B+.01)return false;for(let j=i+1;j<s.put.length;j++){const q=s.put[j];if(p.x<q.x+q.w&&q.x<p.x+p.w&&p.y<q.y+q.h&&q.y<p.y+p.h)return false}}}return c===n}
const mk=()=>{for(;;){const o={W:ri(80,270)*10,H:ri(180,260)*10,D:ri(45,65)*10,doors:true,sec:Array.from({length:ri(1,4)},()=>KN[ri(0,2)])},r=S.build(o);if(!r.err.length&&r.iw<=1000)return r}};
const orders=Array.from({length:600},mk),SA=2750*1830;let o1=0,o2=0,o3=0,area=0,bad=0,less=0,t0=Date.now();
for(const r of orders){let a=0,b=0,c=0;for(const k of['body','front']){const it=ex(r.list,k);if(!it.length)continue;const x=opt(it,false),y=opt(it,true);if(!valid(x,it.length)||!valid(y,it.length))bad++;a+=r.sheets[k];b+=x.length;c+=y.length;area+=it.reduce((s,i)=>s+i[0]*i[1],0)}o1+=a;o2+=b;o3+=c;if(c<a)less++}
const w=n=>(100*(1-area/(n*SA))).toFixed(1)+'%';console.log({buyurtma:600,xato:bad,'oddiy list':o1,atxot1:w(o1),'optimal, tola saqlab':o2,atxot2:w(o2),'optimal, aylantirib':o3,atxot3:w(o3),'kamaygan buyurtma':less,ms:(Date.now()-t0)/600});
// 5 ta buyurtmani birga kesish: bir xil rang
let g=0,ga=0;for(let i=0;i<600;i+=5){for(const k of['body','front']){const it=orders.slice(i,i+5).flatMap(r=>ex(r.list,k));const y=opt(it,true);if(!valid(y,it.length))console.log('XATO');g+=y.length}}console.log('5 tadan birga',g,w(g));
const d=S.build({W:2400,H:2300,D:600,doors:true,sec:['shtanga','tortma','tokcha']});for(const k of['body','front']){const it=ex(d.list,k);console.log('namuna',k,d.sheets[k],opt(it,false).length,opt(it,true).length,'maydon/list',(it.reduce((s,i)=>s+i[0]*i[1],0)/SA).toFixed(2))}
