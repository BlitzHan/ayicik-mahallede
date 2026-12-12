// Ayıcık Mahallede — çekirdek: başlık ekranı, oyun döngüsü, etkileşimler, ödüller.
import * as THREE from 'three';
import { createTrips } from './engine/gezinti.js';
import { createWind } from './world/ruzgar.js';
import { createTrail } from './engine/trail.js';
import { icon, paintControls, timeLabel } from './ui/festival.js';
import { store, loadBaseContent } from './core/store.js';
import { hasAffordableLocked, nextLockedGift, itemKey } from './core/catalog.js';
import { hasAffordableCarItem, normalizeCarConfig } from './core/carCatalog.js';
import { speak, stopSpeak, unlockAudio, npcVoice, isSpeaking } from './core/speech.js';
import { sfx } from './core/sfx.js';
import { normalizeContent } from './core/content.js';
import { createInput } from './engine/input.js';
import { createBody, resetMotion, stepBody, updateMovers, rayHit, groundHeightAt, TUNING } from './engine/physics.js';
import { createCarBody, stepCar } from './engine/carPhysics.js';
import { stepTrackCar } from './engine/trackPhysics.js';
import { createBear, collapse, toon } from './world/bear.js';
import { createCar } from './world/car.js';
import { buildTrack } from './world/tracks.js';
import { openWardrobe } from './ui/gardrop.js';
import { openGarage } from './ui/garaj.js';
import { openTrackPicker } from './ui/pistSec.js';
import { buildWorld, REGIONS, GROUND } from './world/world.js';
import { emojiSprite, npcModel, emojiTexture, cat, bird } from './world/props.js';
import { createParticles } from './world/particles.js';

const $ = id => document.getElementById(id);
const SAYI = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on'];
// Toplama görevlerinde eşya adı (icerik'te hedef.ad yoksa emojiden)
const ESYA_AD = { '🍎': 'elma', '🌷': 'çiçek', '✏️': 'kalem', '⚽': 'top', '🌾': 'buğday', '🐟': 'balık', '🥯': 'simit', '🍵': 'çay bardağı' };
const esyaAd = g => g?.hedef?.ad || ESYA_AD[g?.hedef?.ikon] || '';
const sayiSoz = n => cap(SAYI[n] || String(n));
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---------------- Kurulum ----------------

// Aynı yol işaretleri oyuncuyu aile görevine veya iskeleye götürür.
let pierTarget = null, firstGuide = null;
let trips, wind, journalOpen=false;
function pauseForJournal(open){
  if(open && (!inGame || paused || busy || firstGuide || activeTrack || inCar))return false;
  journalOpen=paused=open;
  document.body.classList.toggle('durdu',open);
  input.reset();clock.getDelta();
  if(open){endNpcSpeech();stopSpeak()}
  sfx.pauseWorld(open);
  return true;
}
function travelTo(entry){
  if(body.fener)backToPier();
  resetTrail();lastManualCam=time-4;lastProgress=time;manualTimer=0;
  goal=entry;follow=true;body.pan=null;
}
function returnFromTrip(entry){
  resetTrail();lastProgress=time;body.pan=null;
  if(!entry)return;
  // Yalnız giriş noktasına geri dönülür; bitişe hiçbir kestirme yok.
  body.safe={x:entry.x,z:entry.z,y:W.onPier(entry.x,entry.z)?1.041:GROUND};
  recover(body);
  body.facing=entry.yaw+Math.PI;
  body.pan={yaw:entry.yaw,pitch:.35,left:1.2};
}
function stampTrip(route){
  lastProgress=time;
  updateHud(false,true);
  player.triggerCelebrate?.();sfx.play('tada');
  fx.burst('confetti',body.pos.x,body.pos.y+1.6,body.pos.z);
  if(route===W.discovery.lookout)body.pan={yaw:-1.04,pitch:.23,left:1.65};
}
// Yalnız profil oluşturulduğunda açılır. Başka yöne yürümek de düğme kadar geçerli bir seçim.
function firstStep(guide=null){
  firstGuide=guide;
  document.body.classList.toggle('ilk-adim',!!guide);
  $('kesfet').hidden=!guide;
  for(const n of npcs)n.marker.visible=!guide || n===guide;
  if(!guide)return;
  camYaw=Math.atan2(body.pos.x-guide.x,body.pos.z-guide.z);
  body.facing=player.group.rotation.y=camYaw+Math.PI;
  guide.model.group.rotation.y=camYaw;
  camPitch=.355;
  camera.zoom=openingZoom();camera.updateProjectionMatrix();
  lastManualCam=time;
}
function openingZoom(){
  return camera.aspect<1 ? 1.14 : yatayTelefon.matches ? 1.31 : 1.43;
}
function checkFirstStep(){
  const a=firstGuide, start=W.spawn;
  const dx=body.pos.x-start.x, dz=body.pos.z-start.z;
  const vx=a.x-start.x,vz=a.z-start.z;
  const d=Math.hypot(vx,vz);
  if (inCar || busy || activeTrack || a.active || Math.abs(dx*vz-dz*vx)>d*2.1 ||
      dx*vx+dz*vz < -d*1.45 || dx*vx+dz*vz > d*(d+1.8)) firstStep();
}
const levels = ['fx-seviye','muzik-seviye','ses-seviye'];
function startPier(){
  if (paused || busy || inCar || !inGame || activeTrack) return;
  if(trips.active){trips.end();return}
  if(body.fener){backToPier();return}
  if (pierTarget) { resetTrail(); return; }
  const home=W.onPier(body.pos.x,body.pos.z);
  resetTrail();
  pierTarget={x:0,z:home ? 9.5 : 27,pier:true,home};
  goal=pierTarget; follow=true; manualTimer=0; lastProgress=time;
  lastManualCam=time-4;
  sfx.play('pop');
  $('iskele').blur();
}
function surfaceAudio(actor,speed,inp,dt){
  const {x,z}=actor.pos;
  let coast=0;
  if(activeTrack) coast=activeTrack.id==='gokkusagi'?0:.77;
  else if(actor.fener || W.onPier(x,z)) coast=1;
  else for(const i of W.islands) coast=Math.max(coast,1-Math.abs(Math.hypot(x-i.x,z-i.z)-i.r)/6.5);
  sfx.motion({surface:activeTrack?'asfalt':actor.surface,speed:Math.min(1,speed),coast,dt,
    driving:inCar, braking:inCar && inp.car.brake && actor.speed>.35,
    boosting:inCar && actor.boostTimer>0});
}
// Fener isteğe bağlıdır. Her iniş bir sonraki denemenin başlangıç noktası;
// keşif ödülü ve bakiyesi tek profil yazımında birlikte kaydedilir.
function landOnBeacon(step){
  const f=W.fener;
  body.safe={x:step.x,y:step.y,z:step.z};
  if(body.fener===step)return;
  if(step===f.entry && Math.hypot(body.pos.x-step.x,body.pos.z-step.z)>.85 &&
      (follow || body.pos.z<31.4))return;
  const guided=follow && goal?.beacon;
  body.fener=step;
  resetTrail();lastProgress=time;
  if(step===f.entry && guided){
    body.facing=-Math.PI/2;
    body.pan={yaw:Math.PI/2,pitch:.41,left:1.3};
  }
  if(step!==f.finish)return;
  body.pan={yaw:-.71,pitch:.24,left:1.5};
  if(!f.prize.visible)return;
  f.prize.visible=false;
  const pr=progress();
  if(pr.kesifler?.sariyerFeneri)return;
  store.saveProgress({kesifler:{sariyerFeneri:true},altin:(pr.altin||0)+15});
  coinCombo=0;announceCoins(15);updateHud(false,true);
  sfx.play('tada');player.triggerCelebrate?.();
  fx.burst('confetti',step.x,step.y+1.6,step.z);
}
function backToPier(){
  body.safe={x:W.fener.entry.x,y:W.fener.entry.y,z:27};
  body.pan=null;body.fener=null;recover(body);
  body.facing=Math.PI;camYaw=0;camPitch=.32;
  lastProgress=time; sfx.play('pop');
}
// Sadece gerçekten basılan, kenardan içerideki zemin güvenli sayılır.
// Vapur, sıçrama taşı ve kapalı adalar bir sonraki kurtarma noktasını değiştirmez.
function saveSafe(actor){
  if(!actor.grounded || !actor.groundCollider)return;
  const floor=actor.groundCollider, {x,y,z}=actor.pos;
  if(actor===body){
    if(floor.fener){trips.clear();landOnBeacon(floor.fener);return}
    if(floor.discovery && floor.checkpoint && !floor.path)actor.safe=floor.checkpoint;
    if(body.fener){body.fener=null;body.pan=null;resetTrail()}
  }
  if (actor.safe && Math.hypot(actor.safe.x-x,actor.safe.z-z)<.45)return;
  const inset=actor===carBody ? 1.15 : .78;
  if (!floor.dock && !floor.island)return;
  const region=W.regionAt(x,z);
  if(!region)return;
  if (!W.reachable().has(region.id)) {
    // İskeleden çift zıplamayla kıyıdaki yıldız kapısını atlama.
    recover(actor);
    return;
  }
  if (floor.dock ? !W.onPier(x,z,-inset) :
      floor.beach || Math.hypot(x-floor.x,z-floor.z)>floor.r-inset)return;
  actor.safe={x,y,z};
}
function recover(actor){
  const b=actor.safe || (actor===carBody ? W.carSpawn : W.spawn);
  Object.assign(actor.pos,{x:b.x,y:b.y+.35,z:b.z});
  Object.assign(actor,{grounded:false,groundCollider:null});
  if(actor===carBody) Object.assign(actor,{speed:0,vy:0,steer:0,boostTimer:0,reverseWait:0});
  else {
    resetMotion(actor);
    Object.assign(actor.vel,{x:0,y:0,z:0});
    Object.assign(actor,{dashTimer:0,buffer:0,bouncing:false,jumps:0,airBrakeUsed:false,pan:null});
  }
  resetTrail(); input.reset(); camGround=null;
}
let paused=false, finished=false, elapsed=0, assist=true, trail, follow=false, goal=null, nextGuide=0;
let camPull=6.65, camGround=null, manualTimer=0, noticeTimer, oldInput='';
const coarse=()=>matchMedia('(pointer:coarse)').matches || innerWidth<800;
function pauseGame(won=false){
  if(!inGame||busy||paused)return;
  paused=true;finished=won;resetTrail();
  sfx.pauseWorld(true);
  $('karisim').hidden=won;
  const mix=sfx.getVolume();
  [mix.sfx,mix.music,mix.voice].forEach((v,i)=>{$(levels[i]).value=Math.round(v*100)});
  document.body.classList.add('durdu');input.reset();stopSpeak();sfx.setEngine(false);
  $('odul').hidden=!won;
  $('bekle-baslik').textContent=won?'Şampiyonsun!':'Mola';
  $('devam').hidden=won;$('yeniden').hidden=!won;
  $('donus').textContent=activeTrack?'Mahalleye dön':'Ana menü';
  const trackId=activeTrack?.id;
  if(won && trackId){
    const old=progress().dereceler||{};
    const best=old[trackId];
    if(!best || elapsed<best)store.saveProgress({dereceler:{...old,[trackId]:elapsed}});
    $('bekle-not').textContent=timeLabel(elapsed)+'  ·  '+(!best||elapsed<best?'Yeni rekor!':'Rekor: '+timeLabel(best))+'  ·  +10 altın';
  } else $('bekle-not').textContent=activeTrack?activeTrack.def.ad+' · '+timeLabel(elapsed):
    (currentRegion?.ad||'Mahalle')+' · '+starCount()+' yıldız';
  $('bekle').showModal();
  (won?$('yeniden'):$('devam')).focus();
}
function resume(){
  $('bekle').close();paused=finished=false;sfx.pauseWorld(false);
  document.body.classList.remove('durdu');input.reset();clock.getDelta();
  document.activeElement?.blur();
}
function steerHelp(){
  assist=!assist;
  $('destek').setAttribute('aria-pressed',String(assist));
  $('destek').textContent=assist?'Viraj desteği ✓':'Serbest sürüş';
  $('destek').blur();
}
function startWalk(){
  if(paused||busy||!inGame||activeTrack||inCar)return;
  $('kisa-yol').blur();
  if(trips.ready){trips.request();return}
  if (body.fener) {backToPier();return}
  if (goal && Math.hypot(goal.x-body.pos.x,goal.z-body.pos.z)<2.25){
    const hit=nearestInteractable();
    if(hit&&(hit.n===goal||hit.s===goal)){follow=false;interact(hit);return;}
  }
  if(pierTarget){resetTrail();return;}
  follow=!follow;nextGuide=0;
  if(follow){sfx.play('pop');lastProgress=time;manualTimer=0}
}
function festivalSetup(){
  paintControls();
  $('kisa-yol').onclick=startWalk;
  $('iskele').onclick=startPier;
  $('kesfet').onclick=()=>firstStep();
  for(const id of levels) $(id).oninput=()=>sfx.setVolume(...levels.map(k=>Number($(k).value)/100));
  $('destek').onclick=steerHelp;
  $('devam').onclick=resume;
  $('yeniden').onclick=()=>{const track=activeTrack.id;resume();enterTrack(track)};
  $('donus').onclick=()=>{resume();activeTrack?leaveTrack():backToTitle()};
  $('bekle').oncancel=e=>{e.preventDefault();if(!finished)resume()};
  addEventListener('keydown', e=>{
    if(journalOpen||!inGame||busy||e.repeat||e.target.closest?.('input,select,textarea'))return;
    if(e.code==='Escape'||e.code==='KeyP'){
      e.preventDefault();if(paused){if(!finished)resume()}else pauseGame();
    } else if(!paused && e.code==='KeyG')startWalk();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame()});
  for(const b of document.querySelectorAll('#araclar button:not(#ev-dugme),#yildiz-sayac')){
    b.addEventListener('click',e=>{if(e.detail===0) b.dispatchEvent(new PointerEvent('pointerdown',{cancelable:true}));});
    if(b.id==='yildiz-sayac')b.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();e.stopPropagation();b.click()}});
  }
}
function resetTrail(){
  goal=null;pierTarget=null;follow=false;nextGuide=0;trail?.hide();
  $('kisa-yol').hidden=true;
}
function goalText(t){
  if(t.trip)return t.name;
  if(t.beacon)return 'Fener yolu';
  if(t===firstGuide)return 'Önce Anne Ayı’yla konuş';
  if(t.pier)return t.home?'Mahalleye dön':'İskeleye git';
  if(t.def)return t.def.ad+(t.active?.done?' · Teslim et':' · Konuş');
  if(t.sprite)return (t.npc.active?.gorev.hedef.ikon||'')+' '+cap(esyaAd(t.npc.active?.gorev))+' topla';
  if(t.cube)return 'Bulmacayı çöz';
  if(t.lid)return cap(regionById(t.region).anahtarAd)+' sandık';
  if(t.door)return 'Köprü · '+t.need+' yıldız';
  return cap(regionById(t.region).anahtarAd)+' anahtar';
}
function hudTick(dt,inp){
  if(firstGuide)checkFirstStep();
  trips.update(!busy&&!firstGuide&&!activeTrack&&!inCar,dt);
  // Kamera, oyun alanını açarken geri sıçramaz.
  const rush=inCar||busy||activeTrack?0:Math.max(body.stride*.45,body.dashing||body.carry>0?1:0);
  const zoom=firstGuide ? openingZoom() : 1-rush*.052;
  if(camera.zoom!==zoom){
    camera.zoom=Math.abs(camera.zoom-zoom)<.002 ? zoom : zoom+(camera.zoom-zoom)*Math.exp(-dt*6.2);
    camera.updateProjectionMatrix();
  }
  const mode=activeTrack?'track':inCar?'car':'walk';
  if(oldInput!==mode){
    oldInput=mode;
    $('tuslar').innerHTML=inCar?
      '<kbd>↑ ↓</kbd> Gaz / fren <kbd>← →</kbd> Dön <kbd>Boşluk</kbd> Turbo <kbd>H</kbd> Korna '+(activeTrack?'<kbd>P</kbd> Mola':'<kbd>X</kbd> İn'):
      '<kbd>WASD</kbd> Yürü <kbd>Boşluk</kbd> Zıpla <kbd>F</kbd> Atıl <kbd>F → Boşluk</kbd> Uzağa zıpla <kbd>E</kbd> Konuş <kbd>G</kbd> İzle <kbd>C</kbd> Kamera';
  }
  $('dash-dugme').classList.toggle('recharge',body.dashCd>0);
  $('araba-boost').classList.toggle('recharge',carBody.boostCd>0);
  const pierButton=$('iskele'), meter=$('surus');
  pierButton.classList.toggle('kesif-donus',trips.ready&&!inCar&&!activeTrack&&!busy);
  const nearPier=W.regionAt(body.pos.x,body.pos.z)?.id==='mahalle';
  const hidePier=inCar || busy || !!activeTrack || !!pierTarget || (!trips.ready && (!!trips.active || (!nearPier && !body.fener)));
  if(pierButton.hidden!==hidePier)pierButton.hidden=hidePier;
  if(!pierButton.hidden){
    const text=trips.ready?'Girişe dön':body.fener?'İskeleye dön':W.onPier(body.pos.x,body.pos.z)?'Mahalleye dön':'İskeleye git';
    if(pierButton.lastElementChild.textContent!==text)pierButton.lastElementChild.textContent=text;
  }
  meter.hidden=!inCar || busy || !!activeTrack;
  if(!meter.hidden){
    const surface=({cim:'Çim',kum:'Kum',tas:'Taş',ahsap:'Ahşap',asfalt:'Asfalt'})[carBody.surface]||'';
    const text=(carBody.speed<-.1?'R · ':'')+Math.round(Math.abs(carBody.speed)*3.6)+' km/sa · '+surface;
    if(meter.textContent!==text)meter.textContent=text;
  }
  if(inCar||busy||activeTrack){
    if(!$('kisa-yol').hidden || follow)resetTrail();
    return inp;
  }
  if(trips.ready){
    const hint=$('kisa-yol'),{text,ang}=trips.prompt(body,camYaw);
    hint.hidden=false;
    if($('rota-metin').textContent!==text){
      $('rota-metin').textContent=text;
      hint.setAttribute('aria-label',text);hint.setAttribute('aria-pressed','false');
    }
    const arrow=trips.arrived?'✓':'↑';
    if($('rota-yon').textContent!==arrow)$('rota-yon').textContent=arrow;
    $('rota-yon').style.transform='rotate('+(trips.arrived?0:ang)+'rad)';
    return trips.steer(inp,body,camYaw,dt);
  }
  if(body.fener){
    // Izgara yalnız düz yolu bilir. Su üstünde otomatik yürüyüp düşmek yerine
    // aynı düğme, görev durumunu değiştirmeden iskeleye döndürür.
    if($('gorev-sayac').hidden){
      $('kisa-yol').hidden=true;
      return inp;
    }
    const hint=$('kisa-yol');
    if(hint.hidden){
      hint.hidden=false;
      hint.setAttribute('aria-pressed','false');hint.setAttribute('aria-label','İskeleye dön');
      $('rota-metin').textContent='İskeleye dön';
      $('rota-yon').style.transform='none';$('rota-yon').textContent='↩';
    }
    return inp;
  }
  if(inp.move.x||inp.move.y||inp.dashPressed||inp.jumpPressed||inp.actionPressed){
    if(pierTarget)resetTrail();
    follow=false;
  }
  if(time>=nextGuide||!goal||goal.taken||goal.open||goal.sprite&&!goal.sprite.parent||goal.def&&goal.active&&!goal.active.done){
    const t=pierTarget || firstGuide || trips.target || guideTarget();
    if(t!==goal && follow && goal?.sprite)follow=false;
    goal=t;nextGuide=time+.45;
  }
  const hint=$('kisa-yol');
  hint.hidden=!goal;
  const nav=trail.navigate(body.pos,goal,carBody.pos,camYaw,dt,follow,!!firstGuide);
  if(!nav){follow=false;return inp}
  if(nav.reached||!nav.canWalk){
    if(pierTarget){resetTrail();return inp;}
    follow=false;
  }
  const text=follow?'Dur':goalText(goal);
  if($('rota-metin').textContent!==text)$('rota-metin').textContent=text;
  hint.setAttribute('aria-pressed',String(follow));
  hint.setAttribute('aria-label',follow?'Dur':text+' · Pati izlerini takip et');
  $('rota-yon').style.transform='rotate('+(nav.reached?0:nav.ang)+'rad)';
  $('rota-yon').textContent=nav.reached?'✓':'↑';
  // Küçük oyuncu ileriye basılı tutsa da konuşma mesafesini kaçırmasın.
  if(!follow && firstGuide && inp.move.y>0){
    const d=Math.hypot(body.pos.x-firstGuide.x,body.pos.z-firstGuide.z);
    const factor=Math.max(.25,Math.min(1,(d-1.55)/2.1));
    return {...inp,move:{x:inp.move.x,y:inp.move.y*factor}};
  }
  if(!follow)return inp;
  manualTimer+=dt;
  if(manualTimer>26){resetTrail();return inp}
  return {...inp,move:{x:Math.sin(nav.ang)*.68,y:Math.cos(nav.ang)*.68}};
}
function raceClock(u){
  const label=timeLabel(elapsed);
  if($('sure').textContent!==label)$('sure').textContent=label;
  $('serit').firstElementChild.style.transform='scaleX('+((lapState.lap-1+(lapState.cp===0&&u>.85?0:u))/lapState.total)+')';
}
function announceCoins(n){
  const el=$('kazanc');el.textContent='+'+n+(coinCombo>1?'  ×'+(coinCombo+1):'');
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{el.textContent=''},820);
}


