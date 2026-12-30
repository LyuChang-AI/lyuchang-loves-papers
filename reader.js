/* The paper: rendering, text, selection, highlights, figure boxes, find, contents, citations. */
pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
const KINDS = { idea: '核心观点', method: '方法', result: '结果', limit: '局限' };
const CSS = 96 / 72;
let R = null; // the open paper
const pdfEl = $('pdf');

/* ---------- opening ---------- */
async function loadPdf(buf) {
  const task = pdfjsLib.getDocument({ data: buf.slice(0), isEvalSupported: false, cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/', cMapPacked: true });
  return task.promise;
}
async function openDoc(doc, paper) {
  closeDoc();
  const r = R = { doc, paper, pages: [], scale: 1, marks: new Map(), ai: new Map(), turns: [], refs: [], page: 1, live: new Set() };
  pdfEl.replaceChildren(); pdfEl.scrollTop = 0;
  $('paperTitle').textContent = $('paperTitle').title = paper.title; $('pageCount').textContent = '/ ' + doc.numPages;
  const proxies = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)));
  if (R !== r) return;
  const wide = proxies.map(x => x.getViewport({ scale: CSS }).width), usual = [...wide].sort((a, b) => a - b)[wide.length >> 1];
  r.pages = proxies.map((proxy, i) => {
    const u = CSS * usual / wide[i], v = proxy.getViewport({ scale: u }); // pages of another paper size are drawn at the usual width
    const node = el('div', { className: 'page' }); node.dataset.n = i + 1;
    node.append(el('div', { className: 'wait', textContent: `第 ${i + 1} 页` }));
    return { n: i + 1, proxy, u, w: v.width, h: v.height, node, on: false };
  });
  const z = +pref.get('zoom', 0); r.fit = !z; r.scale = z || fitScale();
  layout(); pdfEl.append(...r.pages.map(p => p.node));
  r.io = new IntersectionObserver(es => es.forEach(e => { const p = r.pages[e.target.dataset.n - 1]; e.isIntersecting ? draw(p) : wipe(p); }), { root: pdfEl, rootMargin: '900px 0px' });
  r.pages.forEach(p => r.io.observe(p.node));
  if (paper.page > 1) goPage(paper.page);
  setPage(paper.page || 1);
  r.textReady = (async () => { for (const p of r.pages) { await readText(p); if (R !== r) return; } r.refs = findRefs(r); r.chars = r.pages.reduce((a, p) => a + p.norm.length, 0); })();
  doc.getOutline().then(o => { if (R === r) { r.outline = o; $('tocBtn').hidden = !o?.length; } }).catch(() => {});
}
function closeDoc() { if (!R) return; R.io?.disconnect(); R.pages.forEach(wipe); R.doc.destroy(); R = null; $('tocBtn').hidden = true; hidePop(); closeFind(); snipMode(false); }

const trGrow = () => window.Lay?.grow() ?? 1, least = () => trGrow() > 1 ? .1 : .3; // how many times larger the translation is than the original beside it
const fitScale = () => { const w = Math.max(...R.pages.map(p => p.w)); return Math.max(least(), Math.min(2.2, (pdfEl.clientWidth - (innerWidth < 860 ? 18 : 32) - (pdfEl.classList.contains('side') ? 14 : 0)) / (pdfEl.classList.contains('side') ? 1 + trGrow() : 1) / w)); };
function layout() {
  for (const p of R.pages) { p.node.style.width = p.w * R.scale + 'px'; p.node.style.height = p.h * R.scale + 'px'; p.node.style.setProperty('--scale-factor', R.scale * p.u); }
  $('zoomFit').textContent = Math.round(R.scale * trGrow() * 100) + '%';
}
function zoom(s) {
  if (!R) return;
  const p = R.pages[R.page - 1], frac = (pdfEl.scrollTop - p.node.offsetTop) / p.node.offsetHeight;
  R.fit = !s; R.scale = s ? Math.max(least(), Math.min(4, s)) : fitScale(); pref.set('zoom', s ? R.scale : 0);
  const shown = R.pages.filter(q => q.on); shown.forEach(wipe); layout();
  pdfEl.scrollTop = p.node.offsetTop + frac * p.node.offsetHeight; hidePop();
  R.io.disconnect(); R.pages.forEach(q => R.io.observe(q.node));
}

