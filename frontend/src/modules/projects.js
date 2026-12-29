(() => {
  'use strict';
const filters=document.querySelectorAll('.switches button');
filters.forEach((button,index)=>button.onclick=()=>{
  filters.forEach(b=>b.setAttribute('aria-pressed',b===button));
  document.querySelectorAll('#work article').forEach((card,i)=>card.hidden=index!==0&&index!==i+1);
});
})();
