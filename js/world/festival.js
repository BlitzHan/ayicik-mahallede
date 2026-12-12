import * as THREE from 'three';
import { mesh } from './props.js';

import { PATHS } from '../engine/surfaces.js';
// Aynı katmanın içinde çim, tarla dokusu, elle döşenmiş granit, bordür ve rölyef.
// Mikrodoku bir kez çizilir; yüzlerce taş ayrı ağ değildir.
function cobbles(rand) {
  const tile=document.createElement('canvas');tile.width=tile.height=512;
  const g=tile.getContext('2d');
  g.fillStyle='#977758';g.fillRect(0,0,512,512);
  const tone=['#dbb98d','#f4d9b3','#f5ce9d','#e5bb85','#ebc8a0','#d8ac89','#edc399','#efd5af'];
  for (let j=-1;j<=16;j++) {
    let sx=j%2?-23:0;
    for(let i=-1;i<=10;i++){
      const x=sx+i*51.2,y=j*32,w=50+rand()*1.5,h=31.5;
      const corner=4+rand()*4;
      g.fillStyle='#94734f';
      g.beginPath();g.roundRect(x,y,w,h,corner);g.fill();
      g.fillStyle='#fff0cd';
      g.beginPath();g.roundRect(x+1,y+1,w-2,h-3,corner);g.fill();
      g.fillStyle=tone[Math.floor(rand()*tone.length)];
      g.beginPath();g.roundRect(x+1.6,y+2.6,w-2.5,h-4.1,corner);g.fill();
      g.fillStyle='#96704d44';
      for(let k=0;k<9;k++)g.fillRect(x+6+rand()*38,y+5+rand()*22,rand()*2.7+.5,rand()*1.8+.3);
      if(rand()<.3){g.fillStyle='#8c613d88';g.beginPath();g.moveTo(x+2,y+5);g.lineTo(x+8,y+1);g.lineTo(x+7,y+6);g.fill()}
    }
  }
  return tile;
}
export function parkFloor(scene, island, index, colliders) {
  const {x,z,r,region}=island;
  let seed=1193+index*137;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const c=document.createElement('canvas'), N=c.width=c.height=r<5?256:index===0?2048:1024;
  const p=c.getContext('2d'), scale=N/(2*r);
  p.translate(N/2,N/2);p.scale(scale,scale);
  const shade=(x,z,a,b,color)=>{
    p.save();p.translate(x,z);p.scale(a,b);const s=p.createRadialGradient(0,0,.15,0,0,1);
    s.addColorStop(0,color);s.addColorStop(1,color.slice(0,7)+'00');p.fillStyle=s;p.fillRect(-1,-1,2,2);p.restore();
  };
  p.fillStyle=({mahalle:'#84c866',okul:'#97d96c',cami:'#76c28b',sahil:'#b4d772'})[region];
  p.fillRect(-r,-r,2*r,2*r);
  for(let j=0;j<r*8;j++)shade((rnd()-.5)*r*2,(rnd()-.5)*r*2,1+rnd()*4,1+rnd()*3,j%2?'#f8ed7855':'#248d594d');
  const green=['#1a75442e','#fff1ad59','#cdf67255','#40945966'];
  for(let j=0;j<r*r*32;j++){
    const a=(rnd()-.5)*r*2,b=(rnd()-.5)*r*2,d=.03+rnd()*.07;
    p.fillStyle=green[j%4];p.beginPath();p.moveTo(a,b);p.lineTo(a-.085,b-d);p.lineTo(a,b-.03);p.lineTo(a+.04,b-d);p.lineTo(a+.045,b-.015);p.fill();
  }
  const clear=[];
  if(r>5){
    const road=new Path2D();
    for(const [u,v,a,b,d,e,f,g] of PATHS[region]){
      road.moveTo(u,v);road.bezierCurveTo(a,b,d,e,f,g);
      for(let i=0;i<=19;i++){
        const t=i/19,s=1-t,k=3*t*s;
        clear.push({x:x+s*s*s*u+k*(s*a+t*d)+t*t*t*f,z:z+s*s*s*v+k*(s*b+t*e)+t*t*t*g,r:1.34});
      }
    }
    p.lineCap='round';p.lineJoin='round';
    const pat=p.createPattern(cobbles(rnd),'repeat');
    pat.setTransform(new DOMMatrix().rotate(-12).scale(.009));
    for (const [col,width] of [['#38563444',2.75],['#665840',2.48],['#e4c192',2.4],['#a8886a',2.2],[pat,2.12]]){
      p.strokeStyle=col;p.lineWidth=width;p.stroke(road);
    }
    for(const o of colliders){
      if(o.island||o.smash||o.camera===false||o.dock)continue;
      const cyl=o.type==='cyl',u=(cyl?o.x:(o.min.x+o.max.x)/2)-x,v=(cyl?o.z:(o.min.z+o.max.z)/2)-z;
      if(Math.hypot(u,v)>r+.4)continue;
      const w=cyl?o.r:(o.max.x-o.min.x)/2,h=cyl?o.r:(o.max.z-o.min.z)/2;
      if(w+h>8)continue;
      shade(u+.15,v,w*1.38+1,h*1.45+.9,'#27483c90');
      shade(u,v,w*1.35+.28,h*1.3+.25,'#193a32a0');
    }
    for(const [nx,nz] of [[-6.5,-1.2],[2.95,-5.7],[0,-8.6],[-1.6,-6.55],[4.1,10.65]])if(index===0)shade(nx,nz,.94,.72,'#4424176e');
  }
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const geo=new THREE.CircleGeometry(r-.02,40);geo.rotateX(-Math.PI/2);
  const mat=new THREE.MeshPhongMaterial({map,bumpMap:map,bumpScale:.027,shininess:5,specular:'#272115'});
  const floor=new THREE.Mesh(geo,mat);floor.position.set(x,1.012,z);floor.receiveShadow=true;scene.add(floor);
  return clear;
}

