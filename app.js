const $ = s => document.querySelector(s);
const ADMIN = location.hash === '#admin';
let site = window.SITE || { name: 'معرض صوري', items: [] };
let shown = [], cat = 'الكل', favOnly = false, pos = 0, editing = null, favs = new Set();

try {
  favs = new Set(JSON.parse(localStorage.getItem('favs') || '[]'));
} catch {}

const P = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  heart: '<path d="M12 21 3.5 12.500a5.500 5.500 0 0 1 8.500-7 5.500 5.500 0 0 1 8.500 7z"/>',
  down: '<path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M5 20h14"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.600 13.500 6.800 4M15.400 6.500l-6.800 4"/>',
  edit: '<path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/>',
  trash: '<path d="M3 6h18M8 6V3h8v3M19 6l-1 15H6L5 6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>'
};

const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
}[c]));
const btn = (a, n, label, on = false) =>
  `<button type="button" data-a="${a}" class="${on ? 'on' : ''}" aria-label="${esc(label)}" title="${esc(label)}">${icon(n)}</button>`;

const setName = () => {
  const h1 = $('h1');
  if (h1) h1.textContent = site.name;
  document.title = site.name;
};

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
    t.onerror = () => no(t.error);
  });
}

const C = window.CLOUD || {};
const DB = (C.dbUrl || '').replace(/\/+$/, '');
const CLOUD = !!DB;

let token = sessionStorage.getItem('token') || '';
let synced = new Map();

const canEdit = () => ADMIN && (!CLOUD || !!token);
const authQ = () => token ? `?auth=${encodeURIComponent(token)}` : '';

async function api(path, method = 'GET', body) {
  const opts = { method };
  if (body !== undefined) {
    opts.headers = { 'Content-Type': 'application/json' };
    opts.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const r = await fetch(`${DB}${path}${authQ()}`, opts);
  if (!r.ok) throw r.status;
  return r.json();
}

function snapshot() {
  synced = new Map(site.items.map(i => [
    i.id,
    JSON.stringify({
      title: i.title || '',
      text: i.text || '',
      cat: i.cat || '',
      img: i.img || '',
      at: i.at || ''
    })
  ]));
}

async function pull() {
  const data = await api('/gallery.json');
  const raw = data && data.photos
    ? Object.entries(data.photos).map(([id, v]) => ({ id, ...v }))
    : [];
  site = {
    name: (data && data.settings && data.settings.name) || site.name,
    items: raw.sort((a, b) => Number(b.at || 0) - Number(a.at || 0))
  };
  snapshot();
}

async function save() {
  try {
    if (!CLOUD) {
      await store('readwrite', s => s.put(site, 'site'));
      return true;
    }
    site.items.forEach((i, n) => { i.at = i.at || String(Date.now() - n); });
    const photos = Object.fromEntries(site.items.map(i => [
      i.id,
      { title: i.title || '', text: i.text || '', cat: i.cat || '', img: i.img || '', at: i.at }
    ]));
    await api('/gallery.json', 'PUT', {
      settings: { name: site.name || 'معرض صوري' },
      photos
    });
    snapshot();
    return true;
  } catch (err) {
    if (err === 401) sessionStorage.removeItem('token');
    alert(
      err === 401 ? 'انتهت الجلسة، سجّل الدخول من جديد' :
      err === 403 ? 'لا توجد صلاحية (403) في Realtime Database Rules' :
      'تعذر الحفظ: ' + err
    );
    return false;
  }
}

function render() {
  const q = ($('#q')?.value || '').trim().toLowerCase();
  const cats = ['الكل', ...new Set(site.items.map(i => i.cat).filter(Boolean))];
  if (!cats.includes(cat)) cat = 'الكل';

  $('#cats').innerHTML = cats
    .map(c => `<button type="button" data-cat="${esc(c)}" class="${c === cat ? 'on' : ''}">${esc(c)}</button>`)
    .join('');

  shown = site.items.filter(i =>
    (cat === 'الكل' || i.cat === cat) &&
    (!favOnly || favs.has(i.id)) &&
    ((i.title || '') + ' ' + (i.text || '')).toLowerCase().includes(q)
  );

  $('#grid').innerHTML = shown.map(i => `
    <figure data-id="${esc(i.id)}">
      <button type="button" class="ph" data-a="open">
        <img src="${esc(i.img)}" alt="${esc(i.title)}" loading="lazy">
      </button>
      <figcaption>
        <h2>${esc(i.title)}</h2>
        <p>${esc(i.text)}</p>
        <div class="acts">
          ${btn('fav', 'heart', 'مفضلة', favs.has(i.id))}
          ${btn('down', 'down', 'تنزيل')}
          ${btn('share', 'share', 'مشاركة')}
          ${canEdit() ? btn('edit', 'edit', 'تعديل') + btn('del', 'trash', 'حذف') : ''}
        </div>
      </figcaption>
    </figure>
  `).join('');

  $('#empty').hidden = shown.length > 0;
}

function show(n) {
  if (!shown.length) return;
  pos = (n + shown.length) % shown.length;
  const i = shown[pos];
  $('#vimg').src = i.img;
  $('#vt').textContent = i.title || '';
  $('#vx').textContent = i.text || '';
  if (!$('#view').open) $('#view').showModal();
}

function openEditor(i) {
  if (!canEdit()) return alert('صلاحية النشر والتعديل للمالك فقط');
  editing = i;
  $('#form').reset();
  if (i) {
    $('#title').value = i.title || '';
    $('#text').value = i.text || '';
    $('#cat').value = i.cat || '';
  }
  $('#editor h3').textContent = i ? 'تعديل الصورة' : 'إضافة صورة';
  $('#editor').showModal();
}

function download(href, name) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
}

