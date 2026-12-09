// 🎬 감독 AI (v4) — 지시·참고 그림을 읽고 엔진·모드·설정을 고르고 최종 프롬프트를 쓴다. 내 주문·NAI 규칙·preset21을 따른다.
// 글 모델: OpenRouter(자동 최신이 기본) · Gemini · xAI Grok · Claude · DeepSeek · Kimi · GLM · Groq · Cerebras · Mercury · Meta (금고에 키가 있는 것만).
const DIR = {
  OA: { // OpenAI 호환 공급자
    xai: { label: 'xAI Grok', key: 'xai', base: 'https://api.x.ai/v1', vision: true, pick: ids => ids.filter(i => /^grok-\d/.test(i) && !/(imagine|multi-agent|non-reasoning)/.test(i)) },
    deepseek: { label: 'DeepSeek', key: 'deepseek', base: 'https://api.deepseek.com/v1', pick: ids => ids },
    groq: { label: 'Groq', key: 'groq', base: 'https://api.groq.com/openai/v1', pick: ids => ids.filter(i => /(gpt-oss-120b|qwen|llama-3\.3|kimi)/.test(i) && !/(guard|safeguard)/.test(i)) },
    cerebras: { label: 'Cerebras', key: 'cerebras', base: 'https://api.cerebras.ai/v1', pick: ids => ids },
    inception: { label: 'Mercury', key: 'inception', base: 'https://api.inceptionlabs.ai/v1', pick: ids => ids.filter(i => /^mercury-\d/.test(i)) },
    meta: { label: 'Meta Muse', key: 'meta', base: 'https://api.meta.ai/v1', noJson: true, pick: ids => ids.filter(i => /^muse-(spark|ember)-[\d.]+$/.test(i)) }
  },
  ADULT_RX: /(nude|naked|sex|nsfw|porn|erotic|누드|나체|벗|야한|야동|섹스|성행위|노출|에로|음모|가슴|엉덩|펠라|삽입|오르가|자위|애무|젖)/i,
  lists: null,
  ver(id) { return (String(id).match(/\d+(?:\.\d+)?/g) || []).map(Number); },
  byVer(a, b) { const x = this.ver(a), y = this.ver(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (y[i] || 0) - (x[i] || 0); if (d) return d; } return a < b ? -1 : 1; },
  async listModels(force) {
    const keys = ['gemini', 'anthropic', ...Object.values(this.OA).map(p => p.key)].filter(k => getKey(k)), sig = keys.join(',');
    if (!force) { try { const c = JSON.parse(localStorage.getItem('vm_dir_models4') || 'null'); if (c && c.sig === sig && Date.now() - c.at < 24 * 3600 * 1000) return (this.lists = c.lists); } catch (e) { } }
    const lists = {};
    const get = async (url, h) => { const r = await fetch(url, { headers: h }); if (!r.ok) throw new Error(r.status); return r.json(); };
    await Promise.all(keys.map(async k => {
      try {
        if (k === 'gemini') { const j = await get('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { 'x-goog-api-key': getKey('gemini') });
          const ids = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', '')).filter(i => /^gemini-\d/.test(i) && !/(image|tts|live|audio|embed|robotics|computer|native|nano|omni|transcribe|customtools|lite|preview)/.test(i)).sort((a, b) => this.byVer(a, b));
          lists.gemini = ['gemini-pro-latest', 'gemini-flash-latest', ...ids.slice(0, 3)]; }
        else if (k === 'anthropic') { const j = await get('https://api.anthropic.com/v1/models', { 'x-api-key': getKey('anthropic'), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }); lists.anthropic = (j.data || []).map(m => m.id).filter(i => !/haiku/.test(i)).slice(0, 3); }
        else { const p = Object.entries(this.OA).find(([, v]) => v.key === k); const j = await get(p[1].base + '/models', { Authorization: 'Bearer ' + getKey(k) }); lists[p[0]] = p[1].pick((j.data || []).map(m => m.id)).sort((a, b) => this.byVer(a, b)).slice(0, 3); }
      } catch (e) { console.warn('모델 목록 실패', k, e.message || e); }
    }));
    localStorage.setItem('vm_dir_models4', JSON.stringify({ at: Date.now(), sig, lists })); return (this.lists = lists);
  },
  // 드롭다운 항목 [{label, items:[[value, text]]}]
  options() {
    const s = MODELS.state, g = [], f = x => x ? x.id + ' (' + x.created + ' · $' + x.in + '/' + x.out + ')' : '';
    const or = [['or:auto', '🤖 자동 최신 (기본)' + (s && s.general ? ' — ' + s.general.id : '')]];
    if (s && s.general) or.push(['or:' + s.general.id, '일반·그림분석: ' + f(s.general)]);
    if (s && s.adult) or.push(['or:' + s.adult.id, '성인 글: ' + f(s.adult)]);
    for (const x of (s && s.fam) || []) if (![s.general && s.general.id, s.adult && s.adult.id].includes(x.id)) or.push(['or:' + x.id, x.fam + ' 최신: ' + f(x)]);
    g.push({ label: 'OpenRouter', items: or });
    const L = this.lists || {};
    if (getKey('gemini') && L.gemini) g.push({ label: 'Gemini (직접)', items: L.gemini.map(i => ['gemini:' + i, i]) });
    if (getKey('xai') && L.xai) g.push({ label: 'xAI Grok (직접)', items: L.xai.map(i => ['oa:xai:' + i, i]) });
    if (getKey('anthropic') && L.anthropic) g.push({ label: 'Claude (직접)', items: L.anthropic.map(i => ['anthropic:' + i, i]) });
    const o = []; for (const [n, p] of Object.entries(this.OA)) if (n !== 'xai' && getKey(p.key) && L[n]) for (const i of L[n]) o.push(['oa:' + n + ':' + i, p.label + ' · ' + i]);
    if (o.length) g.push({ label: '그 밖의 글 모델 (금고 키)', items: o });
    return g;
  },
  // ---- 글 모델 호출 ----
  async chat(sel, { system, user, images = [], max_tokens = 2500, adult = false, json = true }) {
    sel = sel || 'or:auto'; const [kind, a, b] = [sel.split(':')[0], sel.split(':')[1], sel.split(':').slice(2).join(':')];
    const strip = d => d.split(',')[1];
    if (kind === 'or') {
      const models = sel === 'or:auto' ? MODELS.chain(adult ? 'adult' : 'general') : [sel.slice(3), ...MODELS.chain('general')];
      const content = images.length ? [{ type: 'text', text: user }, ...images.map(u => ({ type: 'image_url', image_url: { url: u } }))] : user;
      const r = await OR.chat({ models, json, messages: [{ role: 'system', content: system }, { role: 'user', content }], max_tokens, title: 'VideoMaker-Director' });
      OR.addSpend(r.usage); return { data: r.data, text: r.text, model: r.model, usage: r.usage };
    }
    if (kind === 'gemini') {
      const model = sel.slice(7), parts = [{ text: user }, ...images.map(u => ({ inline_data: { mime_type: 'image/jpeg', data: strip(u) } }))];
      const body = JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts }], generationConfig: { ...(json ? { responseMimeType: 'application/json' } : {}), maxOutputTokens: 6000, temperature: 0.3 } });
      const call = k => fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', { method: 'POST', headers: { 'x-goog-api-key': k, 'Content-Type': 'application/json' }, body });
      let r = await call(needKey('gemini', 'Gemini')); if ((r.status === 429 || r.status === 403) && getKey('gemini2')) r = await call(getKey('gemini2'));
      const j = await r.json(); if (!r.ok) throw new Error('Gemini ' + r.status + ' ' + JSON.stringify(j.error || j).slice(0, 160));
      const text = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map(p => p.text || '').join(''); return { data: json ? OR.parseJSON(text) : null, text, model: 'gemini/' + model, usage: j.usageMetadata };
    }
    if (kind === 'anthropic') {
      const model = sel.slice(10), content = [...images.map(u => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: strip(u) } })), { type: 'text', text: user }];
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': needKey('anthropic', 'Claude'), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', 'Content-Type': 'application/json' }, body: JSON.stringify({ model, max_tokens, system, messages: [{ role: 'user', content }] }) });
      const j = await r.json(); if (!r.ok) throw new Error('Claude ' + r.status + ' ' + JSON.stringify(j.error || j).slice(0, 160));
      const text = (j.content || []).map(c => c.text || '').join(''); return { data: json ? OR.parseJSON(text) : null, text, model: 'claude/' + model, usage: j.usage };
    }
    if (kind === 'oa') { // oa:<provider>:<model>
      const p = this.OA[a]; if (!p) throw new Error('모르는 공급자 ' + a);
      const content = images.length && p.vision ? [{ type: 'text', text: user }, ...images.map(u => ({ type: 'image_url', image_url: { url: u } }))] : user;
      const body = { model: b, messages: [{ role: 'system', content: system }, { role: 'user', content }], max_tokens: Math.max(max_tokens, 4000), temperature: 0.3 };
      const call = js => fetch(p.base + '/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + needKey(p.key, p.label), 'Content-Type': 'application/json' }, body: JSON.stringify(js ? { ...body, response_format: { type: 'json_object' } } : body) });
      let r = await call(json && !p.noJson); if (r.status === 400 && json && !p.noJson) r = await call(false);
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(p.label + ' ' + r.status + ' ' + JSON.stringify(j.error || j).slice(0, 160));
      const text = ((j.choices || [])[0] || { message: {} }).message.content || ''; return { data: json ? OR.parseJSON(text) : null, text, model: a + '/' + b, usage: j.usage };
    }
    throw new Error('모르는 감독 모델 ' + sel);
  },
  // OpenRouter 크레딧이 바닥나면(402) 금고에 있는 다른 글 모델로 자동 대체 (OR.chat이 부름)
  async fallbackFromMessages(messages, { json = true, max_tokens = 2500 } = {}) {
    const flat = c => Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : String(c || '');
    const sysm = messages.find(m => m.role === 'system'), um = messages.filter(m => m.role !== 'system').map(m => flat(m.content)).join('\n');
    const images = messages.flatMap(m => Array.isArray(m.content) ? m.content.filter(x => x.type === 'image_url').map(x => x.image_url.url) : []);
    await this.listModels(); const L = this.lists || {}, c = [];
    if (getKey('gemini')) c.push('gemini:' + ((L.gemini || [])[1] || 'gemini-flash-latest'));
    if (getKey('xai') && (L.xai || [])[0]) c.push('oa:xai:' + L.xai[0]);
    if (getKey('anthropic') && (L.anthropic || [])[0]) c.push('anthropic:' + L.anthropic[0]);
    if (!images.length) for (const n of ['deepseek', 'groq', 'cerebras', 'inception', 'meta']) if (getKey(this.OA[n].key) && (L[n] || [])[0]) c.push('oa:' + n + ':' + L[n][0]);
    if (this.ADULT_RX.test(um)) c.sort((x, y) => (/xai|deepseek/.test(y) ? 1 : 0) - (/xai|deepseek/.test(x) ? 1 : 0));
    for (const sel of c) { try { const r = await this.chat(sel, { system: sysm ? flat(sysm.content) : '', user: um, images, max_tokens, json }); if (!json || r.data) { console.warn('OpenRouter 크레딧 부족 → 대체:', sel); return { text: r.text, data: r.data, model: r.model, usage: {} }; } } catch (e) { console.warn('대체 실패', sel, e.message || e); } }
    return null;
  },
  canSee(sel) { const k = (sel || 'or:auto').split(':'); return k[0] === 'or' || k[0] === 'gemini' || k[0] === 'anthropic' || (k[0] === 'oa' && (this.OA[k[1]] || {}).vision); },
  // 비전이 없는 감독 모델에는 자동 최신 비전 모델이 먼저 그림을 글로 설명해 줌
  async describe(images) {
    const r = await OR.chat({ models: MODELS.chain('general'), json: false, max_tokens: 500, title: 'VideoMaker-Director',
      messages: [{ role: 'user', content: [{ type: 'text', text: '이 참고 그림을 영어로 자세히 설명해 줘 (인물 수·나이대·머리·의상·포즈·배경·화풍·조명·화면 구도). 한 문단.' }, ...images.map(u => ({ type: 'image_url', image_url: { url: u } }))] }] });
    OR.addSpend(r.usage); return r.text;
  },
  usable(e) { return e.kind !== 'tts' && (!e.key || hasKey(e.key)) && !/(충전|소진|체험 끝)/.test(e.note || ''); },
  catalog() { return ENGINES.filter(e => this.usable(e)).map(e => e.id + ' | ' + e.kind + ' | ' + (e.sfw ? 'SFW만' : '성인 가능') + ' | ' + (e.costText ? e.costText : e.cost ? '$' + engCost(e).toFixed(3) : '무료') + (e.i2i ? ' | i2i 가능' : '') + (e.seed ? ' | seed' : '') + (e.needImage ? ' | 원본 필수' : '')).join('\n'); },
  system(auto, e0, refs) {
    const nai = GEN.rules(GEN.find('nai')).rules, vid = GEN.rules(GEN.find('hf:wan')).rules, img = GEN.rules(GEN.find('hf:qwen')).rules;
    return '너는 "감독 AI"다. 사용자의 지시와 참고 그림을 읽고, ' + (auto ? '아래 엔진 목록에서 가장 알맞은 엔진과 모드를 고르고' : '사용자가 고정한 엔진(' + e0.id + ')에 맞는 모드를 정하고') + ' 설정을 정하고 최종 프롬프트를 쓴다. 모든 인물은 21세 이상 성인 허구 인물.' + ORDERS.block() +
      '\n모드: t2i(글→그림) | i2i(참고 그림을 고쳐 다시 그림 · 엔진이 i2i 가능해야 함) | t2v(글→영상) | i2v(그림→영상 · 참고 그림 필요) | series(같은 주인공의 여러 장면 그림 · 캐릭터 고정 블록 + 같은 seed) | up(업스케일)' +
      '\n엔진 규칙: ' + (auto ? '엔진 id는 목록에 있는 것만. kind가 image면 t2i/i2i/series, i2v면 i2v, t2v면 t2v, up이면 up. ' : '엔진은 ' + e0.id + ' (kind ' + e0.kind + ') 로 고정. ') +
      '성적·노출 내용이면 "성인 가능" 엔진만. 정지 그림의 성인 기본 엔진은 nai (화풍 style은 기본 "preset21", 사용자가 "유화로"라고 하면 "oil"). 사용자가 무료·싸게라고 하면 무료/저가 엔진(nai, hf:*, krea z-image 등) 우선, 아니면 품질 대비 값이 좋은 것. 영상은 참고 그림이 있으면 i2v가 기본 · 없으면 t2v (또는 still_engine으로 먼저 그림을 만든 뒤 i2v). 한 번 실행 총 비용은 $0.30을 넘기지 마. 여러 장면·연속 컷·같은 주인공이면 series.' +
      '\n프롬프트 규칙 — NAI 엔진: ' + nai + '\n영상 엔진: ' + vid + '\n그 밖의 그림 엔진: ' + img +
      '\n참고 그림이 있으면 그 인물·구도·화풍·색을 살려서 써. 지시가 없고 참고만 있으면 참고의 분위기를 살린 변형을 만들어.' + (auto ? '\n\n[엔진 목록]\nid | kind | 성인 | 비용 | 기능\n' + this.catalog() : '') +
      '\n\n출력은 JSON 하나: {"engine":"id","mode":"t2i|i2i|t2v|i2v|series|up","prompt":"최종 프롬프트(series는 비워도 됨)","negative":"","nudity":true|false,"style":"preset21|oil|none","aspect":"9:16|16:9|1:1","dur":5,"strength":0.6,"seed":null,"char_block":"series나 캐릭터 고정이 필요할 때 영어 태그","scenes":[{"prompt":"","nudity":false}],"video_engine":"series 뒤에 영상까지 원하면 i2v 엔진 id, 아니면 빈 문자열","still_engine":"i2v인데 참고 그림이 없을 때 첫 그림용 엔진 id, 아니면 빈 문자열","still_prompt":"","reason":"한국어 반말 한 줄(~했어, ~야 투): 왜 이 엔진·모드·설정인지"}';
  },
  async plan({ text, refs, engineId, modelSel, aspect }) {
    const auto = engineId === 'auto', e0 = auto ? null : GEN.find(engineId), imgs = refs.map(r => r.dataUrl);
    let user = '지시:\n' + (text || '(없음 — 참고 그림만 있음)') + '\n참고 그림: ' + refs.length + '장' + (refs.length ? ' (첫 장이 주 원본)' : '') + '\n화면비 선호: ' + (aspect && aspect !== 'auto' ? aspect : '감독이 정함') + (refs[0] ? ' (참고 그림 ' + refs[0].w + '×' + refs[0].h + ')' : '');
    const adult = this.ADULT_RX.test(text || '') || (e0 && e0.adult && !e0.sfw && /nai|civ|ws:|krea:video/.test(e0.id));
    let sel = modelSel || 'or:auto', send = imgs, note = '';
    if (imgs.length && !this.canSee(sel)) { user += '\n참고 그림 설명(다른 AI가 본 것): ' + await this.describe(imgs); send = []; note = ' · 그림은 비전 AI가 설명해 줌'; }
    const system = this.system(auto, e0, refs); let r;
    try { r = await this.chat(sel, { system, user, images: send, adult }); }
    catch (e) { if (sel === 'or:auto') throw e; note += ' · ' + sel + ' 실패(' + String(e.message || e).slice(0, 60) + ') → 자동 최신으로'; r = await this.chat('or:auto', { system, user, images: imgs, adult }); }
    return { plan: this.fix(r.data, { auto, e0, refs, aspect, text }), model: r.model, usage: r.usage, note };
  },
  // 감독이 낸 JSON을 안전하게 고침 (없는 엔진·안 맞는 모드·SFW 엔진에 성인 요청 등)
  fix(p, { auto, e0, refs, aspect, text }) {
    p = p && typeof p === 'object' ? p : {}; const log = [], hasRef = refs.length > 0, adultAsk = !!p.nudity || this.ADULT_RX.test(text || '');
    let e = auto ? GEN.find(String(p.engine || '')) : e0;
    if (!e || !this.usable(e) && auto) { log.push('고른 엔진이 없거나 못 써서 바꿈'); e = null; }
    let mode = String(p.mode || '');
    if (e) { // 모드를 엔진 종류에 맞춤
      if (e.kind === 'image') { if (!['t2i', 'i2i', 'series'].includes(mode)) mode = hasRef ? 'i2i' : 't2i'; }
      else if (e.kind === 'i2v') mode = 'i2v'; else if (e.kind === 't2v') mode = 't2v'; else if (e.kind === 'up') mode = 'up';
      else mode = 't2i';
    }
    const wantVideo = /^(i2v|t2v)$/.test(mode) || (!e && /(영상|비디오|video|움직|애니)/i.test(text || ''));
    if (!e) { // 대체 엔진
      const nai = GEN.find('nai'); mode = wantVideo ? (hasRef ? 'i2v' : 't2v') : (mode || (hasRef ? 'i2i' : 't2i'));
      e = wantVideo ? (hasRef ? GEN.find(adultAsk ? 'krea:video/alibaba/wan-2.2' : 'hf:wan') : GEN.find(adultAsk ? 'krea:video/alibaba/wan-2.2:t2v' : 'hf:fasth3')) : (hasKey('novelai') ? nai : GEN.find('hf:qwen'));
      if (!this.usable(e)) e = GEN.find(wantVideo ? 'hf:fasth3' : 'hf:qwen');
    }
    if (e.sfw && adultAsk) { log.push('SFW 엔진이라 성인 가능 엔진으로 바꿈'); e = e.kind === 'image' ? GEN.find('nai') : (e.kind === 'i2v' ? GEN.find('krea:video/alibaba/wan-2.2') : GEN.find('krea:video/alibaba/wan-2.2:t2v')); mode = e.kind === 'image' ? (hasRef ? 'i2i' : 't2i') : e.kind; }
    if ((mode === 'i2i') && (!hasRef)) mode = 't2i';
    if (mode === 'i2i' && !e.i2i) { log.push('이 엔진은 그림 고치기 불가 → NAI i2i'); if (this.usable(GEN.find('nai'))) e = GEN.find('nai'); else mode = 't2i'; }
    if (mode === 'i2v' && !hasRef) { // 참고 그림 없음 → 첫 그림을 먼저 만들거나 글→영상으로
      const se = GEN.find(String(p.still_engine || '')); if (se && se.kind === 'image' && this.usable(se) && !(se.sfw && adultAsk)) { p.still_engine = se.id; }
      else { const t = ENGINES.find(x => x.id === e.id + ':t2v') || GEN.find(adultAsk ? 'krea:video/alibaba/wan-2.2:t2v' : 'hf:fasth3'); log.push('참고 그림이 없어 글→영상으로'); e = t; mode = 't2v'; p.still_engine = ''; }
    }
    if (mode === 'up' && !hasRef) { log.push('업스케일은 참고 그림이 필요해'); mode = 't2i'; e = GEN.find('nai'); }
    const num = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
    const ve = GEN.find(String(p.video_engine || '')), series = mode === 'series';
    const ar = aspect && aspect !== 'auto' ? aspect : (['9:16', '16:9', '1:1'].includes(p.aspect) ? p.aspect : (refs[0] ? (refs[0].w > refs[0].h * 1.15 ? '16:9' : refs[0].h > refs[0].w * 1.15 ? '9:16' : '1:1') : '9:16'));
    return { engine: e.id, mode, prompt: String(p.prompt || '').trim(), negative: String(p.negative || '').trim(), nudity: !!p.nudity && !e.sfw, style: ['preset21', 'oil', 'none'].includes(p.style) ? p.style : 'preset21', aspect: ar, dur: Math.round(num(p.dur, 3, 10, 5)), strength: num(p.strength, 0.25, 0.9, 0.6),
      seed: p.seed != null && p.seed !== '' && Number.isFinite(+p.seed) ? (+p.seed) >>> 0 : null, char_block: String(p.char_block || '').trim(), scenes: series ? (Array.isArray(p.scenes) ? p.scenes : []).filter(s => s && s.prompt).slice(0, 6) : [],
      video_engine: series && ve && ve.kind === 'i2v' && this.usable(ve) ? ve.id : '', stillEngine: mode === 'i2v' && !hasRef ? String(p.still_engine || '') : '', still_prompt: String(p.still_prompt || '').trim(), reason: String(p.reason || '').trim() || '(감독이 이유를 안 적음)', fixes: log };
  }
};
