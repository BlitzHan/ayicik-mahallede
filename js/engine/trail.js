import * as THREE from 'three';

// Yerdeki izler ve isteğe bağlı yürüme desteği aynı gerçek çarpışma haritasını kullanır.
// Kare başına rota aramak yerine yalnızca hedef, konum veya geçitler değişince yenileriz.
const N=159, STEP=.65, X=-38, Z=-66, COUNT=N*N;
const ux=i=>X+(i%N)*STEP, uz=i=>Z+Math.floor(i/N)*STEP;
const idx=(x,z)=>Math.round((x-X)/STEP)+Math.round((z-Z)/STEP)*N;
const d2=(x,z,u,v)=>(x-u)**2+(z-v)**2;
function makeGrid(W){
  const grid=new Uint8Array(COUNT);
  for(const o of W.islands) {
    if(o.r<5)continue;
    const r=o.r-.35;
    for(let i=0;i<COUNT;i++)if(d2(ux(i),uz(i),o.x,o.z)<r*r) grid[i]=1;
  }
  for(const o of W.colliders){
    if(o.disabled || o.island || o.carSelf || o.solid===false)continue;
    const c=o.type==='cyl', top=c?o.y1:o.max.y;
    if(top<.9)continue;
    const floor=top<=1.12;
    const pad = floor ? (o.dock ? .05 : -.3) : .56;
    const x0=Math.ceil(((c?o.x-o.r:o.min.x)-pad-X)/STEP),x1=Math.floor(((c?o.x+o.r:o.max.x)+pad-X)/STEP);
    const z0=Math.ceil(((c?o.z-o.r:o.min.z)-pad-Z)/STEP),z1=Math.floor(((c?o.z+o.r:o.max.z)+pad-Z)/STEP);
    for(let z=Math.max(z0,0);z<=Math.min(N-1,z1);z++)for(let x=Math.max(x0,0);x<=Math.min(N-1,x1);x++){
      if(!c || d2(x*STEP+X,z*STEP+Z,o.x,o.z)<(o.r+pad)**2)grid[z*N+x]=floor?1:0;
    }
  }
  return grid;
}
function solve(grid,p,t,car) {
  const start=idx(p.x,p.z);
  if(start<0 || start>=COUNT)return [];
  const q=new Int32Array(COUNT),prev=new Int32Array(COUNT).fill(-1);
  let head=0,end=1,closest=start,best=Infinity;
  prev[start]=start;q[0]=start;
  const valid=k=>grid[k] && (!car || d2(ux(k),uz(k),car.x,car.z)>1.42);
  const steps=[-1,1,N,-N,N+1,N-1,-N+1,-N-1];
  while(head<end) {
    const i=q[head++],d=d2(ux(i),uz(i),t.x,t.z);
    if(d<best){closest=i;best=d;if(d<.18)break}
    for(const s of steps){
      const j=i+s;
      if(prev[j]!==-1 || !valid(j))continue;
      if(Math.abs(s)>1 && Math.abs(s)!==N){
        const dz=s>0?N:-N;
        if(!valid(i+dz)||!valid(j-dz))continue;
      }
      prev[j]=i;q[end++]=j;
    }
  }
  const out=[];
  for(let i=closest;i!==start;i=prev[i])out.push({x:ux(i),z:uz(i)});
  return out.reverse();
}
function pawPrint() {
  const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
  for(const [x,y,r] of [[64,88,28],[20,60,12],[45,31,13],[82,31,13],[108,60,12]]){
    g.fillStyle='#166455';g.strokeStyle='#fff6be';g.lineWidth=7;
    g.beginPath();g.ellipse(x,y,r,r*.89,0,0,Math.PI*2);g.stroke();g.fill();
  }
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  return map;
}
export function createTrail(scene,W){
  const trail=new THREE.InstancedMesh(new THREE.PlaneGeometry(.68,.68).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:pawPrint(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),10);
  trail.frustumCulled=false;trail.visible=false;scene.add(trail);
  const o=new THREE.Object3D();
  let grid, stamp='', dest=null,prev={x:0,z:0},points=[],age=.8;
  function navigate(p,target,car,yaw,dt,follow,straight=false){
    trail.visible=false; age+=dt;
    if(!target)return null;
    const key=W.gates.map(g=>+g.open).join('')+':'+W.smashCrates.filter(c=>c.broken).length;
    if(!grid||key!==stamp){grid=makeGrid(W);stamp=key;dest=null}
    if(target!==dest || d2(p.x,p.z,prev.x,prev.z)>3 || (age>.6 && follow)){
      if(straight){
        // Açık başlangıç koridorunda ızgara basamakları yerine düz pati izi.
        const count=Math.ceil(Math.hypot(target.x-p.x,target.z-p.z)/.6);
        points=Array.from({length:count},(_,i)=>{
          const t=(i+1)/count;
          return {x:p.x+t*(target.x-p.x),z:p.z+t*(target.z-p.z)};
        });
      }else points=solve(grid,p,target,car);
      dest=target;prev={...p};age=0;
    }
    while(points.length && d2(p.x,p.z,points[0].x,points[0].z)<.25)points.shift();
    const dist=Math.hypot(p.x-target.x,p.z-target.z);
    const range=target.def||target.cube?2.05:target.lid?1.7:target.door?2.2:.8;
    const reached=dist<range;
    const aim=points[0] || target,dx=aim.x-p.x,dz=aim.z-p.z;
    const ang=Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dz*Math.cos(yaw)-dx*Math.sin(yaw));
    let n=0;
    if(!reached) for(let i=1;i<points.length && n<trail.instanceMatrix.count;i+=2){
      const a=points[i],b=points[i+1]||target;
      const angle=Math.atan2(a.x-b.x,a.z-b.z);
      const off=n%2?.13:-.13;
      o.position.set(a.x+Math.cos(angle)*off,1.081,a.z-Math.sin(angle)*off);
      o.rotation.y=angle;o.updateMatrix();trail.setMatrixAt(n++,o.matrix);
    }
    trail.count=n; trail.visible=n>0;trail.instanceMatrix.needsUpdate=true;
    return {ang,reached,canWalk:points.length>0 || dist<1.55};
  }
  return {navigate,hide(){trail.visible=false;dest=null}};
}
