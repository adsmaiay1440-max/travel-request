{
document.querySelectorAll('svg path:not([d])').forEach(p => p.setAttribute('d', PLANE));
let ready = false;
const val = i => $(i).value.trim(), sel = [];
let S = { settings: { ...DEFAULTS }, employees: [] }, miss = [], text = '', touchedFrom = false;
const selected = n => sel.findIndex(x => nameKey(x) === nameKey(n));
const toggle = n => { const i = selected(n); i < 0 ? sel.push(n) : sel.splice(i, 1); };

/* أسماء ومدن هذا الموظف محفوظة في متصفحه فقط، والأحدث استخدامًا أولًا */
let mine = box.get('names', []), towns = box.get('towns', []);
const merge = (a, b) => { const k = new Set(); return [...a, ...b].filter(n => !k.has(nameKey(n)) && k.add(nameKey(n))); };
const isIn = (L, n) => L.some(x => nameKey(x) === nameKey(n));
const keepNames = L => box.set('names', mine = merge(L, mine).slice(0, 200)), keepTowns = L => box.set('towns', towns = merge(L.filter(Boolean), towns).slice(0, 60));
const people = () => merge(mine, S.employees), cities = () => merge(towns, S.settings.cities.split(/[،,\n]+/).map(x => x.trim()).filter(Boolean));

function apply(st) {
  S = { settings: { ...DEFAULTS, ...st.settings }, employees: st.employees || [] };
  const s = S.settings; document.title = $('title').textContent = s.title; $('subtitle').textContent = s.subtitle; $('tip').textContent = s.tip;
  if (!touchedFrom) $('from').value = s.from;
  list(); draw();
}
function list() {
  const q = nameKey($('q').value), L = people().filter(n => nameKey(n).includes(q));
  $('pick').replaceChildren(...L.length ? L.map(n => h('div', { className: 'pr' }, h('label', {}, h('input', { type: 'checkbox', checked: selected(n) >= 0, onchange() { toggle(n); chips(); draw(); } }), n),
    ...(isIn(mine, n) && !isIn(S.employees, n) ? [h('button', { type: 'button', className: 'rm', 'aria-label': 'حذف ' + n + ' من متصفحي', title: 'حذف من متصفحي', onclick() { mine = mine.filter(x => x !== n); box.set('names', mine); if (selected(n) >= 0) toggle(n); chips(); list(); draw(); } }, '×')] : []))) :
    [h('p', { className: 'tip' }, q ? 'الاسم غير موجود، اضغط إضافة ليُحفظ في متصفحك' : 'اكتب الاسم ثم اضغط إضافة، وستجده هنا جاهزًا في المرات القادمة')]);
}
function chips() { $('chips').replaceChildren(...sel.map(n => h('button', { type: 'button', 'aria-label': 'إزالة ' + n, onclick() { toggle(n); chips(); list(); draw(); } }, n + '  ×'))); }
function addName() {
  const n = cleanName($('q').value); $('qerr').textContent = '';
  if (n.length < 3) { $('qerr').textContent = 'اكتب الاسم أولًا'; return; }
  const old = people().find(e => nameKey(e) === nameKey(n));
  if (selected(n) < 0) sel.push(old || n);
  if (!old) keepNames([n]);
  $('q').value = ''; chips(); list(); draw(); $('q').focus();
}
/* قائمة المدن */
document.querySelectorAll('.city').forEach(el => {
  const m = $('m_' + el.id); let at = -1;
  const close = () => { m.hidden = true; at = -1; el.setAttribute('aria-expanded', false); el.removeAttribute('aria-activedescendant'); };
  const pick = c => { el.value = c; if (!isIn(cities(), c)) keepTowns([c]); if (el.id === 'from') touchedFrom = true; close(); draw(); };
  const open = q => {
    const v = cleanName(el.value), L = cities().filter(c => !q || nameKey(c).includes(nameKey(v))); at = -1;
    const opt = (c, t) => h('div', { className: 'op', role: 'option', id: m.id + '_' + c, 'aria-selected': nameKey(c) === nameKey(v), onpointerdown: e => e.preventDefault(), onclick: () => pick(c) }, h('span', {}, t),
      ...(t === c && isIn(towns, c) ? [h('button', { type: 'button', className: 'rm', tabIndex: -1, 'aria-label': 'حذف ' + c + ' من متصفحي', title: 'حذف من متصفحي', onclick(e) { e.stopPropagation(); towns = towns.filter(x => x !== c); box.set('towns', towns); open(q); } }, '×')] : []));
    m.replaceChildren(...L.map(c => opt(c, c)), ...(v.length > 1 && !isIn(cities(), v) ? [opt(v, 'إضافة مدينة: ' + v)] : [])); m.hidden = !m.children.length; el.setAttribute('aria-expanded', !m.hidden);
  };
  el.onfocus = el.onclick = () => m.hidden && open(false); el.addEventListener('input', () => open(true)); el.onblur = close;
  el.onkeydown = e => { const O = [...m.children]; if (e.key === 'Escape') close(); else if (e.key === 'Enter') { e.preventDefault(); if (!m.hidden && at >= 0) O[at].click(); else close(); }
    else if (/Arrow(Down|Up)/.test(e.key)) { e.preventDefault(); if (m.hidden) return open(false); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + O.length) % O.length; O.forEach((o, i) => o.classList.toggle('on', i === at)); O[at].scrollIntoView({ block: 'nearest' }); el.setAttribute('aria-activedescendant', O[at].id); } };
});
/* آخر طلب: كل التفاصيل ما عدا التواريخ */
const last = box.get('last', null);
if (last) { $('last').hidden = false; $('last').textContent = 'تعبئة بيانات آخر طلب: ' + last.names[0] + (last.names.length > 1 ? ' +' + (last.names.length - 1) : '') + '، ' + last.from + ' إلى ' + last.to;
  $('last').onclick = () => { sel.splice(0, 9e9, ...last.names); touchedFrom = true; ['from', 'to', 'bf', 'bt', 'note'].forEach(k => $(k).value = last[k]); $('bag').checked = last.bag; $('other').checked = !!(last.bf || last.bt); chips(); list(); draw(); $('last').hidden = true; $('go').focus(); }; }
