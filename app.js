const $=s=>document.querySelector(s);
const OWNER_SECRET='ahmed-owner-2026';
const isOwner=()=>{
  try{
    const h=new URLSearchParams(location.hash.replace(/^#/,'')).get('owner');
    if(h===OWNER_SECRET)localStorage.setItem('owner_key',OWNER_SECRET);
    return localStorage.getItem('owner_key')===OWNER_SECRET||location.protocol==='file:';
  }catch{return false;}
};
const ADMIN=isOwner();

const MENU_CATS=[
  {key:'All',label:'All'},
  {key:'Photos',label:'Photos'},
  {key:'Videos',label:'Videos'},
  {key:'GIFs',label:'GIFs'},
  {key:'Realistic',label:'Realistic'},
  {key:'Anime Animated',label:'Anime Animated'},
  {key:'Girls',label:'Girls'},
  {key:'Boys',label:'Boys'},
  {key:'Others',label:'Others'}
];

const THEMES={
  emerald:{bg:'#041818',card:'#082627',text:'#f2f8f8',hero:'#073b3a',accent:'#f4b400'},
  midnight:{bg:'#090b14',card:'#121629',text:'#eef2ff',hero:'#181e3b',accent:'#38bdf8'},
  crimson:{bg:'#16080c',card:'#240e15',text:'#fff1f4',hero:'#3b111d',accent:'#fb7185'},
  sand:{bg:'#f3efe6',card:'#fffdf8',text:'#1b2220',hero:'#1d4d44',accent:'#d97706'}
};

const DESC_SYNONYMS={
  guts:['غاتس','berserk','بيرسيرك','سيف','black swordsman','درع','ظلام','انتقام','قاتل'],
  dark:['ظلام','اسود','ليل','دموي','غامض','dark','shadow','night','crimson','احمر'],
  sword:['سيف','قتال','معركة','محارب','اكشن','sword','battle','warrior','katana'],
  girl:['بنت','فتاة','انمي بنات','كيوت','جميلة','waifu','girl','princess','sakura'],
  boy:['ولد','شاب','بطل','شخصية','boy','hero','knight','shonen'],
  animated:['متحرك','متحركة','فيديو','gif','live','motion','loop','انمي متحرك'],
  realistic:['واقعي','واقعية','حقيقي','سينمائي','4k','hdr','realistic','cinema'],
  rain:['مطر','عاصفة','غائم','rain','storm','neon','سايبر','مدينة']
};

const DEFAULT_LEGAL={
  privacy:'نحن نحترم خصوصيتك. الإعجابات والتعليقات تُحفظ لخدمة المعرض فقط، وحسابات الزوار المحلية تُخزّن على متصفحك.',
  terms:'جميع الخلفيات والصور المعروضة مخصصة للاستخدام الشخصي والمعاينة. يُمنع إساءة الاستخدام أو نشر محتوى مخالف.',
  about:'معرض خلفيات أنمي وصور مختارة مع دعم للتصنيفات، التعليقات، والحسابات الشخصية.'
};

let site=window.SITE||{
  name:'معرض صوري',
  items:[],
  supports:[],
  hero:{img:'',color:'#073b3a',accent:'#f4b400'},
  theme:{preset:'emerald',bg:'#041818',card:'#082627',text:'#f2f8f8',accent:'#f4b400'},
  legal:{...DEFAULT_LEGAL}
},shown=[],cat='All',favOnly=false,pos=0,editing=null,activeCommentId=null,commentSort='new',syncTimer=null,rootPrefix=null,toastTimer=null,lastPullError='';

const USERS_KEY='gallery_users_v1',SESSION_KEY='gallery_current_user_v1';
let users={};
try{users=JSON.parse(localStorage.getItem(USERS_KEY)||'{}')||{}}catch{users={}}
let currentUserId='';
try{currentUserId=localStorage.getItem(SESSION_KEY)||''}catch{currentUserId=''}

const getUser=()=>currentUserId&&users[currentUserId]?users[currentUserId]:null;
const saveUsers=()=>{try{localStorage.setItem(USERS_KEY,JSON.stringify(users))}catch{}};
const setSession=id=>{
  currentUserId=id||'';
  try{if(currentUserId)localStorage.setItem(SESSION_KEY,currentUserId);else localStorage.removeItem(SESSION_KEY);}catch{}
};
const userFavs=()=>{
  const u=getUser();
  if(u)return new Set(Array.isArray(u.favs)?u.favs:[]);
  try{return new Set(JSON.parse(localStorage.getItem('favs')||'[]'))}catch{return new Set()}
};
const setUserFavs=set=>{
  const arr=[...set];
  const u=getUser();
  if(u){u.favs=arr;saveUsers();}
  else{try{localStorage.setItem('favs',JSON.stringify(arr))}catch{}}
};

const P={
  plus:'<path d="M12 5v14M5 12h14"/>',
  heart:'<path d="M12 21 3.5 12.500a5.500 5.500 0 0 1 8.500-7 5.500 5.500 0 0 1 8.500 7z"/>',
  down:'<path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/>',
  upload:'<path d="M12 16V4m-5 5 5-5 5 5M5 20h14"/>',
  share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.600 13.500 6.800 4M15.400 6.500l-6.800 4"/>',
  edit:'<path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/>',
  trash:'<path d="M3 6h18M8 6V3h8v3M19 6l-1 15H6L5 6"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  chat:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>'
};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]||''}</svg>`;
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const safeUrl=u=>{try{const x=new URL(u);return x.protocol==='https:'||x.protocol==='http:'?x.href:'';}catch{return '';}};
const safeMediaSrc=u=>{
  const s=String(u||'').trim();
  if(!s)return '';
  if(/^data:(image\/(png|jpe?g|webp|gif)|video\/(mp4|webm));base64,[A-Za-z0-9+/=]+$/i.test(s))return s;
  return safeUrl(s);
};
const safeColor=(c,fb='#073b3a')=>/^#[0-9a-fA-F]{3,8}$/.test(String(c||''))?c:fb;
const btn=(a,n,label,on=false,extra='')=>`<button type="button" data-a="${a}" class="${on?'on':''}" aria-label="${esc(label)}" title="${esc(label)}">${icon(n)}${extra}</button>`;
const setName=()=>{const h1=$('h1');if(h1)h1.textContent=site.name;document.title=site.name;};
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('gallery',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function store(mode,fn){const d=await db();return new Promise((ok,no)=>{const t=d.transaction('s',mode),q=fn(t.objectStore('s'));t.oncomplete=()=>ok(q.result);t.onabort=()=>no(t.error)})}
const C=window.CLOUD||{},DB=(C.dbUrl||'').replace(/\/+$/,''),CLOUD=!!DB;
const canEdit=()=>isOwner();
const isVideo=src=>typeof src==='string'&&(src.startsWith('data:video/')||/\.(mp4|webm)(\?|$)/i.test(src));
const isGif=src=>typeof src==='string'&&(src.startsWith('data:image/gif')||/\.gif(\?|$)/i.test(src));
const safeRun=(fn,fb=null)=>{try{return fn();}catch(e){console.warn('[gallery]',e);return fb;}};

function toast(msg){
  let el=$('#galleryToast');
  if(!el){
    el=document.createElement('div');
    el.id='galleryToast';
    el.style.cssText='position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(16px);background:#0b2a2b;color:#f4f7f7;border:1px solid var(--accent,#f4b400);padding:10px 16px;border-radius:999px;z-index:1200;font-size:13px;opacity:0;transition:all .2s ease;pointer-events:none';
    document.body.appendChild(el);
  }
  el.textContent=msg;
  el.style.opacity='1';
  el.style.transform='translateX(-50%) translateY(0)';
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{
    el.style.opacity='0';
    el.style.transform='translateX(-50%) translateY(16px)';
  },2200);
}

function timeAgo(ts){
  const s=Math.max(1,Math.floor((Date.now()-Number(ts||Date.now()))/1000));
  if(s<60)return 'الآن';
  const m=Math.floor(s/60);if(m<60)return `منذ ${m} د`;
  const h=Math.floor(m/60);if(h<24)return `منذ ${h} س`;
  return `منذ ${Math.floor(h/24)} ي`;
}

function buildSearchText(item){
  const base=`${item.title||''} ${item.text||''} ${item.cat||''} ${isVideo(item.img)?'video متحرك':'photo صورة'} ${isGif(item.img)?'gif متحرك':''}`.toLowerCase();
  const extra=[];
  for(const [tag,words] of Object.entries(DESC_SYNONYMS)){
    if(words.some(w=>base.includes(w.toLowerCase()))||base.includes(tag.toLowerCase())){
      extra.push(tag,...words);
    }
  }
  return `${base} ${extra.join(' ')}`.toLowerCase();
}

function normalizeSupports(raw){
  if(!Array.isArray(raw))return[];
  return raw.map(s=>({
    label:String(s?.label||'').trim(),
    value:String(s?.value||'').trim(),
    url:String(s?.url||'').trim()
  })).filter(s=>s.label||s.value||s.url);
}

function normalizeTheme(raw){
  const preset=THEMES[raw?.preset]?raw.preset:'emerald';
  const base=THEMES[preset];
  return{
    preset,
    bg:safeColor(raw?.bg,base.bg),
    card:safeColor(raw?.card,base.card),
    text:safeColor(raw?.text,base.text),
    accent:safeColor(raw?.accent,base.accent)
  };
}

function detectMediaCat(item){
  const raw=String(item?.cat||'').trim();
  const match=MENU_CATS.find(m=>m.key.toLowerCase()===raw.toLowerCase());
  if(match)return match.key;
  if(isVideo(item?.img))return 'Videos';
  if(isGif(item?.img))return 'GIFs';
  return raw||'Photos';
}

function injectBaseStyles(){
  if($('#galleryEnhStyles'))return;
  const st=document.createElement('style');
  st.id='galleryEnhStyles';
  st.textContent=`
    :root{--bg:#041818;--card:#082627;--text:#f2f8f8;--accent:#f4b400;}
    dialog::backdrop{background:rgba(0,0,0,.65);backdrop-filter:blur(2px)}
    dialog{border:0;padding:0;background:transparent;max-width:95vw}
    .cmt-card{padding:10px 12px;border-radius:10px;background:#071b1c;border:1px solid #1d4c4e;display:grid;gap:6px}
    .cmt-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .cmt-user{display:inline-flex;align-items:center;gap:8px}
    .cmt-av{width:26px;height:26px;border-radius:50%;background:var(--accent);color:#111;font-weight:700;font-size:12px;display:inline-flex;align-items:center;justify-content:center}
    .cmt-meta{font-size:11px;opacity:.7}
    .cmt-del{background:transparent;border:0;color:#ff9b9b;cursor:pointer;font-size:12px}
    #siteFooter{margin-top:32px;padding:20px;border-top:1px solid rgba(255,255,255,.14);background:rgba(0,0,0,.22);border-radius:14px;display:grid;gap:14px}
    .ft-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
    .ft-box{padding:12px;border-radius:10px;background:rgba(0,0,0,.2);border:1px solid rgba(255,255,255,.1)}
    .ft-box h4{margin:0 0 6px;color:var(--accent)}
    .ft-box p{margin:0;font-size:13px;line-height:1.6;white-space:pre-line}
  `;
  document.head.appendChild(st);
}

function attachBackdropClose(dlg){
  if(!dlg||dlg.dataset.backdropBound)return;
  dlg.dataset.backdropBound='1';
  dlg.addEventListener('click',e=>{
    if(e.target===dlg){
      dlg.querySelectorAll('video').forEach(v=>v.pause());
      dlg.close();
    }
  });
}

function applyThemeAndHero(){
  const th=normalizeTheme(site.theme);
  const hero=site.hero||{img:'',color:THEMES[th.preset].hero,accent:th.accent};
  const hColor=safeColor(hero.color,THEMES[th.preset].hero);
  const accent=safeColor(th.accent,'#f4b400');

  document.documentElement.style.setProperty('--bg',th.bg);
  document.documentElement.style.setProperty('--card',th.card);
  document.documentElement.style.setProperty('--text',th.text);
  document.documentElement.style.setProperty('--accent',accent);
  document.body.style.backgroundColor=th.bg;
  document.body.style.color=th.text;

  const header=$('header')||$('#hero')||document.body;
  if(header){
    header.style.setProperty('--hero-bg',hColor);
    header.style.setProperty('--accent',accent);
    header.style.backgroundColor=hColor;
    header.style.borderBottomColor=accent;
    const safeHeroImg=!isVideo(hero.img)?safeMediaSrc(hero.img):'';
    if(safeHeroImg){
      header.style.backgroundImage=`linear-gradient(rgba(5,28,28,.65),rgba(5,28,28,.75)),url("${safeHeroImg.replace(/"/g,'%22')}")`;
      header.style.backgroundSize='cover';
      header.style.backgroundPosition='center';
    }else{
      header.style.backgroundImage=`linear-gradient(135deg,${hColor},#0b2a2b)`;
    }
  }
  const cInp=$('#heroColorInput'),aInp=$('#heroAccentInput'),pSel=$('#themePresetSelect'),bgInp=$('#themeBgInput'),cardInp=$('#themeCardInput');
  if(cInp&&document.activeElement!==cInp)cInp.value=hColor;
  if(aInp&&document.activeElement!==aInp)aInp.value=accent;
  if(pSel&&document.activeElement!==pSel)pSel.value=th.preset;
  if(bgInp&&document.activeElement!==bgInp)bgInp.value=th.bg;
  if(cardInp&&document.activeElement!==cardInp)cardInp.value=th.card;
}

