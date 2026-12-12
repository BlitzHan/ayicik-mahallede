// Ayıcık Mahallede • Sarıyer ses sahnesi.
// Asıl Kenney / OpenGameArt kayıtları korunuyor; kanun, davul, sokak ve
// motor katmanları burada üretiliyor. İşlemci, yalnızca kullanıcı jestinde açılır.
let ctx, master, voiceBus, musicBus, sfxBus, roadBus, ambientBus, motor, sea;
let unlocked=false, gesture=false, speaking=false, paused=false, hidden=!!document.hidden;
let wantedMusic=null, track=null, clock=null, suspendLater, revision=0;
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const roll=(a,b)=>a+Math.random()*(b-a);
const vol={sfx:.70,music:.49,voice:.95};
const mixKey='ayi:ses-mix-v3';
let muted=false, temporary=false;
try {
  temporary=new URLSearchParams(location.search).get('sessiz')==='1';
  muted=temporary || localStorage.getItem('ayi:sessiz')==='1';
  const v=JSON.parse(localStorage.getItem(mixKey));
  for(const k in vol) if(Number.isFinite(v?.[k])) vol[k]=clamp(v[k]);
} catch(_) {}
const world={surface:'tas',driving:false,speed:0,coast:0,braking:false,boosting:false};
const running=()=>!!ctx && unlocked && !muted && !hidden && !document.hidden;
const brief=new Set(), last=Object.create(null);
let voiceChanged=null;
function gain(to,v=1) {const a=ctx.createGain(); a.gain.value=v; a.connect(to); return a;}
function filter(to,type,freq,q) {
  const f=ctx.createBiquadFilter(); f.type=type; f.frequency.value=freq; f.Q.value=q; f.connect(to);return f;
}
function pan(to,x) {
  if(!x || !ctx.createStereoPanner) return to;
  const p=ctx.createStereoPanner();p.pan.value=clamp(x,-.87,.87);p.connect(to);return p;
}
function settle(param,v,tau=.055) {
  if(!param) return;
  const now=ctx.currentTime;
  if(v===0) {
    hold(param,now);
    param.linearRampToValueAtTime(0,now+tau*1.8);
  } else {
    param.cancelScheduledValues(now); param.setTargetAtTime(v,now,tau);
  }
}
function hold(p,t) {
  if(p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
  else {const v=p.value;p.cancelScheduledValues(t);p.setValueAtTime(v,t);}
}
function mix() {
  if(!ctx) return;
  const release=speaking?.042:.23, under=paused?.20:1;
  settle(musicBus.gain,vol.music*(speaking?.21:1)*under,vol.music?release:.009);
  settle(voiceBus.gain,vol.voice,.011);
  settle(sfxBus.gain,vol.sfx*(speaking?.42:1),vol.sfx?release:.009);
  settle(ambientBus.gain,vol.sfx*(speaking?.14:1)*under,vol.sfx?release:.009);
  settle(roadBus.gain,paused?0:vol.sfx*(speaking?.19:1),paused||!vol.sfx?.01:release);
}
function startNode(s,start,dur,off=0) {
  brief.add(s);
  s.onended=()=>brief.delete(s);
  if(s.buffer) s.start(start,off); else s.start(start);
  s.stop(start+dur);
}
function clearBrief() {
  for(const s of brief) try {s.stop(ctx.currentTime+.016);} catch(_){}
  brief.clear();
}
let breeze=null,strings;
function ensure() {
  if(ctx) return true;
  const AC=window.AudioContext || window.webkitAudioContext;
  if(!AC || !gesture) return false;
  try {
    ctx=new AC();
    // Safari: hiçbir await'ten önce, jestin gerçekleştiği çağrı içinde.
    ctx.resume()?.catch(()=>{});
    const unlock=ctx.createBufferSource();
    unlock.buffer=ctx.createBuffer(1,1,ctx.sampleRate);unlock.connect(ctx.destination);unlock.start();
    master=gain(ctx.destination,0);
    const guard=ctx.createWaveShaper();
    // Sesin asıl bölümünü değiştirme; çakışan tepelere yumuşak bir tavan koy.
    guard.curve=Float32Array.from({length:4097},(_,i)=>{
      const x=i/2048-1,a=Math.abs(x);
      return a<.50?x:Math.sign(x)*(.50+.36*Math.tanh((a-.50)/.36));
    });
    guard.connect(master);
    const bus=filter(guard,'highpass',42,-1.25);
    voiceBus=gain(bus,vol.voice);
    musicBus=gain(bus,vol.music);
    sfxBus=gain(filter(bus,'lowpass',8550,-1),vol.sfx);
    roadBus=gain(bus,vol.sfx);
    ambientBus=gain(bus,vol.sfx);
    breeze=ctx.createBuffer(1,66150,22050);
    const white=breeze.getChannelData(0);
    for(let i=0;i<white.length;i++) white[i]=roll(-1,1);
    strings=makeStrings();
    return true;
  } catch(_) {
    try {ctx?.close?.()?.catch(()=>{});} catch(_){}
    ctx=null;return false;
  }
}

// Giriş seslerinin tepe seviyeleri birbirinden 25 dB kadar farklı. Geriye
// uyumlu dosyaları, o anki zemine ve özgün ek katmanlara göre dengeliyoruz.
const DOSYA={jump:['jump'],land:['land'],coin:['coin'],star:['star'],yes:['yes'],no:['no'],
  pop:['pop'],step:['step0','step1','step2','step3'],open:['open'],whoosh:['whoosh'],bounce:['bounce']};
const KAZANC={step:.36,land:.42,coin:.070,jump:.071,star:.143,yes:.113,no:.186,pop:.255,open:.095,whoosh:.128,bounce:.087};
const tampon={}, lastFile={};
const decode=data=>new Promise((ok,no)=>ctx.decodeAudioData(data,ok,no));
function audioFile(url) {
  return fetch(url).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(decode);
}
let loaded=false;
function load() {
  if(loaded)return; loaded=true;
  const path=new URL('../../ses/efekt/',import.meta.url);
  for(const [k,names] of Object.entries(DOSYA))
    Promise.all(names.map(n=>audioFile(new URL(n+'.m4a',path))))
      .then(list=>{tampon[k]=list;}).catch(()=>{});
}
function original(name,t,pitch) {
  const list=tampon[name]; if(!list?.length)return false;
  let i=Math.floor(Math.random()*list.length);
  if(i===lastFile[name])i=(i+1)%list.length;
  lastFile[name]=i;
  const s=ctx.createBufferSource();s.buffer=list[i];
  const level=KAZANC[name]*(name==='step'&&i===3?1.63:1);
  const f=filter(gain(sfxBus,level),'lowpass',name==='coin'?2900:6100,-1.5);
  s.connect(f);
  const rate=clamp(pitch*roll(.965,1.025),.73,1.56);
  s.playbackRate.value=rate;
  const offset={jump:.071,coin:.11,bounce:.035,open:.02}[name]||0;
  startNode(s,t,Math.max(.03,(s.buffer.duration-offset)/rate),offset);
  return true;
}
function env(to,t,len,v,attack=.004,side=0) {
  const a=gain(pan(to,side),0);
  a.gain.setValueAtTime(0,t);
  a.gain.linearRampToValueAtTime(v,t+attack);
  a.gain.exponentialRampToValueAtTime(.00001,t+len);
  return a;
}
function puff(t,len,f0,f1,v,q=.72,rise=.007,to=sfxBus,side=0) {
  const f=filter(env(to,t,len,v,rise,side),'bandpass',f0,q);
  f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+len*.84);
  const s=ctx.createBufferSource();s.buffer=breeze;s.loop=true;s.connect(f);
  s.playbackRate.value=roll(.81,1.16);startNode(s,t,len+.012,roll(0,2.25));
}
function partial(t,len,f0,f1,v,rise=.004,to=sfxBus,side=0) {
  const o=ctx.createOscillator();
  o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len*.61);
  o.connect(env(to,t,len,v,rise,side));startNode(o,t,len+.012);
}

