import { coz } from './kripto.js';

const app = document.getElementById('app'), modal = document.getElementById('modal'), backBtn = document.getElementById('toBack');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, ' ').trim();
const KIND = { otopsi: 'OTOPSİ RAPORU', ifade: 'İFADE TUTANAĞI', gazete: 'GAZETE', mesaj: 'MESAJ DÖKÜMÜ', not: 'EL YAZISI NOT', rapor: 'RAPOR', belge: 'BELGE', fotograf: 'FOTOĞRAF TUTANAĞI', kayit: 'KAYIT' };

/* ---------------- veri katmanı ---------------- */
let S; // store
async function makeStore() {
  if (new URLSearchParams(location.search).has('mock')) return mockStore();
  const V = '10.12.2', base = `https://www.gstatic.com/firebasejs/${V}/`;
  const [{ initializeApp }, A, F, { firebaseConfig }] = await Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js'), import('./config.js')]);
  if (!firebaseConfig.projectId || firebaseConfig.projectId === 'BURAYA') throw new Error('config.js içindeki Firebase ayarları henüz girilmemiş.');
  const fb = initializeApp(firebaseConfig);
  const auth = A.getAuth(fb);
  await A.setPersistence(auth, A.browserLocalPersistence);
  let db;
  try { db = F.initializeFirestore(fb, { localCache: F.persistentLocalCache() }); } catch { db = F.getFirestore(fb); }
  return {
    onAuth: cb => A.onAuthStateChanged(auth, u => cb(u && { uid: u.uid, email: u.email })),
    signIn: (e, p) => A.signInWithEmailAndPassword(auth, e, p),
    signOut: () => A.signOut(auth),
    watch: (col, cb, err) => F.onSnapshot(F.collection(db, col), s => { const o = {}; s.forEach(d => o[d.id] = d.data()); cb(o); }, err),
    get: async (col, id) => { const s = await F.getDoc(F.doc(db, col, id)); return s.exists() ? s.data() : null; },
    set: (col, id, data, merge = true) => F.setDoc(F.doc(db, col, id), data, { merge }),
    del: (col, id) => F.deleteDoc(F.doc(db, col, id)),
  };
}
function mockStore() { // yalnızca yerel deneme için: ?mock
  const data = {}, subs = {}; let authCb, user = null;
  const fire = col => (subs[col] || []).forEach(f => f(structuredClone(data[col] || {})));
  return {
    onAuth: cb => { authCb = cb; setTimeout(() => cb(user)); },
    signIn: async e => { user = { uid: 'u-' + e, email: e }; authCb(user); },
    signOut: async () => { user = null; authCb(null); },
    watch: (col, cb) => { (subs[col] ||= []).push(cb); setTimeout(() => cb(structuredClone(data[col] || {}))); },
    get: async (col, id) => data[col]?.[id] ?? null,
    set: async (col, id, d, merge = true) => { data[col] ||= {}; data[col][id] = merge ? { ...data[col][id], ...d } : d; fire(col); },
    del: async (col, id) => { delete data[col]?.[id]; fire(col); },
  };
}

