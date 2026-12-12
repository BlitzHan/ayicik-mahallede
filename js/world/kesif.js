// Mahallenin çevresindeki dört fiziksel güzergâh. Geometri ve işaretçi,
// kaydetme / kamera / ilerleme için aynı ayak kotlarını kullanır.
import * as THREE from 'three';
import {mesh} from './props.js';
import {block,bush,line} from './sariyer.js';
import {collapse} from './bear.js';

const PI=Math.PI, TAU=PI*2, {sin,cos,hypot}=Math;
const honey='#ffbd30',white='#fff3cc',blue='#15608a',sea='#117e83',ink='#183c4b',
      green='#219364',copper='#ad4a32',red='#e75b3f',wood='#824530',lime='#97bf40';

function path(id,name,x,z,yaw,rows){
 const steps=rows.map(([x,y,z,w,d,kind],index)=>({x,y,z,w,d,kind,index}));
 const end=steps.at(-1),goal={x:end.x,y:end.y,z:end.z};
 return {id,name,entry:{x,z,yaw},yaw,steps,waypoints:steps,goal,
  reached(body){
   if(!body?.grounded||body.groundCollider?.discovery!==id)return false;
   const p=body.pos;
   return Math.abs(p.y-goal.y)<.55&&hypot(p.x-goal.x,p.z-goal.z)<1.65;
  }
 };
}
function plan(){
 // İki yol aynı çatıya çıkar: soldan tenteler ve sağda eski kırmızı mantar.
 const roofs=path('cati','Uçurtma Çatıları',-14.35,-1.65,.321,[
   [-15.35,1.35,-4.65,2.75,3.18,'tent'],
   [-17.35,2.24,-8.91,3.66,4.04,'roof'],
   [-15.32,3.13,-13.23,4.12,3.94,'roof'],
   [-10.4,4.05,-13.47,4.34,4.2,'roof'],
   [-7.61,4.97,-9.59,3.62,3.27,'tent'],
   [-7,5.98,-5,3.15,3.35,'kite']
 ]);
 roofs.shortcut={x:-10.5,z:-2.5,y:1.95};
 const forest=path('orman','Kuş Korusu',-20,8.5,PI/2,[
   [-23.94,2.13,8.5,3.57,4.29,'landing'],
   [-28.85,2.83,8.5,4.57,4.45,'grove'],
   [-33.78,2.93,7.62,4.88,5.21,'flower'],
   [-38.5,2.93,7.62,4.9,3.72,'leaves'],
   [-43.3,2.93,7.62,5.55,5.45,'nest']
 ]);
 const coast=path('kiyi','Martı Koyu',6.5,27.1,PI,[
   [6.5,2.09,31.35,4.68,3.8,'landing'],
   [6.5,1.87,36,4.83,4.28,'raft'],
   [6.5,1.87,40.83,5.16,4.58,'buoy'],
   [6.5,1.87,45.8,4.92,4.41,'raft'],
   [6.5,1.88,50.6,6.26,5.27,'boat']
 ]);
 const arch=[[-23.82,2.13,20.2,3.72,4.22,'gate']];
 for(let k=0;k<11;k++)arch.push([-26.08-k*.774,2.46+.33*k,20.2,.798,3.45,'stair']);
 arch.push([-36.7,6.09,20.2,5.36,5.62,'scope']);
 return {roofs,forest,coast,lookout:path('seyir','Boğaz Terası',-20,20.2,PI/2,arch)};
}