/* ---------- drawing pages ---------- */
async function draw(p) {
  if (p.on) return; p.on = true; const r = R, turn = p.turn = {};
  const v = p.proxy.getViewport({ scale: R.scale * p.u }), dpr = Math.min(Math.min(2, devicePixelRatio || 1) * trGrow(), Math.sqrt(14e6 / (v.width * v.height)));
  const c = el('canvas', { width: Math.round(v.width * dpr), height: Math.round(v.height * dpr) });
  const marks = el('div', { className: 'marks' }), finds = el('div', { className: 'finds' }), text = el('div', { className: 'textLayer', lang: 'en' /* keeps the measured and the laid-out fallback font the same on a Chinese page */ });
  try {
    p.task = p.proxy.render({ canvasContext: c.getContext('2d'), viewport: v, transform: [dpr, 0, 0, dpr, 0, 0] });
    await p.task.promise; await readText(p);
    if (p.turn !== turn || R !== r) return;
    p.divs = []; p.node.replaceChildren(c, marks, finds, text);
    await pdfjsLib.renderTextLayer({ textContentSource: p.content, container: text, viewport: v, textDivs: p.divs }).promise;
    if (p.turn !== turn || R !== r) return;
    p.divs.forEach((d, i) => d.dataset.i = i);
    text.append(el('div', { className: 'endOfContent' }));
    p.ready = true; paintMarks(p); paintFinds(p);
  } catch (e) { if (e?.name !== 'RenderingCancelledException') { console.warn(e); p.node.replaceChildren(el('div', { className: 'wait', textContent: `第 ${p.n} 页无法显示` })); } }
}
function wipe(p) {
  if (!p.on) return; p.on = p.ready = false; p.turn = null; p.divs = null; try { p.task?.cancel(); } catch {}
  p.node.replaceChildren(el('div', { className: 'wait', textContent: `第 ${p.n} 页` }));
}
const shown = p => new Promise(ok => { let n = 0; (function wait() { p.ready || n++ > 120 ? ok(p.ready) : setTimeout(wait, 50); })(); });

/* ---------- text, and a letters-and-digits index used to find quotes whatever the line breaks ---------- */
const letters = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
function readText(p) {
  return p.reading ??= p.proxy.getTextContent().then(content => {
    p.content = content; p.norm = ''; p.map = []; let out = '';
    content.items.forEach((it, i) => {
      for (let c = 0; c < it.str.length; c++) { let ch = it.str[c]; const cp = it.str.codePointAt(c); if (cp > 0xffff) ch = String.fromCodePoint(cp); for (const l of letters(ch)) { p.norm += l; p.map.push([i, c]); } if (cp > 0xffff) c++; }
      out += it.str + (it.hasEOL ? '\n' : '');
    });
    p.text = out;
  });
}
function rectsAt(p, from, to) { // index positions -> boxes, as fractions of the page
  if (!p.ready) return [];
  const boxes = [], base = p.node.getBoundingClientRect(); let i = from;
  while (i < to) {
    const item = p.map[i][0]; let j = i; while (j + 1 < to && p.map[j + 1][0] === item) j++;
    const t = p.divs[item]?.firstChild;
    if (t) { const g = document.createRange(); g.setStart(t, p.map[i][1]); g.setEnd(t, Math.min(t.length, p.map[j][1] + 1)); boxes.push(g.getBoundingClientRect()); }
    i = j + 1;
  }
  return join(boxes, base, p.n);
}
function join(boxes, base, n) {
  const out = [];
  for (const b of boxes) {
    if (b.width < 1 || b.height < 2) continue;
    const q = { p: n, x: (b.left - base.left) / base.width, y: (b.top - base.top) / base.height, w: b.width / base.width, h: b.height / base.height }, l = out.at(-1);
    const gap = l && (q.x - l.x - l.w) * base.width;
    if (l && Math.abs(l.y - q.y) < l.h * .5 && gap > -b.height && gap < b.height * 1.1) { const right = Math.max(l.x + l.w, q.x + q.w), y = Math.min(l.y, q.y); l.h = Math.max(l.y + l.h, q.y + q.h) - y; l.y = y; l.w = right - l.x; }
    else out.push(q);
  }
  return out;
}
function locate(quote, n) { // a quote -> {page, from, to}; tolerates a changed middle
  const q = letters(quote); if (q.length < 8) return null;
  const order = [R.pages[n - 1], R.pages[n], R.pages[n - 2], ...R.pages].filter(Boolean);
  for (const p of order) { const i = p.norm?.indexOf(q) ?? -1; if (i >= 0) return { n: p.n, from: i, to: i + q.length }; }
  if (q.length > 50) for (const p of order.slice(0, 3)) {
    const a = p.norm?.indexOf(q.slice(0, 24)) ?? -1, z = a < 0 ? -1 : p.norm.indexOf(q.slice(-24), a);
    if (z > 0 && z - a < q.length * 1.4) return { n: p.n, from: a, to: z + 24 };
  }
  return null;
}
const paperText = () => { const n = R.refs.map(r => r.page), a = Math.min(...n), z = Math.max(...n); return R.pages.map(p => `=== Page ${p.n} ===\n${p.n > a && p.n < z ? '[reference list, left out]' : p.text}`).join('\n'); };

