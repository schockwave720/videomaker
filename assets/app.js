// 그림·주제로 영상 만들기 — 파일은 브라우저 밖으로 안 나감(AI에는 작은 썸네일만). 키는 localStorage에만.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = (k, v) => v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v);
const DEF = { model: 'google/gemini-2.5-flash-lite', fallback: 'google/gemma-4-26b-a4b-it:free' };
const WAN_SPACE = 'dream2589632147/Dream-wan2-2-fp8da-aoti-preview-2';
const S = { assets: [], music: null, plan: null, chat: [] };

function bind(id, key, def = '') { const el = $('#' + id); el.value = store(key) ?? def; el.addEventListener('change', () => { store(key, el.value.trim()); estimate(); }); }
function init() {
  bind('orKey', 'or_key'); bind('model', 'vm_model', DEF.model); bind('fallback', 'vm_fallback', DEF.fallback); bind('hfKey', 'hf_key');
  bind('res', 'vm_res', '720'); bind('fps', 'vm_fps', '24');
  $('#vision').checked = store('vm_vision') !== '0'; $('#vision').onchange = e => { store('vm_vision', e.target.checked ? '1' : '0'); estimate(); };
  $('#btnSettings').onclick = () => $('#settings').classList.toggle('open');
  if (!OR.key()) $('#settings').classList.add('open');
  $('#files').onchange = e => addFiles([...e.target.files]);
  $('#music').onchange = e => { S.music = e.target.files[0] || null; $('#musicInfo').textContent = S.music ? '🎵 ' + S.music.name : ''; };
  $('#btnPlan').onclick = makePlan; $('#btnChat').onclick = sendChat; $('#chatIn').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) sendChat(); };
  $('#btnPlay').onclick = preview; $('#btnRender').onclick = render;
  ['#topic', '#len'].forEach(s => $(s).addEventListener('input', estimate));
  $('#aspect').onchange = () => { if (S.plan) { S.plan.aspect = $('#aspect').value; drawTimeline(); } sizeCanvas(); };
  showSpend(); estimate(); sizeCanvas();
}
const showSpend = () => $('#spend').textContent = '$' + (+store('or_spend') || 0).toFixed(4);
async function estimate() {
  const n = S.assets.length || 3, e = await OR.estimate($('#model').value || DEF.model, 1800 + $('#topic').value.length + ($('#vision').checked ? n * 650 : 0), 120 + n * 90);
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
  $('#mediaList').innerHTML = S.assets.map((a, i) => `<div class="m"><img src="${a.thumb}"><span>${i + 1}${a.type === 'video' ? ' 🎞' : ''}</span></div>`).join('');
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
  const sys = `너는 숏폼 영상 편집자다. 사용자의 그림/영상 재료로 장면 구성표를 JSON으로 만든다. 형식: ${SCHEMA}\n규칙: media는 재료 번호(0부터). 가능하면 모든 재료를 한 번 이상 쓴다. 영상 재료의 duration은 그 길이 이하. 자막은 자연스러운 한국어, 장면마다 18자 안팎. JSON만 출력.${sysExtra || ''}`;
  const content = [{ type: 'text', text: userText }, ...visionParts()];
  const r = await OR.chat({ models: [$('#model').value || DEF.model, $('#fallback').value || DEF.fallback], title: 'VideoMaker', max_tokens: 3000, messages: [{ role: 'system', content: sys }, { role: 'user', content }] });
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
    const url = URL.createObjectURL(r.blob), v = $('#out'); v.src = url; v.style.display = 'block';
    const dl = $('#dl'); dl.href = url; dl.download = (S.plan.title || 'video').replace(/[\\/:*?"<>|]/g, '_') + '.mp4'; dl.style.display = 'inline-block';
    $('#renderInfo').textContent = `완성: ${r.W}×${r.H} · ${r.T.toFixed(1)}초 · ${r.N}프레임 · ${(r.blob.size / 1048576).toFixed(1)}MB · ${r.secs.toFixed(0)}초 걸림`;
    window.__lastRender = { size: r.blob.size, W: r.W, H: r.H, T: r.T, url };
  } catch (e) { $('#renderInfo').textContent = '⚠️ ' + e.message; console.error(e); }
  btn.disabled = false;
}

// ---------- AI 움직임 (무료 HF Space Wan 2.2 · SFW 전용) ----------
async function wanMotion(i) {
  const sc = S.plan.scenes[i], a = S.assets[sc.media];
  if (!confirm('그림 1장을 Hugging Face 무료 Space(Wan 2.2)로 보내 5초 움직이는 영상을 만들어. SFW(건전한 그림)만 돼. 몇 분 걸릴 수 있고 대기열이 길면 실패할 수 있어. 할까?')) return;
  say('ai', `🎞 ${i + 1}번 장면 AI 움직임 시작… (Wan 2.2 무료 Space)`);
  try {
    const { Client } = await import('https://cdn.jsdelivr.net/npm/@gradio/client@2.9.0/dist/index.min.js');
    const opts = store('hf_key') ? { hf_token: store('hf_key') } : {};
    const c = await Client.connect(WAN_SPACE, opts);
    const AR = { '9:16': 'Portrait 9:16', '16:9': 'Landscape 16:9', '1:1': 'Square 1:1' }[S.plan.aspect] || 'Auto (keep source ratio)';
    const NEG = 'overexposed, blurry, low quality, deformed face, identity drift, bad anatomy, extra fingers, warped body, flicker, text, watermark, nudity';
    const prompt = 'subtle natural cinematic motion, gentle camera movement' + (sc.subtitle ? ', ' + sc.subtitle : '');
    const res = await c.predict('/generate_video', [a.file, a.file, 'Single Image', prompt, 'Cinematic', 'Static', 'Medium', true, false, AR, 5, 16, 'Fast Preview', 6, NEG, 7, 42, true, 1.0, 1.0, 'UniPCMultistep', 3.0, true, false]);
    const pick = x => x && (x.url || (x.video && x.video.url) || (typeof x === 'string' ? x : null));
    const vurl = pick(res.data[1]) || pick(res.data[0]); if (!vurl) throw new Error('영상이 안 돌아왔어');
    const blob = await (await fetch(vurl)).blob();
    const asset = await loadAsset(new File([blob], `ai_${i + 1}.mp4`, { type: 'video/mp4' }));
    S.assets.push(asset); sc.media = S.assets.length - 1; sc.motion = 'none'; sc.duration = Math.min(sc.duration, asset.dur);
    drawMedia(); drawTimeline(); say('ai', `✓ ${i + 1}번 장면을 AI 영상(${asset.dur.toFixed(1)}초)으로 바꿨어`);
  } catch (e) { say('ai', '⚠️ AI 움직임 실패: ' + (e.message || e) + ' (무료 Space는 대기열·하루 한도가 있어. 나중에 다시)'); }
}
init();