const canvas = $('sahne');
function webglError() {
  const box=$('yukleniyor')||$('hazirlik');box.hidden=false;
  box.textContent='Bu oyun için WebGL 2 gerekiyor. Güncel Chrome, Edge, Firefox veya Safari ile açmayı dene.';
  box.style.cssText='font-size:20px;padding:30px;text-align:center;display:grid';
}
canvas.addEventListener('webglcontextcreationerror',webglError);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
const softGPU = (()=>{const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');return !!ext && /swiftshader|llvmpipe/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));})();
const targetPixelRatio = Math.min(devicePixelRatio,1.6,Math.sqrt(2100000/(innerWidth*innerHeight)));
renderer.setPixelRatio(softGPU ? Math.min(1,targetPixelRatio) : targetPixelRatio);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = !softGPU;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Karakterler gölge düşürür; dış hat (outline) ağları düşürmez
const castShadows = obj => obj.traverse(o => { if (o.isMesh && !o.userData.outline) { o.castShadow = true; o.receiveShadow = true; } });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 220);

// Yalnız kadrajı güncelle: yön, karakter ve süren görev yerinde kalır.
const yatayTelefon = matchMedia('(pointer:coarse) and (orientation:landscape) and (max-height:540px)');
let viewW=0, viewH=0;
function resize() {
  const w = innerWidth, h = innerHeight;
  if (!w || !h || (w === viewW && h === viewH)) return;
  viewW=w; viewH=h;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 69 : yatayTelefon.matches ? 60 : 56;
  if (firstGuide) camera.zoom = openingZoom();
  camera.updateProjectionMatrix();
  // Mola sırasında oyun döngüsü çizmez; boyutu değişen tuvali boş bırakma.
  if (paused) renderer.render(activeTrack?.scene || scene, camera);
}
addEventListener('resize', resize); resize();
// Telefon döndürme, adres çubuğu ve tam ekran geçişlerinde de boyutu yakala
window.visualViewport?.addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 200));
try { new ResizeObserver(resize).observe(document.documentElement); } catch (_) {}

const input = createInput();
let W = null;                 // dünya
let fx = null;                // parçacık efektleri
let content = null;
let player = null, body = null;
let car = null, carBody = null, carCollider = null;
let inCar = false, garageOpen = false;
let activeTrack = null, savedMahalleState = null;
let lapState = { lap: 1, total: 3, cp: 0 };
let carTrailT = 0, wasBrakingHard = false;
let npcs = [];                // {def, model, x, z, gorev, state}
let collectibles = [];        // görev eşyaları
let carriedKey = null;
let busy = false;             // bulmaca açık (ayı durur)
let talkingNpc = null;
let npcUtterance = 0;
let lastProgress = 0;         // son ilerleme anı (yol gösterici ok için)
let inGame = false;
let camYaw = 0, camPitch = 0.38, camDist = 7.5, lastManualCam = -10;
let currentRegion = null;
let strideDistance = 0;
let nextAmbience = 0;
let time = 0;
let coinCombo = 0, lastCoinTime = -10;
const burstCoins = [];
const announced = new Map();  // sesli uyarı bekleme süreleri

const prof = () => store.activeProfile();
const childName = () => prof()?.ad || '';
const progress = () => store.progress();

// ---------------- Başlık ekranı ----------------
const RENKLER = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#ec407a', '#6d4c41'];

function renderProfiles() {
  const box = $('profiller'); box.innerHTML = '';
  const list = store.profiles();
  const active = prof();
  for (const p of list) {
    const b = document.createElement('button');
    b.className = 'profil' + (active?.id === p.id ? ' secili' : '');
    b.setAttribute('aria-pressed', String(active?.id === p.id));
    b.style.borderColor = active?.id === p.id ? '' : p.renk;
    if (p.foto) b.style.backgroundImage = `url(${p.foto})`; else b.textContent = '🐻';
    b.innerHTML += `<small>${escapeHtml(p.ad)}</small>`;
    b.onclick = () => { unlockAll(); store.setActive(p.id); renderProfiles(); sfx.play('pop'); speak(p.ad); };
    box.appendChild(b);
  }
  $('ilk-kurulum').hidden = list.length > 0;
  $('oyna').hidden = list.length === 0;
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function setupFirstRun() {
  let renk = RENKLER[0];
  const box = $('ilk-renkler');
  const renkAdlari = ['Kırmızı', 'Turuncu', 'Sarı', 'Yeşil', 'Mavi', 'Mor', 'Pembe', 'Kahverengi'];
  RENKLER.forEach((c, i) => {
    const b = document.createElement('button'); b.style.background = c; if (c === renk) b.classList.add('secili');
    b.type = 'button';
    b.setAttribute('aria-label', renkAdlari[i]);
    b.setAttribute('aria-pressed', String(c === renk));
    b.onclick = () => {
      renk = c;
      for (const option of box.children) {
        option.classList.toggle('secili', option === b);
        option.setAttribute('aria-pressed', String(option === b));
      }
    };
    box.appendChild(b);
  });
  $('ilk-kurulum').querySelector('form').onsubmit = e => {
    e.preventDefault();
    const ad = $('ilk-ad').value.trim() || 'Ayıcık';
    const p = store.addProfile({ ad, renk, foto: null });
    store.setActive(p?.id ?? store.profiles().at(-1)?.id);
    renderProfiles(); startGame(true);
  };
}

function setupGear() {
  const g = $('ayar'); let timer = null;
  const start = e => {
    e.preventDefault(); g.classList.add('doluyor');
    timer = setTimeout(() => { g.classList.remove('doluyor'); openPanel(); }, 2000);
  };
  const cancel = () => { clearTimeout(timer); g.classList.remove('doluyor'); };
  g.addEventListener('pointerdown', start);
  g.addEventListener('pointerup', cancel); g.addEventListener('pointerleave', cancel); g.addEventListener('pointercancel', cancel);
}

async function openPanel() {
  try {
    const { openParentPanel } = await import('./parent/panel.js');
    await openParentPanel({ speak, sfx, onChange: refreshContent });
  } catch (err) { console.error('Ebeveyn paneli açılamadı', err); }
  renderProfiles();
}

function refreshContent() {
  content = normalizeContent(store.content());
  renderProfiles();
  if (W) loadPhotos();
}

let audioUnlocked = false;
function unlockAll() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  try { sfx.unlock(); } catch (_) {}
  unlockAudio();
}