function ensureUI(){
  injectBaseStyles();
  attachBackdropClose($('#view'));
  attachBackdropClose($('#editor'));

  if(!$('#sideDrawer')){
    const backdrop=document.createElement('div');
    backdrop.id='drawerBackdrop';
    backdrop.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:998;display:none';
    backdrop.onclick=()=>toggleDrawer(false);
    document.body.appendChild(backdrop);

    const drawer=document.createElement('aside');
    drawer.id='sideDrawer';
    drawer.style.cssText='position:fixed;top:0;right:0;width:270px;max-width:85vw;height:100vh;background:#072425;color:#f4f7f7;border-left:1px solid #235c5e;z-index:999;padding:18px;display:flex;flex-direction:column;gap:12px;transform:translateX(100%);transition:transform .22s ease;overflow:auto';
    drawer.innerHTML=`
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #1d4e50;padding-bottom:10px">
        <strong style="letter-spacing:.5px">Categories</strong>
        <button type="button" id="closeDrawerBtn" style="padding:4px 10px;border-radius:8px;border:1px solid #2b6668;background:#0b3132;color:#fff;cursor:pointer">✕</button>
      </div>
      <nav id="drawerCats" style="display:grid;gap:6px"></nav>`;
    document.body.appendChild(drawer);
    $('#closeDrawerBtn').onclick=()=>toggleDrawer(false);
  }

  if(!$('#drawerToggleBtn')){
    const header=$('header')||document.body;
    const b=document.createElement('button');
    b.id='drawerToggleBtn';
    b.type='button';
    b.setAttribute('aria-label','Open menu');
    b.style.cssText='padding:8px 12px;border-radius:10px;border:1px solid #2b6668;background:#082728;color:#fff;display:inline-flex;align-items:center;gap:6px;cursor:pointer';
    b.innerHTML=`${icon('menu')}<span>Menu</span>`;
    b.onclick=()=>toggleDrawer(true);
    header.prepend(b);
  }

  if(!$('#userAccountBar')){
    const header=$('header')||document.body;
    const bar=document.createElement('div');
    bar.id='userAccountBar';
    bar.style.cssText='display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap;margin-inline-start:auto';
    header.append(bar);
  }

  if(!$('#accountDlg')){
    const d=document.createElement('dialog');
    d.id='accountDlg';
    d.innerHTML=`<form id="accountForm" style="min-width:290px;max-width:420px;padding:16px;background:#0b2a2b;color:#f4f7f7;border:1px solid #1f5455;border-radius:12px;display:grid;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <h3 style="margin:0">حسابي الشخصي</h3>
        <button type="button" data-a="close">✕</button>
      </div>
      <input id="accName" required maxlength="60" placeholder="اسمك" style="padding:8px 10px;border-radius:8px;border:1px solid #2b6668;background:#071b1c;color:#fff">
      <label style="font-size:13px;opacity:.9">صورة شخصية خاصة بك (اختياري)</label>
      <input id="accAvatarFile" type="file" accept="image/*" style="color:#fff">
      <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">
        <button type="button" id="logoutAccBtn" style="padding:8px 12px;border-radius:8px;border:1px solid #5a2525;background:#2b1111;color:#ffb4b4;cursor:pointer">تسجيل خروج</button>
        <button type="submit" style="padding:8px 16px;border-radius:8px;border:0;background:var(--accent,#f4b400);color:#111;font-weight:700;cursor:pointer">حفظ الحساب</button>
      </div>
    </form>`;
    document.body.appendChild(d);
    attachBackdropClose(d);

    $('#logoutAccBtn').onclick=()=>{
      setSession('');
      favOnly=false;
      renderAccountBar();
      render();
      d.close();
      toast('تم تسجيل الخروج');
    };

    $('#accountForm').onsubmit=async e=>{
      e.preventDefault();
      const name=$('#accName').value.trim();
      if(!name)return;
      const existing=getUser();
      const id=existing?.id||('u_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
      let avatar=existing?.avatar||'';
      const f=$('#accAvatarFile')?.files?.[0];
      if(f){
        try{avatar=await shrink(f);}
        catch{return alert('تعذر قراءة الصورة الشخصية');}
      }
      const prevFavs=existing?.favs||[...userFavs()];
      users[id]={id,name,avatar,favs:prevFavs};
      saveUsers();
      setSession(id);
      renderAccountBar();
      render();
      d.close();
      toast('تم حفظ الحساب');
    };
  }

  if(!$('#headerSupportInline')){
    const h1=$('h1');
    const wrap=document.createElement('div');
    wrap.id='headerSupportInline';
    wrap.style.cssText='display:inline-flex;gap:8px;flex-wrap:wrap;align-items:center;margin-inline-start:12px;vertical-align:middle';
    if(h1&&h1.parentElement)h1.after(wrap);
    else($('header')||document.body).append(wrap);
  }

  if(!$('#commentsDlg')){
    const d=document.createElement('dialog');
    d.id='commentsDlg';
    d.innerHTML=`<div style="min-width:300px;max-width:520px;padding:18px;background:#0b2a2b;color:#f4f7f7;border:1px solid #1f5455;border-radius:14px;display:grid;gap:12px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div style="display:flex;align-items:center;gap:8px">
          <h3 style="margin:0">التعليقات</h3>
          <select id="cmtSortSel" style="padding:4px 8px;border-radius:8px;border:1px solid #2b6668;background:#071b1c;color:#fff;font-size:12px">
            <option value="new">الأحدث</option>
            <option value="old">الأقدم</option>
          </select>
        </div>
        <button type="button" data-a="close">✕</button>
      </div>
      <div id="commentsList" style="max-height:280px;overflow:auto;display:grid;gap:8px"></div>
      <form id="commentForm" style="display:grid;gap:8px">
        <input id="cAuthor" maxlength="50" placeholder="اسمك (اختياري)" style="padding:8px 10px;border-radius:8px;border:1px solid #2b6668;background:#071b1c;color:#fff">
        <textarea id="cText" required maxlength="400" placeholder="اكتب تعليقك..." rows="2" style="padding:8px 10px;border-radius:8px;border:1px solid #2b6668;background:#071b1c;color:#fff"></textarea>
        <button type="submit" style="padding:9px;border-radius:8px;border:0;background:var(--accent,#f4b400);color:#111;font-weight:700;cursor:pointer">إرسال التعليق</button>
      </form>
    </div>`;
    document.body.appendChild(d);
    attachBackdropClose(d);

    $('#cmtSortSel').onchange=e=>{commentSort=e.target.value;if(activeCommentId)openComments(activeCommentId);};
    $('#commentForm').onsubmit=async e=>{
      e.preventDefault();
      const item=site.items.find(x=>x.id===activeCommentId);
      if(!item)return;
      const text=$('#cText').value.trim();
      if(!text)return;
      const u=getUser();
      const author=($('#cAuthor').value.trim()||u?.name||'زائر');
      const prev=Array.isArray(item.comments)?[...item.comments]:[];
      const newCmt={id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),author,text,at:Date.now()};
      item.comments=[...prev,newCmt];
      $('#cText').value='';
      openComments(item.id);
      render();
      if(CLOUD){
        try{
          await api(`${rootPrefix||''}/photos/${encodeURIComponent(item.id)}/comments.json`,'PUT',item.comments);
          toast('تم إرسال التعليق');
        }catch{
          item.comments=prev;
          openComments(item.id);
          render();
          alert('تعذر حفظ التعليق في السحابة');
        }
      }else{
        await save();
        toast('تم إرسال التعليق');
      }
    };
  }

  if(!$('#ownerThemeBox')){
    const tBox=document.createElement('section');
    tBox.id='ownerThemeBox';
    tBox.style.cssText='margin:10px 0;padding:12px;border:1px dashed #2b6668;border-radius:10px;background:#082223;display:none;gap:8px;flex-wrap:wrap;align-items:center';
    tBox.innerHTML=`
      <strong>واجهة الموقع الخارجية:</strong>
      <select id="themePresetSelect" style="padding:7px 10px;border-radius:8px;border:1px solid #2b6668;background:#061819;color:#fff">
        <option value="emerald">Emerald Dark</option>
        <option value="midnight">Midnight Neon</option>
        <option value="crimson">Crimson Anime</option>
        <option value="sand">Sand Light</option>
      </select>
      <label style="display:inline-flex;align-items:center;gap:4px">خلفية <input id="themeBgInput" type="color"></label>
      <label style="display:inline-flex;align-items:center;gap:4px">كروت <input id="themeCardInput" type="color"></label>
      <button type="button" id="saveThemeBtn" style="padding:8px 14px;border-radius:8px;border:0;background:var(--accent,#f4b400);color:#111;font-weight:700;cursor:pointer">حفظ الواجهة</button>`;
    const target=$('#admin')||$('main')||document.body;
    target.prepend(tBox);

    $('#themePresetSelect').onchange=e=>{
      const base=THEMES[e.target.value]||THEMES.emerald;
      site.theme={preset:e.target.value,bg:base.bg,card:base.card,text:base.text,accent:base.accent};
      applyThemeAndHero();
    };
    $('#saveThemeBtn').onclick=async()=>{
      if(!canEdit())return;
      const preset=$('#themePresetSelect')?.value||'emerald';
      const base=THEMES[preset]||THEMES.emerald;
      site.theme={
        preset,
        bg:safeColor($('#themeBgInput')?.value,base.bg),
        card:safeColor($('#themeCardInput')?.value,base.card),
        text:base.text,
        accent:safeColor($('#heroAccentInput')?.value,base.accent)
      };
      applyThemeAndHero();
      if(await saveSettingsOnly())toast('تم حفظ واجهة الموقع الخارجية');
    };
  }

  if(!$('#ownerHeroBox')){
    const hBox=document.createElement('section');
    hBox.id='ownerHeroBox';
    hBox.style.cssText='margin:10px 0;padding:12px;border:1px dashed #2b6668;border-radius:10px;background:#082223;display:none;gap:8px;flex-wrap:wrap;align-items:center';
    hBox.innerHTML=`
      <strong>تخصيص الصورة الخضراء العلوية:</strong>
      <input id="heroFileInput" type="file" accept="image/*,image/gif" style="max-width:220px;color:#fff">
      <label style="display:inline-flex;align-items:center;gap:4px">لون الخلفية <input id="heroColorInput" type="color" value="#073b3a"></label>
      <label style="display:inline-flex;align-items:center;gap:4px">لون التمييز <input id="heroAccentInput" type="color" value="#f4b400"></label>
      <button type="button" id="saveHeroBtn" style="padding:8px 14px;border-radius:8px;border:0;background:var(--accent,#f4b400);color:#111;font-weight:700;cursor:pointer">حفظ البانر</button>
      <button type="button" id="resetHeroBtn" style="padding:8px 12px;border-radius:8px;border:1px solid #2b6668;background:#0b3132;color:#fff;cursor:pointer">إزالة الصورة</button>`;
    const target=$('#admin')||$('main')||document.body;
    target.prepend(hBox);

    $('#saveHeroBtn').onclick=async()=>{
      if(!canEdit())return;
      const f=$('#heroFileInput')?.files?.[0];
      let img=site.hero?.img||'';
      if(f){
        try{img=await shrink(f);}
        catch{return alert('تعذر ضغط صورة البانر، جرّب صورة أصغر');}
      }
      const accent=safeColor($('#heroAccentInput')?.value,'#f4b400');
      site.hero={img,color:safeColor($('#heroColorInput')?.value,'#073b3a'),accent};
      site.theme=normalizeTheme({...site.theme,accent});
      applyThemeAndHero();
      if(await saveSettingsOnly())toast('تم حفظ تخصيص البانر العلوي');
    };
    $('#resetHeroBtn').onclick=async()=>{
      if(!canEdit())return;
      site.hero={img:'',color:safeColor($('#heroColorInput')?.value,'#073b3a'),accent:safeColor($('#heroAccentInput')?.value,'#f4b400')};
      if($('#heroFileInput'))$('#heroFileInput').value='';
      applyThemeAndHero();
      if(await saveSettingsOnly())toast('تمت إزالة صورة البانر');
    };
  }

  if(!$('#ownerSupportBox')){
    const box=document.createElement('section');
    box.id='ownerSupportBox';
    box.style.cssText='margin:12px 0;padding:12px;border:1px dashed #2b6668;border-radius:10px;background:#082223;display:none;gap:10px;flex-direction:column';
    box.innerHTML=`
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <strong>إدارة وسائل الدعم المالي (لك فقط):</strong>
        <button type="button" id="addSupportRowBtn" style="padding:6px 12px;border-radius:8px;border:1px solid #2b6668;background:#0c3132;color:#fff;cursor:pointer">+ إضافة وسيلة</button>
      </div>
      <div id="supportRows" style="display:grid;gap:8px"></div>
      <div style="display:flex;justify-content:flex-end">
        <button type="button" id="saveSupportBtn" style="padding:9px 16px;border-radius:8px;border:0;background:var(--accent,#f4b400);color:#111;font-weight:700;cursor:pointer">حفظ وسائل الدعم</button>
      </div>`;
    const target=$('#admin')||$('main')||document.body;
    target.prepend(box);
    $('#addSupportRowBtn').onclick=()=>{
      site.supports=normalizeSupports(site.supports);
      site.supports.push({label:'',value:'',url:''});
      renderSupportRows();
    };
    $('#saveSupportBtn').onclick=async()=>{
      if(!canEdit())return;
      const rows=[...document.querySelectorAll('#supportRows .srow')].map(r=>({
        label:r.querySelector('.s-label').value.trim(),
        value:r.querySelector('.s-value').value.trim(),
        url:r.querySelector('.s-url').value.trim()
      }));
      site.supports=normalizeSupports(rows);
      renderSupportBanner();
      if(await saveSettingsOnly())toast('تم حفظ وسائل الدعم');
    };
  }

  if(!$('#siteFooter')){
    const ft=document.createElement('footer');
    ft.id='siteFooter';
    ft.innerHTML=`
      <div class="ft-grid">
        <div class="ft-box"><h4>سياسة الخصوصية</h4><p id="ftPrivacy"></p></div>
        <div class="ft-box"><h4>شروط الاستخدام</h4><p id="ftTerms"></p></div>
        <div class="ft-box"><h4>عن الموقع ومعلومات مهمة</h4><p id="ftAbout"></p></div>
      </div>
      <div id="ownerLegalEditor" style="display:none;gap:8px;flex-direction:column;padding-top:8px;border-top:1px dashed rgba(255,255,255,.18)">
        <strong>تعديل سياسات ومعلومات الفوتر (لك فقط):</strong>
        <textarea id="legalPrivacyInp" rows="2" placeholder="سياسة الخصوصية" style="padding:8px;border-radius:8px;background:#061819;color:#fff;border:1px solid #2b6668"></textarea>
        <textarea id="legalTermsInp" rows="2" placeholder="شروط الاستخدام" style="padding:8px;border-radius:8px;background:#061819;color:#fff;border:1px solid #2b6668"></textarea>
        <textarea id="legalAboutInp" rows="2" placeholder="معلومات مهمة عن الموقع" style="padding:8px;border-radius:8px;background:#061819;color:#fff;border:1px solid #2b6668"></textarea>
        <button type="button" id="saveLegalBtn" style="align-self:flex-start;padding:8px 16px;border-radius:8px;border:0;background:var(--accent,#f4b400);color:#111;font-weight:700;cursor:pointer">حفظ الفوتر</button>
      </div>`;
    ($('main')||document.body).after(ft);

    $('#saveLegalBtn').onclick=async()=>{
      if(!canEdit())return;
      site.legal={
        privacy:$('#legalPrivacyInp').value.trim()||DEFAULT_LEGAL.privacy,
        terms:$('#legalTermsInp').value.trim()||DEFAULT_LEGAL.terms,
        about:$('#legalAboutInp').value.trim()||DEFAULT_LEGAL.about
      };
      renderFooter();
      if(await saveSettingsOnly())toast('تم حفظ سياسات ومعلومات الموقع');
    };
  }

  const catSel=$('#cat');
  if(catSel&&catSel.tagName==='SELECT'&&!catSel.dataset.filled){
    catSel.innerHTML=MENU_CATS.filter(c=>c.key!=='All').map(c=>`<option value="${esc(c.key)}">${esc(c.label)}</option>`).join('');
    catSel.dataset.filled='1';
  }
  const fi=$('#files');
  if(fi)fi.accept='image/*,image/gif,video/mp4,video/webm';
  const q=$('#q');
  if(q)q.placeholder='ابحث بالاسم أو الوصف (مثال: غاتس، سيف، ظلام، متحرك...)';
}