/* ---------------- durum ---------------- */
let me = null, pass = null, index = [], cases = {}, durum = {}, prog = {}, notes = {};
let st = { view: 'home', id: null, tab: 'brifing' };
const flash = {};
const status = id => durum[id]?.status || index.find(r => r.id === id)?.status || 'sirada';
const order = id => durum[id]?.order ?? index.find(r => r.id === id)?.order ?? 0;
const list = s => index.map(r => r.id).filter(id => cases[id] && status(id) === s).sort((a, b) => order(a) - order(b));
const P = id => Object.assign({ opened: 1, tries: 0, gateTries: {}, solved: false }, structuredClone(prog[id] || {}));
const saveP = (id, p) => { prog[id] = p; return S.set('ilerleme', id, p, false).catch(e => toast('Kaydedilemedi: ' + e.message)); };
const noteId = (id, uid) => id + '__' + uid;
const initials = n => String(n || '?').split(/\s+/).map(w => w[0] || '').slice(0, 2).join('').toLocaleUpperCase('tr');
function go(v, id, tab) { st = { view: v, id: id ?? null, tab: tab || 'brifing' }; try { sessionStorage.setItem('st', JSON.stringify(st)); } catch {} render(); scrollTo(0, 0); }
function toast(t) { const d = document.createElement('div'); d.className = 'msg bad'; d.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:20'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 4000); }

/* ---------------- ekranlar ---------------- */
function vLogin(msg) {
  backBtn.hidden = true;
  app.innerHTML = `<div class="login"><form id="loginForm"><h2>Dosya odasına giriş</h2>
  <label for="em">E-posta<input id="em" type="email" autocomplete="username" required></label>
  <label for="pw">Şifre<input id="pw" type="password" autocomplete="current-password" required></label>
  ${msg ? `<div class="msg bad">${esc(msg)}</div>` : ''}
  <button class="pri">Giriş yap</button></form></div>`;
}
function vPass(msg) {
  app.innerHTML = `<div class="login"><form id="passForm"><h2>Oyun şifresi</h2>
  <p class="mute" style="margin:0">Dava dosyaları bu şifreyle mühürlü. Bir kez girmen yeter; ikiniz için de saklanır.</p>
  <label for="gp">Oyun şifresi<input id="gp" type="password" autocomplete="off" required></label>
  ${msg ? `<div class="msg bad">${esc(msg)}</div>` : ''}
  <button class="pri">Dosyaları aç</button></form></div>`;
}
function envCard(id, i) {
  const c = cases[id], p = P(id), n = c.envelopes.length;
  const badge = p.solved ? '<span class="badge ok">ÇÖZÜLDÜ</span>' : prog[id] ? '<span class="badge go">DEVAM</span>' : '<span class="badge">YENİ</span>';
  return `<button class="env" type="button" data-open="${esc(id)}">${badge}<div class="stamp">ÇÖZÜLMEMİŞ<br>DAVA</div>
  <div class="t">${esc(c.title)}</div><div class="meta">Dosya No ${String(i + 1).padStart(2, '0')} · ${esc(c.difficulty || 'Orta')} · ${Math.min(p.opened, n)}/${n} zarf</div></button>`;
}
function vHome() {
  const L = list('yayinda'), Q = list('sirada');
  return `<section class="hero"><div class="wrap">
  <div><h2>Masada ${L.length} dava dosyası var.</h2>
  <p>Her dosya zarf zarf açılır. Belgeleri okuyun, şüphelileri tartın, sıradaki zarfın sorusunu çözün. Sonunda katili, nedenini ve yöntemini söyleyin: doğruysa itiraf açılır.</p>
  <div class="row"><button class="pri" type="button" data-next ${L.length ? '' : 'disabled'}>Kaldığınız davaya dönün</button>
  ${Q.length ? `<button type="button" data-release>Sıradakini masaya koy (${Q.length})</button>` : ''}</div></div>
  <div class="stack3" aria-hidden="true">${(L.slice(0, 3).length ? L.slice(0, 3).map(id => cases[id].title) : ['Yeni dosya bekleniyor']).map(t => `<div class="env" style="cursor:default"><div class="stamp">ÇÖZÜLMEMİŞ<br>DAVA</div><div class="t">${esc(t)}</div></div>`).join('')}</div>
  </div></section>
  <section class="band"><div class="wrap"><h2>Dosyalar</h2><p class="mute">Bir zarfa dokunun, soruşturmayı açın.</p>
  ${L.length ? `<div class="grid">${L.map(envCard).join('')}</div>` : `<div class="empty"><p><b>Masada dosya yok.</b></p><p class="mute">Sıradakini masaya koyun ya da Claude'dan yeni dava isteyin.</p></div>`}
  </div></section>
  <section class="band queue"><div class="wrap qbar"><div class="n">${Q.length}</div>
  <div style="flex:1 1 260px"><h2 style="font-size:24px">Sırada bekleyen dava</h2><p class="mute small" style="margin:0">Hazır ama açılmamış dosyalar. Sürpriz kalsın diye içerikleri gösterilmez.</p></div>
  <button type="button" data-back>Arka odaya git</button></div></section>`;
}
function vCase() {
  const c = cases[st.id]; if (!c) return `<div class="wrap panel"><p>Dosya bulunamadı.</p><button data-home>Masaya dön</button></div>`;
  const p = P(st.id), n = c.envelopes.length;
  const tabs = [['brifing', 'Brifing'], ['zarflar', `Zarflar ${Math.min(p.opened, n)}/${n}`], ['supheliler', 'Şüpheliler'], ['defter', 'Defter'], ['suclama', p.solved ? 'Çözüm' : 'Suçlama']];
  return `<section class="casehead"><div class="wrap">
  <button class="ghost" type="button" data-home style="color:#cdbfa9;border-color:#3d3229;padding:0 12px">← Masa</button>
  <h2 style="margin-top:12px">${esc(c.title)}</h2><p>${esc(c.tagline || '')}</p>
  <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" type="button" aria-selected="${st.tab === k}" data-tab="${k}">${esc(l)}</button>`).join('')}</div>
  </div></section><section class="panel"><div class="wrap">${({ brifing: tBrief, zarflar: tEnv, supheliler: tSus, defter: tNotes, suclama: tAccuse })[st.tab](c, p)}</div></section>`;
}
function tBrief(c) {
  const v = c.victim || {};
  return `<div class="docs"><div class="paper"><span class="kind">BRİFİNG</span><h3>Görev</h3>${esc(c.briefing)}</div>
  ${v.name ? `<div class="paper"><span class="kind">MAKTUL</span><h3>${esc(v.name)}${v.age ? `, ${esc(v.age)}` : ''}</h3>${esc(v.info)}</div>` : ''}
  <div class="row"><button class="pri" type="button" data-tab="zarflar">İlk zarfı aç</button></div></div>`;
}
function docHTML(d) {
  const k = d.kind || 'belge';
  if (k === 'mesaj') {
    const lines = String(d.body || '').split('\n').filter(Boolean), first = (lines[0] || '').split(':')[0];
    return `<div class="paper mesaj"><span class="kind">${KIND[k]}</span><h3>${esc(d.title)}</h3>${lines.map(l => { const i = l.indexOf(':'), who = i > 0 ? l.slice(0, i) : '', t = i > 0 ? l.slice(i + 1) : l; return `<div class="bub ${who && who !== first ? 'r' : ''}">${who ? `<b>${esc(who)}</b>` : ''}${esc(t.trim())}</div>`; }).join('')}</div>`;
  }
  return `<div class="paper ${esc(k)}"><span class="kind">${esc(KIND[k] || k.toLocaleUpperCase('tr'))}</span><h3>${esc(d.title)}</h3>${esc(d.body)}</div>`;
}
function tEnv(c, p) {
  const E = c.envelopes; let h = '';
  E.forEach((e, i) => {
    if (i >= p.opened) return;
    h += `<div class="envhead"><span class="pill sirada">ZARF ${String.fromCharCode(65 + i)}</span><h3>${esc(e.title)}</h3></div>${e.intro ? `<p class="mute">${esc(e.intro)}</p>` : ''}<div class="docs">${(e.docs || []).map(docHTML).join('')}</div>`;
    if (i === p.opened - 1 && e.gate && i < E.length - 1) {
      const g = e.gate, tries = p.gateTries[i] || 0, f = flash['g' + st.id + i];
      h += `<form class="lock" data-gate="${i}" style="margin-top:26px"><h3>Zarf ${String.fromCharCode(66 + i)} kilitli</h3><p style="margin:0">${esc(g.question)}</p>
      ${g.options?.length ? `<select id="gate-${i}" name="a" required><option value="">Seç…</option>${g.options.map(o => `<option>${esc(o)}</option>`).join('')}</select>` : `<input id="gate-${i}" name="a" autocomplete="off" required placeholder="Cevabınız">`}
      ${f ? `<div class="msg ${f[0]}">${esc(f[1])}</div>` : ''}
      ${tries >= 2 && g.hint ? `<p class="small mute" style="margin:0"><b>İpucu:</b> ${esc(g.hint)}</p>` : ''}
      <div class="row"><button class="pri">Zarfı aç</button><span class="small mute">${tries ? `${tries} deneme` : ''}</span></div></form>`;
    }
  });
  if (p.opened >= E.length) h += `<div class="lock" style="margin-top:26px"><h3>Tüm zarflar açık.</h3><p style="margin:0">Hazır olduğunuzda suçlamanızı yapın.</p><div class="row"><button class="pri" type="button" data-tab="suclama">Suçlamaya geç</button></div></div>`;
  return h;
}
function tSus(c) {
  return `<div class="sus">${c.suspects.map(s => `<div class="card"><div class="face">${esc(initials(s.name))}</div><h3>${esc(s.name)}</h3><div class="r">${esc(s.role)}${s.age ? ` · ${esc(s.age)}` : ''}</div><p style="margin:.5em 0 0">${esc(s.info)}</p></div>`).join('')}</div>`;
}
function tNotes(c, p) {
  const mine = notes[noteId(st.id, me.uid)]?.text || '';
  const others = Object.entries(notes).filter(([k, v]) => k.startsWith(st.id + '__') && k !== noteId(st.id, me.uid) && v.text);
  return `<label for="notes">Senin defterin <span class="small mute">Yalnızca sen görürsün. Dava çözülünce karşılaştırırsınız.</span></label>
  <textarea id="notes" data-notes style="min-height:50vh;font:22px/1.35 Caveat,cursive;background:#fff6b8;color:#1c1712">${esc(mine)}</textarea>
  ${p.solved && others.length ? others.map(([, v]) => `<h3 style="font-size:22px;margin:24px 0 8px">${esc((v.email || '').split('@')[0])} ne düşünmüştü?</h3><div class="paper not">${esc(v.text)}</div>`).join('') : ''}`;
}
function tAccuse(c, p) {
  if (p.solved) return solution(c, p);
  const f = c.final, n = c.envelopes.length, fl = flash['a' + st.id], sel = flash['s' + st.id] || {};
  const grp = (name, label, opts) => `<fieldset class="ch"><legend>${esc(label)}</legend>${opts.map(([v, t]) => `<label class="opt"><input type="radio" id="acc-${name}-${esc(v)}" name="${name}" value="${esc(v)}" required ${String(sel[name]) === String(v) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</fieldset>`;
  return `<form class="form" data-accuse>${p.opened < n ? `<div class="msg bad">Henüz ${n - p.opened} zarf kapalı. Yine de suçlayabilirsiniz ama bilgi eksik olabilir.</div>` : ''}
  ${grp('k', 'Kim yaptı?', c.suspects.map(s => [s.id, s.name + ' · ' + (s.role || '')]))}
  ${(f.questions || []).map((q, i) => grp('q' + i, q.q, q.options.map((o, j) => [j, o]))).join('')}
  ${fl ? `<div class="msg ${fl[0]}">${esc(fl[1])}</div>` : ''}
  <div class="row"><button class="pri">Suçlamayı yap</button><span class="small mute">${p.tries ? `${p.tries} deneme` : ''}</span></div>
  ${p.tries >= 3 ? `<details><summary>Pes ediyoruz, çözümü göster</summary><p><button type="button" data-giveup>Çözümü aç</button></p></details>` : ''}</form>`;
}
function solution(c, p) {
  const k = c.suspects.find(s => s.id === c.final.killer);
  return `<div class="docs"><div class="msg good">${p.gaveUp ? 'Dosya çözümsüz kapandı.' : 'Dava kapandı.'} Sorumlu: ${esc(k?.name || '?')}</div>
  <div><h3 style="font-size:26px;margin-bottom:10px">İtiraf</h3><div class="confess">${esc(c.solution.confession)}</div></div>
  <div class="paper"><span class="kind">DOSYA KAPANIŞ RAPORU</span><h3>Olay nasıl çözüldü</h3>${esc(c.solution.explanation)}</div></div>`;
}
function vBack() {
  const ids = index.map(r => r.id).filter(id => cases[id]).sort((a, b) => ['yayinda', 'sirada'].indexOf(status(a)) - ['yayinda', 'sirada'].indexOf(status(b)) || order(a) - order(b));
  return `<section class="casehead" style="padding-bottom:20px"><div class="wrap"><button class="ghost" type="button" data-home style="color:#cdbfa9;border-color:#3d3229;padding:0 12px">← Masa</button>
  <h2 style="margin-top:12px">Arka oda</h2><p>Dosyaları masaya koyun ya da sıraya geri alın. Yeni dava için Claude'a "yeni dava yaz, sıraya koy" deyin; bir iki dakika içinde burada belirir.</p></div></section>
  <section class="band"><div class="wrap"><div class="mgr">${ids.length ? ids.map(id => `<div class="mrow"><span class="pill ${status(id)}">${status(id) === 'yayinda' ? 'MASADA' : 'SIRADA'}</span>
   <span class="nm">${status(id) === 'sirada' ? 'Gizli dosya · ' + esc(cases[id].difficulty || '') : esc(cases[id].title)}</span>
   ${status(id) === 'sirada' ? `<button type="button" data-st="yayinda" data-id="${esc(id)}">Masaya koy</button>` : `<button type="button" data-st="sirada" data-id="${esc(id)}">Sıraya geri al</button>`}
   ${prog[id] ? `<button type="button" class="ghost" data-reset="${esc(id)}">İlerlemeyi sıfırla</button>` : ''}</div>`).join('') : '<div class="empty">Henüz dosya yok.</div>'}</div>
  <p class="small mute" style="margin-top:24px">Giriş: ${esc(me.email)} · <button type="button" class="ghost" data-logout style="min-height:36px">Çıkış yap</button></p>
  </div></section>`;
}
function render() {
  if (!me || !pass) return;
  backBtn.hidden = false;
  app.innerHTML = st.view === 'case' ? vCase() : st.view === 'back' ? vBack() : vHome();
}
const busy = () => document.activeElement?.matches('textarea,input,select');
const soft = () => { if (!busy() && !modal.innerHTML) render(); };

/* ---------------- olaylar ---------------- */
let noteT;
app.addEventListener('input', e => {
  if (!e.target.matches('[data-notes]')) return;
  const id = st.id, v = e.target.value; clearTimeout(noteT);
  noteT = setTimeout(() => { notes[noteId(id, me.uid)] = { text: v, email: me.email }; S.set('defter', noteId(id, me.uid), { text: v, email: me.email, at: new Date().toISOString() }).catch(x => toast('Defter kaydedilemedi')); }, 600);
});
app.addEventListener('click', async e => {
  const t = e.target.closest('button,[data-open]'); if (!t) return;
  const d = t.dataset;
  if (d.open) { if (!prog[d.open]) saveP(d.open, { ...P(d.open), startedAt: new Date().toISOString() }); go('case', d.open); }
  else if ('home' in d) go('home');
  else if ('back' in d) go('back');
  else if (d.tab) { st.tab = d.tab; go('case', st.id, d.tab); }
  else if ('next' in d) { const L = list('yayinda'), id = L.find(i => prog[i] && !P(i).solved) || L.find(i => !P(i).solved) || L[0]; if (id) go('case', id, 'zarflar'); }
  else if ('release' in d) { const id = list('sirada')[0]; if (id) await S.set('durum', id, { status: 'yayinda', order: Date.now() }); }
  else if (d.st) await S.set('durum', d.id, { status: d.st, order: Date.now() });
  else if (d.reset) openModal(`<h2 style="font-size:24px">İlerleme sıfırlansın mı?</h2><p>Zarflar kapanır, denemeler silinir. Defterler kalır.</p><div class="row"><button class="pri" type="button" data-doreset="${esc(d.reset)}">Sıfırla</button><button type="button" data-cancel>Vazgeç</button></div>`);
  else if ('giveup' in d) { await saveP(st.id, { ...P(st.id), solved: true, gaveUp: true }); render(); }
  else if ('logout' in d) { await S.signOut(); }
});
app.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'loginForm') { const b = f.querySelector('button'); b.disabled = true; try { await S.signIn(f.em.value.trim(), f.pw.value); } catch (x) { vLogin('Giriş olmadı. E-posta ya da şifre hatalı.'); } return; }
  if (f.id === 'passForm') return tryPass(f.gp.value, true);
  const c = cases[st.id]; if (!c) return; const p = P(st.id);
  if (f.dataset.gate) {
    const i = +f.dataset.gate, g = c.envelopes[i].gate, a = norm(f.a.value);
    const ok = (g.answers || []).some(x => { const n = norm(x); return n && (a === n || (n.length > 3 && a.includes(n))); });
    if (ok) { p.opened = Math.max(p.opened, i + 2); delete flash['g' + st.id + i]; } else { p.gateTries[i] = (p.gateTries[i] || 0) + 1; flash['g' + st.id + i] = ['bad', 'Zarf açılmadı. Belgelere bir kez daha bakın.']; }
    await saveP(st.id, p); render();
    if (ok) document.querySelectorAll('.envhead')[i + 1]?.scrollIntoView({ behavior: 'smooth' });
  }
  if ('accuse' in f.dataset) {
    const sel = Object.fromEntries(new FormData(f)); flash['s' + st.id] = sel;
    let right = sel.k === c.final.killer ? 1 : 0;
    (c.final.questions || []).forEach((q, i) => { if (+sel['q' + i] === q.answer) right++; });
    const tot = 1 + (c.final.questions || []).length; p.tries++;
    if (right === tot) { p.solved = true; p.solvedAt = new Date().toISOString(); delete flash['a' + st.id]; }
    else flash['a' + st.id] = ['bad', `Savcı ikna olmadı. ${tot} sorudan ${right} tanesi doğru. Hangileri olduğu söylenmiyor.`];
    await saveP(st.id, p); render();
  }
});
function openModal(h) { modal.innerHTML = `<div class="modal" data-close><div role="dialog" aria-modal="true">${h}</div></div>`; modal.querySelector('button')?.focus(); }
modal.addEventListener('click', async e => {
  const t = e.target;
  if (t.matches('[data-close],[data-cancel]')) { modal.innerHTML = ''; return; }
  if (t.dataset.doreset) { const id = t.dataset.doreset; delete prog[id]; await S.del('ilerleme', id); modal.innerHTML = ''; render(); }
});
addEventListener('keydown', e => { if (e.key === 'Escape') modal.innerHTML = ''; });
document.getElementById('home').onclick = () => me && pass && go('home');
backBtn.onclick = () => go('back');

