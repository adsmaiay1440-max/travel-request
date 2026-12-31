/* منطق البيانات المشترك بين Firebase والحفظ على الجهاز */
var DEFAULTS = {
  title: 'نموذج طلب سفر',
  subtitle: 'يُرجى تعبئة البيانات التالية، ثم إرسال الطلب إلى المهندس أحمد الربع عبر واتساب.',
  to: 'سعادة المهندس/ أحمد الربع', phone: '966597434313',
  intro: 'نأمل التكرم بالموافقة على حجز طيران وفق البيانات التالية:',
  closing: 'وتقبلوا خالص التحية والتقدير.',
  tip: 'في حال السفر لأول مرة ضمن المشروع أو تجديد الهوية، يُرجى إرسال صورة الهوية في محادثة واتساب الخاصة.',
  from: 'الرياض', cities: 'الرياض، جدة، الطائف، الدمام، المدينة المنورة، أبها، تبوك، جازان، نجران، حائل، القصيم'
};
var GONE = 'حذف المدير هذا الطلب، ولا يمكن تعديله', NOT_YOURS = 'التعديل متاح لمقدم الطلب والمدير فقط', CANCELLED = 'ألغى المدير هذا الطلب، ولا يمكن تعديله';
function cleanName(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, 80); }
function nameKey(x) { return cleanName(x).replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase(); }
function core(st, action, d) {
  var fail = function (m) { throw new Error(m); };
  var has = function (n) { return st.employees.some(function (e) { return nameKey(e) === nameKey(n); }); };
  var add = function (l) { (l || []).slice(0, 2000).forEach(function (n) { n = cleanName(n); if (n && !has(n)) st.employees.push(n); }); };
  var trip = function (t) {
    var s = function (k, n) { return String(t[k] == null ? '' : t[k]).trim().slice(0, n || 60); }, ok = /^\d{4}-\d\d-\d\d$/;
    var r = { id: s('id'), created: s('created'), names: (t.names || []).map(cleanName).filter(Boolean).slice(0, 50), from: s('from'), to: s('to'), go: s('go'), back: s('back'), bf: s('bf'), bt: s('bt'), bag: !!t.bag, pic: !!t.pic, note: s('note', 500), cancelled: !!t.cancelled, owner: s('owner', 128), edited: s('edited') };
    if (!r.id || !r.names.length || !r.from || !r.to) fail('بيانات الرحلة ناقصة');
    if (!ok.test(r.go) || (r.back && !ok.test(r.back))) fail('التاريخ غير صحيح');
    if (r.back && r.back < r.go) fail('تاريخ العودة يسبق تاريخ الذهاب');
    return r;
  };
  var at = function (id) { for (var i = 0; i < st.trips.length; i++) if (st.trips[i].id === id) return i; return -1; };
  var i, t, n;
  switch (action) {
    case 'public': case 'login': break;
    case 'addTrip': t = trip(d.trip); t.cancelled = false; i = at(t.id); if (i < 0) st.trips.push(t); else if (!t.owner || st.trips[i].owner !== t.owner) fail(NOT_YOURS); else if (!st.trips[i].cancelled) st.trips[i] = t; break;
    case 'editTrip': t = trip(d.trip); i = at(t.id); if (i < 0) fail(GONE); if (!t.owner || st.trips[i].owner !== t.owner) fail(NOT_YOURS); if (st.trips[i].cancelled) fail(CANCELLED);
      t.created = st.trips[i].created; t.cancelled = false; st.trips[i] = t; break;
    case 'addEmployees': add(d.names); break;
    case 'replaceEmployees': if (!d.names || !d.names.length) fail('القائمة فارغة'); st.employees = []; add(d.names); break;
    case 'renameEmployee': n = cleanName(d.to); if (!n) fail('اكتب الاسم'); if (nameKey(n) !== nameKey(d.from) && has(n)) fail('الاسم موجود في القائمة'); st.employees = st.employees.map(function (e) { return e === d.from ? n : e; }); break;
    case 'removeEmployee': st.employees = st.employees.filter(function (e) { return e !== d.name; }); break;
    case 'saveSettings': for (var k in DEFAULTS) if (d.settings && k in d.settings) st.settings[k] = String(d.settings[k]).trim().slice(0, 600);
      st.settings.phone = st.settings.phone.replace(/\D/g, ''); if (!/^\d{10,15}$/.test(st.settings.phone)) fail('رقم الواتساب غير صحيح، يُكتب بالصيغة الدولية مثل 9665xxxxxxxx'); break;
    case 'saveTrip': t = trip(d.trip); i = at(t.id); if (i < 0) st.trips.push(t); else { t.owner = st.trips[i].owner; st.trips[i] = t; } break;
    case 'deleteTrips': st.trips = st.trips.filter(function (x) { return (d.ids || []).indexOf(x.id) < 0; }); break;
    case 'clearEmployees': st.employees = []; break;
    default: fail('طلب غير معروف');
  }
  return st;
}
var PUBLIC_ACTIONS = ['public', 'addTrip', 'editTrip'];
