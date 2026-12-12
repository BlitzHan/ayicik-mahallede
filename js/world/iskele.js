import * as THREE from 'three';
import {block,bush,line} from './sariyer.js';
import {mesh} from './props.js';
import {buildBeacon} from './fener.js';

// Dikdörtgenler örtüşmez. Eski ada yarıçapı, köprü kilitleri ve tüm eski koordinatlar korunur.
export const PIER = [
  [-2.8,13.6,2.8,24],[-23,24,18,30],[-23,-3,-17,24],[-17,-3,-13,3],
  [12,7.5,18,24],[10.7,7.5,12,10.6],
];
const rails=[
  [-2.8,16,-2.8,24],[2.8,16,2.8,24],[-23,-3,-23,30],[-23,-3,-15.9,-3],
  [-17,3,-15.9,3],[-17,3,-17,24],[-17,24,-2.8,24],[2.8,24,12,24],
  [-23,30,-8.4,30],[-2.8,30,18,30],[18,7.5,18,30],[14.5,7.5,18,7.5],[12,11,12,24],
];
const blue='#166d80',red='#d54839',gold='#ffd981',ivory='#fff0d6';
function planks(){
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d');
  let seed=381;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  g.fillStyle='#693e2c';g.fillRect(0,0,512,512);
  for(let i=0;i<14;i++){
    const y=i*512/14;
    g.fillStyle=['#c48456','#ca9364','#d69c6e','#bb7b53'][Math.floor(rand()*4)];g.fillRect(0,y+1,512,34);
    g.fillStyle='#fff4c588';g.fillRect(0,y+1,512,2);
    for(let j=0;j<13;j++){
      const x=rand()*512,d=rand()*160,l=y+rand()*27+4;
      g.strokeStyle=j%2?'#945f434a':'#ffffaf55';g.beginPath();g.moveTo(x,l);g.bezierCurveTo(x+.22*d,l-3,x+.6*d,l+2,x+d,l-1);g.stroke();
    }
    for(const x of [11,501])for(const dy of [10,27]){
      g.fillStyle='#664336';g.beginPath();g.arc(x,y+dy,1.6,0,Math.PI*2);g.fill();
    }
  }
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  return new THREE.MeshPhongMaterial({map:t,bumpMap:t,bumpScale:.035,specular:'#433020',shininess:20});
}
const bulb=new THREE.MeshBasicMaterial({color:'#fff5ab'});
function lamp(root,x,z){
  block(root,x,1.18,z,.4,.32,.4,blue);
  line(root,[x,1.3,z],[x,3.43,z],.071,blue);
  block(root,x,3.38,z,.43,.12,.43,blue);
  block(root,x,3.69,z,.3,.55,.3,bulb);
  mesh(new THREE.ConeGeometry(.4,.32,4),blue,x,4.12,z,root).rotation.y=Math.PI/4;
  for (const a of [-1,1])for (const b of [-1,1])block(root,x+a*.16,3.66,z+b*.16,.036,.53,.036,blue);
}
function buoy(scene,x,y,z,alongX){
  const g=new THREE.Group();scene.add(g);g.position.set(x,y,z);
  if(!alongX)g.rotation.y=Math.PI/2;
  for(let i=0;i<8;i++){
    const m=mesh(new THREE.TorusGeometry(.32,.091,6,5,Math.PI/4+.003),i%2?ivory:red,0,0,0,g);
    m.rotation.z=i*Math.PI/4;
  }
}
function sail(scene,x,z,s,turn,color){
  const g=new THREE.Group();scene.add(g);g.position.set(x,0,z);g.scale.setScalar(s);g.rotation.y=turn;
  const hull=mesh(new THREE.SphereGeometry(1,12,8),ivory,0,.22,0,g);hull.scale.set(2,.45,.76);
  block(g,0,.54,0,2.65,.17,1.04,blue);
  line(g,[0,.5,0],[0,4.8,0],.043,'#81462d');
  for(const [side,shade] of [[1,color],[-1,ivory]]){
    const v=[.09*side,.9,0,side*1.62,.9,0,.09*side,side>0?4.55:4.02,0];
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([...v,...v.slice(6),...v.slice(3,6),...v.slice(0,3)],3));
    geo.computeVertexNormals();mesh(geo,shade,0,0,0,g);
  }
  block(g,-.25,4.76,0,.5,.24,.06,red);
}

