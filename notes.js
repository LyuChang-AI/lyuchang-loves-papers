/* The reader's own notes, and the list of figures and tables with one-click explanations. */
(() => {
  const css = '#noteSeg{margin-bottom:12px}#myNotes .note,.figure{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:12px}#myNotes .note[data-k]{border-left:4px solid var(--k)}#myNotes q{quotes:none;display:block;font:15px/1.55 var(--read);color:var(--soft);cursor:pointer;margin-bottom:8px;overflow-wrap:anywhere}#myNotes q:hover{color:var(--ink)}#myNotes textarea{font-size:15.5px;line-height:1.6;min-height:58px;field-sizing:content;max-height:420px}#myNotes .acts{align-items:center}#myNotes .free{background:var(--tint);border-color:transparent}#myNotes .free textarea{background:var(--bg)}'
    + '.nmark{position:absolute;inset:0;pointer-events:none;z-index:2}.nmark button{position:absolute;pointer-events:auto;width:16px;height:16px;min-height:0;padding:0;border-radius:50%;background:var(--pen);transform:translate(0,-70%);box-shadow:0 1px 4px #0004}.nmark button::before{content:"";position:absolute;inset:4px;background:var(--onpen);clip-path:polygon(0 0,100% 0,100% 22%,0 22%,0 39%,100% 39%,100% 61%,0 61%,0 78%,65% 78%,65% 100%,0 100%)}'
    + '.figlay{position:absolute;inset:0;pointer-events:none;z-index:2}.figlay button{position:absolute;pointer-events:auto;min-height:28px;padding:2px 12px;font-size:13px;font-weight:600;border-radius:99px;background:#fffffff2;color:#4338ca;border:1px solid #c7c4f5;box-shadow:0 1px 5px #11182722;transform:translate(-100%,0);margin:6px 0 0 -6px;white-space:nowrap}.figlay button:hover{background:#eef0ff}'
    + '.figure h3{font-size:15.5px;margin:0 0 3px}.figure .cap{font-size:14px;color:var(--soft);margin:0 0 8px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.figure .pic{background:#fff;border:1px solid var(--line);border-radius:8px;overflow:hidden;cursor:pointer;min-height:60px;display:grid;place-items:center;margin-bottom:8px}.figure .pic canvas{display:block;max-width:100%;max-height:260px;width:auto;height:auto}.figure .out{margin-top:12px}.figure.now{border-color:var(--pen);box-shadow:0 0 0 1px var(--pen)}#tabs button{padding-inline:8px}#pop .acts button.sw{flex:none;width:24px;height:24px;min-height:24px;padding:0}#pop:has(textarea){min-width:min(340px,calc(100vw - 16px))}';
  document.head.append(el('style', { textContent: css })); const tabOf = k => $('tabs').querySelector('[data-tab=' + k + ']');

  /* ---------- my notes ---------- */
  tabOf('marks').textContent = '笔记'; tabOf('refs').textContent = '文献'; $('autoBtn').textContent = '自动标出重点';
  const pane = document.querySelector('[data-pane=marks]'), old = [...pane.children], seg = el('div', { className: 'seg', id: 'noteSeg' }), box = el('div', { id: 'myNotes' }), all = el('div', {}, ...old); let which = pref.get('noteSeg', 'mine');
  const bMine = btn('我的笔记', () => pickSeg('mine')), bAll = btn('全部标注', () => pickSeg('all')); seg.append(bMine, bAll);
  const add = btn('加一条笔记', () => { if (!R.notesReady) return say('笔记还在载入，请稍等一下'); if (!R.ai.has('my-notes')) R.ai.set('my-notes', { list: [] }); const n = { id: uid(), text: '', page: R.page, at: Date.now() }; free().push(n); drawNotes(n.id); }, 'main'), tools = el('div', { className: 'row wrap' }, add, btn('导出', () => $('exportBtn').click()), btn('全部论文的笔记', () => all.querySelector('#copyBtn').nextElementSibling.click())); tools.style.marginBottom = '12px';
  pane.append(seg, el('div', { id: 'mineBox' }, tools, box), all);
  function pickSeg(k) { which = k; pref.set('noteSeg', k); $('mineBox').hidden = k !== 'mine'; all.hidden = k === 'mine'; bMine.ariaPressed = k === 'mine'; bAll.ariaPressed = k !== 'mine'; if (R && k === 'mine') drawNotes(); }
  const free = () => R.ai.get('my-notes')?.list || [];
  const saveFree = r => { const v = r.ai.get('my-notes'); v.list.some(n => n.text) ? Store.set(r.paper.id + '/ai', 'my-notes', { list: v.list.filter(n => n.text) }) : Store.del(r.paper.id + '/ai', 'my-notes'); };
  function drawNotes(focus) {
    if (!R || (!focus && document.activeElement?.matches?.('#myNotes textarea'))) return; const r = R, own = [...R.marks.values()].filter(m => !m.auto), items = [...free().map(n => ({ n, page: n.page, y: 2 })), ...own.map(m => ({ m, page: m.page, y: m.rects?.[0].y ?? m.pos ?? 0 }))].sort((a, b) => a.page - b.page || a.y - b.y); bMine.textContent = '我的笔记' + (items.length ? ' ' + items.length : '');
    box.replaceChildren(...items.map(({ n, m }) => {
      const t = el('textarea', { value: (n ? n.text : m.note) || '', placeholder: n ? '写点什么…' : '写下你的想法', dir: 'auto' }), d = el('div', { className: 'note' + (n ? ' free' : '') }), page = (n || m).page; t.ariaLabel = '笔记'; d.dataset.id = (n || m).id;
      if (m) { d.dataset.k = m.kind; d.append(el('q', { textContent: m.text, dir: 'auto', title: '回到原文', onclick: () => goMark(m) })); keepNote(t, v => { m.note = v; Store.set(r.paper.id + '/marks', m.id, { ...m, box: undefined }); if (R === r) R.pages.forEach(badges); }); } else keepNote(t, v => { n.text = v; saveFree(r); });
      d.append(t, el('div', { className: 'acts' }, btn('第 ' + page + ' 页', () => m ? goMark(m) : goPage(page), 'pg'), m ? btn('讲解', () => explainText(m), 'needsAI') : null, btn('删除', e => { const kill = () => { hidePop(); if (m) dropMark(m); else { const l = free(); l.splice(l.indexOf(n), 1); saveFree(r); } document.activeElement?.blur?.(); drawNotes(); }; t.value.trim() ? showPop([el('p', { textContent: m ? '删除这处高亮和笔记？' : '删除这条笔记？' }), el('div', { className: 'acts' }, btn('删除', kill, 'main'), btn('保留', hidePop))], e.target.getBoundingClientRect(), { stay: true }) : kill(); }))); return d;
    }));
    if (!items.length) box.append(el('p', { className: 'quiet', textContent: '还没有笔记。在论文里选中文字，点“写笔记”，或者点上面的“加一条笔记”。' }));
    if (focus) { const t = box.querySelector('[data-id="' + focus + '"] textarea'); t?.focus(); t?.scrollIntoView({ block: 'center' }); }
  }
  function badges(p) { // a small sign where a highlight has a note
    p.node.querySelector('.nmark')?.remove(); if (!p.ready) return; const with1 = [...R.marks.values()].filter(m => m.note && !m.auto && !R.hidden?.[m.kind]), out = with1.map(m => { const q = boxesOf(m, p).at(-1); if (!q) return null; const b = btn('', e => { e.stopPropagation(); markPop(m, b.getBoundingClientRect()); }, '', m.note.slice(0, 400)); b.ariaLabel = '看笔记'; b.style.left = (q.x + q.w) * 100 + '%'; b.style.top = q.y * 100 + '%'; return b; }).filter(Boolean); if (out.length) p.node.append(el('div', { className: 'nmark' }, ...out));
  }
  const marksOld = drawMarks; window.drawMarks = () => { marksOld(); if (!R) return; R.pages.forEach(badges); drawNotes(); };
  $('autoBtn').addEventListener('click', () => pickSeg('all'));

  /* ---------- finding figures and tables ---------- */
  const CAP = /^\s*(fig(?:ure|\.)?|table|tab\.|scheme|chart|algorithm|abbildung|tabelle|tableau|图表?|表)\s*([A-Z]?\.?\d+(?:[.-]\d+)?[a-z]?|[IVX]+)(?=(\s*[.:：|—–]|\s*$)|\s+(\S))/iu, isTable = s => /^(?:tab|表)/i.test(s);
  const capOf = t => { const m = t.match(CAP); return m && (m[3] != null || /[\p{Lu}\p{Script=Han}(“"]/u.test(m[4])) ? m : null; }; // “Figure 3 shows…” is a sentence, not a caption
  const wordsOf = (p, b) => b.lines.map(l => l.run.map(r => p.content.items[r.k].str).join('')).join(' ').replace(/\s+/g, ' ').replace(/(\p{L})- (?=\p{Ll})/gu, '$1').trim();
  async function ink(p) { // which small squares of the page hold something
    const s = .8, v = p.proxy.getViewport({ scale: p.u * s }), c = el('canvas', { width: Math.ceil(v.width), height: Math.ceil(v.height) }), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await p.proxy.render({ canvasContext: g, viewport: v }).promise;
    const { data } = g.getImageData(0, 0, c.width, c.height), w = c.width, h = c.height; return (x0, y0, x1, y1) => { let a = 1e9, b = 1e9, z = -1, e = -1; const rows = new Set(); for (let y = Math.max(0, Math.round(y0 * s)); y < Math.min(h, y1 * s); y++) for (let x = Math.max(0, Math.round(x0 * s)); x < Math.min(w, x1 * s); x++) { const i = (y * w + x) * 4; if (data[i] < 236 || data[i + 1] < 236 || data[i + 2] < 236) { rows.add(y); if (x < a) a = x; if (x > z) z = x; if (y < b) b = y; if (y > e) e = y; } } return z < 0 ? null : { x0: a / s, y0: b / s, x1: (z + 1) / s, y1: (e + 1) / s, rows: rows.size / s }; };
  }
  async function findFigures(r) {
    await r.textReady; const count = {}; r.pages.forEach(p => p.content.items.forEach(it => { const s = Math.round(Math.hypot(it.transform[2], it.transform[3]) * p.u * 2) / 2; count[s] = (count[s] || 0) + it.str.length; })); const size = +Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || 13; // the body text of the whole paper: one page can be mostly figure
    const got = [], from = r.refs.length ? Math.min(...r.refs.map(x => x.page)) : 1e9;
    for (const p of r.pages) {
      if (R !== r) return []; if (!/fig|tab|scheme|chart|algorithm|abb|图|表/i.test(p.text)) continue; await Lay.blocksOf(p); if (R !== r) return [];
      const B = p.blocks.map(b => ({ b, t: wordsOf(p, b) })), caps = B.filter(({ b, t }) => capOf(t) && b.lines.length < 14 && !(p.n > from && b.ref)); if (!caps.length) continue; const look = await ink(p); if (R !== r) return [];
      const mid = p.w / 2, mono = b => b.lines.reduce((n, l) => n + (l.mono || 0), 0) > b.lines.reduce((n, l) => n + l.n, 0) * .5, prose = ({ b, t }) => !mono(b) && Math.abs(b.s / size - 1) < .05 && (b.lines.length > 2 || (b.lines.length > 1 && t.length > 90)) && !capOf(t), head = ({ b, t }) => b.s > size * 1.12 && b.lines.length < 4 && /\p{L}{3}/u.test(t) && !capOf(t), body = B.filter(prose), col = body.filter(({ b }) => b.x1 - b.x0 < p.w * .5).length > body.length * .5 && body.length > 1;
      const edge = B.filter(({ b, t }) => b.lines.length === 1 && t.length < 140 && b.bottom < p.h * .095), top = Math.max(p.h * .03, ...edge.map(({ b }) => b.bottom + 3)), foot = B.filter(({ b, t }) => b.lines.length === 1 && t.length < 90 && b.top > p.h * .935), low = Math.min(p.h * .97, ...foot.map(({ b }) => b.top - 3));
      for (const c of caps) {
        const m = capOf(c.t), table = isTable(m[1]), b = c.b, wide = !col || (b.x0 < mid - p.w * .03 && b.x1 > mid + p.w * .03);
        const mates = body.filter(({ b: q }) => wide || (q.x1 > b.x0 && q.x0 < b.x1 && q.x1 - q.x0 < p.w * .55)), x0 = Math.min(b.x0, ...mates.map(({ b: q }) => q.x0)) - 6, x1 = Math.max(b.x1, ...mates.map(({ b: q }) => q.x1)) + 6, stop = B.filter(q => q !== c && q.b.x1 > x0 + 8 && q.b.x0 < x1 - 8 && (prose(q) || head(q) || capOf(q.t)));
        const up = Math.max(top, ...stop.filter(q => q.b.bottom <= b.top + 2).map(q => q.b.bottom + 2)), down = Math.min(low, ...stop.filter(q => q.b.top >= b.bottom - 2).map(q => q.b.top - 2)), A = look(x0, up, x1, b.top - 2), Z = look(x0, b.bottom + 2, x1, down), good = q => q && q.rows > 14 && q.y1 - q.y0 > 22;
        got.push({ p, b, t: c.t, m, table, up, down, A, Z, a: good(A), z: good(Z) });
      }
    }
    /* a paper puts its captions always on the same side: the clear cases decide the others */
    const above = k => { const l = got.filter(g => g.table === k), a = l.filter(g => g.a && !g.z).length, z = l.filter(g => g.z && !g.a).length; return a === z ? !k : a > z; }, side = { true: above(true), false: above(false) }, out = [], seen = new Set();
    for (const { p, b, t, m, table, up, down, A, Z, a, z } of got) {
      const id = (table ? 't' : 'f') + m[2].toLowerCase().replace(/[^a-z0-9]/g, '-') + (/^(scheme|chart|algorithm)/i.test(m[1]) ? m[1][0].toLowerCase() : ''); if (seen.has(id)) continue;
      const q = side[table] ? (a || (A?.rows > 5 && !z) ? A : z ? Z : A?.rows > 5 ? A : null) : z || (Z?.rows > 5 && !a) ? Z : a ? A : null; if (!q) continue; seen.add(id);
      const x0 = Math.max(0, Math.min(q.x0, b.x0) - 6), x1 = Math.min(p.w, Math.max(q.x1, b.x1) + 6), y0 = Math.max(q === A ? up : b.top - 4, Math.min(q.y0, b.top) - 5), y1 = Math.min(q === Z ? down : b.bottom + 4, Math.max(q.y1, b.bottom) + 5);
      out.push({ id, table, page: p.n, name: (table ? '表 ' : /^algorithm/i.test(m[1]) ? '算法 ' : '图 ') + m[2], label: m[0].trim(), cap: t.slice(m[0].length).replace(/^[\s.:：|—–]+/, ''), rect: { x: x0 / p.w, y: y0 / p.h, w: (x1 - x0) / p.w, h: (y1 - y0) / p.h } });
    } return out;
  }

  /* ---------- the figures tab ---------- */
  const tab = btn('图表', () => {}); tab.dataset.tab = 'figs'; tabOf('marks').after(tab); const note = el('p', { className: 'quiet', role: 'status' }), list = el('div'), every = btn('全部解读', () => askAll(), 'main needsAI'), own = btn('框选其他区域', () => { if (!AI.images) return say('现在用的模型不能看图。可以在“设置”里换一个。'); snipMode(true); if (innerWidth <= 860) panel.classList.remove('full'); }, 'needsAI');
  const figs = el('section', { hidden: true }, el('div', { className: 'row wrap' }, every, own), note, list); figs.dataset.pane = 'figs'; $('panel').append(figs); let queue = [];
  const key = f => 'fig-' + f.id + '-' + lang, job = f => 'fig ' + f.id, eye = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; eye.unobserve(e.target); const f = e.target.fig, r = R; if (f && r) cropCanvas(f, 760).then(c => R === r && e.target.replaceChildren(c)).catch(() => {}); }), { root: figs, rootMargin: '400px' });
  const ready = r => r.figs ??= findFigures(r).then(l => { if (R === r) { r.figList = l; drawFigs(); r.pages.forEach(pills); } return l; }).catch(e => { console.warn('figures', e); r.figList = []; if (R === r) drawFigs(); return []; });
  const price = n => { const g = window.guess?.(n * 9000, n * 900, false); return g ? '预计' + g + '。' : ''; };
  function drawFigs() {
    if (!R) return; const l = R.figList; every.hidden = !l?.length; if (!l) { note.textContent = '正在找图和表…'; return list.replaceChildren(); } const left = l.filter(f => !R.ai.get(key(f))?.text);
    every.textContent = queue.length ? '停止' : '全部解读'; every.disabled = !left.length && !queue.length; note.textContent = l.length ? '找到 ' + l.filter(f => !f.table).length + ' 张图、' + l.filter(f => f.table).length + ' 张表。点“解读”，看它说了什么、怎么看、要小心什么。' : '没有自动找到图表。可以点“框选其他区域”，自己框住要解读的地方。';
    list.replaceChildren(...l.map(f => {
      const pic = el('div', { className: 'pic', title: '回到原文', onclick: () => goPage(f.page, f.rect.y) }), out = f.box ??= el('div', { className: 'out' }), v = R.ai.get(key(f)), d = el('div', { className: 'figure' }); d.dataset.f = f.id; pic.fig = f; eye.observe(pic); if (!running.has(job(f))) { out.replaceChildren(); if (v?.text) { const x = el('div', { className: 'prose', dir: 'auto' }); prose(x, v.text); out.append(x); } }
      d.append(el('h3', { textContent: f.name }), f.cap ? el('p', { className: 'cap', textContent: f.cap, title: f.cap, dir: 'auto' }) : '', pic, el('div', { className: 'acts' }, btn(v?.text ? '重新解读' : '解读', () => explain(f), 'main needsAI'), btn('追问', () => attach({ fig: { page: f.page, rect: f.rect }, page: f.page }), 'needsAI needsImg'), btn('转成表格或 LaTeX', () => extractFigure({ page: f.page, rect: f.rect }), 'needsAI needsImg'), v?.text ? btn('存为笔记', () => { addMark({ kind: 'result', page: f.page, text: f.label + ' ' + f.cap.slice(0, 200), rects: [{ p: f.page, ...f.rect }], note: v.text }); say('已存到“笔记”'); }) : null, btn('第 ' + f.page + ' 页', () => goPage(f.page, f.rect.y), 'pg')), out); return d;
    }));
  }
  const says = f => { // the sentences of the paper that talk about it
    const n = f.label.match(/[\dIVX][\w.-]*$/)?.[0], re = new RegExp((f.table ? '(?:Tables?|Tab\\.|表)' : '(?:Fig(?:ure)?s?\\.?|图)') + '\\s*' + (n || '').replace(/[.*+?^$()|[\]\\{}]/g, '\\$&') + '(?!\\d)', 'gi'), out = []; if (!n) return ''; for (const p of R.pages) for (const m of p.text.matchAll(re)) { if (out.length > 5) break; out.push('[page ' + p.n + '] ' + p.text.slice(Math.max(0, m.index - 260), m.index + 340).replace(/\s+/g, ' ')); } return out.join('\n---\n');
  };
  async function explain(f) {
    if (!AI.ask) return say('当前页面连接不到 AI'); if (running.has(job(f))) return; const r = R, k = key(f), out = f.box ??= el('div', { className: 'out' }); running.set(job(f), new AbortController()); out.replaceChildren(el('p', { className: 'busy', textContent: '正在看图…' }));
    const call = { cache: false }; if (AI.images) call.images = await cropBlob({ page: f.page, rect: f.rect }, 1500); if (R !== r) return running.delete(job(f));
    const res = await stream(job(f), out, rules() + '\n\n<paper title="' + r.paper.title.replace(/["<>]/g, '') + '" note="excerpt">\n=== Page ' + f.page + ' ===\n' + fit(r.pages[f.page - 1].text, 14000) + '\n</paper>\n<mentions>\n' + says(f) + '\n</mentions>\n\n' + (AI.images ? 'The attached image is ' : 'No image can be sent, so work from the page text above and say so if that is not enough. Explain ') + f.label + ' on page ' + f.page + ' of this paper, caption: "' + f.cap.slice(0, 700) + '".\n\nExplain it for a reader who finds it hard to read. Use these short headings, translated into ' + LANGS[lang] + ':\n1. In one sentence: what it shows.\n2. How to read it: axes, units, rows, columns, colours, symbols and abbreviations, only those that are there.\n3. What to notice: the 2 to 5 most important values or patterns, with the actual numbers.\n4. What the authors use it for: the claim it supports, with the page.\n5. Be careful: what it does not show, or what could mislead, only if there is something real.\nIf a value is not legible, say so rather than guess. At most 350 words.', { call, wait: '正在看图…' });
    if (R !== r) return; if (res && !res.failed) { const v = { text: res.text, name: f.name }; r.ai.set(k, v); if (!res.truncated) Store.set(r.paper.id + '/ai', k, { ...v, at: Date.now() }); if (!queue.length || queue.at(-1) === f) drawFigs(); else { const b = list.querySelector('[data-f="' + f.id + '"] .acts .main'); if (b) b.textContent = '重新解读'; } } return res;
  }
  function askAll() {
    if (queue.length) { queue.forEach(f => running.get(job(f))?.abort()); queue = []; return drawFigs(); } const r = R, l = r.figList.filter(f => !r.ai.get(key(f))?.text);
    showPop([el('p', { textContent: '要解读剩下的 ' + l.length + ' 张图表。' + price(l.length) + '开始吗？' }), el('div', { className: 'acts' }, btn('开始', async () => { hidePop(); queue = [...l]; drawFigs(); const work = async () => { while (queue.length && R === r) { const f = queue.find(x => !x.taken); if (!f) return; f.taken = true; const res = await explain(f); f.taken = false; queue = queue.filter(x => x !== f); if (!res) queue = []; } }; await Promise.all([work(), work(), work()]); l.forEach(f => f.taken = false); queue = []; if (R === r) drawFigs(); }, 'main'), btn('取消', hidePop))], every.getBoundingClientRect(), { stay: true });
  }
  function pills(p) { // a button on the page itself
    p.node.querySelector('.figlay')?.remove(); const l = (R?.figList || []).filter(f => f.page === p.n); if (!p.ready || !l.length || !AI.ask) return;
    p.node.append(el('div', { className: 'figlay' }, ...l.map(f => { const b = btn('解读' + f.name, e => { e.stopPropagation(); openFig(f); }); b.style.left = (f.rect.x + f.rect.w) * 100 + '%'; b.style.top = f.rect.y * 100 + '%'; return b; })));
  }
  function openFig(f) { showTab('figs'); if (innerWidth <= 860) panel.classList.remove('min'); if (!R.ai.get(key(f))?.text && !running.has(job(f))) explain(f); const d = list.querySelector('[data-f="' + f.id + '"]'); list.querySelectorAll('.now').forEach(n => n.classList.remove('now')); d?.classList.add('now'); d?.scrollIntoView({ block: 'start' }); }

  /* ---------- joining the reader ---------- */
  const drawOld = draw; window.draw = async p => { await drawOld(p); if (p.ready) { badges(p); pills(p); } };
  const showOld = show; window.show = async (doc, p) => { queue = []; list.replaceChildren(); await showOld(doc, p); const r = R; if (!r || r.paper !== p) return; r.notesReady = true; drawNotes(); drawFigs(); r.textReady.then(() => setTimeout(() => R === r && ready(r), 300)); };
  $('lang').addEventListener('change', () => R && drawFigs()); pickSeg(which === 'all' ? 'all' : 'mine');
})();
