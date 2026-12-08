// 🎨 생성 엔진 모음 — Grok 봇들이 쓰는 그림·영상 생성 방식을 브라우저에서 그대로.
// 모든 공급자가 브라우저 CORS를 허용함(2026-12-08 확인) → 키는 금고/설정에서 바로 씀. 결과 파일만 CORS가 없으면 중계(/media)로 받음.
const RELAY = 'https://tastefinder-relay.schockwave719.workers.dev';
const WS = 'https://api.wavespeed.ai/api/v3';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NAI_SIZE = { '9:16': [832, 1216], '16:9': [1216, 832], '1:1': [1024, 1024] };
const ENGINES = [
  // ---- 그림 ----
  { id: 'nai', kind: 'image', name: 'NAI V5 · preset21 · 28스텝', cost: 0, costText: '$0 (Opus 무료 범위)', key: 'novelai', prov: 'NovelAI', syntax: 'nai', adult: true },
  { id: 'ws:bytedance/seedream-v5.0-flash', kind: 'image', name: 'Seedream 5.0 Flash (WaveSpeed)', cost: 0.027, key: 'wavespeed', prov: 'WaveSpeed', adult: true },
  { id: 'ws:wavespeed-ai/z-image/turbo', kind: 'image', name: 'Z-Image Turbo (WaveSpeed)', cost: 0.005, key: 'wavespeed', prov: 'WaveSpeed', adult: true },
  { id: 'ws:wavespeed-ai/krea-v2/turbo', kind: 'image', name: 'Krea 2 Turbo (WaveSpeed)', cost: 0.012, key: 'wavespeed', prov: 'WaveSpeed' },
  { id: 'ws:wavespeed-ai/qwen-image/text-to-image-2512', kind: 'image', name: 'Qwen Image 2512 (WaveSpeed)', cost: 0.02, key: 'wavespeed', prov: 'WaveSpeed' },
  { id: 'xai:grok-imagine-image', kind: 'image', name: 'Grok Imagine 이미지 (xAI API)', cost: 0.02, key: 'xai', prov: 'xAI' },
  { id: 'meta:muse-image-1.0', kind: 'image', name: 'Meta Muse Image (SFW)', cost: 0.01, key: 'meta', prov: 'Meta', sfw: true },
  { id: 'or:google/gemini-3.1-flash-lite-image', kind: 'image', name: 'Gemini 3.1 Flash Lite Image (OpenRouter)', cost: 0.035, key: 'openrouter', prov: 'OpenRouter', sfw: true },
  { id: 'hf:qwen', kind: 'image', name: 'Qwen 쾌속 (무료 HF Space · SFW)', cost: 0, key: null, prov: 'HF무료', sfw: true },
  // ---- 그림 → 영상 ----
  { id: 'hf:wan', kind: 'i2v', name: 'Wan 2.2 (무료 HF Space · SFW · 느림)', cost: 0, key: null, prov: 'HF무료', sfw: true },
  { id: 'ws:wavespeed-ai/wan-2.2-spicy/image-to-video', kind: 'i2v', name: 'Wan 2.2 Spicy 480p 5초 (WaveSpeed)', cost: 0.15, key: 'wavespeed', prov: 'WaveSpeed', adult: true },
  { id: 'ws:wavespeed-ai/minimax-h3/image-to-video-spicy', kind: 'i2v', name: 'MiniMax Hailuo H3 Spicy 480p 5초 (WaveSpeed)', cost: 0.20, key: 'wavespeed', prov: 'WaveSpeed', adult: true },
  { id: 'ws:sand-ai/magi-2/image-to-video', kind: 'i2v', name: 'Magi-2 1080p+소리 ($0.08/초 · SFW)', cost: 0.40, perSec: 0.08, key: 'wavespeed', prov: 'WaveSpeed', sfw: true },
  { id: 'xaiv:grok-imagine-video-1.5-lite', kind: 'i2v', name: 'Grok Imagine 영상 lite (xAI API · SFW)', cost: 0.30, key: 'xai', prov: 'xAI', sfw: true },
  // ---- 글 → 영상 ----
  { id: 'hf:fasth3', kind: 't2v', name: 'Fast H3 소리 포함 (무료 HF Space · SFW)', cost: 0, key: null, prov: 'HF무료', sfw: true },
  { id: 'ws:sand-ai/magi-2/text-to-video', kind: 't2v', name: 'Magi-2 1080p+소리 ($0.08/초 · SFW)', cost: 0.40, perSec: 0.08, key: 'wavespeed', prov: 'WaveSpeed', sfw: true },
  { id: 'xaiv:grok-imagine-video-1.5-lite:t2v', kind: 't2v', name: 'Grok Imagine 영상 lite (xAI API · SFW)', cost: 0.30, key: 'xai', prov: 'xAI', sfw: true }
];
const engCost = (e, dur) => e.perSec ? e.perSec * (dur || 5) : e.cost;
const KIND_LABEL = { image: '🖼 그림 만들기', i2v: '🎞 그림 → 영상', t2v: '🎬 글 → 영상' };