// Çift telli kanun, mızrap ve bas teli. Her rezonansın sönüm süresi farklı.
function makeStrings() {
  const bank={};
  for(const [id,base,dur,modes] of [
    ['tel',64,1.64,[[1,1,.26],[1.004,.47,.218],[2,.52,.164],[3.009,.22,.121],[4.01,.107,.074],[6.025,.067,.039],[.66,.18,.031]]],
    ['bas',43,1.15,[[1,1,.177],[2,.73,.14],[3.006,.18,.077],[5.01,.092,.042]]],
    ['cam',78,1.58,[[1,1,.219],[1.006,.23,.201],[2.48,.37,.082],[4.128,.15,.061],[6.66,.09,.027]]]
  ]) {
    const sr=24000,b=ctx.createBuffer(1,Math.round(sr*dur),sr),x=b.getChannelData(0);
    for(const [part,v,fall] of modes) {
      const w=2*Math.PI*440*(2**((base-69)/12))*part/sr;
      const k=Math.exp(-1/(sr*fall)),a=2*Math.cos(w)*k,h=k*k;
      let u=-v*Math.sin(w)/k,y=0;
      for(let i=0;i<x.length;i++){const z=a*y-h*u;x[i]+=z;u=y;y=z;}
    }
    let amp=0;
    for(let i=0;i<x.length;i++){
      x[i]=(x[i]+(i<465?roll(-.073,.073)*(1-i/465):0))*Math.min(1,i/88,(x.length-i)/400);
      amp=Math.max(amp,Math.abs(x[i]));
    }
    for(let i=0;i<x.length;i++) x[i]/=amp;
    bank[id]={base,b};
  }
  return bank;
}
function pick(t,key,note,v,to=sfxBus,side=0,short=1) {
  const {base,b}=strings[key],s=ctx.createBufferSource();s.buffer=b;
  const rate=2**((note-base+roll(-.026,.026))/12);
  s.playbackRate.value=rate;
  const g=gain(pan(to,side),v*roll(.94,1.03));
  s.connect(g);
  const dur=b.duration/rate*short;
  if(short<1){g.gain.setValueAtTime(g.gain.value,t+dur*.35);g.gain.exponentialRampToValueAtTime(.00001,t+dur);}
  startNode(s,t,dur);
}
function phrase(t,notes,spacing,level,side=.13) {
  notes.forEach((note,i)=>pick(t+spacing*i,'cam',note,level*(1-i*.067),sfxBus,side*(i%2?-1:1)));
}
function dum(t,v,to) {
  partial(t,.24,155,79,.78*v,.006,to);
  partial(t,.132,355,217,.245*v,.004,to);
  puff(t,.129,757,230,.69*v,.67,.004,to);
}
function tek(t,v,to) {
  partial(t,.158,469,380,.43*v,.002,to,.14);
  partial(t+.007,.126,751,614,.25*v,.003,to,.14);
  puff(t,.184,3825,1567,.83*v,.69,.006,to,.16);
}

