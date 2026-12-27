/* Standalone version: answers come straight from an AI service, with the reader's own API key.
   The key is kept in this browser only and is sent only to the service chosen in Settings.
   Never write a key into any file of this site: everything in a public repository can be read by anyone. */
const Direct = {
  cfg: { kind: 'claude', model: 'claude-sonnet-5-6', base: '', other: '', images: true, keep: true, key: '' },
  load() { for (const s of [sessionStorage, localStorage]) try { const v = JSON.parse(s.getItem('margin.ai')); if (v) return Object.assign(this.cfg, v); } catch {} },
  save() { try { sessionStorage.removeItem('margin.ai'); localStorage.removeItem('margin.ai'); (this.cfg.keep ? localStorage : sessionStorage).setItem('margin.ai', JSON.stringify(this.cfg)); } catch {} },
  ready() { const c = this.cfg; return c.kind === 'claude' ? !!c.key : !!(c.base && c.other); }
};
Direct.load();
Object.assign(TROUBLE, { bad_key: 'API key 无效或没有权限。请在“设置”里检查。', no_credit: 'API 账户余额不足。请到服务商后台充值后再试。', bad_model: '找不到这个模型。请在“设置”里检查模型名称和接口地址。', network: '连不上 AI 接口。请检查网络；如果用的是其他服务，它可能不允许网页直接访问。', overloaded: 'AI 服务暂时繁忙。请稍后再试。', rate_limited: '请求太频繁或已达到账户限额。请稍后再试。', upstream_error: '连接中断了。请重试。' });
const fail = (code, message = '') => ({ code, message });
const apiFail = msg => { TROUBLE.api_error = '接口报错：' + String(msg).slice(0, 300); return fail('api_error', msg); };

const toB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
async function* events(res) { // server-sent events -> parsed JSON
  const rd = res.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '';
  for (;;) { const { value, done } = await rd.read(); buf += value || ''; const lines = buf.split(/\r?\n/); buf = done ? '' : lines.pop(); for (const l of lines) { const d = l.match(/^data:\s*(.+)$/)?.[1]; if (d && d !== '[DONE]') yield JSON.parse(d); } if (done) return; }
}
async function post(url, headers, body, signal) {
  let res; try { res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal }); } catch (e) { throw signal?.aborted ? fail('cancelled') : fail('network', String(e)); }
  if (res.ok) return res; const raw = await res.text().catch(() => ''); let msg = raw; try { const j = JSON.parse(raw); msg = j.error?.message || j.message || raw; } catch {}
  if (/credit balance|insufficient.{0,12}(balance|quota)|billing/i.test(msg) || res.status === 402) throw fail('no_credit', msg);
  throw { 401: fail('bad_key', msg), 403: fail('bad_key', msg), 404: fail('bad_model', msg), 413: fail('prompt_too_large', msg), 429: fail('rate_limited', msg) }[res.status] || (res.status >= 500 ? fail('overloaded', msg) : apiFail(msg));
}

async function ask(input, o = {}) {
  if (!Direct.ready() && !await openSettings('先填好 AI 接口，才能开始讲解。')) throw fail('cancelled');
  if (o.signal?.aborted) throw fail('cancelled');
  const c = Direct.cfg, turns = (typeof input === 'string' ? [{ role: 'user', content: input }] : input), pics = await Promise.all([].concat(o.images || []).map(toB64));
  let text = '', truncated = false; const sources = new Map(), add = s => { text += s; if (text.trim()) o.onText?.({ text, delta: s }); };
  try {
    if (c.kind === 'claude') {
      const messages = turns.map((t, i) => {
        const at = i === 0 ? t.content.indexOf('</paper>') : -1, parts = [];
        if (at > 0) { parts.push({ type: 'text', text: t.content.slice(0, at + 8), cache_control: { type: 'ephemeral' } }); if (t.content.slice(at + 8).trim()) parts.push({ type: 'text', text: t.content.slice(at + 8) }); } // follow-up questions reuse the paper at the cached price
        else parts.push({ type: 'text', text: t.content });
        if (i === turns.length - 1) parts.push(...pics.map(p => ({ type: 'image', source: { type: 'base64', media_type: p.slice(5, p.indexOf(';')), data: p.slice(p.indexOf(',') + 1) } })));
        return { role: t.role, content: parts };
      });
      const body = { model: c.model, max_tokens: 32000, stream: true, messages }; if (o.effort && !c.model.includes('haiku')) body.output_config = { effort: o.effort }; if (o.webSearch) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }];
      const res = await post('https://api.anthropic.com/v1/messages', { 'x-api-key': c.key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' }, body, o.signal);
      const found = [];
      for await (const e of events(res)) {
        if (e.type === 'content_block_start' && e.content_block.type === 'web_search_tool_result') { if (Array.isArray(e.content_block.content)) found.push(...e.content_block.content); text = ''; } // drop "let me search" lines
        else if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') add(e.delta.text);
        else if (e.type === 'content_block_delta' && e.delta.type === 'citations_delta' && e.delta.citation?.url) sources.set(e.delta.citation.url, e.delta.citation.title);
        else if (e.type === 'message_delta') { const r = e.delta.stop_reason; if (r === 'refusal') throw fail('refused'); if (r === 'max_tokens' || r === 'pause_turn') truncated = true; }
        else if (e.type === 'error') throw e.error?.type === 'overloaded_error' ? fail('overloaded') : apiFail(e.error?.message || '');
      }
      if (!sources.size) found.slice(0, 5).forEach(f => sources.set(f.url, f.title));
    } else {
      const messages = turns.map((t, i) => ({ role: t.role, content: i === turns.length - 1 && pics.length ? [{ type: 'text', text: t.content }, ...pics.map(url => ({ type: 'image_url', image_url: { url } }))] : t.content }));
      const res = await post(c.base.replace(/\/+$/, '').replace(/\/chat\/completions$/, '') + '/chat/completions', c.key ? { authorization: 'Bearer ' + c.key } : {}, { model: c.other, messages, stream: true }, o.signal);
      for await (const e of events(res)) { if (e.error) throw apiFail(e.error.message || ''); const ch = e.choices?.[0]; if (ch?.delta?.content) add(ch.delta.content); if (ch?.finish_reason === 'length') truncated = true; }
    }
  } catch (e) { const err = e?.code && typeof e.code === 'string' ? e : o.signal?.aborted ? fail('cancelled') : fail('upstream_error', String(e)); if (text && err.code !== 'refused') err.text = text; throw err; }
  if (!text.trim()) throw fail('empty_completion');
  return { text, truncated, sources: o.webSearch ? [...sources].map(([url, title]) => ({ url, title: title || '' })) : undefined };
}
ask.json = async (input, o) => {
  const { text } = await ask(input, o); const cut = (a, b) => text.slice(text.indexOf(a), text.lastIndexOf(b) + 1);
  for (const t of [text, text.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1], cut('[', ']'), cut('{', '}')]) try { if (t) return JSON.parse(t); } catch {}
  throw { ...fail('invalid_json'), text };
};
ask.limits = async () => ({ maxPromptBytes: 262144, ...(Direct.cfg.kind === 'claude' || Direct.cfg.images ? { images: { maxCount: 5 } } : {}), ...(Direct.cfg.kind === 'claude' ? { webSearch: { maxSearches: 3 } } : {}) });

