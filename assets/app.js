// 그림과비디오생성툴 — 편집·렌더는 브라우저 안. 생성은 고른 엔진 공급자로 직접. 키는 금고(PIN) 또는 이 기기 localStorage에만.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = (k, v) => v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v);
const DEF = { model: 'google/gemini-2.5-flash-lite', fallback: 'google/gemma-4-26b-a4b-it:free' };
const WAN_SPACE = 'dream2589632147/Dream-wan2-2-fp8da-aoti-preview-2';
const S = { assets: [], music: null, plan: null, chat: [] };

function bind(id, key, def = '') { const el = $('#' + id); el.value = store(key) ?? def; el.addEventListener('change', () => { store(key, el.value.trim()); estimate(); }); }
function init() {
  bind('orKey', 'or_key'); bind('naiKey', 'key_novelai'); bind('wsKey', 'key_wavespeed'); bind('xaiKey', 'key_xai'); bind('metaKey', 'key_meta'); bind('hfKey', 'hf_key'); ['gemini', 'gemini2', 'openai', 'krea', 'civitai', 'minimax', 'poe', 'runpod', 'elevenlabs'].forEach(k => bind('k_' + k, 'key_' + k));
  bind('model', 'vm_model', ''); bind('fallback', 'vm_fallback', ''); bind('capIn', 'vm_cap_in', '2'); bind('capOut', 'vm_cap_out', '10');
  $('#btnModels').onclick = () => loadModels(true); ['#model', '#fallback'].forEach(s => $(s).addEventListener('change', () => { $('#autoModel').textContent = MODELS.label(); })); ['#capIn', '#capOut'].forEach(s => $(s).addEventListener('change', () => loadModels(true))); bind('cap', 'spend_cap', '1');
  bind('res', 'vm_res', '720'); bind('fps', 'vm_fps', '24');
  $('#vision').checked = store('vm_vision') !== '0'; $('#vision').onchange = e => { store('vm_vision', e.target.checked ? '1' : '0'); estimate(); };
  $('#btnSettings').onclick = () => $('#settings').classList.toggle('open');
  if (!hasKey('openrouter')) $('#settings').classList.add('open');
  paintVault(); window.onSpendChange = showSpend; ORDERS.bind('orders', 'saveOrders', 'resetOrders', t => say('ai', t)); initGen();
  $('#btnSeries').onclick = seriesGo; $('#btnSeriesVid').onclick = seriesToVideo; $('#btnStitch').onclick = stitchClips;
  $('#seriesVideo').innerHTML = ENGINES.filter(e => e.kind === 'i2v').map(e => '<option value="' + e.id + '">' + engineLabel(e) + '</option>').join(''); $('#seriesVideo').value = store('vm_svid') || 'hf:wan'; $('#seriesVideo').onchange = () => store('vm_svid', $('#seriesVideo').value);
  $('#btnPodList').onclick = podList; $('#btnPodStart').onclick = podStart; $('#btnPodGen').onclick = podGen;
  flowInit(); loadModels(false);
  $('#files').onchange = e => addFiles([...e.target.files]);
  $('#music').onchange = e => { S.music = e.target.files[0] || null; $('#musicInfo').textContent = S.music ? '🎵 ' + S.music.name : ''; };
  $('#btnPlan').onclick = makePlan; $('#btnChat').onclick = sendChat; $('#chatIn').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) sendChat(); };
  $('#btnPlay').onclick = preview; $('#btnRender').onclick = render;
  $('#enfStyle').checked = store('vm_enf_style') === '1'; $('#enfStyle').onchange = e => store('vm_enf_style', e.target.checked ? '1' : '0');
  $('#enfGrade').checked = store('vm_enf_grade') === '1'; $('#enfGrade').onchange = e => store('vm_enf_grade', e.target.checked ? '1' : '0');
  $('#btnGradeAsset').onclick = gradeAsset;
  ['#topic', '#len'].forEach(s => $(s).addEventListener('input', estimate));
  $('#aspect').onchange = () => { if (S.plan) { S.plan.aspect = $('#aspect').value; drawTimeline(); } sizeCanvas(); };
  showSpend(); estimate(); sizeCanvas();
}
const showSpend = () => { if ($('#flowSpend')) $('#flowSpend').textContent = SPEND.text(); $('#spend').textContent = '$' + (+store('or_spend') || 0).toFixed(4); $('#spendLine').textContent = SPEND.text(); $('#genSpend').textContent = '💸 ' + SPEND.text(); };
async function estimate() {
  const n = S.assets.length || 3, e = await OR.estimate(MODELS.chain('general')[0], 1800 + $('#topic').value.length + ($('#vision').checked ? n * 650 : 0), 120 + n * 90);
  $('#estimate').textContent = `예상 1회: ~${e.inTok.toLocaleString()}+${e.outTok} 토큰 ≈ $${e.usd.toFixed(4)}`;
}

