(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const all=s=>document.querySelectorAll(s);
  let token='', revision=0, offset=0, timer, dirty=false;
  const notify=text=>$('#result').textContent=text;
  function node(tag,text){
    const element=document.createElement(tag);
    if(text!=null)element.textContent=text;
    return element;
  }
  function button(title,handler){
    const b=node('button',title);
    b.type='button';
    b.onclick=handler;
    return b;
  }
  function signOut(){
    token='';dirty=false;
    location.replace('/admin');
  }
  function activity(){
    clearTimeout(timer);
    if(token)timer=setTimeout(signOut,1200000);
  }
  window.addEventListener('pointerdown',activity);
  window.addEventListener('keydown',activity);
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
  window.addEventListener('pageshow',e=>{if(e.persisted)signOut()});
  $('#exit').onclick=()=>{if(!dirty||confirm('Discard unpublished edits?'))signOut()};
  async function api(path,method='GET',body){
    const headers={Authorization:'Bearer '+token};
    if(body && !(body instanceof Blob)){
      headers['Content-Type']='application/json';
      body=JSON.stringify(body);
    }
    const r=await fetch('/api/admin/'+path,{method,headers,body,redirect:'error',signal:AbortSignal.timeout(20000)});
    const data=await r.json();
    if(!r.ok)throw Error(data.message||'Request failed');
    return data;
  }
  function run(fn){
    return async e=>{
      e.preventDefault();
      const b=e.currentTarget;
      if(b.tagName==='BUTTON')b.disabled=true;
      notify('');
      try{await fn()}catch(err){notify(err.message)}
      finally{if(b.tagName==='BUTTON' && !['prev','next'].includes(b.id))b.disabled=false}
    };
  }
  const title=s=>s[0].toUpperCase()+s.slice(1);
  function field(name,value){
    const label=node('label',({items:'Skills, separated by commas',url:'Public HTTPS link',status:'Availability',intro:'Introduction'})[name]||title(name));
    const multi=['about','intro','body','description'].includes(name);
    const input=node(multi?'textarea':'input');
    if(multi)input.rows=name==='body'?9:4;
    if(name==='url')input.type='url';
    input.dataset.key=name;
    input.required=true;
    input.value=value;
    input.maxLength=({about:4000,body:12000,description:1500,intro:500,url:1000,items:500})[name]||120;
    label.append(input);
    return label;
  }
  function group(name){
    const el=node('details');
    el.append(node('summary',title(name)));
    $('#groups').append(el);
    return el;
  }
  function build(data){
    revision=data.revision;
    $('#revision').textContent='Published version '+revision;
    const profile=group('profile');
    profile.open=true;
    for(const key of ['status','role','intro','about'])profile.append(field(key,data.content[key]));
    for(const [section,columns] of Object.entries(data.schema)){
      const box=group(section);
      box.dataset.section=section;
      const list=node('div');
      function add(values){
        const entry=node('fieldset');
        for(const column of columns)entry.append(field(column,values[column]||''));
        const controls=node('div');controls.className='row';
        const remove=button('Remove',()=>{entry.remove();dirty=true});
        remove.className='danger';
        controls.append(button('↑ Move up',()=>{
          if(entry.previousElementSibling)list.insertBefore(entry,entry.previousElementSibling);
          dirty=true;
        }),remove);
        entry.append(controls);
        list.append(entry);
        return entry;
      }
      box.append(list,button('+ Add entry',()=>{dirty=true;add({}).querySelector('input,textarea').focus()}));
      data.content[section].forEach(add);
    }
    $('#mail').textContent=data.notifications?'Email alerts configured. Accepted means the provider received the request.':'Email alerts off. Messages are stored here.';
    for(const b of all('[data-reset]'))b.hidden=!data.media.includes(b.dataset.reset);
  }
  const values=el=>Object.fromEntries([...el.querySelectorAll('[data-key]')].map(i=>[i.dataset.key,i.value]));
  $('#editor').oninput=()=>{dirty=true};
  $('#editor').addEventListener('invalid',e=>{e.target.closest('details').open=true},true);
  $('#editor').onsubmit=run(async()=>{
    const content=values($('#groups details'));
    for(const box of all('[data-section]'))content[box.dataset.section]=[...box.querySelectorAll('fieldset')].map(values);
    const data=await api('content','PUT',{revision,content});
    revision=data.revision;
    dirty=false;
    $('#revision').textContent='Published version '+revision;
    notify('Published. Open View site to review the changes.');
  });
  async function messages(){
    const data=await api('messages?offset='+offset);
    if(offset && !data.rows.length){offset=Math.max(0,offset-20);return messages()}
    $('#messages').replaceChildren();
    $('#count').textContent=data.total+' messages · '+data.unread+' unread';
    $('#next').disabled=offset+20>=data.total;
    $('#prev').disabled=!offset;
    for(const m of data.rows){
      const card=node('article');
      if(!m.seen)card.className='unread';
      const line=node('div');line.className='row';
      const endpoint='messages/'+m.id;
      const del=button('Delete',run(async()=>{
        if(!confirm('Permanently delete this message?'))return;
        await api(endpoint,'DELETE');await messages();
      }));
      del.className='danger';
      line.append(button(m.seen?'Mark unread':'Mark read',run(async()=>{await api(endpoint,'PATCH');await messages()})),del);
      card.append(node('small','#'+m.id+' · '+new Date(m.received).toLocaleString()+' · Mail '+m.status),node('strong',m.name),node('span',m.email),node('p',m.message),line);
      $('#messages').append(card);
    }
  }
  $('#refresh').onclick=run(messages);
  $('#prev').onclick=run(async()=>{offset-=20;await messages()});
  $('#next').onclick=run(async()=>{offset+=20;await messages()});
  async function view(name){
    for(const b of all('[data-view]')){
      const active=b.dataset.view===name;
      b.setAttribute('aria-pressed',active);
      $('#'+b.dataset.view).hidden=!active;
    }
    if(name==='inbox')await messages();
  }
  for(const b of all('[data-view]'))b.onclick=run(()=>view(b.dataset.view));
  let jpeg;
  $('#photo').onchange=run(async()=>{
    const file=$('#photo').files[0];
    jpeg=null;$('#preview').hidden=true;
    if(!file)return;
    if(file.size>10000000 || !['image/jpeg','image/png'].includes(file.type))throw Error('Select a PNG or JPEG under 10 MB.');
    const image=await createImageBitmap(file);
    const scale=Math.min(1,1280/Math.max(image.width,image.height));
    const canvas=node('canvas');
    canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    image.close();
    jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.9));
    if(!jpeg)throw Error('Could not process this photo');
    $('#preview').src=URL.createObjectURL(jpeg);$('#preview').hidden=false;
  });
  for(const b of all('[data-upload]'))b.onclick=run(async()=>{
    const type=b.dataset.upload;
    const file=type==='photo'?jpeg:$('#resume').files[0];
    if(!file||file.size>5242880)throw Error('Choose a valid file up to 5 MB first.');
    notify((await api(type,'PUT',file)).message);
    $('[data-reset="'+type+'"]').hidden=false;
  });
  for(const b of all('[data-reset]'))b.onclick=run(async()=>{
    if(!confirm('Replace this upload with the original file?'))return;
    notify((await api(b.dataset.reset,'DELETE')).message);
    b.hidden=true;
  });
  $('#login').onsubmit=run(async()=>{
    if(!isSecureContext)throw Error('Use HTTPS or localhost to sign in.');
    const submit=$('#login button');
    if(submit.disabled)return;
    submit.disabled=true;
    token=$('#key').value.trim();$('#key').value='';
    try{
      const data=await api('dashboard');
      build(data);activity();
      $('#login').hidden=true;$('#workspace').hidden=false;$('#exit').hidden=false;
      await view('editor');
    }catch(e){token='';throw e}
    finally{submit.disabled=false}
  });
  $('#login button').disabled=false;
})();
