import * as THREE from 'three';
import {mesh} from './props.js';
import {toon} from './bear.js';

const box=new THREE.BoxGeometry(), leaf=new THREE.IcosahedronGeometry(1,0), round=new THREE.IcosahedronGeometry(1,1);
const palette=['#fe5392','#f0436d','#e63473','#f186b1','#ffbdca'];
const tint=['#186d58','#288769','#55a65d','#72b851'];
export function block(root,x,y,z,a,b,d,color){
  const o=mesh(box,color,x,y,z,root);o.scale.set(a,b,d);return o;
}
export function bush(root,x,y,z,r,col,soft=false){
  const m=mesh(soft?round:leaf,col,x,y,z,root);m.scale.setScalar(r);return m;
}
export function line(root,from,to,r,color,sides=6){
  const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),d=b.clone().sub(a);
  const m=mesh(new THREE.CylinderGeometry(r,r,d.length(),sides),color,...a.lerp(b,.5).toArray(),root);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return m;
}
function glass(){
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  const fill=g.createLinearGradient(0,0,0,128);
  fill.addColorStop(0,'#0c3a54');fill.addColorStop(.57,'#217998');fill.addColorStop(1,'#7ecec4');
  g.fillStyle=fill;g.fillRect(0,0,128,128);
  for(const [a,w] of [[48,13],[70,28],[109,5]]){
    g.fillStyle='#f7f5d775';g.beginPath();g.moveTo(a,0);g.lineTo(a+w,0);g.lineTo(a+w-90,128);g.lineTo(a-90,128);g.fill();
  }
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshPhongMaterial({map,shininess:60,specular:'#ccfaff'});
}