async function blobToDataURL(b) { return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
function b64ToBlob(b64, type) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type }); }
async function fetchMedia(url) {
  if (url.startsWith('data:')) return await (await fetch(url)).blob();
  try { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.blob(); }
  catch (e) { const r = await fetch(RELAY + '/media?url=' + encodeURIComponent(url)); if (!r.ok) throw new Error('결과 파일을 못 받음: ' + (await r.text()).slice(0, 120)); return await r.blob(); }
}
// NAI는 zip으로 돌려줌 → 첫 파일 꺼내기 (central directory 기준)
async function unzipFirst(buf) {
  const dv = new DataView(buf); let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('NAI 응답이 zip이 아님');
  const cd = dv.getUint32(eocd + 16, true), method = dv.getUint16(cd + 10, true), csize = dv.getUint32(cd + 20, true), lho = dv.getUint32(cd + 42, true);
  const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
  const data = new Uint8Array(buf, start, csize);
  if (method === 0) return new Blob([data], { type: 'image/png' });
  const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Blob([await new Response(ds).arrayBuffer()], { type: 'image/png' });
}
// NAI 프롬프트 규칙 강제: SD식 (tag:1.2) → {tag}, 품질 단어 제거
function naiClean(p) {
  return p.replace(/\(([^():]+):\s*[0-9.]+\)/g, '{$1}').replace(/\bpreset\s?21\b,?\s*/gi, '').replace(/\b(masterpiece|best quality|high quality|highres|ultra detailed|8k|4k|uhd)\b,?\s*/gi, '').replace(/\s*,\s*,+/g, ', ').replace(/^\s*,|,\s*$/g, '').trim();
}
function naiCompose(scene, nudity) {
  const prompt = `${PRESET21.artist}, ${naiClean(scene)}, ${PRESET21.quality}`;
  let neg = PRESET21.negative + HOUSE_NEG + ', ' + PRESET21.hard_stop;
  if (nudity) neg = neg.replace(/\bfull nude,\s*/g, '').replace(/\bnaked,\s*/g, '');
  return { prompt, negative: neg };
}

