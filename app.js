const $=s=>document.querySelector(s);
const ADMIN=location.hash==='#admin'||location.protocol==='file:';
let site=window.SITE||{name:'معرض صوري',items:[]},shown=[],cat='الكل',favOnly=false,pos=0,editing=null,favs=new Set();
try{favs=new Set(JSON.parse(localStorage.getItem('favs')||'[]'))}catch{}
const P={plus:'<path d="M12 5v14M5 12h14"/>',heart:'<path d="M12 21 3.5 12.500a5.500 5.500 0 0 1 8.500-7 5.500 5.500 0 0 1 8.500 7z"/>',down:'<path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/>',upload:'<path d="M12 16V4m-5 5 5-5 5 5M5 20h14"/>',share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.600 13.500 6.800 4M15.400 6.500l-6.800 4"/>',edit:'<path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/>',trash:'<path d="M3 6h18M8 6V3h8v3M19 6l-1 15H6L5 6"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>'};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('gallery',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function store(mode,fn){const d=await db();return new Promise((ok,no)=>{const t=d.transaction('s',mode),q=fn(t.objectStore('s'));t.oncomplete=()=>ok(q.result);t.onabort=()=>no(t.error)})}
const C=window.CLOUD||{},CLOUD=!!(C.apiKey&&C.projectId),API=`https://firestore.googleapis.com/v1/projects/${C.projectId}/databases/(default)/documents`;
let token=sessionStorage.getItem('token')||'',synced=new Map(),syncedName='';
const canEdit=()=>ADMIN&&(!CLOUD||!!token);
async function api(url,method='GET',body){const r=await fetch(url,{method,body,headers:method==='GET'?{}:{Authorization:'Bearer '+token,'Content-Type':'application/json'}});if(!r.ok)throw r.status;return r.json()}
const toBody=i=>JSON.stringify({fields:Object.fromEntries(['title','text','cat','img','at'].map(k=>[k,{stringValue:i[k]||''}]))});
function snapshot(){synced=new Map(site.items.map(i=>[i.id,toBody(i)]));syncedName=site.name}
async function pull(){let items=[],page='';
do{const q=page?`&pageToken=${encodeURIComponent(page)}`:'';const d=await api(`${API}/photos?pageSize=30&key=${C.apiKey}${q}`);
    for(const x of d.documents||[])items.push({id:x.name.split('/').pop(),...Object.fromEntries(Object.entries(x.fields).map(([k,v])=>[k,v.stringValue]))});
    page=d.nextPageToken||''}while(page);
  const name=await api(`${API}/settings/site?key=${C.apiKey}`).then(d=>d.fields.name.stringValue).catch(()=>site.name);
  site={name,items:items.sort((a,b)=>b.at-a.at)};snapshot()}
async function save(){
  try{
    if(!CLOUD)return await store('readwrite',s=>s.put(site,'site'));
    site.items.forEach((i,n)=>i.at||=String(Date.now()-n));
    for(const i of site.items)if(synced.get(i.id)!==toBody(i))await api(`${API}/photos/${i.id}`,'PATCH',toBody(i));
    for(const id of synced.keys())if(!site.items.some(i=>i.id===id))await api(`${API}/photos/${id}`,'DELETE');
    if(site.name!==syncedName)await api(`${API}/settings/site`,'PATCH',JSON.stringify({fields:{name:{stringValue:site.name}}}));
    snapshot();return true;
  }catch(err){
    if(err===401)sessionStorage.removeItem('token');
    alert(err===401?'انتهت الجلسة، سجّل الدخول من جديد':err===403?'لا توجد صلاحية (403): راجع الـ UID في Rules':'تعذر الحفظ: '+err);
    if(CLOUD)location.reload();
  }
}
const setName=()=>{$('h1').textContent=document.title=site.name};
const btn=(a,i,label,on)=>`<button data-a="${a}" class="${on?'on':''}" title="${label}" aria-label="${label}">${icon(i)}</button>`;
function render(){
  const q=$('#q').value.trim().toLowerCase(),cats=['الكل',...new Set(site.items.map(i=>i.cat).filter(Boolean))];
  if(!cats.includes(cat))cat='الكل';
  $('#cats').innerHTML=cats.map(c=>`<button data-cat="${esc(c)}" class="${c===cat?'on':''}">${esc(c)}</button>`).join('');
  shown=site.items.filter(i=>(cat==='الكل'||i.cat===cat)&&(!favOnly||favs.has(i.id))&&(i.title+' '+i.text).toLowerCase().includes(q));
  $('#grid').innerHTML=shown.map(i=>`<figure data-id="${esc(i.id)}"><button class="ph" data-a="open"><img src="${esc(i.img)}" alt="${esc(i.title)}" loading="lazy"></button><figcaption><h2>${esc(i.title)}</h2><p>${esc(i.text)}</p><div class="acts">${btn('fav','heart','مفضلة',favs.has(i.id))}${btn('down','down','تنزيل')}${btn('share','share','مشاركة')}${canEdit()?btn('edit','edit','تعديل')+btn('del','trash','حذف'):''}</div></figcaption></figure>`).join('');
  $('#empty').hidden=shown.length>0;
}
function show(n){pos=(n+shown.length)%shown.length;const i=shown[pos];$('#vimg').src=i.img;$('#vt').textContent=i.title;$('#vx').textContent=i.text;if(!$('#view').open)$('#view').showModal()}
function openEditor(i){editing=i;$('#form').reset();if(i){$('#title').value=i.title;$('#text').value=i.text;$('#cat').value=i.cat}$('#editor h3').textContent=i?'تعديل الصورة':'إضافة صورة';$('#editor').showModal()}
function download(href,name){const a=document.createElement('a');a.href=href;a.download=name;a.click()}
async function shrink(f){const b=await createImageBitmap(f),c=document.createElement('canvas');let max=1400,out;
  do{const k=Math.min(1,max/Math.max(b.width,b.height));c.width=b.width*k;c.height=b.height*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);out=c.toDataURL('image/jpeg',.8);max*=.8}while(out.length>500000);
  return out}
