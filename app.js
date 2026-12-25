const $=s=>document.querySelector(s);
const ADMIN=true;
const OWNER_SECRET='ahmed-owner-2026'; // غيّر ده لمفتاح سري خاص بيك
const isOwner=()=>{
  const h=new URLSearchParams(location.hash.replace(/^#/,'')).get('owner');
  if(h===OWNER_SECRET){try{localStorage.setItem('owner_key',OWNER_SECRET)}catch{}}
  try{return localStorage.getItem('owner_key')===OWNER_SECRET||location.protocol==='file:';}catch{return false;}
};
let site=window.SITE||{name:'معرض صوري',items:[],supportPhone:''},shown=[],cat='الكل',favOnly=false,pos=0,editing=null,activeCommentId=null,favs=new Set();
try{favs=new Set(JSON.parse(localStorage.getItem('favs')||'[]'))}catch{}
const P={plus:'<path d="M12 5v14M5 12h14"/>',heart:'<path d="M12 21 3.5 12.500a5.500 5.500 0 0 1 8.500-7 5.500 5.500 0 0 1 8.500 7z"/>',down:'<path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/>',upload:'<path d="M12 16V4m-5 5 5-5 5 5M5 20h14"/>',share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.600 13.500 6.800 4M15.400 6.500l-6.800 4"/>',edit:'<path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/>',trash:'<path d="M3 6h18M8 6V3h8v3M19 6l-1 15H6L5 6"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',chat:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]||''}</svg>`;
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const btn=(a,n,label,on=false,extra='')=>`<button type="button" data-a="${a}" class="${on?'on':''}" aria-label="${esc(label)}" title="${esc(label)}">${icon(n)}${extra}</button>`;
const setName=()=>{const h1=$('h1');if(h1)h1.textContent=site.name;document.title=site.name;};
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('gallery',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function store(mode,fn){const d=await db();return new Promise((ok,no)=>{const t=d.transaction('s',mode),q=fn(t.objectStore('s'));t.oncomplete=()=>ok(q.result);t.onabort=()=>no(t.error)})}
const C=window.CLOUD||{},DB=(C.dbUrl||'').replace(/\/+$/,''),CLOUD=!!DB;
let synced=new Map();
const canEdit=()=>true;
const isVideo=src=>typeof src==='string'&&(src.startsWith('data:video/')||/\.(mp4|webm)(\?|$)/i.test(src));

function ensureUI(){
  if(!$('#commentsDlg')){
    const d=document.createElement('dialog');
    d.id='commentsDlg';
    d.innerHTML=`<div style="min-width:290px;max-width:480px;padding:16px;background:#14141c;color:#fff;border-radius:12px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <h3 style="margin:0">التعليقات</h3>
        <button type="button" data-a="close">✕</button>
      </div>
      <div id="commentsList" style="max-height:260px;overflow:auto;display:grid;gap:8px;margin-bottom:12px"></div>
      <form id="commentForm" style="display:grid;gap:8px">
        <input id="cAuthor" placeholder="اسمك (اختياري)" style="padding:8px;border-radius:8px;border:1px solid #333;background:#0c0c12;color:#fff">
        <textarea id="cText" required placeholder="اكتب تعليقك..." rows="2" style="padding:8px;border-radius:8px;border:1px solid #333;background:#0c0c12;color:#fff"></textarea>
        <button type="submit" style="padding:8px;border-radius:8px;cursor:pointer">إرسال التعليق</button>
      </form>
    </div>`;
    document.body.appendChild(d);
    $('#commentForm').onsubmit=async e=>{
      e.preventDefault();
      const item=site.items.find(x=>x.id===activeCommentId);
      if(!item)return;
      const text=$('#cText').value.trim();
      if(!text)return;
      const author=($('#cAuthor').value.trim()||'زائر');
      item.comments=Array.isArray(item.comments)?item.comments:[];
      const prev=JSON.parse(JSON.stringify(site.items));
      item.comments.push({id:Date.now().toString(36),author,text,at:Date.now()});
      if(!(await save())){site.items=prev;return;}
      $('#cText').value='';
      openComments(item.id);
      render();
    };
  }
  if(!$('#ownerSupportBox')){
    const box=document.createElement('section');
    box.id='ownerSupportBox';
    box.style.cssText='margin:16px 0;padding:12px;border:1px dashed #666;border-radius:12px;display:none;gap:8px;align-items:center;flex-wrap:wrap';
    box.innerHTML=`<strong>دعم مالي (لك فقط):</strong>
      <input id="supportPhoneInput" type="tel" placeholder="رقم الهاتف / المحفظة للدعم" style="padding:8px;border-radius:8px;border:1px solid #444;background:#111;color:#fff">
      <button type="button" id="saveSupportBtn" style="padding:8px 12px;border-radius:8px;cursor:pointer">حفظ الرقم</button>`;
    const target=$('#admin')||$('main')||document.body;
    target.prepend(box);
    $('#saveSupportBtn').onclick=async()=>{
      const prev=site.supportPhone||'';
      site.supportPhone=$('#supportPhoneInput').value.trim();
      if(!(await save())){site.supportPhone=prev;return;}
      renderSupportBanner();
      alert('تم حفظ رقم الدعم');
    };
  }
  if(!$('#supportBanner')){
    const banner=document.createElement('div');
    banner.id='supportBanner';
    banner.style.cssText='margin:10px 0;padding:10px 14px;border-radius:10px;background:#1b1b26;color:#f5f5f5;display:none;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap';
    const target=$('header')||$('main')||document.body;
    target.after(banner);
  }
  const fi=$('#files');
  if(fi)fi.accept='image/*,video/mp4,video/webm';
}

function renderSupportBanner(){
  const box=$('#ownerSupportBox'),banner=$('#supportBanner');
  if(box){
    box.style.display=isOwner()?'flex':'none';
    const inp=$('#supportPhoneInput');
    if(inp&&document.activeElement!==inp)inp.value=site.supportPhone||'';
  }
  if(banner){
    if(site.supportPhone){
      banner.style.display='flex';
      banner.innerHTML=`<span>لدعم المعرض ماليًا: <strong dir="ltr">${esc(site.supportPhone)}</strong></span><button type="button" id="copySupportBtn">نسخ الرقم</button>`;
      $('#copySupportBtn').onclick=()=>{navigator.clipboard?.writeText(site.supportPhone);alert('تم نسخ رقم الدعم');};
    }else{
      banner.style.display='none';
    }
  }
}

function openComments(id){
  ensureUI();
  const item=site.items.find(x=>x.id===id);
  if(!item)return;
  activeCommentId=id;
  const list=Array.isArray(item.comments)?item.comments:[];
  $('#commentsList').innerHTML=list.length
    ?list.map(c=>`<div style="padding:8px;border-radius:8px;background:#1f1f2d"><strong>${esc(c.author||'زائر')}</strong><p style="margin:4px 0 0">${esc(c.text)}</p></div>`).join('')
    :'<p style="opacity:.7">لا توجد تعليقات بعد.</p>';
  if(!$('#commentsDlg').open)$('#commentsDlg').showModal();
}

async function api(path,method='GET',body){
  const r=await fetch(`${DB}${path}`,{
    method,
    headers:method==='GET'?{}:{'Content-Type':'application/json'},
    body:body===undefined?undefined:(typeof body==='string'?body:JSON.stringify(body))
  });
  if(!r.ok)throw r.status;
  return r.json();
}
function snapshot(){synced=new Map(site.items.map(i=>[i.id,JSON.stringify({title:i.title||'',text:i.text||'',cat:i.cat||'',img:i.img||'',at:i.at||'',likes:i.likes||0,comments:i.comments||[]})]));}
async function pull(){
  const data=await api('/gallery.json');
  const raw=data&&data.photos?Object.entries(data.photos).map(([id,v])=>({id,likes:0,comments:[],...v})):[];
  site={
    name:(data&&data.settings&&data.settings.name)||site.name,
    supportPhone:(data&&data.settings&&data.settings.supportPhone)||'',
    items:raw.sort((a,b)=>Number(b.at||0)-Number(a.at||0))
  };
  snapshot();
}
async function save(){
  try{
    if(!CLOUD)return await store('readwrite',s=>s.put(site,'site'));
    site.items.forEach((i,n)=>{i.at=i.at||String(Date.now()-n);i.likes=Number(i.likes||0);i.comments=Array.isArray(i.comments)?i.comments:[];});
    const photos=Object.fromEntries(site.items.map(i=>[i.id,{title:i.title||'',text:i.text||'',cat:i.cat||'',img:i.img||'',at:i.at,likes:i.likes,comments:i.comments}]));
    await api('/gallery.json','PUT',{settings:{name:site.name||'معرض صوري',supportPhone:site.supportPhone||''},photos});
    snapshot();
    return true;
  }catch(err){
    alert(err===403?'قاعدة Firebase رافعة الكتابة للعامة (403) — افتح .write: true في Rules':'تعذر الحفظ: '+err);
    return false;
  }
}
function render(){
  ensureUI();
  renderSupportBanner();
  const q=$('#q').value.trim().toLowerCase(),cats=['الكل',...new Set(site.items.map(i=>i.cat).filter(Boolean))];
  if(!cats.includes(cat))cat='الكل';
  $('#cats').innerHTML=cats.map(c=>`<button data-cat="${esc(c)}" class="${c===cat?'on':''}">${esc(c)}</button>`).join('');
  shown=site.items.filter(i=>(cat==='الكل'||i.cat===cat)&&(!favOnly||favs.has(i.id))&&((i.title||'')+' '+(i.text||'')).toLowerCase().includes(q));
  $('#grid').innerHTML=shown.map(i=>{
    const likes=Number(i.likes||0);
    const cCount=Array.isArray(i.comments)?i.comments.length:0;
    const media=isVideo(i.img)
      ?`<video src="${esc(i.img)}" muted loop autoplay playsinline style="width:100%;height:100%;object-fit:cover"></video>`
      :`<img src="${esc(i.img)}" alt="${esc(i.title)}" loading="lazy">`;
    return `<figure data-id="${esc(i.id)}"><button class="ph" data-a="open">${media}</button><figcaption><h2>${esc(i.title)}</h2><p>${esc(i.text)}</p><div class="acts">${btn('fav','heart','إعجاب',favs.has(i.id),` <span>${likes}</span>`)}${btn('comment','chat','تعليقات',false,` <span>${cCount}</span>`)}${btn('down','down','تنزيل')}${btn('share','share','مشاركة')}${btn('edit','edit','تعديل')}${btn('del','trash','حذف')}</div></figcaption></figure>`;
  }).join('');
  $('#empty').hidden=shown.length>0;
}
function show(n){
  pos=(n+shown.length)%shown.length;const i=shown[pos];
  const vimg=$('#vimg');
  if(vimg){
    const parent=vimg.parentElement;
    let vid=parent.querySelector('video.vvid');
    if(isVideo(i.img)){
      vimg.style.display='none';
      if(!vid){vid=document.createElement('video');vid.className='vvid';vid.controls=true;vid.loop=true;vid.autoplay=true;vid.style.maxWidth='100%';parent.prepend(vid);}
      vid.src=i.img;vid.style.display='';
    }else{
      if(vid)vid.style.display='none';
      vimg.style.display='';vimg.src=i.img;
    }
  }
  $('#vt').textContent=i.title;$('#vx').textContent=i.text;if(!$('#view').open)$('#view').showModal();
}
function openEditor(i){editing=i;$('#form').reset();if(i){$('#title').value=i.title;$('#text').value=i.text;$('#cat').value=i.cat}$('#editor h3').textContent=i?'تعديل الصورة':'إضافة صورة';$('#editor').showModal()}
function download(href,name){const a=document.createElement('a');a.href=href;a.download=name;a.click()}
function readAsDataURL(f){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(f);});}
async function shrink(f){
  if(f.type==='image/gif'||f.type.startsWith('video/')){
    const data=await readAsDataURL(f);
    if(data.length>900000)throw new Error('LARGE_ANIMATION');
    return data;
  }
  const b=await createImageBitmap(f),c=document.createElement('canvas');let max=1400,out;
  do{const k=Math.min(1,max/Math.max(b.width,b.height));c.width=b.width*k;c.height=b.height*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);out=c.toDataURL('image/jpeg',.8);max*=.8}while(out.length>500000);
  return out;
}
async function share(i){
  if(isVideo(i.img)){await navigator.clipboard?.writeText(location.href);alert('تم نسخ رابط المعرض');return;}
  const f=new File([await(await fetch(i.img)).blob()],'image.jpg',{type:'image/jpeg'});
  if(navigator.canShare?.({files:[f]}))navigator.share({files:[f],title:i.title,text:i.text}).catch(()=>{});
  else{await navigator.clipboard.writeText(i.title+'\n'+i.text);alert('تم نسخ النص')}
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.cat){cat=b.dataset.cat;return render()}
  const a=b.dataset.a,id=b.closest('[data-id]')?.dataset.id,i=site.items.find(x=>x.id===id);
  if(a==='open'&&i)show(shown.indexOf(i));
  if(a==='prev')show(pos-1);
  if(a==='next')show(pos+1);
  if(a==='close')b.closest('dialog').close();
  if(a==='add')openEditor(null);
  if(a==='edit'&&i)openEditor(i);
  if(a==='comment'&&i)openComments(i.id);
  if(a==='del'&&i&&confirm('حذف هذه الصورة؟')){
    const prev=JSON.parse(JSON.stringify(site.items));
    site.items=site.items.filter(x=>x!==i);
    if(!(await save())){site.items=prev;return;}
    render();
  }
  if(a==='fav'&&id&&i){
    const had=favs.has(id);
    const prevLikes=Number(i.likes||0);
    if(had){favs.delete(id);i.likes=Math.max(0,prevLikes-1);}
    else{favs.add(id);i.likes=prevLikes+1;}
    try{localStorage.setItem('favs',JSON.stringify([...favs]))}catch{}
    render();
    if(!(await save())){
      if(had)favs.add(id);else favs.delete(id);
      i.likes=prevLikes;
      try{localStorage.setItem('favs',JSON.stringify([...favs]))}catch{}
      render();
    }
  }
  if(a==='favs'){favOnly=!favOnly;b.classList.toggle('on',favOnly);render()}
  if(a==='down'&&i)download(i.img,(i.title||'image')+(isVideo(i.img)?'.mp4':'.jpg'));
  if(a==='share'&&i)share(i);
  if(a==='export')download(URL.createObjectURL(new Blob(['window.SITE='+JSON.stringify(site)+';'],{type:'text/javascript'})),'data.js');
});
$('#form').onsubmit=async e=>{e.preventDefault();
  const files=[...$('#files').files],m={title:$('#title').value.trim(),text:$('#text').value.trim(),cat:$('#cat').value.trim()};
  if(!editing&&!files.length)return alert('اختر صورة أو خلفية متحركة أولاً');
  const prev=JSON.parse(JSON.stringify(site.items));
  try{
    const imgs=await Promise.all(files.map(shrink));
    if(editing)Object.assign(editing,m,imgs[0]?{img:imgs[0]}:{});
    else site.items.unshift(...imgs.map(img=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2),img,likes:0,comments:[],...m})));
  }catch(err){
    return alert(err?.message==='LARGE_ANIMATION'?'الخلفية المتحركة كبيرة جدًا؛ اختر ملف GIF أو فيديو أقصر/أصغر':'تعذرت قراءة الملف، جرّب JPG أو PNG أو GIF أو MP4');
  }
  if(!(await save())){site.items=prev;return;}
  render();$('#editor').close()};
$('#q').oninput=render;
if($('#siteName'))$('#siteName').onchange=async e=>{const prev=site.name;site.name=e.target.value.trim()||'معرض صوري';setName();if(!(await save())){site.name=prev;setName();}};
(async()=>{
  ensureUI();
  const local=!CLOUD&&await store('readonly',s=>s.get('site')).catch(()=>null);
  if(local)site=local;
  $('#empty').textContent='لا توجد صور بعد. اضغط «إضافة صورة» لتبدأ.';
  if(CLOUD)try{await pull()}catch(err){$('#empty').textContent='تعذر تحميل الصور ('+err+')، راجع Realtime Database والـ Rules'}
  document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
  const on=(s,v)=>{const el=$(s);if(el)el.hidden=!v;};
  on('#admin',true);on('#siteName',true);on('[data-a=add]',true);on('[data-a=export]',!CLOUD);on('#loginBtn',false);on('#migrate',false);
  if($('#siteName'))$('#siteName').value=site.name;
  setName();render();
})();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