// ---------------- Oyuna giriş ----------------
async function startGame(fresh=false) {
  unlockAll();
  if (!prof() || inGame || !$('hazirlik').hidden) return;
  $('hazirlik').hidden=false;
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  $('baslik').hidden = true;
  $('hud').hidden = false; $('kontroller').hidden = false;
  document.body.classList.add('oyunda');
  // Ekran yönünü ve tam ekranı zorlamadan, tarayıcı çubuklarıyla da oyna.
  if (!W) {
    W = buildWorld(scene);
    if(softGPU){for(const light of scene.children) if(light.isDirectionalLight) light.shadow.mapSize.set(768,768)}
    trips=createTrips({W,store,onPause:pauseForJournal,onTravel:travelTo,
      onReturn:returnFromTrip,onArrive:resetTrail,onStamp:stampTrip});
    wind=createWind(scene);
    trail=createTrail(scene,W);
    fx = createParticles(scene);
    player = createBear({ renk: prof().renk || '#e53935' });
    castShadows(player.group);
    scene.add(player.group); scene.add(player.shadow);
    car = createCar();
    castShadows(car.group);
    scene.add(car.group); scene.add(car.shadow);
    carCollider = { type: 'cyl', x: W.carSpawn.x, z: W.carSpawn.z, r: 0.72, y0: W.carSpawn.y, y1: W.carSpawn.y + 0.85, solid: true, carSelf: true };
    W.colliders.push(carCollider);
  }
  player.setScarf(prof().renk || '#e53935');
  const pr0 = progress();
  W.fener.prize.visible=!pr0.kesifler?.sariyerFeneri;
  player.setFur?.(pr0.kurk || 'klasik');
  player.setCostume(pr0.kostum || null);
  player.setGlasses?.(pr0.gozluk || null);
  player.setBack?.(pr0.sirt || null);
  player.setShirt(store.getShirt(pr0.gomlek)); castShadows(player.group);
  car.setConfig(normalizeCarConfig(pr0.araba));
  castShadows(car.group);
  carBody = createCarBody(W.carSpawn.x, W.carSpawn.y, W.carSpawn.z, Math.PI + 0.35);
  inCar = false;
  garageOpen = false;
  wasBrakingHard = false;
  carTrailT = 0;
  if (W.garage) { W.garage.parked = false; W.garage.doorOpen = 0; W.garage.lastReward = -99; }
  syncCarCollider();
  input.setMode('walk');
  sfx.setEngine(false);
  body = createBody(W.spawn.x, W.spawn.y, W.spawn.z);
  trips.sync();trips.render(time,0,body);
  body.facing = Math.PI; player.group.rotation.y = Math.PI;   // kuzeye, kameradan uzağa
  camera.zoom=1;camera.updateProjectionMatrix();
  camYaw=0; camPitch=.297; camDist=6.55;camGround=null;camPull=6.2;
  resetTrail();
  carriedKey = null;
  currentRegion = null;
  guideKey = '';
  lastProgress = time;
  strideDistance = 0;
  coinCombo = 0; lastCoinTime = -10;
  input.reset();
  setupNpcs();
  const first = fresh===true ? npcs.find(n=>n.def.id==='anne' && npcHasWork(n)) : null;
  firstStep(first);
  if (first) store.saveProgress({ogretici:true}); // Pati yolu ilk yürüyüşü gösterir; ikinci bir el/sesli yönlendirme gerekmez.
  applyProgress();
  updateFriends();
  loadPhotos();
  updateHud();
  syncMuteBtn();
  inGame = true;
  import('./puzzles/index.js').catch(() => {});
  try { renderer.compile(scene, camera); } catch (_) {}
  if(!softGPU)prebuildFriends();
  tick(1/60); $('hazirlik').hidden=true;
  const sessionBody = body;
  await speak(`Hoş geldin ${childName()}!`, { key: [`hosgeldin:${prof().id}`, 'hosgeldin'], alt: 'Hoş geldin!' });
  if (inGame && !busy && !paused && !inCar && !talkingNpc && body === sessionBody && !progress().ogretici) tutorial();
}

// İlk oyunda gösterimli anlatım: el animasyonu joystick'i, sonra zıplama düğmesini gösterir.
async function tutorial() {
  const hand = document.createElement('div');
  hand.className = 'ogretici-el joy'; hand.textContent = '👆';
  document.body.appendChild(hand);
  const sessionBody = body;
  const ended = () => !inGame || busy || inCar || paused || talkingNpc || follow || sessionBody !== body;
  const startPos = { ...body.pos };
  speak(coarse()?'Parmağını burada kaydır. Ayıcık yürüsün!':'Ok tuşlarıyla yürü. Pati izlerini takip et!');
  await waitUntil(() => ended() || Math.hypot(body.pos.x - startPos.x, body.pos.z - startPos.z) > 3, 20000);
  if (ended()) { hand.remove(); return; }
  hand.className = 'ogretici-el zipla';
  let jumped = false; const watch = setInterval(() => { if (body?.jumped || !body?.grounded) jumped = true; }, 30);
  speak(coarse()?'Şimdi sarı düğmeye bas. Hop, zıpla!':'Boşluk tuşuyla zıpla!');
  await waitUntil(() => ended() || jumped, 20000);
  clearInterval(watch); hand.remove();
  if (ended()) return;
  sfx.play('yes');
  store.saveProgress({ ogretici: true });
  await speak('Süper! Altınları topla, dostlarınla konuş!');
}
function waitUntil(fn, max) {
  return new Promise(res => { const t0 = performance.now(); const id = setInterval(() => { if (fn() || performance.now() - t0 > max) { clearInterval(id); res(); } }, 100); });
}

function backToTitle() {
  firstStep();
  if (activeTrack) leaveTrack();
  resetTrail();
  document.querySelectorAll('.bolge-adi,.yildiz-patlama,.ogretici-el').forEach(el=>el.remove());
  inGame = false; busy = false; inCar = false; garageOpen = false;
  input.setMode('walk');
  sfx.setEngine(false);
  endNpcSpeech();
  stopSpeak();
  sfx.music('baslik');
  $('baslik').hidden = false; $('hud').hidden = true; $('kontroller').hidden = true;
  document.body.classList.remove('oyunda');
  renderProfiles();
}

// İlerlemeyi dünyaya uygula: alınmış yıldızlar, açık sandıklar, kapılar
function applyProgress() {
  const pr = progress();
  for (const s of W.stars) { s.taken = !!pr.yildiz?.[s.id]; s.mesh.visible = !s.taken; }
  for (const c of W.chests) {
    const done = !!pr.yildiz?.[`${c.region}-sandik`];
    c.open = done; c.lid.rotation.x = done ? -1.9 : 0; c.hazine.visible = done;
  }
  refreshStones();
  for (const k of W.keys) {
    const done = !!pr.yildiz?.[`${k.region}-sandik`];
    k.taken = done; k.mesh.visible = !done;
  }
  for (const c of W.coins) { c.taken = false;Object.assign(c,c.origin); }
  for(const k of W.keys) k.mesh.position.set(k.x,k.y+.8,k.z);
  for(const f of friends){f.m.group.visible=false;f.m.shadow.visible=false}
  friends=[];
  for (const sc of W.smashCrates || []) {
    sc.broken = false; sc.mesh.visible = true;
    sc.collider.min.y = sc.y; sc.collider.max.y = sc.y + 1.15;
  }
  while (burstCoins.length) { const bc = burstCoins.pop(); scene.remove(bc.mesh); }
  updateGates(true);
}

// Yıldız sayısı (ve istenirse en yakın kapalı köprünün gereği) söylenir
async function yildizSoyle(kapiyla) {
  unlockAll();
  const n = starCount();
  await speak(`${sayiSoz(n)} yıldızın var.`);
  if (!kapiyla) return;
  let g = null, bd = Infinity;
  for (const x of W.gates) { if (x.open) continue; const d = Math.hypot(body.pos.x - x.x, body.pos.z - x.z); if (d < bd) { bd = d; g = x; } }
  if (g) await speak(`Köprü için ${SAYI[g.need] || g.need} yıldız lazım.`);
}
// "Ne yapmalıyım?": şimdiki hedef + yıldız sayısı
async function yardimSoyle() {
  unlockAll();
  if (!inGame || busy) return;
  const t = guideTarget();
  if (!t) { await yildizSoyle(false); return; }
  // Yardım istendiğinde aynı hedefi hem göster hem seslendir.
  lastProgress = time - 16;
  const info = guideInfo(t);
  guideKey = info.key;
  guideSpoke = time;
  updateGuide();
  await speak(info.text);
}

// ---------------- Yol gösterici ok ----------------
// Çocuk bir süre ilerleyemezse ayının önünde en yakın hedefi gösteren sarı ok belirir.
let guide = null;
function makeGuide() {
  const g = new THREE.Group();
  const m = toon('#ffd600', { emissive: '#7a5c00' });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 12), m); tip.rotation.x = Math.PI / 2; tip.position.z = 0.35; g.add(tip);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 10), m); shaft.rotation.x = Math.PI / 2; shaft.position.z = -0.2; g.add(shaft);
  g.visible = false; scene.add(g);
  return g;
}
function guideTarget() {
  const p = body.pos, ok = W.reachable();
  const near = list => { let b = null, bd = Infinity; for (const t of list) { const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < bd) { bd = d; b = t; } } return b; };
  if (carriedKey) { const c = W.chests.find(c => c.region === carriedKey.region && !c.open); if (c) return c; }
  const done = npcs.filter(n => n.active?.done); if (done.length) return near(done);
  if (collectibles.length) return follow && collectibles.includes(goal) ? goal : near(collectibles);
  const pr = progress();
  if(W.fener.atTurn(p) && (!follow || goal?.beacon))
    return W.fener.approach;
  const lists = [
    npcs.filter(n => ok.has(n.region) && npcHasWork(n)),
    W.stones.filter(s => ok.has(s.region) && !pr.yildiz?.[s.id]),
    W.keys.filter(k => ok.has(k.region) && !k.taken),
  ];
  for (const l of lists) if (l.length) return near(l);
  // Erişilebilir yerde iş kalmadı: kapalı köprüye yönlendir
  return near(W.gates.filter(g => !g.open && (ok.has(g.from) || ok.has(g.to)))) || null;
}
// Okun gösterdiği hedef için sesli ipucu: {key, text}
function guideInfo(t) {
  if (!t) return { key: '', text: '' };
  if (t.lid) { const a = regionById(t.region).anahtarAd; return { key: 'sandik', text: `${cap(a)} anahtarı ${a} sandığa götür!` }; }
  if (t.def) {
    if (t.active?.done) return { key: 'bekler' + t.def.id, text: `${t.def.ad} seni bekliyor! Topladıklarını ona götür.` };
    return { key: 'npc', text: `${t.def.ad} sana bir şey soracak. Oka doğru git!` };
  }
  if (t.sprite) {
    const a = t.npc.active, left = a ? a.need - a.got : 1, e = esyaAd(a?.gorev);
    return { key: 'topla' + left, text: e ? `${sayiSoz(left)} ${e} daha bul!` : `${sayiSoz(left)} tane daha bul!` };
  }
  if (t.cube) return { key: 'tas', text: 'Bulmaca taşı seni bekliyor. Oka doğru git!' };
  if (t.door) return { key: 'kapi', text: `Yeni köprüye git! Orada ${SAYI[t.need] || t.need} yıldız lazım.` };
  return { key: 'anahtar', text: 'Bir anahtar var. Oka doğru git, bul!' };
}
let guideKey = '', guideSpoke = -99;
function updateGuide() {
  if (!guide) guide = makeGuide();
  const idle = !trips.active && !firstGuide && !body.fener && !W.fener.atTurn(body.pos) && time - lastProgress > 15 && !busy && !talkingNpc && !follow;
  const t = idle ? guideTarget() : null;
  const dx = t ? t.x - body.pos.x : 0, dz = t ? t.z - body.pos.z : 0, d = Math.hypot(dx, dz);
  guide.visible = !!t && d > 3.5;
  if (!guide.visible) { guideKey = ''; return; }
  // Sesli ipucu: ok belirince bir kez, çocuk durgunsa ~45 sn'de bir tekrar
  const gi = guideInfo(t);
  if (!isSpeaking() && (gi.key !== guideKey || time - guideSpoke > 45)) {
    guideKey = gi.key; guideSpoke = time; speak(gi.text);
  }
  guide.position.set(body.pos.x + dx / d * 1.5, body.pos.y + 0.35 + Math.abs(Math.sin(time * 4)) * 0.15, body.pos.z + dz / d * 1.5);
  guide.rotation.y = Math.atan2(dx, dz);
}

// Yıldızı alınmış bulmaca taşı ✅ gösterir (yine oynanabilir, altın verir)
function refreshStones() {
  const pr = progress();
  for (const s of W.stones) {
    const want = pr.yildiz?.[s.id] ? '✅' : '🧩';
    if (s.icon.userData.e !== want) { s.icon.material.map = emojiTexture(want); s.icon.material.needsUpdate = true; s.icon.userData.e = want; }
  }
}

function starCount() { return Object.keys(progress().yildiz || {}).length; }