async function share(i){const f=new File([await(await fetch(i.img)).blob()],'image.jpg',{type:'image/jpeg'});
  if(navigator.canShare?.({files:[f]}))navigator.share({files:[f],title:i.title,text:i.text}).catch(()=>{});
  else{await navigator.clipboard.writeText(i.title+'\n'+i.text);alert('تم نسخ النص')}}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.cat){cat=b.dataset.cat;return render()}
  const a=b.dataset.a,id=b.closest('[data-id]')?.dataset.id,i=site.items.find(x=>x.id===id);
  if(a==='open')show(shown.indexOf(i));
  if(a==='prev')show(pos-1);
  if(a==='next')show(pos+1);
  if(a==='close')b.closest('dialog').close();
  if(a==='add')openEditor(null);
  if(a==='edit')openEditor(i);
  if(a==='del'&&confirm('حذف هذه الصورة؟')){site.items=site.items.filter(x=>x!==i);await save();render()}
  if(a==='fav'){favs.has(id)?favs.delete(id):favs.add(id);try{localStorage.setItem('favs',JSON.stringify([...favs]))}catch{}render()}
  if(a==='favs'){favOnly=!favOnly;b.classList.toggle('on',favOnly);render()}
  if(a==='down')download(i.img,(i.title||'image')+'.jpg');
  if(a==='share')share(i);
  if(a==='export')download(URL.createObjectURL(new Blob(['window.SITE='+JSON.stringify(site)+';'],{type:'text/javascript'})),'data.js');
});
$('#form').onsubmit=async e=>{e.preventDefault();
  const files=[...$('#files').files],m={title:$('#title').value.trim(),text:$('#text').value.trim(),cat:$('#cat').value.trim()};
  if(!editing&&!files.length)return alert('اختر صورة أولاً');
  try{const imgs=await Promise.all(files.map(shrink));
    if(editing)Object.assign(editing,m,imgs[0]?{img:imgs[0]}:{});
    else site.items.unshift(...imgs.map(img=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2),img,...m})));
  }catch{return alert('تعذرت قراءة الصورة، جرّب صيغة JPG أو PNG')}
  await save();render();$('#editor').close()};
$('#q').oninput=render;
$('#siteName').onchange=e=>{site.name=e.target.value.trim()||'معرض صوري';setName();save()};
window.onhashchange=()=>location.reload();
(async()=>{
  const local=ADMIN&&!CLOUD&&await store('readonly',s=>s.get('site')).catch(()=>null);
  if(local)site=local;
  if(canEdit())$('#empty').textContent='لا توجد صور بعد. اضغط «إضافة صورة» لتبدأ.';
  if(CLOUD)try{await pull()}catch(err){$('#empty').textContent='تعذر تحميل الصور ('+err+')، راجع Firestore والـ Rules'}
  document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
  $('#admin').hidden=!ADMIN;
  const on=(s,v)=>$(s).hidden=!v;
  on('#siteName',canEdit());on('[data-a=add]',canEdit());on('[data-a=export]',!CLOUD);on('#loginBtn',CLOUD&&!token);on('#migrate',CLOUD&&token);
  $('#siteName').value=site.name;setName();render();
})();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
document.addEventListener('click',async e=>{const a=e.target.closest('button')?.dataset.a;
  if(a==='login')$('#signin').showModal();
  if(a==='migrate'){
    const old=(await store('readonly',s=>s.get('site')).catch(()=>null))||window.SITE;
    const add=(old?.items||[]).filter(i=>!synced.has(i.id));
    if(!add.length)return alert('لا توجد صور سابقة لرفعها من هذا المتصفح');
    for(const i of add)if(i.img.length>500000)i.img=await shrink(await(await fetch(i.img)).blob());
    site.items.push(...add);if(await save()){render();alert('تم رفع الصور: '+add.length)}
  }
});
$('#login').onsubmit=async e=>{e.preventDefault();
  const d=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${C.apiKey}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('#email').value,password:$('#pass').value,returnSecureToken:true})}).then(r=>r.json()).catch(()=>({}));
  if(!d.idToken)return alert('تعذر الدخول: '+(d.error?.message||'تأكد من الاتصال'));
  sessionStorage.setItem('token',d.idToken);location.reload()};
