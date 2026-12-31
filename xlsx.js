/* قراءة وكتابة ملفات Excel بدون مكتبات خارجية */
const XL = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder(), T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
  function zip(files) {
    const out = [], cen = []; let off = 0;
    for (const [n, t] of Object.entries(files)) {
      const nm = enc.encode(n), d = enc.encode(t), c = crc(d), head = (sig, extra) => { const v = new DataView(new ArrayBuffer(sig)); return [v, extra]; };
      const [l] = head(30), [z] = head(46);
      l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x800, true); l.setUint16(12, 0x5a21, true); l.setUint32(14, c, true); l.setUint32(18, d.length, true); l.setUint32(22, d.length, true); l.setUint16(26, nm.length, true);
      z.setUint32(0, 0x02014b50, true); z.setUint16(4, 20, true); z.setUint16(6, 20, true); z.setUint16(8, 0x800, true); z.setUint16(14, 0x5a21, true); z.setUint32(16, c, true); z.setUint32(20, d.length, true); z.setUint32(24, d.length, true); z.setUint16(28, nm.length, true); z.setUint32(42, off, true);
      out.push(l.buffer, nm, d); cen.push(z.buffer, nm); off += 30 + nm.length + d.length;
    }
    const n = Object.keys(files).length, size = cen.reduce((a, x) => a + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
    return new Blob([...out, ...cen, e.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const esc = s => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const col = i => (i > 25 ? String.fromCharCode(64 + (i / 26 | 0)) : '') + String.fromCharCode(65 + i % 26), X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/';
  /* sheets: [{name, widths, rows}] والصف الأول عناوين */
  function write(sheets, file) {
    const f = { '[Content_Types].xml': `${X}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
      '_rels/.rels': `${X}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `${X}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': `${X}<Relationships xmlns="${P}relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': `${X}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF7B4F34"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFD9CABB"/></left><right style="thin"><color rgb="FFD9CABB"/></right><top style="thin"><color rgb="FFD9CABB"/></top><bottom style="thin"><color rgb="FFD9CABB"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf xfId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` };
    sheets.forEach((s, i) => f[`xl/worksheets/sheet${i + 1}.xml`] = `${X}<worksheet xmlns="${M}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${s.rows.map((r, y) => `<row r="${y + 1}">${r.map((v, c) => { const a = `r="${col(c)}${y + 1}" s="${y ? 2 : 1}"`; return typeof v === 'number' ? `<c ${a}><v>${v}</v></c>` : `<c ${a} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`; }).join('')}</row>`).join('')}</sheetData><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`);
    const a = h('a', { href: URL.createObjectURL(zip(f)), download: file }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function unzip(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw 0;
    const m = {}; let p = v.getUint32(e + 16, true);
    for (let n = v.getUint16(e + 10, true); n--;) { const me = v.getUint16(p + 10, true), sz = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), lo = v.getUint32(p + 42, true); m[dec.decode(u.subarray(p + 46, p + 46 + nl))] = [me, sz, lo]; p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
    return async n => { if (!m[n]) return null; const [me, sz, lo] = m[n], s = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), b = new Blob([u.subarray(s, s + sz)]); return new DOMParser().parseFromString(await (me ? new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))) : b).text(), 'text/xml'); };
  }
  const all = (d, t) => [...d.getElementsByTagNameNS('*', t)], txt = e => all(e, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  async function rows(file) {
    if (/\.(csv|txt)$/i.test(file.name)) return (await file.text()).replace(/^\ufeff/, '').split(/\r?\n/).map(l => l.split(/[,;\t]/).map(x => x.replace(/^"|"$/g, '').trim()));
    if (/\.xls$/i.test(file.name)) throw new Error('صيغة xls القديمة غير مدعومة، يُرجى حفظ الملف بصيغة xlsx');
    try {
      const get = await unzip(await file.arrayBuffer()), ss = await get('xl/sharedStrings.xml'), S = ss ? all(ss, 'si').map(txt) : [], id = all(await get('xl/workbook.xml'), 'sheet')[0].getAttributeNS(R, 'id'), rel = all(await get('xl/_rels/workbook.xml.rels'), 'Relationship').find(r => r.getAttribute('Id') === id).getAttribute('Target');
      return all(await get(rel[0] === '/' ? rel.slice(1) : 'xl/' + rel), 'row').map(r => { const o = []; all(r, 'c').forEach((c, i) => { const ref = (c.getAttribute('r') || '').replace(/\d/g, ''), k = ref ? [...ref].reduce((a, x) => a * 26 + x.charCodeAt() - 64, 0) - 1 : i, t = c.getAttribute('t'), w = all(c, 'v')[0]?.textContent ?? ''; o[k] = t === 's' ? S[+w] ?? '' : t === 'inlineStr' ? txt(c) : w; }); return Array.from(o, x => x ?? ''); });
    } catch { throw new Error('تعذرت قراءة الملف، يُرجى التأكد أنه ملف Excel بصيغة xlsx'); }
  }
  /* عمود الأسماء: العمود الذي عنوانه يحتوي "اسم"، وإلا أول عمود نصي */
  async function names(file) {
    const L = await rows(file); let y = -1, c = -1;
    for (let i = 0; i < Math.min(L.length, 15) && c < 0; i++) { c = L[i].findIndex(x => /^(ال)?(اسم|أسم|إسم)|أسماء|الاسماء|name/i.test(x.trim())); if (c >= 0) y = i; }
    const word = x => /[\p{L}]{2}/u.test(x || ''); if (c < 0) c = (L.find(r => r.some(word)) || []).findIndex(word);
    const seen = new Set(); return L.slice(y + 1).map(r => cleanName(r[c])).filter(n => word(n) && !seen.has(nameKey(n)) && seen.add(nameKey(n)));
  }
  return { write, names };
})();
