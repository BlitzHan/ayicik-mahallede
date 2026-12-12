// Konuşma: ebeveyn kaydı → önceden üretilmiş doğal ses → cihazın tr-TR sentezi.
import { sfx } from './sfx.js';
import { store } from './store.js';

let trVoice = null;
let voicesReady = false;

function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return;
  voicesReady = true;
  const tr = voices.filter(v => /^tr/i.test(v.lang));
  // iOS: "Yelda", Android: Google Türkçe. Yerel sesi tercih et.
  trVoice = tr.find(v => v.localService) || tr[0] || null;
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

// --- Önceden üretilmiş doğal ses (Edge nöral TTS) ---
// Sıra: ebeveyn kaydı (key) → üretilmiş klip (profil, yoksa anlatici) → cihaz TTS.
// Liste göreli URL ile yüklenir (GitHub Pages alt yolunda da çalışır).
const KLIP_TABAN = new URL('../../ses/konusma/', import.meta.url);
let liste = null;
let listeSoz = null;
function listeYukle() {
  listeSoz ??= fetch(new URL('liste.json', KLIP_TABAN))
    .then(r => (r.ok ? r.json() : null)).then(j => (liste = j)).catch(() => null);
  return listeSoz;
}
listeYukle();

const norm = t => String(t ?? '').replace(/\s+/g, ' ').trim();

// NPC'nin ses profili (liste.json "npc" eşlemesi); bilinmiyorsa anlatici.
export function npcVoice(id) { return liste?.npc?.[id] || 'anlatici'; }

function klipYolu(t, voice) {
  const k = liste?.klipler;
  if (!k || !t) return null;
  return k[voice]?.[t] || k.anlatici?.[t] || null;
}
// Metin → klip yolları. Bütün metin yoksa ". " ile bölünmüş parçaların hepsi aranır (eşleştirme seslerinde).
function cozumle(text, voice, alt) {
  voice = voice || 'anlatici';
  for (const c of [norm(text), alt ? norm(alt) : '']) {
    if (!c) continue;
    const y = klipYolu(c, voice);
    if (y) return [y];
    const parcalar = c.split(/\.\s+/).map(x => x.trim()).filter(Boolean);
    if (parcalar.length > 1) {
      const ys = parcalar.map(x => klipYolu(x, voice) || klipYolu(x + '.', voice));
      if (ys.every(Boolean)) return ys;
    }
  }
  return null;
}

const blobOnbellek = new Map();
function klipBlob(rel) {
  let p = blobOnbellek.get(rel);
  if (!p) {
    p = fetch(new URL(rel, KLIP_TABAN)).then(r => { if (!r.ok) throw new Error('klip'); return r.blob(); });
    p.catch(() => blobOnbellek.delete(rel));
    blobOnbellek.set(rel, p);
  }
  return p;
}
// Bir sonraki konuşmayı önceden indir (isteğe bağlı).
export async function preload(text, { voice, alt } = {}) {
  await listeYukle();
  (cozumle(text, voice, alt) || []).forEach(y => klipBlob(y).catch(() => {}));
}