const remember = t => { keepNames(t.names); keepTowns([t.from, t.to, t.bf, t.bt]); box.set('last', t); list(); };
const PHONE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));

function draw() {
  const s = S.settings, one = $('oneway').checked, go = $('go').value, B = $('back');
  B.min = go; if (one || !go || (B.value && B.value < go && document.activeElement !== B)) B.value = '';
  B.disabled = one || !go; $('bh').textContent = one ? '' : go ? 'العودة من ' + dm(go) + ' وما بعده' : 'اختر تاريخ الذهاب أولًا ليُفتح تاريخ العودة';
  const dif = $('other').checked && !one; $('dif').hidden = !dif; $('other').disabled = one; $('ptip').hidden = !$('pic').checked;
  const L = [s.to, 'السلام عليكم ورحمة الله وبركاته،', s.intro, '', 'أسماء المسافرين: ' + sel.join(' + '), 'من: ' + val('from'), 'إلى: ' + val('to'), 'تاريخ الذهاب: ' + dm(go), 'تاريخ العودة: ' + (one ? 'يُحدد لاحقًا' : dm(B.value))];
  if (dif && val('bf')) L.push('العودة من: ' + val('bf')); if (dif && val('bt')) L.push('العودة إلى: ' + val('bt'));
  L.push('شنطة شحن: ' + ($('bag').checked ? 'نعم' : 'لا'), 'صورة الرحلة: ' + ($('pic').checked ? 'مرفقة' : 'اختيار الرحلة المناسبة والأقل سعرًا'));
  if (val('note')) L.push('ملاحظات: ' + val('note').replace(/\n+/g, ' ')); L.push('', s.closing); text = L.join('\n');
  const bad = !one && go && B.value && B.value < go, done = [sel.length, val('from') && val('to'), go, one || (B.value && !bad)];
  miss = ['أسماء المسافرين', 'جهة السفر', 'تاريخ الذهاب', 'تاريخ العودة'].filter((_, i) => !done[i]);
  $('msg').textContent = text; $('need').textContent = bad ? 'تاريخ العودة يسبق تاريخ الذهاب' : miss.length ? 'بيانات ناقصة: ' + miss.join('، ') : '';
  const W = $('wa'); W.setAttribute('aria-disabled', !!miss.length); miss.length ? W.removeAttribute('href') : W.href = (PHONE ? 'https://wa.me/' + s.phone + '?text=' : 'https://web.whatsapp.com/send?phone=' + s.phone + '&text=') + encodeURIComponent(text); $('ok').textContent = '';
  const p = done.filter(Boolean).length * 25 + '%'; $('bar').style.width = p; $('pl').style.insetInlineStart = p;
  $('t1').textContent = val('from') || '…'; $('t2').textContent = val('to') || '…'; $('t3').textContent = dm(go) || '…'; $('t4').textContent = one ? 'لاحقًا' : dm(B.value) || '…';
  $('t5').textContent = !one && go && B.value && !bad ? daysTxt(days(go, B.value)) : '…'; $('tn').textContent = sel.length ? 'المسافرون: ' + sel.length : ''; if (ready) { $('myo').textContent = ''; marks(); }
}
/* طلبات هذا المتصفح: تُحفظ فور الضغط، ثم تُسجل في سجل المدير */
const WHERE = CLOUD || 'local', done = t => t.synced === WHERE;
let my = box.get('my', []), editing = null, linked = null;
const saveMy = () => { box.set('my', my = my.slice(0, 200)); myList(); };
const rnd = () => [...crypto.getRandomValues(new Uint8Array(15))].map(x => (x % 36).toString(36)).join('');
const FIELDS = ['names', 'from', 'to', 'go', 'back', 'bf', 'bt', 'bag', 'pic', 'note'], body = t => JSON.stringify(FIELDS.map(k => t[k]));
const live = t => !t.cancelled && !t.gone;
function trip(raw) {
  const dif = $('other').checked && !$('oneway').checked, t = { names: [...sel], from: val('from'), to: val('to'), go: $('go').value, back: $('oneway').checked ? '' : $('back').value, bf: dif ? val('bf') : '', bt: dif ? val('bt') : '', bag: $('bag').checked, pic: $('pic').checked, note: val('note') };
  if (raw) return t;
  const same = my.find(x => live(x) && body(x) === body(t)), old = editing ? my.find(x => x.id === editing) : same;
  if (old) return { ...old, ...t, changed: body(old) !== body(t) };
  return { ...t, id: 'T' + rnd(), owner: '', created: today(), edited: '', changed: true };
}
function myList() {
  $('my').hidden = !my.length;
  const wait = new Set(box.get('queue', []).map(q => q.id));
  $('myl').replaceChildren(...my.map(t => h('div', { className: 'emp' }, h('span', {}, h('b', {}, t.names.join('، ')), h('br'), t.from + ' إلى ' + t.to + '، الذهاب ' + dm(t.go) + '، العودة ' + (t.back ? dm(t.back) : 'لاحقًا'), h('br'),
    h('small', {}, t.gone ? 'حذفه المدير' : t.cancelled ? 'ألغاه المدير' : (done(t) && !wait.has(t.id) ? 'محفوظ' : 'محفوظ في متصفحك، وبانتظار التسجيل عند المدير') + (t.edited ? '، عُدّل في ' + dm(t.edited) : ''))),
    ...(live(t) ? [h('button', { type: 'button', className: 'btn sm', 'aria-label': 'تعديل طلب ' + t.names[0] + ' إلى ' + t.to, onclick: () => rowEdit(t.id), 'data-id': t.id }, 'تعديل')] : [])))); marks();
}
/* زر الطلب: يحفظ مباشرة إذا تغيرت بياناته في النموذج، وإلا يفتحه للتعديل */
const dirty = id => { const t = my.find(x => x.id === id); return !!t && (editing === id || linked === id) && body(trip(true)) !== body(t); };
function marks() { document.querySelectorAll('#myl button').forEach(b => { const d = dirty(b.dataset.id); b.textContent = d ? 'حفظ التعديل' : 'تعديل'; b.classList.toggle('main', d); }); }
function rowEdit(id) { $('myo').textContent = ''; if (!dirty(id)) return startEdit(id); if (miss.length) { $('myo').textContent = 'يُرجى استكمال البيانات: ' + miss.join('، '); return; } editing = id; logTo('تم التعديل', 'myo'); }
function put(t) { sel.splice(0, 9e9, ...t.names); touchedFrom = true; ['from', 'to', 'bf', 'bt', 'note', 'go'].forEach(k => $(k).value = t[k]); $('bag').checked = t.bag; $('pic').checked = t.pic; $('oneway').checked = !!t.go && !t.back; $('other').checked = !!(t.bf || t.bt); $('back').disabled = false; $('back').value = t.back; $('q').value = ''; chips(); list(); draw(); }
function setEdit(t) { editing = t ? t.id : null; $('ed').hidden = $('save').hidden = !t; $('last').hidden = !!t || !last; if (t) $('edt').textContent = t.names.join('، ') + '، ' + t.from + ' إلى ' + t.to + '، ' + dm(t.go); }
function startEdit(id) { const t = my.find(x => x.id === id); setEdit(t); put(t); $('ed').scrollIntoView({ block: 'center' }); }
$('edx').onclick = () => { setEdit(null); linked = null; put({ names: [], from: S.settings.from, to: '', go: '', back: '', bf: '', bt: '', note: '', bag: false, pic: false }); };
function sync(L, owner) { my.forEach(t => { if (!done(t) || box.get('queue', []).some(q => q.id === t.id)) return; const n = (L || []).find(x => x.id === t.id); n ? Object.assign(t, n) : t.owner === owner && (t.gone = true); }); saveMy(); }

