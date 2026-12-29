(() => {
  'use strict';
const $=selector=>document.querySelector(selector);
const links=$('#links'),menu=$('#menu'),theme=$('#theme');
const sections=[...document.querySelectorAll('section')].slice(0,-1);
for(const s of sections){
  const a=document.createElement('a');
  a.href='#'+s.id;
  a.textContent=s.id[0].toUpperCase()+s.id.slice(1);
  links.append(a);
}
function toggle(open){
  links.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',open);
}
menu.onclick=()=>toggle(!links.classList.contains('open'));
document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
document.onkeydown=e=>{if(e.key==='Escape')toggle(false)};
function active(){
  const current=sections.filter(s=>s.getBoundingClientRect().top<170).pop();
  for(const a of links.children)a.classList.toggle('active',a.hash==='#'+current?.id);
}
addEventListener('scroll',active);
active();
function setLight(on){
  document.documentElement.classList.toggle('light',on);
  theme.textContent=on?'☾':'☀';
  theme.setAttribute('aria-label',on?'Use dark theme':'Use light theme');
}
try{setLight(localStorage.getItem('light')==='true')}catch{setLight(false)}
theme.onclick=()=>{
  const on=!document.documentElement.classList.contains('light');
  setLight(on);
  try{localStorage.setItem('light',String(on))}catch{}
};
})();