// Taş kaldırım, park çimi, kum, iskele tahtası ve asfalt için farklı
// temas katmanları. Mevcut dört pati sesi her yüzeyde alttan gelir.
const materials={tas:[192,1762,890],cim:[114,4010,1510],kum:[92,2510,1830],ahsap:[217,1250,678],asfalt:[136,1190,1110]};
let foot=1;
function contact(t,weight) {
  const mat=world.surface, [low,top]=materials[mat], shift=roll(.92,1.07);
  const p=(foot=-foot)*.105;
  partial(t,.167,low*shift,low*.48,.063*weight,.007,sfxBus,p);
  puff(t,.161,low*2.19,low,.255*weight,.82,.008,sfxBus,p);
  if(mat==='ahsap') {
    partial(t+.005,.214,309*shift,286*shift,.079*weight,.003,sfxBus,p);
    partial(t+.009,.181,695*shift,631*shift,.029*weight,.002,sfxBus,p);
  } else if(mat==='cim'||mat==='kum') {
    puff(t+.013,.265,top,1411,weight*.103,.57,.036,sfxBus,p);
    for(let i=0;i<(mat==='kum'?5:2);i++)
      puff(t+roll(.011,.089),.078,top*roll(.56,1.42),top*.37,.055*weight,.82,.005,sfxBus,p);
  } else {
    puff(t+.006,.147,top*shift,701,.135*weight,.65,.009,sfxBus,p);
    if(mat==='tas')partial(t+.016,.119,541*shift,495*shift,.019*weight,.004,sfxBus,p);
  }
}
function spray(t) {
  puff(t,.623,493,115,.68,.69,.013);
  puff(t+.02,.682,2040,590,.363,.54,.075);
  for(let i=0;i<9;i++){
    const at=t+.04+i*roll(.027,.046),f=roll(176,452),p=roll(-.42,.42);
    partial(at,.147,f,f*1.92,.065-i*.004,.005,sfxBus,p);
    puff(at,.112,2080,684,.104,.75,.009,sfxBus,p);
  }
}
function toot(t,f,v,span,to,side) {
  for(const [ratio,amp] of [[1,1],[1.496,.65],[2.009,.28],[3.018,.138],[4.027,.07]]){
    const o=ctx.createOscillator(),g=gain(pan(to,side),0);
    const hz=ratio*f, rise=span*.17;
    o.connect(g);o.frequency.setValueAtTime(hz*.947,t);
    o.frequency.linearRampToValueAtTime(hz,t+rise);
    o.frequency.linearRampToValueAtTime(hz*.986,t+span);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*amp,t+rise);
    g.gain.linearRampToValueAtTime(.84*v*amp,t+span*.63);
    g.gain.exponentialRampToValueAtTime(.00001,t+span);
    startNode(o,t,span+.013);
  }
  puff(t,span,976,464,v*.6,.95,span*.17,to,side);
}
function gull(t) {
  const side=roll(-.8,.8),r=roll(.93,1.08);
  for (const [d,f,g,life,v] of [[0,978,1553,.221,.027],[.119,1430,712,.39,.031],[.531,1200,878,.23,.017]]) {
    partial(t+d,life,f*r,g*r,v,.045,ambientBus,side);
    partial(t+d,life*.83,f*r*2.02,g*r*1.97,v*.28,.036,ambientBus,side);
    puff(t+d,life,1860,842,.021,2.1,.064,ambientBus,side);
  }
}
function localSounds(region,t) {
  if(region==='sahil') {
    if(t-(last.vapur??-27)>23) {
      last.vapur=t;toot(t,153,.029,1.13,ambientBus,-.48);
      toot(t+1.36,153,.021,.53,ambientBus,-.58);
    } else if(Math.random()<.59) gull(t);
    else puff(t,1.44,1022,288,.124,.69,.48,ambientBus,.58);
  } else if(region==='okul') {
    // Bahçede seken küçük bir top.
    for(let i=0;i<3;i++){
      const a=t+[0,.41,.691][i];partial(a,.214,231,128,.065/(i+1),.007,ambientBus,.45-i*.1);
      puff(a,.183,1136,487,.127/(i+1),.7,.009,ambientBus,.45-i*.1);
    }
  } else if(region==='cami') {
    // Avludan yükselen güvercin kanatları.
    for(let i=0;i<6;i++)puff(t+i*.128,.213,984+i*98,420,.115-i*.011,.73,.038,ambientBus,.18+i*.09);
  } else if(region==='mahalle') {
    if(Math.random()<.4) {
      pick(t,'cam',87,.045,ambientBus,-.47);pick(t+.142,'cam',87,.032,ambientBus,-.34);
    } else for(const [i,f] of [1720,2370,2150].entries())
       partial(t+[0,.136,.412][i],.212,f,i===0?2620:1480,.018,.026,ambientBus,-.36);
  }
}
const GAP={step:.115,land:.137,jump:.116,pop:.07,coin:.079,smash:.278,whoosh:.141,
  splash:.5,star:.68,tada:.42,yes:.24,no:.193,carHorn:.39,carBrake:.34,carStart:.44,carBoost:.29,
  boostPad:.28,bounce:.17,lap:.72,open:.28,wrench:.12,dash:.163,talk:.34,seagull:5,horn:5,meow:1.1};