/* ---------- moving around ---------- */
function setPage(n) { if (!R) return; const changed = R.page !== n; R.page = n; if (document.activeElement !== $('pageNo')) $('pageNo').value = n; if (changed) document.dispatchEvent(new Event('pagechange')); }
function goPage(n, frac = 0) { if (!R) return; n = Math.max(1, Math.min(R.pages.length, n | 0)); const p = R.pages[n - 1].node; pdfEl.scrollTop = p.offsetTop - 14 + frac * p.offsetHeight - (frac ? pdfEl.clientHeight * .3 : 0); }
let scrollT;
pdfEl.addEventListener('scroll', () => {
  if (!R) return; const mid = pdfEl.scrollTop + pdfEl.clientHeight * .4; let n = 1;
  for (const p of R.pages) if (p.node.offsetTop <= mid) n = p.n; else break;
  setPage(n); if (!$('pop').hidden && $('pop').dataset.stay !== '1') hidePop();
  clearTimeout(scrollT); scrollT = setTimeout(() => { if (R && R.paper.page !== R.page) { R.paper.page = R.page; R.paper.opened = Date.now(); Store.set('', R.paper.id, R.paper); } }, 1500);
}, { passive: true });
$('pageNo').onchange = e => goPage(+e.target.value || 1);
$('pageNo').onfocus = e => e.target.select();
$('zoomIn').onclick = () => zoom(R.scale * 1.15); $('zoomOut').onclick = () => zoom(R.scale / 1.15); $('zoomFit').onclick = () => zoom(0);
let lastW = 0; const stageRO = new ResizeObserver(() => { const w = pdfEl.clientWidth; if (R?.fit && R.pages.length && w && Math.abs(w - lastW) > 3) { lastW = w; clearTimeout(stageRO.t); stageRO.t = setTimeout(() => R?.fit && zoom(0), 120); } }); stageRO.observe(pdfEl);

/* ---------- pop-over ---------- */
function showPop(nodes, at, { stay = false } = {}) {
  const pop = $('pop'); pop.replaceChildren(...nodes); pop.hidden = false; pop.dataset.stay = stay ? 1 : 0;
  const w = pop.offsetWidth, h = pop.offsetHeight, below = at.bottom + 8 + h < innerHeight;
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, (at.left + at.right) / 2 - w / 2)) + 'px';
  pop.style.top = Math.max(8, below ? at.bottom + 8 : Math.min(innerHeight - h - 8, at.top - h - 8)) + 'px';
}
function hidePop() { $('pop').hidden = true; document.querySelectorAll('.marks .sel').forEach(n => n.classList.remove('sel')); document.querySelector('.box')?.remove(); }
document.addEventListener('pointerdown', e => { if (!e.target.closest('#pop')) hidePop(); });
const btn = (label, fn, cls = '', title = '') => el('button', { type: 'button', textContent: label, onclick: fn, className: cls, title });
const swatches = (now, fn) => Object.entries(KINDS).map(([k, name]) => { const b = btn('', () => fn(k), 'sw', name); b.dataset.k = k; b.ariaLabel = '标为' + name; b.ariaPressed = now === k; return b; });

