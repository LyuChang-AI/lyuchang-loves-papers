/* Home screen, tabs, panel size, and opening or restoring a paper. */
{
  const X = (n, w) => Array.from({ length: n }, (_, i) => w[i % w.length]);
  const rows = X(23, [280, 288, 274, 286, 180]), hot = { 4: ['#ffe033', '研究什么', 0, 2], 9: ['#86d0ff', '怎么验证', 0, 2], 14: ['#b4ee6b', '发现了什么', 0, 2], 19: ['#ffa6c5', '不能说明什么', 0, 2] };
  let s = '<rect x="56" y="44" width="230" height="11" fill="#15161a"/><rect x="56" y="62" width="150" height="11" fill="#15161a"/>', l = '';
  rows.forEach((w, i) => { const y = 92 + i * 18.5, h = Object.entries(hot).find(([k, v]) => i >= +k && i < +k + v[3]); if (h) s += `<rect x="50" y="${y - 6}" width="${w - (i % 2 ? 60 : 0) + 10}" height="19" fill="${h[1][0]}"/>`; s += `<rect x="56" y="${y}" width="${w - (h && i % 2 ? 60 : 0)}" height="6" fill="${h ? '#15161a' : '#c4c6cd'}"/>`; });
  Object.entries(hot).forEach(([k, v]) => { const y = 92 + k * 18.5 - 16; l += `<path d="M348 ${y + 8} H384" stroke="#15161a" stroke-width="2"/><text x="392" y="${y + 14}" font-family="Hanken Grotesk,PingFang SC,Microsoft YaHei,sans-serif" font-weight="700" font-size="19" fill="#15161a">${v[1]}</text>`; });
  $('lines').innerHTML = s; $('labels').innerHTML = l;
}
let papers = [];
const view = v => { document.body.dataset.view = v; };
const slug = fp => 'p' + String(fp).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24);
const homeMsg = t => { $('homeMsg').textContent = t; };