function play(name,opts={}) {
  if(!running() || !vol.sfx || typeof name!=='string' || !Object.prototype.hasOwnProperty.call(GAP,name)) return;
  const now=ctx.currentTime, t=now+.006;
  if(now-(last[name]??-10)<GAP[name]) return;
  const delta=now-(last[name]??-10);last[name]=now;
  const pitch=Number.isFinite(opts?.pitch)?clamp(opts.pitch,.69,1.73):1;
  const file=original(name,t,pitch);
  switch(name) {
    case 'step':contact(t,.86);break;
    case 'land':contact(t,world.driving?1.66:1.31);dum(t,.112,sfxBus);break;
    case 'jump':puff(t,.367,466,2010,.18,.56,.047);pick(t+.029,'tel',64,.153);break;
    case 'coin':{
      const n=74+12*Math.log2(pitch);
      pick(t,'cam',n,delta<.24?.092:.151);
      if(delta>.29)pick(t+.081,'cam',n+7,.078,sfxBus,.18);
      break;
    }
    case 'star':case 'tada':
      pick(t,'bas',48,.179);phrase(t,name==='star'?[72,76,79,84]:[67,72,76],.108,.133);
      for(let i=0;i<4;i++)puff(t+.104+i*.093,.21,930,2870,.081,.69,.041,sfxBus,roll(-.36,.36));
      break;
    case 'no':partial(t,.235,212,138,.083);pick(t+.031,'tel',55,.131,sfxBus,0,.28);break;
    case 'yes':if(!file)phrase(t,[72,76,79],.092,.173);else pick(t,'tel',60,.091);break;
    case 'pop':if(!file)partial(t,.148,353,719,.089);break;
    case 'open':if(!file)contact(t,1.13);pick(t+.073,'tel',67,.102);pick(t+.159,'cam',79,.077);break;
    case 'smash':dum(t,.162,sfxBus);puff(t,.318,1160,269,.248);for(let i=0;i<3;i++)tek(t+.063+i*.063,.065,sfxBus);break;
    case 'splash':spray(t);break;
    case 'bounce':partial(t,.355,119,361,.123);puff(t,.24,617,1374,.113);break;
    case 'carBrake':puff(t,.317,2820,591,.261,1.31,.028);puff(t+.021,.243,615,317,.167,.58,.026);break;
    case 'carStart':
      for(let i=0;i<4;i++)dum(t+i*.063,.097+i*.015,sfxBus);
      puff(t+.122,.43,375,788,.238,.65,.068);break;
    case 'carHorn':toot(t,377,.09,.164,sfxBus,0);toot(t+.194,425,.076,.215,sfxBus,0);break;
    case 'carBoost':case 'boostPad':case 'dash':case 'whoosh':
      puff(t,.403,377,2831,.265,.81,.067);
      puff(t+.09,.38,1336,358,.193,.67,.069);
      if(name==='boostPad')phrase(t,[64,71,76],.079,.115);
      if(name==='dash')pick(t,'tel',67,.099);
      break;
    case 'wrench':tek(t,.172,sfxBus);pick(t+.062,'cam',81,.142);break;
    case 'lap':dum(t,.158,sfxBus);phrase(t,[67,74,79],.132,.171);break;
    case 'horn':toot(t,154,.057,1.1,ambientBus,.31);break;
    case 'seagull':gull(t);break;
    case 'meow':
      partial(t,.307,446,705,.079,.09);partial(t+.138,.414,687,331,.084,.056);
      partial(t+.138,.281,1374,662,.021,.052);break;
    case 'talk':if(!speaking)pick(t,'tel',62,.081);break;
  }
}