/* ---------- selecting text ---------- */
function readSelection() {
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null;
  const g = s.getRangeAt(0), root = g.commonAncestorContainer; if (!pdfEl.contains(root)) return null;
  const rects = []; let first = 0;
  for (const p of R.pages) {
    if (!p.ready || !g.intersectsNode(p.node)) continue;
    const boxes = [], w = document.createTreeWalker(p.node.querySelector('.textLayer'), NodeFilter.SHOW_TEXT);
    for (let t; t = w.nextNode();) { if (!g.intersectsNode(t)) continue; const q = document.createRange(); q.setStart(t, t === g.startContainer ? g.startOffset : 0); q.setEnd(t, t === g.endContainer ? g.endOffset : t.length); if (!q.collapsed) boxes.push(q.getBoundingClientRect()); }
    const found = join(boxes, p.node.getBoundingClientRect(), p.n); if (found.length) { first ||= p.n; rects.push(...found); }
  }
  const text = s.toString().replace(/(\p{L})-\s*\n\s*(?=\p{Ll})/gu, '$1').replace(/\s+/g, ' ').trim();
  return text && rects.length ? { text, rects, page: first } : null;
}
function selectionPop() {
  const sel = readSelection(); if (!sel) return;
  const last = sel.rects.at(-1), b = R.pages[last.p - 1].node.getBoundingClientRect(), f = sel.rects[0].p === last.p ? sel.rects[0] : last;
  const at = { left: b.left + last.x * b.width, right: b.left + (last.x + last.w) * b.width, top: b.top + f.y * b.height, bottom: b.top + (last.y + last.h) * b.height };
  const done = fn => () => { hidePop(); getSelection().removeAllRanges(); fn(); };
  showPop([el('div', { className: 'acts' },
    btn('讲解', done(() => explainText(sel)), 'main needsAI'), btn('翻译', done(() => translateText(sel)), 'needsAI'), btn('提问', done(() => attach({ quote: sel.text, page: sel.page })), 'needsAI'), btn('写笔记', () => { getSelection().removeAllRanges(); noteOn({ text: sel.text, page: sel.page, rects: sel.rects }, at); }),
    ...swatches('', k => done(() => { pref.set('kind', k); addMark({ kind: k, text: sel.text, page: sel.page, rects: sel.rects }); })()),
    btn('复制', () => { navigator.clipboard.writeText(sel.text).then(() => say('已复制'), () => say('浏览器阻止了复制')); hidePop(); }))], at);
}
let selT; const later = () => { clearTimeout(selT); selT = setTimeout(selectionPop, 60); };
pdfEl.addEventListener('pointerdown', e => { const t = e.target.closest?.('.textLayer'); if (t) t.querySelector('.endOfContent')?.classList.add('on'); });
document.addEventListener('pointerup', e => { document.querySelectorAll('.endOfContent.on').forEach(n => n.classList.remove('on')); if (R && !snipping && !e.target.closest?.('#pop,#panel,#bar')) later(); });
document.addEventListener('selectionchange', () => { if (R && matchMedia('(pointer:coarse)').matches) { clearTimeout(selT); selT = setTimeout(selectionPop, 500); } });