const RUN = {
  async nai({ prompt, negative, aspect }) {
    const key = needKey('novelai', 'NovelAI'); const [width, height] = NAI_SIZE[aspect] || NAI_SIZE['9:16'];
    const seed = Math.floor(Math.random() * 2 ** 32);
    const cap = t => ({ caption: { base_caption: t, char_captions: [] }, use_coords: false, use_order: true });
    const params = { params_version: 4, width, height, scale: 5.5, sampler: 'k_euler_ancestral', steps: 28, seed, n_samples: 1, ucPreset: 0, qualityToggle: true, noise_schedule: 'karras', cfg_rescale: 0, prompt, negative_prompt: negative, v4_prompt: cap(prompt), v4_negative_prompt: cap(negative) };
    const r = await fetch('https://image.novelai.net/ai/generate-image', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Accept: 'application/zip' }, body: JSON.stringify({ input: prompt, model: 'nai-diffusion-5-full', action: 'generate', parameters: params }) });
    if (!r.ok) throw new Error('NAI HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return { blob: await unzipFirst(await r.arrayBuffer()), meta: { model: 'nai-diffusion-5-full', seed, width, height } };
  },
  async wsUpload(blob) {
    const fd = new FormData(); fd.append('file', blob, blob.type.includes('png') ? 'in.png' : 'in.jpg');
    const j = await (await fetch(WS + '/media/upload/binary', { method: 'POST', headers: { Authorization: 'Bearer ' + needKey('wavespeed', 'WaveSpeed') }, body: fd })).json();
    if (!j.data || !j.data.download_url) throw new Error('WaveSpeed 업로드 실패: ' + JSON.stringify(j).slice(0, 150)); return j.data.download_url;
  },
  async ws(model, payload, onStatus) {
    const key = needKey('wavespeed', 'WaveSpeed'), H = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
    const j = await (await fetch(`${WS}/${model}`, { method: 'POST', headers: H, body: JSON.stringify(payload) })).json();
    const id = j.data && j.data.id; if (!id) throw new Error('WaveSpeed 요청 실패: ' + JSON.stringify(j).slice(0, 200));
    for (let i = 0; i < 300; i++) {
      await sleep(3000); const d = (await (await fetch(`${WS}/predictions/${id}/result`, { headers: H })).json()).data || {};
      onStatus && onStatus(`WaveSpeed ${d.status || '...'} (${(i + 1) * 3}초)`);
      if (d.status === 'completed') return { blob: await fetchMedia(d.outputs[0]), meta: { model, id, nsfw_flag: d.has_nsfw_contents } };
      if (d.status === 'failed') throw new Error('WaveSpeed 실패: ' + (d.error || ''));
    }
    throw new Error('WaveSpeed 시간 초과');
  },
  async xaiImage(model, { prompt, aspect }) {
    const r = await fetch('https://api.x.ai/v1/images/generations', { method: 'POST', headers: { Authorization: 'Bearer ' + needKey('xai', 'xAI'), 'Content-Type': 'application/json' }, body: JSON.stringify({ model, prompt, n: 1, response_format: 'b64_json', aspect_ratio: aspect }) });
    const j = await r.json(); if (!r.ok) throw new Error('xAI ' + r.status + ' ' + JSON.stringify(j).slice(0, 200));
    const d = j.data[0]; return { blob: d.b64_json ? b64ToBlob(d.b64_json, 'image/jpeg') : await fetchMedia(d.url), meta: { model } };
  },
  async xaiVideo(model, { prompt, aspect, image, dur }, onStatus) {
    const key = needKey('xai', 'xAI'), H = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
    const body = { model, prompt, duration: dur || 5, resolution: '480p', aspect_ratio: aspect }; if (image) body.image = { url: await blobToDataURL(image) };
    const s = await (await fetch('https://api.x.ai/v1/videos/generations', { method: 'POST', headers: H, body: JSON.stringify(body) })).json();
    if (!s.request_id) throw new Error('xAI 영상 요청 실패: ' + JSON.stringify(s).slice(0, 200));
    for (let i = 0; i < 120; i++) {
      await sleep(5000); const f = await (await fetch('https://api.x.ai/v1/videos/' + s.request_id, { headers: H })).json();
      onStatus && onStatus(`xAI ${f.status || '...'} (${(i + 1) * 5}초)`);
      if (f.status === 'done') return { blob: await fetchMedia(f.video.url), meta: { model } };
      if (f.status === 'failed' || f.status === 'expired') throw new Error('xAI 영상 실패: ' + (f.error || f.status));
    }
    throw new Error('xAI 시간 초과');
  },
  async meta({ prompt }) {
    const r = await fetch('https://api.meta.ai/v1/images/generations', { method: 'POST', headers: { Authorization: 'Bearer ' + needKey('meta', 'Meta'), 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'muse-image-1.0', prompt, n: 1, response_format: 'b64_json', size: '1024x1024' }) });
    const j = await r.json(); if (!r.ok) throw new Error('Meta ' + r.status + ' ' + JSON.stringify(j).slice(0, 200));
    const d = j.data[0]; return { blob: d.b64_json ? b64ToBlob(d.b64_json, 'image/png') : await fetchMedia(d.url), meta: { model: 'muse-image-1.0' } };
  },
  async orImage(model, { prompt }) {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + needKey('openrouter', 'OpenRouter'), 'Content-Type': 'application/json', 'X-Title': 'VideoMaker' }, body: JSON.stringify({ model, modalities: ['image', 'text'], messages: [{ role: 'user', content: prompt }], usage: { include: true } }) });
    const j = await r.json(); if (!r.ok || j.error) throw new Error('OpenRouter ' + JSON.stringify(j.error || j).slice(0, 200));
    const im = (j.choices[0].message.images || [])[0]; if (!im) throw new Error('그림이 안 돌아옴 (거절일 수 있음)');
    return { blob: await fetchMedia(im.image_url.url), meta: { model }, actual: j.usage && j.usage.cost };
  },
  async gradio(space, endpoint, args, order) {
    const { Client } = await import('https://cdn.jsdelivr.net/npm/@gradio/client@2.9.0/dist/index.min.js');
    const tok = getKey('hf'); const c = await Client.connect(space, tok ? { hf_token: tok } : {});
    const res = await c.predict(endpoint, args);
    const pick = x => x && (typeof x === 'string' ? x : x.url || (x.video && x.video.url) || (x.image && x.image.url) || null);
    const d = res.data || [], url = (order ? order.map(i => pick(d[i])) : d.map(pick)).find(Boolean); if (!url) throw new Error('Space가 결과를 안 줌');
    return { blob: await fetchMedia(url), meta: { space } };
  }
};