// ---------- 재료 ----------
function thumbOf(el, w = 256) {
  const iw = el.naturalWidth || el.videoWidth, ih = el.naturalHeight || el.videoHeight, s = w / Math.max(iw, ih);
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(iw * s)); c.height = Math.max(1, Math.round(ih * s));
  c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.7);
}
function loadAsset(file) {
  const url = URL.createObjectURL(file), isV = file.type.startsWith('video');
  return new Promise((res, rej) => {
    if (isV) {
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      v.onloadeddata = async () => { await R.seek(v, Math.min(0.5, v.duration / 2)); res({ type: 'video', name: file.name, url, el: v, w: v.videoWidth, h: v.videoHeight, dur: v.duration, thumb: thumbOf(v), file }); };
      v.onerror = () => rej(new Error(file.name + ' 영상을 못 읽음'));
    } else {
      const im = new Image(); im.onload = () => res({ type: 'image', name: file.name, url, el: im, w: im.naturalWidth, h: im.naturalHeight, thumb: thumbOf(im), file });
      im.onerror = () => rej(new Error(file.name + ' 그림을 못 읽음')); im.src = url;
    }
  });
}
async function addFiles(files) {
  for (const f of files) { try { S.assets.push(await loadAsset(f)); } catch (e) { say('ai', '⚠️ ' + e.message); } }
  drawMedia(); estimate(); if (S.plan) drawTimeline();
}
function drawMedia() {
  $('#mediaList').innerHTML = S.assets.map((a, i) => `<div class="m"><img src="${a.thumb}"><span>${i + 1}${a.type === 'video' ? ' 🎞' : ''}</span>${a.type === 'image' ? `<button title="이 그림을 영상으로" data-i2v="${i}">🎞</button>` : ''}</div>`).join('');
  $('#mediaList').querySelectorAll('[data-i2v]').forEach(b => b.onclick = () => toVideo(+b.dataset.i2v));
  fillGenSrc();
  const g = $('#gradeSrc'); if (g) { const v = g.value; g.innerHTML = S.assets.map((a, i) => '<option value="' + i + '">' + (i + 1) + '번 ' + (a.type === 'video' ? '🎞 ' : '') + esc(a.name).slice(0, 26) + '</option>').join('') || '<option value="">(재료 없음)</option>'; if (v) g.value = v; }
}
// 🌃 재료 하나에 Enforcer 그레이드 (ffmpeg.wasm · apply_enforcer_grade.sh와 같은 필터) → 결과도 재료로
async function gradeAsset() {
  const i = +$('#gradeSrc').value, a = S.assets[i]; if (!a) return say('ai', '그레이드할 그림이나 클립을 골라 줘');
  say('ai', '🌃 ' + (i + 1) + '번 ' + (a.type === 'video' ? '클립' : '그림') + '에 Enforcer 그레이드 적용 중… (ffmpeg.wasm)');
  try {
    const t0 = performance.now(), blob = await ENFORCER.grade(a.file), isV = a.type === 'video';
    const f = new File([blob], a.name.replace(/\.[^.]+$/, '') + '_enforcer.' + (isV ? 'mp4' : /png/.test(blob.type) ? 'png' : 'jpg'), { type: blob.type });
    const na = await loadAsset(f); na.graded = true; S.assets.push(na); drawMedia();
    say('ai', '✓ 그레이드 완료 → 재료 ' + S.assets.length + '번 (' + Math.round((performance.now() - t0) / 1000) + '초)');
  } catch (e) { say('ai', '⚠️ ' + e.message); }
}

