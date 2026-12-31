const $ = i => document.getElementById(i);
const h = (tag, p = {}, ...kids) => { const e = document.createElement(tag); for (const k in p) k in e ? e[k] = p[k] : e.setAttribute(k, p[k]); e.append(...kids.flat()); return e; };
const dm = d => d ? d.split('-').reverse().join('/') : '';
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
const daysTxt = n => n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? n + ' أيام' : n + ' يومًا';
const FB = window.FIREBASE || {}, CLOUD = FB.apiKey && FB.projectId ? FB.projectId : '';
const box = { get(k, d) { try { return JSON.parse(localStorage.getItem('travel.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('travel.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const base = () => ({ ...DEFAULTS, ...(window.SITE_SETTINGS || {}) });
const localState = () => { const s = box.get('state', null) || { employees: [], trips: [] }; s.trips.forEach(t => { if (t.key) { t.owner = 'local'; delete t.key; } }); s.settings = { ...base(), ...box.get('settings', {}) }; return s; };
async function sha(t) { const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(t), 'PBKDF2', false, ['deriveBits']), b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('travel-request'), iterations: 200000 }, k, 256); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const TEMP_PASS = '03cbf8b09bf8768bef361a0e8cfc8ef2bd31dda9c4f8c4de74eec2db3b620493';
const passHash = () => box.get('pass2', '') || window.SITE_PASS || TEMP_PASS;

/* ================= Firebase عبر REST، بدون مكتبات ================= */
const ADMIN_EMAIL = 'manager@travel-request.example.com';
const DB = 'projects/' + CLOUD + '/databases/(default)/documents', FS = 'https://firestore.googleapis.com/v1/' + DB;
const AUTH_ERR = [[/EMAIL_NOT_FOUND/, 'حساب المدير غير موجود في Firebase'], [/INVALID_(PASSWORD|LOGIN)/, 'كلمة المرور غير صحيحة'], [/TOO_MANY/, 'محاولات كثيرة، يُرجى الانتظار ثم المحاولة'], [/OPERATION_NOT_ALLOWED|ADMIN_ONLY/, 'طريقة الدخول غير مفعّلة في Firebase Authentication'], [/WEAK_PASSWORD/, 'كلمة المرور 6 خانات على الأقل'], [/API.key/i, 'مفتاح apiKey في ملف config.js غير صحيح'], [/PERMISSION_DENIED/, 'قواعد الحماية في Firestore رفضت الطلب، يُرجى التأكد من نشرها'], [/NOT_FOUND/, 'قاعدة بيانات Firestore غير منشأة']];
async function call(url, body, token, method = 'POST') {
  const c = new AbortController(), tm = setTimeout(() => c.abort(), 30000), form = typeof body === 'string';
  let r, j;
  try { r = await fetch(url, { method, signal: c.signal, headers: { ...(body ? { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, ...(body ? { body: form ? body : JSON.stringify(body) } : {}) }); j = await r.json(); }
  catch { const e = new Error('تعذر الاتصال، يُرجى التحقق من الإنترنت'); e.net = true; throw e; } finally { clearTimeout(tm); }
  if (r.ok) return j;
  const x = (Array.isArray(j) ? j[0] : j).error || {}, code = (x.status || '') + ' ' + (x.message || ''), e = new Error((AUTH_ERR.find(a => a[0].test(code)) || [0, 'تعذر إكمال العملية: ' + code])[1]);
  e.code = code; e.status = r.status; e.net = r.status >= 500 || r.status === 429; throw e;
}
const auth = (m, b) => call('https://identitytoolkit.googleapis.com/v1/accounts:' + m + '?key=' + FB.apiKey, { ...b, returnSecureToken: true });
const session = r => ({ token: r.idToken || r.id_token, uid: r.localId || r.user_id, refresh: r.refreshToken || r.refresh_token, till: Date.now() + (r.expiresIn || r.expires_in) * 1000 - 120000 });
const renew = f => call('https://securetoken.googleapis.com/v1/token?key=' + FB.apiKey, 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(f)).then(session);
/* هوية مجهولة ثابتة لكل متصفح، وبها يعرف Firebase صاحب الطلب */
let anon = null, anonBusy = null;
const anonKey = 'anon.' + CLOUD;
function me() {
  if (anon && anon.till > Date.now()) return Promise.resolve(anon);
  return anonBusy ||= (async () => { try {
    const old = box.get(anonKey, null);
    if (old) try { anon = await renew(old.refresh); } catch (e) { if (e.net || !/USER_NOT_FOUND|TOKEN_EXPIRED|USER_DISABLED|INVALID_REFRESH_TOKEN/.test(e.code)) throw e; anon = null; }
    if (!old || !anon) anon = session(await auth('signUp', {}));
    box.set(anonKey, { refresh: anon.refresh, uid: anon.uid }); return anon;
  } finally { anonBusy = null; } })();
}
let boss = null;
async function admin(pass) {
  if (!boss || boss.pass !== pass) boss = { ...session(await auth('signInWithPassword', { email: ADMIN_EMAIL, password: pass })), pass };
  if (boss.till < Date.now()) boss = { ...await renew(boss.refresh), pass };
  return boss;
}
const enc = v => typeof v === 'boolean' ? { booleanValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : v && typeof v === 'object' ? { mapValue: { fields: encF(v) } } : { stringValue: String(v ?? '') };
const encF = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
const dec = v => 'booleanValue' in v ? v.booleanValue : 'arrayValue' in v ? (v.arrayValue.values || []).map(dec) : 'mapValue' in v ? decF(v.mapValue.fields || {}) : v.stringValue ?? '';
const decF = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, dec(v)]));
const tripF = t => { const { id, ...r } = t; return encF(r); }, tripD = d => ({ ...decF(d.fields), id: d.name.split('/').pop() });
async function readSite() { try { const d = decF((await call(FS + '/public/site', null, null, 'GET')).fields || {}); return { settings: { ...DEFAULTS, ...d.settings }, employees: d.employees || [] }; } catch (e) { if (e.status === 404) return null; throw e; } }
async function readTrips(token, owner) { const r = await call(FS + ':runQuery', { structuredQuery: { from: [{ collectionId: 'trips' }], ...(owner ? { where: { fieldFilter: { field: { fieldPath: 'owner' }, op: 'EQUAL', value: { stringValue: owner } } } } : {}) } }, token); return r.filter(x => x.document).map(x => tripD(x.document)); }
let cached = null;
async function cloud(action, data) {
  if (action === 'public') {
    const st = await readSite() || { settings: base(), employees: [] }; box.set('cache', st);
    if (data.mine) { const u = await me(); st.owner = u.uid; st.mine = await readTrips(u.token, u.uid); }
    return st;
  }
  if (PUBLIC_ACTIONS.includes(action)) {
    const u = await me(), edit = action === 'editTrip';
    if (edit && data.trip.owner !== u.uid) throw new Error(NOT_YOURS);
    const t = core({ trips: [], employees: [], settings: {} }, 'addTrip', { trip: { ...data.trip, owner: u.uid } }).trips[0];
    try { await call(FS + '/trips/' + t.id + (edit ? '?currentDocument.exists=true' : ''), { fields: tripF(t) }, u.token, 'PATCH'); }
    catch (e) {
      if (edit && (e.status === 404 || e.status === 403)) { const now = (await readTrips(u.token, u.uid)).find(x => x.id === t.id); if (!now) throw new Error(GONE); if (now.cancelled) throw new Error(CANCELLED); }
      throw e;
    }
    return { owner: u.uid };
  }
  const a = await admin(data.pass);
  if (action === 'changePass') { boss = { ...session(await auth('update', { idToken: a.token, password: data.newPass })), pass: data.newPass }; return {}; }
  let site = await readSite(); const isNew = !site;
  if (isNew) { const l = localState(); site = { settings: l.settings, employees: l.employees }; }
  if (action === 'login' || !cached) cached = await readTrips(a.token);
  const st = { ...site, trips: [...cached] }, was = JSON.stringify(site), old = new Map(cached.map(t => [t.id, t]));
  core(st, action, data);
  const writes = [];
  if (isNew || JSON.stringify({ settings: st.settings, employees: st.employees }) !== was) writes.push({ update: { name: DB + '/public/site', fields: encF({ settings: st.settings, employees: st.employees }) } });
  st.trips.forEach(t => { if (old.get(t.id) !== t) writes.push({ update: { name: DB + '/trips/' + t.id, fields: tripF(t) } }); old.delete(t.id); });
  old.forEach((_, id) => writes.push({ delete: DB + '/trips/' + id }));
  for (let i = 0; i < writes.length; i += 400) await call(FS + ':commit', { writes: writes.slice(i, i + 400) }, a.token);
  cached = st.trips; st.temp = await sha(data.pass) === TEMP_PASS; return st;
}

async function api(action, data = {}) {
  if (CLOUD) return cloud(action, data);
  if (data.trip && PUBLIC_ACTIONS.includes(action)) data = { trip: { ...data.trip, owner: 'local' } };
  if (!PUBLIC_ACTIONS.includes(action)) {
    if (await sha(data.pass || '') !== passHash()) throw new Error('كلمة المرور غير صحيحة');
    if (action === 'changePass') {
      if ((data.newPass || '').length < 6) throw new Error('كلمة المرور 6 خانات على الأقل');
      box.set('pass2', await sha(data.newPass)); return { ok: true };
    }
  }
  const st = core(localState(), action, data);
  if (action === 'saveSettings') box.set('settings', st.settings);
  if (!['public', 'login'].includes(action) && !box.set('state', { employees: st.employees, trips: st.trips })) throw new Error('المتصفح لا يسمح بالحفظ على هذا الجهاز');
  st.temp = passHash() === TEMP_PASS; st.owner = 'local'; st.mine = st.trips.filter(t => t.owner === 'local'); return st;
}
const PLANE = 'M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.500V19l-2 1.500V22l3.500-1 3.500 1v-1.500L13 19v-5.500z';