const saveAs = (name, blob) => { const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
window.claude = { use: async name => name === 'sample' ? ask : name === 'downloads' ? { save: async ({ filename, data }) => saveAs(filename, data) } : null };
navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear saved papers

/* ---------- settings ---------- */
function drawSettings() {
  const c = Direct.cfg, k = $('setKind').value; document.querySelectorAll('#settings [data-for]').forEach(n => n.hidden = n.dataset.for !== k); return c;
}
function openSettings(why = '') {
  const c = Direct.cfg, d = $('settings'); $('setWhy').textContent = why; $('setWhy').hidden = !why; $('setErr').textContent = '';
  $('setKind').value = c.kind; $('setKey').value = c.key; $('setModel').value = c.model; $('setBase').value = c.base; $('setOther').value = c.other; $('setImages').checked = c.images; $('setKeep').checked = c.keep; drawSettings();
  if (!d.open) d.showModal(); return new Promise(ok => d.addEventListener('close', () => ok(d.returnValue === 'saved' && Direct.ready()), { once: true }));
}
$('setKind').onchange = drawSettings; $('setBtn').onclick = () => openSettings(); $('setCancel').onclick = () => $('settings').close('no');
$('settings').addEventListener('cancel', () => { $('settings').returnValue = 'no'; });
$('setForm').onsubmit = e => {
  e.preventDefault(); const next = { kind: $('setKind').value, key: $('setKey').value.trim(), model: $('setModel').value, base: $('setBase').value.trim(), other: $('setOther').value.trim(), images: $('setImages').checked, keep: $('setKeep').checked };
  if (next.kind === 'claude' ? !next.key : !(next.base && next.other)) return $('setErr').textContent = next.kind === 'claude' ? '请填写 API key。' : '请填写接口地址和模型名称。';
  if (next.kind !== 'claude' && !/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)([:/]|$))/.test(next.base)) return $('setErr').textContent = '接口地址要以 https:// 开头（本机服务可用 http://localhost）。';
  Object.assign(Direct.cfg, next); Direct.save(); startAI(); $('settings').close('saved');
};
$('setForget').onclick = () => { Direct.cfg.key = ''; Direct.save(); $('setKey').value = ''; $('setErr').textContent = 'key 已从这个浏览器删除。'; };

/* ---------- backup of highlights, notes and answers (PDF files are not included) ---------- */
$('backupOut').onclick = async () => { const items = await idb.prefix(''); saveAs('margin-备份.json', new Blob([JSON.stringify({ margin: 1, items: items.map(({ id, ...v }) => [id, v]) })], { type: 'application/json' })); };
$('backupIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const j = JSON.parse(await f.text()); if (j.margin !== 1 || !Array.isArray(j.items)) throw 0; for (const [k, v] of j.items) if (typeof k === 'string' && v && typeof v === 'object') await idb.set('kv', k, { ...v, id: k.split('|').pop() }); location.reload(); }
  catch { $('setErr').textContent = '这个文件不是 Margin 的备份。'; }
};
