// Haritada görünen çizgiler, ayak sesleri ve fizik tek eğri tanımını paylaşır.
export const PATHS = {
  mahalle: [[0,16, 0,13, 0,8, 0,7], [0,7, -2.2,4.3, -4.4,1.45, -6.5,-1.2], [0,9, 5,4, 6,-2, 15.9,0],[3.25,5.6, 4,.7, 5,-5.5, 5,-6.5],[-6.5,-1.2, -9,1.5, -11.5,2, -12,0],[-5,-1,-2,1, .2,-5,1.5,-5.5], [1,-5,3.9,-6.5,3.9,-13,0,-15.8],[-12,0,-13,0,-15,0,-16,0],[11.2,7,12,10,14,9,14,11]],
  okul: [[0,15, 1,3,-2,2,0,-7],[-15,0,-3,-2,2,1,15,0]],
  cami: [[-15,0,-1,0,-4,3,0,15],[0,0,0,-2,0,-2,0,-5]],
  sahil:[[-15,0,-2,1,-1,2,0,-15], [0,0,3,-2,4,4,10,1],[0,0,7,3,9,0,15,0]],
};

export const FEEL=Object.freeze({
  tas:    {run:1.10, accel:1.28, brake:1.36, grip:1.15, top:1.11},
  cim:    {run:.96,  accel:1.00, brake:1.08, grip:.93, top:.93},
  kum:    {run:.76,  accel:.72,  brake:1.45, grip:.71, top:.74},
  ahsap:  {run:1.03, accel:1.14, brake:1.15, grip:1.04, top:1.02},
  asfalt: {run:1,accel:1,brake:1,grip:1,top:1},
});

export function surfaceMap(W) {
  const islands=W.islands.map(i=>{
    const route=[];
    if(i.r>5) for(const [x,z,a,b,c,d,e,f] of PATHS[i.region]){
      for(let j=0;j<=40;j++){
        const t=j/40,s=1-t,k=3*s*t;
        route.push([i.x+x*s*s*s+k*(s*a+t*c)+e*t*t*t,i.z+z*s*s*s+k*(s*b+t*d)+f*t*t*t]);
      }
    }
    return {...i,route};
  });
  return (x,z,support)=>{
    if (support?.dock || W.onPier(x,z)) return 'ahsap';
    if (support?.beach) return 'kum';
    if (support?.path) return 'ahsap';
    for (const i of islands){
      if((x-i.x)**2+(z-i.z)**2>i.r*i.r)continue;
      if(i.region==='mahalle' && Math.abs(x-W.garage.x)<2.35 && Math.abs(z-W.garage.z)<3.2)return 'asfalt';
      for(let j=0;j<i.route.length;j++){
        const [u,v]=i.route[j];
        if((x-u)**2+(z-v)**2<1.21)return 'tas';
      }
      return 'cim';
    }
    return 'ahsap';
  };
}