let kopruAcildi = false;   // yıldızdan sonra "Köprü açıldı!" denecek mi
function updateGates(silent = false) {
  const n = starCount();
  for (const g of W.gates) {
    g.sign.material.map.dispose?.();
    const fresh = makeSignTexture(`⭐ ${Math.min(n, g.need)}/${g.need}`);
    g.sign.material.map = fresh; g.sign.material.needsUpdate = true;
    if (silent && n < g.need) {
      g.open=false; g.door.position.y=0;g.sign.visible=true;
      g.collider.min.y=GROUND-4;g.collider.max.y=GROUND+14;
    }
    if (!g.open && n >= g.need) {
      g.open = true;
      g.collider.min.y = -50; g.collider.max.y = -49;
      g.opening = silent ? 1 : 0.0001;
      if (silent) g.door.position.y = -3.2;
      g.sign.visible = false;
      if (!silent) { sfx.play('open'); kopruAcildi = true; }
    }
    if (g.open && silent) { g.door.position.y = -3.2; g.sign.visible = false; }
  }
}
function makeSignTexture(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(255,255,255,.92)'; x.beginPath(); x.roundRect(0, 0, 256, 96, 48); x.fill();
  x.font = 'bold 56px ui-rounded, system-ui, sans-serif'; x.fillStyle = '#4a3311'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 128, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function loadPhotos() {
  const photos = [];
  if (prof()?.foto) photos.push(prof().foto);
  for (const f of content?.fotolar || []) if (f?.dataURL) photos.push(f.dataURL);
  W.photoFrames.forEach((fr, i) => {
    const src = photos[i];
    if (!src) { fr.material.map = emojiTexture(['❤️', '🏡', '🌷', '⭐'][i], 128, '#fff8e1'); fr.material.needsUpdate = true; return; }
    new THREE.TextureLoader().load(src, t => { t.colorSpace = THREE.SRGBColorSpace; fr.material.map = t; fr.material.needsUpdate = true; });
  });
}

// ---------------- NPC'ler ----------------
function setupNpcs() {
  for (const item of collectibles) scene.remove(item.sprite);
  collectibles.length = 0;
  announced.clear();
  showTask(null);
  for (const n of npcs) { scene.remove(n.model.group); scene.remove(n.model.shadow); }
  npcs = [];
  for (const r of REGIONS) {
    const slots = W.npcSlots[r.id] || [];
    const defs = content.npcler.filter(n => n.alan === r.alan).slice(0, slots.length);
    defs.forEach((def, i) => {
      const [x, z] = slots[i];
      const model = npcModel(def);
      model.group.position.set(x, GROUND, z);
      model.group.rotation.y = Math.atan2(r.x - x, r.z - z);
      model.shadow.position.set(x, GROUND + 0.02, z);
      castShadows(model.group);
      scene.add(model.group); scene.add(model.shadow);
      const marker = emojiSprite('💬', 0.70,'#fffae8'); marker.position.set(0, 2.3, 0); model.group.add(marker);
      const gorevler = content.gorevler.filter(g => g.npc === def.id);
      const ana = gorevler.find(g => g.ana) || null;
      npcs.push({ def, model, x, z, region: r.id, marker, gorevler, ana, line: 0, active: null, talking: false });
    });
    // Bölgenin ana görevi yoksa ilk görevi ana say
    const regionNpcs = npcs.filter(n => n.region === r.id);
    if (!regionNpcs.some(n => n.ana)) {
      const withG = regionNpcs.find(n => n.gorevler.length);
      if (withG) withG.ana = withG.gorevler[0];
    }
  }
  refreshMarkers();
}

function npcHasWork(n) {
  const pr = progress();
  if (n.active) return true;
  return !!pickTask(n);       // ana görev ya da bitmemiş başka bir görev
}
function refreshMarkers() {
  for (const n of npcs) {
    const want = n.active?.done ? '⭐' : n.active ? n.active.gorev.hedef.ikon : npcHasWork(n) ? '❗' : '💬';
    if (n.marker.userData.e !== want) {
      n.marker.material.map = emojiTexture(want,128,'#fffae8'); n.marker.material.needsUpdate = true; n.marker.userData.e = want;
    }
  }
}

function showTask(n) {
  const badge = $('gorev-sayac');
  const active = n?.active;
  badge.hidden = !active;
  if (!active) return;
  badge.textContent = active.done ? `${active.gorev.hedef.ikon} → ${n.def.ad} ⭐` :
    `${active.gorev.hedef.ikon} ${active.got}/${active.need}`;
}

function endNpcSpeech() {
  if (!talkingNpc) return;
  npcUtterance++;
  talkingNpc.talking = false;
  talkingNpc = null;
  stopSpeak();
}

function npcSay(n, text, options) {
  const turn = ++npcUtterance;
  talkingNpc = n;
  n.talking = true;
  speak(text, { voice: npcVoice(n.def.id), ...options }).finally(() => {
    if (turn === npcUtterance) { n.talking = false; talkingNpc = null; }
  });
}

async function talkTo(n) {
  n.model.group.rotation.y = Math.atan2(body.pos.x - n.x, body.pos.z - n.z);
  if (n.active?.done) {
    const g = n.active.gorev;
    n.active = null;
    showTask(npcs.find(other => other.active));
    await completeTask(n, g);
  } else if (n.active) {
    showTask(n);
    npcSay(n, n.active.gorev.anlatim, { key: 'gorev:' + n.active.gorev.id });
  } else {
    const g = pickTask(n);
    if (g) await startTask(n, g);
    else {
      const lines = n.def.konusmalar?.length ? n.def.konusmalar : ['Merhaba!'];
      const i = n.line++ % lines.length;
      npcSay(n, lines[i], { key: `npc:${n.def.id}:${i}` });
    }
  }
  refreshMarkers();
}

function pickTask(n) {
  const pr = progress();
  if (n.ana && !pr.yildiz?.[`${n.region}-gorev`]) return n.ana;
  const done = pr.gorevler || {};
  return n.gorevler.find(g => g !== n.ana && !done[g.id]) || null;
}

async function startTask(n, g) {
  if (g.tur === 'topla') {
    const need = g.hedef.adet;
    n.active = { gorev: g, need, got: 0, done: false };
    spawnCollectibles(n, g.hedef.ikon, need);
    showTask(n);
    sfx.play('pop');
    npcSay(n, g.anlatim, { key: 'gorev:' + g.id });
    return;
  }
  // Bulmaca görevi
  const def = (g.hedef?.bulmaca && content.bulmacalar.find(b => b.id === g.hedef.bulmaca)) || pickPuzzle(regionById(n.region).alan);
  if (!def) { await completeTask(n, g); return; }
  const res = await runPuzzle(def);
  if (res.solved) await completeTask(n, g);
}

async function completeTask(n, g) {
  const pr = progress();
  store.saveProgress({ gorevler: { ...(pr.gorevler || {}), [g.id]: true } });
  const id = g === n.ana ? `${n.region}-gorev` : `${n.region}-gorev-${g.id}`;
  spawnBurstCoins(n.x, GROUND + 1.4, n.z, 8);
  if (!pr.yildiz?.[id]) await awardStar(id, n.model.group.position);
}

// Zemin boş mu: ev, ağaç, taş gibi bir nesnenin içine eşya düşmesin
function freeSpot(x, z) {
  for (const c of W.colliders) {
    if (c.disabled || c.island || c.solid === false) continue;
    const top = c.type === 'cyl' ? c.y1 : c.max.y;
    if (top <= GROUND + 0.05) continue;
    const inside = c.type === 'cyl' ? Math.hypot(x - c.x, z - c.z) < c.r + 0.9
      : x > c.min.x - 0.9 && x < c.max.x + 0.9 && z > c.min.z - 0.9 && z < c.max.z + 0.9;
    if (inside) return false;
  }
  return Math.hypot(x - body.pos.x, z - body.pos.z) > 1.5;
}

function spawnCollectibles(n, ikon, count) {
  const r = regionById(n.region);
  for (let i = 0; i < count; i++) {
    // NPC çevresinde, ada içinde rastgele noktalar
    let x, z, tries = 0;
    do {
      const a = Math.random() * Math.PI * 2, d = 4 + Math.random() * 6;
      x = n.x + Math.cos(a) * d; z = n.z + Math.sin(a) * d; tries++;
    } while ((Math.hypot(x - r.x, z - r.z) > r.r - 2 || !freeSpot(x, z) || collectibles.some(it=>Math.hypot(x-it.x,z-it.z)<2.1)) && tries < 60);
    if (tries >= 60) { x = n.x + 2; z = n.z + 2; }
    const s = emojiSprite(ikon, 1.16, '#fffad5');
    s.position.set(x, GROUND + 0.9, z);
    scene.add(s);
    collectibles.push({ sprite: s, npc: n, x, z, phase: Math.random() * 6 });
  }
}

// ---------------- Bulmacalar ----------------
function regionById(id) { return REGIONS.find(r => r.id === id); }

const TACTILE_TUR = new Set(['say', 'hafiza', 'esles', 'sirala']);
function pickPuzzle(alan) {
  const pool = content.bulmacalar.filter(b => b.alan === alan);
  if (!pool.length) return null;
  const solved = progress().cozulen || {};
  const fresh = pool.filter(b => !solved[b.id]);
  const cand = fresh.length ? fresh : pool;
  const tactile = cand.filter(b => TACTILE_TUR.has(b.tur));
  return pick(tactile.length ? tactile : cand);
}

async function runPuzzle(def) {
  busy = true; input.reset();
  let res = { solved: false };
  try {
    const { openPuzzle } = await import('./puzzles/index.js');
    res = await openPuzzle(def, { speak, sfx, childName: childName() }) || res;
  } catch (err) { console.error('Bulmaca açılamadı', err); }
  if (res.solved) {
    const pr = progress();
    store.saveProgress({ cozulen: { ...(pr.cozulen || {}), [def.id]: true } });
  }
  busy = false; input.reset();
  return res;
}

async function useStone(st) {
  const def = pickPuzzle(regionById(st.region).alan);
  if (!def) { speak('Burada henüz bulmaca yok.'); return; }
  sfx.play('whoosh');
  const res = await runPuzzle(def);
  if (!res.solved) return;
  const pr = progress();
  const at = st.group.position.clone().add(new THREE.Vector3(0, 1.4, 0));
  spawnBurstCoins(at.x, at.y, at.z, 10);
  if (!pr.yildiz?.[st.id]) await awardStar(st.id, at);
  await maybeGiftUnlock();
}

async function maybeGiftUnlock() {
  const pr = progress();
  const solvedCount = Object.keys(pr.cozulen || {}).length;
  if (solvedCount % 2 !== 1) return;
  const gift = nextLockedGift(pr);
  if (!gift) return;
  const yeniEsya = [...new Set([...(pr.esya || []), gift.key || itemKey(gift.kat, gift.ad)])];
  const patch = { esya: yeniEsya };
  if (gift.kat === 'sapka') {
    patch.kostumler = [...new Set([...(pr.kostumler || []), gift.ad])];
    patch.kostum = gift.ad;
    player.setCostume(gift.ad);
  } else if (gift.kat === 'gozluk') {
    patch.gozluk = gift.ad;
    player.setGlasses?.(gift.ad);
  } else if (gift.kat === 'sirt') {
    patch.sirt = gift.ad;
    player.setBack?.(gift.ad);
  } else if (gift.kat === 'kurk') {
    patch.kurk = gift.ad;
    player.setFur?.(gift.ad);
  }
  store.saveProgress(patch);
  castShadows(player.group);
  player.triggerCelebrate?.();
  sfx.play('tada');
  fx?.burst('confetti', body.pos.x, body.pos.y + 1.5, body.pos.z);
  const el = document.createElement('div'); el.className = 'yildiz-patlama'; el.textContent = gift.ikon;
  document.body.appendChild(el); setTimeout(() => el.remove(), 2300);
  updateHud();
  speak(gift.soz || 'Sürpriz kostüm kazandın!', { key: 'kostum' });
}

// ---------------- Ödüller ----------------
let lastMsg = null;
async function awardStar(id, at) {
  const pr = progress();
  if (pr.yildiz?.[id]) return;
  store.saveProgress({ yildiz: { ...(pr.yildiz || {}), [id]: true } });
  const s = W.stars.find(x => x.id === id);
  if (s) { s.taken = true; s.mesh.visible = false; }
  lastProgress = time;
  sfx.play('star');
  player?.triggerCelebrate?.();
  fx?.burst('confetti', body.pos.x, body.pos.y + 1.5, body.pos.z);
  const el = document.createElement('div'); el.className = 'yildiz-patlama'; el.textContent = '⭐';
  document.body.appendChild(el); setTimeout(() => el.remove(), 2300);
  updateHud(true);
  updateGates();            // köprü sayacı hemen güncellensin
  refreshStones(); refreshMarkers();
  updateFriends(true);
  // Tek bir kesilebilir ödül sesi. Yeni etkileşimler ses kuyruğu oluşturmaz.
  const msgs = (content.aileMesajlari || []).filter(m => m?.metin);
  if (kopruAcildi) {
    kopruAcildi = false;
    const banner = document.createElement('div'); banner.className = 'bolge-adi'; banner.textContent = '🌉 Yeni Ada Açıldı!';
    document.body.appendChild(banner); setTimeout(() => banner.remove(), 2700);
    speak('Köprü açıldı! Hadi gidelim!');
  } else if (msgs.length) {
    const others = msgs.filter(m => m !== lastMsg);
    lastMsg = pick(others.length ? others : msgs);
    speak(lastMsg.metin, { key: lastMsg.sesKey || 'mesaj:' + lastMsg.id });
  } else {
    speak('Bir yıldız kazandın!', { key: `aferin-${1 + Math.floor(Math.random() * 3)}`, recordingOnly: true });
  }
}

function spawnBurstCoins(x, y, z, count = 3) {
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(W.coinGeo, W.coinMat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z);
    scene.add(mesh);
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const sp = 1.6 + Math.random() * 1.4;
    burstCoins.push({ mesh, x, y, z, vx: Math.cos(a) * sp, vy: 5.2 + Math.random() * 2.2, vz: Math.sin(a) * sp, age: 0 });
  }
}

function playComboCoin() {
  if (time - lastCoinTime < 1.35) coinCombo = Math.min(8, coinCombo + 1);
  else coinCombo = 0;
  lastCoinTime = time;
  const pitch = 1 + coinCombo * 0.065;
  sfx.play('coin', { pitch });
}

function addCoins(n) {
  announceCoins(n);
  const pr = progress();
  const altin = (pr.altin || 0) + n;
  store.saveProgress({ altin });
  updateHud(false, true);
}

