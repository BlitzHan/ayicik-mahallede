import * as THREE from 'three';
import { mesh } from './props.js';
import { toon } from './bear.js';

// Zeminin tamamı tek malzeme: kum patikalar, yaprak lekeleri, ufak çiçekler ve
// temas gölgeleri yükleme sırasında çizilir. Kare başına tuval işi yok.
export function parkFloor(scene, island, index, colliders) {
  const {x, z, r, region} = island;
  let seed = (index + 1) * 98765;
  const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const c = document.createElement('canvas');
  const N = c.width = c.height = r < 4 ? 256 : 1024;
  const p = c.getContext('2d');
  p.translate(N/2, N/2); p.scale(N/(r*2), N/(r*2));
  p.fillStyle = ({mahalle:'#a9d980',okul:'#a0d884',cami:'#97d49b',sahil:'#c1da91'})[region];
  p.fillRect(-r,-r,2*r,2*r);
  function oval(x,z,w,h,col,angle=0) {
    p.fillStyle = col; p.beginPath(); p.ellipse(x,z,w,h,angle,0,2*Math.PI); p.fill();
  }
  for (let i=0; i<r*20; i++) {
    oval((rand()-.5)*r*2,(rand()-.5)*r*2,.5+rand()*1.7,.25+rand(),i%2?'#5eae6421':'#fffcac22',rand()-.5);
  }
  for (let i=0; i<r*r*15; i++) {
    const u=(rand()-.5)*r*2, v=(rand()-.5)*r*2;
    const col = i%3 ? '#408f5d44':'#fffeaa77';
    oval(u,v,.035,.085,col,-.65); oval(u+.085,v,.03,.07,col,.5);
  }
  const paths = {
    mahalle: [[0,16, 0,4, 0,-1, -6.5,-1.5], [0,6, 5,4, 6,-2, 15.9,0],[-.9,3, 4,.7, 5,-5.5, 5,-6.5],[-.4,4, -7,3.8, -12,5, -12,0],[-5,-1,-2,1, .2,-5,1.5,-5.5], [1,-5,3.9,-6.5,3.9,-13,0,-15.8]],
    okul: [[0,15, 1,3,-2,2,0,-7],[-15,0,-3,-2,2,1,15,0]],
    cami: [[-15,0,-1,0,-4,3,0,15],[0,0,0,-2,0,-2,0,-5]],
    sahil:[[-15,0,-2,1,-1,2,0,-15], [0,0,3,-2,4,4,10,1]]
  };
  p.lineCap='round'; p.lineJoin='round';
  if (r > 5) {
    for (const [color,width] of [['#65975655',1.91],['#edb87f',1.79],['#f1cf9a',1.65]]) {
      p.beginPath();
      for (const [u,v,...rest] of paths[region]) { p.moveTo(u,v); p.bezierCurveTo(...rest); }
      p.lineWidth=width; p.strokeStyle=color; p.stroke();
    }
    for (const [u,v,a,b,d,e,f,g] of paths[region]) {
      for(let i=0;i<130;i++) {
        const t=rand(), s=1-t, k=3*t*s;
        const X=s*s*s*u+k*(s*a+t*d)+t*t*t*f, Z=s*s*s*v+k*(s*b+t*e)+t*t*t*g;
        oval(X+(rand()-.5)*2,Z+(rand()-.5)*2,.03+rand()*.11,.025+rand()*.06,i%2?'#fff5d877':'#bf885944',rand());
      }
    }
  }
  // Sıcak, renkli bir ortam gölgesi; düşük güçte dinamik gölgeler kapansa da kalır.
  for (const o of colliders) {
    if(o.island || o.smash || o.camera === false) continue;
    const cyl = o.type==='cyl', u=(cyl?o.x:(o.min.x+o.max.x)/2)-x, v=(cyl?o.z:(o.min.z+o.max.z)/2)-z;
    if (Math.hypot(u,v)>r+.4) continue;
    const w=cyl?o.r:(o.max.x-o.min.x)/2,h=cyl?o.r:(o.max.z-o.min.z)/2;
    if(w+h>8) continue;
    p.save();p.translate(u-.15,v);p.scale(w*1.25+.85,h*1.25+.65);
    const g=p.createRadialGradient(0,0,.12,0,0,1);
    g.addColorStop(0,'#28524677'); g.addColorStop(1,'#276c5100');
    p.fillStyle=g; p.fillRect(-1,-1,2,2);p.restore();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  const geo = new THREE.CircleGeometry(r-.02,40);
  geo.rotateX(-Math.PI/2);
  const floor=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map}));
  floor.position.set(x,1.012,z); floor.receiveShadow=true;scene.add(floor);
  // Çim yerleştirirken patikanın genişliğini de hesaba kat.
  const clear=[];
  if (r>5) for(const [u,v,a,b,d,e,f,g] of paths[region]) for(let i=0;i<=18;i++){
    const t=i/18,s=1-t,k=3*t*s;
    clear.push({x:x+s*s*s*u+k*(s*a+t*d)+t*t*t*f,z:z+s*s*s*v+k*(s*b+t*e)+t*t*t*g,r:1.1});
  }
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
    const a=w/2+.35,b=d/2+.35, ridge=Math.max(.3,Math.min(a-b+.3,a*.6));
    for(let j=0;j<5;j++){
      const t=(j+.1)/5;
      const len=a*(1-t)+ridge*t;
      for (const s of [-1,1]) {
        block(root,0,h+.07+t*1.15,s*b*(1-t),len*2,.055,.07,col);
        for(let k=-Math.floor(len/.42);k<=Math.floor(len/.42);k++){
          if(Math.abs(k*.42)>len-.5)continue;
          block(root,k*.42,h+.18+t*1.15,s*b*(.9-t),.023,.022,b*.2,col).rotation.x=s*Math.atan(1.15/b);
        }
      }
    }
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
  function flags(from,to,sag,num){
    const at=t=>[from[0]+t*(to[0]-from[0]),from[1]+t*(to[1]-from[1])-4*t*(1-t)*sag,from[2]+t*(to[2]-from[2])];
    const dir = new THREE.Vector3();
    for(let i=0;i<num;i++){
      const a=at(i/num), b=at((i+1)/num), c=at((i+.5)/num);
      dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const cord=mesh(new THREE.CylinderGeometry(.019,.019,dir.length()+.02,5),'#774f40',...c,scene);
      cord.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
      if(!i || i===num-1) continue;
      const l=at((i+.12)/num), r=at((i+.88)/num);
      c[1]-=.58; c[2]+=.09;
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute([...l,...c,...r,...r,...c,...l],3));g.computeVertexNormals();
      mesh(g,colors[i%colors.length],0,0,0,scene);
    }
  }
  flags([-6.3,5.5,-4.8],[6.5,5.1,-8.6],.65,18);
  flags([-11.8,4,5],[-8.7,5.1,-4],.8,12);
  flags([7.5,5.1,-8.6],[11,4,-1],.7,10);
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
export function flyingBalloon(scene) {
  const rig=new THREE.Group();
  const c=new THREE.Color();
  const geo=new THREE.SphereGeometry(1,32,16).toNonIndexed(), pos=geo.attributes.position;
  const colors=[];
  for(let i=0;i<pos.count;i+=3) {
    const angle=Math.atan2(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2),pos.getX(i)+pos.getX(i+1)+pos.getX(i+2));
    c.set(['#f45c51','#fff2c9','#ef8753','#ffd056'][Math.floor((angle/Math.PI+1)*8)%4]);
    colors.push(...c.toArray(),...c.toArray(),...c.toArray());
    for(let j=i;j<i+3;j++) {
      const v=pos.getY(j), k=1+Math.min(v,0)*.35;
      pos.setXYZ(j,pos.getX(j)*k,1.1*v,pos.getZ(j)*k);
    }
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  mesh(geo,toon('#fff',{vertexColors:true}),0,0,0,rig);
  mesh(new THREE.CylinderGeometry(.29,.22,.32,8),'#a36436',0,-1.35,0,rig);
  mesh(new THREE.CylinderGeometry(.28,.25,.32,8),'#f4c568',0,-1.07,0,rig);
  rig.scale.setScalar(2.8);scene.add(rig);
  return (time)=>{rig.position.set(8+Math.sin(time*.042)*6,10.4+Math.sin(time*.7)*.65,-34);rig.rotation.y=time*.1;};
}