async function shrink(f) {
  const b = await createImageBitmap(f);
  const c = document.createElement('canvas');
  let max = 1400, quality = 0.8, out = '', tries = 0;

  do {
    const k = Math.min(1, max / Math.max(b.width, b.height));
    c.width = Math.max(1, Math.round(b.width * k));
    c.height = Math.max(1, Math.round(b.height * k));
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(b, 0, 0, c.width, c.height);
    out = c.toDataURL('image/jpeg', quality);
    max *= 0.8;
    quality = Math.max(0.5, quality - 0.1);
    tries++;
  } while (out.length > 500000 && tries < 6);

  b.close?.();
  return out;
}

async function share(i) {
  try {
    const res = await fetch(i.img);
    const blob = await res.blob();
    const f = new File([blob], 'image.jpg', { type: blob.type || 'image/jpeg' });
    if (navigator.canShare?.({ files: [f] })) {
      await navigator.share({ files: [f], title: i.title, text: i.text });
      return;
    }
  } catch {}

  try {
    await navigator.clipboard.writeText(`${i.title || ''}\n${i.text || ''}`.trim());
    alert('تم نسخ النص');
  } catch {
    alert('تعذرت المشاركة');
  }
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  if (b.dataset.cat) {
    cat = b.dataset.cat;
    return render();
  }

  const a = b.dataset.a;
  const id = b.closest('[data-id]')?.dataset.id;
  const i = site.items.find(x => x.id === id);

  if (a === 'open' && i) show(shown.indexOf(i));
  if (a === 'prev') show(pos - 1);
  if (a === 'next') show(pos + 1);
  if (a === 'close') b.closest('dialog')?.close();
  if (a === 'add') openEditor(null);
  if (a === 'edit' && i) openEditor(i);

  if (a === 'del' && i) {
    if (!canEdit()) return alert('صلاحية الحذف للمالك فقط');
    if (confirm('حذف هذه الصورة؟')) {
      const prev = [...site.items];
      site.items = site.items.filter(x => x.id !== i.id);
      if (!(await save())) {
        site.items = prev;
        return;
      }
      render();
    }
  }

  if (a === 'fav' && id) {
    favs.has(id) ? favs.delete(id) : favs.add(id);
    try { localStorage.setItem('favs', JSON.stringify([...favs])); } catch {}
    render();
  }

  if (a === 'favs') {
    favOnly = !favOnly;
    b.classList.toggle('on', favOnly);
    render();
  }

  if (a === 'down' && i) download(i.img, (i.title || 'image') + '.jpg');
  if (a === 'share' && i) share(i);

  if (a === 'export') {
    const url = URL.createObjectURL(
      new Blob(['window.SITE=' + JSON.stringify(site) + ';'], { type: 'text/javascript' })
    );
    download(url, 'data.js');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (a === 'login') $('#signin')?.showModal();

  if (a === 'migrate') {
    if (!canEdit()) return;
    const old = (await store('readonly', s => s.get('site')).catch(() => null)) || window.SITE;
    const existingIds = new Set(site.items.map(x => x.id));
    const add = (old?.items || []).filter(item => !existingIds.has(item.id));
    if (!add.length) return alert('لا توجد صور سابقة لرفعها من هذا المتصفح');

    for (const item of add) {
      if (item.img && item.img.length > 500000) {
        try {
          const blob = await (await fetch(item.img)).blob();
          item.img = await shrink(blob);
        } catch {}
      }
    }

    const prev = [...site.items];
    site.items.push(...add);
    if (await save()) {
      render();
      alert('تم رفع الصور: ' + add.length);
    } else {
      site.items = prev;
    }
  }
});

