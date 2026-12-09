// 🤖 기본 AI = OpenRouter 자동 최신. 열 때마다(24시간 캐시) /models를 받아서 정해진 규칙으로 "비교적 최신·좋은" 모델을 고른다.
// 규칙: ① 선호 계열만(Gemini·Claude Sonnet·GPT·Grok·DeepSeek·Qwen…) ② 무료/배치/작은 모델(mini·lite·nano·haiku·a3b…)·미리보기·이미지 출력 제외
// ③ 문맥 ≥ 128k, 값 상한(입력 ≤ $2/M, 출력 ≤ $10/M — 설정에서 바꿈) ④ 그림을 봐야 하면 이미지 입력 가능 ⑤ 남은 것 중 출시일(created) 최신.
// 성인 글은 거절이 적은 계열(Grok·DeepSeek·Qwen·Mistral·GLM·Kimi)에서 따로 고름. 실패하면 대체 목록으로 넘어감.
const MODELS = {
  CACHE: 'vm_or_auto_v4', TTL: 24 * 3600 * 1000,
  GENERAL: [/^google\/gemini-/, /^anthropic\/claude-sonnet/, /^openai\/gpt-/, /^x-ai\/grok-/, /^deepseek\//, /^qwen\//],
  ADULT: [/^x-ai\/grok-/, /^deepseek\//, /^qwen\//, /^mistralai\//, /^z-ai\/glm/, /^moonshotai\/kimi/],
  BAD: /(:free|:batch|:tee|:online|:extended|-cyber|-legal|omni|image|audio|tts|embed|guard|preview|-exp\b|search|research|codex|coder|nano|-mini|lite|haiku|luna|-\d+b-a\d+b|-\d+b\b|vl-|-distill|realtime|transcribe)/i,
  FALLBACK: ['google/gemini-2.5-flash-lite', 'deepseek/deepseek-v4.1-flash-1017', 'google/gemma-4-26b-a4b-it:free'],
  state: null,
  caps() { return { inMax: +(localStorage.getItem('vm_cap_in') || 2), outMax: +(localStorage.getItem('vm_cap_out') || 10), ctxMin: 128000 }; },
  ok(m, fam, vision) {
    const c = this.caps(), a = m.architecture || {}, pr = m.pricing || {}, inp = a.input_modalities || [], out = a.output_modalities || [];
    if (!fam.some(r => r.test(m.id)) || this.BAD.test(m.id)) return false;
    if (!out.includes('text') || out.includes('image')) return false;
    if ((m.context_length || 0) < c.ctxMin) return false;
    const pi = +pr.prompt * 1e6, po = +pr.completion * 1e6;
    if (!(pi > 0) || !(po > 0) || pi > c.inMax || po > c.outMax) return false;
    if (vision && !inp.includes('image')) return false;
    return true;
  },
  rank(list, fam, vision) { return list.filter(m => this.ok(m, fam, vision)).sort((a, b) => (b.created || 0) - (a.created || 0)); },
  brief(m) { return m ? { id: m.id, created: new Date((m.created || 0) * 1000).toISOString().slice(0, 10), in: +(+m.pricing.prompt * 1e6).toFixed(3), out: +(+m.pricing.completion * 1e6).toFixed(3), ctx: m.context_length } : null; },
  async load(force) {
    if (!force) { try { const c = JSON.parse(localStorage.getItem(this.CACHE) || 'null'); if (c && Date.now() - c.at < this.TTL && JSON.stringify(c.caps) === JSON.stringify(this.caps())) { this.state = c; return c; } } catch (e) { } }
    const j = await (await fetch('https://openrouter.ai/api/v1/models')).json(), list = j.data || [];
    const g = this.rank(list, this.GENERAL, true), ad = this.rank(list, this.ADULT, false);
    const img = list.filter(m => (m.architecture?.output_modalities || []).includes('image') && !/(:batch|^openrouter\/)/.test(m.id)).sort((a, b) => (b.created || 0) - (a.created || 0));
    const FAMS = [['Gemini', /^google\/gemini-\d/], ['Claude', /^anthropic\/claude-(sonnet|opus|fable)/], ['GPT', /^openai\/gpt-\d/], ['Grok', /^x-ai\/grok-/], ['DeepSeek', /^deepseek\//], ['Qwen', /^qwen\//], ['Kimi', /^moonshotai\/kimi/], ['GLM', /^z-ai\/glm/], ['Mistral', /^mistralai\//]];
    const fam = FAMS.map(([n, rx]) => { const x = list.filter(q => rx.test(q.id) && !this.BAD.test(q.id) && (q.architecture?.output_modalities || []).join() === 'text' && (q.context_length || 0) >= 128000 && +q.pricing.prompt > 0).sort((a, b) => (b.created || 0) - (a.created || 0))[0]; return x ? { fam: n, ...this.brief(x) } : null; }).filter(Boolean);
    this.state = { fam, at: Date.now(), caps: this.caps(), general: this.brief(g[0]), adult: this.brief(ad[0]), generalAlt: g.slice(1, 5).map(m => m.id), adultAlt: ad.slice(1, 4).map(m => m.id), image: img.map(m => ({ id: m.id, name: m.name, created: new Date((m.created || 0) * 1000).toISOString().slice(0, 10), in: +m.pricing.prompt * 1e6, out: +m.pricing.completion * 1e6 })), total: list.length };
    localStorage.setItem(this.CACHE, JSON.stringify(this.state)); return this.state;
  },
  manual() { return (localStorage.getItem('vm_model') || '').trim(); },
  // 글 쓸 때 쓸 모델 목록 (앞에서부터 시도)
  chain(kind) {
    const s = this.state || {}, m = this.manual(), fb = (localStorage.getItem('vm_fallback') || '').trim();
    const auto = kind === 'adult' ? [s.adult && s.adult.id, s.general && s.general.id, ...(s.adultAlt || []).slice(0, 1)] : [s.general && s.general.id, ...(s.generalAlt || []).slice(0, 1)];
    return [...new Set([m, ...auto, fb, ...this.FALLBACK].filter(Boolean))];
  },
  label() {
    const s = this.state; if (!s) return '자동 모델 아직 못 고름 (🔄 눌러 줘)';
    const f = x => x ? x.id + ' (' + x.created + ', $' + x.in + '/$' + x.out + ' per M)' : '없음';
    return (this.manual() ? '🔒 수동 고정: ' + this.manual() + ' · ' : '') + '자동 최신 — 일반·그림분석: ' + f(s.general) + ' · 성인 글: ' + f(s.adult) + ' · 그림모델 최신: ' + ((s.image[0] || {}).id || '-') + ' · ' + new Date(s.at).toLocaleString('ko-KR');
  }
};