// Cumbalar, panjurlar, döşeme, yuvarlak kiremit ve begonvil aynı duvarların üstünde.
// Eski bina duvarları ve çarpışma sınırları değiştirilmez.
export function villas(scene, homes, board, ward){
  const pane=glass();
  let seed=835;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function flowers(root,x,y,z,n=12){
    for(let i=0;i<n;i++){
      const a=x+(rand()-.5)*.78, b=y+(rand()-.5)*.34;
      bush(root,a,b,z+.08,.115+rand()*.07,tint[i%4]);
      if(i%4)bush(root,a,b+.035,z+.19,.065+rand()*.06,palette[i%5]);
    }
  }
  for(const [i,[root,w,h,d]] of homes.entries()){
    const trim=i?'#256f88':'#167f79',blue=i?'#174968':'#095952',shade=i?'#8cd7d7':'#ffe4ac';
    const e=d/2, r=w/2, z=e+.03;
    // Fuga aralığı ile boyalı ahşap kaplamalar.
    for(let row=0;row<h/.18;row++){
      const y=.1+row*.18;
      block(root,0,y,e+.015,w-.13,.166,.023,shade);
      for(const s of [-1,1])block(root,s*(r+.012),y,0,.02,.165,d-.1,shade);
    }
    for(const s of [-1,1]){
      block(root,s*(r-.05),h/2,e+.062,.13,h,.085,trim);
      for (const [u,v,pw,ph,depth] of [[s*w*.3,1.29,Math.max(.62,w*.14),.84,.09],[s*w*.3,h*.83+.02,Math.max(.62,w*.14)*.85,.5,.09]]){
        const zp=z+depth;
        block(root,u,v,zp,pw+.095,ph+.105,.045,'#fff4dc');
        block(root,u,v,zp+.025,pw,ph,.04,pane);
        for(const sx of [-1,1]){
          const fx=u+sx*(pw*.5+.065+pw*.19);
          block(root,fx,v,zp+.09,pw*.4,ph+.07,.07,blue).rotation.y=-sx*.23;
          for(let j=0;j<5;j++)block(root,fx,v+ph*(j-2)*.18,zp+.138,pw*.36,ph*.14,.055,trim).rotation.y=-sx*.23;
        }
        block(root,u,v,zp+.065,.036,ph,.04,'#fff8ea');
        block(root,u,v+.06,zp+.065,pw,.036,.04,'#fff8ea');
        block(root,u,v-ph/2-.06,zp+.07,pw+.26,.09,.27,blue);
        block(root,u,v+ph/2+.085,zp+.095,pw+.23,.10,.32,trim);
        if(v<2)flowers(root,u,v-ph/2-.075,zp+.12,14);
      }
      block(root,s*.68,1.5,z+.145,.11,.32,.15,'#493832');
      block(root,s*.68,1.5,z+.23,.09,.22,.1,'#ffd266');
    }
    const by=h*.66+.07,bh=Math.min(.9,h-by-.12),bw=Math.min(1.7,w*.28);
    block(root,0,by+bh/2,e+.35,bw+.04,bh+.1,.07,trim);
    block(root,0,by+bh/2,e+.395,bw-.15,bh-.08,.055,pane);
    for(const s of [-1,1])block(root,bw*.14*s,by+bh/2,e+.45,.05,bh,.06,'#fff2ce');
    block(root,0,by+.015,e+.44,bw+.13,.12,.19,blue);
    for(let j=-1;j<=1;j++)flowers(root,j*.45,by,e+.38,8);
    for(let j=-4;j<=4;j++){
      const m=block(root,j*.17,2.13,z+.38,.168,.065,.68,j%2?'#fff1d2':'#e55b43');
      m.rotation.x=.21;
      block(root,j*.17,2.01,z+.7,.168,.13,.05,j%2?'#fff1d2':'#e55b43');
    }
    block(root,0,h-.055,0,w+.53,.14,d+.54,blue);
    block(root,0,h+.018,0,w+.65,.11,d+.65,'#ffdcac');
    const a=r+.35,b=e+.35,ridge=Math.max(.3,Math.min(a-b+.3,a*.6));
    const tiles=i?['#256990','#3181a2','#2e7691','#278eae']:['#d8553f','#e96647','#d04d3e','#f0794f'];
    for(const sign of [-1,1]){
      for(let j=0;j<7;j++){
        const t=j/7,T=(j+1)/7,len=a*(1-T)+ridge*T,y=h+.11;
        block(root,0,y+1.15*t,sign*b*(1-t),len*2+.6,.06,.12,tiles[0]);
        for(let k=-Math.floor(len/.215);k<=Math.floor(len/.215);k++){
          const u=k*.215, col=tiles[Math.floor(rand()*4)];
          line(root,[u,y+1.15*t,sign*b*(1-t)],[u,y+1.15*T,sign*b*(1-T)],.085,col,6);
        }
      }
    }
    for(const s of [-1,1]){
      const offset=i?-1:1;
      const x=s*(r-.2);
      for(let j=0;j<16;j++){
        const a=j/15;
        const y=h-.1-a*(s===offset?1.9:1.15);
        if(j%3===0)flowers(root,x-.12*s*Math.sin(a*5),y,e+.23,9);
        if(j%2===0)flowers(root,x-s*1.85*a,h-.04+.09*Math.sin(a*7),e+.45,9);
      }
    }
  }
  // Aile panosundaki fotoğraflar ve çocukların kendi kayıtları yerinde.
  for(let j=0;j<11;j++)block(board,(j-5)*.463,2.3,.102,.445,2.36,.025,j%2?'#ad7246':'#bc7f4b');
  for(const s of [-1,1])block(board,s*2.52,2.32,.14,.19,2.58,.15,'#633929');
  block(board,0,3.5,0,5.65,.21,.64,'#2e6563');
  block(board,0,3.64,0,5.45,.12,.48,'#56a497');
  block(board,0,1.26,.14,5.25,.2,.24,'#71412a');
  for(let j=0;j<7;j++)flowers(board,(j-3)*.71,1.34,.2,12);
  for(const s of [-1,1]){
    for(let j=0;j<4;j++)block(ward,s*(.13+.14*j),1.1,.444,.125,1.84,.026,j%2?'#c48551':'#d59051');
    block(ward,s*.35,1.95,.46,.6,.067,.04,'#ffe0a9');
    block(ward,s*.35,.25,.46,.6,.067,.04,'#ffe0a9');
  }
  for(const [x,z,s] of [[-10.9,-4,1],[-10.3,-6.7,.84],[-4.4,-7.8,1.05],[4.8,-9.8,.87],[9.9,-9.9,1.25],[11,-6.5,.86],[-13,2,.68]]){
    block(scene,x,2,z,.19,2,.19,'#76442b');
    for(let i=0;i<5;i++){
      const m=bush(scene,x,2.55+i*.69*s,z,.79*s,tint[(i+1)%3],true);
      m.scale.set(.84*s*(1-i*.12),1.28*s,.83*s*(1-i*.12));
    }
  }
  for(const [x,z] of [[-10.9,-3],[-4.6,-6.4],[8.9,-5.8],[-7.7,-1.8],[-6,1.9],[-7,2.3],[8,1],[8.8,1],[4.1,-6.2],[1.8,-6.7],[3.1,5],[-2.85,5.5]]){
    for(let i=0;i<6;i++)bush(scene,x+(rand()-.5)*1.15,1.23,z+(rand()-.5)*.6,.25+rand()*.18,tint[i%4],true);
    flowers(scene,x,1.56,z+.15,10);
  }
}