function updateHud(starPop = false, coinPop = false) {
  const pr = progress();
  $('altin').textContent = pr.altin || 0;
  $('yildiz').textContent = starCount();
  const dot = $('gardrop-dugme')?.querySelector('.bildirim-nokta');
  if (dot) dot.hidden = !hasAffordableLocked(pr);
  const gDot = $('garaj-dugme')?.querySelector('.bildirim-nokta');
  if (gDot) gDot.hidden = !hasAffordableCarItem(pr);
  if (starPop) bump('yildiz-sayac');
  if (coinPop) bump('altin-sayac');
}

function syncMuteBtn() {
  const b = $('ses-dugme');
  if (!b) return;
  const m = sfx.isMuted();
  b.innerHTML = icon(m ? 'mute' : 'volume');
  b.setAttribute('aria-pressed', String(m));
}
// Köy dostları: her yıldız mahalleye yeni bir küçük dost getirir, ev çevresinde dolaşır.
let friends = [];
const DOST_RENK = ['#ef5350', '#42a5f5', '#66bb6a', '#ffca28', '#ab47bc', '#ff7043', '#26c6da', '#ec407a'];
const DOST_KURK = ['#c98a5a', '#d9a066', '#8d6e63', '#f5f5f5', '#a0622d'];
const MAX_DOST = 20;
const friendPool = [];
function buildFriend(i) {
  if (friendPool[i]) return friendPool[i];
  const m = i % 5 === 3 ? cat() : i % 5 === 4 ? bird() : createBear({ kurk: DOST_KURK[i % DOST_KURK.length], renk: DOST_RENK[i % DOST_RENK.length], olcek: 0.55 });
  collapse(m.head); collapse(m.body, new Set([m.head]));
  m.group.visible = m.shadow.visible = false;
  castShadows(m.group);
  scene.add(m.group); scene.add(m.shadow);
  return (friendPool[i] = { m, r: 2.6 + (i % 4) * 0.6, a: i * 1.3, sp: (0.25 + (i % 3) * 0.08) * (i % 2 ? 1 : -1), hop: i * 0.7 });
}
// Oyun başlayınca kalan dostları her 250 ms'de bir hazırla (anlık takılma olmasın)
function prebuildFriends() {
  let i = 0;
  const next = () => {
    while (i < MAX_DOST && friendPool[i]) i++;
    if (i >= MAX_DOST || !inGame) return;
    buildFriend(i++);
    (window.requestIdleCallback || (f => setTimeout(f, 250)))(next, { timeout: 600 });
  };
  setTimeout(next, 1500);
}
function updateFriends(celebrate = false) {
  const want = Math.min(starCount(), MAX_DOST);
  while (friends.length < want) {
    const f = buildFriend(friends.length);
    f.m.group.visible = f.m.shadow.visible = true;
    if (celebrate) f.m.group.position.set(2, GROUND + 3, 3);
    friends.push(f);
  }
}
function animateFriends(dt) {
  for (const f of friends) {
    f.a += f.sp * dt;
    const x = 2 + Math.cos(f.a) * f.r, z = 3 + Math.sin(f.a) * f.r;
    const y = GROUND + Math.abs(Math.sin(time * 5 + f.hop)) * 0.15;
    const g = f.m.group;
    g.position.x = x; g.position.z = z; g.position.y += (y - g.position.y) * Math.min(1, dt * 6);
    g.rotation.y = Math.atan2(-Math.sin(f.a) * f.sp, Math.cos(f.a) * f.sp);
    f.m.shadow.position.set(x, GROUND + 0.02, z); f.m.shadow.scale.setScalar(0.6);
    f.m.animate({ speed: 0.6, grounded: true, talking: false }, dt);
  }
}

function bump(id) { const e = $(id); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }

function sayOnce(key, text, cooldown = 6) {
  if (announced.has(key) && time - announced.get(key) < cooldown) return;
  if (isSpeaking()) return;          // konuşma sürerken kesme; sonraki karede yeniden dener
  announced.set(key, time);
  speak(text);
}


// ---------------- Döngü ----------------
const clock = new THREE.Clock();
const tmpV = new THREE.Vector3();

function syncCarCollider() {
  if (!carCollider || !carBody) return;
  if (inCar) {
    carCollider.solid = false;
  } else {
    carCollider.solid = true;
    carCollider.x = carBody.pos.x;
    carCollider.z = carBody.pos.z;
    carCollider.y0 = carBody.pos.y;
    carCollider.y1 = carBody.pos.y + 0.85;
  }
}

function enterCar() {
  if (!car || !carBody || inCar) return;
  endNpcSpeech();
  resetTrail();trips.clear();resetMotion(body);body.fener=null;body.pan=null;inCar = true;
  carBody.speed = 0;
  carBody.vy = 0;
  carBody.steer = 0;
  wasBrakingHard = false;
  syncCarCollider();
  input.setMode('car');
  sfx.play('carStart');
  car.triggerBounce();
  fx?.burst('sparkle', carBody.pos.x, carBody.pos.y + 0.8, carBody.pos.z);
  camYaw = carBody.yaw + Math.PI;
  lastManualCam = time - 5;
  lastProgress = time;
  if (!isSpeaking()) speak('Vın vın! Haydi gezelim!');
}

function exitCar() {
  if (!inCar || !carBody) return;
  inCar = false;
  carBody.speed = 0;
  carBody.vy = 0;
  sfx.setEngine(false);
  input.setMode('walk');
  syncCarCollider();

  const sy = Math.sin(carBody.yaw), cy = Math.cos(carBody.yaw);
  const candidates = [
    [cy * 1.65, -sy * 1.65],
    [-cy * 1.65, sy * 1.65],
    [-sy * 1.85, -cy * 1.85],
    [sy * 1.85, cy * 1.85],
    [-sy * 2.5, -cy * 2.5],
  ];
  const canStand = (x, z, y) => {
    for (const c of W.colliders) {
      if (c.disabled || c.island || c.solid === false || c.carSelf) continue;
      const top = c.type === 'cyl' ? c.y1 : c.max.y;
      if (top <= y + 0.05) continue;
      const rr = TUNING.radius + 0.1;
      const inside = c.type === 'cyl'
        ? Math.hypot(x - c.x, z - c.z) < c.r + rr
        : x > c.min.x - rr && x < c.max.x + rr && z > c.min.z - rr && z < c.max.z + rr;
      if (inside) return false;
    }
    return true;
  };
  let chosen = null;
  for (const [ox, oz] of candidates) {
    const x = carBody.pos.x + ox, z = carBody.pos.z + oz;
    const g = groundHeightAt(W.colliders, x, z, carBody.pos.y + 1.0, TUNING.radius);
    if (g.collider && g.y >= GROUND - 0.6 && canStand(x, z, g.y)) {
      chosen = { x, y: g.y, z };
      break;
    }
  }
  if (!chosen) chosen = { x: carBody.pos.x, y: carBody.pos.y + 0.6, z: carBody.pos.z };
  body.pos.x = chosen.x;
  body.pos.y = chosen.y;
  body.pos.z = chosen.z;
  body.vel.x = body.vel.y = body.vel.z = 0;
  body.facing = carBody.yaw;
  player.group.rotation.y = body.facing;
  sfx.play('pop');
}

function summonCarNearPlayer() {
  if (!carBody || !body) return;
  // Terasın üstüne otomobil getirme; düz ve korkuluklu iskeleye park et.
  if(body.fener || trips.ready){
    carBody.safe={x:-9,y:W.fener.entry.y,z:27};
    Object.assign(carBody.pos,carBody.safe);
    carBody.speed=0;carBody.vy=0;carBody.yaw=Math.PI/2;
    syncCarCollider(); return;
  }
  const d = Math.hypot(body.pos.x - carBody.pos.x, body.pos.z - carBody.pos.z);
  if (d <= 10) return;
  const offsets = [[2.8, 0], [-2.8, 0], [0, 2.8], [0, -2.8], [2.2, 2.2], [-2.2, 2.2]];
  for (const [ox, oz] of offsets) {
    const x = body.pos.x + ox, z = body.pos.z + oz;
    const g = groundHeightAt(W.colliders, x, z, body.pos.y + 1.0, 0.72);
    if (g.collider && g.y >= GROUND - 0.5 && freeSpot(x, z)) {
      carBody.pos.x = x; carBody.pos.y = g.y; carBody.pos.z = z;
      carBody.speed = 0; carBody.vy = 0;
      syncCarCollider();
      fx?.burst('sparkle', x, g.y + 0.8, z);
      sfx.play('pop');
      return;
    }
  }
  const b = W.nearestBeach(body.pos.x, body.pos.z);
  carBody.pos.x = b.x; carBody.pos.y = b.y; carBody.pos.z = b.z;
  carBody.speed = 0; carBody.vy = 0;
  syncCarCollider();
}

function smashCrate(sc) {
  if (!sc || sc.broken) return;
  sc.broken = true;
  sc.mesh.visible = false;
  sc.collider.min.y = -50; sc.collider.max.y = -49;
  sfx.play('smash');
  fx.burst('dust', sc.x, sc.y + 0.6, sc.z);
  fx.burst('sparkle', sc.x, sc.y + 0.8, sc.z);
  spawnBurstCoins(sc.x, sc.y + 0.7, sc.z, sc.coins || 3);
}

function updateLapHud() {
  const el = $('tur-sayac');
  if (el) el.textContent = `🏁 ${lapState.lap}/${lapState.total}`;
}

function enterTrack(trackId) {
  if (!inGame || !car || !carBody) return;
  endNpcSpeech();
  stopSpeak();
  sfx.setEngine(false);
  input.showAction(null);

  if (!activeTrack) {
    savedMahalleState = {
      carPos: { ...carBody.pos },
      carYaw: carBody.yaw,
      bodyPos: { ...body.pos },
      bodyFacing: body.facing,
    };
  } else {
    activeTrack.dispose();
  }

  resetTrail();elapsed=0;
  $('pist-hud').hidden=false;raceClock(0);
  activeTrack = buildTrack(trackId);
  activeTrack.scene.add(car.group);
  activeTrack.scene.add(car.shadow);
  activeTrack.scene.add(player.group);
  castShadows(car.group);
  castShadows(player.group);

  carBody.pos.x = activeTrack.startPos.x;
  carBody.pos.y = activeTrack.startPos.y;
  carBody.pos.z = activeTrack.startPos.z;
  carBody.yaw = activeTrack.startYaw;
  carBody.speed = 0;
  carBody.vy = 0;
  carBody.steer = 0;
  carBody.roadPitch = 0;
  carBody.boostTimer = 0;
  carBody.boostCd = 0;
  carBody.grounded = true;
  wasBrakingHard = false;
  carTrailT = 0;

  inCar = true;
  input.setMode('car');
  document.body.classList.add('pistte');
  $('yardim-dugme').hidden = true;
  $('mahalle-dugme').hidden = false;
  $('gorev-sayac').hidden = true;

  lapState = { lap: 1, total: 3, cp: 0 };
  updateLapHud();
  $('tur-sayac').hidden = false;

  camYaw = carBody.yaw + Math.PI;
  lastManualCam = time - 5;
  lastProgress = time;

  sfx.music(activeTrack.def.music || 'yaris');
  sfx.play('carStart');
  activeTrack.fx.burst('confetti', carBody.pos.x, carBody.pos.y + 1.5, carBody.pos.z, 36);
  const banner = document.createElement('div');
  banner.className = 'bolge-adi';
  banner.textContent = `${activeTrack.def.emoji} ${activeTrack.def.ad}`;
  document.body.appendChild(banner);
  setTimeout(() => banner.remove(), 2700);
  speak(activeTrack.def.soz);
}

function leaveTrack() {
  if (!activeTrack) return;
  sfx.setEngine(false);
  activeTrack.dispose();
  activeTrack = null;
  $('pist-hud').hidden=true;
  camGround=null;
  scene.add(car.group);
  scene.add(car.shadow);
  scene.add(player.group);
  castShadows(car.group);
  castShadows(player.group);

  if (savedMahalleState) {
    Object.assign(carBody.pos, savedMahalleState.carPos);
    carBody.yaw = savedMahalleState.carYaw;
    Object.assign(body.pos, savedMahalleState.bodyPos);
    body.facing = savedMahalleState.bodyFacing;
    savedMahalleState = null;
  }
  carBody.speed = 0;
  carBody.vy = 0;
  carBody.roadPitch = 0;
  body.vel.x = body.vel.y = body.vel.z = 0;

  inCar = false;
  input.setMode('walk');
  syncCarCollider();
  document.body.classList.remove('pistte');
  $('yardim-dugme').hidden = false;
  $('mahalle-dugme').hidden = true;
  $('tur-sayac').hidden = true;
  showTask(npcs.find(n => n.active));

  camYaw = body.facing + Math.PI;
  lastManualCam = time - 5;
  sfx.music(currentRegion?.music || 'mahalle');
  sfx.play('pop');
}

async function openTrackPickerNow() {
  if (!inGame || busy) return;
  endNpcSpeech();
  stopSpeak();
  sfx.setEngine(false);
  input.showAction(null);
  busy = true; input.reset();
  $('hud').hidden = true;
  $('kontroller').hidden = true;
  let picked = null;
  try {
    picked = await openTrackPicker({ currentTrack: activeTrack?.id || null, sfx, speak });
  } finally {
    if (inGame) { $('hud').hidden = false; $('kontroller').hidden = false; }
    busy = false; input.reset();
  }
  if (!inGame || !picked) return;
  if (picked === 'mahalle') leaveTrack();
  else enterTrack(picked);
}