// ---------- AI 구성 ----------
const SCHEMA = `{"title":"짧은 제목","scenes":[{"media":0,"duration":3.0,"motion":"zoom_in|zoom_out|pan_left|pan_right|pan_up|pan_down|none","transition":"fade|cut","subtitle":"한국어 자막 (짧게, 한두 줄)"}],"style":{"subSize":44,"subColor":"#ffffff","subPos":"bottom|middle|top","subBox":true},"musicVolume":0.8}`;
function assetList() { return S.assets.map((a, i) => `${i}: ${a.type === 'video' ? '영상 ' + a.dur.toFixed(1) + '초' : '그림'} ${a.w}x${a.h} "${a.name}"`).join('\n'); }
function visionParts() { return $('#vision').checked ? S.assets.flatMap((a, i) => [{ type: 'text', text: '재료 ' + i }, { type: 'image_url', image_url: { url: a.thumb } }]) : []; }
function normalize(p, target) {
  const n = S.assets.length;
  p.scenes = (p.scenes || []).filter(s => Number.isInteger(+s.media) && +s.media >= 0 && +s.media < n).map(s => {
    const a = S.assets[+s.media];
    let d = Math.max(0.8, Math.min(30, +s.duration || 3)); if (a.type === 'video') d = Math.min(d, a.dur);
    return { media: +s.media, duration: Math.round(d * 10) / 10, motion: MOTIONS.includes(s.motion) ? s.motion : 'zoom_in', transition: TRANS.includes(s.transition) ? s.transition : 'fade', subtitle: String(s.subtitle || '').slice(0, 120) };
  });
  if (!p.scenes.length) p.scenes = S.assets.map((a, i) => ({ media: i, duration: 3, motion: 'zoom_in', transition: 'fade', subtitle: '' }));
  if (target) { // 목표 길이에 맞추기
    const t = R.total(p), k = target / t;
    if (Math.abs(t - target) > 0.3) p.scenes.forEach(s => { const a = S.assets[s.media]; s.duration = Math.round(Math.min(a.type === 'video' ? a.dur : 30, Math.max(0.8, s.duration * k)) * 10) / 10; });
    const diff = target - R.total(p), last = p.scenes[p.scenes.length - 1];
    if (S.assets[last.media].type === 'image') last.duration = Math.max(0.8, Math.round((last.duration + diff) * 10) / 10);
  }
  p.style = Object.assign({ subSize: 44, subColor: '#ffffff', subPos: 'bottom', subBox: true }, p.style || {});
  p.style.subSize = Math.max(20, Math.min(110, +p.style.subSize || 44));
  p.aspect = $('#aspect').value; p.musicVolume = Math.max(0, Math.min(1.5, +p.musicVolume || 0.8));
  return p;
}
async function askAI(userText, sysExtra) {
  const sys = `너는 숏폼 영상 편집자다. 사용자의 그림/영상 재료로 장면 구성표를 JSON으로 만든다. 형식: ${SCHEMA}\n규칙: media는 재료 번호(0부터). 가능하면 모든 재료를 한 번 이상 쓴다. 영상 재료의 duration은 그 길이 이하. 자막은 자연스러운 한국어, 장면마다 18자 안팎. JSON만 출력.${ORDERS.block()}${sysExtra || ''}`;
  const content = [{ type: 'text', text: userText }, ...visionParts()];
  const r = await OR.chat({ models: MODELS.chain('general'), title: 'VideoMaker', max_tokens: 3000, messages: [{ role: 'system', content: sys }, { role: 'user', content }] });
  OR.addSpend(r.usage); showSpend(); return r;
}
async function makePlan() {
  if (!S.assets.length) return say('ai', '먼저 그림이나 영상을 올려 줘');
  const btn = $('#btnPlan'); btn.disabled = true;
  try {
    const target = Math.max(3, +$('#len').value || 15);
    const r = await askAI(`재료:\n${assetList()}\n\n주제/대본:\n${$('#topic').value || '(없음 — 그림을 보고 어울리게)'}\n\n목표 길이: ${target}초, 화면비 ${$('#aspect').value}.`);
    S.plan = normalize(r.data, target); drawTimeline();
    say('ai', `구성 완료: 장면 ${S.plan.scenes.length}개 · ${R.total(S.plan).toFixed(1)}초 "${S.plan.title || ''}"\n(${r.model} · ${OR.costText(r.usage)})\n고칠 게 있으면 말해 줘.`);
    await drawStill(0);
  } catch (e) { say('ai', '⚠️ ' + e.message); }
  btn.disabled = false;
}
async function sendChat() {
  const txt = $('#chatIn').value.trim(); if (!txt) return;
  $('#chatIn').value = ''; say('me', txt);
  if (!S.plan) return say('ai', '먼저 ✨ AI 구성 만들기를 눌러 줘 (재료가 있어야 해)');
  $('#btnChat').disabled = true;
  try {
    const hist = S.chat.slice(-6).map(m => (m.who === 'me' ? '사용자: ' : '편집자: ') + m.text).join('\n');
    const r = await askAI(`재료:\n${assetList()}\n\n현재 구성표 (각 장면의 no = 사용자가 부르는 장면 번호):\n${JSON.stringify({ ...S.plan, scenes: S.plan.scenes.map((x, k) => ({ no: k + 1, ...x })) })}\n\n최근 대화:\n${hist}\n\n${$('#lockLen').checked ? '전체 길이는 ' + (+$('#len').value || 15) + '초로 유지(한 장면을 늘리면 다른 장면을 줄임).\n' : ''}요청: ${txt}`,
      `\n지금은 수정 모드: 요청대로 현재 구성표를 고쳐서 {"reply":"무엇을 바꿨는지 한국어 한 줄","plan":{…전체 구성표…}} 로 출력. 요청과 상관없는 부분은 그대로 둔다. "N번 장면"은 no가 N인 장면이다. "길게"는 그 장면 duration을 늘리는 것, "짧게"는 줄이는 것. "자막 크게"는 style.subSize를 키운다. 출력 scenes에도 no를 그대로 둔다.`);
    const p = r.data.plan || r.data; S.plan = normalize(p, $('#lockLen').checked ? Math.max(3, +$('#len').value || 15) : 0); drawTimeline();
    say('ai', (r.data.reply || '수정했어') + `\n(${OR.costText(r.usage)})`); await drawStill(0);
  } catch (e) { say('ai', '⚠️ ' + e.message); }
  $('#btnChat').disabled = false;
}
function say(who, text) {
  S.chat.push({ who, text }); const d = document.createElement('div'); d.className = 'msg ' + who; d.textContent = text;
  $('#chatLog').appendChild(d); $('#chatLog').scrollTop = 1e9;
}

