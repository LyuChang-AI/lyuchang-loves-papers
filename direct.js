/* Standalone version: answers come straight from an AI service, with the reader's own API key.
   The key is kept in this browser only and is sent only to the service chosen in Settings.
   Never write a key into any file of this site: everything in a public repository can be read by anyone. */
/* One entry per service. m: [model, note, reads pictures]. low: what keeps a simple job (translation, highlighting) quick and cheap there. */
const NO_THINK = { thinking: { type: 'disabled' } }, LOW = { reasoning_effort: 'low' };
const SERVICES = {
  claude: { name: 'Claude', get: 'https://platform.claude.com/settings/keys', url: 'https://api.anthropic.com/v1', m: [['claude-haiku-5-5', '便宜', 1], ['claude-sonnet-5-6', '更细致', 1], ['claude-opus-5-6', '最强，最贵', 1]] },
  openai: { name: 'OpenAI', get: 'https://platform.openai.com/api-keys', url: 'https://api.openai.com/v1', low: LOW, m: [['gpt-6-luna', '便宜', 1], ['gpt-6-sol', '更强', 1], ['gpt-6-astra', '最强，最贵', 1]] },
  gemini: { name: 'Gemini', get: 'https://aistudio.google.com/apikey', url: 'https://generativelanguage.googleapis.com/v1beta/openai', low: LOW, m: [['gemini-3.1-flash-lite', '便宜', 1], ['gemini-3.8-flash', '更强', 1]] },
  deepseek: { name: 'DeepSeek', get: 'https://platform.deepseek.com/api_keys', url: 'https://api.deepseek.com', low: NO_THINK, m: [['deepseek-flash', '便宜', 1], ['deepseek-v4-pro', '更强，不能看图', 0]] },
  qwen: { name: '通义千问', get: ['https://bailian.console.aliyun.com', 'https://modelstudio.console.alibabacloud.com'], url: ['https://dashscope.aliyuncs.com/compatible-mode/v1', 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1'], low: { enable_thinking: false }, m: [['qwen3.8-flash', '便宜', 1], ['qwen3.7-plus', '均衡', 1], ['qwen3.8-max', '最强，最贵', 1]] },
  glm: { name: '智谱 GLM', get: 'https://z.ai/manage-apikey/apikey-list', url: 'https://api.z.ai/api/paas/v4', low: NO_THINK, hint: '要用国际版 z.ai 的 key。国内版 bigmodel.cn 不能从网页直接连。', m: [['glm-4.7-flash', '免费，不能看图', 0], ['glm-4.6v-flash', '免费，能看图', 1], ['glm-5.3-flash', '便宜', 1], ['glm-5.4', '最强，不能看图', 0]] },
  kimi: { name: 'Kimi', get: ['https://platform.kimi.com/console/api-keys', 'https://platform.kimi.ai/console/api-keys'], url: ['https://api.moonshot.cn/v1', 'https://api.moonshot.ai/v1'], low: LOW, m: [['kimi-k3', '', 1]] },
  silicon: { name: '硅基流动', get: ['https://cloud.siliconflow.cn', 'https://cloud.siliconflow.com'], url: ['https://api.siliconflow.cn/v1', 'https://api.siliconflow.com/v1'], m: [] },
  openrouter: { name: 'OpenRouter', get: 'https://openrouter.ai/keys', url: 'https://openrouter.ai/api/v1', low: { reasoning: { effort: 'low' } }, m: [] },
  grok: { name: 'Grok', get: 'https://console.x.ai', url: 'https://api.x.ai/v1', m: [] },
  mistral: { name: 'Mistral', get: 'https://console.mistral.ai', url: 'https://api.mistral.ai/v1', m: [] },
  other: { name: '其他', hint: '任何兼容 OpenAI 格式的服务都可以。有些服务不允许网页直接访问，会连不上。', m: [] }
};
/* Settings: { kind: service in use, keep, sets: { service: { key, model, site, base, images } } }. Each service keeps its own key. */
const Direct = {
  cfg: { kind: 'claude', keep: true, sets: {} },
  load() {
    const read = n => { for (const s of [sessionStorage, localStorage]) try { const v = JSON.parse(s.getItem(n)); if (v) return v; } catch {} }, v = read('margin.ai2'), old = !v && read('margin.ai');
    if (v?.sets) this.cfg = { kind: SERVICES[v.kind] ? v.kind : 'claude', keep: v.keep !== false, sets: v.sets, fast: v.fast };
    else if (old) { const o = old.kind === 'other'; this.cfg = { kind: o ? 'other' : 'claude', keep: old.keep !== false, sets: o ? { other: { key: old.key || '', model: old.other || '', base: old.base || '', images: !!old.images } } : { claude: { key: old.key || '', model: old.model || 'claude-sonnet-5-6' } } }; this.save(); }
  },
  save() { try { const t = JSON.stringify(this.cfg); for (const s of [sessionStorage, localStorage]) { s.removeItem('margin.ai'); s.removeItem('margin.ai2'); } (this.cfg.keep ? localStorage : sessionStorage).setItem('margin.ai2', t); } catch {} },
  of(kind = this.cfg.kind, sets = this.cfg.sets, want = '') {
    const s = SERVICES[kind], c = sets[kind] || {}, model = want || c.model || s.m[0]?.[0] || '', known = s.m.find(x => x[0] === model);
    return { kind, key: c.key || '', model, base: (kind === 'other' ? c.base || '' : [].concat(s.url)[c.site || 0] || '').replace(/\/+$/, '').replace(/\/chat\/completions$/, ''), images: known ? !!known[2] : !!c.images, low: s.low };
  },
  quick(cfg = this.cfg) { // the model for simple jobs: translation, highlighting, key terms
    const main = this.of(cfg.kind, cfg.sets), f = cfg.fast || 'auto', cheap = SERVICES[cfg.kind].m[0]?.[0]; if (f === 'same') return main; if (f === 'auto') return cheap ? this.of(cfg.kind, cfg.sets, cheap) : main;
    const [k, m] = f.split('|'), c = SERVICES[k] && this.of(k, cfg.sets, m); return c?.key && c.base ? c : main;
  },
  ready() { const c = this.of(); return !!(c.base && c.model && (c.key || c.kind === 'other')); }
};
Direct.load();
/* US dollars per million tokens, in and out, from the services' public price lists of December 2026. Only for the estimates shown to the reader. */
const PRICES = { 'claude-haiku-5-5': [.1, .5], 'claude-sonnet-5-6': [2, 10], 'claude-opus-5-6': [4, 20], 'gpt-6-luna': [.1, .5], 'gemini-3.1-flash-lite': [.25, 1.5], 'gemini-3.8-flash': [1.5, 7.5], 'deepseek-flash': [.3, 1.2], 'deepseek-v4-pro': [1.32, 3.96], 'qwen3.8-flash': [.15, .47], 'qwen3.7-plus': [.4, 1.6], 'qwen3.8-max': [2, 6], 'glm-4.7-flash': [0, 0], 'glm-4.6v-flash': [0, 0], 'glm-5.3-flash': [.15, .5], 'glm-5.4': [1.4, 4.4], 'kimi-k3': [3, 15] };
const Cost = {
  month: () => new Date().toISOString().slice(0, 7), read() { try { return JSON.parse(localStorage.getItem('margin.cost')) || {}; } catch { return {}; } },
  add(model, i, o) { if (!(i > 0) && !(o > 0)) return; const m = this.month(), all = this.read(), now = all[m] ||= {}, v = now[model] ||= [0, 0, 0]; v[0]++; v[1] += Math.round(i || 0); v[2] += Math.round(o || 0); try { localStorage.setItem('margin.cost', JSON.stringify({ [m]: now })); } catch {} },
  usd: (model, i, o) => PRICES[model] ? (i * PRICES[model][0] + o * PRICES[model][1]) / 1e6 : null,
  show: x => x === 0 ? '免费' : x < .01 ? '不到 1 美分' : x < 1 ? '约 ' + Math.max(1, Math.round(x * 100)) + ' 美分' : '约 ' + x.toFixed(2) + ' 美元',
  text() { const rows = Object.entries(this.read()[this.month()] || {}); if (!rows.length) return '这个月还没有用过 AI。'; const n = rows.reduce((a, [, v]) => a + v[0], 0), known = rows.filter(([m]) => PRICES[m]), sum = known.reduce((a, [m, v]) => a + this.usd(m, v[1], v[2]), 0); return '这个月用了 ' + n + ' 次 AI' + (known.length ? '，' + this.show(sum) : '') + (known.length < rows.length ? '（有些模型不知道单价，没有算进去）' : '') + '。只是估算，以服务商账单为准。'; }
};
window.guess = (chars, out, quick) => { const c = quick ? Direct.quick() : Direct.of(), x = Cost.usd(c.model, chars / 3 + 500, out); return x == null ? '' : Cost.show(x); }; // letters in, tokens out
const claudeHead = key => ({ 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' });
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

const refused = new Set();
async function ask(input, o = {}) {
  if (!Direct.ready() && !await openSettings('先填好 AI 接口，才能开始讲解。')) throw fail('cancelled');
  if (o.signal?.aborted) throw fail('cancelled');
  const c = o.effort === 'low' ? Direct.quick() : Direct.of(), turns = (typeof input === 'string' ? [{ role: 'user', content: input }] : input), pics = await Promise.all([].concat(o.images || []).map(toB64));
  let text = '', truncated = false, used = [0, 0]; const sources = new Map(), add = s => { text += s; if (text.trim()) o.onText?.({ text, delta: s }); };
  try {
    if (c.kind === 'claude') {
      const messages = turns.map((t, i) => {
        const at = i === 0 ? t.content.indexOf('</paper>') : -1, parts = [];
        if (at > 0) { parts.push({ type: 'text', text: t.content.slice(0, at + 8), cache_control: { type: 'ephemeral' } }); if (t.content.slice(at + 8).trim()) parts.push({ type: 'text', text: t.content.slice(at + 8) }); } // follow-up questions reuse the paper at the cached price
        else parts.push({ type: 'text', text: t.content });
        if (i === turns.length - 1) parts.push(...pics.map(p => ({ type: 'image', source: { type: 'base64', media_type: p.slice(5, p.indexOf(';')), data: p.slice(p.indexOf(',') + 1) } })));
        return { role: t.role, content: parts };
      });
      const body = { model: c.model, max_tokens: 32000, stream: true, messages }; const instant = o.instant && !refused.has('instant' + c.model); if (instant) body.thinking = { type: 'disabled' }; else if (o.effort) body.output_config = { effort: o.effort }; if (o.webSearch) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }];
      const go = () => post('https://api.anthropic.com/v1/messages', claudeHead(c.key), body, o.signal), res = await go().catch(e => { if (!instant || e.code !== 'api_error') throw e; refused.add('instant' + c.model); delete body.thinking; body.output_config = { effort: 'low' }; return go(); }); // translation starts at once, without thinking first
      const found = [];
      for await (const e of events(res)) {
        if (e.type === 'message_start') { const u = e.message?.usage || {}; used = [(u.input_tokens || 0) + (u.cache_read_input_tokens || 0) * .1 + (u.cache_creation_input_tokens || 0) * 1.25, 0]; }
        else if (e.type === 'content_block_start' && e.content_block.type === 'web_search_tool_result') { if (Array.isArray(e.content_block.content)) found.push(...e.content_block.content); text = ''; } // drop "let me search" lines
        else if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') add(e.delta.text);
        else if (e.type === 'content_block_delta' && e.delta.type === 'citations_delta' && e.delta.citation?.url) sources.set(e.delta.citation.url, e.delta.citation.title);
        else if (e.type === 'message_delta') { used[1] = e.usage?.output_tokens || used[1]; const r = e.delta.stop_reason; if (r === 'refusal') throw fail('refused'); if (r === 'max_tokens' || r === 'pause_turn') truncated = true; }
        else if (e.type === 'error') throw e.error?.type === 'overloaded_error' ? fail('overloaded') : apiFail(e.error?.message || '');
      }
      if (!sources.size) found.slice(0, 5).forEach(f => sources.set(f.url, f.title));
    } else {
      const messages = turns.map((t, i) => ({ role: t.role, content: i === turns.length - 1 && pics.length ? [{ type: 'text', text: t.content }, ...pics.map(url => ({ type: 'image_url', image_url: { url } }))] : t.content }));
      const plain = refused.has(c.kind + c.model), extra = { ...(o.effort === 'low' ? c.low : null), stream_options: { include_usage: true } }, send = more => post(c.base + '/chat/completions', c.key ? { authorization: 'Bearer ' + c.key } : {}, { model: c.model, messages, stream: true, ...more }, o.signal);
      const res = await send(plain ? null : extra).catch(e => { if (!plain && e.code === 'api_error') { refused.add(c.kind + c.model); return send(); } throw e; }); // some services refuse these extras
      for await (const e of events(res)) { if (e.error) throw apiFail(e.error.message || ''); if (e.usage) used = [e.usage.prompt_tokens || 0, e.usage.completion_tokens || 0]; const ch = e.choices?.[0]; const t = ch?.delta?.content; if (t) add(typeof t === 'string' ? t : t.map(x => x.text || '').join('')); if (ch?.finish_reason === 'length') truncated = true; }
    }
  } catch (e) { const err = e?.code && typeof e.code === 'string' ? e : o.signal?.aborted ? fail('cancelled') : fail('upstream_error', String(e)); if (text && err.code !== 'refused') err.text = text; throw err; } finally { Cost.add(c.model, ...used); }
  if (!text.trim()) throw fail('empty_completion');
  return { text, truncated, sources: o.webSearch ? [...sources].map(([url, title]) => ({ url, title: title || '' })) : undefined };
}
ask.json = async (input, o) => {
  const { text } = await ask(input, o); const cut = (a, b) => text.slice(text.indexOf(a), text.lastIndexOf(b) + 1);
  for (const t of [text, text.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1], cut('[', ']'), cut('{', '}')]) try { if (t) return JSON.parse(t); } catch {}
  throw { ...fail('invalid_json'), text };
};
ask.limits = async () => { const c = Direct.of(); return { maxPromptBytes: 262144, ...(c.images ? { images: { maxCount: 5 } } : {}), ...(c.kind === 'claude' ? { webSearch: { maxSearches: 3 } } : {}) }; };

const saveAs = (name, blob) => { const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
window.claude = { use: async name => name === 'sample' ? ask : name === 'downloads' ? { save: async ({ filename, data }) => saveAs(filename, data) } : null };
navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear saved papers

/* ---------- settings ---------- */
let draft = null; const lists = {}; // draft: what the open window shows, saved only by “保存”
const kindNow = () => $('setForm').elements.setKind.value, SKIP = /embed|tts|audio|speech|voice|whisper|transcri|realtime|live|image|dall|sora|veo|imagen|video|moderation|rerank|ocr|asr|music|lyria/i;
$('setKinds').append(...Object.entries(SERVICES).map(([k, s]) => el('label', {}, el('input', { type: 'radio', name: 'setKind', value: k }), el('span', { textContent: s.name }))));
function keep() { // form -> draft
  const c = draft.sets[draft.kind] ||= {}; c.key = $('setKey').value.trim(); c.site = +$('setSite').value || 0; c.base = $('setBase').value.trim();
  c.model = $('setModel').value === '' ? $('setOther').value.trim() : $('setModel').value; c.images = $('setImages').checked; draft.fast = $('setFast').value;
}
function drawModels(model) {
  const k = draft.kind, s = SERVICES[k], more = (lists[k] || []).filter(x => !s.m.some(y => y[0] === x)), opt = (v, t) => el('option', { value: v, textContent: t });
  if (model && !s.m.some(x => x[0] === model) && !more.includes(model)) more.unshift(model);
  $('setModel').replaceChildren(...s.m.map(x => opt(x[0], x[0] + (x[1] ? '（' + x[1] + '）' : ''))), ...(more.length ? [el('optgroup', { label: s.m.length ? '更多模型' : '模型' }, ...more.map(x => opt(x, x)))] : []), opt('', '自己填写模型名称…'));
  $('setModel').value = model; drawModel();
}
function drawFast() { // which model does the simple jobs
  const now = draft.fast || 'auto', cheap = SERVICES[draft.kind].m[0]?.[0], opt = (v, t) => el('option', { value: v, textContent: t }), more = Object.entries(SERVICES).filter(([k, s]) => draft.sets[k]?.key && s.m.length).map(([k, s]) => el('optgroup', { label: s.name }, ...s.m.map(x => opt(k + '|' + x[0], x[0] + (x[1] ? '（' + x[1] + '）' : '')))));
  $('setFast').replaceChildren(opt('auto', cheap ? '自动省钱：' + cheap : '自动省钱：和上面一样'), opt('same', '和上面一样'), ...more); $('setFast').value = now; if (!$('setFast').value) $('setFast').value = 'auto';
}
function drawModel() { const v = $('setModel').value, known = SERVICES[draft.kind].m.some(x => x[0] === v); $('ownModel').hidden = v !== ''; $('ownImages').hidden = known; }
function drawSettings() { // draft -> form
  const k = draft.kind, s = SERVICES[k], c = draft.sets[k] || {}, sites = Array.isArray(s.url), site = c.site || 0;
  document.querySelectorAll('#setKinds input').forEach(n => { n.checked = n.value === k; const has = !!draft.sets[n.value]?.key; n.parentNode.classList.toggle('has', has); n.setAttribute('aria-label', SERVICES[n.value].name + (has ? '，已填 key' : '')); });
  $('siteBox').hidden = !sites; $('setSite').value = site; $('baseBox').hidden = k !== 'other'; $('setBase').value = c.base || '';
  $('setKey').value = c.key || ''; $('setKeyName').textContent = (k === 'other' ? '' : s.name + ' ') + 'API key'; const get = [].concat(s.get || [])[site]; $('setGet').hidden = !get; if (get) $('setGet').href = get;
  $('setHint').textContent = s.hint || ''; $('setHint').hidden = !s.hint; $('setOther').value = ''; $('setImages').checked = !!c.images; $('setNote').textContent = ''; $('setErr').textContent = ''; $('setForget').hidden = !c.key;
  drawModels(c.model || s.m[0]?.[0] || ''); drawFast(); $('setCost').textContent = Cost.text();
}
function openSettings(why = '') {
  const d = $('settings'); if (!d.open) { draft = JSON.parse(JSON.stringify(Direct.cfg)); drawSettings(); $('setKeep').checked = draft.keep; d.showModal(); } $('setWhy').textContent = why; $('setWhy').hidden = !why;
  return new Promise(ok => d.addEventListener('close', () => ok(d.returnValue === 'saved' && Direct.ready()), { once: true }));
}
$('setKinds').onchange = () => { keep(); draft.kind = kindNow(); drawSettings(); }; $('setSite').onchange = () => { keep(); drawSettings(); }; $('setModel').onchange = () => { drawModel(); if ($('setModel').value === '') $('setOther').focus(); };
$('setBtn').onclick = () => openSettings(); $('setCancel').onclick = () => $('settings').close('no');
$('settings').addEventListener('cancel', () => { $('settings').returnValue = 'no'; });
/* asks the service which models this key may use: checks the key too, and costs nothing */
$('setCheck').onclick = async () => {
  keep(); const k = draft.kind, c = Direct.of(k, draft.sets), note = $('setNote'), b = $('setCheck'); $('setErr').textContent = ''; note.textContent = '';
  if (k === 'other' ? !c.base : !c.key) return $('setErr').textContent = k === 'other' ? '请先填写接口地址。' : '请先填写 API key。'; const bad = badBase(k, c.base); if (bad) return $('setErr').textContent = bad;
  b.disabled = true; note.textContent = '正在检查…';
  try {
    let res; try { res = await fetch(c.base + '/models' + (k === 'claude' ? '?limit=100' : ''), { headers: k === 'claude' ? claudeHead(c.key) : c.key ? { authorization: 'Bearer ' + c.key } : {} }); } catch { throw TROUBLE.network; }
    if (!res.ok) throw [400, 401, 403].includes(res.status) ? '这个 key 不能用。请检查有没有复制完整' + (Array.isArray(SERVICES[k].url) ? '，国内版和国际版有没有选对。' : '。') : '没有读到模型列表（错误 ' + res.status + '）。可以自己填写模型名称。';
    const j = await res.json(), ids = [...new Set((j.data || (Array.isArray(j) ? j : [])).map(x => String(x.id || '').replace(/^models\//, '')).filter(x => x && !SKIP.test(x)))].sort(); if (draft.kind !== k) return; lists[k] = ids;
    drawModels($('setModel').value || $('setOther').value.trim() || ids[0] || ''); note.textContent = k === 'openrouter' ? '读到 ' + ids.length + ' 个模型。key 要到第一次提问时才会检查。' : '可以用，读到 ' + ids.length + ' 个模型。';
  } catch (e) { if (draft.kind === k) { note.textContent = ''; $('setErr').textContent = typeof e === 'string' ? e : '没有读到模型列表。可以自己填写模型名称。'; } } finally { b.disabled = false; }
};
const badBase = (k, base) => k === 'other' && !/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)([:/]|$))/.test(base) ? '接口地址要以 https:// 开头（本机服务可用 http://localhost）。' : '';
$('setForm').onsubmit = e => {
  e.preventDefault(); keep(); const k = draft.kind, c = Direct.of(k, draft.sets), err = $('setErr'); err.textContent = '';
  if (k !== 'other' && !c.key) return err.textContent = '请填写 API key。'; if (k === 'other' && !c.base) return err.textContent = '请填写接口地址。'; const bad = badBase(k, c.base); if (bad) return err.textContent = bad;
  if (!c.model || ($('setModel').value === '' && !$('setOther').value.trim())) return err.textContent = SERVICES[k].m.length ? '请填写模型名称。' : '请点“检查 key”读取模型后选一个，或自己填写模型名称。';
  draft.keep = $('setKeep').checked; Direct.cfg = draft; Direct.save(); startAI(); $('settings').close('saved');
};
$('setForget').onclick = () => { const k = draft.kind; for (const s of [draft.sets, Direct.cfg.sets]) if (s[k]) s[k].key = ''; Direct.save(); $('setKey').value = ''; keep(); drawSettings(); $('setNote').textContent = SERVICES[k].name + ' 的 key 已从这个浏览器删除。'; startAI(); };

/* ---------- backup: highlights, notes, answers and, if wanted, the PDF files. Never the keys. ---------- */
$('backupOut').onclick = async () => {
  const b = $('backupOut'); b.disabled = true;
  try {
    const items = await idb.prefix(''), files = []; let size = 0;
    if ($('backupPdf').checked) for (const p of papers) { const f = await idb.get('files', p.id).catch(() => null); if (!f) continue; size += f.byteLength; if (size > 3e8) { say('PDF 太多，这份备份只包含前 ' + files.length + ' 篇的文件'); break; } files.push([p.id, (await toB64(new Blob([f]))).split(',')[1]]); }
    saveAs('吕畅爱文献-备份.json', new Blob([JSON.stringify({ margin: 1, items: items.map(({ id, ...v }) => [id, v]), files })], { type: 'application/json' }));
  } catch (e) { console.warn(e); $('setErr').textContent = '备份没有导出成功。请取消“包含 PDF”再试。'; } b.disabled = false;
};
$('backupIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const j = JSON.parse(await f.text()); if (j.margin !== 1 || !Array.isArray(j.items)) throw 0; for (const [k, v] of j.items) if (typeof k === 'string' && v && typeof v === 'object') await idb.set('kv', k, { ...v, id: k.split('|').pop() }); for (const [id, s] of Array.isArray(j.files) ? j.files : []) if (/^p[a-z0-9]+$/.test(id) && typeof s === 'string') await idb.set('files', id, Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer); location.reload(); }
  catch { $('setErr').textContent = '这个文件不是吕畅爱文献的备份。'; }
};
