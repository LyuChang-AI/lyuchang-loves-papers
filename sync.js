/* Sync between devices through the reader's own private GitHub repository. The access key stays in this browser.
   Each paper is one file: data/<paper>.json. A copy of what was last synced tells apart "changed here", "changed there" and "deleted". */
(() => {
  const css = '#sync{border:0;border-radius:16px;padding:26px;width:min(480px,calc(100vw - 24px));max-height:calc(100dvh - 24px);background:var(--bg);color:var(--ink);box-shadow:0 12px 40px #0006}#sync::backdrop{background:#0008}#sync h2{margin:0 0 6px;font-size:21px}#sync ol{margin:12px 0;padding-inline-start:1.3em;font-size:15px;line-height:1.65}#sync li{margin:7px 0}#sync label:not(.check label){display:block;font-weight:600;font-size:15px;margin:12px 0 4px}#sync .bad{color:light-dark(#b00030,#ff9db4);font-size:15px;margin:10px 0}#sync .bad:empty{display:none}#syncState{font-size:15px;background:var(--field);border-radius:10px;padding:10px 13px;margin:12px 0}'
    + '#syncBtn{display:inline-flex;align-items:center;gap:7px}#syncBtn::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--soft);opacity:.5}#syncBtn[data-s=ok]::before{background:#16a34a;opacity:1}#syncBtn[data-s=busy]::before{background:#f59e0b;opacity:1}#syncBtn[data-s=bad]::before{background:#e11d48;opacity:1}[data-view=read] #syncBtn{display:none}@media(max-width:480px){.brand small{display:none}}';
  document.head.append(el('style', { textContent: css }));
  const API = 'https://api.github.com', NAME = 'lyuchang-papers-data', MAX = 40 * 2 ** 20;
  let cfg = null; try { cfg = JSON.parse(localStorage.getItem('margin.sync')); } catch {} if (!cfg?.repo || !cfg.token) cfg = null;
  const keepCfg = () => { try { cfg ? localStorage.setItem('margin.sync', JSON.stringify(cfg)) : localStorage.removeItem('margin.sync'); } catch {} };

  /* ---------- talking to GitHub ---------- */
  const MSG = { 401: '密钥无效或已过期。请重新生成一个，再填进来。', 403: 'GitHub 拒绝了这次请求。请检查密钥的 Contents 权限是不是 Read and write；如果是，请过几分钟再试。', 404: '找不到这个仓库。请检查名字，并确认密钥里选了它。' };
  async function hub(path, { method = 'GET', body, raw, c = cfg } = {}) {
    let r; try { r = await fetch(API + '/repos/' + c.repo + path, { method, cache: 'no-store', headers: { authorization: 'Bearer ' + c.token, accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); } catch { throw { net: true, message: '没有连上 GitHub。联网后会自动再试。' }; }
    if (!r.ok) throw { status: r.status, message: MSG[r.status] || 'GitHub 返回了错误 ' + r.status + '。稍后会自动再试。' }; return raw ? r : r.status === 204 ? null : r.json();
  }
  const b64 = async blob => (await toB64(blob)).split(',')[1], text64 = s => b64(new Blob([s]));
  const put = async (path, content, sha, message) => (await hub('/contents/' + path, { method: 'PUT', body: { message, content, ...(sha ? { sha } : {}) } })).content.sha;
  const remove = (path, sha, message) => hub('/contents/' + path, { method: 'DELETE', body: { message, sha } }).catch(e => { if (e.status !== 404) throw e; });
  async function tree() { // every file of the repository with its fingerprint
    let j; try { j = await hub('/git/trees/' + encodeURIComponent(cfg.branch || 'main') + '?recursive=1'); } catch (e) { if (e.status !== 404 && e.status !== 409) throw e; const i = await hub(''); if (i.default_branch && i.default_branch !== cfg.branch) { cfg.branch = i.default_branch; keepCfg(); try { j = await hub('/git/trees/' + encodeURIComponent(cfg.branch) + '?recursive=1'); } catch (x) { if (x.status !== 404 && x.status !== 409) throw x; } } }
    return new Map((j?.tree || []).filter(t => t.type === 'blob').map(t => [t.path, t.sha]));
  }

  /* ---------- the notes of this browser, grouped by paper ---------- */
  const PID = /^p[a-z0-9]{1,40}$/, sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter(k => k !== 'box' && v[k] !== undefined).sort().map(k => [k, sorted(v[k])])) : v, flat = v => JSON.stringify(sorted(v));
  const mark = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  function place1(key) { // database key -> [group, item]
    let m = key.match(/^\|(p[a-z0-9]+)$/); if (m) return [m[1], 'paper']; m = key.match(/^(p[a-z0-9]+)\/(marks|ai|chat)\|(.+)$/s); if (m) return [m[1], m[2] + '|' + m[3]]; m = key.match(/^want\|(.+)$/s); return m ? ['want', 'want|' + m[1]] : null;
  }
  const dbKey = (g, item) => item === 'paper' ? '|' + g : g === 'want' ? item : g + '/' + item;
  async function mine() {
    await Promise.all([...Store.waiting.values()].map(j => j.done)); const out = new Map(); for (const v of await idb.prefix('')) { const at = place1(v.id); if (!at) continue; const val = { ...v, id: v.id.split('|').pop() }; if (!out.has(at[0])) out.set(at[0], {}); out.get(at[0])[at[1]] = val; }
    for (const [g, items] of out) if (g !== 'want' && !items.paper) out.delete(g); return out;
  }
  const file = items => JSON.stringify({ v: 1, items: sorted(items) }, null, 1);
  function parse(text, g) { const j = JSON.parse(text), out = {}; if (j?.v !== 1 || !j.items) throw { message: '仓库里的文件格式不对：' + g }; for (const [k, v] of Object.entries(j.items)) if (v && typeof v === 'object' && !Array.isArray(v) && (g === 'want' ? /^want\|/.test(k) : k === 'paper' || /^(marks|ai|chat)\|/.test(k))) out[k] = v; if (g !== 'want' && (!out.paper || out.paper.id !== g || typeof out.paper.title !== 'string' || !(out.paper.pages > 0))) throw { message: '仓库里的文件不完整：' + g }; return out; }

  /* ---------- merging ---------- */
  const both = (a, b) => { a = a || ''; b = b || ''; return a === b || a.includes(b) ? a : b.includes(a) ? b : a + '\n\n（另一台设备上写的）\n' + b; };
  const days2 = (a, b) => { const o = { ...a }; for (const k in b || {}) o[k] = Math.max(o[k] || 0, b[k]); return o; }, byKey = (a, b, id) => [...new Map([...(b || []), ...(a || [])].map(x => [x[id], x])).values()];
  function join2(k, l, r) { // the same thing was changed on both sides: nothing written is thrown away
    if (k === 'paper') { const n = (l.opened || 0) >= (r.opened || 0) ? l : r, o = n === l ? r : l; return { ...o, ...n, meta: n.meta?.doi ? n.meta : o.meta || n.meta, ...(l.days || r.days ? { days: days2(l.days, r.days) } : {}) }; }
    if (k.startsWith('ai|ink-')) return { ...l, list: byKey(l.list, r.list, 'id') }; if (k === 'ai|bookmarks') return { ...l, list: byKey(l.list, r.list, 'n') };
    if (k.startsWith('marks|')) return { ...r, ...l, note: l.auto && !r.auto ? r.note : r.auto && !l.auto ? l.note : both(l.note, r.note), auto: !!(l.auto && r.auto) };
    if (k === 'ai|my-notes') { const m = new Map((l.list || []).map(n => [n.id, n])); for (const n of r.list || []) m.set(n.id, m.has(n.id) ? { ...n, ...m.get(n.id), text: both(m.get(n.id).text, n.text) } : n); return { ...l, list: [...m.values()] }; }
    if (k.startsWith('ai|cmp-')) return { ...l, cells: { ...r.cells, ...l.cells } }; return (r.at || 0) > (l.at || 0) ? r : l;
  }
  function merge(local, remote, base) {
    const out = {}; for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const l = local[k], r = remote[k], lh = l && mark(flat(l)), rh = r && mark(flat(r)), b = base[k];
      if (l && r) out[k] = lh === rh || rh === b ? l : lh === b ? r : join2(k, l, r); else if (l) { if (b !== lh) out[k] = l; } else if (b !== rh) out[k] = r; // a side that did not change follows a deletion on the other
    } return out;
  }

  /* ---------- writing what came in, also into the open paper ---------- */
  async function take(g, before, after) {
    const change = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(k => (before[k] ? flat(before[k]) : '') !== (after[k] ? flat(after[k]) : '')); if (!change.length) return;
    for (const k of change) { const key = dbKey(g, k), now = await idb.get('kv', key); if (Store.waiting.has(key) || (now ? flat({ ...now, id: key.split('|').pop() }) : '') !== (before[k] ? flat(before[k]) : '')) throw { again: true }; after[k] ? await idb.set('kv', key, after[k]) : await idb.del('kv', key); }
    if (g === 'want') return window.reloadWants?.();
    const old = papers.find(p => p.id === g); if (after.paper) { if (old) { const { page, opened, days } = old; Object.assign(old, after.paper); if (days || old.days) old.days = days2(days, old.days); if (R?.paper === old) Object.assign(old, { page, opened }); } else papers.push({ ...after.paper }); }
    if (R?.paper.id !== g) return; let m = 0, a = 0, c = 0;
    for (const k of change) { const i = k.indexOf('|'), kind = k.slice(0, i), id = k.slice(i + 1), v = after[k]; if (kind === 'marks') { m = 1; const o = R.marks.get(id); v ? o ? Object.assign(o, v) : R.marks.set(id, { ...v }) : R.marks.delete(id); } if (kind === 'ai') { a = 1; const o = R.ai.get(id); if (id === 'my-notes' && o && v) { const was = new Map(o.list.map(n => [n.id, n])); o.list = v.list.map(n => was.has(n.id) ? Object.assign(was.get(n.id), n) : n); } else v ? R.ai.set(id, v) : R.ai.delete(id); } if (kind === 'chat') { c = 1; R.turns = R.turns.filter(t => t.id !== id); if (v) R.turns.push(v); } }
    if (m || a) drawMarks(); if (a) drawGuide(); if (c) { R.turns.sort((x, y) => x.at - y.at); if (!running.has('chat')) drawChat(); }
  }

  /* ---------- one round ---------- */
  let busy = null, state = { s: cfg ? 'ok' : '', text: cfg ? '等待同步' : '' }, dueT = 0, due = 0, last = 0;
  const show1 = (s, text) => { state = { s, text }; $('syncBtn').dataset.s = s; $('syncBtn').title = text; $('syncState').textContent = text; $('syncState').hidden = !cfg; };
  async function round() {
    const base = await idb.get('files', 'sync:base').catch(() => null), B = base?.repo === cfg.repo ? base : { repo: cfg.repo, groups: {} }, save = () => idb.set('files', 'sync:base', B); let changed = false;
    const local = await mine(), there = await tree(), G = new Set([...local.keys(), ...Object.keys(B.groups)]); for (const p of there.keys()) { const m = p.match(/^data\/(p[a-z0-9]+|want)\.json$/); if (m) G.add(m[1]); }
    const gone = await idb.get('files', 'sync:gone').catch(() => null) || {}; for (const g of Object.keys(B.groups)) if (g === 'want' ? !local.size && !Object.keys(gone).length : !local.has(g) && !gone[g]) delete B.groups[g]; // only what the reader deleted by hand is deleted there: an emptied browser never empties the repository
    let n = 0; for (const g of G) {
      if (g !== 'want' && !PID.test(g)) continue; show1('busy', '正在同步笔记（' + ++n + ' / ' + G.size + '）…');
      const path = 'data/' + g + '.json', sha = there.get(path), b = B.groups[g], l = local.get(g), lh = l && mark(file(l)), title = l?.paper?.title?.slice(0, 60) || (g === 'want' ? '想读清单' : g);
      const seen = b && (sha === b.sha || (b.old?.includes(sha) && Date.now() - b.at < 120000)); // GitHub can answer with the version before our own last save for a moment
      if (seen && lh === b.all) continue; if (!l && !sha) { delete B.groups[g]; continue; }
      if (!l && seen) { await remove(path, b.sha, '删除 ' + g); const pdf = there.get('pdf/' + g + '.pdf'); if (pdf) { await remove('pdf/' + g + '.pdf', pdf, '删除 PDF ' + g); there.delete('pdf/' + g + '.pdf'); } delete B.groups[g]; await save(); delete gone[g]; await idb.set('files', 'sync:gone', gone); continue; }
      if (l && b && !sha && lh === b.all) { if (R?.paper.id === g) continue; await take(g, l, {}); papers = papers.filter(p => p.id !== g); for (const k of [g, 'thumb:' + g]) await idb.del('files', k); delete B.groups[g]; await save(); changed = true; local.delete(g); continue; }
      let out = l || {}, now = sha; if (sha && !seen) { const r = parse(await (await hub('/git/blobs/' + sha, { raw: true })).text(), g); out = merge(l || {}, r, (l && b?.items) || {}); if (g !== 'want' && !out.paper) out.paper = l?.paper || r.paper; await take(g, l || {}, out); changed = true; if (flat(out) !== flat(r)) now = await put(path, await text64(file(out)), sha, '更新 ' + title); } else if (l) now = await put(path, await text64(file(out)), seen ? b.sha : sha, '更新 ' + title); else continue;
      B.groups[g] = { sha: now, at: Date.now(), old: [...(b?.old || []), b?.sha].filter(x => x && x !== now).slice(-8), all: mark(file(out)), items: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, mark(flat(v))])) }; await save(); local.set(g, out);
    }
    cfg.files = {}; for (const [p, s] of there) { const m = p.match(/^pdf\/(p[a-z0-9]+)\.pdf$/); if (m) cfg.files[m[1]] = 1; }
    if (cfg.pdf !== false) { const todo = papers.filter(p => !cfg.files[p.id]); let i = 0; for (const p of todo) { i++; const f = await idb.get('files', p.id).catch(() => null); if (!f) continue; if (f.byteLength > MAX) { cfg.big = p.title.slice(0, 30); continue; } show1('busy', '正在上传 PDF（' + i + ' / ' + todo.length + '）…'); await put('pdf/' + p.id + '.pdf', await b64(new Blob([f])), undefined, 'PDF ' + p.title.slice(0, 60)).catch(e => { if (e.status !== 422 && e.status !== 409) throw e; }); cfg.files[p.id] = 1; } }
    keepCfg(); if (changed && !R) drawHome();
  }
  const clock = () => new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  function sync(byHand) {
    if (!cfg) return Promise.resolve(false); if (busy) return busy; clearTimeout(dueT); due = 0; show1('busy', '正在同步…');
    const work = async () => { for (let n = 0; ; n++) try { await round(); return; } catch (e) { if (n < 3 && (e?.again || e?.status === 409 || e?.status === 422)) { await new Promise(r => setTimeout(r, 700 * (n + 1))); continue; } throw e; } };
    return busy = (navigator.locks ? navigator.locks.request('lyuchang-sync', work) : work()).then(() => { last = Date.now(); show1('ok', '已同步，' + clock() + (cfg?.big ? '。《' + cfg.big + '…》的 PDF 超过 40 MB，没有上传' : '')); return true; }, e => { console.warn('sync', e?.status || '', e?.message || e); if (cfg) show1('bad', e?.message && (e.status || e.net || !(e instanceof Error)) ? e.message : '这次没有同步成功。稍后会自动再试。'); if (byHand && cfg) say(state.text); if (!e?.status || e.status >= 500) later(180); return false; }).finally(() => { busy = null; if (due) later(20); });
  }
  function later(sec) { if (!cfg) return; if (busy) { due = 1; return; } const at = Date.now() + sec * 1000; if (due > Date.now() && due <= at) return; due = at; clearTimeout(dueT); dueT = setTimeout(() => sync(), sec * 1000); }
  const setOld = Store.set; Store.set = function (c, id, v) { const r = setOld.call(this, c, id, v); later(c === '' && v && (cfg?.files?.[id] || cfg?.pdf === false) ? 180 : 20); return r; }; // reading on only moves the bookmark, so that can wait
  document.addEventListener('visibilitychange', () => { if (!cfg) return; if (document.hidden) { if (due) sync(); } else if (Date.now() - last > 60000) sync(); }); addEventListener('online', () => sync()); setInterval(() => { if (cfg && !document.hidden && Date.now() - last > 280000) sync(); }, 60000);
  const dropOld = Store.dropPaper; Store.dropPaper = async function (p) { const v = await idb.get('files', 'sync:gone').catch(() => null) || {}; v[p.id] = Date.now(); await idb.set('files', 'sync:gone', v).catch(() => {}); return dropOld.call(this, p); };
  const loadOld = Store.loadFile; Store.loadFile = async function (p) { // a paper added on another device is fetched when it is opened
    const b = await loadOld.call(this, p); if (b || !cfg?.files?.[p.id]) return b; homeMsg('正在从你的 GitHub 下载《' + p.title + '》…'); try { const f = await (await hub('/contents/pdf/' + p.id + '.pdf', { raw: true })).arrayBuffer(); await idb.set('files', p.id, f).catch(() => {}); return f; } catch (e) { console.warn('pdf', e); return null; }
  };

  /* ---------- window ---------- */
  const link = (href, t) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent: t });
  const repo = el('input', { id: 'syncRepo', placeholder: '你的用户名/' + NAME, autocapitalize: 'off', spellcheck: false, autocomplete: 'off' }), key = el('input', { id: 'syncKey', type: 'password', placeholder: 'github_pat_…', name: 'github-sync-token', autocomplete: 'new-password', spellcheck: false }), pdf = el('input', { type: 'checkbox', id: 'syncPdf', checked: cfg?.pdf !== false }), bad = el('p', { className: 'bad', role: 'alert' }), go = el('button', { className: 'main', textContent: '开始同步' });
  const form = el('form', {}, el('ol', {}, el('li', {}, link('https://github.com/new?name=' + NAME + '&visibility=private&description=' + encodeURIComponent('吕畅爱文献的论文和笔记'), '新建一个仓库'), '，确认选的是 Private（私有），点 Create repository。'), el('li', {}, link('https://github.com/settings/personal-access-tokens/new?name=lyuchang-sync&description=' + encodeURIComponent('Sync notes') + '&expires_in=365&contents=write', '生成一个密钥'), '。GitHub 可能会先发邮件验证是你本人。Repository access 选 Only select repositories，再选刚建的仓库，然后点 Generate token。'), el('li', {}, '把仓库名和密钥填在下面。换设备时，再填一次同样的内容就行。')),
    el('label', { htmlFor: 'syncRepo', textContent: '仓库' }), repo, el('label', { htmlFor: 'syncKey', textContent: '密钥' }), key, bad, el('div', { className: 'row' }, el('span'), go));
  const on = el('div', {}, el('p', { className: 'quiet', id: 'syncWhere' }), el('div', { className: 'row wrap' }, btn('现在同步', () => sync(true), 'main'), btn('断开', () => { cfg = null; keepCfg(); clearTimeout(dueT); draw1(); say('已断开。论文和笔记还在这台设备和 GitHub 上。'); })));
  const box = el('dialog', { id: 'sync' }, el('h2', { textContent: '多设备同步' }), el('p', { className: 'quiet', textContent: '把论文、笔记、高亮和译文存到你自己的私有 GitHub 仓库，电脑和手机都能接着看。API key 不会同步。' }), el('p', { id: 'syncState', role: 'status' }), form, on, el('p', { className: 'check' }, pdf, el('label', { htmlFor: 'syncPdf', textContent: 'PDF 也一起同步' })), el('div', { className: 'row' }, el('span'), btn('关闭', () => box.close()))); document.body.append(box);
  const open = btn('同步', () => { key.value = ''; draw1(); box.showModal(); }); open.id = 'syncBtn'; $('setBtn').before(open); pdf.onchange = () => { if (cfg) { cfg.pdf = pdf.checked; keepCfg(); if (pdf.checked) sync(); } };
  function draw1() { form.hidden = !!cfg; on.hidden = !cfg; bad.textContent = ''; $('syncWhere').textContent = cfg ? '存放在 ' + cfg.repo + '。有改动后会自动同步，打开网页时也会。' : ''; if (!cfg) show1('', ''); else show1(state.s || 'ok', state.text || '等待同步'); }
  form.onsubmit = async e => {
    e.preventDefault(); bad.textContent = ''; const name = repo.value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$|\/+$/g, ''), token = key.value.trim(); if (!/^[\w.-]+\/[\w.-]+$/.test(name)) return bad.textContent = '仓库要写成“用户名/仓库名”，例如 LyuChang-AI/' + NAME + '。'; if (!token) return bad.textContent = '请填写密钥。'; if (!/^(github_pat_|ghp_)\w+$/.test(token)) return bad.textContent = '这不是 GitHub 密钥。它以 github_pat_ 开头，不是 AI 服务的 API key。'; go.disabled = true;
    try { const c = { repo: name, token }, i = await hub('', { c }); if (!i.private) return bad.textContent = '这个仓库是公开的，所有人都能看到你的笔记。请先在 GitHub 上把它改成 Private。'; if (i.permissions && !i.permissions.push) return bad.textContent = '这个密钥只能读，不能写。生成时 Contents 要选 Read and write。'; cfg = { ...c, repo: i.full_name || name, branch: i.default_branch || 'main', pdf: pdf.checked, files: {} }; keepCfg(); key.value = ''; draw1(); if (await sync(true)) say('同步好了'); } catch (x) { bad.textContent = x?.message || '没有连接成功。请重试。'; } finally { go.disabled = false; }
  };
  $('backupOut').closest('.row').after(el('div', { className: 'row wrap' }, btn('设置多设备同步', () => { $('settings').close('no'); key.value = ''; draw1(); box.showModal(); }))); draw1(); window.Sync = { now: () => sync(true), merge, get on() { return !!cfg; } };
  started.then(() => sync());
})();