// ---------- 타임라인 ----------
function drawTimeline() {
  const p = S.plan, box = $('#timeline'); if (!p) return;
  $('#total').textContent = `· 장면 ${p.scenes.length}개 · ${R.total(p).toFixed(1)}초 · 자막 ${p.style.subSize}px ${p.style.subPos}`;
  const opt = (arr, v, lab) => arr.map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${lab[x] || x}</option>`).join('');
  const ML = { zoom_in: '줌인', zoom_out: '줌아웃', pan_left: '←이동', pan_right: '→이동', pan_up: '↑이동', pan_down: '↓이동', none: '고정' }, TL = { fade: '페이드', cut: '컷' };
  box.innerHTML = p.scenes.map((s, i) => { const a = S.assets[s.media]; return `<div class="scene" data-i="${i}">
    <div class="pic"><img src="${a.thumb}"></div><div>
    <div class="ctl"><label class="muted" style="margin:0">#${i + 1} 재료<select data-k="media">${S.assets.map((x, j) => `<option value="${j}" ${j === s.media ? 'selected' : ''}>${j + 1}${x.type === 'video' ? '🎞' : ''}</option>`).join('')}</select></label>
      <label class="muted" style="margin:0">초<input type="number" step="0.1" min="0.8" data-k="duration" value="${s.duration}"></label>
      <label class="muted" style="margin:0">움직임<select data-k="motion">${opt(MOTIONS, s.motion, ML)}</select></label>
      <label class="muted" style="margin:0">전환<select data-k="transition">${opt(TRANS, s.transition, TL)}</select></label></div>
    <textarea data-k="subtitle" placeholder="자막">${esc(s.subtitle)}</textarea>
    <div class="ops"><button class="ghost" data-op="up">▲</button><button class="ghost" data-op="down">▼</button><button class="ghost" data-op="del">삭제</button><button class="ghost" data-op="dup">복제</button>
    ${a.type === 'image' ? '<button class="ghost" data-op="wan" title="무료 Hugging Face Space · SFW 전용 · 몇 분 걸릴 수 있음">🎞 AI 움직임 (SFW 전용·느림)</button>' : ''}</div></div></div>`; }).join('');
  box.querySelectorAll('.scene').forEach(el => {
    const i = +el.dataset.i;
    el.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => {
      const k = inp.dataset.k, s = S.plan.scenes[i];
      s[k] = k === 'media' ? +inp.value : k === 'duration' ? Math.max(0.8, +inp.value || 3) : inp.value;
      S.plan = normalize(S.plan, 0); drawTimeline(); drawStill(R.starts(S.plan)[i] + 0.3);
    });
    el.querySelectorAll('[data-op]').forEach(b => b.onclick = () => sceneOp(b.dataset.op, i));
    el.querySelector('.pic').onclick = () => drawStill(R.starts(S.plan)[i] + 0.3);
  });
}
function sceneOp(op, i) {
  const sc = S.plan.scenes;
  if (op === 'up' && i > 0) [sc[i - 1], sc[i]] = [sc[i], sc[i - 1]];
  if (op === 'down' && i < sc.length - 1) [sc[i + 1], sc[i]] = [sc[i], sc[i + 1]];
  if (op === 'del' && sc.length > 1) sc.splice(i, 1);
  if (op === 'dup') sc.splice(i + 1, 0, { ...sc[i] });
  if (op === 'wan') return wanMotion(i);
  drawTimeline();
}

// ---------- 미리보기 / 렌더 ----------
function sizeCanvas() { const [W, H] = R.size($('#aspect').value, 540); const c = $('#cv'); c.width = W; c.height = H; }
async function drawStill(t) { if (!S.plan) return; sizeCanvas(); const c = $('#cv'); await document.fonts.load('900 40px "Noto Sans KR"').catch(() => { }); await R.drawFrame(c.getContext('2d'), S.plan, S.assets, t, c.width, c.height); }
let playing = false;
async function preview() {
  if (!S.plan) return; if (playing) { playing = false; return; }
  playing = true; $('#btnPlay').textContent = '⏸ 멈춤'; sizeCanvas();
  const c = $('#cv'), ctx = c.getContext('2d'), T = R.total(S.plan), t0 = performance.now();
  while (playing) { const t = (performance.now() - t0) / 1000; if (t >= T) break; await R.drawFrame(ctx, S.plan, S.assets, t, c.width, c.height); await new Promise(r => requestAnimationFrame(r)); }
  playing = false; $('#btnPlay').textContent = '▶ 미리보기';
}
async function render() {
  if (!S.plan) return say('ai', '먼저 구성을 만들어 줘');
  const btn = $('#btnRender'), pr = $('#prog'); btn.disabled = true; pr.style.display = 'block'; pr.value = 0;
  try {
    const r = await R.render({ plan: S.plan, assets: S.assets, music: S.music, res: +$('#res').value, fps: +$('#fps').value, onProgress: v => pr.value = v, onStatus: m => $('#renderInfo').textContent = m });
    if ($('#enfGrade').checked) { $('#renderInfo').textContent = '🌃 Enforcer 그레이드 적용 중…'; r.blob = await ENFORCER.grade(r.blob); r.graded = true; }
    const url = URL.createObjectURL(r.blob), v = $('#out'); v.src = url; v.style.display = 'block';
    const dl = $('#dl'); dl.href = url; dl.download = (S.plan.title || 'video').replace(/[\\/:*?"<>|]/g, '_') + (r.graded ? '_enforcer' : '') + '.mp4'; dl.style.display = 'inline-block';
    $('#renderInfo').textContent = `완성: ${r.W}×${r.H} · ${r.T.toFixed(1)}초 · ${r.N}프레임 · ${(r.blob.size / 1048576).toFixed(1)}MB · ${r.secs.toFixed(0)}초 걸림` + (r.graded ? ' · 🌃 Enforcer 그레이드' : '');
    window.__lastRender = { size: r.blob.size, W: r.W, H: r.H, T: r.T, url };
  } catch (e) { $('#renderInfo').textContent = '⚠️ ' + e.message; console.error(e); }
  btn.disabled = false;
}

// ---------- AI 움직임 (무료 HF Space Wan 2.2 · SFW 전용) ----------
async function wanMotion(i) {
  const sc = S.plan.scenes[i], a = S.assets[sc.media]; if (!a || a.type !== 'image') return say('ai', '그림 장면만 AI 움직임이 돼');
  const sel = GEN.find($('#genEngine').value), e = sel && sel.kind === 'i2v' ? sel : GEN.find('hf:wan');
  say('ai', `🎞 ${i + 1}번 장면 AI 움직임 시작… (${e.name})`);
  try {
    const prompt = 'subtle natural cinematic motion, gentle handheld camera movement, vlog feel' + (sc.subtitle ? ', ' + sc.subtitle : '');
    const out = await GEN.run(e, { prompt, aspect: S.plan.aspect, image: a.file, dur: 5 }, t => $('#genInfo').textContent = t);
    const asset = await loadAsset(new File([out.blob], `ai_${i + 1}.mp4`, { type: 'video/mp4' }));
    S.assets.push(asset); sc.media = S.assets.length - 1; sc.motion = 'none'; sc.duration = Math.min(sc.duration, asset.dur);
    drawMedia(); drawTimeline(); say('ai', `✓ ${i + 1}번 장면을 AI 영상(${asset.dur.toFixed(1)}초)으로 바꿨어 · $${out.cost.toFixed(3)}`);
  } catch (e2) { say('ai', '⚠️ AI 움직임 실패: ' + (e2.message || e2)); }
}

// ---------- 🎨 생성 ----------
const IMG_SRC_KINDS = e => e.kind === 'i2v' || e.kind === 'up' || (e.kind === 'image' && e.i2i);
function engineLabel(e) { return esc(e.name) + ' — ' + (e.costText || (e.cost ? '$' + engCost(e).toFixed(3) : '무료')) + (e.note ? ' ⚠️ ' + esc(e.note) : '') + (e.key && !hasKey(e.key) ? ' (키 없음)' : ''); }
function initGen() {
  const sel = $('#genEngine'), keep = sel.value || store('vm_engine') || 'nai';
  sel.innerHTML = Object.entries(KIND_LABEL).map(([k, lab]) => '<optgroup label="' + lab + '">' + ENGINES.filter(e => e.kind === k).map(e => '<option value="' + e.id + '">' + engineLabel(e) + '</option>').join('') + '</optgroup>').join('');
  sel.value = keep; if (!sel.value) sel.value = 'nai';
  sel.onchange = () => { store('vm_engine', sel.value); genUI(); };
  $('#genAspect').value = store('vm_gaspect') || '9:16'; $('#genAspect').onchange = () => store('vm_gaspect', $('#genAspect').value);
  $('#genStyle').value = store('vm_style') || 'preset21'; $('#genStyle').onchange = () => { store('vm_style', $('#genStyle').value); $('#genNeg').value = naiCompose('', $('#genNude').checked).negative; };
  $('#charBlock').value = store('vm_char') || ''; $('#charBlock').onchange = () => store('vm_char', $('#charBlock').value);
  $('#genSeed').value = store('vm_seed') || ''; $('#genSeed').onchange = () => store('vm_seed', $('#genSeed').value.trim());
  $('#genNeg').value = naiCompose('', false).negative;
  $('#btnWrite').onclick = genWrite; $('#btnGen').onclick = genGo; $('#genDur').oninput = genUI;
  $('#impossible').innerHTML = IMPOSSIBLE.map(([a, b]) => '<li><b>' + esc(a) + '</b> — ' + esc(b) + '</li>').join('');
  window.onVaultChange = () => { initGen(); genUI(); podSweep(); flowPaint(true); };
  genUI(); fillGenSrc();
}
function genUI() {
  const e = GEN.find($('#genEngine').value); if (!e) return;
  $('#genSrcBox').style.display = IMG_SRC_KINDS(e) ? '' : 'none'; $('#genDurBox').style.display = (e.kind === 'i2v' || e.kind === 't2v') ? '' : 'none';
  $('#genNegBox').style.display = (e.id === 'nai' || e.syntax === 'tags' || e.id.includes('qwen/2512')) ? '' : 'none';
  $('#genStyleBox').style.display = e.id === 'nai' ? '' : 'none';
  $('#genStrBox').style.display = e.kind === 'image' && e.i2i ? '' : 'none';
  $('#genSyntax').textContent = e.id === 'nai' ? '(NAI 태그 · 화풍 프리셋·캐릭터 블록·음모 규칙 자동)' : e.syntax === 'tags' ? '(SD 태그 · 품질 접두어 자동)' : e.kind === 'image' ? '(영어 자연어)' : e.kind === 'up' ? '(업스케일은 프롬프트 안 씀)' : e.kind === 'tts' ? '(읽을 대본 · 한국어 가능)' : '(영어 움직임 묘사 · handheld vlog 자동 확인)';
  const c = engCost(e, +$('#genDur').value); $('#genInfo').textContent = '이번 1회 ≈ ' + (e.costText || (c ? '$' + c.toFixed(3) : '무료')) + ' · ' + (e.sfw ? 'SFW 전용' : '성인 허용') + (e.note ? ' · ⚠️ ' + e.note : '') + (e.key && !hasKey(e.key) ? ' · ⚠️ 키 없음' : '');
  fillGenSrc();
}
function fillGenSrc() {
  const s = $('#genSrc'); if (!s) return; const v = s.value, e = GEN.find($('#genEngine').value) || {};
  const opts = S.assets.map((a, i) => a.type === 'image' ? '<option value="' + i + '">' + (i + 1) + '번 ' + esc(a.name).slice(0, 30) + '</option>' : '').join('');
  s.innerHTML = (e.kind === 'image' && !e.needImage ? '<option value="">(없음 — 새로 그리기)</option>' : '') + (opts || (e.kind === 'image' ? '' : '<option value="">(그림 재료 없음)</option>'));
  if ([...s.options].some(o => o.value === v)) s.value = v;
}
function toVideo(i) {
  const e = GEN.find($('#genEngine').value); if (!e || e.kind !== 'i2v') $('#genEngine').value = 'hf:wan';
  genUI(); fillGenSrc(); $('#genSrc').value = String(i); $('#genPanel').scrollIntoView({ behavior: 'smooth' });
  if (!$('#genPrompt').value) $('#genPrompt').value = 'slow natural motion, soft breathing, hair moving gently, handheld vlog footage, phone camera slowly pushing in, keep face, outfit and pose consistent';
}
async function genWrite() {
  const e = GEN.find($('#genEngine').value), idea = $('#genIdea').value.trim(); if (!idea) return $('#genInfo').textContent = '아이디어를 먼저 적어 줘';
  $('#btnWrite').disabled = true; $('#genInfo').textContent = '✍️ 프롬프트 쓰는 중…';
  try {
    const r = await GEN.write(e, idea, $('#genAspect').value, '', { charBlock: $('#charBlock').value.trim() });
    $('#genPrompt').value = r.prompt || ''; $('#genNude').checked = !!r.nudity && !e.sfw;
    if (e.id === 'nai') $('#genNeg').value = naiCompose('', $('#genNude').checked).negative;
    $('#genInfo').textContent = '✓ ' + (r.note || '프롬프트 완성') + ' · ' + r.model + ' · ' + OR.costText(r.usage);
  } catch (x) { $('#genInfo').textContent = '⚠️ ' + (x.message || x); }
  $('#btnWrite').disabled = false;
}
// 엔진별 최종 입력 만들기 (NAI 프리셋·캐릭터 블록·시리즈 seed·handheld vlog 규칙)
function buildInput(e, prompt, extra = {}) {
  // extra: 4단계 흐름(감독 AI)이 값을 직접 넘길 때 — 없으면 고급 패널의 값을 읽음
  const has = k => k in extra, dom = (k, f) => has(k) ? extra[k] : f();
  const o = { aspect: dom('aspect', () => $('#genAspect').value), dur: dom('dur', () => +$('#genDur').value || 5), seed: dom('seed', () => $('#genSeed').value.trim() || undefined), strength: dom('strength', () => +$('#genStr').value || 0.6) };
  const nude = dom('nudity', () => $('#genNude').checked), block = dom('block', () => $('#charBlock').value.trim()), style = dom('style', () => $('#genStyle').value), neg = dom('negative', () => $('#genNeg').value.trim());
  if (e.id === 'nai') { const c = naiCompose(prompt, nude, style, block); o.prompt = c.prompt; o.negative = neg ? (neg.includes('child, loli') ? neg : neg + ', ' + PRESET21.hard_stop) : c.negative; if (nude) o.negative = o.negative.replace(/\bfull nude,\s*/g, '').replace(/\bnaked,\s*/g, ''); }
  else {
    let p = prompt; if (block && e.kind === 'image' && !p.includes(block.slice(0, 30))) p = block + ', ' + p;
    if ((e.kind === 'i2v' || e.kind === 't2v') && !(/handheld/i.test(p) && /vlog/i.test(p))) p += ', handheld vlog footage, phone camera held in one hand, natural slight shake';
    o.prompt = e.kind === 'tts' ? p : p + (e.sfw ? '' : '. All characters are adults aged 21+.');
  }
  o.prompt = ENFORCER.add(o.prompt, e.kind);
  return o;
}
async function addGenAsset(e, out, o) {
  const isV = e.kind === 'i2v' || e.kind === 't2v';
  if (e.kind === 'tts') { S.music = new File([out.blob], 'narration_' + Date.now() + '.mp3', { type: 'audio/mpeg' }); $('#musicInfo').textContent = '🔊 나레이션: ' + S.music.name + ' (배경음 칸에 들어감)'; return null; }
  const ext = isV ? 'mp4' : (out.blob.type.includes('png') ? 'png' : out.blob.type.includes('webp') ? 'webp' : 'jpg');
  const f = new File([out.blob], 'gen_' + e.id.replace(/[^a-z0-9]+/gi, '_').slice(0, 40) + '_' + Date.now() + '.' + ext, { type: isV ? 'video/mp4' : (out.blob.type || 'image/png') });
  const asset = await loadAsset(f); asset.gen = { engine: e.id, prompt: o.prompt, cost: out.cost, meta: out.meta }; S.assets.push(asset); drawMedia(); estimate(); if (S.plan) drawTimeline();
  const url = URL.createObjectURL(f);
  $('#genOut').insertAdjacentHTML('afterbegin', '<div class="m">' + (isV ? '<video src="' + url + '" muted loop autoplay playsinline></video>' : '<img src="' + url + '">') + '<span>' + S.assets.length + '</span><a class="gdl" href="' + url + '" download="' + f.name + '" style="position:absolute;right:4px;bottom:4px;background:#000a;border-radius:6px;padding:0 6px;color:#fff">⬇</a></div>');
  fillGenSrc(); return asset;
}
async function genGo() {
  const e = GEN.find($('#genEngine').value); let prompt = $('#genPrompt').value.trim();
  if (!prompt && e.kind !== 'up') return $('#genInfo').textContent = '프롬프트가 비었어 (✍️ AI 프롬프트 쓰기를 눌러도 돼)';
  const o = buildInput(e, prompt);
  if (IMG_SRC_KINDS(e)) { const v = $('#genSrc').value, a = v === '' ? null : S.assets[+v]; if (a && a.type === 'image') o.image = a.file; else if (e.kind !== 'image' || e.needImage) return $('#genInfo').textContent = '원본 그림을 골라 줘 (재료에 그림이 있어야 해)'; }
  if ($('#useRefs').checked && e.refs) o.refs = S.assets.filter(a => a.type === 'image' && a.ref).map(a => a.file).slice(0, 3);
  $('#btnGen').disabled = true; const t0 = Date.now(); $('#genInfo').textContent = '🎨 ' + e.name + ' 생성 중…';
  try {
    const out = await GEN.run(e, o, t => $('#genInfo').textContent = '⏳ ' + t);
    const asset = await addGenAsset(e, out, o);
    let qa = '';
    if ($('#orderCheck').checked && e.kind === 'image') { try { const q = await GEN.orderCheck(out.blob, prompt); qa = ' · 🛡 주문 검수 ' + (q.pass ? '통과' : '불합격') + ' ' + (q.score ?? '') + '/10' + (q.issues && q.issues.length ? ' (' + q.issues.join(', ') + ')' : ''); if (asset) asset.qa = q; } catch (x) { qa = ' · 🛡 검수 실패: ' + x.message; } }
    $('#genInfo').textContent = '✓ 완료 ' + Math.round((Date.now() - t0) / 1000) + '초 · $' + out.cost.toFixed(3) + (asset ? ' · 재료 ' + S.assets.length + '번으로 추가됨' : '') + (out.meta && out.meta.seed != null ? ' · seed ' + out.meta.seed : '') + (out.meta && out.meta.nsfw_flag ? ' · (공급자 NSFW 표시)' : '') + qa;
    window.__lastGen = { engine: e.id, cost: out.cost, type: out.blob.type, size: out.blob.size, prompt: (o.prompt || '').slice(0, 4000), negative: o.negative || '', meta: out.meta };
  } catch (x) { $('#genInfo').textContent = '⚠️ ' + (x.message || x); window.__lastGen = { error: String(x.message || x) }; }
  $('#btnGen').disabled = false; showSpend();
}

// ---------- 🧬 시리즈 (캐릭터 고정 + 같은 seed) → 영상 체인 → 이어붙이기 ----------
async function seriesGo() {
  const e = GEN.find($('#genEngine').value); if (!e || e.kind !== 'image') return say('ai', '시리즈는 🖼 그림 엔진을 골라야 해');
  const lines = $('#seriesScenes').value.split('\n').map(s => s.trim()).filter(Boolean); if (!lines.length) return say('ai', '장면을 한 줄에 하나씩 적어 줘');
  if (!$('#genSeed').value.trim()) { $('#genSeed').value = String(Math.floor(Math.random() * 2 ** 31)); store('vm_seed', $('#genSeed').value); }
  const block = $('#charBlock').value.trim(), btn = $('#btnSeries'); btn.disabled = true;
  try {
    say('ai', '🧬 시리즈 ' + lines.length + '장 · ' + e.name + ' · seed ' + $('#genSeed').value + ' 고정' + (block ? ' · 캐릭터 블록 고정' : '') + ' — 프롬프트 쓰는 중…');
    const w = await GEN.writeSeries(e, lines.map((l, i) => (i + 1) + '. ' + l).join('\n'), $('#genAspect').value, block);
    let first = null; S.series = [];
    for (let i = 0; i < lines.length; i++) {
      const sc = w.scenes[i] || { prompt: lines[i] }, o = buildInput(e, sc.prompt, { nudity: !!sc.nudity && !e.sfw });
      if (first && e.id !== 'nai' && e.i2i && !e.seed) o.refs = [first]; // seed가 없는 엔진은 1번 그림을 참고 그림으로 넣어 얼굴 고정
      if (first && e.refs) o.refs = [first];
      $('#genInfo').textContent = '🧬 ' + (i + 1) + '/' + lines.length + ' 생성 중…';
      const out = await GEN.run(e, o, t => $('#genInfo').textContent = '🧬 ' + (i + 1) + '/' + lines.length + ' ⏳ ' + t);
      const a = await addGenAsset(e, out, o); if (!first) { first = out.blob; a.ref = true; } S.series.push(S.assets.length - 1);
    }
    say('ai', '✓ 시리즈 ' + lines.length + '장 완료 (재료 ' + S.series.map(i => i + 1).join(', ') + '번) · ' + SPEND.text() + '\n이제 🎞 시리즈 전부 영상으로 → 🧩 이어붙이기 순서로 누르면 돼.');
  } catch (x) { say('ai', '⚠️ 시리즈 실패: ' + (x.message || x)); }
  btn.disabled = false; showSpend();
}
async function seriesToVideo() {
  const e = GEN.find($('#seriesVideo').value); if (!e) return; const ids = (S.series && S.series.length ? S.series : S.assets.map((a, i) => a.type === 'image' ? i : -1).filter(i => i >= 0));
  if (!ids.length) return say('ai', '영상으로 바꿀 그림이 없어'); const btn = $('#btnSeriesVid'); btn.disabled = true; S.seriesClips = [];
  try {
    for (const [k, i] of ids.entries()) {
      const a = S.assets[i]; let p = $('#seriesMotion').value.trim() || 'subtle natural motion, soft breathing, hair moving gently, handheld vlog footage, phone camera slowly pushing in, keep face, outfit and pose consistent';
      p = ENFORCER.add(p, 'i2v');
      const o = { prompt: p + (/handheld/i.test(p) && /vlog/i.test(p) ? '' : ', handheld vlog footage'), aspect: $('#genAspect').value, dur: 5, image: a.file };
      say('ai', '🎞 ' + (k + 1) + '/' + ids.length + ' (' + (i + 1) + '번 그림) → ' + e.name);
      const out = await GEN.run(e, o, t => $('#genInfo').textContent = '🎞 ' + (k + 1) + '/' + ids.length + ' ⏳ ' + t);
      await addGenAsset(e, out, o); S.seriesClips.push(S.assets.length - 1);
    }
    say('ai', '✓ 영상 ' + S.seriesClips.length + '개 완료 · ' + SPEND.text());
  } catch (x) { say('ai', '⚠️ 영상 체인 멈춤: ' + (x.message || x)); }
  btn.disabled = false; showSpend();
}
async function stitchClips() {
  const ids = S.seriesClips && S.seriesClips.length ? S.seriesClips : S.assets.map((a, i) => a.type === 'video' ? i : -1).filter(i => i >= 0);
  if (!ids.length) return say('ai', '이어붙일 영상 클립이 없어');
  S.plan = normalize({ title: '이어붙이기', scenes: ids.map(i => ({ media: i, duration: S.assets[i].dur, motion: 'none', transition: 'fade', subtitle: '' })) }, 0);
  drawTimeline(); await drawStill(0); say('ai', '🧩 클립 ' + ids.length + '개를 타임라인에 순서대로 넣었어 (' + R.total(S.plan).toFixed(1) + '초). 🎞 MP4 만들기를 누르면 하나로 합쳐져.');
  $('#timeline').scrollIntoView({ behavior: 'smooth' });
}

// ---------- 🖥 RunPod ----------
async function podSweep() { if (!getKey('runpod')) return; try { const m = await POD.sweep(); if (m.length) say('ai', m.join('\n')); } catch (e) { } }
async function podList() {
  try { const m = await POD.list(); $('#podInfo').textContent = '잔액 $' + (+m.clientBalance).toFixed(2) + ' · 지금 시간당 $' + (+m.currentSpendPerHr).toFixed(3) + ' · 팟 ' + (m.pods || []).length + '개';
    $('#podList').innerHTML = (m.pods || []).map(p => '<div class="row" style="align-items:center"><span style="flex:3">' + esc(p.name) + ' · ' + esc(p.id) + ' · ' + esc(p.desiredStatus) + ' · $' + p.costPerHr + '/h · ' + Math.round(((p.runtime || {}).uptimeInSeconds || 0) / 60) + '분</span><button class="ghost" data-pod="' + esc(p.id) + '" style="flex:0 0 auto">⏹ 종료</button></div>').join('') || '<p class="muted">켜진 팟 없음</p>';
    $('#podList').querySelectorAll('[data-pod]').forEach(b => b.onclick = async () => { if (!confirm('팟 ' + b.dataset.pod + ' 를 종료(terminate)할까?')) return; try { await POD.stop(b.dataset.pod); podList(); } catch (e) { $('#podInfo').textContent = '⚠️ ' + e.message; } });
  } catch (e) { $('#podInfo').textContent = '⚠️ ' + e.message; }
}
async function podStart() {
  const min = Math.max(5, Math.min(120, +$('#podMin').value || 20));
  if (!confirm('RunPod GPU 팟을 켤까? 최대 $' + (POD.MAXRATE * min / 60).toFixed(2) + ' (시간당 $' + POD.MAXRATE + ' 이하 GPU만) · ' + min + '분 뒤 자동 종료')) return;
  $('#podInfo').textContent = '켜는 중…';
  try { const p = await POD.start({ minutes: min, useVolume: $('#podVol').checked }); S.pod = p.id; $('#podId').value = p.id; $('#podInfo').textContent = '✓ ' + p.gpu + ' $' + p.costPerHr + '/h · ' + p.id + ' · ' + min + '분 뒤 자동 종료. ComfyUI가 뜨는 데 몇 분 걸려'; podList(); }
  catch (e) { $('#podInfo').textContent = '⚠️ ' + e.message; }
}
async function podGen() {
  const id = $('#podId').value.trim(); if (!id) return $('#podInfo').textContent = '팟 ID가 필요해';
  try {
    const list = await POD.ckpts(id); const ck = $('#podCkpt'); if (!ck.value) { ck.innerHTML = list.map(x => '<option>' + esc(x) + '</option>').join(''); }
    const prompt = $('#genPrompt').value.trim(); if (!prompt) return $('#podInfo').textContent = '위 생성 칸에 프롬프트를 먼저 써 줘';
    const out = await POD.gen(id, { prompt, aspect: $('#genAspect').value, seed: $('#genSeed').value.trim(), ckpt: ck.value || list[0] }, t => $('#podInfo').textContent = '⏳ ' + t);
    await addGenAsset({ id: 'runpod', kind: 'image' }, { ...out, cost: 0 }, { prompt }); $('#podInfo').textContent = '✓ ComfyUI 그림 완료 (' + out.meta.model + ')';
  } catch (e) { $('#podInfo').textContent = '⚠️ ' + e.message; }
}

// ---------- 🤖 자동 최신 모델 ----------
async function loadModels(force) {
  $('#autoModel').textContent = '🔄 OpenRouter 모델 목록 확인 중…';
  try { const s = await MODELS.load(force); addOrImageEngines(s); initGen(); flowPaint(); $('#autoModel').textContent = MODELS.label(); estimate(); }
  catch (e) { $('#autoModel').textContent = '⚠️ 모델 목록 실패: ' + e.message + ' — 대체 목록(' + MODELS.FALLBACK[0] + ')으로 씀'; }
}

(window.VAULT_READY || Promise.resolve()).then(init);