/* ---------- highlights ---------- */
function addMark(m) { m = { id: uid(), note: '', at: Date.now(), ...m }; R.marks.set(m.id, m); Store.set(R.paper.id + '/marks', m.id, m); m.rects?.forEach(q => paintMarks(R.pages[q.p - 1])); document.dispatchEvent(new Event('marks')); return m; }
function saveMark(m) { Store.set(R.paper.id + '/marks', m.id, { ...m, box: undefined }); R.pages.forEach(paintMarks); document.dispatchEvent(new Event('marks')); }
function dropMark(m) { R.marks.delete(m.id); Store.del(R.paper.id + '/marks', m.id); R.pages.forEach(paintMarks); document.dispatchEvent(new Event('marks')); }
function boxesOf(m, p) {
  if (m.rects) return m.rects.filter(q => q.p === p.n);
  if (m.page !== p.n || !p.ready) return []; if (m.box) return m.box;
  const at = locate(m.text, m.page); return at && at.n === p.n ? (m.box = rectsAt(p, at.from, at.to)) : [];
}
const place = (n, q) => Object.assign(n.style, { left: q.x * 100 + '%', top: q.y * 100 + '%', width: q.w * 100 + '%', height: q.h * 100 + '%' });
function paintMarks(p) {
  const layer = p.ready && p.node.querySelector('.marks'); if (!layer) return; const hide = R.hidden || {};
  layer.replaceChildren(...[...R.marks.values()].filter(m => !hide[m.kind]).flatMap(m => boxesOf(m, p).map(q => { const n = el('i'); n.dataset.k = m.kind; n.dataset.id = m.id; place(n, q); return n; })));
}
async function goMark(m) {
  const p = R.pages[m.page - 1]; let q = m.rects?.[0]; goPage(m.page, q?.y || 0);
  if (!q) { await shown(p); q = boxesOf(m, p)[0]; if (q) goPage(m.page, q.y); }
  await shown(p); p.node.querySelectorAll(`[data-id="${m.id}"]`).forEach(n => { n.classList.add('sel'); setTimeout(() => n.classList.remove('sel'), 1600); });
}
const noteOn = (m, at) => markPop(addMark({ kind: KINDS[pref.get('kind')] ? pref.get('kind') : 'idea', ...m }), at, true); // highlight, then write beside it
function keepNote(box, save) { // saves while typing, so closing the window loses nothing
  let t = 0; const put = () => { clearTimeout(t); t = 0; save(box.value.trim()); }; box.oninput = () => { clearTimeout(t); t = setTimeout(put, 400); }; box.onblur = () => t && put(); return put;
}
function markPop(m, at, write) {
  const note = el('textarea', { value: m.note || '', placeholder: '添加笔记', rows: 2 }); note.ariaLabel = '笔记'; note.rows = write ? 4 : 2; keepNote(note, v => { if (v === (m.note || '')) return; m.note = v; m.auto = false; saveMark(m); });
  showPop([el('div', { className: 'acts' }, ...swatches(m.kind, k => { m.kind = k; m.auto = false; saveMark(m); hidePop(); }), btn('讲解', () => { hidePop(); explainText({ text: m.text, page: m.page }); }, 'needsAI'), btn('删除', () => { dropMark(m); hidePop(); })), note, write ? el('div', { className: 'acts' }, btn('完成', hidePop, 'main'), el('span', { className: 'quiet', textContent: '边写边保存' })) : null].filter(Boolean), at, { stay: true }); if (write) note.focus();
}