const GEN = {
  find: id => ENGINES.find(e => e.id === id),
  async run(e, o, onStatus) {
    const est = engCost(e, o.dur); SPEND.check(est, e.name);
    const [, model] = e.id.split(/:(.+)/);
    let out;
    if (e.id === 'nai') out = await RUN.nai(o);
    else if (e.id.startsWith('ws:')) {
      const p = { prompt: o.prompt }; const A = o.aspect;
      if (e.kind === 'image') {
        if (/seedream|krea/.test(model)) Object.assign(p, { aspect_ratio: A, resolution: '1k' }); else p.size = { '9:16': '832*1472', '16:9': '1472*832', '1:1': '1024*1024' }[A];
        if (/seedream/.test(model)) p.output_format = 'jpeg';
      } else {
        if (e.kind === 'i2v') p.image = await RUN.wsUpload(o.image);
        if (/magi-2/.test(model)) Object.assign(p, { aspect_ratio: A, duration: o.dur || 5, generate_audio: true }); else Object.assign(p, { resolution: '480p', duration: 5 });
      }
      out = await RUN.ws(model, p, onStatus);
    }
    else if (e.id.startsWith('xai:')) out = await RUN.xaiImage(model, o);
    else if (e.id.startsWith('xaiv:')) out = await RUN.xaiVideo(model.replace(':t2v', ''), { ...o, image: e.kind === 'i2v' ? o.image : null }, onStatus);
    else if (e.id.startsWith('meta:')) out = await RUN.meta(o);
    else if (e.id.startsWith('or:')) out = await RUN.orImage(model, o);
    else if (e.id === 'hf:qwen') out = await RUN.gradio('linoyts/qwen-image-2-1-realtime', '/generate', [o.prompt, [], Math.floor(Math.random() * 1e6), 1024, o.aspect]);
    else if (e.id === 'hf:fasth3') out = await RUN.gradio('hugging-apps/fasth3-8step-v2-demo', '/generate', [o.prompt, { '16:9': '960x544 · 16:9 fast', '9:16': '544x960 · 9:16 fast', '1:1': '544x544 · 1:1 fast' }[o.aspect], o.dur || 5, true, 1000]);
    else if (e.id === 'hf:wan') {
      const AR = { '9:16': 'Portrait 9:16', '16:9': 'Landscape 16:9', '1:1': 'Square 1:1' }[o.aspect] || 'Auto (keep source ratio)';
      const NEG = 'overexposed, blurry, low quality, deformed face, identity drift, bad anatomy, extra fingers, warped body, flicker, text, watermark, nudity';
      out = await RUN.gradio('dream2589632147/Dream-wan2-2-fp8da-aoti-preview-2', '/generate_video', [o.image, o.image, 'Single Image', o.prompt, 'Cinematic', 'Static', 'Medium', true, false, AR, 5, 16, 'Fast Preview', 6, NEG, 7, 42, true, 1.0, 1.0, 'UniPCMultistep', 3.0, true, false], [1, 0]);
    }
    else throw new Error('모르는 엔진 ' + e.id);
    const paid = out.actual != null ? +out.actual : est; if (paid > 0) SPEND.add(e.prov, paid);
    return { ...out, cost: paid };
  },
  // OpenRouter로 엔진에 맞는 프롬프트 쓰기 (내 주문 반영)
  async write(e, idea, aspect, extra) {
    const nai = e.syntax === 'nai', video = e.kind !== 'image';
    const rules = nai
      ? 'NovelAI V5용 영어 Danbooru 태그를 쉼표로. 순서: 인원 태그(1girl 등) → 장면·인물·의상·조명·배경·분위기(디테일 60개 안팎). 작가·화풍 태그(oil painting, photorealistic, preset21 등)와 품질 태그는 쓰지 마(앱이 preset21을 앞뒤에 붙임). 강조는 {태그}, 약화는 [태그]. (tag:1.2) 같은 가중치 금지. masterpiece/best quality/4k 금지.'
      : video ? '영상 움직임 프롬프트(영어 자연어): 구체적인 동작·카메라 움직임·분위기, 의상·포즈·구도 유지 조건. 반드시 handheld 와 vlog 두 단어를 모두 넣어.' : '영어 자연어로 장면을 자세히 묘사(인물, 의상, 조명, 배경, 화풍).';
    const safety = e.sfw ? ' 이 엔진은 SFW 전용: 노출·성행위 묘사 없이 써.' : '';
    const r = await OR.chat({ models: [document.getElementById('model').value || 'google/gemini-2.5-flash-lite', document.getElementById('fallback').value || 'google/gemma-4-26b-a4b-it:free'], title: 'VideoMaker', max_tokens: 1200,
      messages: [{ role: 'system', content: `너는 이미지·영상 생성 프롬프트 작가다. 모든 인물은 21세 이상 성인 허구 인물.${ORDERS.block()}\n규칙: ${rules}${safety}\n출력 JSON: {"prompt":"…","nudity":true|false,"note":"한국어 한 줄"}` },
        { role: 'user', content: `아이디어: ${idea}\n화면비: ${aspect}${extra ? '\n참고: ' + extra : ''}` }] });
    OR.addSpend(r.usage);
    return { ...r.data, usage: r.usage };
  }
};
