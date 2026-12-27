/* Saving. Everything stays in this browser (IndexedDB). The cloud branch is used only when the page runs inside Claude. */
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const say = msg => { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('on'), 3800); };
const pref = { get(k, d) { try { return localStorage.getItem('margin.' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('margin.' + k, v); } catch {} } };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const use = name => (window.claude?.use ? window.claude.use(name).catch(() => null) : Promise.resolve(null));
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, null))]);

const idb = (() => {
  let open;
  const db = () => open ??= new Promise((ok, no) => {
    const r = indexedDB.open('margin', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('files'); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const run = async (store, mode, fn) => {
    const d = await db();
    return new Promise((ok, no) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); });
  };
  return {
    get: (s, k) => run(s, 'readonly', o => o.get(k)), set: (s, k, v) => run(s, 'readwrite', o => o.put(v, k)), del: (s, k) => run(s, 'readwrite', o => o.delete(k)),
    async prefix(p) { const range = IDBKeyRange.bound(p, p + '\uffff'); const [ks, vs] = [await run('kv', 'readonly', o => o.getAllKeys(range)), await run('kv', 'readonly', o => o.getAll(range))]; return ks.map((k, i) => ({ ...vs[i], id: k.slice(p.length) })); }
  };
})();

const Store = {
  cloud: null, assets: null, mode: 'none',
  ready: null,
  start() {
    return this.ready ??= (async () => {
      const [db, user] = await within(Promise.all([use('db'), use('user')]), 12000) || [];
      const id = db && user ? await within(user.id(), 8000) : null;
      if (id) { this.cloud = db; this.base = 'data/users/' + id; this.mode = 'cloud'; }
      else this.mode = 'browser';
      use('assets').then(a => this.assets = a);
    })();
  },
  col(c) { return this.cloud.collection(this.base + (c ? '/' + c : '')); },
  async list(c) {
    await this.start();
    if (this.cloud) return (await this.col(c).get()).docs.map(d => ({ ...d.data(), id: d.data().id ?? d.id }));
    return idb.prefix(c + '|').catch(() => []);
  },
  waiting: new Map(),
  /* one write at a time per document; only the newest value is sent */
  set(c, id, value) {
    const key = c + '|' + id, w = this.waiting.get(key);
    const clean = value && JSON.parse(JSON.stringify(value)); if (clean) clean.id = id;
    if (w) { w.next = clean; return w.done; }
    const job = { next: clean }; this.waiting.set(key, job);
    return job.done = (async () => {
      await this.start();
      try {
        while (job.next !== undefined) { const v = job.next; job.next = undefined; if (this.cloud) { const ref = this.cloud.doc(this.base + '/' + (c ? c + '/' : '') + id); v === null ? await ref.delete() : await ref.set(v); } else v === null ? await idb.del('kv', key) : await idb.set('kv', key, v); }
      } catch (e) { console.warn('save failed', key, e); say('这次修改没有保存成功。请检查网络后重试。'); }
      finally { this.waiting.delete(key); }
    })();
  },
  del(c, id) { return this.set(c, id, null); },
  async saveFile(paper, buf) {
    let kept = false;
    try { await idb.set('files', paper.id, buf); kept = true; } catch {}
    await this.start(); await within(use('assets').then(a => this.assets = a), 12000);
    if (this.assets && !paper.blob && buf.byteLength <= 32 * 2 ** 20)
      try { paper.blob = (await this.assets.upload(new Blob([buf], { type: 'application/pdf' }))).id; kept = true; } catch (e) { console.warn('upload', e); }
    return kept;
  },
  async loadFile(paper) {
    try { const b = await idb.get('files', paper.id); if (b) return b; } catch {}
    if (!paper.blob) return null;
    try { const r = await fetch('/_blob/' + paper.blob); if (!r.ok) return null; const b = await r.arrayBuffer(); idb.set('files', paper.id, b).catch(() => {}); return b; } catch { return null; }
  },
  async dropPaper(p) {
    for (const c of ['marks', 'ai', 'chat']) for (const d of await this.list(p.id + '/' + c)) await this.del(p.id + '/' + c, d.id);
    await this.del('', p.id); idb.del('files', p.id).catch(() => {});
    if (p.blob && this.assets) this.assets.delete(p.blob).catch(() => {});
  }
};