// iOS: tek bir yeniden kullanılan <audio>; ilk dokunuşta açılır.
const el = new Audio();
el.preload = 'auto';
// Bu öğe sadece Web Audio'nun çözemediği yerel dosyalar için yedek.
const SESSIZ='data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQIAAAAAAA==';
let ready=false, active=null, queued=null, captionEl=null, captionTimer, lastText='', lastEnd=-1e5;
export function unlockAudio() {
  if (!sfx.canNarrate()) return;
  if (!voicesReady) pickVoice();
  if (ready) return;
  ready=true;
  try {
    if ('speechSynthesis' in window) {
      const silent=new SpeechSynthesisUtterance(' ');
      silent.volume=0;silent.lang='tr-TR';speechSynthesis.speak(silent);
    }
    el.src=SESSIZ;
    el.play()?.then(()=>{if(el.src===SESSIZ)el.pause();}).catch(()=>{});
  } catch(_) {}
}
function caption(text) {
  clearTimeout(captionTimer);
  captionEl ||= document.getElementById('altyazi');
  if(!captionEl)return;
  captionEl.textContent=text || '';captionEl.classList.toggle('acik',!!text);
}
function showSilent(text) {
  caption(text);
  captionTimer=setTimeout(()=>caption(''),Math.min(6300,Math.max(1350,640+text.length*54)));
}
export function isSpeaking(){return !!active;}
function finish(job,interrupted=false) {
  if(!job || job!==active)return;
  active=null;
  clearTimeout(job.limit);
  job.stop?.();
  if(!interrupted){lastText=job.id;lastEnd=performance.now();}
  caption('');job.resolve();
  if(!interrupted && queued && sfx.canNarrate()) {
    const next=queued;queued=null;begin(next,114);
  } else sfx.setSpeaking(false);
}
function dropQueue() {
  const old=queued;queued=null;old?.resolve();
}
export function stopSpeak() {dropQueue();finish(active,true);caption('');lastText='';}
sfx.onVoiceChange(()=>{
  if(!sfx.canNarrate()) {
    const txt=active?.text;stopSpeak();
    if(txt&&!document.hidden)showSilent(txt);
  } else if(active?.html) {
    try{el.volume=sfx.getVolume().voice;}catch(_){}
  }
});
function wait(job,ms) {
  return new Promise(resolve=>{
    const id=setTimeout(()=>{job.stop=null;resolve();},ms);
    job.stop=()=>{clearTimeout(id);resolve();};
  });
}