// Vites değişiminde devir düşer. Tekerin alçak sesi motordan, yolun
// sürtünmesi ve tahta birleşimlerinin ritmi hızdan ayrı ayrı beslenir.
let drive=false, speed=0, gas=false, driveAt=-1, seam=0, gear=0;
function loop(buf,to,type,f,q,side=0) {
  const v=gain(pan(to,side),0), low=filter(v,type,f,q);
  const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;s.connect(low);s.start(0,roll(0,buf.duration));
  return {rate:s.playbackRate,freq:low.frequency,g:v.gain};
}
function machine() {
  const sr=22050,buf=ctx.createBuffer(1,sr*2,sr),x=buf.getChannelData(0);
  // Dört vuruşlu küçük oyuncak motor: tek frekansın sürüp gitmesi yerine
  // basınç patlamaları, gövde rezonansı ve asimetrik ateşleme aralığı.
  for(let n=0;n<88;n++) {
    const i0=Math.round(n*x.length/88+(n%2?28:-11)+roll(-8,8)),v=[.83,.58,.75,.52][n%4]*roll(.90,1.08);
    let p=0;
    for(let j=0;j<1010;j++) {
      const u=j/sr;
      p=p*.81+roll(-.18,.18);
      const body=Math.sin(6.283*(107*u-318*u*u))+.33*Math.sin(6.283*194*u)+.74*p;
      x[(i0+j+x.length)%x.length]+=v*body*Math.exp(-u*96)*Math.min(1,u*464);
    }
  }
  // Egzozun ince bası, küçük telefon hoparlöründe de duyulan iki üst harmonik taşır.
  for(let j=0;j<x.length;j++) {
    const w=2*Math.PI*j/sr;
    const f=88*w+.065*Math.sin(3*w)+.038*Math.sin(8*w);
    x[j]=.86*x[j]+(.18*Math.sin(f)+.137*Math.sin(2*f+.5)+.054*Math.sin(3*f))*(1+.087*Math.sin(7*w));
  }
  return {core:loop(buf,roadBus,'lowpass',481,-2),tread:loop(breeze,roadBus,'bandpass',1011,.71),
    wind:loop(breeze,roadBus,'bandpass',446,.54,-.32)};
}
function travel(t) {
  const moving=drive && !paused && t-driveAt<.45;
  if(moving && !motor)motor=machine();
  if(motor) {
    const v=moving?speed:0;
    if(gear<2&&v>.76)gear=2;
    else if(gear===2&&v<.67)gear=1;
    else if(gear===0&&v>.4)gear=1;
    else if(gear===1&&v<.31)gear=0;
    const boost=world.boosting&&moving;
    const rpm=.76+1.54*v-.286*gear+(gas?.114:0)+(boost?.17:0);
    const smooth=(p,value,k=.088)=>{p.setTargetAtTime(value,t,k);};
    smooth(motor.core.rate,rpm+.012*Math.sin(13*t),.103);
    smooth(motor.core.freq,360+v*330+(gas?103:0));
    smooth(motor.core.g,moving?.057+v*.098+(gas?.028:0):0,.074);
    smooth(motor.tread.freq,materials[world.surface][2]*(.81+v*.39));
    smooth(motor.tread.rate,.65+v*.62);
    smooth(motor.tread.g,v*(world.braking?.18:.061));
    smooth(motor.wind.g,v*v*(boost?.072:.035));
    if(v>.09 && world.surface==='ahsap' && t>seam) {
      partial(t+.006,.147,239,127,.034+v*.025,.005,roadBus);
      puff(t+.006,.137,631,213,.087,.69,.004,roadBus);
      seam=t+.089+.202*(1-v);
    }
  }
  const shore=wantedMusic==='sahil'?Math.max(.57,world.coast):
    wantedMusic==='baslik'||!wantedMusic?0:world.coast;
  if(shore>0 && !sea)sea=[loop(breeze,ambientBus,'bandpass',331,.56,-.49),loop(breeze,ambientBus,'bandpass',2020,.67,.48)];
  if(sea) {
    const swell=.77+.257*Math.sin(1.26*t)+.154*Math.sin(t*1.89+1.9);
    sea[0].rate.setTargetAtTime(.637,t,.2);sea[1].rate.setTargetAtTime(.82,t,.2);
    sea[0].g.setTargetAtTime(shore*(.018+.087*swell),t,.237);
    sea[1].g.setTargetAtTime(shore*.037*swell*swell,t,.317);
    sea[0].freq.setTargetAtTime(244+swell*193,t,.22);
    sea[1].freq.setTargetAtTime(933+swell*766,t,.24);
  }
}
function motion(state={}) {
  if(!state)return;
  if(typeof state.surface==='string' && Object.prototype.hasOwnProperty.call(materials,state.surface))world.surface=state.surface;
  if(Number.isFinite(state.coast))world.coast=clamp(state.coast);
  if(Number.isFinite(state.speed))world.speed=clamp(state.speed);
  for(const k of ['driving','braking','boosting'])if(typeof state[k]==='boolean')world[k]=state[k];
}
function setEngine(on,sp=0,throttle=0) {
  drive=!!on && running() && !paused;
  if(drive) {driveAt=ctx.currentTime; speed=Number.isFinite(sp)?clamp(sp):0;gas=!!throttle;}
}