function nearestInteractable() {
  // Parkur girişinde bir komşunun sohbet balonu zıplama yolunu kapatmasın.
  if(trips.ready)return null;
  const p = body.pos; let best = null, bd = Infinity;
  const consider = (d, item) => { if (d < bd) { bd = d; best = item; } };
  for (const n of npcs) { const d = Math.hypot(p.x - n.x, p.z - n.z); if (d < 2.6) consider(d, { kind: 'npc', n, icon: '💬', label: 'Konuş' }); }
  for (const s of W.stones) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < 2.4) consider(d, { kind: 'stone', s, icon: '🧩', label: 'Bulmaca' }); }
  if (W.wardrobe) { const d = Math.hypot(p.x - W.wardrobe.x, p.z - W.wardrobe.z); if (d < 2.4) consider(d, { kind: 'wardrobe', icon: '👕', label: 'Gardırop' }); }
  if (W.trackGate) { const d = Math.hypot(p.x - W.trackGate.x, p.z - W.trackGate.z); if (d < 2.6) consider(d, { kind: 'trackGate', icon: '🏁', label: 'Pist seç' }); }
  if (inCar && W.garage && Math.abs(p.x - W.garage.x) < W.garage.halfW && Math.abs(p.z - W.garage.z) < W.garage.halfD) {
    consider(0.5, { kind: 'garage', icon: '🔧', label: 'Araba Garajı' });
  }
  if (!inCar && carBody) {
    const d = Math.hypot(p.x - carBody.pos.x, p.z - carBody.pos.z);
    if (d < 2.9 && Math.abs(p.y - carBody.pos.y) < 1.6) consider(d, { kind: 'car', icon: '🚗', label: 'Arabaya bin' });
  }
  return Math.abs(p.y - GROUND) < 1.5 ? best : null;
}

async function openWardrobeNow() {
  if (!inGame || busy || activeTrack) return;
  if (inCar) exitCar();
  endNpcSpeech();
  stopSpeak();
  input.showAction(null);
  const cd = camDist, cp = camPitch, cy = camYaw;
  busy = true; input.reset(); camDist = 3.2; camPitch = 0.16;
  $('hud').hidden = true;
  // Ayının önü kameraya engel olmayan en açık yöne dönsün
  const p = body.pos;
  let bestYaw = camYaw, bestHit = -1;
  for (const off of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    const y = cy + off;
    const h = rayHit(W.camRay, p.x, p.y + 1.4, p.z, Math.sin(y) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(y) * Math.cos(camPitch), 4.0);
    if (h > bestHit) { bestHit = h; bestYaw = y; }
    if (h >= 3.8) break;
  }
  camYaw = bestYaw;
  body.facing = Math.atan2(Math.sin(camYaw), Math.cos(camYaw));
  player.group.rotation.y = body.facing;
  try {
    await openWardrobe({
      player, store, sfx, speak, camera, progress,
      saveProgress: p => store.saveProgress(p),
      onChange: () => { castShadows(player.group); updateHud(); },
      onCoins: () => updateHud(false, true),
      onRotate: (dx) => { body.facing += dx * 0.015; },
    });
  } finally {
    if (inGame) $('hud').hidden = false;
    camDist = cd; camPitch = cp; camYaw = cy; busy = false; input.reset(); updateHud();
  }
}

async function openGarageNow() {
  if (!inGame || busy || !car || !carBody) return;
  endNpcSpeech();
  stopSpeak();
  sfx.setEngine(false);
  input.showAction(null);
  if (!inCar && !activeTrack) summonCarNearPlayer();
  const cd = camDist, cp = camPitch, cy = camYaw, savedYaw = carBody.yaw;
  busy = true; garageOpen = true; input.reset(); camDist = 4.2; camPitch = 0.24;
  $('hud').hidden = true;
  $('kontroller').hidden = true;
  const p = carBody.pos;
  if (!activeTrack) {
    let bestYaw = camYaw, bestHit = -1;
    for (const off of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      const y = cy + off;
      const h = rayHit(W.camRay, p.x, p.y + 1.1, p.z, Math.sin(y) * Math.cos(camPitch), Math.sin(camPitch), Math.cos(y) * Math.cos(camPitch), 4.6);
      if (h > bestHit) { bestHit = h; bestYaw = y; }
      if (h >= 4.4) break;
    }
    camYaw = bestYaw;
  }
  carBody.yaw = camYaw + 0.55;
  carBody.speed = 0;
  let res = { drive: false, pickTrack: false };
  try {
    res = await openGarage({
      car, store, sfx, speak, camera, progress,
      saveProgress: patch => store.saveProgress(patch),
      onChange: () => { castShadows(car.group); updateHud(); },
      onCoins: () => updateHud(false, true),
      onRotate: (dx) => { carBody.yaw += dx * 0.015; },
    }) || res;
  } finally {
    if (inGame) { $('hud').hidden = false; $('kontroller').hidden = false; }
    camDist = cd; camPitch = cp; camYaw = cy;
    if (activeTrack) carBody.yaw = savedYaw;
    garageOpen = false; busy = false; input.reset(); updateHud();
  }
  if (!inGame) return;
  if (res.pickTrack) openTrackPickerNow();
  else if (res.drive && !inCar) enterCar();
}

async function interact(it) {
  if(firstGuide)firstStep();
  endNpcSpeech();
  stopSpeak();
  resetTrail();input.showAction(null); lastProgress = time;
  if (it.kind === 'npc') await talkTo(it.n);
  else if (it.kind === 'stone') await useStone(it.s);
  else if (it.kind === 'wardrobe') await openWardrobeNow();
  else if (it.kind === 'trackGate') await openTrackPickerNow();
  else if (it.kind === 'garage') await openGarageNow();
  else if (it.kind === 'car') enterCar();
}

function frame() {
  requestAnimationFrame(frame);
  tick(Math.min(clock.getDelta(), 1 / 20));
}