// Kıyıdaki sokaklar için alçak detaylı, statik, tek grup cepheler ve iki sıra yamaç.
export function city(scene){
  const colors=['#ffcc87','#eaa793','#d46e52','#cbe5d0','#efead7','#eedfa8','#90c3c9'];
  for(const side of [-1,1]){
    for(let i=0;i<49;i++){
      const x=(i-24)*3.6,z=side>0?66+5*Math.sin(i*.29):-77+Math.cos(i*.46)*4;
      const h=3.3+Math.sin(i*4.35)*1.27;
      block(scene,x,-.15,z,3.7,.86,9,'#878d7d');
      block(scene,x,h/2,z,3.25,h,3.2,colors[i%7]);
      block(scene,x,h,z,3.5,.17,3.6,'#fcf9df');
      const roof=mesh(new THREE.CylinderGeometry(.76,2.55,1.17,4),i%3?'#c2533b':'#845042',x,h+.65,z,scene);
      roof.rotation.y=Math.PI*.25;
      for(let k=0;k<3;k++)block(scene,x+(k-1)*.94,h*.64,z-side*1.63,.54,h*.35,.09,'#255764');
      const h2=8+Math.sin(i*.26)*4+Math.sin(i*1.31)*2;
      const m=bush(scene,x,-1.8,z+side*11,1,i%2?'#579d7a':'#46906a',true);m.scale.set(8,h2,8);
      const u=x+.86,y=h2*.68;
      block(scene,u,y,z+side*6,3.7,2.8,3.4,colors[(i+4)%7]);
      block(scene,u,y+1.55,z+side*6,3.9,.43,3.6,'#d06449');
      mesh(new THREE.ConeGeometry(1,5.3,6),'#176951',x-1.7,2.8,z-side*1.85,scene);
    }
  }
  // Boğaz köprüsünün ince askı halatları. Oynanır köprülerle karışmasın diye ufkun üstünde.
  for(const z of [-68,56]){
    const mid=z>0?-4:1;
    for(const s of [-1,1]){
      const x=mid+s*21;
      for(const dz of [-1,1]){
        block(scene,x,11,z+dz,.83,22,1,'#e7e3d1');
        block(scene,x,22,z+dz,.86,.38,1.05,'#c92f35');
      }
      for(const h of [9,15,21.75])block(scene,x,h,z,.95,.48,3,'#f3f2df');
    }
    block(scene,mid,8.3,z,108,.83,3.5,'#37626b');
    block(scene,mid,8.92,z,108,.33,3.7,'#f5f3df');
    function height(k){return Math.abs(k)<=21?10.7+11*(k/21)**2:9.1+12.6*((53-Math.abs(k))/32)**2}
    for(let j=-52;j<52;j+=2){
      line(scene,[mid+j,height(j),z],[mid+j+2,height(j+2),z],.14,'#f1e9d8');
      if(j%4===0)line(scene,[mid+j,9,z],[mid+j,height(j),z],.07,'#d9e3d9',4);
    }
  }
}
