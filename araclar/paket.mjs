// Tek dosyalık sürümü derler. Kaynak oyun Node veya ağ erişimi gerektirmez.
// Bu aracı çalıştırmak için Node.js + esbuild (0.28.2 ile sınandı).
import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.resolve(process.argv[2] || 'Ayicik-Mahallede.html');
process.chdir(root);
const read=f=>fs.readFileSync(f,'utf8');
const b64=f=>fs.readFileSync(f).toString('base64');
const media={};
for (const d of ['ses','icerik']){
  for(const f of fs.readdirSync(d,{recursive:true})){
    const name=path.join(d,f);
    if(!fs.statSync(name).isFile())continue;
    const key=name.split(path.sep).join('/');
    media[key]=b64(name);
  }
}
// Bu fetch, yalnızca oyunun ses/içerik modüllerine uygulanır. Ağ yedeği yok.
const table=`const kaynaklar=${JSON.stringify(media)};
async function yerelAl(url){
  const p=decodeURIComponent(new URL(url,'https://offline.invalid/').pathname).slice(1);
  const data=kaynaklar[p];
  if(!data)return new Response(null,{status:404});
  const type=p.endsWith('.json')?'application/json':p.endsWith('.mp3')?'audio/mpeg':'audio/mp4';
  const s=atob(data),bytes=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++) bytes[i]=s.charCodeAt(i);
  return new Response(bytes,{headers:{'Content-Type':type}});
}`;
const {outputFiles}=await build({
 entryPoints:['js/main.js'],alias:{three:path.resolve('vendor/three.module.min.js')},
 bundle:true,write:false,format:'iife',target:'es2022',charset:'utf8',minify:true,
 define:{'import.meta.url':'"https://offline.invalid/js/core/main.js"'},
 plugins:[{name:'tek-dosya',setup(build){
  build.onLoad({filter:/[/\\]js[/\\].*\.js$/},({path:f})=>{
    let contents=read(f).replace(/\bfetch\(/g,'yerelAl(');
    contents=contents.replace(/if \(document\.querySelector\('link\[href\*=/g,"if (true || document.querySelector('link[href*=");
    contents=contents.replace("if ('serviceWorker' in navigator", "if (false && 'serviceWorker' in navigator");
    return {contents,loader:'js'};
  });
 }}]
});
let html=read('index.html')
  .replace(/<link rel="(manifest|apple-touch-icon)".*?>/g,'')
  .replace(/<link rel="stylesheet" href="(.*?)">/g,(_,src)=>'<style>'+read(src).replaceAll('../ikon/mahalle.webp','data:image/webp;base64,'+b64('ikon/mahalle.webp'))+'</style>')
  .replace(/<script type="importmap">[\s\S]*?<\/script>/,'');
const js=('/* '+read('vendor/three.LICENSE')+' */\n(()=>{'+table+';\n'+outputFiles[0].text+'})();').replace(/<\/script/gi,'<\\/script');
html=html.replace('<script type="module" src="js/main.js"></script>',()=>'<script>'+js+'</script>');
fs.writeFileSync(out,html);
console.log(path.basename(out),fs.statSync(out).size,Object.keys(media).length,'gömülü dosya');