function tick(dt, draw = true) {
  if (!inGame || !W || paused) return;
  if(softGPU && draw) renderer.shadowMap.needsUpdate=true;
  time += dt;
  const inp = hudTick(dt,input.poll(dt));
  inp.car.assist=assist;

  // ---------------- PİST MODU ----------------
  if (activeTrack && car && carBody) {
    if (inp.camDrag) { camYaw -= inp.camDrag * 0.008; lastManualCam = time; }
    if (inp.camDragY) camPitch = Math.max(0.12, Math.min(0.85, camPitch + inp.camDragY * 0.004));
    if (inp.recenter) { camYaw = carBody.yaw + Math.PI; lastManualCam = time - 5; }

    const stats = car.getStats();
    let proj = null;
    if (!busy) {
      proj = stepTrackCar(carBody, inp.car, stats, activeTrack, dt);
      elapsed+=dt;raceClock(proj.u);
      if (inp.car.hornPressed) {
        sfx.play('carHorn');
        car.triggerBounce();
        activeTrack.fx.burst('sparkle', carBody.pos.x, carBody.pos.y + 1.1, carBody.pos.z, 8);
      }
      if (carBody.boostStarted) {
        sfx.play('carBoost');
        activeTrack.fx.burst('sparkle', carBody.pos.x, carBody.pos.y + 0.6, carBody.pos.z);
        activeTrack.fx.burst('dust', carBody.pos.x, carBody.pos.y + 0.2, carBody.pos.z);
      }
      if (carBody.padBoosted) {
        sfx.play('boostPad');
        car.triggerBounce();
        activeTrack.fx.burst('sparkle', carBody.pos.x, carBody.pos.y + 0.5, carBody.pos.z, 14);
      }
      if (carBody.ramped) {
        sfx.play('bounce');
        activeTrack.fx.burst('sparkle', carBody.pos.x, carBody.pos.y + 0.4, carBody.pos.z, 14);
      }
      if (carBody.landed) {
        sfx.play('land');
        activeTrack.fx.burst('dust', carBody.pos.x, carBody.pos.y + 0.05, carBody.pos.z);
      }
      if (carBody.brakingHard && !wasBrakingHard) {
        sfx.play('carBrake');
        activeTrack.fx.burst('dust', carBody.pos.x, carBody.pos.y + 0.15, carBody.pos.z);
      }
      wasBrakingHard = carBody.brakingHard;
      if (carBody.hitCrate) {
        const cr = carBody.hitCrate;
        cr.broken = true; cr.mesh.visible = false;
        sfx.play('smash');
        activeTrack.fx.burst('dust', cr.x, cr.y + 0.6, cr.z);
        activeTrack.fx.burst('sparkle', cr.x, cr.y + 0.8, cr.z);
        addCoins(cr.coins || 3);
      }
      for (const c of activeTrack.coins) {
        if (c.taken) continue;
        if (Math.hypot(carBody.pos.x - c.x, carBody.pos.z - c.z) < 1.6 && Math.abs(carBody.pos.y + 0.7 - c.y) < 1.8) {
          c.taken = true;
          playComboCoin();
          addCoins(1);
          activeTrack.fx.burst('sparkle', c.x, c.y, c.z, 8);
        }
      }

      // Kontrol noktaları ve tur sayacı
      const u = proj.u;
      if (lapState.cp === 0 && u > 0.20 && u < 0.45) lapState.cp = 1;
      else if (lapState.cp === 1 && u > 0.48 && u < 0.72) lapState.cp = 2;
      else if (lapState.cp === 2 && u > 0.75 && u < 0.95) lapState.cp = 3;
      else if (lapState.cp === 3 && u < 0.18) {
        lapState.cp = 0;
        if (lapState.lap < lapState.total) {
          lapState.lap++;
          updateLapHud();
          sfx.play('lap');
          addCoins(3);
          activeTrack.fx.burst('confetti', carBody.pos.x, carBody.pos.y + 1.8, carBody.pos.z, 35);
          speak(`${sayiSoz(lapState.lap)}. tur!`);
        } else {
          sfx.play('star');
          addCoins(10);
          activeTrack.fx.burst('confetti', carBody.pos.x, carBody.pos.y + 2.0, carBody.pos.z, 60);
          pauseGame(true);speak('Harika! Yarışı bitirdin! Şampiyonsun!');input.endFrame();return;
        }
      }

      const normSp = Math.min(1, Math.abs(carBody.speed) / Math.max(1, stats.maxSpeed));
      surfaceAudio(carBody,normSp,inp,dt);
      sfx.setEngine(true, normSp, inp.car.gas ? 1 : 0);
      carTrailT -= dt;
      if (carTrailT <= 0 && carBody.grounded && normSp > 0.35 && (stats.trail || Math.abs(carBody.steer) > 0.5 || carBody.boostTimer > 0)) {
        carTrailT = 0.11;
        const kind = carBody.boostTimer > 0 ? 'sparkle' : (stats.trail || 'dust');
        activeTrack.fx.burst(kind, carBody.pos.x - Math.sin(carBody.yaw) * 0.7, carBody.pos.y + 0.18, carBody.pos.z - Math.cos(carBody.yaw) * 0.7, 3);
      }
    } else {
      sfx.setEngine(false);
      carBody.speed *= Math.max(0, 1 - dt * 10);
      proj = activeTrack.projectXZ(carBody.pos.x, carBody.pos.z);
    }

    const normSp = Math.min(1, Math.abs(carBody.speed) / Math.max(1, stats.maxSpeed));
    car.group.position.set(carBody.pos.x, carBody.pos.y, carBody.pos.z);
    car.group.rotation.y = carBody.yaw;
    car.animate({
      speed: normSp,
      steer: carBody.steer,
      throttle: carBody.throttle,
      braking: !!inp.car.brake && carBody.speed > 0.4,
      boosting: carBody.boostTimer > 0,
      wheelSpin: carBody.wheelSpin,
      roadPitch: carBody.roadPitch || 0,
    }, dt);
    car.group.updateMatrixWorld(true);

    car.seatAnchor.getWorldPosition(tmpV);
    player.group.position.copy(tmpV);
    player.group.rotation.y = carBody.yaw;
    player.shadow.visible = false;
    player.animate({
      driving: true,
      steer: carBody.steer,
      throttle: carBody.throttle,
      speed: normSp,
      grounded: carBody.grounded,
      vy: carBody.vy,
      talking: false,
    }, dt);

    const gy = proj ? proj.y : carBody.pos.y;
    car.shadow.position.set(carBody.pos.x, gy + 0.04, carBody.pos.z);
    car.shadow.rotation.z = -carBody.yaw;
    const hgt = Math.max(0, carBody.pos.y - gy);
    car.shadow.scale.set(Math.max(0.4, 1 - hgt * 0.12), Math.max(0.55, 1.38 * (1 - hgt * 0.12)), 1);
    car.shadow.visible = true;

    activeTrack.updateSun(carBody.pos.x, carBody.pos.y, carBody.pos.z);
    activeTrack.animate(time, dt, camera);
    activeTrack.fx.update(dt);

    if (!busy && time - lastManualCam > 2.2 && Math.abs(carBody.speed) > 0.3) {
      let dy = carBody.yaw + Math.PI - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      camYaw += dy * Math.min(1, dt * 4.2);
    }
    const ct = garageOpen
      ? tmpV.set(carBody.pos.x, carBody.pos.y + 0.85, carBody.pos.z)
      : tmpV.set(carBody.pos.x, carBody.pos.y + 1.35, carBody.pos.z);
    const cd = garageOpen ? camDist : 8.6;
    const dx = Math.sin(camYaw) * Math.cos(camPitch), dy = Math.sin(camPitch), dz = Math.cos(camYaw) * Math.cos(camPitch);
    camera.position.set(ct.x + dx * cd, Math.max(gy + 0.7, ct.y + dy * cd), ct.z + dz * cd);
    camera.lookAt(ct.x, ct.y + 0.2, ct.z);

    if (draw) renderer.render(activeTrack.scene, camera);
    input.endFrame();
    return;
  }

  updateMovers(W.colliders, time);
  if(inCar || busy)wind(null);

  // Kamera girişi
  if (inp.camDrag) { camYaw -= inp.camDrag * 0.008; lastManualCam = time; }
  if (inp.camDragY) camPitch = Math.max(0.12, Math.min(0.85, camPitch + inp.camDragY * 0.004));
  if (inp.recenter) { camYaw = (inCar && carBody ? carBody.yaw : body.facing) + Math.PI; lastManualCam = time - 5; }

  let speed = 0;
  if (inCar && car && carBody) {
    const stats = car.getStats();
    if (!busy) {
      if (inp.car.exitPressed) {
        exitCar();
      } else {
        carBody.surface=W.surface(carBody.pos.x,carBody.pos.z,carBody.groundCollider);
        stepCar(carBody, inp.car, stats, W.colliders, dt);
        saveSafe(carBody);
        if (inp.car.hornPressed) {
          sfx.play('carHorn');
          car.triggerBounce();
          fx.burst('sparkle', carBody.pos.x, carBody.pos.y + 1.1, carBody.pos.z, 8);
          for (const b of W.birds) {
            if (!b.fly && Math.hypot(carBody.pos.x - b.group.position.x, carBody.pos.z - b.group.position.z) < 6) {
              b.group.position.y = GROUND + 1.8; b.t = 0;
            }
          }
        }
        if (carBody.boostStarted) {
          sfx.play('carBoost');
          fx.burst('sparkle', carBody.pos.x, carBody.pos.y + 0.6, carBody.pos.z);
          fx.burst('dust', carBody.pos.x, carBody.pos.y + 0.2, carBody.pos.z);
        }
        if (carBody.bounced) {
          sfx.play('bounce');
          fx.burst('sparkle', carBody.pos.x, carBody.pos.y + 0.3, carBody.pos.z);
          for (const m of W.mushrooms || []) {
            if (m.collider === carBody.groundCollider || Math.hypot(carBody.pos.x - m.x, carBody.pos.z - m.z) < 1.5) m.bounceAnim = 1;
          }
        }
        if (carBody.landed) { sfx.play('land'); fx.burst('dust', carBody.pos.x, carBody.pos.y + 0.05, carBody.pos.z); }
        if (carBody.brakingHard && !wasBrakingHard) {
          sfx.play('carBrake');
          fx.burst('dust', carBody.pos.x, carBody.pos.y + 0.15, carBody.pos.z);
        }
        wasBrakingHard = carBody.brakingHard;
        if (carBody.hitSmash) {
          const hitSc = (W.smashCrates || []).find(sc => sc.collider === carBody.hitSmash);
          if (hitSc) smashCrate(hitSc);
        }
        // Su kurtarma
        if (carBody.pos.y < -0.6) {
          sfx.play('splash'); fx.burst('splash', carBody.pos.x, 0.1, carBody.pos.z);
          recover(carBody);
        }
        const normSp = Math.min(1, Math.abs(carBody.speed) / Math.max(1, stats.maxSpeed));
        surfaceAudio(carBody,normSp,inp,dt);
        sfx.setEngine(true, normSp, inp.car.gas ? 1 : 0);
        carTrailT -= dt;
        if (carTrailT <= 0 && carBody.grounded && normSp > 0.35 && (stats.trail || Math.abs(carBody.steer) > 0.5 || carBody.boostTimer > 0)) {
          carTrailT = 0.11;
          const kind = carBody.boostTimer > 0 ? 'sparkle' : (stats.trail || 'dust');
          fx.burst(kind, carBody.pos.x - Math.sin(carBody.yaw) * 0.7, carBody.pos.y + 0.18, carBody.pos.z - Math.cos(carBody.yaw) * 0.7, 3);
        }
      }
    } else {
      sfx.setEngine(false);
      carBody.speed *= Math.max(0, 1 - dt * 10);
    }
  }

  if (inCar && car && carBody) {
    const stats = car.getStats();
    const normSp = Math.min(1, Math.abs(carBody.speed) / Math.max(1, stats.maxSpeed));
    speed = normSp;
    body.pos.x = carBody.pos.x; body.pos.y = carBody.pos.y; body.pos.z = carBody.pos.z;
    body.facing = carBody.yaw;

    car.group.position.set(carBody.pos.x, carBody.pos.y, carBody.pos.z);
    car.group.rotation.y = carBody.yaw;
    car.animate({
      speed: normSp,
      steer: carBody.steer,
      throttle: carBody.throttle,
      braking: !!inp.car.brake && carBody.speed > 0.4,
      boosting: carBody.boostTimer > 0,
      wheelSpin: carBody.wheelSpin,
    }, dt);
    car.group.updateMatrixWorld(true);

    car.seatAnchor.getWorldPosition(tmpV);
    player.group.position.copy(tmpV);
    player.group.rotation.y = carBody.yaw;
    player.shadow.visible = false;
    player.animate({
      driving: true,
      steer: carBody.steer,
      throttle: carBody.throttle,
      speed: normSp,
      grounded: carBody.grounded,
      vy: carBody.vy,
      talking: !!talkingNpc,
    }, dt);

    const gy = groundY(carBody.pos.x, carBody.pos.z, carBody.pos.y + 0.2);
    car.shadow.position.set(carBody.pos.x, gy + 0.03, carBody.pos.z);
    car.shadow.rotation.z = -carBody.yaw;
    W.updateSun(carBody.pos.x, carBody.pos.y, carBody.pos.z);
    const hgt = Math.max(0, carBody.pos.y - gy);
    car.shadow.scale.set(Math.max(0.4, 1 - hgt * 0.12), Math.max(0.55, 1.38 * (1 - hgt * 0.12)), 1);
    car.shadow.visible = gy > -50;
  } else {
    if (car && carBody) {
      car.group.position.set(carBody.pos.x, carBody.pos.y, carBody.pos.z);
      car.group.rotation.y = carBody.yaw;
      car.animate({ speed: 0, steer: 0, throttle: 0, braking: false, boosting: false, wheelSpin: carBody.wheelSpin }, dt);
      const cgy = groundY(carBody.pos.x, carBody.pos.z, carBody.pos.y + 0.2);
      car.shadow.position.set(carBody.pos.x, cgy + 0.03, carBody.pos.z);
      car.shadow.rotation.z = -carBody.yaw;
      car.shadow.scale.set(1.0, 1.38, 1);
      car.shadow.visible = cgy > -50;
    }

    body.surface=W.surface(body.pos.x,body.pos.z,body.groundCollider);
    if (!busy) {
      stepBody(body, inp, camYaw, W.colliders, dt);
    } else {
      stepBody(body, { move: { x: 0, y: 0 }, jumpPressed: false, jumpHeld: false }, camYaw, W.colliders, dt);
    }
    if(!busy)saveSafe(body);
    trips.render(time,dt,busy?null:body);
    if(!busy&&!firstGuide&&!body.fener)trips.observe(body);
    if (body.jumped) sfx.play('jump');
    if (body.doubleJumped) fx.burst('sparkle', body.pos.x, body.pos.y + 0.5, body.pos.z);
    if(body.caught||body.longJump)fx.burst('sparkle',body.pos.x,body.pos.y+.55,body.pos.z,6);
    if (body.dashStarted) { sfx.play('dash',{pitch:1+.09*(body.chain-1)}); fx.burst('dust', body.pos.x, body.pos.y + 0.2, body.pos.z); }
    if (body.landed) { sfx.play('land'); fx.burst('dust', body.pos.x, body.pos.y + 0.05, body.pos.z); }
    if (body.bounced) {
      sfx.play('bounce');
      fx.burst('sparkle', body.pos.x, body.pos.y + 0.2, body.pos.z);
      for (const m of W.mushrooms || []) {
        if (m.collider === body.groundCollider || Math.hypot(body.pos.x - m.x, body.pos.z - m.z) < 1.3) m.bounceAnim = 1;
      }
    }

    // Su: yumuşakça kıyıya
    if (body.pos.y < -0.8) {
      sfx.play('splash'); fx.burst('splash', body.pos.x, 0.1, body.pos.z);
      recover(body);
    }

    const p = body.pos;
    speed = Math.hypot(body.vel.x, body.vel.z) / TUNING.speed;
    surfaceAudio(body,speed,inp,dt);
    player.group.position.set(p.x, p.y, p.z);
    const target = body.facing;
    let dr = target - player.group.rotation.y;
    dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    player.group.rotation.y += dr * Math.min(1, dt * 14);
    player.animate({ speed, stride:body.stride, climbing:!!body.edge, soaring:body.carry>0, grounded: body.grounded, vy: body.vel.y, landed: body.landed, jumped: body.jumped, doubleJumped: body.doubleJumped, dashing: body.dashing }, dt);
    if (body.grounded && speed > 0.1) {
      strideDistance += speed * TUNING.speed * dt;
      if (strideDistance >= 1.8) { sfx.play('step'); strideDistance %= 1.8; }
    } else { strideDistance = 0; }

    // Gölge zemine
    const gy = groundY(p.x, p.z, p.y + 0.1);
    player.shadow.position.set(p.x, gy + 0.072, p.z);
    W.updateSun(p.x, p.y, p.z);
    const hgt = Math.max(0, p.y - gy);
    player.shadow.scale.setScalar(Math.max(0.4, 1 - hgt * 0.12));
    player.shadow.visible = gy > -50;
    if(!busy)wind(body,gy,time,dt);
  }

  // Sadece yön yardımıyla gelince ilk pati hizalanır. Manzaraya bakmak
  // zorunlu değil: yürüyüş, zıplama veya elle kamera panoramayı hemen keser.
  if(body.pan && !inCar && !busy){
    const pan=body.pan;
    if(inp.camDrag || inp.camDragY || inp.recenter || inp.jumpPressed || inp.dashPressed ||
        input.state.move.x || input.state.move.y || (pan.left-=dt)<=0) body.pan=null;
    else {
      const delta=pan.yaw-camYaw, t=1-Math.exp(-dt*5.8);
      camYaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*t;
      camPitch+=(pan.pitch-camPitch)*t;
    }
  }

  // Otomatik kamera hizalama
  if (inCar && carBody && !busy && time - lastManualCam > .95 && Math.abs(carBody.speed) > 0.3) {
    let dy = carBody.yaw + Math.PI - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    camYaw += dy * (1-Math.exp(-dt*(4.1+speed*1.85)));
  } else if (!inCar && !busy && follow && time - lastManualCam > 1.5 && speed > 0.2) {
    let dy = body.facing + Math.PI - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    camYaw += dy * Math.min(1, dt * 2.1 * speed);
  }
  if(camGround===null || busy || inCar || Math.abs(camGround-body.pos.y)>3)camGround=body.pos.y;
  else camGround+=(body.pos.y-camGround)*(1-Math.exp(-dt*(body.grounded?10:5)));
  // Kamera konumu + duvar kontrolü
  const camTarget = garageOpen && carBody
    ? tmpV.set(carBody.pos.x, carBody.pos.y + 0.85, carBody.pos.z)
    : inCar && carBody
      ? tmpV.set(carBody.pos.x, carBody.pos.y + 1.35, carBody.pos.z)
      : tmpV.set(body.pos.x, camGround + (busy?1.4:1.64), body.pos.z);
  const effCamDist = !busy && inCar ? 7.5+speed*1.65 : camDist;
  const dirX = Math.sin(camYaw) * Math.cos(camPitch), dirY = Math.sin(camPitch), dirZ = Math.cos(camYaw) * Math.cos(camPitch);
  // Merkezle beraber ekranın iki kenarını da gözet. Köşede karakteri kaybetme.
  let hit = rayHit(W.camRay, camTarget.x, camTarget.y, camTarget.z, dirX, dirY, dirZ, effCamDist);
  if(!busy)for(let i=-1;i<=1;i+=2){
    const offset=i*(inCar ? .36 : .25);
    hit=Math.min(hit,rayHit(W.camRay,camTarget.x+dirZ*offset,camTarget.y,
      camTarget.z-dirX*offset,dirX,dirY,dirZ,effCamDist));
  }
  const ceiling=Math.max(0.84,hit-.35);
  camPull=busy ? ceiling : Math.min(ceiling,camPull+(ceiling-camPull)*(1-Math.exp(-dt*5)));
  const d=camPull;
  const lift = d < 2.6 ? (2.6 - d) * .69 : 0;
  camera.position.set(camTarget.x + dirX * d, Math.max(0.6, camTarget.y + dirY * d + lift), camTarget.z + dirZ * d);
  camera.lookAt(camTarget.x, camTarget.y + 0.2, camTarget.z);

  if (!busy) gameplay(dt);
  animateWorld(dt);
  W.sky.update(time, camera);
  W.waterFx.update(time);
  fx.update(dt);
  if (draw) renderer.render(scene, camera);
  input.endFrame();
}

function groundY(x, z, maxY) {
  let best = -100;
  for (const c of W.colliders) {
    if(c.disabled)continue;
    const t = c.type === 'cyl' ? c.y1 : c.max.y;
    if (t > maxY || t <= best) continue;
    if (c.type === 'cyl') { if (Math.hypot(x - c.x, z - c.z) < c.r) best = t; }
    else if (x > c.min.x && x < c.max.x && z > c.min.z && z < c.max.z) best = t;
  }
  return best;
}