export function buildPier(scene,W,{addBox,addCoin}){
  W.pier=PIER;
  W.onPier=(x,z,padding=0)=>PIER.some(([a,b,c,d])=>x>=a-padding && x<=c+padding && z>=b-padding && z<=d+padding);
  const timber=planks();
  for(const [a,b,c,d] of PIER){
    const w=c-a,h=d-b;
    const g=new THREE.PlaneGeometry(w,h);g.rotateX(-Math.PI/2);
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const x=uv.getX(i),y=uv.getY(i);
      uv.setXY(i,w>h?y*h/6:x*w/6,w>h?x*w/5:y*h/5);
    }
    block(scene,(a+c)/2,.83,(b+d)/2,w,.38,h,'#79523a');
    mesh(g,timber,(a+c)/2,1.041,(b+d)/2,scene);
    addBox(a,.64,b,c,1.041,d,{dock:true,camera:false});
  }
  for(const [a,b,c,d] of rails){
    const len=Math.hypot(a-c,b-d),n=Math.ceil(len/2.4);
    const X=Math.abs(a-c)>.01;
    addBox(Math.min(a,c)-.076,1,Math.min(b,d)-.076,Math.max(a,c)+.076,1.88,Math.max(b,d)+.076,{camera:false,rail:true});
    for(const h of [1.35,1.81])line(scene,[a,h,b],[c,h,d],h>1.6?.061:.04,ivory);
    for(let i=0;i<=n;i++){
      const x=a+(c-a)*i/n,z=b+(d-b)*i/n;
      line(scene,[x,-.23,z],[x,1.95,z],.121,blue,8);
      line(scene,[x,1.86,z],[x,2.04,z],.143,ivory,8);
      if(len>7 && i%6===2)buoy(scene,x,1.72,z,X);
    }
  }
  for(const [x,z] of [[-2.8,18],[2.8,18],[-2.8,24],[2.8,24],[-23,-3],[-23,14],[-23,30],[18,30],[18,10],[-11,30],[11,30]])lamp(scene,x,z);
  // İskele boyunca yol gösteren altınlar: mevcut altın sistemi ve toplama sesi.
  for(const [a,b,c,d,n] of [[0,14.7,0,25.7,5],[-19.5,27,15,27,12],[-20,1,-20,25,8],[-18,0,-14,0,2],[15,9,15,25,6]]){
    for(let i=0;i<n;i++)addCoin(a+(c-a)*(i+.5)/n,1.81,b+(d-b)*(i+.5)/n);
  }
  const marker=document.createElement('canvas');marker.width=640;marker.height=128;
  const pen=marker.getContext('2d');
  pen.fillStyle='#175767';pen.fillRect(0,0,640,128);pen.strokeStyle='#f6ce82';pen.lineWidth=7;pen.strokeRect(7,7,626,114);
  pen.fillStyle='#fff6d4';pen.textAlign='center';pen.textBaseline='middle';pen.font='bold 74px Georgia,serif';pen.fillText('SARIYER',320,68);
  for(const x of [72,568]){pen.fillStyle='#ffd07a';pen.beginPath();pen.arc(x,64,9,0,Math.PI*2);pen.fill()}
  const sign=new THREE.CanvasTexture(marker);sign.colorSpace=THREE.SRGBColorSpace;
  const signMat=new THREE.MeshBasicMaterial({map:sign});
  for(const s of [-1,1]){
    block(scene,s*2.7,2.84,21,.16,3.61,.16,blue);
    mesh(new THREE.PlaneGeometry(4.45,.89),signMat,0,4.27,21+.11*s,scene).rotation.y=s<0?Math.PI:0;
  }
  block(scene,0,4.27,21,5.6,.84,.17,blue);
  block(scene,0,4.75,21,5.85,.17,.56,'#d47b48');
  W.camOnly.push({type:'box',min:{x:-2.85,y:3.8,z:20.7},max:{x:2.85,y:4.87,z:21.3}});
  // Batı fenerinin güneyinde su üstü seyir terası.
  buildBeacon(scene,W,addBox,timber);
  const tx=-27,tz=27;
  const tower=(r1,r2,h,y,col)=>mesh(new THREE.CylinderGeometry(r1,r2,h,16),col,tx,y,tz,scene);
  tower(3,3.6,2,.2,'#77766b');
  for(let i=0;i<5;i++)tower(1.4-.1*i,1.5-.1*i,1.36,1.82+1.36*i,i%2?red:ivory);
  tower(1.4,1.24,.26,8.0,blue);tower(.86,.86,1.35,8.7,ivory);tower(.17,1.27,.93,9.8,red);
  for(let i=0;i<12;i++){
    const u=i*Math.PI/6;
    line(scene,[tx+.87*Math.sin(u),8.04,tz+.87*Math.cos(u)],[tx+.87*Math.sin(u),9.36,tz+.87*Math.cos(u)],.047,blue);
  }
  for(let i=0;i<9;i++)bush(scene,tx+Math.sin(i*.698)*2.9,.47,tz+Math.cos(i*.698)*2.9,.8,'#82827e');
  sail(scene,-8,19,.87,.4,'#e2533a');sail(scene,9,20,.72,-.16,'#f5b138');
  sail(scene,-14,37,1.23,-.34,'#ec695f');sail(scene,16,41,1.14,.25,'#fbb53d');
  sail(scene,-35,2,1.23,.5,'#ffa248');
}