// Sadece oyunun hazır, tek kanallı anlatım kliplerinde sessiz baş ve sonu
// bulur. Çok kısık ünsüzler öncesinde 65, sonda 135 ms emniyet payı bulunur.
function bounds(buffer) {
  const x=buffer.getChannelData(0),sr=buffer.sampleRate;
  const w=Math.round(sr*.01);
  let start=x.length,end=0,energy=0,samples=0,peak=0;
  for(let i=0;i<x.length;i+=w){
    let e=0;
    const stop=Math.min(x.length,i+w);
    for(let j=i;j<stop;j++){const v=x[j];e+=v*v;peak=Math.max(peak,Math.abs(v));}
    if(e>w*.000012){start=Math.min(i,start);end=stop;}
    if(e>w*.001){energy+=e;samples+=stop-i;}
  }
  const rms=Math.sqrt(energy/Math.max(1,samples));
  return {
    a:Math.max(0,Math.round((end>start?start:0)-sr*.065)),
    b:Math.min(x.length,Math.round((end>start?end:x.length)+sr*.135)),
    level:Math.min(1.23,Math.max(.66,.137/Math.max(.01,rms)),.77/Math.max(.01,peak))
  };
}
// Dalga biçimi hizalı örtüşme-toplama: küçük bir yavaşlatma yaparken
// kelimelerin perdesini ve konuşmacıların ses rengini değiştirme.
// Ebeveynin kaydı bu işlemden geçmez. Yeni ses / konuşmacı üretilmez.
function spokenBuffer(ctx,buffer,rate) {
  const {a,b,level}=bounds(buffer);
  let x=buffer.getChannelData(0).subarray(a,b);
  if(rate>=1 || x.length<buffer.sampleRate*.17)return {buffer,offset:a/buffer.sampleRate,length:(b-a)/buffer.sampleRate,level};
  const sr=buffer.sampleRate,h=Math.round(sr*.022),radius=Math.round(sr*.0065);
  // Kayıttaki uzun dijital nokta boşluklarında nefes payını koru.
  const pieces=[];let run=0,prev=0;
  for(let i=0;i<x.length;i++) {
    if(Math.abs(x[i])<.0011){run++;continue;}
    if(run>sr*.64){
      pieces.push(x.subarray(prev,i-run+Math.round(sr*.205)));
      prev=i-Math.round(sr*.195);
    }
    run=0;
  }
  if(pieces.length){
    pieces.push(x.subarray(prev));
    x=new Float32Array(pieces.reduce((n,p)=>n+p.length,0));let i=0;
    for(const p of pieces){x.set(p,i);i+=p.length;}
  }
  const step=Math.max(2,Math.round(sr/8000)),jump=Math.max(2,Math.round(sr/12000));
  const out=ctx.createBuffer(1,Math.round(x.length/rate),sr), y=out.getChannelData(0);
  y.set(x.subarray(0,2*h));
  for(let dst=h;dst<y.length-h;dst+=h){
    let pos=Math.round(dst*rate),best=-Infinity;
    const l=Math.max(0,pos-radius),r=Math.min(x.length-2*h,pos+radius);
    if(r<l) {
      const remaining=y.length-dst;
      const base=x.length-remaining;
      for(let j=0;j<remaining;j++){
        const w=Math.min(1,j/h);
        y[dst+j]=(1-w)*y[dst+j]+w*x[base+j];
      }
      break;
    }
    for(let src=l;src<=r;src+=jump){
      let xy=0,xx=.000001;
      for(let j=0;j<h;j+=step){let v=x[src+j];xy+=v*y[dst+j];xx+=v*v;}
      const rel=xy/Math.sqrt(xx);
      if(rel>best){best=rel;pos=src;}
    }
    for(let j=0;j<h;j++) {
      const w=j/h;
      y[dst+j]=(1-w)*y[dst+j]+w*x[pos+j];
    }
    const tail=Math.min(h,y.length-dst-h);
    y.set(x.subarray(pos+h,pos+h+tail),dst+h);
  }
  return {buffer:out,offset:0,length:out.duration,level};
}
function playBuffer(job,channel,data) {
  const {ctx,bus}=channel;
  const {buffer,offset=0,length=buffer.duration,level=1}=data;
  return new Promise((resolve,reject)=>{
    const s=ctx.createBufferSource(),g=ctx.createGain(),t=ctx.currentTime+.019;
    s.buffer=buffer;s.connect(g);g.connect(bus);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(level,t+Math.min(.007,length*.19));
    g.gain.setValueAtTime(level,t+length*.98);
    g.gain.linearRampToValueAtTime(0,t+length);
    const end=()=>{s.onended=null;job.stop=null;resolve(true);};
    job.stop=()=>{
      try{
        const now=ctx.currentTime;g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0,now,.0028);s.stop(now+.014);
      }catch(_){}
      end();
    };
    s.onended=end;
    try{s.start(t,offset,length);}catch(err){job.stop=null;reject(err);}
  });
}
function fromElement(job,blob,rate) {
  return new Promise(resolve=>{
    const url=URL.createObjectURL(blob);
    let ended=false;
    const fin=ok=>{
      if(ended)return;
      ended=true;job.html=false;job.stop=null;
      el.onended=el.onerror=null;
      try{el.pause();el.removeAttribute('src');}catch(_){}
      URL.revokeObjectURL(url);resolve(ok);
    };
    job.html=true;job.stop=()=>fin(false);
    el.onended=()=>fin(true);el.onerror=()=>fin(false);
    try{
      el.src=url;el.preservesPitch=true;el.playbackRate=rate;
      el.volume=sfx.getVolume().voice;el.play()?.catch(()=>fin(false));
    }catch(_){fin(false);}
  });
}
async function playBlob(job,blob,voice) {
  const channel=sfx.voiceChannel();
  const rate=!voice || voice==='nine' ? 1 : voice==='kalin'?.98:voice==='cocuksu'?.911:.938;
  if(channel) {
    try{
      const bytes=await blob.arrayBuffer();
      if(job!==active)return true;
      const buffer=await new Promise((ok,no)=>channel.ctx.decodeAudioData(bytes,ok,no));
      if(job!==active)return true;
      // Hiçbir aile kaydını kırpma, hızlandırma veya tekrar oluşturma.
      const data=voice?spokenBuffer(channel.ctx,buffer,rate):{buffer};
      return await playBuffer(job,channel,data);
    }catch(_){}
  }
  if(job!==active)return true;
  return fromElement(job,blob,rate);
}
async function recorded(job,keys) {
  for(const key of [].concat(keys||[])) {
    if(job!==active)return true;
    try {
      const blob=await store.getClip(key);
      if(blob && job===active && await playBlob(job,blob,null))return true;
    }catch(_){}
  }
  return false;
}
async function generated(job,voice,alt) {
  await listeYukle();
  if(job!==active)return true;
  const paths=cozumle(job.text,voice,alt);
  if(!paths)return false;
  const blobs=await Promise.all(paths.map(klipBlob));
  for(const [i,b] of blobs.entries()){
    if(job!==active)return true;
    if(i)await wait(job,95);
    if(job!==active)return true;
    if(!await playBlob(job,b,paths[i].split('/')[0]))return !!i;
  }
  return true;
}
function fallback(job) {
  if(!('speechSynthesis' in window))return Promise.resolve(false);
  pickVoice();
  // Türkçe bulunmadığında yabancı bir sesle Türkçe okutma.
  if(voicesReady && !trVoice)return Promise.resolve(false);
  return new Promise(resolve=>{
    const u=new SpeechSynthesisUtterance(job.text);
    u.lang='tr-TR';if(trVoice)u.voice=trVoice;
    u.rate=.885;u.pitch=1;u.volume=sfx.getVolume().voice;
    const fin=ok=>{u.onend=u.onerror=null;job.stop=null;resolve(ok);};
    job.stop=()=>{fin(false);try{speechSynthesis.cancel();}catch(_){}};
    u.onend=()=>fin(true);u.onerror=()=>fin(false);
    try{speechSynthesis.speak(u);}catch(_){fin(false);}
  });
}
async function run(job,{key,voice,alt,recordingOnly}) {
  try {
    let ok=await recorded(job,key);
    if(!recordingOnly && !ok && job===active)ok=await generated(job,voice,alt).catch(()=>false);
    if(!recordingOnly && !ok && job===active)ok=await fallback(job);
    if(!ok && !recordingOnly && job===active){job.captionOnly=true;await wait(job,Math.min(4400,700+job.text.length*43));}
  }catch(_){}
  finally{finish(job);}
}
function begin(job,delay=0) {
  active=job;caption(job.text);sfx.setSpeaking(true);
  job.limit=setTimeout(()=>finish(job),job.options.key?32000:Math.max(5800,job.text.length*125+3500));
  if(delay)wait(job,delay).then(()=>{if(job===active)run(job,job.options);});
  else run(job,job.options);
}
// Aynı göreve tekrar dokunmak cümleyi kesip başlatmaz. En fazla bir
// yeni yönerge bekler. Art arda dokunuşlar eski ara yönergeleri biriktirmez.
// Sayma oyunu ve bilerek değiştirilen ekranlarda anlık yanıt gerekir.
export function speak(text,options={}) {
  text=norm(text);
  if(!text)return Promise.resolve();
  const id=JSON.stringify([text,options.voice,options.key,!!options.recordingOnly]);
  if(active?.id===id){dropQueue();return active.promise;}
  if(queued?.id===id)return queued.promise;
  if(!active && id===lastText && performance.now()-lastEnd<425)return Promise.resolve();
  if(!sfx.canNarrate()) {showSilent(text);return Promise.resolve();}
  const job={id,text,options};
  job.promise=new Promise(resolve=>{job.resolve=resolve;});
  dropQueue();
  if(active && !active.captionOnly && !options.interrupt && !options.recordingOnly &&
      text.length>8 && (active.text.length>8 || active.options.key)) queued=job;
  else {
    if(active)finish(active,true);
    begin(job);
  }
  return job.promise;
}