function drawHome() {
  papers.sort((a, b) => (b.opened || 0) - (a.opened || 0));
  $('list').replaceChildren(...papers.map(p => {
    const bar = el('b'); bar.style.width = Math.round((p.page || 1) / p.pages * 100) + '%';
    const x = btn('删除', () => showPop([el('p', { textContent: `删除《${p.title}》以及它的标注、笔记和问答？` }), el('div', { className: 'acts' }, btn('删除论文', () => { hidePop(); papers = papers.filter(q => q !== p); drawHome(); Store.dropPaper(p).catch(() => say('论文没有删除成功')); }, 'main'), btn('保留', hidePop))], x.getBoundingClientRect(), { stay: true })); x.ariaLabel = '删除 ' + p.title;
    return el('div', { className: 'paper' }, btn(p.title, () => openPaper(p)), el('div', { className: 'prog', textContent: `第 ${p.page || 1} / ${p.pages} 页` }, el('i', {}, bar)), x);
  }));
  if (!papers.length) $('list').append(el('p', { className: 'quiet', textContent: '打开过的论文会列在这里，并记住你的阅读位置、标注和笔记。' }));
  $('where').textContent = Store.mode === 'browser' ? '仅保存在当前浏览器中。' : '';
}
function guessTitle(meta, first, name) {
  const t = (meta?.info?.Title || '').trim(); if (t.length > 12 && !/\.(docx?|tex|dvi|pdf|indd)$|^(microsoft word|untitled|arxiv:|doi:|paper title)/i.test(t)) return t.slice(0, 220);
  const items = first.items.filter(i => i.str.trim() && Math.abs(i.transform[1]) < 1), top = items.slice(0, 80), size = i => Math.hypot(i.transform[2], i.transform[3]), big = Math.max(0, ...top.filter(i => i.str.trim().length > 2).map(size));
  const s = top.filter(i => Math.abs(size(i) - big) < 1).map(i => i.str).join(' ').replace(/\s+/g, ' ').trim(); return (s.length > 11 ? s : name.replace(/\.pdf$/i, '')).slice(0, 220);
}
async function addFile(file, open) {
  const buf = await file.arrayBuffer(); let doc;
  try { doc = await loadPdf(buf); } catch (e) { return homeMsg(e?.name === 'PasswordException' ? `“${file.name}”设有密码。请另存一份不带密码的文件再打开。` : `“${file.name}”无法作为 PDF 读取。请重新下载后再试。`); }
  await started; const id = slug(doc.fingerprints[0]); let p = papers.find(q => q.id === id);
  if (!p) { const page = await doc.getPage(1); p = { id, title: guessTitle(await doc.getMetadata().catch(() => null), await page.getTextContent(), file.name), pages: doc.numPages, page: 1, added: Date.now(), opened: Date.now(), blob: null }; papers.push(p); }
  Store.saveFile(p, buf).then(kept => { if (!papers.includes(p)) return; Store.set('', p.id, p); if (!kept) say('PDF 文件没有保存下来，下次需要重新选择。'); });
  drawHome(); if (open) await show(doc, p); else doc.destroy();
}
async function addFiles(files) {
  const pdfs = [...files].filter(f => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)); if (!pdfs.length) { view('home'); return homeMsg('这不是 PDF。请选择以 .pdf 结尾的文件。'); }
  homeMsg(pdfs.length > 1 ? `正在添加 ${pdfs.length} 篇论文…` : `正在打开“${pdfs[0].name}”…`); let bad = false; const was = $('homeMsg').textContent;
  for (const f of pdfs) { await addFile(f, pdfs.length === 1); bad ||= $('homeMsg').textContent !== was; } if (!bad) homeMsg('');
}
async function openPaper(p) {
  homeMsg(`正在打开《${p.title}》…`); const buf = await Store.loadFile(p);
  if (!buf) return homeMsg(`这台设备上没有《${p.title}》的 PDF。重新选择该文件，标注和笔记会恢复。`);
  try { await show(await loadPdf(buf), p); homeMsg(''); } catch (e) { console.warn(e); homeMsg(`《${p.title}》打不开。请重新选择 PDF。`); }
}
async function show(doc, p) {
  view('read'); $('home').scrollTop = 0; running.forEach(c => c.abort()); running.clear(); live.clear(); drawn = null; pending = null; drawAttach(); $('autoMsg').textContent = ''; $('refFind').value = '';
  await openDoc(doc, p); const r = R; p.opened = Date.now(); if (location.hash !== '#' + p.id) location.hash = p.id;
  drawGuide(); drawChat(); drawMarks(); drawRefs(); showTab(pref.get('tab', 'guide')); r.textReady.then(() => R === r && (drawRefs(), drawMarks()));
  const [marks, ai, chat] = await Promise.all(['marks', 'ai', 'chat'].map(c => Store.list(p.id + '/' + c).catch(e => { console.warn(e); say('已保存的笔记没有载入成功'); return []; }))); if (R !== r) return;
  marks.forEach(m => r.marks.has(m.id) || r.marks.set(m.id, m)); ai.forEach(a => r.ai.has(a.id) || r.ai.set(a.id, a)); r.turns = [...chat.sort((a, b) => a.at - b.at), ...r.turns.filter(t => !chat.some(c => c.id === t.id))];
  if (!running.has('chat')) drawChat(); drawGuide(); drawMarks(); drawRefs();
}
function goHome() { closeDoc(); view('home'); drawHome(); if (location.hash && location.hash !== '#papers') location.hash = 'papers'; }
$('goHome').onclick = goHome;
$('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addFiles(f); };
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
addEventListener('hashchange', () => { const id = location.hash.slice(1); if (R && id !== R.paper.id && !papers.some(p => p.id === id)) goHome(); else { const p = papers.find(q => q.id === id); if (p && R?.paper !== p) openPaper(p); } });

/* tabs and panel size */
const panel = $('panel');
function showTab(t) { document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === t)); document.querySelectorAll('[data-pane]').forEach(s => s.hidden = s.dataset.pane !== t); pref.set('tab', t); panel.classList.remove('min'); if (t === 'chat') $('turns').scrollTop = 1e9; }
$('tabs').addEventListener('click', e => { const t = e.target.dataset.tab; if (!t) return; if (innerWidth <= 860 && e.target.getAttribute('aria-current') === 'true' && !panel.classList.contains('min')) { panel.classList.remove('full'); panel.classList.add('min'); $('tall').textContent = '展开'; } else showTab(t); });
$('tall').onclick = () => { panel.classList.remove('min'); $('tall').textContent = panel.classList.toggle('full') ? '收起' : '展开'; };
const width = w => { w = Math.max(320, Math.min(innerWidth - 380, w)); document.documentElement.style.setProperty('--panel', w + 'px'); pref.set('panel', w); };
if (pref.get('panel')) width(+pref.get('panel'));
$('grip').onpointerdown = e => { e.preventDefault(); const g = e.target; g.setPointerCapture(e.pointerId); g.onpointermove = ev => width(innerWidth - ev.clientX); g.onpointerup = () => g.onpointermove = null; };
$('grip').onkeydown = e => { const d = { ArrowLeft: 24, ArrowRight: -24 }[e.key]; if (d) width(panel.offsetWidth + d); };

const started = (async () => {
  if (document.readyState === 'loading') await new Promise(r => addEventListener('DOMContentLoaded', r, { once: true })); // the scripts after this one add to the home screen and the reader
  try { await Store.start(); papers = await Store.list(''); } catch (e) { console.warn(e); homeMsg('已保存的论文没有载入成功。请刷新页面重试。'); }
  drawHome();
})();
startAI(); started.then(() => { const p = papers.find(q => '#' + q.id === location.hash); if (p && !R) openPaper(p); });
