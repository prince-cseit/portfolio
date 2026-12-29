(() => {
  'use strict';
const $=selector=>document.querySelector(selector);
const form=$('#message'),send=form.querySelector('button'),statusLine=form.querySelector('[role=status]');
const fields=form.elements;
let privateMode=false;
function count(){$('output').value=fields.message.value.length+' / 2000'}
form.oninput=count;
async function configure(){
  try{
    if(location.protocol==='file:'){send.disabled=false;return;}
    const r=await fetch('/api/contact',{signal:AbortSignal.timeout(4000)});
    if(!r.ok)throw Error();
    if((await r.json()).privateInbox!==true){send.disabled=false;return;}
    $('#privateFields').hidden=false;
    $('#subject').hidden=true;
    fields.subject.disabled=true;
    fields.email.disabled=fields.name.disabled=false;
    $('#notice').textContent='Your name, email and message will be stored in my private server inbox.';
    send.textContent='Send private message ↗';
    privateMode=true;
  }catch{
    $('#notice').textContent='Contact service unavailable. Refresh or visit my GitHub profile.';
    return;
  }
  send.disabled=false;
}
form.onsubmit=async e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  if(Object.values(data).some(x=>!x.trim())){
    statusLine.textContent='Please complete each field.';return;
  }
  if(!privateMode){
    location.href='https://github.com/prince-cseit/portfolio/issues/new?'+new URLSearchParams({title:data.subject,body:data.message});
    return;
  }
  send.disabled=true;
  statusLine.textContent='Sending…';
  try{
    const response=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
    const result=await response.json();
    if(response.status===201){form.reset();count()}
    statusLine.textContent=result.message||'Could not confirm delivery.';
  }catch{statusLine.textContent='Could not confirm delivery. Your draft is still here.'}
  finally{send.disabled=false}
};
configure();
})();