$('#form').onsubmit = async e => {
  e.preventDefault();
  if (!canEdit()) return alert('صلاحية النشر للمالك فقط');

  const files = [...$('#files').files];
  const m = {
    title: $('#title').value.trim(),
    text: $('#text').value.trim(),
    cat: $('#cat').value.trim()
  };

  if (!editing && !files.length) return alert('اختر صورة أولاً');

  const prev = [...site.items];
  try {
    const imgs = await Promise.all(files.map(shrink));
    if (editing) {
      Object.assign(editing, m, imgs[0] ? { img: imgs[0] } : {});
    } else {
      site.items.unshift(...imgs.map(img => ({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2),
        img,
        ...m
      })));
    }
  } catch {
    return alert('تعذرت قراءة الصورة، جرّب صيغة JPG أو PNG');
  }

  if (!(await save())) {
    site.items = prev;
    return;
  }
  render();
  $('#editor').close();
};

$('#q').oninput = render;

$('#siteName').onchange = async e => {
  if (!canEdit()) return;
  const prev = site.name;
  site.name = e.target.value.trim() || 'معرض صوري';
  setName();
  if (!(await save())) {
    site.name = prev;
    setName();
  }
};

window.onhashchange = () => location.reload();

(async () => {
  const local = ADMIN && !CLOUD && await store('readonly', s => s.get('site')).catch(() => null);
  if (local) site = local;
  if (canEdit()) $('#empty').textContent = 'لا توجد صور بعد. اضغط «إضافة صورة» لتبدأ.';
  if (CLOUD) {
    try {
      await pull();
    } catch (err) {
      $('#empty').textContent = 'تعذر تحميل الصور (' + err + ')، راجع Realtime Database والـ Rules';
    }
  }
  document.querySelectorAll('[data-icon]').forEach(el =>
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
  );
  $('#admin').hidden = !ADMIN;
  const on = (s, v) => { const el = $(s); if (el) el.hidden = !v; };
  on('#siteName', canEdit());
  on('[data-a=add]', canEdit());
  on('[data-a=export]', !CLOUD);
  on('#loginBtn', CLOUD && !token);
  on('#migrate', CLOUD && token);
  if ($('#siteName')) $('#siteName').value = site.name;
  setName();
  render();
})();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

$('#login').onsubmit = async e => {
  e.preventDefault();
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${C.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: $('#email').value,
          password: $('#pass').value,
          returnSecureToken: true
        })
      }
    );
    const d = await res.json();
    if (!res.ok || !d.idToken) {
      return alert('تعذر الدخول: ' + (d.error?.message || 'تأكد من البيانات والاتصال'));
    }
    sessionStorage.setItem('token', d.idToken);
    location.reload();
  } catch {
    alert('تعذر الدخول: تأكد من الاتصال');
  }
};