export function buildDiscovery(scene,W,{addBox,addCyl}){
 const {roofs,forest,coast,lookout}=plan();
 const routes=[roofs,forest,coast],dynamic=[],locks=[];
 const bridge=new THREE.Group(),terrace=new THREE.Group(),gate=new THREE.Group();
 for(const g of [bridge,terrace,gate]){scene.add(g);dynamic.push(g)}
 let pad,open=false,lastProfile,unlock=false;
 const trigger=forest.steps[2];
 function floor(route,s){
   const {x,y,z,w,d,kind,index}=s;
   let root=scene;
   const opts={discovery:route.id,stepIndex:index,camera:false};
   if(kind==='raft'){
    root=new THREE.Group();dynamic.push(root);scene.add(root);
    // Sallar iki yana kayar; merkez çizgileri her an örtüşür.
    const phase=index===1?0:PI;
    const center={x,y:y-.21,z};
    Object.assign(opts,{half:{x:w/2,y:.21,z:d/2},center,mesh:root,
     path(t){
       const u=t*1.18+phase,px=x+1.04*sin(u),py=y+.099*sin(t*2+phase),pz=z+.131*cos(u);
       s.x=px;s.y=py;s.z=pz;
       return {x:px,y:py-.21,z:pz};
     }
    });
    root.position.set(x,y-.21,z);
   }else if(kind==='leaves'){opts.disabled=true;root=bridge}
   else if(route===lookout){opts.disabled=true;root=terrace}
   if(kind!=='raft'&&kind!=='leaves'&&kind!=='stair')opts.checkpoint={x,y,z};
   if(kind==='stair'||kind==='leaves')opts.runBoost=true;
   // Mevcut gezinme alanı, ev çevresi ve sokaklar serbest kalır.
   if(kind==='tent'&&index===4||kind==='kite')opts.solid=false;
   const c=addBox(x-w/2,y-.42,z-d/2,x+w/2,y,z+d/2,opts);
   if(kind==='leaves')pad=c;
   if(route===lookout)locks.push(c);
   if(kind==='raft')W.movers.push(c);
   const a=kind==='raft'?0:x,b=kind==='raft'?.21:y,v=kind==='raft'?0:z;
   const col=route===roofs?red:route===forest?green:route===coast?blue:sea;
   block(root,a,b-.24,v,w,.36,d,col);
   block(root,a,b-.082,v,w-.09,.16,d-.09,kind==='leaves'?lime:kind==='stair'?honey:white);
   return {root,a,b,v,col,c};
 }
 const geometry=[];
 for(const route of [...routes,lookout])for(const s of route.steps)geometry.push({route,s,...floor(route,s)});
 // Her hareketli ada tek bir yerel gövdedir. Sabit yapılar world.js tarafından
 // bulundukları 24 m'lik parçanın köşe renkli ağına alınır.
 const art=dress({scene,routes,lookout,geometry,gate,dynamic});
 for(const g of dynamic){collapse(g);g.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}})}
 bridge.visible=terrace.visible=false;
 const atNest=forest.reached,atScope=lookout.reached;
 forest.reached=b=>open&&atNest(b);
 lookout.reached=b=>unlock&&atScope(b);
 function update(t,dt,body,state={}){
   const {done={},unlocked=false,profileId}=state;
   if(!Object.is(lastProfile,profileId)){lastProfile=profileId;open=false}
   if(done.orman)open=true;
   if(!open&&body?.grounded&&body.groundCollider?.discovery==='orman'&&body.groundCollider.stepIndex===trigger.index){
    // Basış plakanın tüm genişliğinden kabul edilir. Kenara basmak da yeterli.
    open=true;
   }
   forest.open=open;
   bridge.visible=open;pad.disabled=!open;
   if(unlock!==!!unlocked){unlock=!!unlocked;for(const c of locks)c.disabled=!unlock}
   terrace.visible=unlock;gate.visible=!unlock;lookout.open=unlock;
   art(t,dt,done,open,unlock);
 }
 return {routes,lookout,dynamic,update};
}

