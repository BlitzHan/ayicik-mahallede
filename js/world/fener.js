// Sarıyer'in batı feneri. Aynı ölçüler çizimi, çarpışmayı ve kurtarma noktasını belirler.
import * as THREE from 'three';
import {mesh} from './props.js';
import {block,line} from './sariyer.js';

const sea='#116777',cream='#fff3d4',red='#e04b36',honey='#ffc94b',wood='#784531';
const layout=[ // x, z, ayak yüksekliği, genişlik, derinlik
  [-5.6,32.6,1.041,5.6,5.2],[-10.8,33,1.90,4.35,4.55],
  [-16,33.6,2.78,4.3,4.5],[-21.2,32.95,3.67,4.3,4.4],[-27,33,4.54,6.3,6.2]
];

function paint(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'));
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  return new THREE.MeshBasicMaterial({map,transparent:true,alphaTest:.25,side:THREE.DoubleSide});
}
function disk(g,x,y,r,c){
  g.fillStyle=c; g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
}
function compass(g){
  for(const [r,c] of [[250,'#97501f'],[241,'#ffcf38'],[218,'#fff5bb'],[207,sea]])disk(g,256,256,r,c);
  g.translate(256,256);
  for(let i=0;i<24;i++){
    g.rotate(Math.PI/12);
    g.fillStyle=cream;g.fillRect(-4,162,8,i%3?18:32);
  }
  for(let i=0;i<8;i++){
    g.fillStyle=i%2?honey:i===0?'#ff644b':cream;
    g.beginPath();g.moveTo(-45,-40);g.lineTo(0,i%2?-110:-181);g.lineTo(45,-40);g.fill();
    g.rotate(Math.PI/4);
  }
  disk(g,0,0,57,honey);disk(g,0,0,37,red);
}

export function buildBeacon(scene,W,addBox,timber){
  const steps=layout.map(([x,z,y,w,d],index)=>({x,z,y,w,d,index}));
  const entry=steps[0],finish=steps.at(-1);
  const paws=paint(512,512,g=>{
    disk(g,256,256,254,cream);disk(g,256,256,234,sea);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;disk(g,256+Math.cos(a)*211,256+Math.sin(a)*211,7,honey);
    }
    disk(g,307,256,92,cream);
    for(const [x,y] of [[238,125],[162,207],[162,305],[238,387]]) disk(g,x,y,36,cream);
  });
  const rose=paint(512,512,compass);
  const flat=(x,y,z,side,mat)=>mesh(new THREE.PlaneGeometry(side,side).rotateX(-Math.PI/2),mat,x,y,z,scene);
  for(const f of steps){
    const {x,z,y,w,d,index:i}=f, a=w/2,b=d/2,col=i%2?red:sea;
    addBox(x-a,-.25,z-b,x+a,y,z+b,{fener:f,dock:i===0,camera:false});
    // Açık renkli borda ve iri pati, suyun üstünde iniş alanını gösterir.
    block(scene,x,y-.38,z,w,.54,d,col);
    block(scene,x,y-.31,z,w+.026,.105,d+.026,cream);
    block(scene,x,y-.08,z,w,.13,d,wood);
    const floor=new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2);
    const uv=floor.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*w/5,uv.getY(k)*d/5);
    mesh(floor,timber,x,y,z,scene);
    flat(x,y+.018,z,i===4?3.6:2.35,i===4?rose:paws);
    for(const s of [-1,1]){
      block(scene,x,y+.019,z+s*(b-.095),w,.035,.16,col);
      // Kırmızı-beyaz palamar babaları; ortadaki koşu çizgisi hep boş.
      for(const t of [-1,1]){
        const u=x+s*(a-.28),v=z+t*(b-.28);
        line(scene,[u,-.4,v],[u,y+.13,v],.17,wood,8);
        line(scene,[u,y-.08,v],[u,y+.15,v],.18,cream,8);
        line(scene,[u,y+.15,v],[u,y+.23,v],.19,red,8);
      }
      if(i>0)line(scene,[x-s*(a-.36),0,z+b-.3],[x+s*(a-.36),y-.55,z+b-.3],.093,wood);
      if(i<4){
        const u=x-a+.3;
        line(scene,[u+.37,y+.04,z+s*.68],[u,y+.04,z],.081,cream);
      }
    }
  }
  // Yalnız girişte flama: terasın arkasını kamera manzarası için boş tut.
  {
    const f=entry,z=f.z+f.d/2-.2,top=f.y+3.12;
    for(const s of [-1,1]){
      const x=f.x+s*(f.w/2-.23);
      line(scene,[x,f.y,z],[x,top,z],.078,sea);
      mesh(new THREE.SphereGeometry(.135,8,6),honey,x,top,z,scene);
    }
    const at=t=>[f.x+(t-.5)*(f.w-.46),top-.13-Math.sin(t*Math.PI)*.47,z];
    for(let j=0;j<9;j++){
      const a=at(j/9),b=at((j+1)/9),c=at((j+.5)/9);
      line(scene,a,b,.025,cream);c[1]-=.48;
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...c,...b,...a],3));
      geo.computeVertexNormals();mesh(geo,[red,cream,sea,honey][j%4],0,0,0,scene);
    }
  }
  const sign=paint(768,180,g=>{
    g.fillStyle=sea;g.fillRect(0,0,768,180);
    g.lineWidth=10;g.strokeStyle=honey;g.strokeRect(6,6,756,168);
    g.font='bold 98px sans-serif';g.fillStyle=cream;g.textAlign='center';g.textBaseline='middle';
    g.fillText('FENER YOLU',384,96);
  });
  mesh(new THREE.PlaneGeometry(3.34,.78),sign,entry.x,2.48,35-.04,scene).rotation.y=Math.PI;
  for(const s of [-1,1])line(scene,[entry.x+s*1.43,1.1,35],[entry.x+s*1.43,2.61,35],.079,sea);
  // Fenerin gerçek silueti, kamera dönünce ayıcığı örtmesin.
  W.camOnly.push({type:'cyl',x:-27,z:27,r:1.78,y0:.6,y1:10.2});
  const prize=new THREE.Group();scene.add(prize);
  prize.position.set(finish.x,finish.y+1.45,finish.z);
  mesh(new THREE.PlaneGeometry(1.84,1.84),rose,0,0,0,prize);
  mesh(new THREE.TorusGeometry(.92,.068,6,32),honey,0,0,0,prize);
  const halo=new THREE.MeshBasicMaterial({color:'#ffe67c'});
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    mesh(new THREE.OctahedronGeometry(.095),halo,Math.sin(a)*1.2,Math.cos(a)*1.2,.04,prize);
  }
  W.fener={
    entry,finish,steps,prize,
    approach: {x:entry.x,z:entry.z,beacon:true},
    atTurn:({x,z})=>x>=-9 && x<=3 && z>25.4 && z<35.3,
    update(t){
      if(!prize.visible)return;
      prize.position.y=finish.y+1.52+.16*Math.sin(t*2.7);
      prize.rotation.y=Math.PI/2+.48*Math.sin(t*1.8);
      prize.rotation.z=.12*Math.sin(t*1.6);
    }
  };
}