// Başlık, mahalle, okul ve avlu: var olan CC0 parçalar. RMS farklarına
// göre dengeli geçiş. Sahilde 9/8; yarışta hızlandıkça katılan darbuka.
const musicFiles={baslik:.223,mahalle:.134,okul:.225,cami:.124};
const musicCache=new Map();
async function fetchScore(key) {
  if(!musicCache.has(key)) {
    const p=audioFile(new URL(`../../ses/muzik/${key}.m4a`,import.meta.url))
      .catch(()=>{musicCache.delete(key);return null;});
    if(musicCache.size>=2)musicCache.delete(musicCache.keys().next().value);
    musicCache.set(key,p);
  }
  return musicCache.get(key);
}
// Sekizlikler 2+2+2+3. Mızrapta soru-cevap; ikinci gelişte son nota değişir.
const coastTune=[
  [50,[66,69,0,71,69,0,66,64,62]],[47,[0,66,0,62,0,0,0,0,0]],
  [43,[67,69,0,71,74,0,71,69,67]],[45,[64,0,61,0,0,0,64,66,0]],
  [50,[69,0,74,0,73,71,69,66,0]],[47,[62,0,0,0,66,0,0,0,0]],
  [43,[67,0,66,64,0,0,62,64,0]],[45,[61,0,64,0,62,0,0,0,0]]
];
const raceTune=[
  [43,[67,0,71,74,0,71,0,69]],[47,[0,67,0,62,0,0,0,0]],
  [48,[64,67,0,72,0,71,0,67]],[50,[69,0,0,66,0,0,0,0]],
  [43,[71,0,74,0,76,74,0,71]],[40,[67,0,64,0,0,0,67,0]],
  [48,[72,0,71,69,0,67,0,64]],[50,[66,0,69,0,67,0,0,0]]
];
function instrumental(tr) {
  const race=tr.name==='yaris', calm=tr.name==='cami', score=race?raceTune:coastTune;
  const n=race?8:9, bar=Math.floor(tr.step/n)%8, k=tr.step%n, pass=Math.floor(tr.step/n/8);
  const [bass,row]=score[bar], x=row[k], t=tr.time, bus=tr.bus;
  if(k===0)pick(t,'bas',bass,.31,bus,-.09);
  if(k===4 && (!calm && bar%2===0))pick(t,'bas',bass+7,.183,bus,-.14,.65);
  if(x && !(pass%3===2 && bar%2)) {
    const note=pass%2 && k===0 && bar===4 ? x+7:x;
    pick(t+.009,'tel',note,race?.254:.212,bus,.14);
    if(k===0 && !calm && bar%2===0)pick(t+.024,'tel',note-12,.111,bus,-.19,.47);
  }
  if(race) {
    if(k===0||k===5)dum(t,k===0?.271:.172,bus);
    if(k===2||k===6)tek(t,.153,bus);
    if(k%2 && speed>.36)puff(t,.111,4720,1973,.063+speed*.03,.68,.006,bus,.34);
    if(speed>.69 && k===7 && bar%2===1)tek(t+.064,.091,bus);
  } else if(tr.name==='sahil') {
    if(k===0||k===6)dum(t,.108,bus);
    if(k===4||k===8)tek(t,.079,bus);
  }
  tr.step++;tr.time+=race?.219:calm?.39:.247;
}
function tick() {
  if(!running())return;
  const t=ctx.currentTime;
  travel(t);
  if(!track || track.src)return;
  if(track.time<t)track.time=t+.011; // Duraklamadan sonra kaçan notaları art arda çalma.
  while(track.time<t+.143)instrumental(track);
}
function retire(tr,fade=.53) {
  if(!tr || !ctx)return;
  const now=ctx.currentTime;
  hold(tr.bus.gain,now);
  tr.bus.gain.linearRampToValueAtTime(0,now+fade);
  try{tr.src?.stop(now+fade+.01);}catch(_){}
  setTimeout(()=>{try{tr.bus.disconnect();}catch(_){}},(fade+.21)*1000);
}
let waiting=null;
async function switchMusic(name) {
  if(!running())return;
  if(track?.name===name){waiting=null;revision++;return;}
  if(waiting===name && name)return;
  const rev=++revision;waiting=name;
  if(!name){retire(track);track=null;return;}
  try {
    // Bir sonraki parça hazır olana kadar eskisini kesme.
    const buffer=musicFiles[name]?await fetchScore(name):null;
    if(rev!==revision||!running()||name!==wantedMusic)return;
    const now=ctx.currentTime,bus=gain(musicBus,0),old=track;
    track={name,bus,src:null,time:now+.027,step:0};waiting=null;
    if(buffer){
      const s=ctx.createBufferSource();s.buffer=buffer;s.loop=true;s.connect(bus);s.start(now+.015);track.src=s;
    }
    retire(old);
    bus.gain.setValueAtTime(0,now);bus.gain.linearRampToValueAtTime(buffer?musicFiles[name]:.74,now+(old?.72:.53));
    tick();
  } catch(_){if(rev===revision)waiting=null;}
}
function music(name) {
  wantedMusic=['mahalle','okul','cami','sahil','yaris','baslik'].includes(name)?name:null;
  if(running())switchMusic(wantedMusic);
}
function ambience(region) {
  if(!running()||!vol.sfx||paused||speaking||region!==wantedMusic)return;
  const now=ctx.currentTime;
  if(now-(last.ambient??-10)<4.82)return;
  last.ambient=now;localSounds(region,now+.022);
}
function halt() {
  drive=false;waiting=null;revision++;clearInterval(clock);clock=null;
  voiceChanged?.();
  if(!ctx)return;
  clearBrief();retire(track,.022);track=null;
  settle(master.gain,0,.009);
  const suspend=()=>{if(!running())try{ctx.suspend()?.catch(()=>{});}catch(_){}};
  if(hidden)suspend();else suspendLater=setTimeout(suspend,62);
}
let requested=false;
function unlock() {
  requested=true;
  if(muted || hidden || document.hidden || !gesture || !ensure()) return;
  clearTimeout(suspendLater);
  if(ctx.state!=='running')try{ctx.resume()?.catch(()=>{});}catch(_){}
  if(clock!=null)return;
  unlocked=true;
  settle(master.gain,.94,.016);mix();load();
  clock=setInterval(tick,43);tick();
  if(wantedMusic)switchMusic(wantedMusic);
}
function trusted(e) {
  if(!e.isTrusted)return;
  gesture=true;
  if(requested && (!ctx || ctx.state!=='running'))unlock();
}
for(const k of ['pointerdown','pointerup','keydown','touchend','click'])
  document.addEventListener(k,trusted,{capture:true,passive:true});
