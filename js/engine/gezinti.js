// Defter girişe kadar yardım eder; üst kısımda yön hep oyuncunundur.
// Yön vermeden zıplarsa, tek sıçrayış boyunca sıradaki yere nişan al.
import {createJournal} from '../ui/kesif.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createTrips({W,store,onPause,onTravel,onReturn,onArrive,onStamp}){
  const world=W.discovery, routes=[...world.routes,world.lookout];
  let route=null, ready=false, index=-1, arrived=false, queued=false, assist=null;
  let profileId, lastStamp, viewState, target;
  const journal=createJournal({store,routes:world.routes,lookout:world.lookout,onGo:select,onPause});

  function sync(){
    journal.sync();
    profileId=store.activeProfile()?.id;
    lastStamp=null;clear();
  }
  function clear(){
    route=target=assist=null;
    ready=arrived=queued=false;
    index=-1;
  }
  function end(){
    const back=ready && route?.entry;
    clear();
    onReturn(back);
  }
  function select(id){
    const next=routes.find(r=>r.id===id);
    if(next===world.lookout && !journal.isUnlocked())return;
    if(route)end();
    if(!next)return;
    route=next;
    target={...route.entry,trip:true,name:route.name};
    onTravel(target);
  }
  function render(t,dt,b){
    if(lastStamp!==journal.state()){
      lastStamp=journal.state();viewState={...lastStamp,profileId};
    }
    world.update(t,dt,b,viewState);
  }
  function next(){
    if(!route)return null;
    const steps=route.steps;
    if(walking())return route.goal;
    return steps[Math.min(steps.length-1,index+1)];
  }
  function walking(){
    return route===world.lookout&&index>=0 ||
      route?.id==='orman'&&index>=2&&route.open ||
      index===route?.steps.length-1;
  }
  function face(b){
    const a=next();
    if(!a||arrived)return;
    const yaw=Math.atan2(b.pos.x-a.x,b.pos.z-a.z);
    b.pan={yaw,pitch:.405,left:1.15};
    b.facing=yaw+Math.PI;
  }
  function observe(b){
    if(!b?.grounded)return;
    const floor=b.groundCollider;
    if(!floor)return;
    const found=floor.discovery && routes.find(r=>r.id===floor.discovery);
    if(found && found!==route){
      clear();route=found;
    }
    if(!route)return;
    const near=distance(b.pos,route.entry)<1.05;
    if(!ready && (near || found)){
      ready=true;onArrive();
      if(!found){
        b.safe={x:b.pos.x,y:b.pos.y,z:b.pos.z};face(b);
      }
    }
    if(!ready)return;
    if(!found && (floor.island||floor.dock)){
      if(distance(b.pos,route.entry)>3.75){clear();onArrive();return}
      index=-1;assist=null;return;
    }
    if(found && floor.stepIndex!==index){
      index=floor.stepIndex;
      if(assist?.jump)assist=null;
      if(!walking()||index===0||route.id==='orman'&&index===2)face(b);
    }
    if(!arrived && route.reached(b)){
      arrived=true;assist=null;b.pan=null;
      if(route===world.lookout || journal.complete(route.id))onStamp(route);
    }
  }
  function request(){
    if(!ready)return;
    if(arrived)journal.open();
    else queued=true;
  }
  function steer(input,b,yaw,dt){
    const tap=queued;queued=false;
    if(arrived)return input;
    const manual=Math.hypot(input.move.x,input.move.y)>.14;
    if(manual || input.dashPressed || input.camDrag || input.recenter)assist=null;
    if((tap||input.jumpPressed) && b.grounded && !manual && !input.dashPressed){
      assist={jump:!walking(),time:0};
    }
    if(!assist)return input;
    const a=next(),dx=a.x-b.pos.x,dz=a.z-b.pos.z;
    const d=Math.hypot(dx,dz),jump=assist.jump,age=assist.time;
    assist.time+=dt;
    if(age>(jump?1.16:4) || (!jump&&d<.54) || (jump&&age>.12&&b.grounded)){
      assist=null;return input;
    }
    // Gerçek hız, ivme, yerçekimi ve çarpışma değişmez. Son metrede
    // frenleyerek hareketli salın yeni merkezini takip et.
    const k=(jump?Math.min(1,Math.sqrt(d*.72)):Math.min(.79,d*.8))/Math.max(.03,d);
    return {...input,move:{x:(dx*Math.cos(yaw)-dz*Math.sin(yaw))*k,y:(-dx*Math.sin(yaw)-dz*Math.cos(yaw))*k},
      jumpPressed:jump&&(age===0||input.jumpPressed),jumpHeld:jump&&(age<.36||input.jumpHeld)};
  }
  function prompt(b,yaw){
    const a=next(),dx=a.x-b.pos.x,dz=a.z-b.pos.z;
    const ang=Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw));
    const label=walking()?'İlerle':'Zıpla';
    return {ang,text:arrived?'Defteri aç':label+' · '+Math.min(route.steps.length,index+2)+'/'+route.steps.length};
  }
  return {sync,clear,end,render,observe,request,steer,prompt,
    get target(){return ready?null:target},
    get active(){return route?.id||''},
    get ready(){return ready},
    get arrived(){return arrived},
    update(visible,dt){journal.update({visible,active:arrived?'':route?.id||'',dt})}};
}