// Bir parçaya ait küçük süslerin tümü o parçanın yerel uzayında çizilir;
// sal, kapı veya köprü durum değiştirdiğinde üstünde artık nesne kalmaz.
function dress({scene,routes,lookout,geometry,gate,dynamic}){
 const [roofs,forest,coast]=routes;
 const mint='#79d6be',ivory='#fff9e8',pink='#ed487c',sun='#ff932c',sand='#d89c54',deep='#075764';
 const group=(r,x=0,y=0,z=0)=>{
   const g=new THREE.Group();g.position.set(x,y,z);r.add(g);return g;
 };
 function actor(x,y,z){const g=group(scene,x,y,z);dynamic.push(g);return g}
 function oval(r,x,y,z,a,b,c,col,soft=false){
   const m=bush(r,x,y,z,1,col,soft);m.scale.set(a,b,c);return m;
 }
 function ring(r,x,y,z,size,tube,col,flat=true){
   const m=mesh(new THREE.TorusGeometry(size,tube,5,18),col,x,y,z,r);
   if(flat)m.rotation.x=PI/2;return m;
 }
 function disc(r,x,y,z,rad,h,col){
   return mesh(new THREE.CylinderGeometry(rad,rad,h,16),col,x,y,z,r);
 }
 // Çift yönlü kumaş; çatıları hem aşağıdan hem de tepeden görmek mümkün.
 function cloth(r,p,q,s,col){
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.Float32BufferAttribute([...p,...q,...s,...p,...s,...q],3));
   g.computeVertexNormals();mesh(g,col,0,0,0,r);
 }
 function chevron(r,x,y,z,hue,angle,sz=1){
   const g=group(r,x,y,z);g.rotation.y=angle;g.scale.setScalar(sz);
   for(const [depth,c,dy] of [[.143,deep,.05],[.097,hue,.134]]){
    for(const k of [-1,1])line(g,[k*.55,dy,-.18],[0,dy,.27],depth,c);
   }
 }
 function bright(r,x,y,z,col){
   const g=group(r,x,y,z);
   oval(g,0,0,0,.13,.36,.09,col);oval(g,0,0,0,.32,.11,.09,col);return g;
 }
 function diamond(r,size){
   const g=group(r);g.scale.setScalar(size);
   const corners=[[0,1.26,0],[1.05,.28,0],[0,-1.32,0],[-1.05,.28,0]];
   for(let i=0;i<4;i++){
     const p=corners[i],q=corners[(i+1)%4];
     cloth(g,p,q,[0,.28,-.23],[red,honey,sea,pink][i]);
     line(g,p,q,.042,wood);line(g,p,[0,.28,-.23],.033,white);
   }
   oval(g,0,.28,-.22,.164,.164,.089,white);
   let p=corners[2];
   for(let i=0;i<5;i++){
     const q=[.6*sin((i+1)*1.24),-1.65-i*.37,.105*i];
     line(g,p,q,.027,wood);
     for(const k of [-1,1])cloth(g,q,[q[0]+k*.23,q[1]+.13,q[2]],[q[0]+k*.22,q[1]-.14,q[2]],[pink,honey,mint][i%3]);
     p=q;
   }
   return g;
 }
 function roof(g,s){
   const {w,d,index:i,y}=s;
   const trim=[null,deep,'#286298','#854452'][i],wall=[null,'#ffe1ab','#ffb8a0','#aadae0'][i];
   const h=y-.25;
   block(g,0,-.42-h/2,0,w-.45,h,d-.48,wall);
   for(const k of [-1,1]){
     // Ortak pencere şablonunun iki farklı cepheye uygulanması.
     for(const side of [false,true]){
       const f=group(g,side?k*(w/2-.224):0,-1.15,side?0:k*(d/2-.237));
       f.rotation.y=side?k*PI/2:(k>0?0:PI);
       for(const u of [-.72,.72]){
         block(f,u,0,0,.75,.84,.087,ivory);
         block(f,u,0,.065,.58,.7,.05,blue);
         block(f,u,0,.098,.048,.75,.04,white);
         block(f,u,.084,.098,.6,.052,.04,white);
         for(const o of [-1,1])block(f,u+.416*o,0,.08,.17,.81,.082,trim);
         block(f,u,-.452,.08,.96,.12,.24,trim);
       }
       block(f,0,.624,0,(side?d:w)-.39,.13,.13,trim);
     }
     block(g,k*(w*.5-.135),-.18,0,.18,.15,d,copper);
     for(let j=-2;j<=2;j++){
       const z=j*.48;
       oval(g,k*(w/2-.13),.025,z,.18,.18,.34,j%2?red:copper);
     }
   }
   for(let j=0;j<9;j++){
     const x=(j-4)*(w-.14)/9;
     block(g,x,.009,0,(w-.18)/9,.035,d-.12,j%2?'#ed7446':'#f58453');
     for(const k of [-1,1])line(g,[x,-.093,k*(d/2-.29)],[x,-.13,k*(d/2+.034)],.13,copper);
   }
   // Pencere önündeki sardunyalar.
   for(const j of [-1,1])for(let u=0;u<4;u++){
     const x=j*.72+(u-1.5)*.185;
     bush(g,x,-1.49,d/2-.04,.14,u%2?green:lime);
     bush(g,x,-1.401,d/2+.052,.098,u%2?pink:red);
   }
 }
 function awning(g,s){
   const {w,d,index}=s;
   for(let j=0;j<9;j++){
     const x=(j-4)*w/9,hue=j%2?ivory:red;
     block(g,x,.005,0,w/9,.042,d,hue);
     for(const k of [-1,1]){
       block(g,x,-.135,k*d*.501,w/9,.28,.047,hue);
       oval(g,x,-.253,k*d*.501,w/16,.164,.054,hue,true);
     }
   }
   for(const k of [-1,1]){
     line(g,[k*w/2,-.16,-d/2],[k*w/2,-.16,d/2],.084,wood);
     if(index===4)line(g,[k*(w*.5-.21),-.39,d/2],[k*(w*.5-.21),-1.64,d/2+.64],.081,wood);
   }
   if(index===0){
     const p=group(g,-w/2-.048,2.18,-.82);p.rotation.y=.19;
     line(g,[-w/2-.048,-.4,-.82],[-w/2-.048,2.35,-.82],.055,wood);
     diamond(p,.54);
   }
 }
 function tree(g,x,z,scale,sgn){
   const m=group(g,x,-.52,z);m.scale.setScalar(scale);
   line(m,[0,-2.78,0],[0,3.98,0],.38,wood);
   line(m,[0,1.84,0],[.9,3.3,-sgn*.28],.21,wood);
   line(m,[0,1.35,0],[-.98,3.78,sgn*.5],.18,wood);
   for(const [a,b,c,rad,col] of [[0,3.93,0,1.77,'#29945d'],[-1.14,3.68,.41,1.19,green],[1,3.69,-.5,1.05,'#76b54e'],[.1,4.9,.07,1.28,'#a2c544']]){
     oval(m,a,b,c*sgn,rad,rad*.89,rad,col,true);
   }
   // Kuş evleri korunun içine bakar.
   const h=group(m,.1,2.17,-sgn*.42);h.rotation.y=sgn===1?2.8:.3;
   block(h,0,0,0,.69,.81,.45,sand);
   for(const j of [-1,1])block(h,j*.211,.45,0,.59,.12,.66,red).rotation.z=-j*.53;
   oval(h,0,.055,.23,.161,.161,.025,ink,true);
   line(h,[0,-.14,.19],[0,-.14,.46],.04,wood);
 }
 function garden(g,s){
   const {w,d,index:i,kind}=s;
   if(kind==='leaves'){
     block(g,0,.006,0,w,.04,d-.02,green);
     for(let j=-3;j<=3;j++){
       const u=j*w/7;
       for(const k of [-1,1]){
         const m=oval(g,u,.035,k*.91,.55,.09,1.12,(j+k)%2?lime:'#69b64a',true);
         m.rotation.y=k*.12;
         line(g,[u-.1,.136,k*.39],[u+.08,.106,k*1.47],.028,'#dee66b');
       }
     }
     for(const k of [-1,1])line(g,[-w/2,-.226,k*d/2],[w/2,-.226,k*d/2],.18,wood);
     return;
   }
   if(kind==='landing'){
     block(g,0,.007,0,w-.21,.04,d-.21,'#9cd263');
     for(const k of [-1,1]){
       line(g,[-.91,-2.25,k*(d/2-.18)],[-.91,.66,k*(d/2-.18)],.18,wood);
       oval(g,-.92,.65,k*(d/2-.18),.31,.24,.31,honey);
       for(let j=0;j<3;j++)oval(g,-.92+.39*j,.5,k*(d/2-.18),.32,.11,.27,green).rotation.z=.37;
     }
     return;
   }
   // Erozyonlu koru kayaları ve ahşap üstüne serilmiş çim.
   oval(g,0,-2.431,0,w*.63,2.36,d*.61,'#597c74',true);
   block(g,0,.009,0,w-.13,.038,d-.13,'#a4ce53');
   for(const k of [-1,1]){
     for(let j=-2;j<=2;j++){
       const p=j*w*.187;
       oval(g,p,-.2,k*(d*.5-.064),.74,.29,.44,j%2?lime:'#4f9f49');
       if(j%2===0){
         bush(g,p,.04,k*(d*.5-.124),.273,green);
         for(let f=-1;f<=1;f++)bush(g,p+.17*f,.225+.09*(f===0),k*(d*.5-.21),.096,[ivory,pink,honey][f+1]);
       }
     }
     oval(g,-w*.31,-1.36,k*d*.39,1.28,1.36,1.22,'#71938a');
   }
   if(kind==='grove')tree(g,-.43,2.61,.99,1);
   if(kind==='flower')tree(g,-1.37,-2.86,1.03,-1);
   if(kind==='nest'){
     tree(g,-2.31,2.9,1.15,1);tree(g,-3.04,-2.27,.87,-1);
     const box=group(g,-1.76,0,.04);
     for(let i=0;i<12;i++){
       const u=i*TAU/12;
       const p=block(box,.93*sin(u),.27+(i%3)*.066,.93*cos(u),1,.298,.24,i%2?wood:sand);
       p.rotation.y=u;p.rotation.z=(i%2?1:-1)*.13;
     }
     oval(box,0,.238,0,1.12,.273,1.12,'#b47939');
     for(const k of [-1,1])oval(box,.2,.63,.63*k,.264,.38,.267,k===1?ivory:mint,true);
   }
 }
 function bird(g,gull=false){
   const plumage=gull?ivory:'#ffe16a';
   oval(g,0,0,0,.51,.59,.479,plumage,true);
   oval(g,0,.443,-.123,.52,.498,.48,plumage,true);
   oval(g,0,-.07,-.279,.4,.432,.236,ivory,true);
   for(const k of [-1,1]){
     oval(g,k*.495,-.018,0,.203,.36,.257,gull?'#83a3b6':sun,true).rotation.z=k*.47;
     oval(g,k*.212,.533,-.55,.069,.1,.07,ink,true);
     bush(g,k*.212-.02,.581,-.601,.027,ivory);
     oval(g,k*.316,.387,-.475,.078,.044,.066,'#ff8270');
     oval(g,k*.218,-.49,-.1,.16,.074,.244,sun);
   }
   oval(g,0,.375,-.632,.172,.103,.207,sun);
   if(!gull)for(const k of [-1,1])oval(g,k*.077,.946,-.076,.076,.233,.107,honey).rotation.z=-k*.34;
   else{
     disc(g,0,.917,-.078,.325,.22,ivory);
     disc(g,0,.842,-.078,.348,.083,blue);
     oval(g,0,.826,-.354,.29,.042,.246,blue);
   }
 }
 function buoy(g,x,y,z,flat=true){
   ring(g,x,y,z,.37,.126,red,flat);
   for(let j=0;j<4;j++){
     const a=j*PI/2;
     const m=block(g,x+.366*sin(a),y+(flat?0:.366*cos(a)),z+(flat?.366*cos(a):0),.19,.234,.234,ivory);
     if(flat)m.rotation.y=a;else m.rotation.z=-a;
   }
 }
 function rigging(g,x,y,z,w,h){
   const l=group(g,x,y,z),mast='#7c5230';
   line(l,[0,-.38,0],[0,h,0],.074,mast);
   line(l,[-w*.46,h*.209,0],[w*.46,h*.209,0],.057,mast);
   for(const k of [-1,1]){
     const height=(k>0?.925:.819)*h;
     // Kavisli iki kanadın dikişleri ve denizci şeritleri.
     const point=(j,t)=>[k*(.098+(.446*w-.098)*t*j),height-(height-h*.236)*j,-.39*sin(t*PI)*sin(j*2.53)];
     for(let j=0;j<6;j++)for(let t=0;t<3;t++){
       const a=point(j/6,t/3),b=point((j+1)/6,t/3),c=point((j+1)/6,(t+1)/3),d=point(j/6,(t+1)/3);
       const col=(j===4||j===1)?(k>0?honey:mint):ivory;
       cloth(l,a,b,c,col);if(j)cloth(l,a,c,d,col);
     }
   }
   cloth(l,[0,h-.045,0],[1.01,h-.27,0],[0,h-.51,0],red);
   bush(l,0,h,.01,.102,honey);
 }
 function marine(g,s){
   const {w,d,kind}=s,boat=kind==='boat',raft=kind==='raft';
   const keel=boat?blue:deep;
   for(let j=-4;j<=4;j++){
     block(g,j*(w-.14)/9,.006,0,(w-.3)/9,.036,d-.1,j%2?'#e8b56b':'#f7cc88');
   }
   for(const k of [-1,1]){
     const x=k*(w/2-.22);
     if(raft){
       line(g,[x,-.61,-d*.489],[x,-.61,d*.489],.319,deep,8);
       oval(g,x,-.597,-d*.478,.328,.32,.241,deep);
       for(const u of [-1,1])line(g,[x,-.61,u*d*.32-.091],[x,-.61,u*d*.32+.091],.344,mint,8);
     }else{
       for(const u of [-1,1]){
         const z=u*(d*.5-.21);
         line(g,[x,-2.33,z],[x,.27,z],.159,keel,8);
         line(g,[x,.205,z],[x,.366,z],.18,white,8);
       }
     }
     block(g,x,.026,0,.23,.08,d,keel);
     for(const u of [-1,1])block(g,x,.071,u*d*.27,.23,.022,.359,white);
     if(!boat){
       if(raft)buoy(g,x-k*.402,.088,k*.99);
       else{
         const z=d*.326;
         line(g,[x,0,z],[x,1.48,z],.092,blue);
         line(g,[x,.97,z],[x,1.26,z],.096,ivory);
         bush(g,x,1.51,z,.187,honey);
         cloth(g,[x,1.45,z],[x,1.04,z],[x+k*.662,1.2,z-.079],red);
       }
     }
   }
   if(!boat){
     if(raft)block(g,0,-.933,0,w-.4,1.09,d-.39,blue);
     else block(g,0,-1.02,0,w-.91,1.33,d-.81,sea);
     block(g,0,-.49,-d*.499,w-.32,.124,.067,mint);
     return;
   }
   block(g,0,-1.08,0,w-.14,1.5,d-.019,blue);
   block(g,0,-.66,0,w-.038,.389,d+.064,ivory);
   block(g,0,-1.45,0,w-.151,.205,d+.015,red);
   for(const k of [-1,1]){
     const x=k*(w/2-.12),lim=d*.493;
     line(g,[x,.33,-lim],[x,.33,lim],.043,ivory);
     for(let j=-1;j<=1;j++)line(g,[x,0,j*lim],[x,.39,j*lim],.059,blue);
     buoy(g,k*2.276,-.594,-d*.513,false);
     for(let j=0;j<3;j++){
       const cx=k*(.343+j*.596);
       oval(g,cx,-.647,-d*.51,.189,.189,.057,blue,true);
       oval(g,cx,-.647,-d*.52,.117,.117,.059,mint,true);
     }
   }
   rigging(g,0,0,d/2-.124,w,6.25);
   block(g,0,.364,d*.343,1.713,.82,.81,ivory);
   block(g,0,.789,d*.343,1.824,.154,.97,blue);
   for(const k of [-1,1])block(g,k*.368,.476,d*.343-.411,.596,.361,.06,deep);
 }
 function deck(g,s){
   const {w,d,kind,index:i,y}=s;
   if(kind==='stair'){
     block(g,0,.002,0,w-.048,.04,d-.12,i%2?'#eda352':'#efbf6e');
     for(const k of [-1,1]){
       block(g,0,.039,k*(d*.5-.16),w-.025,.054,.286,deep);
       if(i%3===1){
         line(g,[0,-y-.33,k*d*.44],[0,.34,k*d*.44],.133,sea);
         bush(g,0,.38,k*d*.44,.157,ivory);
       }
     }
     return;
   }
   block(g,0,.003,0,w-.24,.042,d-.24,'#77c8b8');
   for(const k of [-1,1]){
     const z=k*(d/2-.153);
     for(const u of [-1,1])line(g,[u*(w/2-.22),-y-.39,z],[u*(w/2-.22),.24,z],.158,deep);
     if(kind==='gate')continue;
     line(g,[-w/2,.59,z],[w/2,.59,z],.05,ivory);
     for(let n=-2;n<=2;n++){
       line(g,[n*1.26,.021,z],[n*1.26,.66,z],.059,sea);
       bush(g,n*1.26,.71,z,.099,honey);
     }
   }
   if(kind!=='scope')return;
   for(let u=0;u<8;u++){
     const c=group(g);c.rotation.y=u*PI/4;
     cloth(c,[-.24,.045,.73],[.24,.045,.73],[0,.045,1.59+(u%2?.04:.49)],u%2?white:sea);
   }
   const lens=group(g,-1.77,.082,.58);lens.rotation.y=-.834;
   for(const k of [-1,0,1])line(lens,[.53*sin(k*2.09),0,.53*cos(k*2.09)],[0,1.18,0],.056,wood);
   const barrel=group(lens,0,1.24,0);barrel.rotation.x=-.27;
   for(const [a,b,r,col] of [[-.69,-.24,.129,deep],[-.29,.52,.224,honey],[.52,.709,.276,deep],[.709,.75,.228,mint],[-.746,-.67,.15,honey]]){
     line(barrel,[0,0,a],[0,0,b],r,col,12);
   }
 }
 // Sahanlıktaki renkler kilometre taşı görevi görür; ok daima bir sonraki
 // yüzeye bakar. Son sahanlığın halkası ödülün gerçek konumudur.
 for(const {route,s,root,a,b,v,col} of geometry){
   const g=group(root,a,b,v);
   if(route===roofs){
     if(s.kind==='roof')roof(g,s);
     else if(s.kind==='tent')awning(g,s);
     else{
       block(g,0,.008,0,s.w-.21,.045,s.d-.21,'#f6955f');
       for(const k of [-1,1])block(g,k*1.37,.056,0,.143,.096,s.d,white);
     }
   }else if(route===forest)garden(g,s);
   else if(route===coast)marine(g,s);
   else deck(g,s);
   if(s.kind==='flower'||s.kind==='stair')continue;
   const next=route.steps[s.index+1];
   if(next){
     const yaw=Math.atan2(next.x-s.x,next.z-s.z);
     const dy=s.kind==='leaves'?.113:.015;
     chevron(g,0,dy,0,ivory,yaw,1.03);
   }else{
     disc(g,0,.042,0,1.108,.042,col);ring(g,0,.075,0,1.05,.089,honey);
     for(let k=-1;k<2;k++)oval(g,.36*k,.093,.26-.12*Math.abs(k),.173,.035,.202,ivory,true);
     oval(g,0,.093,-.268,.46,.037,.308,ivory,true);
   }
 }
 // Kapının arkasında kilitliyken ne çarpışma ne de görünmez basamak vardır.
 const entrance=lookout.steps[0],gx=entrance.x,gz=entrance.z;
 const arch=actor(gx,0,gz);
 for(const k of [-1,1]){
   const z=1.91*k;
   line(arch,[0,-2.91,z],[0,4.17,z],.152,deep,8);
   for(const h of [1.38,3.59,4.08])line(arch,[0,h,z],[0,h+.114,z],.196,honey,8);
   bush(arch,0,4.33,z,.234,white);
 }
 block(arch,0,3.966,0,.311,.384,3.991,sea);
 for(const k of [-1,1])line(arch,[0,4.17,k*2.17],[0,4.842,0],.108,red);
 const gems=routes.map((r,i)=>{
   const z=(i-1)*.701;
   oval(arch,.192,3.94,z,.128,.273,.273,deep,true);
   const lamp=actor(gx+.251,3.94,gz+z);
   oval(lamp,0,0,0,.141,.217,.217,[red,lime,honey][i],true);
   bush(lamp,.093,.075,.048,.062,white);return lamp;
 });
 const bolt=group(gate,gx+.07,2.437,gz);bolt.rotation.y=PI/2;
 for(const k of [-1,1])line(bolt,[0,-.24,0],[1.85*k,.054,0],.078,deep);
 ring(bolt,0,.333,0,.263,.076,honey,false);
 block(bolt,0,-.069,0,.853,.687,.353,honey);
 oval(bolt,0,-.006,.182,.103,.114,.061,ink,true);
 block(bolt,0,-.113,.197,.083,.186,.073,ink);

 const kite=actor(-7,9,-4.09);diamond(kite,.91);
 const nest=forest.steps.at(-1),chick=actor(nest.x-1.71,nest.y+1.113,nest.z);
 bird(chick);chick.rotation.y=-PI/2;
 const boat=coast.steps.at(-1),gull=actor(boat.x,boat.y+1.36,boat.z+1.8);
 bird(gull,true);
 const flor=forest.steps[2],petals=actor(flor.x,flor.y+.074,flor.z);
 for(let j=0;j<10;j++){
   const u=TAU*j/10;
   oval(petals,1.066*cos(u),0,1.066*sin(u),.723,.113,.376,j%2?'#fdfbbc':'#fffdf2',true).rotation.y=-u;
 }
 disc(petals,0,.042,0,.789,.11,sun);disc(petals,0,.131,0,.694,.127,honey);
 const center=actor(flor.x,flor.y+.114,flor.z);
 disc(center,0,.075,0,.687,.146,green);
 chevron(center,0,.143,0,ivory,-PI/2,.715);
 const sparks=actor(flor.x-4.71,flor.y,flor.z);
 for(let j=0;j<7;j++)bright(sparks,1.75*sin(j*2.54),.35+j*.114,(j%2?1:-1)*1.53,ivory);
 let prev=false,zero=0;
 return (t,dt,done,open,unlocked)=>{
   const wave=sin(t*2.137);
   kite.position.y=9.19+.208*wave+(done.cati?1.74:0);
   kite.position.x=-7+.536*sin(t*1.253);
   kite.rotation.set(.082,-.38+.372*sin(t*1.027),.189*sin(t*1.49));
   chick.position.y=nest.y+1.113+(done.orman?.393*Math.max(0,wave):.049*wave);
   chick.rotation.z=.089*sin(t*3.56);
   gull.position.y=boat.y+1.36+(done.kiyi?.423*Math.max(0,-wave):.057*wave);
   gull.rotation.y=.394*sin(t*1.713);
   petals.rotation.y=open?.072:sin(t*.693)*.116;
   petals.scale.setScalar(open?.911:1+.036*wave);center.visible=open;
   if(open&&!prev)zero=t;prev=open;
   const age=Math.max(0,t-zero);
   sparks.visible=open&&age<1.22;
   if(sparks.visible){sparks.position.y=flor.y+age*1.92;sparks.scale.y=Math.max(.02,1-age/1.22)}
   // Kilit açılınca üst eşik, sıçrayışın da üzerinden geçeceği kota yükselir.
   arch.position.y=unlocked?2.44:0;
   for(let j=0;j<3;j++){
     gems[j].position.y=3.94+arch.position.y;
     gems[j].visible=unlocked||!!done[routes[j].id];
   }
 };
}
