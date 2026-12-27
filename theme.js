/* Paper cards on the home screen show the first page. Pictures are made once and kept in this browser. */
(() => {
  const urls = new Map(), making = new Map();
  async function picture(p) {
    if (urls.has(p.id)) return urls.get(p.id); const k = 'thumb:' + p.id; let b = await idb.get('files', k).catch(() => null);
    if (!b) {
      const buf = await idb.get('files', p.id).catch(() => null); if (!buf) return null; const doc = await loadPdf(buf);
      try { const page = await doc.getPage(1), v = page.getViewport({ scale: 460 / page.getViewport({ scale: 1 }).width }), c = el('canvas', { width: v.width, height: Math.min(v.height, 460) }); await page.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85)); } finally { doc.destroy(); }
      if (b) idb.set('files', k, b).catch(() => {});
    }
    const u = b ? URL.createObjectURL(b) : null; urls.set(p.id, u); return u;
  }
  const once = p => { if (!making.has(p.id)) making.set(p.id, picture(p).catch(() => null).then(u => { if (!u) making.delete(p.id); return u; })); return making.get(p.id); };
  const before = drawHome; window.drawHome = () => {
    before(); [...document.querySelectorAll('#list .paper')].forEach((n, i) => { const p = papers[i]; n.firstElementChild.classList.add('open'); const s = el('div', { className: 'shot', onclick: () => openPaper(p) }); n.prepend(s); once(p).then(u => u && s.append(el('img', { src: u, alt: '' }))); });
  };
  const drop = Store.dropPaper; Store.dropPaper = p => { idb.del('files', 'thumb:' + p.id).catch(() => {}); return drop.call(Store, p); };
})();