/* ---------- clicks on the page: highlights, then citations ---------- */
pdfEl.addEventListener('click', e => {
  if (!R || snipping || !getSelection().isCollapsed) return;
  const node = e.target.closest('.page'); if (!node) return; const p = R.pages[node.dataset.n - 1], b = node.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
  const at = { left: e.clientX, right: e.clientX, top: e.clientY - 8, bottom: e.clientY + 8 };
  const cited = citationAt(p, e); if (cited?.length) return showPop(cited.slice(0, 6).map(ref => refCard(ref, true)), at, { stay: true });
  for (const m of [...R.marks.values()].reverse()) if (!R.hidden?.[m.kind] && boxesOf(m, p).some(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h)) return markPop(m, at);
});
const CITE = /\[(\d{1,3}(?:\s*[,;–—-]\s*\d{1,3})*)\]/g;
const PAREN = /\((\d{1,3}(?:\s*[,;–—-]\s*\d{1,3})*)\)/g;
/* superscript citations: a small run of digits next to larger text */
function raised(items, i) { const it = items[i]; if (!/^\s*\d{1,3}(\s*[,–—-]\s*\d{1,3})*\s*,?\s*$/.test(it.str)) return false; const size = x => Math.hypot(x.transform[2], x.transform[3]); return [items[i - 1], items[i - 2], items[i + 1]].some(x => x?.str.trim().length > 3 && Math.abs(x.transform[5] - it.transform[5]) < size(x) && size(it) < size(x) * .9 && (size(it) < size(x) * .78 || it.transform[5] - x.transform[5] > size(x) * .15)); }
const AUTHOR = /(\p{Lu}[\p{L}'’-]+)(?:\s+(?:et\s+al\.?|(?:and|&)\s+\p{Lu}[\p{L}'’-]+))?,?\s*\(?((?:19|20)\d\d)[a-z]?/gu;
const numbers = s => s.split(/[,;]/).flatMap(part => { const [a, z] = part.split(/[–—-]/).map(Number); return z > a && z - a < 40 ? Array.from({ length: z - a + 1 }, (_, i) => a + i) : [a]; });
function citationAt(p, e) {
  if (!R.refs.length) return null;
  const c = document.caretPositionFromPoint?.(e.clientX, e.clientY) ?? (g => g && { offsetNode: g.startContainer, offset: g.startOffset })(document.caretRangeFromPoint?.(e.clientX, e.clientY));
  const d = c?.offsetNode?.parentElement; if (!d?.dataset.i || !p.divs?.includes(d)) return null;
  const i = +d.dataset.i; let line = '', pos = 0;
  for (let k = Math.max(0, i - 6); k <= Math.min(p.content.items.length - 1, i + 6); k++) { if (k === i) pos = line.length + c.offset; const it = p.content.items[k]; line += it.str + (it.hasEOL ? ' ' : ''); }
  if (R.refStyle === 'number') {
    for (const m of line.matchAll(R.citeRe)) if (pos >= m.index && pos <= m.index + m[0].length) return numbers(m[1]).map(n => R.refs.find(r => r.n === n)).filter(Boolean);
    if (raised(p.content.items, i)) return numbers(p.content.items[i].str).map(n => R.refs.find(r => r.n === n)).filter(Boolean);
  }
  else for (const m of line.matchAll(AUTHOR)) if (pos >= m.index && pos <= m.index + m[0].length) return R.refs.filter(r => r.text.includes(m[2]) && r.text.slice(0, 90).includes(m[1]));
  return null;
}

/* ---------- reference list ---------- */
function findRefs(r) {
  const lines = r.pages.flatMap(p => p.text.split('\n').map(t => ({ t: t.trim(), p: p.n }))).filter(l => l.t);
  let at = -1; lines.forEach((l, i) => { if (/^(?:\d+\.?|[ivx]+\.)?(references|bibliography|bibliographie|références|literaturecited|workscited|参考文献|literatur|referencias|bibliografía)(andnotes)?:?$/i.test(l.t.replace(/\s/g, ''))) at = i; });
  if (at < 0) return [];
  let body = lines.slice(at + 1); const stop = body.findIndex((l, i) => i > 5 && /^(appendix|appendices|supplementary|annexe)\b/i.test(l.t)); if (stop > 0) body = body.slice(0, stop);
  const out = [], push = (n, l, t) => out.push({ n, text: t, page: l.p }), add = t => { const o = out.at(-1); if (o) o.text += (/[\p{L}]-$/u.test(o.text) ? (o.text = o.text.slice(0, -1), '') : ' ') + t; };
  const bracket = body.filter(l => /^\[\d{1,3}\]/.test(l.t)).length, dotted = body.filter(l => /^\d{1,3}\.\s*\S/.test(l.t)).length;
  if (bracket > 2 || dotted > 4) {
    r.refStyle = 'number'; const re = bracket > 2 ? /^\[(\d{1,3})\]\s*(.*)/ : /^(\d{1,3})\.\s*(.*)/;
    for (const l of body) { const m = l.t.match(re), prev = out.at(-1)?.n ?? 0; if (m && +m[1] > prev && +m[1] <= prev + 3) push(+m[1], l, m[2]); else if (!/^\d{1,4}$/.test(l.t)) add(l.t); }
  } else {
    r.refStyle = 'author';
    for (const l of body) { const o = out.at(-1); if (/^\d{1,4}$/.test(l.t)) continue; if (!o || (/^\p{Lu}[\p{L}'’. -]+,?\s/u.test(l.t) && /(?:[.)\]]|\d|https?:\S+)$/.test(o.text) && /(19|20|l9)\d\d/.test(o.text) && o.text.length > 50)) push(null, l, l.t); else add(l.t); }
  }
  out.forEach((o, i) => { o.id = o.n ?? i + 1; o.text = o.text.replace(/\s+/g, ' ').slice(0, 900); });
  if (r.refStyle === 'number') {
    const from = lines[at].p, body = r.pages.map(p => p.n < from ? p.text : p.n === from ? p.text.slice(0, p.text.lastIndexOf(lines[at].t)) : ''), all = body.join('\n');
    const seen = re => new Set([...all.matchAll(re)].flatMap(m => numbers(m[1])).filter(n => out.some(o => o.n === n))).size; r.citeRe = seen(PAREN) >= 5 && seen(PAREN) > 2 * seen(CITE) ? PAREN : CITE;
    const note = (n, p, said) => { const o = out.find(x => x.n === n); if (!o) return; (o.where ??= new Set()).add(p); if (said && (o.said ??= []).length < 3) o.said.push(said.replace(/\s+/g, ' ')); };
    r.pages.forEach((p, i) => { for (const m of body[i].matchAll(r.citeRe)) numbers(m[1]).forEach(n => note(n, p.n, body[i].slice(Math.max(0, m.index - 260), m.index + 120))); if (p.n < from) p.content.items.forEach((it, k, all) => raised(all, k) && numbers(it.str).forEach(n => note(n, p.n, all.slice(Math.max(0, k - 5), k + 2).map(x => x.str).join(' ')))); });
  }
  return out;
}

/* ---------- boxing a figure ---------- */
let snipping = false;
function snipMode(on) { snipping = on; pdfEl.classList.toggle('snip', on); $('snipBtn').ariaPressed = on; if (on) { hidePop(); getSelection().removeAllRanges(); say('拖动鼠标，框住图、表或公式'); } }
$('snipBtn').onclick = () => snipMode(!snipping);
pdfEl.addEventListener('pointerdown', e => {
  if (!snipping) return; const node = e.target.closest('.page'); if (!node) return; e.preventDefault();
  document.querySelector('.box')?.remove(); const box = el('div', { className: 'box' }); node.append(box);
  const b = node.getBoundingClientRect(), pt = ev => [Math.min(1, Math.max(0, (ev.clientX - b.left) / b.width)), Math.min(1, Math.max(0, (ev.clientY - b.top) / b.height))], [x0, y0] = pt(e); let q;
  const move = ev => { const [x, y] = pt(ev); q = { x: Math.min(x, x0), y: Math.min(y, y0), w: Math.abs(x - x0), h: Math.abs(y - y0) }; place(box, q); };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (!q || q.w * b.width < 14 || q.h * b.height < 10) { box.remove(); return; }
    snipMode(false); node.append(box); const fig = { page: +node.dataset.n, rect: q }, go = fn => () => { hidePop(); fn(fig); };
    showPop([el('div', { className: 'acts' }, btn('讲解', go(explainFigure), 'main'), btn('转成表格或 LaTeX', go(extractFigure)), btn('提问', go(f => attach({ fig: f, page: f.page }))))], box.getBoundingClientRect(), { stay: true });
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
async function cropCanvas({ page, rect }, width) {
  const p = R.pages[page - 1], s = Math.min(5, width / (rect.w * p.w)) * p.u, v = p.proxy.getViewport({ scale: s, offsetX: 0, offsetY: 0 });
  const c = el('canvas', { width: Math.max(1, Math.round(rect.w * v.width)), height: Math.max(1, Math.round(rect.h * v.height)) }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await p.proxy.render({ canvasContext: g, viewport: v, transform: [1, 0, 0, 1, -rect.x * v.width, -rect.y * v.height] }).promise; return c;
}
const cropBlob = async (fig, w = 1400) => { const c = await cropCanvas(fig, w); return new Promise(ok => c.toBlob(ok, 'image/png')); };

/* ---------- find ---------- */
const F = { hits: [], i: -1 };
function openFind() { $('findBar').hidden = false; $('findBtn').ariaPressed = true; $('findText').focus(); $('findText').select(); }
function closeFind() { $('findBar').hidden = true; $('findBtn').ariaPressed = false; F.hits = []; F.i = -1; R?.pages.forEach(paintFinds); }
async function runFind() {
  const q = letters($('findText').value), r = R; F.hits = []; F.i = -1;
  if (q.length > 1) { if (!r.chars && r.chars !== 0) $('findCount').textContent = '正在读取…'; await r.textReady; if (R !== r) return; for (const p of r.pages) for (let i = p.norm.indexOf(q); i >= 0 && F.hits.length < 2000; i = p.norm.indexOf(q, i + q.length)) F.hits.push({ n: p.n, from: i, to: i + q.length }); }
  const near = F.hits.findIndex(h => h.n >= r.page); if (F.hits.length) stepFind(0, Math.max(0, near)); else { $('findCount').textContent = q.length > 1 ? '没有找到' : ''; r.pages.forEach(paintFinds); }
}
async function stepFind(d, to) {
  if (!F.hits.length) return; F.i = to ?? (F.i + d + F.hits.length) % F.hits.length; const h = F.hits[F.i], p = R.pages[h.n - 1];
  $('findCount').textContent = `${F.i + 1} / ${F.hits.length}`; if (!p.ready) { goPage(h.n); await shown(p); }
  if (F.hits[F.i] !== h) return; R.pages.forEach(paintFinds); const q = rectsAt(p, h.from, h.to)[0]; if (q) { const y = p.node.offsetTop + q.y * p.node.offsetHeight; if (y < pdfEl.scrollTop + 40 || y > pdfEl.scrollTop + pdfEl.clientHeight - 60) goPage(h.n, q.y); }
}
function paintFinds(p) {
  const layer = p.ready && p.node.querySelector('.finds'); if (!layer) return;
  layer.replaceChildren(...F.hits.flatMap((h, i) => h.n === p.n ? rectsAt(p, h.from, h.to).map(q => { const n = el('i', { className: i === F.i ? 'now' : '' }); place(n, q); return n; }) : []));
}
$('findBtn').onclick = () => $('findBar').hidden ? openFind() : closeFind(); $('findClose').onclick = closeFind;
$('findText').oninput = () => { clearTimeout(F.t); F.t = setTimeout(runFind, 200); };
$('findText').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); stepFind(e.shiftKey ? -1 : 1); } };
$('findNext').onclick = () => stepFind(1); $('findPrev').onclick = () => stepFind(-1);

/* ---------- contents ---------- */
$('tocBtn').onclick = () => {
  const rows = []; (function walk(list, d) { for (const o of list) { const b = btn(o.title, async () => { hidePop(); try { const dest = typeof o.dest === 'string' ? await R.doc.getDestination(o.dest) : o.dest; const n = await R.doc.getPageIndex(dest[0]) + 1, p = R.pages[n - 1]; const top = dest[1]?.name === 'XYZ' && dest[3] != null ? 1 - dest[3] * p.u / p.h : 0; const node = p.node; pdfEl.scrollTop = node.offsetTop - 14 + Math.max(0, top) * node.offsetHeight; } catch { say('这一条目录没有对应的页面'); } }, 'toc'); b.style.paddingInlineStart = 10 + d * 16 + 'px'; rows.push(b); if (d < 2 && o.items?.length) walk(o.items, d + 1); } })(R.outline, 0);
  showPop(rows, $('tocBtn').getBoundingClientRect(), { stay: true });
};
addEventListener('keydown', e => {
  if (!R) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'f') { e.preventDefault(); openFind(); }
  if (e.key === 'Escape') { if (!$('pop').hidden) hidePop(); else if (snipping) snipMode(false); else if (!$('findBar').hidden) closeFind(); }
});