function gameplay(dt) {
  const p = body.pos;

  // Kırılabilir ahşap kutular (atılma ile çarpınca ya da üstüne basınca/zıplayınca kırılır!)
  for (const sc of W.smashCrates || []) {
    if (sc.broken) continue;
    const hitDash = body.dashing && Math.hypot(p.x - sc.x, p.z - sc.z) < 1.5 && Math.abs(p.y - sc.y) < 1.6;
    const hitBody = body.hitCollider === sc.collider && body.dashing;
    const hitStomp = body.groundCollider === sc.collider && (body.landed || body.vel.y <= 0);
    if (hitDash || hitBody || hitStomp) {
      smashCrate(sc);
      if (hitStomp) { body.vel.y = 7.2; body.grounded = false; body.jumps = 1; }
    }
  }

  // Altınlar (mıknatıs + artan combo sesi)
  for (const c of W.coins) {
    if (c.taken) continue;
    const dx = p.x - c.x, dy = (p.y + 0.7) - c.y, dz = p.z - c.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 2.6 && dist > 0.01) {
      const pull = Math.min(1, dt * 11);
      c.x += dx * pull; c.y += dy * pull; c.z += dz * pull;
    }
    if (Math.hypot(p.x - c.x, p.z - c.z) < 1.15 && Math.abs(p.y + 0.7 - c.y) < 1.35) {
      c.taken = true; playComboCoin(); addCoins(1); fx.burst('sparkle', c.x, c.y, c.z);
    }
  }
  // Fırlayan altınlar (kutu kırma / bulmaca ödülü)
  for (let i = burstCoins.length - 1; i >= 0; i--) {
    const bc = burstCoins[i];
    bc.age += dt;
    bc.vy -= 20 * dt;
    bc.x += bc.vx * dt; bc.y += bc.vy * dt; bc.z += bc.vz * dt;
    if (bc.y < GROUND + 0.4) { bc.y = GROUND + 0.4; bc.vy = Math.abs(bc.vy) * 0.45; bc.vx *= 0.75; bc.vz *= 0.75; }
    if (bc.age > 0.25) {
      const dx = p.x - bc.x, dy = (p.y + 0.7) - bc.y, dz = p.z - bc.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < 3.4 && d > 0.01) {
        const pull = Math.min(1, dt * 13);
        bc.x += dx * pull; bc.y += dy * pull; bc.z += dz * pull;
      }
      if (d < 1.25 || bc.age > 12) {
        scene.remove(bc.mesh);
        burstCoins.splice(i, 1);
        if (d < 1.25) { playComboCoin(); addCoins(1); fx.burst('sparkle', bc.x, bc.y, bc.z); }
        continue;
      }
    }
    bc.mesh.position.set(bc.x, bc.y, bc.z);
    bc.mesh.rotation.z += dt * 7;
  }
  // Yıldızlar (dünyadaki)
  for (const s of W.stars) {
    if (s.taken) continue;
    const wp = s.mesh.getWorldPosition(tmpV);
    if (Math.hypot(p.x - wp.x, p.z - wp.z) < 1.2 && Math.abs(p.y + 0.7 - wp.y) < 1.5) awardStar(s.id, wp.clone());
  }
  // Anahtarlar
  for (const k of W.keys) {
    if (k.taken || carriedKey) continue;
    if (Math.hypot(p.x - k.x, p.z - k.z) < 1.3 && Math.abs(p.y - k.y) < 1.8) {
      k.taken = true; carriedKey = k; sfx.play('pop'); lastProgress = time;
      const r = regionById(k.region);
      speak(`${cap(r.anahtarAd)} anahtar! ${cap(r.anahtarAd)} sandığı bulalım!`);
    }
  }
  if (carriedKey) {
    const m = carriedKey.mesh;
    m.position.lerp(tmpV.set(p.x - Math.sin(body.facing) * 0.6, p.y + 2.1, p.z - Math.cos(body.facing) * 0.6), 0.15);
  }
  // Sandıklar
  for (const c of W.chests) {
    if (c.open) continue;
    const d = Math.hypot(p.x - c.x, p.z - c.z);
    if (d < 2.2) {
      if (carriedKey && carriedKey.region === c.region) {
        c.open = true; carriedKey.mesh.visible = false; carriedKey = null;
        fx?.burst('sparkle', c.x, GROUND + 1.2, c.z);
        sfx.play('open');
        c.hazine.visible = false;
        awardStar(`${c.region}-sandik`, new THREE.Vector3(c.x, GROUND + 1.5, c.z));
      } else {
        const r = regionById(c.region);
        sayOnce('sandik-' + c.region, `Bu sandık kilitli. ${cap(r.anahtarAd)} anahtarı bul!`, 10);
      }
    }
  }
  // Görev eşyaları
  updateGuide();
  for (let i = collectibles.length - 1; i >= 0; i--) {
    const it = collectibles[i];
    if (Math.hypot(p.x - it.x, p.z - it.z) < 1.2 && p.y < GROUND + 2.5) {
      if(goal===it){follow=false;nextGuide=0}
      scene.remove(it.sprite); collectibles.splice(i, 1);
      fx.burst('sparkle', it.x, GROUND + 0.9, it.z);
      const a = it.npc.active;
      if (!a) continue;
      a.got++; lastProgress = time;
      sfx.play('pop');
      if (a.got >= a.need) {
        a.done = true; refreshMarkers();
        lastProgress = time - 16;
        sfx.play('yes');
      }
      showTask(it.npc);
    }
  }
  // Numaralı taşlar
  if (body.landed && body.groundCollider?.pad) {
    const n = body.groundCollider.pad;
    sfx.play('pop'); speak(cap(SAYI[n]) + '!');
    const pad = W.pads.find(x => x.n === n); if (pad) pad.bounce = 1;
  }
  // Kapılar
  for (const g of W.gates) {
    if (g.open) continue;
    if (Math.hypot(p.x - g.x, p.z - g.z) < 4) {
      const n = starCount();
      sayOnce('kapi-' + g.x + g.z, `Bu kapı için ${SAYI[g.need] || g.need} yıldız lazım. Şimdi ${SAYI[n] || n} yıldızın var.`, 12);
    }
  }
  // Bölge değişimi
  const r = W.regionAt(p.x, p.z);
  if (r && r !== currentRegion) {
    currentRegion = r;
    sfx.music(r.music);
    nextAmbience = time + 4;
    const el = document.createElement('div'); el.className = 'bolge-adi'; el.textContent = `${r.emoji} ${r.ad}`;
    document.body.appendChild(el); setTimeout(() => el.remove(), 2700);
  }
  if (r && !busy && time >= nextAmbience) {
    sfx.ambience(r.id);
    nextAmbience = time + (r.id === 'sahil' ? 5 : 10) + Math.random() * 4;
  }

  // Araba park garajı algılama ve ödül
  if (W.garage && carBody) {
    const g = W.garage;
    const carInside = Math.abs(carBody.pos.x - g.x) < g.halfW && Math.abs(carBody.pos.z - g.z) < g.halfD;
    const isParked = carInside && Math.abs(carBody.speed) < 1.6;
    g.padMat.color.set(carInside ? '#76ff9b' : '#ffffff');
    if (isParked && !g.parked) {
      g.parked = true;
      if (inCar && time - g.lastReward > 10) {
        g.lastReward = time;
        sfx.play('yes');
        fx.burst('confetti', g.x, GROUND + 1.8, g.z, 36);
        fx.burst('sparkle', g.x, GROUND + 1.0, g.z, 14);
        addCoins(2);
        if (!isSpeaking()) speak('Harika park ettin! Araban garajda güvende!');
      }
    } else if (!carInside && Math.hypot(carBody.pos.x - g.x, carBody.pos.z - g.z) > 3.6) {
      g.parked = false;
    }
  }

  // Etkileşim düğmesi
  if (talkingNpc && Math.hypot(p.x - talkingNpc.x, p.z - talkingNpc.z) > 3.6) endNpcSpeech();
  const it = nearestInteractable();
  input.showAction(it ? it.icon : null, it ? it.label : null);
  if (it && input.state.actionPressed) interact(it);
}

const cap = s => s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : s;

function animateWorld(dt) {
  W.fener.update(time); W.updateCoins(time);
  for (const s of W.stars) if (!s.taken) { s.mesh.rotation.y += dt * 2; s.mesh.position.y = s.y + Math.sin(time * 2 + s.x) * 0.15; }
  for (const k of W.keys) if (!k.taken) { k.mesh.rotation.y += dt * 2; }
  for (const sp of W.spinners) {
    if (sp.cloud) { sp.obj.position.x += dt * sp.speed; if (sp.obj.position.x > 110) sp.obj.position.x = -70; continue; }
    sp.obj.rotation.y += dt * sp.speed;
    if (sp.bob) sp.obj.position.y = sp.base + Math.sin(time * 2) * 0.12;
  }
  for (const c of W.chests) {
    if (!c.open || c.lid.rotation.x <= -1.9) continue;
    c.lid.rotation.x = Math.max(-1.9, c.lid.rotation.x - dt * 3.2);
    c.hazine.visible = c.lid.rotation.x < -0.65;
  }
  for (const g of W.gates) {
    if (g.open && g.door.position.y > -3.2) g.door.position.y -= dt * 2;
    const c = g.door.userData.curtain; if (c) c.material.opacity = g.open ? 0 : 0.22 + Math.sin(time * 3 + g.x) * 0.08;
  }
  for (const pad of W.pads) if (pad.bounce) { pad.bounce = Math.max(0, pad.bounce - dt * 3); pad.mesh.position.y = 0.2 - Math.sin(pad.bounce * Math.PI) * 0.15; }
  for (const m of W.mushrooms || []) if (m.bounceAnim) {
    m.bounceAnim = Math.max(0, m.bounceAnim - dt * 4);
    const s = Math.sin(m.bounceAnim * Math.PI);
    m.mesh.scale.set(1 + s * 0.25, 1 - s * 0.3, 1 + s * 0.25);
  }
  for (const f of W.flags) { const pos = f.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, Math.sin(time * 4 + x * 3) * 0.08 * (x + 0.8)); } pos.needsUpdate = true; }
  for (const b of W.birds) {
    b.t += dt;
    if (b.fly) {
      const a = b.t * 0.5;
      b.group.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(b.t * 2) * 0.5, b.cz + Math.sin(a) * b.r);
      b.group.rotation.y = -a; b.group.rotation.z = Math.sin(b.t * 6) * 0.2;
    } else {
      b.group.position.y = GROUND + Math.max(0, Math.sin(b.t * 3)) * 0.05;
      if (Math.hypot(body.pos.x - b.group.position.x, body.pos.z - b.group.position.z) < 2.5) {
        b.group.position.y = GROUND + 1.5; b.t = 0;
      }
    }
    b.animate({ talking: false }, dt);
  }
  for (const n of npcs) {
    // Uzak adalardaki ayılar başka binaların içinden çizim maliyeti oluşturmasın.
    const nearby=(n.x-body.pos.x)**2+(n.z-body.pos.z)**2<34*34;
    n.model.group.visible=nearby; n.model.shadow.visible=nearby;
    if(!nearby)continue;
    n.model.animate({ talking: n.talking, speed: 0, grounded: true }, dt);
    n.marker.visible=!trips.ready && (!firstGuide || n===firstGuide);
    n.marker.position.y = 2.3 + Math.sin(time * 3 + n.x) * 0.08;
  }
  animateFriends(dt);
  for (const it of collectibles) it.sprite.position.y = GROUND + 0.9 + Math.sin(time * 3 + it.phase) * 0.2;
  if (W.garage && carBody) {
    const g = W.garage;
    const dBear = Math.hypot(body.pos.x - g.x, body.pos.z - (g.z - 0.8));
    const dCar = Math.hypot(carBody.pos.x - g.x, carBody.pos.z - (g.z - 0.8));
    const carInside = Math.abs(carBody.pos.x - g.x) < g.halfW && Math.abs(carBody.pos.z - g.z) < g.halfD;
    const want = (dBear < 7.2 || (inCar && dCar < 7.8) || (!carInside && dCar < 4.5)) ? 1 : 0;
    g.doorOpen += (want - g.doorOpen) * Math.min(1, dt * 6);
    g.door.scale.y = Math.max(0.06, 1 - g.doorOpen * 0.94);
  }
}

// ---------------- Başlat ----------------
async function boot() {
  try { await store.init(); } catch (err) { console.error('Kayıt açılamadı', err); }
  try { await loadBaseContent(); } catch (err) { console.warn('İçerik yüklenemedi', err); }
  content = normalizeContent(store.content());
  festivalSetup();setupFirstRun();
  setupGear();
  renderProfiles();
  $('oyna').onclick = () => startGame();
  $('ev-dugme').onclick = () => pauseGame();
  // Menü, parmak kalkınca açılsın: kısa ekranda aynı dokunuş alttaki
  // yeni pencerenin kapat düğmesine ya da bir pist kartına geçmesin.
  $('gardrop-dugme')?.addEventListener('click', e => { e.preventDefault(); unlockAll(); openWardrobeNow(); });
  $('garaj-dugme')?.addEventListener('click', e => { e.preventDefault(); unlockAll(); openGarageNow(); });
  $('pist-dugme')?.addEventListener('click', e => { e.preventDefault(); unlockAll(); openTrackPickerNow(); });
  $('mahalle-dugme')?.addEventListener('pointerdown', e => { e.preventDefault(); unlockAll(); leaveTrack(); });
  $('ses-dugme')?.addEventListener('pointerdown', e => {
    e.preventDefault();
    const next = !sfx.isMuted();
    if (next) stopSpeak();
    sfx.setMuted(next);
    if (!next) unlockAll(); // sfx kaldığı parçayı (yarış dâhil) sürdürür.
    syncMuteBtn();
  });
  syncMuteBtn();
  $('yardim-dugme').addEventListener('pointerdown', e => { e.preventDefault(); yardimSoyle(); });
  $('yildiz-sayac').addEventListener('pointerdown', e => { e.preventDefault(); yildizSoyle(true); });
  addEventListener('pointerdown', () => { unlockAll(); if (!inGame) sfx.music('baslik'); }, { once: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeak(); });
  // Arka planda dönen dünya: başlık ekranının arkasında
  camera.position.set(20, 25, 40); camera.lookAt(20, 0, -20);
  $('yukleniyor').classList.add('bitti');
  setTimeout(() => $('yukleniyor')?.remove(), 240);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' ||
      ['127.0.0.1','localhost'].includes(location.hostname))) {
    navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(e=>console.warn('Çevrimdışı kopya yenilenemedi',e));
  }
  requestAnimationFrame(frame);
}
boot();

// Hata ayıklama için
window.__oyun = { get W() { return W; },get trailGoal(){return goal},get following(){return follow},get paused(){return paused},get lap(){return {...lapState}},get elapsed(){return elapsed}, get body() { return body; }, get car() { return car; }, get carBody() { return carBody; }, get inCar() { return inCar; }, get activeTrack() { return activeTrack; }, enterCar, exitCar, openGarageNow, enterTrack, leaveTrack, openTrackPickerNow, store, get npcs() { return npcs; }, awardStar, renderer, scene, get fx() { return fx; },
  // Pencere arka plandayken test için oyunu elle ilerlet (saniye)
  step(sec = 1) { for (let t = 0; t < sec; t += 1 / 30) tick(1 / 30, false); renderer.render(activeTrack?.scene||scene, camera); },
};
