const defaults = require('./defaults.json');
const { db } = require('../modules/contact/inbox');
const schema = {
  projects:['category','title','description','url'],
  skills:['title','items'],
  education:['title','institution','description'],
  certificates:['title','issuer','url'],
  blog:['title','body']
};

function clean(input) {
  const out={};
  function field(value,key) {
    const limit = {about:4000,body:12000,description:1500,intro:500,url:1000,items:500}[key] || 120;
    if(typeof value!=='string' || !value.trim() || value.length>limit) throw Error('Check '+key+' (1–'+limit+' characters)');
    if(key==='url'){
      let url;
      try {url=new URL(value)} catch {throw Error('Enter a complete HTTPS link')}
      if(url.protocol!=='https:' || url.username || url.password) throw Error('Enter a public HTTPS link');
      return url.href;
    }
    return value.trim();
  }
  for(const key of ['status','role','intro','about']) out[key]=field(input?.[key],key);
  for(const [key,columns] of Object.entries(schema)){
    if(!Array.isArray(input[key]) || input[key].length>40) throw Error('Limit each section to 40 entries');
    out[key]=input[key].map(row=>Object.fromEntries(columns.map(c=>[c,field(row?.[c],c)])));
  }
  return out;
}
function read(){
  const row=db?.prepare('SELECT revision,document FROM settings WHERE id=1').get();
  const media=db?.prepare('SELECT kind FROM media').all().map(x=>x.kind)||[];
  return {revision:row?.revision||0,content:row?JSON.parse(row.document):defaults,media};
}
function publish(revision,document){
  const data=JSON.stringify(document);
  if(revision===0) return db.prepare('INSERT OR IGNORE INTO settings VALUES(1,1,?)').run(data).changes;
  return db.prepare('UPDATE settings SET revision=revision+1,document=? WHERE id=1 AND revision=?').run(data,revision).changes;
}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const paragraphs=s=>s.split(/\n\s*\n/).map(x=>'<p>'+escape(x)+'</p>').join('');
function render(html){
  const {content:c,media,revision}=read();
  if(!revision && !media.length) return html;
  const covers=html.match(/<div class="cover">.*?<\/svg><\/div>/g);
  const grid=(rows,template,cls='')=>'<div class="grid '+cls+'">'+rows.map((x,i)=>'<article>'+template(x,i)+'</article>').join('')+'</div>';
  const parts={
    intro:'<small class="badge">'+escape(c.status)+'</small><h1>Prince<br><em>Kumar Shah.</em></h1><strong class="role">'+escape(c.role)+'</strong>'+paragraphs(c.intro),
    about:'<div>'+paragraphs(c.about),
    projects:'<div class="switches" role="group" aria-label="Filter projects"><button aria-pressed="true">All projects</button>'+
      c.projects.map(p=>'<button aria-pressed="false">'+escape(p.title)+'</button>').join('')+'</div>'+
      grid(c.projects,(p,i)=>covers[i%covers.length]+'<small>'+escape(p.category)+'</small><h3>'+escape(p.title)+'</h3>'+paragraphs(p.description)+'<a href="'+escape(p.url)+'">Explore project ↗</a>'),
    skills:grid(c.skills,p=>'<h3>'+escape(p.title)+'</h3>'+p.items.split(',').map(x=>'<span>'+escape(x.trim())+'</span>').join(' '),'tags'),
    education:'<div class="study">'+c.education.map(p=>'<small>'+escape(p.institution)+'</small><h3>'+escape(p.title)+'</h3>'+paragraphs(p.description)).join('')+'</div>',
    certificates:c.certificates.length?grid(c.certificates,p=>'<small>'+escape(p.issuer)+'</small><h3>'+escape(p.title)+'</h3><a href="'+escape(p.url)+'">Verify credential ↗</a>'):'<p>No public credentials yet.</p>',
    blog:c.blog.map(p=>'<details><summary>'+escape(p.title)+'</summary>'+paragraphs(p.body)+'</details>').join('')
  };
  if(media.includes('photo')) parts.photo='<img class="art portrait" src="/profile-photo" alt="Prince Kumar Shah" width="540" height="520">';
  return html.replace(/<!--(\w+)-->[\s\S]*?<!--\/\1-->/g,(original,key)=>parts[key]??original);
}
module.exports={schema,clean,read,publish,render};
