// Tüm temel kumandalar çizgisel SVG; platformun emoji karakterlerine bağlı değil.
const $=id=>document.getElementById(id);
const drawings={
  pause:'<rect x="6" y="5" width="4" height="14" rx="1.4" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.4" fill="currentColor"/>',
  car:'<path d="m3 11 2-1 2-5h10l2 5 2 1v7H3z" fill="#ff8564"/><path d="M6 10h12l-1.7-4H7.7z" fill="#e8fbff"/><path d="M5 18v2M19 18v2M6 14h1M17 14h1M10 15h4"/>',
  shirt:'<path d="M9 4a3.2 3.2 0 0 0 6 0l6.8 3.6-2.7 5-2.3-1V21H7.2v-9.4l-2.3 1-2.7-5z" fill="#6bc9dc"/><path d="M10 13h4"/>',
  flag:'<path d="M5 21V3m0 1q3-2 8 0t8 0v10q-3 2-8 0t-8 0" fill="#fff"/><path d="M5 4h4v5H5m4 0h4v5H9m4-10h4v5h-4m4 0h4v5h-4" stroke="none" fill="currentColor"/>',
  jump:'<path d="M5 12.4 12 4l7 8.4M12 5v12M7 21h10" stroke-width="3.2"/>',
  dash:'<path d="m8 5 7 7-7 7M15 5l7 7-7 7M2 9h3M1 15h4" stroke-width="2.8"/>',
  volume:'<path d="M3 9h4l5-5v16l-5-5H3z" fill="#78d4c2"/><path d="M16 8q3 4 0 8m3-11q5 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3z" fill="#a9bdc4"/><path d="m16 9 6 6m0-6-6 6"/>',
  idea:'<path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9z" fill="#ffd45e"/><path d="M10 20h4m-3 2h2M9 8q0-2 3-3"/>',
  star:'<path d="m12 2 3.2 6.1 6.6 1-4.8 4.8 1.1 6.9-6.1-3.3-6.1 3.3L7 14 2 9.2l6.9-1z" fill="#ffd04f" stroke="#d67a1b"/><path d="m8 11 3-1 1-3" stroke="#fff9bb"/>',
  home:'<path d="M5 11v9h14v-9M2 12 12 3l10 9" fill="#ffd694"/><path d="M10 20v-6h4v6"/>',
  paw:'<path d="M4 17c0-2 5-8 8-8s8 6 8 8c0 5-5 2-8 2s-8 3-8-2Z" fill="currentColor" stroke="none"/><g stroke="none" fill="currentColor"><ellipse cx="4" cy="9" rx="2.2" ry="3"/><ellipse cx="9.3" cy="5" rx="2.2" ry="3"/><ellipse cx="14.7" cy="5" rx="2.2" ry="3"/><ellipse cx="20" cy="9" rx="2.2" ry="3"/></g>'
};
export const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${drawings[k]}</svg>`;
export function paintControls(){
  for (const [id,k] of Object.entries({'ev-dugme':'pause','mahalle-dugme':'home','pist-dugme':'flag','gardrop-dugme':'shirt','garaj-dugme':'car','yardim-dugme':'idea','ziplama':'jump','dash-dugme':'dash'})){
    const b=$(id), badge=b.querySelector('.bildirim-nokta');
    b.innerHTML=icon(k); if(badge)b.append(badge);
    b.title=b.getAttribute('aria-label');
  }
  for(const name of ['yildiz-sayac','kisa-yol','oyna','ilk-kaydet']){
    const el=$(name).querySelector('.ikon');
    if(el)el.innerHTML=icon(name==='yildiz-sayac'?'star':'paw');
  }
  $('yildiz-sayac').setAttribute('role','button');
  $('yildiz-sayac').tabIndex=0;
  document.querySelectorAll('button').forEach(b=>b.addEventListener('pointerup',()=>b.blur()));
}
export function timeLabel(s) {
  const n=Math.floor(s);
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')+'.'+Math.floor(s*10)%10;
}