function renderFooter(){
  const leg={...DEFAULT_LEGAL,...(site.legal||{})};
  if($('#ftPrivacy'))$('#ftPrivacy').textContent=leg.privacy;
  if($('#ftTerms'))$('#ftTerms').textContent=leg.terms;
  if($('#ftAbout'))$('#ftAbout').textContent=leg.about;
  const owner=canEdit();
  if($('#ownerLegalEditor')){
    $('#ownerLegalEditor').style.display=owner?'flex':'none';
    if(owner){
      if(document.activeElement!==$('#legalPrivacyInp'))$('#legalPrivacyInp').value=leg.privacy;
      if(document.activeElement!==$('#legalTermsInp'))$('#legalTermsInp').value=leg.terms;
      if(document.activeElement!==$('#legalAboutInp'))$('#legalAboutInp').value=leg.about;
    }
  }
}

function renderAccountBar(){
  const bar=$('#userAccountBar');
  if(!bar)return;
  const u=getUser();
  if(u){
    const avSrc=safeMediaSrc(u.avatar);
    const av=avSrc
      ?`<img src="${esc(avSrc)}" alt="${esc(u.name)}" style="width:28px;height:28px;border-radius:50%;object-fit:cover;border:1px solid var(--accent,#f4b400)">`
      :`<span style="width:28px;height:28px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:#123b3c;font-weight:700">${esc((u.name||'U')[0])}</span>`;
    bar.innerHTML=`<button type="button" id="openAccountBtn" style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;border:1px solid #2b6668;background:#082728;color:#fff;cursor:pointer">${av}<span>${esc(u.name)}</span></button>`;
  }else{
    bar.innerHTML=`<button type="button" id="openAccountBtn" style="padding:6px 12px;border-radius:999px;border:0;background:var(--accent,#f4b400);color:#111;font-weight:700;cursor:pointer">إنشاء حساب / دخول</button>`;
  }
  $('#openAccountBtn').onclick=()=>{
    const dlg=$('#accountDlg');
    if(!dlg)return;
    $('#accName').value=u?.name||'';
    if($('#accAvatarFile'))$('#accAvatarFile').value='';
    if(!dlg.open)dlg.showModal();
  };
}