/* ---------------- açılış ---------------- */
async function loadIndex() {
  const r = await fetch('cases/index.json', { cache: 'no-cache' }); index = (await r.json()).cases || [];
}
async function decryptAll() {
  await Promise.all(index.filter(r => !cases[r.id]).map(async r => {
    try { const box = await (await fetch('cases/' + r.file, { cache: 'no-cache' })).json(); cases[r.id] = await coz(box, pass); }
    catch (x) { console.warn('çözülemedi', r.id, x); }
  }));
}
async function tryPass(p, save) {
  try {
    if (!index.length) throw new Error('none');
    const box = await (await fetch('cases/' + index[0].file, { cache: 'no-cache' })).json();
    await coz(box, p);
  } catch (x) { if (x.message !== 'none') return vPass('Bu şifre dosyaları açmıyor.'); }
  pass = p;
  if (save) S.set('ayar', 'anahtar', { sifre: p }).catch(() => {});
  app.innerHTML = '<div class="wrap" style="padding:40px 16px"><p class="mute">Dosyalar açılıyor…</p></div>';
  await decryptAll(); render();
}
let unsubs = [];
async function onUser(u) {
  unsubs.forEach(f => f && f()); unsubs = []; me = u; pass = null;
  if (!u) return vLogin();
  app.innerHTML = '<div class="wrap" style="padding:40px 16px"><p class="mute">Dosya dolabı açılıyor…</p></div>';
  try { await loadIndex(); } catch { return app.innerHTML = '<div class="wrap panel"><div class="empty">Dava listesi yüklenemedi. İnternet bağlantını kontrol et.</div></div>'; }
  const err = x => { console.warn(x); if (String(x?.code).includes('permission')) app.innerHTML = '<div class="wrap panel"><div class="empty"><p><b>Bu hesabın dosya odasına izni yok.</b></p><p class="mute">Firestore kurallarındaki e-posta listesine bak.</p></div></div>'; };
  unsubs.push(S.watch('durum', o => { durum = o; soft(); }, err));
  unsubs.push(S.watch('ilerleme', o => { prog = o; soft(); }, err));
  unsubs.push(S.watch('defter', o => { notes = { ...o }; }, err));
  let saved = null; try { saved = await S.get('ayar', 'anahtar'); } catch (x) { return err(x); }
  if (saved?.sifre) await tryPass(saved.sifre, false); else vPass();
  if (!pass) return;
  // yeni dava eklendiyse uygulamaya dönünce yakala
  document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && me && pass) { try { const n = index.length; await loadIndex(); await decryptAll(); if (index.length !== n) soft(); } catch {} } });
}
try { st = JSON.parse(sessionStorage.getItem('st')) || st; } catch {}
try { S = await makeStore(); S.onAuth(onUser); }
catch (x) { app.innerHTML = `<div class="wrap panel"><div class="empty"><p><b>Uygulama başlatılamadı.</b></p><p class="mute">${esc(x.message)}</p></div></div>`; }
if ('serviceWorker' in navigator && !location.search.includes('mock')) navigator.serviceWorker.register('sw.js').catch(() => {});