function hide(on) {
  if(hidden===on)return;
  hidden=on;
  if(on)halt();else if(requested)unlock();
}
document.addEventListener('visibilitychange',()=>hide(!!document.hidden));
window.addEventListener('pagehide',()=>hide(true));
window.addEventListener('pageshow',()=>hide(!!document.hidden));

export const sfx={
  unlock, play, music, ambience, setEngine, motion,
  isMuted(){return muted;},
  setMuted(on) {
    muted=!!on;
    try{if(!temporary)localStorage.setItem('ayi:sessiz',muted?'1':'0');}catch(_){}
    if(muted)halt();else unlock();
  },
  pauseWorld(on){paused=!!on;if(paused)drive=false;mix();},
  setSpeaking(on){if(speaking===!!on)return;speaking=!!on;mix();},
  getVolume(){return {...vol};},
  setVolume(s,m,v) {
    if(Number.isFinite(s))vol.sfx=clamp(s);
    if(Number.isFinite(m))vol.music=clamp(m);
    if(Number.isFinite(v))vol.voice=clamp(v);
    try{localStorage.setItem(mixKey,JSON.stringify(vol));}catch(_){}
    mix();voiceChanged?.();
  },
  // Konuşma modülü tek bir kanala çıkar. Ebeveyn klipleri de aynı miksin
  // içindedir; mobil Safari'de HTMLAudio.volume salt okunur olsa da çalışır.
  voiceChannel(){return running()?{ctx,bus:voiceBus}:null;},
  canNarrate(){return gesture && !muted && !hidden && !document.hidden && vol.voice>0;},
  onVoiceChange(fn){voiceChanged=fn;},
};