function toggleDrawer(open){
  const d=$('#sideDrawer'),b=$('#drawerBackdrop');
  if(!d||!b)return;
  d.style.transform=open?'translateX(0)':'translateX(100%)';
  b.style.display=open?'block':'none';
}

function renderDrawerCats(){
  const wrap=$('#drawerCats');
  if(!wrap)return;
  const extra=[...new Set(site.items.map(i=>detectMediaCat(i)).filter(k=>!MENU_CATS.some(m=>m.key===k)))];
  const all=[...MENU_CATS,...extra.map(k=>({key:k,label:k}))];
  wrap.innerHTML=all.map(c=>`<button type="button" data-cat="${esc(c.key)}" style="text-align:left;padding:10px 12px;border-radius:8px;border:1px solid ${cat===c.key?'var(--accent,#f4b400)':'#1d4e50'};background:${cat===c.key?'var(--accent,#f4b400)':'#092c2d'};color:${cat===c.key?'#111':'#f4f7f7'};font-weight:${cat===c.key?'700':'500'};cursor:pointer">${esc(c.label)}</button>`).join('');
}

function renderSupportRows(){
  const wrap=$('#supportRows');
  if(!wrap)return;
  const list=normalizeSupports(site.supports);
  const items=list.length?list:[{label:'فودافون كاش',value:'',url:''}];
  wrap.innerHTML=items.map((s,idx)=>`
    <div class="srow" data-idx="${idx}" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input class="s-label" type="text" value="${esc(s.label)}" placeholder="الوسيلة (فودافون كاش / باي بال)" style="flex:1 1 150px;padding:8px 10px;border-radius:8px;border:1px solid #2b6668;background:#061819;color:#fff">
      <input class="s-value" type="text" value="${esc(s.value)}" placeholder="الرقم أو الحساب" style="flex:1 1 150px;padding:8px 10px;border-radius:8px;border:1px solid #2b6668;background:#061819;color:#fff">
      <input class="s-url" type="url" value="${esc(s.url)}" placeholder="رابط الدفع (اختياري)" style="flex:1 1 180px;padding:8px 10px;border-radius:8px;border:1px solid #2b6668;background:#061819;color:#fff">
      <button type="button" class="s-del" style="padding:8px 10px;border-radius:8px;border:1px solid #5a2525;background:#2b1111;color:#ffb4b4;cursor:pointer">حذف</button>
    </div>`).join('');
  wrap.querySelectorAll('.s-del').forEach(b=>{
    b.onclick=()=>{
      const rows=[...document.querySelectorAll('#supportRows .srow')].map(r=>({
        label:r.querySelector('.s-label').value.trim(),
        value:r.querySelector('.s-value').value.trim(),
        url:r.querySelector('.s-url').value.trim()
      }));
      rows.splice(Number(b.closest('.srow').dataset.idx),1);
      site.supports=rows;
      renderSupportRows();
    };
  });
}

