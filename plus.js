/* Reading tools that need no AI: dictionary and word list, contents, page pictures, bookmarks, pen, underlining, way back, focus view, reading time. */
(() => {
  const P = { side: "<rect x='3' y='4' width='18' height='16' rx='2'/><path d='M9 4v16M5.500 8h1M5.500 12h1'/>", pen: "<path d='M4 20l1-5L16 4l4 4L9 19zM14 6l4 4'/>", more: "<path d='M5 12h.01M12 12h.01M19 12h.01' stroke-width='3'/>", mark: "<path d='M6 4h12v16l-6-4-6 4z'/>", back: "<path d='M9 6l-5 5 5 5M4 11h10a6 6 0 0 1 6 6v1'/>", sound: "<path d='M4 10v4h4l5 4V6L8 10zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11'/>", star: "<path d='M12 4l2.400 5 5.600.800-4 4 1 5.700-5-2.700-5 2.700 1-5.700-4-4 5.600-.800z'/>", x: "<path d='M6 6l12 12M18 6L6 18'/>", under: "<path d='M7 4v7a5 5 0 0 0 10 0V4M5 20h14'/>", hi: "<path d='M9 14l8-9 3 3-9 8zM9 14l-2 4 4-2M4 21h16'/>", line: "<path d='M5 19L19 5'/>", box: "<rect x='4' y='6' width='16' height='12' rx='1'/>", rub: "<path d='M8 19l-4-4L14 5l6 6-8 8zM8 11l6 6M8 19h12'/>", undo: "<path d='M8 5L4 9l4 4M4 9h9a6 6 0 0 1 0 12h-3'/>" };
  const icon = k => "url(\"data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>" + P[k] + '</svg>') + "\")";
  const ib = (k, label, fn, title = '', cls = '') => { const b = btn(label, fn, 'icn ' + cls, title || label); b.style.setProperty('--i', icon(k)); if (!label) b.ariaLabel = title; return b; }; window.iconBtn = ib;
  $('moreBtn').classList.add('icn'); $('moreBtn').style.setProperty('--i', icon('more'));
  const stage = $('stage'), typing = e => e.target.closest?.('input,textarea,select,[contenteditable],#grip') || document.querySelector('dialog[open]');
  const itemSet = (r, id, v) => { r.ai.set(id, v); Store.set(r.paper.id + '/ai', id, v); };

  /* ---------- English–Chinese dictionary, kept on the device (ECDICT, MIT) ---------- */
  let book = null, odd = null; const loadBook = () => book ??= fetch('lib/words.txt').then(r => { if (!r.ok) throw r.status; return r.text(); }).then(t => { odd = new Map(); for (const m of t.matchAll(/^([^\t\n]+)\t[^\t\n]*\t[^\t\n]*\t(.+)$/gm)) m[2].split(',').forEach(f => odd.has(f) || odd.set(f, m[1])); return '\n' + t; }).catch(e => { book = null; throw e; });
  const entry = (t, w) => { const i = t.indexOf('\n' + w + '\t'); if (i < 0) return null; const [k, ph, tr] = t.slice(i + 1, t.indexOf('\n', i + 1)).split('\t'); return { w: k, ph: ph.replace(/^\.|([^'])\./g, '$1ˌ').replace(/'/g, 'ˈ').replace(/ә/g, 'ə').replace(/:/g, 'ː').replace(/^ˌ?undefined/, ''), tr }; };
  const stems = w => { const o = [], add = (re, ...to) => { if (re.test(w)) to.forEach(x => o.push(w.replace(re, x))); }; add(/ies$/, 'y'); add(/ied$/, 'y'); add(/([^aeiou])\1(ed|ing|er|est)$/, '$1'); add(/(ed|ing|er|est|or)$/, '', 'e'); add(/(es|d|r)$/, ''); add(/s$/, ''); add(/ily$/, 'y'); add(/ly$/, '', 'le'); add(/ness$/, ''); return o.filter(x => x.length > 2); };
  function find(t, raw) {
    const w = raw.toLowerCase().replace(/’/g, "'").replace(/'s$|'$/g, ''), one = x => entry(t, x) || (odd.has(x) && entry(t, odd.get(x))) || stems(x).map(s => entry(t, s)).find(Boolean) || null; let e = one(w); if (e) return { ...e, from: e.w === w ? '' : w, root: e.w === w && /..ed$/.test(w) ? stems(w).filter(s => s.length > 3).map(s => entry(t, s)).find(Boolean) : null };
    if (w.includes('-')) { e = one(w.replace(/-/g, '')); if (e) return { ...e, from: w }; } const cut = w.match(/^(?:non|un|mis|re|pre|over|under|co|anti|multi|sub|inter|self|semi|hyper|post|cyber|de|dis)-?(.{4,})$/); e = cut && one(cut[1]); return e ? { ...e, from: w, part: true } : null;
  }
  function speakWord(w) { if (!('speechSynthesis' in window)) return say('这个浏览器不支持发音'); speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(w), v = speechSynthesis.getVoices().filter(x => /^en/i.test(x.lang)); u.lang = 'en-US'; const good = v.find(x => /samantha|google us|natural|premium|enhanced/i.test(x.name)) || v.find(x => /US/.test(x.lang)) || v[0]; if (good) u.voice = good; u.rate = .9; speechSynthesis.speak(u); }
  const meaning = tr => el('div', { className: 'mean' }, ...tr.split('/').map(s => { const m = s.match(/^((?:[a-z]+\.\s*(?:&\s*)?)+|\[[^\]]+\])\s*(.*)$/); return el('p', {}, m ? el('i', { textContent: m[1].trim() }) : null, m ? m[2] : s); }));
  window.Words = { speak: speakWord, meaning };
  function around(sel) { // the sentence in which the word stands
    const g = getSelection().rangeCount && getSelection().getRangeAt(0), p = R.pages[sel.page - 1], i = p.divs?.indexOf(g?.startContainer?.parentElement) ?? -1; if (i < 0) return ''; let s = '', at = 0; const its = p.content.items, big = k => Math.hypot(its[k].transform[2], its[k].transform[3]), other = k => its[k].str.trim().length > 2 && Math.abs(big(k) / big(i) - 1) > .12; let from = Math.max(0, i - 14), to = Math.min(its.length - 1, i + 14); for (let k = i; k >= from; k--) if (other(k)) from = k + 1; for (let k = i; k <= to; k++) if (other(k)) to = k - 1; // a heading is not part of the sentence below it
    for (let k = from; k <= to; k++) { if (k === i) at = s.length + g.startOffset; const t = its[k].str; if (its[k].hasEOL && /\p{L}-$/u.test(t)) s += t.slice(0, -1); else s += t + (its[k].hasEOL ? ' ' : ''); }
    const a = Math.max(0, ...[...s.slice(0, at).matchAll(/[.!?]["”)]?\s+(?=[\p{Lu}"“(])/gu)].map(m => m.index + m[0].length)), z = s.slice(at).search(/[.!?](?:["”)\]]|\s|$)/); return s.slice(a, z < 0 ? undefined : at + z + 1).replace(/\s+/g, ' ').trim().slice(0, 400);
  }
  function wordCard(sel, ready) {
    const box = el('div', { className: 'word' }), ctx = around(sel), r = R; box.append(el('p', { className: 'quiet', textContent: '正在查词…' }));
    loadBook().then(t => {
      const e = find(t, sel.text); if (!e) { box.remove(); return ready(); } const id = 'w-' + e.w, keep = ib('star', r.ai.has(id) ? '已在生词本' : '加入生词本', () => { if (r.ai.has(id)) { r.ai.delete(id); Store.del(r.paper.id + '/ai', id); keep.textContent = '加入生词本'; keep.classList.remove('on'); } else { itemSet(r, id, { w: e.w, ph: e.ph, tr: e.tr, ctx, form: e.from || e.w, page: sel.page, at: Date.now(), lv: 0 }); keep.textContent = '已在生词本'; keep.classList.add('on'); } }); keep.title = '在首页的“生词本”里复习'; if (r.ai.has(id)) keep.classList.add('on');
      box.replaceChildren(el('div', { className: 'wtop' }, el('b', { textContent: e.w }), e.ph ? el('span', { textContent: '/' + e.ph + '/' }) : null, ib('sound', '', () => speakWord(e.w), '发音')), e.from ? el('p', { className: 'quiet', textContent: e.part ? '没有收录 ' + e.from + '，这是其中的 ' + e.w : '原文是 ' + e.from }) : '', meaning(e.tr), e.root ? el('p', { className: 'quiet', textContent: '也是 ' + e.root.w + ' 的变形：' + e.root.tr.split('/')[0] }) : '', el('div', { className: 'acts' }, keep)); ready();
    }, () => { box.replaceChildren(el('p', { className: 'quiet', textContent: '词典没有载入成功。联网后再试一次。' })); ready(); }); return box;
  }

  /* ---------- the window over a selection: dictionary on top, underlining at the end ---------- */
  let lastPop = null, look = pref.get('look', 'fill'), fresh = false; const popOld = showPop; window.showPop = (nodes, at, o) => { lastPop = { nodes, at, o }; popOld(nodes, at, o); };
  const lookBtn = (on, fn) => { const b = ib('under', '', () => { fn(); b.ariaPressed = b.ariaPressed !== 'true'; }, '下划线，不涂底色'); b.classList.add('look'); b.ariaPressed = on; return b; };
  const selOld = selectionPop; window.selectionPop = () => {
    const sel = readSelection(); lastPop = null; selOld(); if (!sel || !lastPop) return; const { nodes, at } = lastPop, acts = nodes[0], copyB = acts.lastElementChild; copyB.before(lookBtn(look === 'line', () => { look = look === 'line' ? 'fill' : 'line'; pref.set('look', look); }));
    acts.querySelectorAll('.sw').forEach(b => { const f = b.onclick; b.onclick = e => { fresh = true; try { f(e); } finally { fresh = false; } }; });
    if (/^\p{Script=Latin}[\p{Script=Latin}'’-]{1,29}$/u.test(sel.text) && /^[\x00-\x7f’]+$/.test(sel.text)) { const again = () => { if (!$('pop').hidden && $('pop').contains(acts)) { const l = lastPop; popOld([...$('pop').childNodes], at); lastPop = l; } }; popOld([wordCard(sel, again), acts], at); } else popOld(nodes, at);
  };
  const addOld = addMark; window.addMark = m => addOld(fresh && look === 'line' ? { ...m, look } : m);
  const paintOld = paintMarks; window.paintMarks = p => { paintOld(p); if (p.ready) p.node.querySelectorAll('.marks i').forEach(n => { if (R.marks.get(n.dataset.id)?.look === 'line') n.classList.add('line'); }); };
  const markOld = markPop; window.markPop = (m, at, write) => { markOld(m, at, write); const sw = $('pop').querySelectorAll('.sw'); sw[sw.length - 1]?.after(lookBtn(m.look === 'line', () => { m.look = m.look === 'line' ? 'fill' : 'line'; saveMark(m); })); };

  /* ---------- side list: contents, pages, bookmarks ---------- */
  let railTab = pref.get('rail', 'toc'); const seg = el('div', { className: 'seg' }), body = el('div', { id: 'railBody' }), rail = el('nav', { id: 'rail', ariaLabel: '目录和页面', hidden: true }, seg, body), shade = el('div', { id: 'railShade', onclick: () => setRail(false) });
  $('read').prepend(rail, shade); const railBtn = ib('side', '目录', () => setRail(rail.hidden), '目录、缩略图和书签（O）'); railBtn.id = 'railBtn'; $('tools').prepend(railBtn);
  for (const [k, t] of [['toc', '目录'], ['pages', '页面'], ['marks', '书签']]) { const b = btn(t, () => { railTab = k; pref.set('rail', k); drawRail(); }); b.dataset.r = k; seg.append(b); }
  const small = () => innerWidth <= 860;
  function setRail(on, tab) { if (tab) railTab = tab; rail.hidden = !on; railBtn.ariaPressed = on; document.body.classList.toggle('rail', on); if (!small()) pref.set('railOn', on ? '1' : '0'); if (on) drawRail(); }
  const go = (n, y = 0) => { if (small()) setRail(false); const p = R.pages[n - 1].node, from = pdfEl.scrollTop; pdfEl.scrollTop = p.offsetTop - 14 + y * p.offsetHeight - (y ? 40 : 0); remember(from); };
  const lineText = (p, l) => { const its = p.content.items; return l.run.map(r => (r.gap ? ' ' : '') + its[r.k].str).join(''); }, NAMED = /^(abstract|introduction|background|related works?|methods?|methodology|materials and methods|results|results and discussion|findings|discussion|limitations?|conclusions?|references|bibliography|acknowledge?ments?|appendix.*|résumé|bibliographie|摘要|引言|方法|结果|讨论|结论|参考文献)$/i;
  async function headings(r) { // for papers without contents of their own: short lines that are larger, bolder or numbered
    await r.textReady; const got = [], seen = {}, count = {}; r.pages.forEach(p => p.content.items.forEach(it => { const s = Math.round(Math.hypot(it.transform[2], it.transform[3]) * p.u * 2) / 2; count[s] = (count[s] || 0) + it.str.length; })); const size = +Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || 13, from = r.refs.length ? Math.min(...r.refs.map(x => x.page)) : 1e9;
    for (const p of r.pages) {
      await Lay.blocksOf(p); if (R !== r) return []; for (const b of p.blocks) {
        if (b.lines.length > 3) continue; const t = b.lines.map(l => lineText(p, l)).join(' ').replace(/\s+/g, ' ').trim(), key = letters(t).replace(/\d+/g, ''); if (t.length > 120 || key.length < 3 || /^(fig(ure|\.)|table|algorithm|图|表)\s*\d/i.test(t)) continue; seen[key] = (seen[key] || 0) + 1;
        const num = t.match(/^((?:\d{1,2}|[A-Z])(?:\.\d{1,2}){0,3})\.?\s+(?=[\p{Lu}\p{Script=Han}“"])/u) || t.match(/^([IVX]{1,5})\.\s+(?=\p{Lu})/u), big = b.s / size, caps = /\p{Lu}{4}/u.test(t) && t === t.toUpperCase(), named = NAMED.test(t.replace(/^[\dIVX.\s]+/, '').replace(/[.:]$/, '')); if (/[,;]$/.test(t) || (/[.]$/.test(t) && t.length > 60)) continue;
        if (!(num ? b.bold || big > 1.06 || caps : named ? b.bold || big > 1.03 || caps : b.bold ? big > 1.04 && t.length < 90 : big > 1.15 && t.length < 90)) continue; if (p.n >= from && !named && !num && big < 1.1) continue;
        got.push({ p, b, t, key, big, num: num?.[1], named, d: num && /\./.test(num[1]) ? num[1].split('.').length - 1 : 0 });
      }
    }
    const top = Math.max(0, ...got.filter(h => h.p.n === 1).map(h => h.big)); let list = got.filter(h => seen[h.key] < 3 && !(h.p.n === 1 && h.big === top && !h.num && !h.named)); const sure = list.filter(h => h.num || h.named); if (sure.length > 3) { const s = Math.min(...sure.map(h => h.big)); list = list.filter(h => h.num || h.named || h.big >= s - .02); const first = Math.max(...sure.filter(h => !h.d).map(h => h.big), 0); list.forEach(h => { if (!h.num && !h.named && h.big < first - .04) h.d = 1; }); const at = list.indexOf(sure[0]); list = list.filter((h, i) => i >= at); }
    if (list.some(h => /^(?:II|III|IV|VI|VII|VIII|IX)$/.test(h.num || ''))) list.forEach(h => { if (/^[A-HJ-UWYZ]$/.test(h.num || '')) h.d = 1; }); // IEEE style: A., B. sit under I., II.
    return list.slice(0, 120).map(h => ({ t: h.t, d: Math.min(2, h.d), n: h.p.n, y: Math.max(0, (h.b.top - 6) / h.p.h) }));
  }
  async function outline(r) {
    const o = await r.doc.getOutline().catch(() => null), out = []; if (o?.length) { const walk = async (l, d) => { for (const x of l) { try { const dest = typeof x.dest === 'string' ? await r.doc.getDestination(x.dest) : x.dest, n = await r.doc.getPageIndex(dest[0]) + 1, p = r.pages[n - 1]; out.push({ t: x.title.trim(), d, n, y: dest[1]?.name === 'XYZ' && dest[3] != null ? Math.min(.98, Math.max(0, 1 - dest[3] * p.u / p.h)) : 0 }); } catch {} if (d < 2 && x.items?.length) await walk(x.items, d + 1); } }; await walk(o, 0); } const h = await headings(r).catch(() => []); if (out.length <= 2) return h.length ? h : out; // keep the paper's own wording: each bookmark takes the heading as printed (with its number), and a printed abstract the bookmarks leave out is added
    const bare = t => letters(t.replace(/^\s*(?:(?:\d{1,2}|[A-Z])(?:\.\d{1,2}){0,3}|[IVX]{1,5})\.?\s+/, '')).replace(/\d+/g, ''), used = new Set(), same = (a, b) => a.length > 2 && b.length > 2 && (a === b || (a.length > 12 && b.length > 12 && (a.startsWith(b) || b.startsWith(a))));
    const mine = out.map(x => { const k = bare(x.t), i = h.findIndex((y, j) => !used.has(j) && Math.abs(y.n - x.n) <= 1 && same(bare(y.t), k)); if (i < 0) return x; used.add(i); return { ...x, t: h[i].t }; }), ab = h.find(y => bare(y.t) === 'abstract');
    if (ab && !mine.some(x => bare(x.t) === 'abstract') && ab.n <= mine[0].n) mine.unshift({ ...ab, d: 0 }); return mine;
  }
  const marksOf = r => r.ai.get('bookmarks')?.list || [], first = p => (p.text || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const eyes = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting || !R) return; const n = e.target, p = R.pages[n.dataset.n - 1]; eyes.unobserve(n); cropCanvas({ page: p.n, rect: { x: 0, y: 0, w: 1, h: 1 } }, 200).then(c => n.querySelector('.pic')?.replaceChildren(c)).catch(() => {}); }), { root: body, rootMargin: '300px' });
  async function drawRail() {
    if (rail.hidden || !R) return; const r = R; seg.querySelectorAll('button').forEach(b => b.ariaPressed = b.dataset.r === railTab); body.className = railTab;
    if (railTab === 'toc') {
      if (!r.toc) { body.replaceChildren(el('p', { className: 'quiet', textContent: '正在整理目录…' })); r.toc = await (r.tocJob ??= outline(r).catch(e => { console.warn('contents', e); return []; })); if (R !== r || railTab !== 'toc') return; }
      body.replaceChildren(...r.toc.map(h => { const b = btn('', () => go(h.n, h.y), 'd' + h.d, h.t); b.append(el('span', { textContent: h.t }), el('small', { textContent: h.n })); return b; })); if (!r.toc.length) body.append(el('p', { className: 'quiet', textContent: '这篇论文没有找到章节标题。可以用“页面”跳转。' }));
    } else if (railTab === 'pages') {
      body.replaceChildren(...r.pages.map(p => { const b = btn('', () => go(p.n), 'thumb', '第 ' + p.n + ' 页'), pic = el('span', { className: 'pic' }); pic.style.aspectRatio = p.w / p.h; const kinds = [...new Set([...r.marks.values()].filter(m => m.page === p.n).map(m => m.kind))], dots = el('span', { className: 'dots' }, ...kinds.map(k => { const i = el('i'); i.dataset.k = k; return i; })); b.dataset.n = p.n; b.append(pic, el('span', { className: 'no' }, String(p.n), dots)); eyes.observe(b); return b; }));
    } else {
      const l = [...marksOf(r)].sort((a, b) => a.n - b.n), has = l.some(x => x.n === r.page); body.replaceChildren(ib('mark', has ? '取消第 ' + r.page + ' 页的书签' : '给第 ' + r.page + ' 页加书签', () => bookmark(), '', 'wide'), ...l.map(x => { const i = el('input', { value: x.name || '', placeholder: first(r.pages[x.n - 1]) || '起个名字' }); i.ariaLabel = '书签名称'; i.onchange = () => { x.name = i.value.trim().slice(0, 80); itemSet(r, 'bookmarks', { list: marksOf(r), at: Date.now() }); }; return el('div', { className: 'bm' }, btn('第 ' + x.n + ' 页', () => go(x.n), 'pg'), i, ib('x', '', () => bookmark(x.n), '删除书签')); })); if (!l.length) body.append(el('p', { className: 'quiet', textContent: '重要的页可以加书签，也可以按 B。' }));
    } here();
  }
  function here() { // shows where the reader is
    if (rail.hidden || !R) return; let now = null; if (railTab === 'toc' && R.toc) { const mid = pdfEl.scrollTop + 90, i = R.toc.findLastIndex(h => { const n = R.pages[h.n - 1].node; return n.offsetTop + h.y * n.offsetHeight <= mid; }); now = body.children[Math.max(0, i)]; } if (railTab === 'pages') now = body.children[R.page - 1];
    if (now?.ariaCurrent === 'true') return; body.querySelectorAll('[aria-current]').forEach(n => n.ariaCurrent = null); if (now && now.tagName === 'BUTTON') { now.ariaCurrent = 'true'; const a = now.offsetTop - body.offsetTop, h = body.clientHeight; if (a < body.scrollTop + 20 || a + now.offsetHeight > body.scrollTop + h - 20) body.scrollTop = a - h / 2 + now.offsetHeight / 2; }
  }
  let hereT; pdfEl.addEventListener('scroll', () => { clearTimeout(hereT); hereT = setTimeout(here, 90); }, { passive: true });
  document.addEventListener('pagechange', () => { if (railTab === 'marks') drawRail(); }); document.addEventListener('marks', () => { if (railTab === 'pages' && !rail.hidden && R) body.querySelectorAll('.thumb').forEach(b => b.querySelector('.dots').replaceChildren(...[...new Set([...R.marks.values()].filter(m => m.page === +b.dataset.n).map(m => m.kind))].map(k => { const i = el('i'); i.dataset.k = k; return i; }))); });
  function bookmark(n = R.page) { if (!R.kept) return say('还在载入，请稍等一下'); let l = marksOf(R); const had = l.some(x => x.n === n); l = had ? l.filter(x => x.n !== n) : [...l, { n, at: Date.now() }]; itemSet(R, 'bookmarks', { list: l, at: Date.now() }); ribbon(R.pages[n - 1]); drawRail(); say(had ? '已取消第 ' + n + ' 页的书签' : '第 ' + n + ' 页已加书签'); }
  function ribbon(p) { p.node.querySelector('.ribbon')?.remove(); if (p.ready && marksOf(R).some(x => x.n === p.n)) p.node.append(el('i', { className: 'ribbon' })); }

  /* ---------- the way back after a jump ---------- */
  let trail = [], quiet = true, backT; const backB = ib('back', '', () => comeBack(), '回到跳转前的位置（R）'); backB.id = 'backBtn'; backB.hidden = true; stage.append(backB);
  function remember(from) { if (!R || quiet) return; const to = pdfEl.scrollTop, pageAt = y => R.pages.findLast(p => p.node.offsetTop <= y + pdfEl.clientHeight * .4) || R.pages[0], a = pageAt(from), b = pageAt(to); if (Math.abs(a.n - b.n) < 2) return; trail.push({ n: a.n, y: (from - a.node.offsetTop) / a.node.offsetHeight }); if (trail.length > 20) trail.shift(); offer(); }
  function offer() { const t = trail.at(-1); backB.hidden = !t; if (!t) return; backB.textContent = '回到第 ' + t.n + ' 页'; clearTimeout(backT); backT = setTimeout(() => backB.hidden = true, 90000); }
  function comeBack() { const t = trail.pop(); if (!t || !R) return; const p = R.pages[t.n - 1].node; pdfEl.scrollTop = p.offsetTop + t.y * p.offsetHeight; backB.hidden = true; }
  const goOld = goPage; window.goPage = (n, y) => { const from = pdfEl.scrollTop; goOld(n, y); remember(from); };

  /* ---------- pen ---------- */
  const INK = ['#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#1f2937'], pen = { on: false, tool: 'pen', c: pref.get('inkC', INK[0]), w: +pref.get('inkW', 2) || 2, done: [] }, NS = 'http://www.w3.org/2000/svg';
  const inkOf = (r, n) => r.ai.get('ink-' + n)?.list || [], saveInk = (r, n, list) => { if (list.length) itemSet(r, 'ink-' + n, { list, at: Date.now() }); else { r.ai.delete('ink-' + n); Store.del(r.paper.id + '/ai', 'ink-' + n); } };
  const curve = a => { let d = 'M' + a[0] + ' ' + a[1]; if (a.length < 5) return d + 'L' + (a[2] ?? a[0] + .1) + ' ' + (a[3] ?? a[1]); for (let i = 2; i < a.length - 2; i += 2) d += 'Q' + a[i] + ' ' + a[i + 1] + ' ' + (a[i] + a[i + 2]) / 2 + ' ' + (a[i + 1] + a[i + 3]) / 2; return d + 'L' + a.at(-2) + ' ' + a.at(-1); };
  const pathOf = s => s.t === 'box' ? 'M' + s.p[0] + ' ' + s.p[1] + 'H' + s.p[2] + 'V' + s.p[3] + 'H' + s.p[0] + 'Z' : curve(s.p);
  function stroke(s) { const n = document.createElementNS(NS, 'path'); n.setAttribute('d', pathOf(s)); n.setAttribute('stroke', s.c); n.setAttribute('stroke-width', s.t === 'hi' ? s.w * 6 : s.w); if (s.t === 'hi') n.setAttribute('class', 'hi'); n.dataset.id = s.id; return n; }
  function inkOn(p) { let v = p.node.querySelector('svg.ink'); const l = inkOf(R, p.n); if (!p.ready || (!l.length && !pen.on)) return v?.remove(); if (!v) { v = document.createElementNS(NS, 'svg'); v.setAttribute('class', 'ink'); v.setAttribute('viewBox', '0 0 1000 ' + Math.round(1000 * p.h / p.w)); v.setAttribute('preserveAspectRatio', 'none'); p.node.append(v); } v.replaceChildren(...l.map(stroke)); return v; }
  const penBar = el('div', { id: 'penBar', hidden: true }); stage.append(penBar); const penBtn = ib('pen', '画笔', () => setPen(!pen.on), '在论文上画线、画圈（D）'); penBtn.id = 'penBtn'; $('snipBtn').after(penBtn);
  function drawPen() {
    const tool = (k, i, t) => { const b = ib(i, '', () => { pen.tool = k; drawPen(); }, t); b.ariaPressed = pen.tool === k; return b; }, off = pen.tool === 'rub';
    penBar.replaceChildren(tool('pen', 'pen', '画笔'), tool('hi', 'hi', '荧光笔'), tool('line', 'line', '直线'), tool('box', 'box', '方框'), tool('rub', 'rub', '橡皮'), el('span', { className: 'gap' }), ...INK.map((c, i) => { const b = btn('', () => { pen.c = c; pref.set('inkC', c); if (off) pen.tool = 'pen'; drawPen(); }, 'ink-c', ['红', '蓝', '绿', '橙', '黑'][i]); b.style.setProperty('--c', c); b.ariaLabel = b.title; b.ariaPressed = pen.c === c && !off; return b; }), el('span', { className: 'gap' }), ...[1.2, 2, 3.6].map((w, i) => { const b = btn('', () => { pen.w = w; pref.set('inkW', w); drawPen(); }, 'ink-w', ['细', '中', '粗'][i]); b.style.setProperty('--w', w * 2 + 'px'); b.ariaLabel = b.title; b.ariaPressed = pen.w === w; return b; }), el('span', { className: 'gap' }), Object.assign(ib('undo', '', () => undo(), '撤销'), { disabled: !pen.done.length }), btn('完成', () => setPen(false), 'main'));
  }
  function setPen(on) { if (on && !R.kept) return say('还在载入，请稍等一下'); pen.on = on; pen.done = []; penBtn.ariaPressed = on; penBar.hidden = !on; pdfEl.classList.toggle('inking', on); if (on) { snipMode(false); hidePop(); getSelection().removeAllRanges(); drawPen(); if (small()) { panel.classList.remove('full'); panel.classList.add('min'); } } R?.pages.forEach(p => p.ready && inkOn(p)); }
  function undo() { const u = pen.done.pop(); if (!u || !R) return; saveInk(R, u.n, u.was); inkOn(R.pages[u.n - 1]); drawPen(); }
  const near = (s, x, y, d) => { const a = s.t === 'box' ? [s.p[0], s.p[1], s.p[2], s.p[1], s.p[2], s.p[3], s.p[0], s.p[3], s.p[0], s.p[1]] : s.p; for (let i = 0; i < a.length - 1; i += 2) { const x0 = a[i], y0 = a[i + 1], x1 = a[i + 2] ?? x0, y1 = a[i + 3] ?? y0, l = (x1 - x0) ** 2 + (y1 - y0) ** 2, t = l ? Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / l)) : 0; if (Math.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)) < d + (s.t === 'hi' ? s.w * 3 : s.w)) return true; } return false; };
  pdfEl.addEventListener('pointerdown', e => {
    if (!pen.on || e.button || !e.isPrimary) return; const node = e.target.closest('.page'), p = node && R.pages[node.dataset.n - 1]; if (!p?.ready) return; e.preventDefault(); const r = R, v = inkOn(p), b = node.getBoundingClientRect(), k = 1000 / b.width, pt = ev => [Math.round((ev.clientX - b.left) * k * 10) / 10, Math.round((ev.clientY - b.top) * k * 10) / 10], was = [...inkOf(r, p.n)], [x0, y0] = pt(e); let list = was, s = null, n = null;
    const rub = (x, y) => { const left = list.filter(q => !near(q, x, y, 7)); if (left.length !== list.length) { list = left; v.replaceChildren(...list.map(stroke)); } };
    if (pen.tool === 'rub') rub(x0, y0); else { s = { id: uid(), t: pen.tool, c: pen.c, w: pen.w, p: [x0, y0] }; if (pen.tool === 'line' || pen.tool === 'box') s.p.push(x0, y0); n = stroke(s); v.append(n); }
    const move = ev => { for (const q of ev.getCoalescedEvents?.() || [ev]) { const [x, y] = pt(q); if (!s) rub(x, y); else if (s.t === 'line' || s.t === 'box') { s.p[2] = x; s.p[3] = y; } else if (Math.hypot(x - s.p.at(-2), y - s.p.at(-1)) > 1.6) s.p.push(x, y); } if (s) n.setAttribute('d', pathOf(s)); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (R !== r) return; if (s) { if ((s.t === 'line' || s.t === 'box') && Math.hypot(s.p[2] - x0, s.p[3] - y0) < 5) return n.remove(); list = [...was, s]; } if (list === was) return; pen.done.push({ n: p.n, was }); saveInk(r, p.n, list); drawPen(); }; addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });

  /* ---------- focus view ---------- */
  const outB = btn('退出专注', () => focusView(false)); outB.id = 'focusOut'; stage.append(outB);
  function focusView(on = !document.body.classList.contains('focus')) { document.body.classList.toggle('focus', on); hidePop(); if (on) say('专注模式：只留下论文。按 Z 或 Esc 退出'); }

  /* ---------- reading time: counted while the paper is in front and the reader is doing something ---------- */
  let dev = pref.get('dev', ''); if (!dev) pref.set('dev', dev = uid().slice(-5)); let active = Date.now(), unsaved = 0; ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(k => addEventListener(k, () => active = Date.now(), { passive: true, capture: true })); pdfEl.addEventListener('scroll', () => active = Date.now(), { passive: true });
  const day = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), spent = p => Object.values(p.days || {}).reduce((a, b) => a + b, 0);
  const lasts = s => s < 60 ? '不到 1 分钟' : s < 3600 ? Math.round(s / 60) + ' 分钟' : Math.floor(s / 3600) + ' 小时' + (Math.round(s % 3600 / 60) ? ' ' + Math.round(s % 3600 / 60) + ' 分' : ''); window.ReadTime = { day, spent, lasts };
  const keepTime = () => { if (unsaved && R) { unsaved = 0; Store.set('', R.paper.id, R.paper); } };
  setInterval(() => { if (!R || document.hidden || Date.now() - active > 120000) return; const k = day() + '|' + dev, d = R.paper.days ??= {}; d[k] = (d[k] || 0) + 10; unsaved += 10; const p = R.paper; if (!Store.waiting.has('|' + p.id)) idb.set('kv', '|' + p.id, JSON.parse(JSON.stringify(p))).catch(() => {}); if (unsaved % 60 === 0) facts(); /* kept here at once; sent to the other devices when the paper is closed */ }, 10000);
  document.addEventListener('visibilitychange', () => document.hidden && keepTime()); addEventListener('pagehide', keepTime);

  /* ---------- facts about the paper, under its title ---------- */
  const factBox = el('div', { id: 'facts' }); $('guideHead').after(factBox);
  function facts() {
    if (!R) return; const r = R, words = r.chars ? r.pages.reduce((n, p) => n + (p.text.match(/[\p{L}\p{N}'’-]+/gu) || []).length, 0) : 0, han = r.chars ? r.pages.reduce((n, p) => n + (p.text.match(/\p{Script=Han}/gu) || []).length, 0) : 0, mins = Math.max(1, Math.round(words / 200 + han / 350)), t = spent(r.paper), f = r.figList, m = r.paper.meta;
    const row = (k, v) => v && el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v })); factBox.hidden = document.querySelector('#guideMode [data-m=guide]').ariaPressed !== 'true';
    factBox.replaceChildren(el('dl', {}, ...[m?.by?.length && row('作者', m.by.length > 4 ? m.by.slice(0, 4).join('、') + ' 等 ' + m.by.length + ' 人' : m.by.join('、')), m?.year && row('发表', [m.year, m.where].filter(Boolean).join('，')), row('篇幅', r.pages.length + ' 页' + (words > 200 ? '，约 ' + (Math.round((words + han) / 100) * 100).toLocaleString('zh-CN') + ' 词' : '')), words > 200 && row('通读', '约需 ' + lasts(mins * 60)), t >= 60 && row('已读', lasts(t)), (f?.length || r.refs.length) && row('内容', [f?.filter(x => !x.table).length && f.filter(x => !x.table).length + ' 张图', f?.filter(x => x.table).length && f.filter(x => x.table).length + ' 张表', r.refs.length && r.refs.length + ' 条参考文献'].filter(Boolean).join('，')), row('清单备注', window.wantOf?.(r.paper)?.memo)].filter(Boolean)));
  }
  const guideOld = drawGuide; window.drawGuide = () => { guideOld(); facts(); };

  /* ---------- a PDF with the highlights and drawings on it ---------- */
  async function printed() {
    const r = R; if (!r.kept) return; say('正在生成 PDF…'); const enc = new TextEncoder(), parts = [], at = []; let size = 0; const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; }, obj = (n, ...x) => { at[n] = size; put(n + ' 0 obj\n'); x.forEach(put); put('\nendobj\n'); }; put('%PDF-1.4\n');
    const color = k => getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim() || '#fde68a', N = r.pages.length;
    for (const p of r.pages) {
      const c = await cropCanvas({ page: p.n, rect: { x: 0, y: 0, w: 1, h: 1 } }, 1500), g = c.getContext('2d'); if (R !== r) return; g.globalCompositeOperation = 'multiply';
      for (const m of r.marks.values()) { const l = m.rects ? m.rects.filter(q => q.p === p.n) : boxesOf(m, p); g.fillStyle = color(m.kind); for (const q of l) m.look === 'line' ? (g.fillStyle = 'color-mix(in srgb,' + color(m.kind) + ',#000 25%)', g.fillRect(q.x * c.width, (q.y + q.h) * c.height - 3, q.w * c.width, 4)) : g.fillRect(q.x * c.width, q.y * c.height, q.w * c.width, q.h * c.height); }
      const k = c.width / 1000; g.lineCap = g.lineJoin = 'round'; for (const s of inkOf(r, p.n)) { g.save(); g.scale(k, k); g.strokeStyle = s.c; g.lineWidth = s.t === 'hi' ? s.w * 6 : s.w; g.globalAlpha = s.t === 'hi' ? .35 : 1; if (s.t !== 'hi') g.globalCompositeOperation = 'source-over'; g.stroke(new Path2D(pathOf(s))); g.restore(); }
      const jpg = new Uint8Array(await (await new Promise(ok => c.toBlob(ok, 'image/jpeg', .86))).arrayBuffer()), v = p.proxy.getViewport({ scale: 1 }), i = 3 + (p.n - 1) * 3, W = v.width.toFixed(2), H = v.height.toFixed(2), s = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /I Do Q';
      obj(i, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + W + ' ' + H + ']/Resources<</XObject<</I ' + (i + 1) + ' 0 R>>>>/Contents ' + (i + 2) + ' 0 R>>'); obj(i + 1, '<</Type/XObject/Subtype/Image/Width ' + c.width + '/Height ' + c.height + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>stream\n', jpg, '\nendstream'); obj(i + 2, '<</Length ' + s.length + '>>stream\n' + s + '\nendstream'); c.width = 0;
    }
    obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Count ' + N + '/Kids[' + r.pages.map(p => 3 + (p.n - 1) * 3 + ' 0 R').join(' ') + ']>>'); const x = size, all = N * 3 + 3; put('xref\n0 ' + all + '\n0000000000 65535 f \n' + Array.from({ length: all - 1 }, (_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer<</Size ' + all + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF');
    saveAs(r.paper.title.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 80).trim() + '（带标注）.pdf', new Blob(parts, { type: 'application/pdf' })); say('已导出带标注的 PDF');
  }

  /* ---------- wiring ---------- */
  window.moreRows = () => [['画笔', 'D', () => setPen(true)], ['给这一页加书签', 'B', () => bookmark()], ['专注模式', 'Z', () => focusView(true)], ['导出带标注的 PDF', '', printed]];
  const drawOld = draw; window.draw = async p => { await drawOld(p); if (p.ready && R) { ribbon(p); inkOn(p); } };
  const closeOld = closeDoc; window.closeDoc = () => { if (pen.on) setPen(false); keepTime(); trail = []; quiet = true; backB.hidden = true; document.body.classList.remove('focus'); body.replaceChildren(); closeOld(); };
  const showOld = show; window.show = async (doc, p) => { quiet = true; setRail(!small() && pref.get('railOn', '0') === '1'); await showOld(doc, p); const r = R; if (!r || r.paper !== p) return; r.kept = true; quiet = false; r.pages.forEach(q => { if (q.ready) { ribbon(q); inkOn(q); } }); drawRail(); r.textReady.then(() => { if (R !== r) return; facts(); setTimeout(() => r.figs?.then(() => R === r && facts()), 0); }); };
  const marksDraw = drawMarks; window.drawMarks = () => { marksDraw(); if (R?.kept) { R.pages.forEach(q => { if (q.ready && !pen.on) { ribbon(q); inkOn(q); } }); if (railTab === 'marks' && !rail.contains(document.activeElement)) drawRail(); } };
  $('keys').querySelector('dl').append(...[['双击', '查单词'], ['O', '目录、页面和书签'], ['D', '画笔'], ['B', '给这一页加书签'], ['R', '回到跳转前的位置'], ['Z', '专注模式']].flatMap(([k, t]) => [el('dt', {}, el('kbd', { textContent: k })), el('dd', { textContent: t })]));
  addEventListener('keydown', e => {
    if (!R || e.isComposing || typing(e)) return; if (e.key === 'Escape') { if (pen.on) setPen(false); else if (document.body.classList.contains('focus')) focusView(false); return; } if ((e.metaKey || e.ctrlKey) && e.key === 'z' && pen.on) { e.preventDefault(); return undo(); } if (e.ctrlKey || e.metaKey || e.altKey) return;
    const f = { o: () => setRail(rail.hidden), d: () => setPen(!pen.on), b: () => bookmark(), r: comeBack, z: () => focusView() }[e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); }
  });
})();
