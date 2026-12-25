إليك قائمة بأبرز الأخطاء والمشاكل التي تم إصلاحها في الكود، والتحسينات الاحترافية التي أُضيفت إليه:

### أبرز الإصلاحات والتحسينات:
1. **إصلاح تعارض التعليقات والإعجابات في Firebase (Race Conditions):**
   - في الكود السابق، إضافة تعليق أو حذفه كان يستبدل مصفوفة التعليقات بالكامل (`PUT /comments.json`)، مما يمسح تعليقات الزوار الآخرين المتزامنة أو يتعطل إذا حوّل Firebase المصفوفة إلى Object. تم الحل باستخدام معرف فريد لكل تعليق (`PUT /comments/{id}.json` و`DELETE /comments/{key}.json`) مع تطبيع البيانات القديمة والجديدة.
   - الإعجابات الآن تجلب أحدث قيمة من السحابة قبل التحديث لمنع فقدان الإعجابات المتزامنة أو نزول العداد لقيم سالبة.
2. **أمان أقوى (`XSS` ورابط المالك):**
   - إضافة تهريب علامة التنصيص المفردة `'` في دالة `esc`.
   - إزالة رمز المالك `#owner=...` من شريط العنوان تلقائيًا عبر `history.replaceState` بعد حفظه في `localStorage` حتى لا ينكشف عند مشاركة الرابط، مع إضافة زر لقفل وضع المالك.
   - إصلاح دالة `safeMediaSrc` لتدعم الروابط النسبية الآمنة (مثل `images/1.jpg`) وصيغة `avif` مع الاستمرار في منع `javascript:` و`svg`.
3. **إصلاح تجمّد الفيديو عند إغلاق المعاينة بـ `Esc`:**
   - ربط حدث `close` الخاص بعناصر `<dialog>` لإيقاف أي فيديو يعمل، وإضافة التنقل عبر لوحة المفاتيح (`ArrowLeft` / `ArrowRight`) داخل عارض الصور، وإغلاق القائمة الجانبية بزر `Esc`.
4. **إصلاح تحميل الصور البعيدة (`CORS`) وتسريب الذاكرة:**
   - تحسين دالة `download` لجلب الصور كـ `Blob` حتى يعمل التحميل بالاسم الصحيح، مع بديل آمن عند منع `CORS` وتنظيف `URL.revokeObjectURL`.
   - إغلاق `ImageBitmap` (`b.close()`) بعد ضغط الصورة لتقليل استهلاك الذاكرة، ودعم `WebP` للحفاظ على شفافية صور `PNG`.
5. **تحسين الأداء والبحث وتصميم الثيمات:**
   - فصل `renderGrid()` عن `render()` حتى لا يعاد بناء الهيدر والفوتر والقائمة مع كل حرف يُكتب في البحث.
   - تحسين البحث العربي بتوحيد الحروف (`أ إ آ -> ا`، `ة -> ه`، `ى -> ي` وإزالة التشكيل).
   - استخدام متغيرات CSS ديناميكية تتكيف مع الثيمات الفاتحة (مثل `Sand Light`) والداكنة بدل الألوان الداكنة الثابتة في النوافذ والأزرار.
   - منع التكرار عند النقر السريع على زر الحفظ أثناء رفع الصور، ومنع المزامنة الدورية (`syncTimer`) من مسح تعديلات المالك قبل حفظها.

---

### الكود المُصحّح والاحترافي:

```javascript
(() => {
  'use strict';

  const $ = s => document.querySelector(s);
  const OWNER_SECRET = 'ahmed-owner-2026';
  const OWNER_KEY = 'owner_key';
  const USERS_KEY = 'gallery_users_v1';
  const SESSION_KEY = 'gallery_current_user_v1';

  const MENU_CATS = [
    { key: 'All', label: 'All' },
    { key: 'Photos', label: 'Photos' },
    { key: 'Videos', label: 'Videos' },
    { key: 'GIFs', label: 'GIFs' },
    { key: 'Realistic', label: 'Realistic' },
    { key: 'Anime Animated', label: 'Anime Animated' },
    { key: 'Girls', label: 'Girls' },
    { key: 'Boys', label: 'Boys' },
    { key: 'Others', label: 'Others' }
  ];

  const THEMES = {
    emerald: { bg: '#041818', card: '#082627', text: '#f2f8f8', hero: '#073b3a', accent: '#f4b400' },
    midnight: { bg: '#090b14', card: '#121629', text: '#eef2ff', hero: '#181e3b', accent: '#38bdf8' },
    crimson: { bg: '#16080c', card: '#240e15', text: '#fff1f4', hero: '#3b111d', accent: '#fb7185' },
    sand: { bg: '#f3efe6', card: '#fffdf8', text: '#1b2220', hero: '#1d4d44', accent: '#d97706' }
  };

  const DESC_SYNONYMS = {
    guts: ['غاتس', 'berserk', 'بيرسيرك', 'سيف', 'black swordsman', 'درع', 'ظلام', 'انتقام', 'قاتل'],
    dark: ['ظلام', 'اسود', 'ليل', 'دموي', 'غامض', 'dark', 'shadow', 'night', 'crimson', 'احمر'],
    sword: ['سيف', 'قتال', 'معركة', 'محارب', 'اكشن', 'sword', 'battle', 'warrior', 'katana'],
    girl: ['بنت', 'فتاة', 'انمي بنات', 'كيوت', 'جميلة', 'waifu', 'girl', 'princess', 'sakura'],
    boy: ['ولد', 'شاب', 'بطل', 'شخصية', 'boy', 'hero', 'knight', 'shonen'],
    animated: ['متحرك', 'متحركة', 'فيديو', 'gif', 'live', 'motion', 'loop', 'انمي متحرك'],
    realistic: ['واقعي', 'واقعية', 'حقيقي', 'سينمائي', '4k', 'hdr', 'realistic', 'cinema'],
    rain: ['مطر', 'عاصفة', 'غائم', 'rain', 'storm', 'neon', 'سايبر', 'مدينة']
  };

  const DEFAULT_LEGAL = {
    privacy: 'نحن نحترم خصوصيتك. الإعجابات والتعليقات تُحفظ لخدمة المعرض فقط، وحسابات الزوار المحلية تُخزّن على متصفحك.',
    terms: 'جميع الخلفيات والصور المعروضة مخصصة للاستخدام الشخصي والمعاينة. يُمنع إساءة الاستخدام أو نشر محتوى مخالف.',
    about: 'معرض خلفيات أنمي وصور مختارة مع دعم للتصنيفات، التعليقات، والحسابات الشخصية.'
  };

  const P = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    heart: '<path d="M12 21 3.5 12.5a5.5 5.5 0 0 1 8.5-7 5.5 5.5 0 0 1 8.5 7z"/>',
    down: '<path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/>',
    upload: '<path d="M12 16V4m-5 5 5-5 5 5M5 20h14"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    edit: '<path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/>',
    trash: '<path d="M3 6h18M8 6V3h8v3M19 6l-1 15H6L5 6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>'
  };

  const C = window.CLOUD || {};
  const DB = String(C.dbUrl || '').replace(/\/+$/, '');
  const CLOUD = !!DB;

  let site = window.SITE || {
    name: 'معرض صوري',
    items: [],
    supports: [],
    hero: { img: '', color: '#073b3a', accent: '#f4b400' },
    theme: { preset: 'emerald', bg: '#041818', card: '#082627', text: '#f2f8f8', accent: '#f4b400' },
    legal: { ...DEFAULT_LEGAL }
  };

  let shown = [];
  let cat = 'All';
  let favOnly = false;
  let pos = 0;
  let editing = null;
  let activeCommentId = null;
  let commentSort = 'new';
  let syncTimer = null;
  let rootPrefix = null;
  let toastTimer = null;
  let lastPullError = '';
  let isSubmitting = false;

  // --- Auth & Storage ---
  const isOwner = () => {
    try {
      const params = new URLSearchParams(location.hash.replace(/^#/, ''));
      if (params.get('owner') === OWNER_SECRET) {
        localStorage.setItem(OWNER_KEY, OWNER_SECRET);
        params.delete('owner');
        const nextHash = params.toString();
        history.replaceState(null, '', location.pathname + location.search + (nextHash ? `#${nextHash}` : ''));
      }
      return localStorage.getItem(OWNER_KEY) === OWNER_SECRET || location.protocol === 'file:';
    } catch {
      return false;
    }
  };
  const canEdit = () => isOwner();

  let users = {};
  try { users = JSON.parse(localStorage.getItem(USERS_KEY) || '{}') || {}; } catch { users = {}; }
  let currentUserId = '';
  try { currentUserId = localStorage.getItem(SESSION_KEY) || ''; } catch { currentUserId = ''; }

  const getUser = () => (currentUserId && users[currentUserId] ? users[currentUserId] : null);
  const saveUsers = () => { try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); } catch {} };
  const setSession = id => {
    currentUserId = id || '';
    try {
      if (currentUserId) localStorage.setItem(SESSION_KEY, currentUserId);
      else localStorage.removeItem(SESSION_KEY);
    } catch {}
  };

  const userFavs = () => {
    const u = getUser();
    if (u) return new Set(Array.isArray(u.favs) ? u.favs : []);
    try { return new Set(JSON.parse(localStorage.getItem('favs') || '[]')); } catch { return new Set(); }
  };

  const setUserFavs = set => {
    const arr = [...set];
    const u = getUser();
    if (u) {
      u.favs = arr;
      saveUsers();
    } else {
      try { localStorage.setItem('favs', JSON.stringify(arr)); } catch {}
    }
  };

  // --- Helpers ---
  const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const safeUrl = u => {
    const s = String(u || '').trim();
    if (!s) return '';
    try {
      const x = new URL(s);
      return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '';
    } catch {
      return '';
    }
  };

  const safeMediaSrc = u => {
    const s = String(u || '').trim();
    if (!s) return '';
    if (/^data:(image\/(png|jpe?g|webp|gif|avif)|video\/(mp4|webm));base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
    if (/^[a-zA-Z0-9._/-]+(\?[a-zA-Z0-9=&._%-]*)?$/.test(s) && !s.startsWith('//')) return s;
    return safeUrl(s);
  };

  const safeColor = (c, fb = '#073b3a') => (/^#[0-9a-fA-F]{3,8}$/.test(String(c || '').trim()) ? String(c).trim() : fb);

  const isColorLight = hex => {
    let h = safeColor(hex, '#041818').slice(1);
    if (h.length === 3) h = h.split('').map(ch => ch + ch).join('');
    if (h.length >= 6) h = h.slice(0, 6);
    const n = parseInt(h, 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
  };

  const btn = (a, n, label, on = false, extra = '') =>
    `<button type="button" data-a="${a}" class="${on ? 'on' : ''}" aria-label="${esc(label)}" title="${esc(label)}">${icon(n)}${extra}</button>`;

  const setName = () => {
    const h1 = $('h1');
    if (h1) h1.textContent = site.name;
    document.title = site.name;
  };

  const isVideo = src => typeof src === 'string' && (src.startsWith('data:video/') || /\.(mp4|webm)(\?|$)/i.test(src));
  const isGif = src => typeof src === 'string' && (src.startsWith('data:image/gif') || /\.gif(\?|$)/i.test(src));
  const safeRun = (fn, fb = null) => { try { return fn(); } catch (e) { console.warn('[gallery]', e); return fb; } };

  const normalizeArabic = str => String(str || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');

  const toTimestamp = v => {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return n;
    const d = Date.parse(v);
    return Number.isFinite(d) ? d : 0;
  };

  function toast(msg, type = 'info') {
    let el = $('#galleryToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'galleryToast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.dataset.type = type;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function timeAgo(ts) {
    const t = toTimestamp(ts) || Date.now();
    const s = Math.max(1, Math.floor((Date.now() - t) / 1000));
    if (s < 60) return 'الآن';
    const m = Math.floor(s / 60);
    if (m < 60) return `منذ ${m} د`;
    const h = Math.floor(m / 60);
    if (h < 24) return `منذ ${h} س`;
    return `منذ ${Math.floor(h / 24)} ي`;
  }

  function buildSearchText(item) {
    const base = normalizeArabic(
      `${item.title || ''} ${item.text || ''} ${item.cat || ''} ${isVideo(item.img) ? 'video متحرك' : 'photo صوره'} ${isGif(item.img) ? 'gif متحرك' : ''}`
    );
    const extra = [];
    for (const [tag, words] of Object.entries(DESC_SYNONYMS)) {
      const normTag = normalizeArabic(tag);
      const normWords = words.map(normalizeArabic);
      if (base.includes(normTag) || normWords.some(w => base.includes(w))) {
        extra.push(normTag, ...normWords);
      }
    }
    return `${base} ${extra.join(' ')}`;
  }

  function normalizeSupports(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map(s => ({
      label: String(s?.label || '').trim(),
      value: String(s?.value || '').trim(),
      url: String(s?.url || '').trim()
    })).filter(s => s.label || s.value || s.url);
  }

  function normalizeTheme(raw) {
    const preset = THEMES[raw?.preset] ? raw.preset : 'emerald';
    const base = THEMES[preset];
    const bg = safeColor(raw?.bg, base.bg);
    return {
      preset,
      bg,
      card: safeColor(raw?.card, base.card),
      text: safeColor(raw?.text, isColorLight(bg) ? '#1b2220' : '#f2f8f8'),
      accent: safeColor(raw?.accent, base.accent)
    };
  }

  function normalizeComments(raw) {
    if (!raw) return [];
    const entries = Array.isArray(raw)
      ? raw.map((v, idx) => [String(idx), v])
      : (typeof raw === 'object' ? Object.entries(raw) : []);
    return entries
      .filter(([, v]) => v && typeof v === 'object' && String(v.text || '').trim())
      .map(([key, v]) => ({
        _key: key,
        id: String(v.id || key),
        author: String(v.author || 'زائر').trim(),
        text: String(v.text || '').trim(),
        at: toTimestamp(v.at) || Date.now()
      }));
  }

  function detectMediaCat(item) {
    const raw = String(item?.cat || '').trim();
    const match = MENU_CATS.find(m => m.key.toLowerCase() === raw.toLowerCase());
    if (match) return match.key;
    if (isVideo(item?.img)) return 'Videos';
    if (isGif(item?.img)) return 'GIFs';
    return raw || 'Photos';
  }

  // --- IndexedDB ---
  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open('gallery', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('s');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

  async function store(mode, fn) {
    const d = await db();
    return new Promise((ok, no) => {
      const t = d.transaction('s', mode);
      const q = fn(t.objectStore('s'));
      t.oncomplete = () => ok(q.result);
      t.onabort = () => no(t.error);
    });
  }

  // --- Styles ---
  function injectBaseStyles() {
    if ($('#galleryEnhStyles')) return;
    const st = document.createElement('style');
    st.id = 'galleryEnhStyles';
    st.textContent = `
      :root{
        --bg:#041818;--card:#082627;--text:#f2f8f8;--accent:#f4b400;
        --surface:#0b2a2b;--surface-2:#071b1c;--border:rgba(255,255,255,.16);
      }
      dialog::backdrop{background:rgba(0,0,0,.68);backdrop-filter:blur(3px)}
      dialog{border:0;padding:0;background:transparent;max-width:95vw;color:var(--text)}
      .g-modal{min-width:min(300px,90vw);max-width:520px;padding:18px;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:14px;display:grid;gap:12px;box-shadow:0 16px 40px rgba(0,0,0,.35)}
      .g-modal-head{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .g-input{padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);font:inherit;width:100%;box-sizing:border-box}
      .g-btn{padding:8px 14px;border-radius:8px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);cursor:pointer;font:inherit;display:inline-flex;align-items:center;gap:6px}
      .g-btn-primary{padding:8px 16px;border-radius:8px;border:0;background:var(--accent);color:#111;font-weight:700;cursor:pointer;font:inherit}
      .g-btn-danger{padding:8px 12px;border-radius:8px;border:1px solid rgba(255,107,107,.45);background:rgba(160,30,30,.22);color:#ff9b9b;cursor:pointer;font:inherit}
      .g-admin-box{margin:10px 0;padding:12px;border:1px dashed var(--border);border-radius:12px;background:var(--surface);color:var(--text);display:none;gap:10px;flex-wrap:wrap;align-items:center}
      #drawerBackdrop{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:998;display:none}
      #sideDrawer{position:fixed;top:0;right:0;width:280px;max-width:85vw;height:100vh;background:var(--surface);color:var(--text);border-left:1px solid var(--border);z-index:999;padding:18px;display:flex;flex-direction:column;gap:12px;transform:translateX(100%);transition:transform .22s ease;overflow:auto;box-shadow:-8px 0 30px rgba(0,0,0,.35)}
      .cat-item{display:flex;justify-content:space-between;align-items:center;text-align:left;padding:10px 12px;border-radius:8px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);font-weight:500;cursor:pointer;font:inherit}
      .cat-item.active{border-color:var(--accent);background:var(--accent);color:#111;font-weight:700}
      .cat-cnt{font-size:12px;opacity:.75}
      .cmt-card{padding:10px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border);display:grid;gap:6px}
      .cmt-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .cmt-user{display:inline-flex;align-items:center;gap:8px}
      .cmt-av{width:26px;height:26px;border-radius:50%;background:var(--accent);color:#111;font-weight:700;font-size:12px;display:inline-flex;align-items:center;justify-content:center}
      .cmt-meta{font-size:11px;opacity:.7}
      .cmt-del{background:transparent;border:0;color:#ff8f8f;cursor:pointer;font-size:12px}
      #siteFooter{margin-top:32px;padding:20px;border-top:1px solid var(--border);background:var(--surface);color:var(--text);border-radius:14px;display:grid;gap:14px}
      .ft-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
      .ft-box{padding:12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border)}
      .ft-box h4{margin:0 0 6px;color:var(--accent)}
      .ft-box p{margin:0;font-size:13px;line-height:1.6;white-space:pre-line}
      .sup-chip{display:inline-flex;gap:6px;align-items:center;padding:5px 10px;border-radius:999px;background:var(--surface-2);border:1px solid var(--border);color:var(--text);font-size:13px}
      #galleryToast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%) translateY(16px);background:var(--surface);color:var(--text);border:1px solid var(--accent);padding:10px 18px;border-radius:999px;z-index:1200;font-size:13px;opacity:0;transition:all .22s ease;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,.3)}
      #galleryToast.show{opacity:1;transform:translateX(-50%) translateY(0)}
      #galleryToast[data-type="error"]{border-color:#ff6b6b;color:#ffb4b4}
    `;
    document.head.appendChild(st);
  }

  function bindDialogClose(dlg) {
    if (!dlg || dlg.dataset.closeBound) return;
    dlg.dataset.closeBound = '1';
    dlg.addEventListener('close', () => {
      dlg.querySelectorAll('video').forEach(v => v.pause());
    });
    dlg.addEventListener('click', e => {
      if (e.target === dlg) dlg.close();
    });
  }

  // --- Theme & Hero ---
  function applyThemeAndHero() {
    const th = normalizeTheme(site.theme);
    const light = isColorLight(th.bg);
    const hero = site.hero || { img: '', color: THEMES[th.preset].hero, accent: th.accent };
    const hColor = safeColor(hero.color, THEMES[th.preset].hero);
    const accent = safeColor(th.accent, '#f4b400');

    const root = document.documentElement.style;
    root.setProperty('--bg', th.bg);
    root.setProperty('--card', th.card);
    root.setProperty('--text', th.text);
    root.setProperty('--accent', accent);
    root.setProperty('--surface', light ? '#ffffff' : th.card);
    root.setProperty('--surface-2', light ? '#f5f1e8' : th.bg);
    root.setProperty('--border', light ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.16)');

    document.body.style.backgroundColor = th.bg;
    document.body.style.color = th.text;

    const header = $('header') || $('#hero');
    if (header) {
      header.style.setProperty('--hero-bg', hColor);
      header.style.setProperty('--accent', accent);
      header.style.backgroundColor = hColor;
      header.style.borderBottomColor = accent;
      const safeHeroImg = !isVideo(hero.img) ? safeMediaSrc(hero.img) : '';
      if (safeHeroImg) {
        header.style.backgroundImage = `linear-gradient(rgba(5,28,28,.62),rgba(5,28,28,.75)),url("${safeHeroImg.replace(/"/g, '%22')}")`;
        header.style.backgroundSize = 'cover';
        header.style.backgroundPosition = 'center';
      } else {
        header.style.backgroundImage = `linear-gradient(135deg,${hColor},${th.card})`;
      }
    }

    const syncInput = (sel, val) => {
      const el = $(sel);
      if (el && document.activeElement !== el) el.value = val;
    };
    syncInput('#heroColorInput', hColor);
    syncInput('#heroAccentInput', accent);
    syncInput('#themePresetSelect', th.preset);
    syncInput('#themeBgInput', th.bg);
    syncInput('#themeCardInput', th.card);
  }

  // --- UI Construction ---
  function ensureUI() {
    injectBaseStyles();
    bindDialogClose($('#view'));
    bindDialogClose($('#editor'));

    if (!$('#sideDrawer')) {
      const backdrop = document.createElement('div');
      backdrop.id = 'drawerBackdrop';
      backdrop.onclick = () => toggleDrawer(false);
      document.body.appendChild(backdrop);

      const drawer = document.createElement('aside');
      drawer.id = 'sideDrawer';
      drawer.setAttribute('role', 'dialog');
      drawer.setAttribute('aria-label', 'التصنيفات');
      drawer.innerHTML = `
        <div class="g-modal-head" style="border-bottom:1px solid var(--border);padding-bottom:10px">
          <strong style="letter-spacing:.5px">Categories</strong>
          <button type="button" id="closeDrawerBtn" class="g-btn" aria-label="إغلاق">✕</button>
        </div>
        <nav id="drawerCats" style="display:grid;gap:6px"></nav>`;
      document.body.appendChild(drawer);
      $('#closeDrawerBtn').onclick = () => toggleDrawer(false);
    }

    const header = $('header') || document.body;

    if (!$('#drawerToggleBtn')) {
      const b = document.createElement('button');
      b.id = 'drawerToggleBtn';
      b.type = 'button';
      b.className = 'g-btn';
      b.setAttribute('aria-label', 'فتح القائمة');
      b.setAttribute('aria-expanded', 'false');
      b.innerHTML = `${icon('menu')}<span>Menu</span>`;
      b.onclick = () => toggleDrawer(true);
      header.prepend(b);
    }

    if (!$('#userAccountBar')) {
      const bar = document.createElement('div');
      bar.id = 'userAccountBar';
      bar.style.cssText = 'display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap;margin-inline-start:auto';
      header.append(bar);
    }

    if (!$('#accountDlg')) {
      const d = document.createElement('dialog');
      d.id = 'accountDlg';
      d.innerHTML = `<form id="accountForm" class="g-modal">
        <div class="g-modal-head">
          <h3 style="margin:0">حسابي الشخصي</h3>
          <button type="button" class="g-btn" data-a="close" aria-label="إغلاق">✕</button>
        </div>
        <input id="accName" class="g-input" required maxlength="60" placeholder="اسمك">
        <label style="font-size:13px;opacity:.9">صورة شخصية خاصة بك (اختياري)</label>
        <input id="accAvatarFile" type="file" accept="image/*" style="color:inherit">
        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">
          <button type="button" id="logoutAccBtn" class="g-btn-danger">تسجيل خروج</button>
          <button type="submit" class="g-btn-primary">حفظ الحساب</button>
        </div>
      </form>`;
      document.body.appendChild(d);
      bindDialogClose(d);

      $('#logoutAccBtn').onclick = () => {
        setSession('');
        favOnly = false;
        renderAll();
        d.close();
        toast('تم تسجيل الخروج');
      };

      $('#accountForm').onsubmit = async e => {
        e.preventDefault();
        const name = $('#accName').value.trim();
        if (!name) return;
        const existing = getUser();
        const id = existing?.id || ('u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
        let avatar = existing?.avatar || '';
        const f = $('#accAvatarFile')?.files?.[0];
        if (f) {
          try { avatar = await shrink(f); }
          catch { return toast('تعذر قراءة الصورة الشخصية', 'error'); }
        }
        const prevFavs = existing?.favs || [...userFavs()];
        users[id] = { id, name, avatar, favs: prevFavs };
        saveUsers();
        setSession(id);
        renderAll();
        d.close();
        toast('تم حفظ الحساب');
      };
    }

    if (!$('#headerSupportInline')) {
      const h1 = $('h1');
      const wrap = document.createElement('div');
      wrap.id = 'headerSupportInline';
      wrap.style.cssText = 'display:inline-flex;gap:8px;flex-wrap:wrap;align-items:center;margin-inline-start:12px;vertical-align:middle';
      if (h1?.parentElement) h1.after(wrap);
      else header.append(wrap);
    }

    if (!$('#commentsDlg')) {
      const d = document.createElement('dialog');
      d.id = 'commentsDlg';
      d.innerHTML = `<div class="g-modal">
        <div class="g-modal-head">
          <div style="display:flex;align-items:center;gap:8px">
            <h3 style="margin:0">التعليقات</h3>
            <select id="cmtSortSel" class="g-input" style="width:auto;padding:4px 8px;font-size:12px">
              <option value="new">الأحدث</option>
              <option value="old">الأقدم</option>
            </select>
          </div>
          <button type="button" class="g-btn" data-a="close" aria-label="إغلاق">✕</button>
        </div>
        <div id="commentsList" style="max-height:280px;overflow:auto;display:grid;gap:8px"></div>
        <form id="commentForm" style="display:grid;gap:8px">
          <input id="cAuthor" class="g-input" maxlength="50" placeholder="اسمك (اختياري)">
          <textarea id="cText" class="g-input" required maxlength="400" placeholder="اكتب تعليقك..." rows="2"></textarea>
          <button type="submit" class="g-btn-primary">إرسال التعليق</button>
        </form>
      </div>`;
      document.body.appendChild(d);
      bindDialogClose(d);

      $('#cmtSortSel').onchange = e => {
        commentSort = e.target.value;
        if (activeCommentId) openComments(activeCommentId);
      };

      $('#commentForm').onsubmit = async e => {
        e.preventDefault();
        const item = site.items.find(x => x.id === activeCommentId);
        if (!item) return;
        const text = $('#cText').value.trim();
        if (!text) return;
        const u = getUser();
        const author = ($('#cAuthor').value.trim() || u?.name || 'زائر').slice(0, 50);
        const id = 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const newCmt = { id, author, text, at: Date.now() };
        const prev = normalizeComments(item.comments);
        item.comments = [...prev, { ...newCmt, _key: id }];
        $('#cText').value = '';
        openComments(item.id);
        renderGrid();

        if (CLOUD) {
          try {
            await api(`${rootPrefix || ''}/photos/${encodeURIComponent(item.id)}/comments/${encodeURIComponent(id)}.json`, 'PUT', newCmt);
            toast('تم إرسال التعليق');
          } catch {
            item.comments = prev;
            openComments(item.id);
            renderGrid();
            toast('تعذر حفظ التعليق في السحابة', 'error');
          }
        } else {
          await saveLocal();
          toast('تم إرسال التعليق');
        }
      };
    }

    const adminTarget = $('#admin') || $('main') || document.body;

    if (!$('#ownerThemeBox')) {
      const tBox = document.createElement('section');
      tBox.id = 'ownerThemeBox';
      tBox.className = 'g-admin-box';
      tBox.innerHTML = `
        <strong>واجهة الموقع الخارجية:</strong>
        <select id="themePresetSelect" class="g-input" style="width:auto">
          <option value="emerald">Emerald Dark</option>
          <option value="midnight">Midnight Neon</option>
          <option value="crimson">Crimson Anime</option>
          <option value="sand">Sand Light</option>
        </select>
        <label style="display:inline-flex;align-items:center;gap:4px">خلفية <input id="themeBgInput" type="color"></label>
        <label style="display:inline-flex;align-items:center;gap:4px">كروت <input id="themeCardInput" type="color"></label>
        <button type="button" id="saveThemeBtn" class="g-btn-primary">حفظ الواجهة</button>
        ${location.protocol !== 'file:' ? '<button type="button" id="ownerLogoutBtn" class="g-btn-danger" style="margin-inline-start:auto">خروج المالك</button>' : ''}`;
      adminTarget.prepend(tBox);

      $('#themePresetSelect').onchange = e => {
        const preset = e.target.value;
        const base = THEMES[preset] || THEMES.emerald;
        site.theme = { preset, bg: base.bg, card: base.card, text: base.text, accent: base.accent };
        site.hero = { ...(site.hero || {}), color: base.hero, accent: base.accent };
        applyThemeAndHero();
      };

      $('#saveThemeBtn').onclick = async () => {
        if (!canEdit()) return;
        const preset = $('#themePresetSelect')?.value || 'emerald';
        const base = THEMES[preset] || THEMES.emerald;
        const bg = safeColor($('#themeBgInput')?.value, base.bg);
        site.theme = {
          preset,
          bg,
          card: safeColor($('#themeCardInput')?.value, base.card),
          text: isColorLight(bg) ? '#1b2220' : '#f2f8f8',
          accent: safeColor($('#heroAccentInput')?.value, base.accent)
        };
        applyThemeAndHero();
        if (await saveSettingsOnly()) toast('تم حفظ واجهة الموقع الخارجية');
      };

      $('#ownerLogoutBtn')?.addEventListener('click', () => {
        try { localStorage.removeItem(OWNER_KEY); } catch {}
        location.reload();
      });
    }

    if (!$('#ownerHeroBox')) {
      const hBox = document.createElement('section');
      hBox.id = 'ownerHeroBox';
      hBox.className = 'g-admin-box';
      hBox.innerHTML = `
        <strong>تخصيص البانر العلوي:</strong>
        <input id="heroFileInput" type="file" accept="image/*" style="max-width:220px;color:inherit">
        <label style="display:inline-flex;align-items:center;gap:4px">لون الخلفية <input id="heroColorInput" type="color" value="#073b3a"></label>
        <label style="display:inline-flex;align-items:center;gap:4px">لون التمييز <input id="heroAccentInput" type="color" value="#f4b400"></label>
        <button type="button" id="saveHeroBtn" class="g-btn-primary">حفظ البانر</button>
        <button type="button" id="resetHeroBtn" class="g-btn">إزالة الصورة</button>`;
      adminTarget.prepend(hBox);

      $('#saveHeroBtn').onclick = async () => {
        if (!canEdit()) return;
        const f = $('#heroFileInput')?.files?.[0];
        let img = site.hero?.img || '';
        if (f) {
          try { img = await shrink(f); }
          catch { return toast('تعذر ضغط صورة البانر، جرّب صورة أصغر', 'error'); }
        }
        const accent = safeColor($('#heroAccentInput')?.value, '#f4b400');
        site.hero = { img, color: safeColor($('#heroColorInput')?.value, '#073b3a'), accent };
        site.theme = normalizeTheme({ ...site.theme, accent });
        applyThemeAndHero();
        if (await saveSettingsOnly()) toast('تم حفظ تخصيص البانر العلوي');
      };

      $('#resetHeroBtn').onclick = async () => {
        if (!canEdit()) return;
        site.hero = {
          img: '',
          color: safeColor($('#heroColorInput')?.value, '#073b3a'),
          accent: safeColor($('#heroAccentInput')?.value, '#f4b400')
        };
        if ($('#heroFileInput')) $('#heroFileInput').value = '';
        applyThemeAndHero();
        if (await saveSettingsOnly()) toast('تمت إزالة صورة البانر');
      };
    }

    if (!$('#ownerSupportBox')) {
      const box = document.createElement('section');
      box.id = 'ownerSupportBox';
      box.className = 'g-admin-box';
      box.style.flexDirection = 'column';
      box.style.alignItems = 'stretch';
      box.innerHTML = `
        <div class="g-modal-head" style="flex-wrap:wrap">
          <strong>إدارة وسائل الدعم المالي (لك فقط):</strong>
          <button type="button" id="addSupportRowBtn" class="g-btn">+ إضافة وسيلة</button>
        </div>
        <div id="supportRows" style="display:grid;gap:8px"></div>
        <div style="display:flex;justify-content:flex-end">
          <button type="button" id="saveSupportBtn" class="g-btn-primary">حفظ وسائل الدعم</button>
        </div>`;
      adminTarget.prepend(box);

      $('#addSupportRowBtn').onclick = () => {
        site.supports = normalizeSupports(site.supports);
        site.supports.push({ label: '', value: '', url: '' });
        renderSupportRows();
      };

      $('#saveSupportBtn').onclick = async () => {
        if (!canEdit()) return;
        const rows = [...document.querySelectorAll('#supportRows .srow')].map(r => ({
          label: r.querySelector('.s-label').value.trim(),
          value: r.querySelector('.s-value').value.trim(),
          url: r.querySelector('.s-url').value.trim()
        }));
        site.supports = normalizeSupports(rows);
        renderSupportBanner();
        if (await saveSettingsOnly()) toast('تم حفظ وسائل الدعم');
      };
    }

    if (!$('#siteFooter')) {
      const ft = document.createElement('footer');
      ft.id = 'siteFooter';
      ft.innerHTML = `
        <div class="ft-grid">
          <div class="ft-box"><h4>سياسة الخصوصية</h4><p id="ftPrivacy"></p></div>
          <div class="ft-box"><h4>شروط الاستخدام</h4><p id="ftTerms"></p></div>
          <div class="ft-box"><h4>عن الموقع ومعلومات مهمة</h4><p id="ftAbout"></p></div>
        </div>
        <div id="ownerLegalEditor" style="display:none;gap:8px;flex-direction:column;padding-top:8px;border-top:1px dashed var(--border)">
          <strong>تعديل سياسات ومعلومات الفوتر (لك فقط):</strong>
          <textarea id="legalPrivacyInp" class="g-input" rows="2" placeholder="سياسة الخصوصية"></textarea>
          <textarea id="legalTermsInp" class="g-input" rows="2" placeholder="شروط الاستخدام"></textarea>
          <textarea id="legalAboutInp" class="g-input" rows="2" placeholder="معلومات مهمة عن الموقع"></textarea>
          <button type="button" id="saveLegalBtn" class="g-btn-primary" style="align-self:flex-start">حفظ الفوتر</button>
        </div>`;
      ($('main') || document.body).after(ft);

      $('#saveLegalBtn').onclick = async () => {
        if (!canEdit()) return;
        site.legal = {
          privacy: $('#legalPrivacyInp').value.trim() || DEFAULT_LEGAL.privacy,
          terms: $('#legalTermsInp').value.trim() || DEFAULT_LEGAL.terms,
          about: $('#legalAboutInp').value.trim() || DEFAULT_LEGAL.about
        };
        renderFooter();
        if (await saveSettingsOnly()) toast('تم حفظ سياسات ومعلومات الموقع');
      };
    }

    const catSel = $('#cat');
    if (catSel && catSel.tagName === 'SELECT' && !catSel.dataset.filled) {
      catSel.innerHTML = MENU_CATS.filter(c => c.key !== 'All')
        .map(c => `<option value="${esc(c.key)}">${esc(c.label)}</option>`).join('');
      catSel.dataset.filled = '1';
    }
    const fi = $('#files');
    if (fi) fi.accept = 'image/*,image/gif,video/mp4,video/webm';
    const q = $('#q');
    if (q) q.placeholder = 'ابحث بالاسم أو الوصف (مثال: غاتس، سيف، ظلام، متحرك...)';
  }

  // --- Sub-Renderers ---
  function renderFooter() {
    const leg = { ...DEFAULT_LEGAL, ...(site.legal || {}) };
    if ($('#ftPrivacy')) $('#ftPrivacy').textContent = leg.privacy;
    if ($('#ftTerms')) $('#ftTerms').textContent = leg.terms;
    if ($('#ftAbout')) $('#ftAbout').textContent = leg.about;
    const owner = canEdit();
    if ($('#ownerLegalEditor')) {
      $('#ownerLegalEditor').style.display = owner ? 'flex' : 'none';
      if (owner) {
        if (document.activeElement !== $('#legalPrivacyInp')) $('#legalPrivacyInp').value = leg.privacy;
        if (document.activeElement !== $('#legalTermsInp')) $('#legalTermsInp').value = leg.terms;
        if (document.activeElement !== $('#legalAboutInp')) $('#legalAboutInp').value = leg.about;
      }
    }
  }

  function renderAccountBar() {
    const bar = $('#userAccountBar');
    if (!bar) return;
    const u = getUser();
    if (u) {
      const avSrc = safeMediaSrc(u.avatar);
      const av = avSrc
        ? `<img src="${esc(avSrc)}" alt="${esc(u.name)}" style="width:28px;height:28px;border-radius:50%;object-fit:cover;border:1px solid var(--accent)">`
        : `<span style="width:28px;height:28px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:var(--accent);color:#111;font-weight:700">${esc((u.name || 'U')[0])}</span>`;
      bar.innerHTML = `<button type="button" id="openAccountBtn" class="g-btn" style="border-radius:999px;padding:4px 10px">${av}<span>${esc(u.name)}</span></button>`;
    } else {
      bar.innerHTML = `<button type="button" id="openAccountBtn" class="g-btn-primary" style="border-radius:999px;padding:6px 12px">إنشاء حساب / دخول</button>`;
    }
    $('#openAccountBtn').onclick = () => {
      const dlg = $('#accountDlg');
      if (!dlg) return;
      $('#accName').value = u?.name || '';
      if ($('#accAvatarFile')) $('#accAvatarFile').value = '';
      if (!dlg.open) dlg.showModal();
    };
  }

  function toggleDrawer(open) {
    const d = $('#sideDrawer'), b = $('#drawerBackdrop'), btnToggle = $('#drawerToggleBtn');
    if (!d || !b) return;
    d.style.transform = open ? 'translateX(0)' : 'translateX(100%)';
    b.style.display = open ? 'block' : 'none';
    if (btnToggle) btnToggle.setAttribute('aria-expanded', String(!!open));
  }

  function renderDrawerCats() {
    const wrap = $('#drawerCats');
    if (!wrap) return;
    const counts = { All: site.items.length };
    for (const item of site.items) {
      const k = detectMediaCat(item);
      counts[k] = (counts[k] || 0) + 1;
    }
    const extra = Object.keys(counts).filter(k => k !== 'All' && !MENU_CATS.some(m => m.key === k));
    const all = [...MENU_CATS, ...extra.map(k => ({ key: k, label: k }))];
    wrap.innerHTML = all.map(c => `
      <button type="button" data-cat="${esc(c.key)}" class="cat-item ${cat === c.key ? 'active' : ''}">
        <span>${esc(c.label)}</span>
        <span class="cat-cnt">${counts[c.key] || 0}</span>
      </button>`).join('');
  }

  function renderSupportRows() {
    const wrap = $('#supportRows');
    if (!wrap) return;
    const list = normalizeSupports(site.supports);
    const items = list.length ? list : [{ label: 'فودافون كاش', value: '', url: '' }];
    wrap.innerHTML = items.map((s, idx) => `
      <div class="srow" data-idx="${idx}" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <input class="s-label g-input" type="text" value="${esc(s.label)}" placeholder="الوسيلة (فودافون كاش / باي بال)" style="flex:1 1 150px">
        <input class="s-value g-input" type="text" value="${esc(s.value)}" placeholder="الرقم أو الحساب" style="flex:1 1 150px">
        <input class="s-url g-input" type="url" value="${esc(s.url)}" placeholder="رابط الدفع (اختياري)" style="flex:1 1 180px">
        <button type="button" class="s-del g-btn-danger">حذف</button>
      </div>`).join('');

    wrap.querySelectorAll('.s-del').forEach(b => {
      b.onclick = () => {
        const rows = [...document.querySelectorAll('#supportRows .srow')].map(r => ({
          label: r.querySelector('.s-label').value.trim(),
          value: r.querySelector('.s-value').value.trim(),
          url: r.querySelector('.s-url').value.trim()
        }));
        rows.splice(Number(b.closest('.srow').dataset.idx), 1);
        site.supports = rows;
        renderSupportRows();
      };
    });
  }

  function renderSupportBanner() {
    const owner = canEdit();
    const box = $('#ownerSupportBox'), hBox = $('#ownerHeroBox'), tBox = $('#ownerThemeBox'), inline = $('#headerSupportInline');
    if (box) {
      box.style.display = owner ? 'flex' : 'none';
      if (owner && !box.dataset.init) { box.dataset.init = '1'; renderSupportRows(); }
    }
    if (hBox) hBox.style.display = owner ? 'flex' : 'none';
    if (tBox) tBox.style.display = owner ? 'flex' : 'none';
    if (!inline) return;

    const list = normalizeSupports(site.supports);
    if (!list.length) { inline.innerHTML = ''; return; }
    inline.innerHTML = list.map(s => {
      const href = safeUrl(s.url);
      return `<span class="sup-chip">
        <span>${esc(s.label || 'Support')}</span>
        ${s.value ? `<strong dir="ltr" style="color:var(--accent)">${esc(s.value)}</strong>` : ''}
        ${s.value ? `<button type="button" data-copy="${esc(s.value)}" class="g-btn-primary" style="padding:2px 8px;border-radius:999px;font-size:12px">نسخ</button>` : ''}
        ${href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" class="g-btn" style="padding:2px 8px;border-radius:999px;text-decoration:none;font-size:12px">فتح</a>` : ''}
      </span>`;
    }).join('');

    inline.querySelectorAll('[data-copy]').forEach(b => {
      b.onclick = () => {
        navigator.clipboard?.writeText(b.dataset.copy).catch(() => {});
        toast('تم النسخ');
      };
    });
  }

  function openComments(id) {
    const item = site.items.find(x => x.id === id);
    if (!item) return;
    activeCommentId = id;
    const u = getUser();
    if ($('#cAuthor') && u && !$('#cAuthor').value) $('#cAuthor').value = u.name || '';
    const rawList = normalizeComments(item.comments);
    item.comments = rawList;
    rawList.sort((a, b) => (commentSort === 'old' ? a.at - b.at : b.at - a.at));
    const owner = canEdit();

    $('#commentsList').innerHTML = rawList.length
      ? rawList.map(c => {
        const initial = (c.author || 'ز')[0];
        const canDel = owner || (u && c.author === u.name);
        return `<div class="cmt-card">
          <div class="cmt-head">
            <div class="cmt-user"><span class="cmt-av">${esc(initial)}</span><strong>${esc(c.author)}</strong><span class="cmt-meta">${timeAgo(c.at)}</span></div>
            ${canDel ? `<button type="button" class="cmt-del" data-del-cmt="${esc(c._key || c.id)}">حذف</button>` : ''}
          </div>
          <p style="margin:0;line-height:1.5">${esc(c.text)}</p>
        </div>`;
      }).join('')
      : '<p style="opacity:.7;margin:4px 0">لا توجد تعليقات بعد.</p>';

    $('#commentsList').querySelectorAll('[data-del-cmt]').forEach(b => {
      b.onclick = async () => {
        const delKey = b.dataset.delCmt;
        const prev = [...item.comments];
        item.comments = prev.filter(x => (x._key || x.id) !== delKey);
        openComments(item.id);
        renderGrid();
        if (CLOUD) {
          try {
            await api(`${rootPrefix || ''}/photos/${encodeURIComponent(item.id)}/comments/${encodeURIComponent(delKey)}.json`, 'DELETE');
            toast('تم حذف التعليق');
          } catch {
            item.comments = prev;
            openComments(item.id);
            renderGrid();
            toast('تعذر حذف التعليق من السحابة', 'error');
          }
        } else {
          await saveLocal();
          toast('تم حذف التعليق');
        }
      };
    });

    if (!$('#commentsDlg').open) $('#commentsDlg').showModal();
  }

  // --- Cloud & Local Persistence ---
  async function api(path, method = 'GET', body) {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const r = await fetch(`${DB}${cleanPath}`, {
      method,
      headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body))
    });
    if (!r.ok) throw new Error(`HTTP_${r.status}`);
    return r.json();
  }

  function getSettingsPayload() {
    const supports = normalizeSupports(site.supports);
    const theme = normalizeTheme(site.theme);
    const hero = {
      img: isVideo(site.hero?.img) ? '' : (site.hero?.img || ''),
      color: safeColor(site.hero?.color, THEMES[theme.preset].hero),
      accent: safeColor(site.hero?.accent, theme.accent)
    };
    const legal = { ...DEFAULT_LEGAL, ...(site.legal || {}) };
    return { name: site.name || 'معرض صوري', supports, hero, theme, legal };
  }

  async function saveLocal() {
    try {
      const payload = getSettingsPayload();
      Object.assign(site, payload);
      await store('readwrite', s => s.put(site, 'site'));
      return true;
    } catch (err) {
      toast('تعذر الحفظ محليًا', 'error');
      console.warn('[gallery]', err);
      return false;
    }
  }

  async function saveSettingsOnly() {
    const payload = getSettingsPayload();
    Object.assign(site, payload);
    try {
      if (!CLOUD) return await saveLocal();
      await api(`${rootPrefix || ''}/settings.json`, 'PATCH', payload);
      return true;
    } catch (err) {
      const msg = String(err?.message || err);
      toast(msg.includes('403') ? 'قاعدة Firebase تمنع الكتابة (403)' : `تعذر حفظ الإعدادات: ${msg}`, 'error');
      return false;
    }
  }

  async function pull() {
    let data = null, lastErr = null;
    const candidates = rootPrefix !== null ? [`${rootPrefix}.json`] : ['/gallery.json', '/.json'];
    for (const p of candidates) {
      try {
        const res = await api(p);
        if (res && typeof res === 'object') {
          data = res;
          if (rootPrefix === null) rootPrefix = p === '/gallery.json' ? '/gallery' : '';
          lastErr = null;
          break;
        }
      } catch (e) { lastErr = e; }
    }
    if (!data && lastErr) {
      lastPullError = String(lastErr?.message || lastErr);
      throw lastErr;
    }
    lastPullError = '';
    const photosObj = data?.photos || data?.items || null;
    const raw = photosObj
      ? Object.entries(photosObj).map(([id, v]) => {
        const obj = v && typeof v === 'object' ? v : {};
        return {
          id,
          ...obj,
          likes: Math.max(0, Number(obj.likes || 0)),
          comments: normalizeComments(obj.comments)
        };
      })
      : [];

    const s = data?.settings || {};
    const supports = normalizeSupports(
      s.supports || (s.supportPhone || s.supportNote ? [{ label: s.supportNote || 'Support', value: s.supportPhone || '', url: '' }] : [])
    );
    const theme = normalizeTheme(s.theme);
    site = {
      name: s.name || site.name,
      supports,
      theme,
      legal: { ...DEFAULT_LEGAL, ...(s.legal || {}) },
      hero: {
        img: isVideo(s.hero?.img) ? '' : (s.hero?.img || ''),
        color: safeColor(s.hero?.color, THEMES[theme.preset].hero),
        accent: safeColor(s.hero?.accent, theme.accent)
      },
      items: raw.sort((a, b) => toTimestamp(b.at) - toTimestamp(a.at))
    };
  }

  // --- Main Renderers ---
  function renderGrid() {
    const owner = canEdit();
    const favSet = userFavs();
    const q = normalizeArabic(($('#q')?.value || '').trim());
    if ($('#cats')) $('#cats').innerHTML = '';

    shown = site.items.filter(i => {
      const itemCat = detectMediaCat(i);
      const matchCat = cat === 'All' || itemCat === cat;
      const matchFav = !favOnly || favSet.has(i.id);
      const matchQ = !q || buildSearchText(i).includes(q);
      return matchCat && matchFav && matchQ;
    });

    if ($('#grid')) {
      $('#grid').innerHTML = shown.map(i => {
        const likes = Math.max(0, Number(i.likes || 0));
        const cCount = normalizeComments(i.comments).length;
        const src = safeMediaSrc(i.img);
        const media = isVideo(src)
          ? `<video src="${esc(src)}" muted loop autoplay playsinline style="width:100%;height:100%;object-fit:cover"></video>`
          : `<img src="${esc(src)}" alt="${esc(i.title)}" loading="lazy">`;
        const adminActs = owner ? `${btn('edit', 'edit', 'تعديل')}${btn('del', 'trash', 'حذف')}` : '';
        return `<figure data-id="${esc(i.id)}" style="background:var(--card);color:var(--text)">
          <button type="button" class="ph" data-a="open" aria-label="${esc(i.title || 'عرض')}">${media}</button>
          <figcaption>
            <h2>${esc(i.title)}</h2>
            <p>${esc(i.text)}</p>
            <div class="acts">
              ${btn('fav', 'heart', 'إعجاب', favSet.has(i.id), ` <span>${likes}</span>`)}
              ${btn('comment', 'chat', 'تعليقات', false, ` <span>${cCount}</span>`)}
              ${btn('down', 'down', 'تنزيل')}
              ${btn('share', 'share', 'مشاركة')}
              ${adminActs}
            </div>
          </figcaption>
        </figure>`;
      }).join('');
    }

    if ($('#empty')) {
      $('#empty').hidden = shown.length > 0;
      if (!shown.length && lastPullError) $('#empty').textContent = `تعذر تحميل الصور (${lastPullError})، راجع Realtime Database والـ Rules.`;
      else if (!shown.length) $('#empty').textContent = 'لا توجد صور لعرضها.';
    }
  }

  function renderAll() {
    safeRun(applyThemeAndHero);
    safeRun(renderAccountBar);
    safeRun(renderSupportBanner);
    safeRun(renderDrawerCats);
    safeRun(renderFooter);
    safeRun(renderGrid);
    const favBtn = $('[data-a="favs"]');
    if (favBtn) favBtn.classList.toggle('on', favOnly);
  }

  function show(n) {
    if (!shown.length) return;
    pos = (n + shown.length) % shown.length;
    const i = shown[pos];
    const src = safeMediaSrc(i.img);
    const vimg = $('#vimg');
    if (vimg) {
      const parent = vimg.parentElement;
      let vid = parent.querySelector('video.vvid');
      if (isVideo(src)) {
        vimg.style.display = 'none';
        if (!vid) {
          vid = document.createElement('video');
          vid.className = 'vvid';
          vid.controls = true;
          vid.loop = true;
          vid.autoplay = true;
          vid.style.maxWidth = '100%';
          parent.prepend(vid);
        }
        vid.src = src;
        vid.style.display = '';
      } else {
        if (vid) { vid.pause(); vid.style.display = 'none'; }
        vimg.style.display = '';
        vimg.src = src;
        vimg.alt = i.title || '';
      }
    }
    if ($('#vt')) $('#vt').textContent = i.title || '';
    if ($('#vx')) $('#vx').textContent = i.text || '';
    if ($('#view') && !$('#view').open) $('#view').showModal();
  }

  function openEditor(i) {
    if (!canEdit()) return;
    editing = i;
    $('#form')?.reset();
    if (i) {
      if ($('#title')) $('#title').value = i.title || '';
      if ($('#text')) $('#text').value = i.text || '';
      if ($('#cat')) $('#cat').value = detectMediaCat(i);
    }
    if ($('#editor h3')) $('#editor h3').textContent = i ? 'تعديل الصورة' : 'إضافة صورة';
    $('#editor')?.showModal();
  }

  function triggerAnchorDownload(href, name) {
    const a = document.createElement('a');
    a.href = href;
    a.download = name;
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function download(href, rawName) {
    const safeName = String(rawName || 'image').replace(/[\\/:*?"<>|]+/g, '_');
    if (href.startsWith('data:') || href.startsWith('blob:')) {
      triggerAnchorDownload(href, safeName);
      return;
    }
    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error('FETCH_ERR');
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      triggerAnchorDownload(objUrl, safeName);
      setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
    } catch {
      window.open(href, '_blank', 'noopener,noreferrer');
    }
  }

  const readAsDataURL = f => new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.readAsDataURL(f);
  });

  async function shrink(f) {
    if (!f || (!f.type.startsWith('image/') && !f.type.startsWith('video/'))) {
      throw new Error('INVALID_TYPE');
    }
    if (f.type === 'image/gif' || f.type.startsWith('video/')) {
      const data = await readAsDataURL(f);
      if (data.length > 900000) throw new Error('LARGE_ANIMATION');
      return data;
    }
    const b = await createImageBitmap(f);
    try {
      const c = document.createElement('canvas');
      const isAlpha = f.type === 'image/png' || f.type === 'image/webp';
      let max = 1400, out = '';
      do {
        const k = Math.min(1, max / Math.max(b.width, b.height));
        c.width = Math.max(1, Math.round(b.width * k));
        c.height = Math.max(1, Math.round(b.height * k));
        const x = c.getContext('2d');
        x.clearRect(0, 0, c.width, c.height);
        if (!isAlpha) {
          x.fillStyle = '#fff';
          x.fillRect(0, 0, c.width, c.height);
        }
        x.drawImage(b, 0, 0, c.width, c.height);
        out = c.toDataURL(isAlpha ? 'image/webp' : 'image/jpeg', 0.82);
        if (isAlpha && !out.startsWith('data:image/webp')) {
          x.fillStyle = '#fff';
          x.fillRect(0, 0, c.width, c.height);
          x.drawImage(b, 0, 0, c.width, c.height);
          out = c.toDataURL('image/jpeg', 0.82);
        }
        max *= 0.8;
      } while (out.length > 500000 && max > 320);
      return out;
    } finally {
      b.close?.();
    }
  }

  async function share(i) {
    const shareUrl = safeUrl(location.href) || location.href;
    if (isVideo(i.img) || isGif(i.img) || !safeMediaSrc(i.img)) {
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      toast('تم نسخ رابط المعرض');
      return;
    }
    try {
      const res = await fetch(i.img);
      const blob = await res.blob();
      const f = new File([blob], 'image.jpg', { type: blob.type || 'image/jpeg' });
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: i.title, text: i.text });
        return;
      }
    } catch {}
    await navigator.clipboard?.writeText(`${i.title || ''}\n${i.text || ''}\n${shareUrl}`.trim()).catch(() => {});
    toast('تم نسخ النص والرابط');
  }

  // --- Global Events ---
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') toggleDrawer(false);
    if ($('#view')?.open) {
      if (e.key === 'ArrowLeft') show(pos - 1);
      else if (e.key === 'ArrowRight') show(pos + 1);
    }
  });

  document.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;

    if (b.dataset.cat) {
      cat = b.dataset.cat;
      toggleDrawer(false);
      renderDrawerCats();
      renderGrid();
      $('#grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const a = b.dataset.a;
    const id = b.closest('[data-id]')?.dataset.id;
    const i = site.items.find(x => x.id === id);

    if (a === 'open' && i) show(Math.max(0, shown.indexOf(i)));
    else if (a === 'prev') show(pos - 1);
    else if (a === 'next') show(pos + 1);
    else if (a === 'close') b.closest('dialog')?.close();
    else if (a === 'add') openEditor(null);
    else if (a === 'edit' && i) openEditor(i);
    else if (a === 'comment' && i) openComments(i.id);
    else if (a === 'del' && i && canEdit() && confirm('حذف هذه الصورة؟')) {
      const prev = [...site.items];
      site.items = site.items.filter(x => x !== i);
      renderAll();
      if (CLOUD) {
        try {
          await api(`${rootPrefix || ''}/photos/${encodeURIComponent(i.id)}.json`, 'DELETE');
          toast('تم الحذف');
        } catch {
          site.items = prev;
          renderAll();
          toast('تعذر الحذف من Firebase', 'error');
        }
      } else {
        await saveLocal();
        toast('تم الحذف');
      }
    } else if (a === 'fav' && id && i) {
      const favSet = userFavs();
      const had = favSet.has(id);
      const prevLikes = Math.max(0, Number(i.likes || 0));
      const optimisticLikes = had ? Math.max(0, prevLikes - 1) : prevLikes + 1;
      if (had) favSet.delete(id); else favSet.add(id);
      i.likes = optimisticLikes;
      setUserFavs(favSet);
      renderGrid();

      if (CLOUD) {
        try {
          const path = `${rootPrefix || ''}/photos/${encodeURIComponent(id)}/likes.json`;
          const serverLikes = await api(path).catch(() => prevLikes);
          const nextLikes = had ? Math.max(0, Number(serverLikes || 0) - 1) : Math.max(0, Number(serverLikes || 0)) + 1;
          await api(path, 'PUT', nextLikes);
          i.likes = nextLikes;
          renderGrid();
        } catch {
          if (had) favSet.add(id); else favSet.delete(id);
          i.likes = prevLikes;
          setUserFavs(favSet);
          renderGrid();
          toast('تعذر تحديث الإعجاب', 'error');
        }
      } else {
        await saveLocal();
      }
    } else if (a === 'favs') {
      favOnly = !favOnly;
      b.classList.toggle('on', favOnly);
      renderGrid();
    } else if (a === 'down' && i) {
      const src = safeMediaSrc(i.img);
      if (src) download(src, (i.title || 'image') + (isVideo(src) ? '.mp4' : isGif(src) ? '.gif' : '.jpg'));
    } else if (a === 'share' && i) {
      share(i);
    } else if (a === 'export') {
      const url = URL.createObjectURL(new Blob([`window.SITE=${JSON.stringify(site)};`], { type: 'text/javascript' }));
      triggerAnchorDownload(url, 'data.js');
      setTimeout(() => URL.revokeObjectURL(url), 2500);
    }
  });

  if ($('#form')) {
    $('#form').onsubmit = async e => {
      e.preventDefault();
      if (!canEdit() || isSubmitting) return;
      const files = [...($('#files')?.files || [])];
      const m = {
        title: $('#title').value.trim(),
        text: $('#text').value.trim(),
        cat: ($('#cat')?.value || 'Photos').trim()
      };
      if (!editing && !files.length) return toast('اختر صورة أو خلفية متحركة أولاً', 'error');

      const submitBtn = $('#form button[type="submit"]');
      const prevBtnText = submitBtn?.textContent;
      isSubmitting = true;
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'جاري الحفظ...'; }

      const prev = JSON.parse(JSON.stringify(site.items));
      try {
        const imgs = await Promise.all(files.map(shrink));
        if (editing) {
          Object.assign(editing, m, imgs[0] ? { img: imgs[0] } : {});
          if (CLOUD) {
            await api(`${rootPrefix || ''}/photos/${encodeURIComponent(editing.id)}.json`, 'PATCH', {
              title: editing.title, text: editing.text, cat: editing.cat, img: editing.img
            });
          }
        } else {
          const baseTime = Date.now();
          const created = imgs.map((img, idx) => ({
            id: (baseTime + idx).toString(36) + Math.random().toString(36).slice(2, 6),
            img,
            likes: 0,
            comments: [],
            at: String(baseTime + idx),
            ...m
          }));
          site.items.unshift(...created);
          if (CLOUD) {
            const patch = Object.fromEntries(created.map(x => [x.id, {
              title: x.title, text: x.text, cat: x.cat, img: x.img, at: x.at, likes: 0, comments: {}
            }]));
            await api(`${rootPrefix || ''}/photos.json`, 'PATCH', patch);
          }
        }
        if (!CLOUD) await saveLocal();
        toast(editing ? 'تم تحديث العنصر' : 'تمت الإضافة بنجاح');
        renderAll();
        $('#editor')?.close();
      } catch (err) {
        site.items = prev;
        const msg = err?.message === 'LARGE_ANIMATION'
          ? 'الخلفية المتحركة كبيرة جدًا؛ اختر ملف GIF أو فيديو أقصر/أصغر'
          : 'تعذرت قراءة الملف، جرّب JPG أو PNG أو WebP أو GIF أو MP4';
        toast(msg, 'error');
      } finally {
        isSubmitting = false;
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = prevBtnText; }
      }
    };
  }

  if ($('#q')) $('#q').oninput = () => renderGrid();

  if ($('#siteName')) {
    $('#siteName').onchange = async e => {
      if (!canEdit()) return;
      const prev = site.name;
      site.name = e.target.value.trim() || 'معرض صوري';
      setName();
      if (!(await saveSettingsOnly())) {
        site.name = prev;
        setName();
        e.target.value = prev;
      } else {
        toast('تم حفظ الاسم');
      }
    };
  }

  // --- Bootstrap ---
  (async () => {
    safeRun(ensureUI);
    const local = await store('readonly', s => s.get('site')).catch(() => null);
    if (local && Array.isArray(local.items) && local.items.length) site = local;
    if ($('#empty')) $('#empty').textContent = 'لا توجد صور بعد.';

    if (CLOUD) {
      try { await pull(); }
      catch (err) {
        if (!site.items?.length && $('#empty')) {
          $('#empty').textContent = `تعذر تحميل الصور (${err?.message || err})، راجع Realtime Database والـ Rules.`;
        }
      }
    }

    document.querySelectorAll('[data-icon]').forEach(el => {
      if (!el.querySelector('svg')) el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
    });

    const owner = canEdit();
    const toggleVis = (s, v) => { const el = $(s); if (el) el.hidden = !v; };
    toggleVis('#admin', owner);
    toggleVis('#siteName', owner);
    toggleVis('[data-a=add]', owner);
    toggleVis('[data-a=export]', owner && !CLOUD);
    toggleVis('#loginBtn', false);
    toggleVis('#migrate', false);

    if ($('#siteName')) $('#siteName').value = site.name;
    safeRun(renderSupportRows);
    safeRun(setName);
    renderAll();

    if (CLOUD) {
      clearInterval(syncTimer);
      syncTimer = setInterval(async () => {
        const editingAdmin = !!document.activeElement?.closest('#admin, #ownerLegalEditor');
        if (document.hidden || editingAdmin || $('#editor')?.open || $('#commentsDlg')?.open || $('#accountDlg')?.open || $('#view')?.open) return;
        try {
          await pull();
          renderAll();
        } catch {}
      }, 15000);
    }
  })();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
```