function renderSupportBanner(){
  const owner=canEdit();
  const box=$('#ownerSupportBox'),hBox=$('#ownerHeroBox'),tBox=$('#ownerThemeBox'),inline=$('#headerSupportInline');
  if(box){
    box.style.display=owner?'flex':'none';
    if(owner&&!box.dataset.init){box.dataset.init='1';renderSupportRows();}
  }
  if(hBox)hBox.style.display=owner?'flex':'none';
  if(tBox)tBox.style.display=owner?'flex':'none';
  if(inline){
    const list=normalizeSupports(site.supports);
    if(!list.length){inline.innerHTML='';return;}
    inline.innerHTML=list.map(s=>{
      const href=safeUrl(s.url);
      return `<span style="display:inline-flex;gap:6px;align-items:center;padding:5px 10px;border-radius:999px;background:rgba(7,27,28,.85);border:1px solid #2b6668;font-size:13px">
        <span>${esc(s.label||'Support')}</span>
        ${s.value?`<strong dir="ltr" style="color:var(--accent,#f4b400)">${esc(s.value)}</strong>`:''}
        ${s.value?`<button type="button" data-copy="${esc(s.value)}" style="padding:2px 8px;border-radius:999px;border:0;background:var(--accent,#f4b400);color:#111;font-weight:700;cursor:pointer">نسخ</button>`:''}
        ${href?`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" style="padding:2px 8px;border-radius:999px;background:#1b5e60;color:#fff;text-decoration:none">فتح</a>`:''}
      </span>`;
    }).join('');
    inline.querySelectorAll('[data-copy]').forEach(b=>{
      b.onclick=()=>{navigator.clipboard?.writeText(b.dataset.copy).catch(()=>{});toast('تم النسخ');};
    });
  }
}

function openComments(id){
  ensureUI();
  const item=site.items.find(x=>x.id===id);
  if(!item)return;
  activeCommentId=id;
  const u=getUser();
  if($('#cAuthor')&&u&&!$('#cAuthor').value)$('#cAuthor').value=u.name||'';
  const rawList=Array.isArray(item.comments)?[...item.comments]:[];
  rawList.sort((a,b)=>commentSort==='old'?Number(a.at||0)-Number(b.at||0):Number(b.at||0)-Number(a.at||0));
  const owner=canEdit();
  $('#commentsList').innerHTML=rawList.length
    ?rawList.map(c=>{
      const initial=(c.author||'ز')[0];
      const canDel=owner||(u&&c.author===u.name);
      return `<div class="cmt-card">
        <div class="cmt-head">
          <div class="cmt-user"><span class="cmt-av">${esc(initial)}</span><strong>${esc(c.author||'زائر')}</strong><span class="cmt-meta">${timeAgo(c.at)}</span></div>
          ${canDel?`<button type="button" class="cmt-del" data-del-cmt="${esc(c.id)}">حذف</button>`:''}
        </div>
        <p style="margin:0;line-height:1.5">${esc(c.text)}</p>
      </div>`;
    }).join('')
    :'<p style="opacity:.7">لا توجد تعليقات بعد.</p>';
  $('#commentsList').querySelectorAll('[data-del-cmt]').forEach(b=>{
    b.onclick=async()=>{
      const prev=Array.isArray(item.comments)?[...item.comments]:[];
      item.comments=prev.filter(x=>x.id!==b.dataset.delCmt);
      openComments(item.id);
      render();
      if(CLOUD){
        try{
          await api(`${rootPrefix||''}/photos/${encodeURIComponent(item.id)}/comments.json`,'PUT',item.comments);
          toast('تم حذف التعليق');
        }catch{
          item.comments=prev;
          openComments(item.id);
          render();
          alert('تعذر حذف التعليق من السحابة');
        }
      }else{
        await save();
        toast('تم حذف التعليق');
      }
    };
  });
  if(!$('#commentsDlg').open)$('#commentsDlg').showModal();
}

async function api(path,method='GET',body){
  const cleanPath=path.startsWith('/')?path:`/${path}`;
  const r=await fetch(`${DB}${cleanPath}`,{
    method,
    headers:method==='GET'?{}:{'Content-Type':'application/json'},
    body:body===undefined?undefined:(typeof body==='string'?body:JSON.stringify(body))
  });
  if(!r.ok)throw new Error(`HTTP_${r.status}`);
  return r.json();
}

function getSettingsPayload(){
  const supports=normalizeSupports(site.supports);
  const theme=normalizeTheme(site.theme);
  const hero={
    img:isVideo(site.hero?.img)?'':(site.hero?.img||''),
    color:safeColor(site.hero?.color,THEMES[theme.preset].hero),
    accent:safeColor(site.hero?.accent,theme.accent)
  };
  const legal={...DEFAULT_LEGAL,...(site.legal||{})};
  return {name:site.name||'معرض صوري',supports,hero,theme,legal};
}

async function saveSettingsOnly(){
  const payload=getSettingsPayload();
  try{
    if(!CLOUD)return await store('readwrite',s=>s.put({...site,...payload},'site'));
    await api(`${rootPrefix||''}/settings.json`,'PATCH',payload);
    return true;
  }catch(err){
    const msg=String(err?.message||err);
    alert(msg.includes('403')?'قاعدة Firebase رافعة الكتابة (403)':'تعذر حفظ الإعدادات: '+msg);
    return false;
  }
}

async function pull(){
  let data=null,lastErr=null;
  const candidates=rootPrefix!==null?[`${rootPrefix}.json`]:['/gallery.json','/.json'];
  for(const p of candidates){
    try{
      const res=await api(p);
      if(res&&typeof res==='object'){
        data=res;
        if(rootPrefix===null)rootPrefix=p==='/gallery.json'?'/gallery':'';
        lastErr=null;
        break;
      }
    }catch(e){lastErr=e;}
  }
  if(!data&&lastErr){
    lastPullError=String(lastErr?.message||lastErr);
    throw lastErr;
  }
  lastPullError='';
  const photosObj=data?.photos||data?.items||null;
  const raw=photosObj
    ?Object.entries(photosObj).map(([id,v])=>({id,likes:0,comments:[],...(v&&typeof v==='object'?v:{})}))
    :[];
  const s=data?.settings||{};
  const supports=normalizeSupports(s.supports||(s.supportPhone||s.supportNote?[{label:s.supportNote||'Support',value:s.supportPhone||'',url:''}]:[]));
  const theme=normalizeTheme(s.theme);
  site={
    name:s.name||site.name,
    supports,
    theme,
    legal:{...DEFAULT_LEGAL,...(s.legal||{})},
    hero:{
      img:isVideo(s.hero?.img)?'':(s.hero?.img||''),
      color:safeColor(s.hero?.color,THE