let busy = null;
function flush() { return busy ||= (async () => { let err; try { for (const t of box.get('queue', [])) {
  const drop = () => box.set('queue', box.get('queue', []).filter(x => x.id !== t.id || x.v !== t.v)), m = my.find(x => x.id === t.id);
  try { const r = await api(t.edit ? 'editTrip' : 'addTrip', { trip: t }); if (m) { m.synced = WHERE; m.owner = r.owner; } drop(); }
  catch (e) { err = e; if ([GONE, NOT_YOURS, CANCELLED].includes(e.message)) { drop(); if (m) { m.gone = e.message !== CANCELLED; m.cancelled = e.message === CANCELLED; } } if (e.net) break; }
} } finally { saveMy(); busy = null; } if (err) throw err; })(); }
async function log() {
  const t = trip(), ch = t.changed; delete t.changed; setEdit(null); linked = t.id; remember(t); marks();
  if (!ch && done(t)) return;
  const edit = done(t); if (ch && my.some(x => x.id === t.id)) t.edited = today();
  my = [t, ...my.filter(x => x.id !== t.id)]; saveMy();
  box.set('queue', [...box.get('queue', []).filter(x => x.id !== t.id), { ...t, edit, v: rnd() }]); myList();
  if (busy) await busy.catch(() => {}); await flush();
}
const logTo = (m, el = 'ok') => log().then(() => $(el).textContent = m + ' وحفظ الطلب في القائمة', e => $(el).textContent = [GONE, NOT_YOURS, CANCELLED].includes(e.message) ? e.message : m + '. الطلب محفوظ في متصفحك، وسيُسجل عند المدير تلقائيًا عند فتح الصفحة لاحقًا' + (e.net ? '' : ' (' + e.message + ')'));
$('wa').onclick = e => { if (miss.length) { e.preventDefault(); return; } logTo('تم فتح واتساب'); };
$('save').onclick = () => { if (miss.length) { $('ok').textContent = 'يُرجى استكمال البيانات الناقصة أولًا'; return; } logTo('تم التعديل'); };
$('copy').onclick = async () => { if (miss.length) { $('ok').textContent = 'يُرجى استكمال البيانات الناقصة أولًا'; return; }
  try { await navigator.clipboard.writeText(text); logTo('تم النسخ'); } catch { const r = document.createRange(); r.selectNodeContents($('msg')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); $('ok').textContent = 'النص محدد، يُرجى نسخه يدويًا'; logTo('النص محدد للنسخ اليدوي'); } };
$('q').oninput = e => { e.stopPropagation(); $('qerr').textContent = ''; list(); }; $('q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addName(); } };
$('add').onclick = addName; $('from').addEventListener('input', () => touchedFrom = true);
$('back').addEventListener('blur', draw); $('f').addEventListener('input', draw); $('f').addEventListener('change', draw); $('f').onsubmit = e => e.preventDefault();
apply(CLOUD ? box.get('cache', S) : localState());
ready = true; my.forEach(t => { delete t.key; if (t.synced === 'local') t.owner = 'local'; }); myList();
{ const q = box.get('queue', []); box.set('queue', [...q, ...my.filter(t => live(t) && !done(t) && !q.some(x => x.id === t.id)).map(t => ({ ...t, v: rnd() }))]); }
(async () => { if (box.get('queue', []).length) await flush().catch(() => {}); try { const st = await api('public', { mine: my.length > 0 }); if (CLOUD) apply(st); if (st.mine) sync(st.mine, st.owner); } catch (e) { $('mye').textContent = e.message; } })();
}
