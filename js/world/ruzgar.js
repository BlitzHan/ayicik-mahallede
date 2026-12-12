// Tek bir şerit ağı, üç renkli atılma izi ve hedefe basan iniş çemberi.
// Sabit bellek; her kare yeni geometri veya malzeme üretilmez.
import * as THREE from 'three';

export function createWind(scene){
  const root=new THREE.Group();scene.add(root);
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const length=11, tracks=3, indices=[], geo=new THREE.BufferGeometry();
  const xyz=new THREE.BufferAttribute(new Float32Array(tracks*length*6),3);
  const colors=new THREE.BufferAttribute(new Float32Array(tracks*length*6),3);
  const palette=['#fff5c2','#4aefdd','#ffce57'].map(c=>new THREE.Color(c));
  for(let k=0;k<tracks;k++)for(let i=0;i<length;i++){
    const j=(k*length+i)*2;
    for(const v of [j,j+1])colors.setXYZ(v,palette[k].r,palette[k].g,palette[k].b);
    if(i)indices.push(j-2,j-1,j,j,j-1,j+1);
  }
  geo.setAttribute('position',xyz);geo.setAttribute('color',colors);geo.setIndex(indices);
  const ribbon=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.79,depthWrite:false}));
  ribbon.frustumCulled=false;root.add(ribbon);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.435,.49,32).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:'#fff3ab',transparent:true,opacity:.9,depthWrite:false}));
  root.add(ring);
  const points=Array.from({length},()=>({x:0,y:0,z:0,dx:0,dz:0,w:0}));
  let last,elapsed=0;
  return function draw(b,floor,t,dt){
    root.visible=!!b;
    if(!b){last=null;return}
    const p=b.pos;
    const h=p.y-floor;
    ring.visible=!b.grounded && h>.35 && h<9 && floor>.1 && !b.edge;
    if(ring.visible){
      ring.position.set(p.x,floor+.09,p.z);ring.scale.setScalar(1+Math.min(.32,h*.06));
    }
    const width=(b.dashing||b.carry>0) ? .066+b.chain*.009 : b.stride>.85 ? .024 : 0;
    if(reduced.matches || !last || Math.hypot(p.x-last.x,p.z-last.z)>2.5){
      for(const a of points)Object.assign(a,p,{w:0});
    }
    elapsed+=dt;
    if(elapsed>=.016){
      elapsed=0;
      const a=points.pop();points.unshift(a);
      Object.assign(a,p,{dx:Math.cos(b.facing),dz:-Math.sin(b.facing),w:width});
    }
    last=points[0];
    ribbon.visible=!reduced.matches&&points.some(a=>a.w);
    if(!ribbon.visible)return;
    for(let k=0;k<tracks;k++)for(let i=0;i<length;i++){
      const a=points[i],j=(k*length+i)*2,off=(k-1)*.37;
      const y=a.y+.39+k*.11+.085*Math.sin(t*11-i*.35+k);
      const x=a.x+off*a.dx,z=a.z+off*a.dz,w=a.w*(1-i/length);
      xyz.setXYZ(j,x,y-w,z);xyz.setXYZ(j+1,x,y+w,z);
    }
    xyz.needsUpdate=true;
  };
}
