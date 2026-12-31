{
const MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const FIELDS = { title: 'عنوان النموذج', subtitle: 'النص تحت العنوان', to: 'اسم المستلم في الرسالة', phone: 'رقم واتساب المستلم (بالصيغة الدولية)', intro: 'مقدمة الرسالة', closing: 'خاتمة الرسالة', tip: 'التنبيه أسفل النموذج', from: 'مدينة المغادرة الافتراضية', cities: 'قائمة المدن (بينها فاصلة)' };
let S = null, imp = [], cur = null, view = null, tt;
const ses = { get() { try { return sessionStorage.getItem('travel.p') || ''; } catch { return ''; } }, set(v) { try { v ? sessionStorage.setItem('travel.p', v) : sessionStorage.removeItem('travel.p'); } catch {} } };
let pass = ses.get();
const toast = (m, bad) => { $('toast').className = bad ? 'bad' : ''; $('toast').textContent = m; clearTimeout(tt); tt = setTimeout(() => $('toast').textContent = '', 4500); };
async function run(action, data, msg) { try { S = await api(action, { pass, ...data }); render(); if (msg) toast(msg); return true; } catch (e) { toast(e.message, true); return false; } }

/* الدخول */
function showLogin(m = '') { $('login').hidden = false; $('app').hidden = $('out').hidden = true; $('le').textContent = m; $('p1').focus(); }
async function enter(p) { S = await api('login', { pass: p }); pass = p; ses.set(p); $('login').hidden = true; $('app').hidden = $('out').hidden = false; $('warn').hidden = !!CLOUD; fillSettings(); render(); }
$('login').onsubmit = async e => { e.preventDefault(); const p = $('p1').value; if (!p) return $('le').textContent = 'اكتب كلمة المرور'; $('lb').disabled = true; $('le').textContent = ''; try { await enter(p); $('p1').value = ''; } catch (x) { $('le').textContent = x.message; } $('lb').disabled = false; };
$('tmpb').onclick = () => { tab('pwd'); $('c0').focus(); };
$('cfg').onclick = () => { const st = localState().settings, js = '// ملف إعدادات الموقع، أُنشئ من صفحة المدير\nwindow.FIREBASE = { apiKey: "", projectId: "" };\nwindow.SITE_SETTINGS = ' + JSON.stringify(st, null, 2) + ';\nwindow.SITE_PASS = "' + passHash() + '";\n', l = h('a', { href: URL.createObjectURL(new Blob([js], { type: 'text/javascript' })), download: 'config.js' }); document.body.append(l); l.click(); l.remove(); };
$('out').onclick = () => { ses.set(''); location.reload(); };
const tabs = [...document.querySelectorAll('[role=tab]')], tab = t => tabs.forEach(b => { b.setAttribute('aria-selected', b.dataset.t === t); $(b.dataset.t).hidden = b.dataset.t !== t; });
tabs.forEach(b => b.onclick = () => tab(b.dataset.t)); tab('rep');

/* الموظفون */
function employees() {
  $('ec').textContent = '(' + S.employees.length + ')'; const q = nameKey($('es').value), L = S.employees.filter(n => nameKey(n).includes(q));
  $('el').replaceChildren(...L.length ? L.map(n => h('div', { className: 'emp' }, h('span', {}, n), h('button', { className: 'btn sm', 'aria-label': 'تعديل ' + n, onclick() { const v = prompt('تعديل الاسم', n); if (v && cleanName(v) !== n) run('renameEmployee', { from: n, to: v }, 'تم تعديل الاسم'); } }, 'تعديل'), h('button', { className: 'btn sm red', 'aria-label': 'حذف ' + n, onclick() { if (confirm('حذف ' + n + ' من القائمة؟ رحلاته السابقة تبقى في السجل.')) run('removeEmployee', { name: n }, 'تم حذف الاسم من القائمة'); } }, 'حذف'))) : [h('p', { className: 'tip' }, S.employees.length ? 'لا توجد نتائج' : 'القائمة فارغة')]);
}
$('es').oninput = employees;
$('ef').onsubmit = async e => { e.preventDefault(); const n = cleanName($('en').value); if (!n) return toast('اكتب اسم الموظف', true); if (S.employees.some(x => nameKey(x) === nameKey(n))) return toast('الاسم موجود في القائمة', true); if (await run('addEmployees', { names: [n] }, 'تمت إضافة ' + n)) $('en').value = ''; };
$('fx').onchange = async e => { const f = e.target.files[0]; if (!f) return; $('im').hidden = true; try { imp = await XL.names(f); if (!imp.length) throw new Error('لم يُعثر على أسماء في الملف'); $('it').textContent = 'عدد الأسماء في الملف: ' + imp.length; $('ip').textContent = imp.slice(0, 6).join('، ') + (imp.length > 6 ? ' …' : ''); $('im').hidden = false; } catch (x) { toast(x.message, true); } e.target.value = ''; };
const closeImp = () => { $('im').hidden = true; imp = []; }; $('ic').onclick = closeImp;
$('ia').onclick = async () => { if (await run('addEmployees', { names: imp }, 'تم تحديث القائمة')) closeImp(); };
$('ir').onclick = async () => { if (confirm('استبدال القائمة الحالية (' + S.employees.length + ') بقائمة الملف (' + imp.length + ')؟') && await run('replaceEmployees', { names: imp }, 'تم استبدال القائمة')) closeImp(); };
$('ca').onclick = () => S.employees.length && confirm('حذف كل أسماء القائمة (' + S.employees.length + ')؟ سجل الرحلات يبقى كما هو. لا يمكن التراجع.') && run('clearEmployees', {}, 'تم حذف القائمة');
$('tpl').onclick = () => XL.write([{ name: 'الموظفون', widths: [40], rows: [['اسم الموظف'], ...S.employees.map(n => [n])] }], 'قائمة الموظفين.xlsx');

/* التقارير */
const opts = (el, L, v) => { el.replaceChildren(...L.map(([k, t]) => h('option', { value: k }, t))); if (L.some(x => x[0] === v)) el.value = v; };
const back = t => t.back ? dm(t.back) : 'لاحقًا', bRoute = t => t.bf || t.bt ? 'العودة' + (t.bf ? ' من ' + t.bf : '') + (t.bt ? ' إلى ' + t.bt : '') : '', notes = t => [bRoute(t), t.note].filter(Boolean).join(' - ');
const boxes = () => [...document.querySelectorAll('.sel')], ids = () => boxes().filter(b => b.checked).map(b => b.value);
function marks() { const n = ids().length; $('bulk').hidden = !n; $('bn').textContent = 'المحدد: ' + n; }
$('ba').onchange = () => { boxes().forEach(b => b.checked = $('ba').checked); marks(); };
$('bd').onclick = () => { const l = ids(); if (confirm('حذف الرحلات المحددة (' + l.length + ') نهائيًا من السجل؟ لا يمكن التراجع.')) run('deleteTrips', { ids: l }, 'تم حذف الرحلات المحددة'); };
$('bc').onclick = async () => { for (const id of ids()) if (!await run('saveTrip', { trip: { ...S.trips.find(t => t.id === id), cancelled: true } })) return; toast('تم إلغاء الرحلات المحددة'); };
function report() {
  const now = today(), ys = new Set([now.slice(0, 4), ...S.trips.map(t => t.go.slice(0, 4))]), nm = new Map(S.employees.concat(...S.trips.map(t => t.names)).map(n => [nameKey(n), n]));
  opts($('rm'), [['', 'السجل كامل'], ...MON.map((m, i) => [String(i + 1).padStart(2, '0'), i + 1 + ' - ' + m])], view ? $('rm').value : now.slice(5, 7));
  opts($('ry'), [...ys].sort().reverse().map(y => [y, y]), view ? $('ry').value : now.slice(0, 4)); opts($('rn'), [['', 'الكل'], ...nm], $('rn').value);
  const m = $('rm').value, y = $('ry').value, who = $('rn').value; $('ry').disabled = !m;
  const L = S.trips.filter(t => (!m || t.go.startsWith(y + '-' + m)) && (!who || t.names.some(n => nameKey(n) === who)) && ($('rx').checked || !t.cancelled)).sort((a, b) => a.go < b.go ? -1 : 1), A = L.filter(t => !t.cancelled), per = new Map();
  A.forEach(t => t.names.forEach(n => { const k = nameKey(n); if (who && k !== who) return; const o = per.get(k) || { n: nm.get(k), c: 0, to: new Set() }; o.c++; o.to.add(t.to); per.set(k, o); }));
  const P = [...per.values()].sort((a, b) => b.c - a.c), title = (m ? 'تقرير رحلات شهر ' + MON[m - 1] + ' ' + y : 'سجل الرحلات كامل') + (who ? ' - ' + nm.get(who) : '');
  view = { L, P, title }; $('rt').textContent = title; $('n1').textContent = A.length; $('n2').textContent = P.length; $('n3').textContent = A.filter(t => t.bag).length;
  const td = (x, c = '') => h('td', { className: c }, x);
  $('rb').replaceChildren(...L.map(t => h('tr', { className: t.cancelled ? 'x' : '' }, h('td', { className: 'np' }, h('input', { type: 'checkbox', className: 'sel', value: t.id, 'aria-label': 'تحديد رحلة ' + t.names[0], onchange: marks })), h('td', {}, t.names.join('، '), ...(t.edited ? [h('br'), h('small', {}, 'عدّله مقدم الطلب في ' + dm(t.edited))] : [])), td(t.from), td(t.to), td(dm(t.go), 'nw'), td(back(t), 'nw'), td(t.back ? daysTxt(days(t.go, t.back)) : '', 'nw'), td(t.bag ? 'نعم' : 'لا'), td(notes(t)), h('td', { className: 'np' }, h('button', { className: 'btn sm', onclick: () => edit(t) }, 'تعديل')))));
  $('ba').checked = false; marks(); $('re').textContent = L.length ? '' : 'لا توجد رحلات في هذه الفترة'; $('rp').replaceChildren(...P.map(o => h('tr', {}, td(o.n), td(String(o.c)), td([...o.to].join('، ')))));
}
['rm', 'ry', 'rn', 'rx'].forEach(i => $(i).onchange = report); $('ref').onclick = () => run('login', {}, 'تم التحديث'); $('pr').onclick = () => { const t = document.title; document.title = view.title; print(); document.title = t; };
/* ورقة التقرير: تُبنى عند الطباعة أو الحفظ PDF */
const bgSvg = '<svg viewBox="0 0 297 210" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><rect width="297" height="210" fill="#fbf7f2"/><path d="M0 178q55-26 112-9t105-8 80 5v44H0z" fill="#f4e7d8"/><path d="M0 194q70-20 140-6t157-8v30H0z" fill="#ecd8c2"/><rect width="297" height="5" fill="#7b4f34"/><rect y="5" width="297" height="1.4" fill="#e0893f"/><path d="M283 203H22" fill="none" stroke="#7b4f34" stroke-width=".5" stroke-dasharray="2 2"/><circle cx="283" cy="203" r="1.3" fill="#7b4f34"/><path fill="#7b4f34" d="M19.4 199.2h-0.8l-2 3.2H14.4a0.6 0.6 0 0 0 0 1.2H16.6l2 3.2h0.8l-1 -3.2H20.6l0.6 0.8H21.8l-0.4 -1.4l0.4 -1.4h-0.6L20.6 202.4h-2.2z"/></svg>';
function paper() {
  if (!view) return; const tb = (H, R) => h('table', {}, h('thead', {}, h('tr', {}, H.map(x => h('th', {}, x)))), h('tbody', {}, R.map(r => h('tr', { className: r.x ? 'x' : '' }, r.map(x => h('td', {}, String(x))))))), num = i => h('div', {}, h('b', {}, $(i).textContent), $(i).nextSibling.textContent), bg = h('div', { className: 'bg' }); bg.innerHTML = bgSvg;
  const R = view.L.map((t, i) => Object.assign([i + 1, t.names.join('، '), t.from, t.to, dm(t.go), back(t), t.back ? daysTxt(days(t.go, t.back)) : '', t.bag ? 'نعم' : 'لا', [t.cancelled ? 'ملغاة' : '', notes(t)].filter(Boolean).join(' - ')], { x: t.cancelled }));
  $('paper').replaceChildren(bg, h('table', { className: 'lay' }, h('thead', {}, h('tr', {}, h('td'))), h('tfoot', {}, h('tr', {}, h('td'))), h('tbody', {}, h('tr', {}, h('td', {},
    h('div', { className: 'ph' }, h('div', {}, h('h1', {}, view.title), h('p', {}, 'تاريخ إصدار التقرير: ' + dm(today()))), h('img', { src: 'icon.svg', alt: '' })), h('div', { className: 'nums' }, num('n1'), num('n2'), num('n3')),
    h('h2', {}, 'الرحلات'), R.length ? tb(['م', 'المسافرون', 'من', 'إلى', 'الذهاب', 'العودة', 'المدة', 'شنطة شحن', 'ملاحظات'], R) : h('p', {}, 'لا توجد رحلات في هذه الفترة'),
    ...(view.P.length ? [h('h2', {}, 'عدد الرحلات لكل موظف'), tb(['الموظف', 'عدد الرحلات', 'الوجهات'], view.P.map(o => [o.n, o.c, [...o.to].join('، ')]))] : []))))));
}
addEventListener('beforeprint', paper);
$('xl').onclick = () => XL.write([{ name: 'الرحلات', widths: [6, 42, 16, 16, 14, 14, 10, 12, 36, 12, 14], rows: [['م', 'المسافرون', 'من', 'إلى', 'الذهاب', 'العودة', 'الأيام', 'شنطة شحن', 'ملاحظات', 'الحالة', 'تاريخ الطلب'], ...view.L.map((t, i) => [i + 1, t.names.join('، '), t.from, t.to, dm(t.go), back(t), t.back ? days(t.go, t.back) : '', t.bag ? 'نعم' : 'لا', notes(t), t.cancelled ? 'ملغاة' : 'قائمة', dm(t.created)])] }, { name: 'حسب الموظف', widths: [36, 14, 46], rows: [['الموظف', 'عدد الرحلات', 'الوجهات'], ...view.P.map(o => [o.n, o.c, [...o.to].join('، ')])] }], view.title + '.xlsx');

/* تعديل رحلة */
const T = ['from', 'to', 'go', 'back', 'bf', 'bt', 'note'];
$('nt').onclick = () => edit({ id: 'M' + Date.now().toString(36), created: today(), names: [], from: S.settings.from, to: '', go: '', back: '', bf: '', bt: '', note: '', bag: false, pic: false, cancelled: false }, true);
function edit(t, isNew) { cur = t; $('dt').textContent = isNew ? 'إضافة رحلة' : 'تعديل الرحلة'; $('dd').hidden = !!isNew; T.forEach(k => $('d_' + k).value = t[k]); $('d_names').value = t.names.join('\n'); $('d_bag').checked = t.bag; $('d_cancelled').checked = t.cancelled; $('d_back').min = t.go; $('de').textContent = ''; $('dlg').showModal(); }
$('d_go').onchange = () => { $('d_back').min = $('d_go').value; if ($('d_back').value && $('d_back').value < $('d_go').value) $('d_back').value = ''; };
$('tf').onsubmit = async e => { e.preventDefault(); const t = { ...cur, names: $('d_names').value.split(/\n+/), bag: $('d_bag').checked, cancelled: $('d_cancelled').checked }; T.forEach(k => t[k] = $('d_' + k).value); try { S = await api('saveTrip', { pass, trip: t }); $('dlg').close(); render(); toast('تم الحفظ'); } catch (x) { $('de').textContent = x.message; } };
$('dx').onclick = () => $('dlg').close(); $('dd').onclick = async () => { if (confirm('حذف هذه الرحلة نهائيًا من السجل؟ لا يمكن التراجع.') && await run('deleteTrips', { ids: [cur.id] }, 'تم حذف الرحلة')) $('dlg').close(); };

/* الإعدادات */
function fillSettings() { $('sf').replaceChildren(...Object.entries(FIELDS).map(([k, l]) => { const long = ['subtitle', 'intro', 'tip', 'cities'].includes(k); return h('label', { className: 'f' }, l, h(long ? 'textarea' : 'input', { id: 's_' + k, value: S.settings[k], ...(long ? { rows: 2 } : {}), ...(k === 'phone' ? { inputMode: 'numeric', dir: 'ltr' } : {}) })); })); }
$('set').onsubmit = async e => { e.preventDefault(); const s = {}; for (const k in FIELDS) s[k] = $('s_' + k).value; if (await run('saveSettings', { settings: s }, 'تم حفظ الإعدادات')) fillSettings(); };
$('pwd').onsubmit = async e => { e.preventDefault(); const n = $('c1').value; if (n !== $('c2').value) return toast('كلمتا المرور غير متطابقتين', true); try { await api('changePass', { pass: $('c0').value, newPass: n }); pass = n; ses.set(n); $('pwd').reset(); S.temp = false; $('tmp').hidden = true; toast('تم تغيير كلمة المرور'); } catch (x) { toast(x.message, true); } };
function render() { $('tmp').hidden = !S.temp; employees(); report(); }
if (pass) enter(pass).catch(e => showLogin(e.message)); else showLogin();
}