// Evlerden sokağa uzanan şenlik dizileri, çiçeklikler ve kiremitler.
// Statik birleştirme öncesi eklenir; her flama için çizim çağrısı açmaz.
export function decorateStreet(scene, homes) {
  const colors=['#ed6353','#ffbc3f','#179e98','#78bcf2','#ff8775','#fff2c8'];
  const ball=new THREE.IcosahedronGeometry(1,0);
  const cube=new THREE.BoxGeometry(1,1,1);
  function block(root,x,y,z,a,b,c,col){
    const m=mesh(cube,col,x,y,z,root);m.scale.set(a,b,c);return m;
  }
  for(const [root,w,h,d,col] of homes){
    for(const sx of [-1,1]) {
      const X=sx*(w/2-.6), Z=d/2+.28;
      block(root,X,.15,Z,1.2,.3,.55,'#ad654c');
      block(root,X,.3,Z,1.3,.1,.62,'#d58257');
      for(let i=0;i<6;i++){
        const u=X+(i-2.5)*.18,v=Z+.07*Math.sin(i*3.5);
        mesh(ball,'#378459',u,.42,v,root).scale.set(.19,.18,.22);
        mesh(ball,colors[(i+(sx+1))%colors.length],u,.58+.06*Math.cos(i*4),v+.07,root).scale.setScalar(.11);
      }
    }
  }
  // Çift sıralı kır çiçekleri, toplam tek birleşik geometri.
  for(const [x,z,length] of [[-11,2.6,3],[8.5,.4,3],[-8.6,-1.4,2],[-2.2,8.2,1.7],[3.2,-6.8,1.8]]){
    for(let i=0; i<length*6; i++){
      const u=x+i*.16,v=z+.28*Math.sin(i*8.3);
      mesh(ball,i%2?'#4c995d':'#72b84b',u,1.12,v,scene).scale.set(.24,.24,.22);
      mesh(ball,['#fff2c8','#ffab46','#ff676b','#fffdeb'][i%4],u,1.31+.06*Math.sin(i),v+.08,scene).scale.set(.115,.08,.115);
    }
  }
}

// Uzakta Boğaz yamaçları. Gök kubbesiyle aynı ufka karışır.
export function skyline(scene) {
  const geo=new THREE.IcosahedronGeometry(1,1);
  const tones=['#77ad9c','#78a9ac','#70bbb0','#97c39f'];
  for(let i=0;i<32;i++){
    const ang=i/32*Math.PI*2, h=5+Math.abs(Math.sin(i*4.3))*12;
    const hill=mesh(geo,tones[i%4],20+Math.cos(ang)*100,-1.8,-20+Math.sin(ang)*100,scene);
    hill.scale.set(13+4*Math.cos(i),h,16+3*Math.sin(i));
  }
}
