// 🎨 생성 엔진 모음 v3 — Grok 봇들이 쓰는 그림·영상 생성 모델과 방식을 브라우저에서 그대로.
// 브라우저 CORS가 되는 공급자는 직접 부르고(키는 금고/설정), CORS가 없는 곳(MiniMax·RunPod)과 CORS 없는 결과 파일만 videomaker-relay를 거침(중계는 키를 저장 안 함).
const RELAY = 'https://videomaker-relay.schockwave719.workers.dev';
const WS = 'https://api.wavespeed.ai/api/v3', KREA = 'https://api.krea.ai', CIVO = 'https://orchestration.civitai.com';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NAI_SIZE = { '9:16': [832, 1216], '16:9': [1216, 832], '1:1': [1024, 1024] };
const OAI_SIZE = { '9:16': '1024x1536', '16:9': '1536x1024', '1:1': '1024x1024' };
const BUZZ_USD = 0.001; // Civitai Buzz 1개 ≈ $0.001
// ---- 스타일 프리셋 (atelier / risu-char-nai-jev 규칙 그대로) ----
const OIL_PRESET = 'oil painint style, impressionist style, digital art style, anime coloring, soft glossy shading, detailed illustration, delicate linework, rich color depth';
const PUBIC_TAGS = '{black pubic hair}, {thick curly pubic hair}, {dense coarse pubic hair}';
const CIV_NEG = 'lowres, bad anatomy, worst quality, low quality, bad hands, mutated hands, extra fingers, missing fingers, deformed, disfigured, extra limbs, fused fingers, text, watermark, signature, logo, plastic skin, doll, childish, chibi, loli, young, child, teen, youthful face, baby face, childlike, petite, flat chest, school uniform, underage, real person, celebrity, likeness';
const CIV_PRE = { Pony: ['score_9, score_8_up, score_7_up, source_real, rating_explicit, ', 'score_6, score_5, score_4, source_cartoon, '], SDXL: ['raw photo, amateur photograph, realistic, ', 'cartoon, anime, illustration, painting, 3d render, '], IL: ['masterpiece, best quality, amazing quality, very aesthetic, absurdres, newest, ', 'worst quality, low quality, bad quality, '], AN: ['masterpiece, best quality, score_9, ', 'worst quality, low quality, bad quality, '], NONE: ['', ''] };
const CIV_MODELS = {
  BigLoveKreaLens2: { buzz: 12, note: 'Civitai 무료 체험 끝(이 모델) — 멤버십 필요할 수 있음', api: 'v2', eco: 'krea2', urn: 'urn:air:krea2:checkpoint:civitai:897413@3492089', steps: 8, cfg: 1, sampler: 'er_sde', scheduler: 'beta', pre: 'NONE' },
  SNOFSKrea: { buzz: 12, note: 'krea2 계열은 무료 체험 제한이 있음', api: 'v2', eco: 'krea2', urn: 'urn:air:krea2:checkpoint:civitai:2416142@3474402', steps: 8, cfg: 1, sampler: 'euler', scheduler: 'simple', pre: 'NONE' },
  DirtyMossV2: { buzz: 39, api: 'v2', eco: 'mossImage', urn: 'urn:air:mossimage:checkpoint:civitai:3015644@3473330', steps: 25, cfg: 2.5, sampler: 'er_sde', scheduler: 'simple', pre: 'NONE' },
  IllustrijTinker: { buzz: 12, api: 'v2', eco: 'anima', urn: 'urn:air:anima:checkpoint:civitai:1025051@3349494', steps: 20, cfg: 5, sampler: 'er_sde', scheduler: 'beta', pre: 'AN' },
  BigLovePony3: { buzz: 4, api: 'v1', urn: 'urn:air:sdxl:checkpoint:civitai:897413@1973705', steps: 30, cfg: 5, pre: 'Pony' },
  RealTasticPro: { buzz: 4, api: 'v1', urn: 'urn:air:sdxl:checkpoint:civitai:3029481@3441213', steps: 30, cfg: 5, pre: 'Pony' },
  PrimeLust: { buzz: 4, api: 'v1', urn: 'urn:air:sdxl:checkpoint:civitai:2793689@3150410', steps: 30, cfg: 5, pre: 'SDXL' }
};
// ---- 엔진 목록 ----
const ENGINES = [
  // 🖼 그림 (i2i: 원본 그림을 넣어 고치기 가능 · seed: 시리즈 고정 seed 지원)
  { id: 'nai', kind: 'image', i2i: true, seed: true, name: 'NAI V5 · preset21/유화/없음 · 28스텝', cost: 0, costText: '$0 (Opus 무료 범위)', key: 'novelai', prov: 'NovelAI', syntax: 'nai', adult: true },
  { id: 'krea:image/z-image/z-image', kb: 'ar', kind: 'image', i2i: true, seed: true, name: 'Z-Image (Krea · 제일 빠름 · 실사)', cost: 0.01, costText: 'Krea 크레딧 ≈$0.01', key: 'krea', prov: 'Krea' },
  { id: 'krea:image/krea/krea-2/medium-turbo', kb: 'ar', kind: 'image', i2i: true, seed: true, name: 'Krea 2 Medium Turbo (Krea)', cost: 0.01, costText: 'Krea 크레딧 ≈$0.01', key: 'krea', prov: 'Krea' },
  { id: 'krea:image/krea/krea-2/medium', kb: 'ar', kind: 'image', i2i: true, seed: true, name: 'Krea 2 Medium (Krea · 일러스트)', cost: 0.02, costText: 'Krea 크레딧 ≈$0.02', key: 'krea', prov: 'Krea' },
  { id: 'krea:image/krea/krea-3', kb: 'nb', kind: 'image', i2i: true, seed: true, name: 'Krea 3 (Krea · 생성+편집)', cost: 0.04, costText: 'Krea 크레딧 ≈$0.04', key: 'krea', prov: 'Krea' },
  { id: 'krea:image/bytedance/seedream-5-lite', kb: 'wh', kind: 'image', seed: true, name: 'Seedream 5 Lite (Krea)', cost: 0.03, costText: 'Krea 크레딧 ≈$0.03', key: 'krea', prov: 'Krea' },
  { id: 'krea:image/qwen/2512', kb: 'wh', kind: 'image', seed: true, name: 'Qwen Image 2512 (Krea)', cost: 0.02, costText: 'Krea 크레딧 ≈$0.02', key: 'krea', prov: 'Krea' },
  { id: 'krea:image/google/nano-banana-2.1', kb: 'nb', kind: 'image', i2i: true, name: 'Nano Banana 2.1 (Krea · Flow와 같은 모델 · SFW)', cost: 0.04, costText: 'Krea 크레딧 ≈$0.04', key: 'krea', prov: 'Krea', sfw: true },
  { id: 'krea:image/xai/grok-imagine-2', kb: 'ar', kind: 'image', name: 'Grok Imagine 2 (Krea)', cost: 0.03, costText: 'Krea 크레딧 ≈$0.03', key: 'krea', prov: 'Krea' },
  { id: 'krea:image/bfl/flux-1-kontext-dev', kb: 'kontext', kind: 'image', i2i: true, needImage: true, name: 'FLUX Kontext 편집 (Krea · 원본 그림 필수)', cost: 0.02, costText: 'Krea 크레딧 ≈$0.02', key: 'krea', prov: 'Krea' },
  ...Object.entries(CIV_MODELS).map(([n, m]) => ({ id: 'civ:' + n, kind: 'image', seed: true, name: n + ' (Civitai ' + (m.eco || 'SDXL ' + m.pre) + ' · 성인)', cost: m.buzz * BUZZ_USD, costText: 'Buzz ≈' + m.buzz + '개', key: 'civitai', prov: 'Civitai', adult: true, syntax: 'tags', note: m.note })),
  { id: 'xai:grok-imagine-image-2.0', kind: 'image', i2i: true, name: 'Grok Imagine 이미지 2.0 (xAI API)', cost: 0.07, key: 'xai', prov: 'xAI' },
  { id: 'xai:grok-imagine-image', kind: 'image', i2i: true, name: 'Grok Imagine 이미지 (xAI API)', cost: 0.02, key: 'xai', prov: 'xAI' },
  { id: 'gem:gemini-3.1-flash-image', kind: 'image', i2i: true, refs: true, name: 'Nano Banana 2.1 = Gemini 3.1 Flash Image (Gemini API · SFW)', cost: 0.045, key: 'gemini', prov: 'Gemini', sfw: true },
  { id: 'gem:gemini-3.1-flash-lite-image', kind: 'image', i2i: true, refs: true, name: 'Gemini 3.1 Flash Lite Image (Gemini API · SFW)', cost: 0.02, key: 'gemini', prov: 'Gemini', sfw: true },
  { id: 'gem:gemini-3-pro-image', kind: 'image', i2i: true, refs: true, name: 'Nano Banana Pro = Gemini 3 Pro Image (Gemini API · SFW)', cost: 0.14, key: 'gemini', prov: 'Gemini', sfw: true },
  { id: 'gem:gemini-2.5-flash-image', kind: 'image', i2i: true, refs: true, name: 'Gemini 2.5 Flash Image (Gemini API · SFW)', cost: 0.039, key: 'gemini', prov: 'Gemini', sfw: true },
  { id: 'oai:gpt-image-2', kind: 'image', i2i: true, refs: true, name: 'GPT Image 2 저화질 (OpenAI · SFW)', cost: 0.015, key: 'openai', prov: 'OpenAI', sfw: true, note: 'OpenAI 크레딧 0 — 충전해야 돼' },
  { id: 'or:google/gemini-3.1-flash-lite-image', kind: 'image', i2i: true, name: 'Gemini 3.1 Flash Lite Image (OpenRouter · SFW)', cost: 0.035, key: 'openrouter', prov: 'OpenRouter', sfw: true },
  ...[['nano-banana-2', 'Nano Banana 2', 0.04], ['gpt-image-2', 'GPT Image 2', 0.05], ['seedream-5.0-lite', 'Seedream 5.0 Lite', 0.03], ['qwen-image-2', 'Qwen Image 2', 0.02], ['wan2.7-image', 'Wan 2.7 Image', 0.03], ['grok-imagine-image', 'Grok Imagine', 0.03]].map(([b, n, c]) => ({ id: 'poe:' + b, kind: 'image', i2i: true, name: n + ' (Poe)', cost: c, costText: 'Poe 포인트 ≈$' + c, key: 'poe', prov: 'Poe', sfw: true, note: 'Poe 포인트 소진 — 충전해야 돼' })),
  { id: 'meta:muse-image-1.0', kind: 'image', name: 'Meta Muse Image (SFW)', cost: 0.01, key: 'meta', prov: 'Meta', sfw: true },
  { id: 'hf:qwen', kind: 'image', name: 'Qwen 쾌속 (무료 HF Space · SFW)', cost: 0, key: null, prov: 'HF무료', sfw: true },
  { id: 'ws:bytedance/seedream-v5.0-flash', kind: 'image', name: 'Seedream 5.0 Flash (WaveSpeed)', cost: 0.027, key: 'wavespeed', prov: 'WaveSpeed', adult: true, note: '잔액 $0 — 충전해야 돼' },
  { id: 'ws:wavespeed-ai/z-image/turbo', kind: 'image', name: 'Z-Image Turbo (WaveSpeed)', cost: 0.005, key: 'wavespeed', prov: 'WaveSpeed', adult: true, note: '잔액 $0 — 충전해야 돼' },
  { id: 'ws:wavespeed-ai/qwen-image/text-to-image-2512', kind: 'image', name: 'Qwen Image 2512 (WaveSpeed)', cost: 0.02, key: 'wavespeed', prov: 'WaveSpeed', note: '잔액 $0 — 충전해야 돼' },
  // ⬆ 업스케일
  { id: 'up:browser', kind: 'up', name: '브라우저 2배 (무료 · 내 컴퓨터에서)', cost: 0, key: null, prov: '브라우저' },
  { id: 'up:krea:enhance/krea/enhance', kind: 'up', name: 'Krea Enhance 2배 (디테일 추가)', cost: 0.03, costText: 'Krea 크레딧 ≈$0.03', key: 'krea', prov: 'Krea' },
  { id: 'up:krea:enhance/topaz/standard-enhance', kind: 'up', name: 'Topaz Standard 2배 (Krea · 원본 충실)', cost: 0.05, costText: 'Krea 크레딧 ≈$0.05', key: 'krea', prov: 'Krea' },
  { id: 'up:nai', kind: 'up', name: 'NAI 업스케일 4배 (640px 안팎으로 줄여서 보냄)', cost: 0, costText: 'Anlas', key: 'novelai', prov: 'NovelAI' },
  // 🎞 그림→영상 / 🎬 글→영상 (vid() 하나로 두 종류 만듦)
  ...vid('krea:video/minimax/hailuo-2.3-fast', 'Hailuo 2.3 Fast 768p 6초 (Krea)', 0.20, 'krea', 'Krea', { kres: '768p', kdur: 6 }),
  ...vid('krea:video/minimax/h3-max-turbo', 'MiniMax H3 Max Turbo 480p 5초 (Krea)', 0.20, 'krea', 'Krea', { kres: '480p', kdur: 5 }),
  ...vid('krea:video/alibaba/wan-2.2', 'Wan 2.2 (Krea · 싸고 빠름)', 0.08, 'krea', 'Krea', { wan: true }),
  ...vid('krea:video/google/veo-3.1-lite', 'Veo 3.1 Lite 720p 4초 (Krea · Flow와 같은 모델 · SFW)', 0.20, 'krea', 'Krea', { kres: '720p', kdur: 4, sfw: true }),
  ...vid('krea:video/kling/kling-4-flash', 'Kling 4 Flash 720p 5초 (Krea)', 0.25, 'krea', 'Krea', { kres: '720p', kdur: 5 }),
  ...vid('krea:video/bytedance/seedance-2-fast', 'Seedance 2 Fast 480p 5초+소리 (Krea · SFW)', 0.25, 'krea', 'Krea', { kres: '480p', kdur: 5, sfw: true }),
  ...vid('krea:video/xai/grok-video-1.5-lite', 'Grok Video 1.5 lite 480p 6초 (Krea)', 0.15, 'krea', 'Krea', { kres: '480p', kdur: 6 }),
  ...vid('xaiv:grok-imagine-video-1.5-lite', 'Grok Imagine 영상 1.5 lite 480p (xAI API · SFW)', 0.30, 'xai', 'xAI', { sfw: true }),
  ...vid('xaiv:grok-imagine-video-1.5', 'Grok Imagine 영상 1.5 480p (xAI API · SFW)', 0.50, 'xai', 'xAI', { sfw: true }),
  ...vid('mm:MiniMax-Hailuo-02', 'MiniMax Hailuo-02 768p 6초 (MiniMax API · 중계)', 0.28, 'minimax', 'MiniMax', { relay: true }),
  ...[['veo-3.1-lite', 'Veo 3.1 Lite', 0.25], ['seedance-2-fast', 'Seedance 2 Fast', 0.25], ['kling-v3-pro', 'Kling v3 Pro', 0.45], ['wan-2.7', 'Wan 2.7', 0.20], ['grok-imagine-video', 'Grok Imagine 영상', 0.25]].flatMap(([b, n, c]) => vid('poe:' + b, n + ' (Poe · SFW)', c, 'poe', 'Poe', { sfw: true, costText: 'Poe 포인트 ≈$' + c })),
  { id: 'hf:wan', kind: 'i2v', name: 'Wan 2.2 (무료 HF Space · SFW · 느림)', cost: 0, key: null, prov: 'HF무료', sfw: true },
  { id: 'ws:wavespeed-ai/wan-2.2-spicy/image-to-video', kind: 'i2v', name: 'Wan 2.2 Spicy 480p 5초 (WaveSpeed · 성인)', cost: 0.15, key: 'wavespeed', prov: 'WaveSpeed', adult: true, note: '잔액 $0 — 충전해야 돼' },
  { id: 'ws:wavespeed-ai/minimax-h3/image-to-video-spicy', kind: 'i2v', name: 'MiniMax H3 Spicy 480p 5초 (WaveSpeed · 성인 기본)', cost: 0.20, key: 'wavespeed', prov: 'WaveSpeed', adult: true, note: '잔액 $0 — 충전해야 돼' },
  { id: 'ws:sand-ai/magi-2/image-to-video', kind: 'i2v', name: 'Magi-2 1080p+소리 ($0.08/초 · SFW)', cost: 0.40, perSec: 0.08, key: 'wavespeed', prov: 'WaveSpeed', sfw: true, note: '잔액 $0 — 충전해야 돼' },
  { id: 'hf:fasth3', kind: 't2v', name: 'Fast H3 소리 포함 (무료 HF Space · SFW)', cost: 0, key: null, prov: 'HF무료', sfw: true },
  { id: 'ws:sand-ai/magi-2/text-to-video', kind: 't2v', name: 'Magi-2 1080p+소리 ($0.08/초 · SFW)', cost: 0.40, perSec: 0.08, key: 'wavespeed', prov: 'WaveSpeed', sfw: true, note: '잔액 $0 — 충전해야 돼' },
  // 🔊 나레이션
  { id: 'tts:eleven', kind: 'tts', name: 'ElevenLabs 나레이션 (다국어 v2 · 배경음 칸에 들어감)', cost: 0, costText: 'ElevenLabs 월 글자 한도', key: 'elevenlabs', prov: 'ElevenLabs' }
];
function vid(id, name, cost, key, prov, x = {}) {
  const base = { note: prov === 'Poe' ? 'Poe 포인트 소진 — 충전해야 돼' : undefined, cost, key, prov, sfw: !!x.sfw, adult: !x.sfw, costText: x.costText || (prov === 'Krea' ? 'Krea 크레딧 ≈$' + cost.toFixed(2) : undefined), kres: x.kres, kdur: x.kdur, wan: x.wan, relay: x.relay };
  return [{ ...base, id, kind: 'i2v', name }, { ...base, id: id + ':t2v', kind: 't2v', name }];
}
// 정적 페이지에서 정말 못 하는 것 (이유와 대신 쓰는 것)
const IMPOSSIBLE = [
  ['Grok Imagine 웹 (grok.com/imagine · heavy 플랜 무료)', '로그인된 브라우저 세션이 있어야 해서 웹페이지에서 못 씀 → 같은 모델을 xAI API·Krea·Poe의 Grok Imagine으로 넣었어 (유료)'],
  ['Google Flow (labs.google/flow · 무료 크레딧 Nano Banana·Veo 3.1 Lite)', '공개 API가 없고 구글 로그인 세션이 필요 → Gemini API의 Nano Banana + Krea/Poe의 Veo 3.1 Lite로 대신'],
  ['Dreamina Seedance 2.5 웹', '구독 웹사이트 전용 → Krea·Poe의 Seedance 2로 대신'],
  ['RunPod MiniMax H3 자체 호스팅 (dreamrun)', 'SSH로 모델·노드를 까는 봇 스크립트라 브라우저로 못 함 → RunPod 칸은 ComfyUI 팟 켜기/끄기·SDXL 생성만. H3는 Krea h3-max·WaveSpeed로'],
  ['Remotion 조립 · REA-Video 분석 · WD 태거', 'Node/Python 프로그램이라 브라우저에서 못 돌림 → 조립은 아래 타임라인(ffmpeg.wasm), 분석은 OpenRouter 비전 모델로']
];
const engCost = (e, dur) => e.perSec ? e.perSec * (dur || 5) : e.cost;
const KIND_LABEL = { image: '🖼 그림 만들기 / 고치기', up: '⬆ 업스케일', i2v: '🎞 그림 → 영상', t2v: '🎬 글 → 영상', tts: '🔊 나레이션' };
// OpenRouter 그림 모델은 자동 최신 목록으로 추가
function addOrImageEngines(state) {
  if (!state || !state.image) return;
  for (const m of state.image.slice(0, 6)) {
    const id = 'or:' + m.id; if (ENGINES.some(e => e.id === id)) continue;
    const est = Math.max(0.01, (m.out * 1400 + m.in * 600) / 1e6);
    ENGINES.splice(ENGINES.findIndex(e => e.id.startsWith('poe:')), 0, { id, kind: 'image', i2i: true, name: (m.name || m.id).replace(/^Google: /, '') + ' (OpenRouter · ' + m.created + ' · SFW)', cost: +est.toFixed(3), key: 'openrouter', prov: 'OpenRouter', sfw: true, auto: true });
  }
}

async function blobToDataURL(b) { return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
async function toB64(b) { return (await blobToDataURL(b)).split(',')[1]; }
function b64ToBlob(b64, type) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type }); }
async function canvasBlob(c, type = 'image/png', q = 0.92) { return await new Promise(r => c.toBlob(r, type, q)); }
async function resizeCover(blob, w, h) { const b = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = w; c.height = h; const s = Math.max(w / b.width, h / b.height); c.getContext('2d').drawImage(b, (w - b.width * s) / 2, (h - b.height * s) / 2, b.width * s, b.height * s); return canvasBlob(c); }
async function resizeMax(blob, max, type = 'image/jpeg') { const b = await createImageBitmap(blob), s = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return canvasBlob(c, type, 0.9); }
function findUrl(x) {
  const s = (typeof x === 'string' ? x : JSON.stringify(x || '')).replace(/\\u0026/g, '&').replace(/\\\//g, '/');
  const m = s.match(/https:\/\/[^\s"'()<>\]\\]+?\.(png|jpe?g|webp|mp4|webm|mov|gif|mp3)(\?[^\s"'()<>\]\\]*)?/i) || s.match(/https:\/\/[^\s"'()<>\]\\]+/);
  return m ? m[0] : null;
}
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
// NAI 프롬프트 규칙: SD식 (tag:1.2) → {tag}, 품질 단어 제거
function naiClean(p) {
  return p.replace(/\(([^():]+):\s*[0-9.]+\)/g, '{$1}').replace(/\bpreset\s?21\b,?\s*/gi, '').replace(/\b(masterpiece|best quality|high quality|highres|ultra detailed|8k|4k|uhd)\b,?\s*/gi, '').replace(/\s*,\s*,+/g, ', ').replace(/^\s*,|,\s*$/g, '').trim();
}
// 캐릭터 고정 블록은 인원 태그(1girl·solo…) 바로 뒤에 그대로
function insertCharBlock(scene, block) {
  if (!block) return scene; const t = scene.split(/\s*,\s*/).filter(Boolean); let i = 0;
  while (i < t.length && /^(\d+\+?(girl|boy|other|woman|man)s?|solo|duo|couple|multiple (girls|boys)|group)$/i.test(t[i])) i++;
  t.splice(i, 0, block.trim().replace(/,\s*$/, '')); return t.join(', ');
}
function needsPubic(p) { return /(pubic|pussy|vulva|vagina|crotch|full nude|completely nude|naked|nude)/i.test(p); }
// style: preset21(기본) | oil(집 유화) | none
function naiCompose(scene, nudity, style = 'preset21', charBlock = '') {
  let s = insertCharBlock(naiClean(scene), charBlock);
  if (nudity && needsPubic(s) && !/black pubic hair/i.test(s)) s += ', ' + PUBIC_TAGS;
  const prompt = style === 'oil' ? OIL_PRESET + ', ' + s + ', detailed background, intricate details, depth of field' : style === 'none' ? s : PRESET21.artist + ', ' + s + ', ' + PRESET21.quality;
  let neg = PRESET21.negative + HOUSE_NEG + ', kimono, yukata, tatami, ' + PRESET21.hard_stop;
  if (nudity) neg = neg.replace(/\bfull nude,\s*/g, '').replace(/\bnaked,\s*/g, '');
  return { prompt, negative: neg };
}

const RUN = {
  async nai({ prompt, negative, aspect, image, strength, seed }) {
    const key = needKey('novelai', 'NovelAI'); const [width, height] = NAI_SIZE[aspect] || NAI_SIZE['9:16'];
    seed = seed !== undefined && seed !== null && seed !== '' && Number.isFinite(+seed) ? (+seed) >>> 0 : Math.floor(Math.random() * 2 ** 32);
    const cap = t => ({ caption: { base_caption: t, char_captions: [] }, use_coords: false, use_order: true });
    const params = { params_version: 4, width, height, scale: 5.5, sampler: 'k_euler_ancestral', steps: 28, seed, n_samples: 1, ucPreset: 0, qualityToggle: true, noise_schedule: 'karras', cfg_rescale: 0, prompt, negative_prompt: negative, v4_prompt: cap(prompt), v4_negative_prompt: cap(negative) };
    let action = 'generate';
    if (image) { action = 'img2img'; Object.assign(params, { image: await toB64(await resizeCover(image, width, height)), strength: strength ?? 0.6, noise: 0.1, extra_noise_seed: seed }); }
    const r = await fetch('https://image.novelai.net/ai/generate-image', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Accept: 'application/zip' }, body: JSON.stringify({ input: prompt, model: 'nai-diffusion-5-full', action, parameters: params }) });
    if (!r.ok) throw new Error('NAI HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return { blob: await unzipFirst(await r.arrayBuffer()), meta: { model: 'nai-diffusion-5-full', action, seed, width, height } };
  },
  async naiUp(image) {
    let bm = await createImageBitmap(image), src = image; const k = Math.sqrt(409600 / (bm.width * bm.height));
    if (k < 1) { src = await resizeCover(image, Math.round(bm.width * k / 8) * 8, Math.round(bm.height * k / 8) * 8); bm = await createImageBitmap(src); } // Opus 무료 범위(작은 그림)로 줄여서 보냄
    const r = await fetch('https://image.novelai.net/ai/upscale', { method: 'POST', headers: { Authorization: 'Bearer ' + needKey('novelai', 'NovelAI'), 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'nai-diffusion-5-full', image: await toB64(src), width: bm.width, height: bm.height, scale: 4 }) });
    if (!r.ok) throw new Error('NAI 업스케일 HTTP ' + r.status + ' ' + (await r.text()).slice(0, 160));
    const buf = await r.arrayBuffer(), u = new Uint8Array(buf, 0, 2);
    return { blob: u[0] === 0x50 && u[1] === 0x4b ? await unzipFirst(buf) : new Blob([buf], { type: 'image/png' }), meta: { model: 'nai-upscale x4', in: bm.width + 'x' + bm.height } };
  },
  async browserUp(image) {
    const b = await createImageBitmap(image), W = b.width * 2, H = b.height * 2, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, W, H);
    const src = x.getImageData(0, 0, W, H), d = src.data, o = new Uint8ClampedArray(d), a = 0.22, row = W * 4; // 약한 언샵
    for (let y = 1; y < H - 1; y++) for (let xx = 1; xx < W - 1; xx++) { const i = y * row + xx * 4; for (let k = 0; k < 3; k++) o[i + k] = d[i + k] * (1 + 4 * a) - a * (d[i + k - 4] + d[i + k + 4] + d[i + k - row] + d[i + k + row]); }
    x.putImageData(new ImageData(o, W, H), 0, 0);
    return { blob: await canvasBlob(c), meta: { model: 'browser 2x + unsharp', width: W, height: H } };
  },
  kreaH(json = true) { const h = { Authorization: 'Bearer ' + needKey('krea', 'Krea') }; if (json) h['Content-Type'] = 'application/json'; return h; },
  async kreaUpload(blob) {
    const fd = new FormData(); fd.append('file', await resizeMax(blob, 2048, 'image/png'), 'in.png');
    const r = await fetch(KREA + '/assets', { method: 'POST', headers: this.kreaH(false), body: fd }); const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.image_url) throw new Error('Krea 업로드 실패 ' + r.status + ' ' + JSON.stringify(j).slice(0, 150)); return j.image_url;
  },
  async krea(path, body, onStatus) {
    const H = this.kreaH(); const r = await fetch(KREA + '/generate/' + path, { method: 'POST', headers: H, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.job_id) throw new Error('Krea ' + r.status + ' ' + JSON.stringify(j).slice(0, 220));
    for (let i = 0; i < 300; i++) {
      await sleep(i < 5 ? 2000 : 4000); const g = await (await fetch(KREA + '/jobs/' + j.job_id, { headers: H })).json();
      onStatus && onStatus('Krea ' + (g.status || '...') + ' (' + (i + 1) + ')');
      if (g.status === 'completed') { const url = findUrl(g.result || g); if (!url) throw new Error('Krea 결과 링크 없음'); return { blob: await fetchMedia(url), meta: { model: path, job: j.job_id } }; }
      if (/fail|cancel|error/.test(g.status || '')) throw new Error('Krea 실패: ' + JSON.stringify(g.result || g).slice(0, 200));
    }
    throw new Error('Krea 시간 초과');
  },
  async kreaImage(e, path, o, onStatus) {
    const [w, h] = NAI_SIZE[o.aspect] || [1024, 1024], b = { prompt: o.prompt }, url = o.image ? await this.kreaUpload(o.image) : null;
    const refs = []; for (const r of (o.refs || []).slice(0, 3)) refs.push(await this.kreaUpload(r));
    if (e.kb === 'ar') { Object.assign(b, { aspect_ratio: o.aspect, resolution: '1K' }); if (path.includes('z-image') && url) Object.assign(b, { image_url: url, denoising_strength: o.strength ?? 0.6 }); else if (url) Object.assign(b, { image_url: url, strength: o.strength ?? 0.6 }); if (path.includes('grok-imagine')) b.quality = 'medium'; }
    else if (e.kb === 'wh') Object.assign(b, { width: w, height: h }, o.negative && path.includes('qwen') ? { negative_prompt: o.negative } : {});
    else if (e.kb === 'nb') { Object.assign(b, { aspect_ratio: o.aspect, resolution: '1K' }); const u = [url, ...refs].filter(Boolean); if (u.length) b.image_urls = u; }
    else if (e.kb === 'kontext') { if (!url) throw new Error('FLUX Kontext는 원본 그림이 있어야 해'); Object.assign(b, { width: w, height: h, image_url: url }); }
    if (e.seed && o.seed !== undefined && o.seed !== '' && o.seed !== null) b.seed = (+o.seed) >>> 0;
    return this.krea(path, b, onStatus);
  },
  async kreaVideo(e, path, o, onStatus) {
    const b = { prompt: o.prompt }; if (o.image) b.start_image = await this.kreaUpload(o.image);
    if (e.wan) { const [w, h] = o.aspect === '16:9' ? [832, 480] : [480, 832]; Object.assign(b, { width: w, height: h, aspect_ratio: o.aspect === '16:9' ? '16:9' : '9:16' }); }
    else { b.aspect_ratio = o.aspect; if (e.kres) b.resolution = e.kres; if (e.kdur) b.duration = e.kdur; if (path.includes('hailuo')) delete b.aspect_ratio; }
    return this.krea(path, b, onStatus);
  },
  async kreaUp(path, image, onStatus) {
    const b = await createImageBitmap(image), url = await this.kreaUpload(image);
    const body = path.includes('topaz') ? { image_url: url, width: b.width * 2, height: b.height * 2, model: 'Standard V2', output_format: 'png' } : { image_url: url, image_scaling_factor: 2 };
    return this.krea(path, body, onStatus);
  },
  async civ(name, o, onStatus) {
    const m = CIV_MODELS[name], H = { Authorization: 'Bearer ' + needKey('civitai', 'Civitai'), 'Content-Type': 'application/json' };
    const [w, h] = { '9:16': [832, 1216], '16:9': [1216, 832], '1:1': [1024, 1024] }[o.aspect] || [832, 1216];
    const [pre, npre] = CIV_PRE[m.pre] || CIV_PRE.NONE, p = pre + o.prompt + (m.eco === 'mossImage' ? ', adult woman, mature face' : ''), n = npre + (o.negative || CIV_NEG);
    const seed = o.seed !== undefined && o.seed !== '' && o.seed !== null ? (+o.seed) >>> 0 : Math.floor(Math.random() * 2 ** 31);
    let url, body;
    if (m.api === 'v1') { url = CIVO + '/v1/consumer/jobs'; body = { $type: 'textToImage', baseModel: 'SDXL', model: m.urn, params: { prompt: p, negativePrompt: n, scheduler: 'EulerA', steps: m.steps, cfgScale: m.cfg, width: w, height: h, clipSkip: 2, seed } }; }
    else { url = CIVO + '/v2/consumer/workflows?wait=0&allowMatureContent=true'; body = { allowMatureContent: true, currencies: ['yellow'], steps: [{ $type: 'imageGen', input: { engine: 'comfy', ecosystem: m.eco, operation: 'createImage', diffusionModel: m.urn, prompt: p, negativePrompt: n, width: w, height: h, steps: m.steps, cfgScale: m.cfg, sampler: m.sampler, scheduler: m.scheduler, quantity: 1, outputFormat: 'jpeg', seed, loras: {} } }] }; }
    const r = await fetch(url, { method: 'POST', headers: H, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Civitai ' + r.status + ' ' + JSON.stringify(j).slice(0, 220));
    const buzz = m.api === 'v1' ? ((j.jobs || [{}])[0].cost) : (typeof j.cost === 'object' ? j.cost && j.cost.total : j.cost);
    const tok = m.api === 'v1' ? j.token : j.id;
    for (let i = 0; i < 300; i++) {
      await sleep(i ? 4000 : 3000);
      const g = await (await fetch(m.api === 'v1' ? CIVO + '/v1/consumer/jobs?token=' + encodeURIComponent(tok) : CIVO + '/v2/consumer/workflows/' + tok, { headers: H })).json().catch(() => ({}));
      if (m.api === 'v1') {
        const job = (g.jobs || [{}])[0], ev = (job.lastEvent || {}).jobStatus || ''; onStatus && onStatus('Civitai ' + (ev || '...'));
        if (/Failed|Rejected|Expired/.test(ev)) throw new Error('Civitai 실패: ' + ev);
        let res = job.result; res = Array.isArray(res) ? res[0] : res;
        if (res && res.available && (res.blobUrl || res.url)) return { blob: await fetchMedia(res.blobUrl || res.url), meta: { model: name, seed, buzz }, actual: buzz != null ? buzz * BUZZ_USD : undefined };
      } else {
        const st = (g.status || '').toLowerCase(); onStatus && onStatus('Civitai ' + (st || '...'));
        for (const s of g.steps || []) for (const im of ((s.output || {}).images || [])) if (im.available && im.url) return { blob: await fetchMedia(im.url), meta: { model: name, seed, buzz }, actual: buzz != null ? buzz * BUZZ_USD : undefined };
        if (/failed|canceled|expired/.test(st)) throw new Error('Civitai 실패: ' + st);
      }
    }
    throw new Error('Civitai 시간 초과');
  },
  async gemini(model, o) {
    const parts = [{ text: o.prompt }]; for (const b of [o.image, ...(o.refs || [])].filter(Boolean)) { const s = await resizeMax(b, 1536, 'image/jpeg'); parts.push({ inline_data: { mime_type: 'image/jpeg', data: await toB64(s) } }); }
    const body = JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'], imageConfig: { aspectRatio: o.aspect || '1:1' } } });
    const call = k => fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', { method: 'POST', headers: { 'x-goog-api-key': k, 'Content-Type': 'application/json' }, body });
    let r = await call(needKey('gemini', 'Gemini')); if ((r.status === 429 || r.status === 403) && getKey('gemini2')) r = await call(getKey('gemini2'));
    const j = await r.json(); if (!r.ok) throw new Error('Gemini ' + r.status + ' ' + JSON.stringify(j.error || j).slice(0, 220));
    const c = (j.candidates || [])[0] || {}, p = ((c.content || {}).parts || []).find(x => x.inlineData || x.inline_data);
    if (!p) throw new Error('Gemini가 그림을 안 줌 (' + (c.finishReason || (j.promptFeedback || {}).blockReason || '거절') + ')');
    const d = p.inlineData || p.inline_data; return { blob: b64ToBlob(d.data, d.mimeType || d.mime_type || 'image/png'), meta: { model, usage: j.usageMetadata } };
  },
  async oai(model, o) {
    const key = needKey('openai', 'OpenAI'), imgs = [o.image, ...(o.refs || [])].filter(Boolean); let r;
    if (imgs.length) { const fd = new FormData(); fd.append('model', model); fd.append('prompt', o.prompt); fd.append('size', OAI_SIZE[o.aspect] || '1024x1024'); fd.append('quality', 'low'); for (const b of imgs) fd.append('image[]', await resizeMax(b, 1536, 'image/png'), 'in.png'); r = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: fd }); }
    else r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, prompt: o.prompt, size: OAI_SIZE[o.aspect] || '1024x1024', quality: 'low', moderation: 'low', n: 1 }) });
    const j = await r.json(); if (!r.ok) throw new Error('OpenAI ' + r.status + ' ' + JSON.stringify(j.error || j).slice(0, 220));
    const d = j.data[0]; return { blob: d.b64_json ? b64ToBlob(d.b64_json, 'image/png') : await fetchMedia(d.url), meta: { model, usage: j.usage } };
  },
  async poe(bot, o, onStatus) {
    const content = [{ type: 'text', text: o.prompt + (o.aspect ? ' --aspect ' + o.aspect : '') }];
    if (o.image) content.push({ type: 'image_url', image_url: { url: await blobToDataURL(await resizeMax(o.image, 1536)) } });
    onStatus && onStatus('Poe ' + bot + ' 생성 중 (끝날 때까지 기다림)');
    const r = await fetch('https://api.poe.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + needKey('poe', 'Poe'), 'Content-Type': 'application/json' }, body: JSON.stringify({ model: bot, messages: [{ role: 'user', content }], stream: false }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('Poe ' + r.status + ' ' + JSON.stringify(j.error || j).slice(0, 220));
    const msg = ((j.choices || [])[0] || {}).message || {}, url = findUrl(String(msg.content || '') + ' ' + JSON.stringify(msg.attachments || msg.images || ''));
    if (!url) throw new Error('Poe가 파일 링크를 안 줌: ' + String(msg.content || '').slice(0, 160));
    return { blob: await fetchMedia(url), meta: { model: bot, usage: j.usage } };
  },
  async minimax(model, o, onStatus) {
    const H = { Authorization: 'Bearer ' + needKey('minimax', 'MiniMax'), 'Content-Type': 'application/json' };
    const body = { model, prompt: o.prompt, duration: 6, resolution: '768P', prompt_optimizer: true }; if (o.image) body.first_frame_image = await blobToDataURL(await resizeMax(o.image, 1280));
    const s = await (await fetch(RELAY + '/minimax/v1/video_generation', { method: 'POST', headers: H, body: JSON.stringify(body) })).json();
    if (!s.task_id) throw new Error('MiniMax 요청 실패: ' + JSON.stringify(s.base_resp || s).slice(0, 200));
    for (let i = 0; i < 180; i++) {
      await sleep(6000); const q = await (await fetch(RELAY + '/minimax/v1/query/video_generation?task_id=' + s.task_id, { headers: H })).json();
      onStatus && onStatus('MiniMax ' + (q.status || '...') + ' (' + (i + 1) * 6 + '초)');
      if (q.status === 'Success') { const f = await (await fetch(RELAY + '/minimax/v1/files/retrieve?file_id=' + q.file_id, { headers: H })).json(); return { blob: await fetchMedia(f.file.download_url), meta: { model, task: s.task_id } }; }
      if (q.status === 'Fail') throw new Error('MiniMax 실패: ' + JSON.stringify(q.base_resp || q).slice(0, 160));
    }
    throw new Error('MiniMax 시간 초과');
  },
  async eleven(o) {
    const voice = localStorage.getItem('vm_voice') || '21m00Tcm4TlvDq8ikWAM';
    const r = await fetch('https://api.elevenlabs.io/v1/text-to-speech/' + voice + '?output_format=mp3_44100_128', { method: 'POST', headers: { 'xi-api-key': needKey('elevenlabs', 'ElevenLabs'), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: o.prompt.slice(0, 2500), model_id: 'eleven_multilingual_v2' }) });
    if (!r.ok) throw new Error('ElevenLabs ' + r.status + ' ' + (await r.text()).slice(0, 160));
    return { blob: new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }), meta: { model: 'eleven_multilingual_v2', voice } };
  },
  async wsUpload(blob) {
    const fd = new FormData(); fd.append('file', blob, blob.type.includes('png') ? 'in.png' : 'in.jpg');
    const j = await (await fetch(WS + '/media/upload/binary', { method: 'POST', headers: { Authorization: 'Bearer ' + needKey('wavespeed', 'WaveSpeed') }, body: fd })).json();
    if (!j.data || !j.data.download_url) throw new Error('WaveSpeed 업로드 실패: ' + JSON.stringify(j).slice(0, 150)); return j.data.download_url;
  },
  async ws(model, payload, onStatus) {
    const key = needKey('wavespeed', 'WaveSpeed'), H = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
    const j = await (await fetch(WS + '/' + model, { method: 'POST', headers: H, body: JSON.stringify(payload) })).json();
    const id = j.data && j.data.id; if (!id) throw new Error('WaveSpeed 요청 실패: ' + JSON.stringify(j).slice(0, 200));
    for (let i = 0; i < 300; i++) {
      await sleep(3000); const d = (await (await fetch(WS + '/predictions/' + id + '/result', { headers: H })).json()).data || {};
      onStatus && onStatus('WaveSpeed ' + (d.status || '...') + ' (' + (i + 1) * 3 + '초)');
      if (d.status === 'completed') return { blob: await fetchMedia(d.outputs[0]), meta: { model, id, nsfw_flag: d.has_nsfw_contents } };
      if (d.status === 'failed') throw new Error('WaveSpeed 실패: ' + (d.error || ''));
    }
    throw new Error('WaveSpeed 시간 초과');
  },
  async xaiImage(model, o) {
    const H = { Authorization: 'Bearer ' + needKey('xai', 'xAI'), 'Content-Type': 'application/json' }; let r;
    if (o.image) r = await fetch('https://api.x.ai/v1/images/edits', { method: 'POST', headers: H, body: JSON.stringify({ model, prompt: o.prompt, image: { url: await blobToDataURL(await resizeMax(o.image, 1536)) }, response_format: 'b64_json' }) });
    else r = await fetch('https://api.x.ai/v1/images/generations', { method: 'POST', headers: H, body: JSON.stringify({ model, prompt: o.prompt, n: 1, response_format: 'b64_json', aspect_ratio: o.aspect }) });
    const j = await r.json(); if (!r.ok) throw new Error('xAI ' + r.status + ' ' + JSON.stringify(j).slice(0, 200));
    const d = j.data[0]; return { blob: d.b64_json ? b64ToBlob(d.b64_json, 'image/jpeg') : await fetchMedia(d.url), meta: { model } };
  },
  async xaiVideo(model, { prompt, aspect, image, dur }, onStatus) {
    const key = needKey('xai', 'xAI'), H = { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
    const body = { model, prompt, duration: dur || 5, resolution: '480p', aspect_ratio: aspect }; if (image) body.image = { url: await blobToDataURL(await resizeMax(image, 1280)) };
    const s = await (await fetch('https://api.x.ai/v1/videos/generations', { method: 'POST', headers: H, body: JSON.stringify(body) })).json();
    if (!s.request_id) throw new Error('xAI 영상 요청 실패: ' + JSON.stringify(s).slice(0, 200));
    for (let i = 0; i < 120; i++) {
      await sleep(5000); const f = await (await fetch('https://api.x.ai/v1/videos/' + s.request_id, { headers: H })).json();
      onStatus && onStatus('xAI ' + (f.status || '...') + ' (' + (i + 1) * 5 + '초)');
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
  async orImage(model, o) {
    const content = o.image ? [{ type: 'text', text: o.prompt }, { type: 'image_url', image_url: { url: await blobToDataURL(await resizeMax(o.image, 1536)) } }] : o.prompt;
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + needKey('openrouter', 'OpenRouter'), 'Content-Type': 'application/json', 'X-Title': 'VideoMaker' }, body: JSON.stringify({ model, modalities: ['image', 'text'], messages: [{ role: 'user', content }], image_config: { aspect_ratio: o.aspect }, usage: { include: true } }) });
    const j = await r.json(); if (!r.ok || j.error) throw new Error('OpenRouter ' + JSON.stringify(j.error || j).slice(0, 200));
    const im = (j.choices[0].message.images || [])[0]; if (!im) throw new Error('그림이 안 돌아옴 (거절일 수 있음)');
    return { blob: await fetchMedia(im.image_url.url), meta: { model }, actual: j.usage && j.usage.cost };
  },
  async gradio(space, endpoint, args, order) {
    const { Client } = await import('https://cdn.jsdelivr.net/npm/@gradio/client@2.9.0/dist/index.min.js');
    const tok = getKey('hf'); let res;
    for (let a = 0; a < 2; a++) { // ZeroGPU 대기열이 길면 토큰이 만료됨 → 한 번 다시
      try { const c = await Client.connect(space, tok ? { hf_token: tok } : {}); res = await c.predict(endpoint, args); break; }
      catch (e) { if (a || !/ZeroGPU|proxy token|quota/i.test(String(e && e.message || e))) throw e; }
    }
    const pick = x => x && (typeof x === 'string' ? x : x.url || (x.video && x.video.url) || (x.image && x.image.url) || null);
    const d = res.data || [], url = (order ? order.map(i => pick(d[i])) : d.map(pick)).find(Boolean); if (!url) throw new Error('Space가 결과를 안 줌');
    return { blob: await fetchMedia(url), meta: { space } };
  }
};

const GEN = {
  find: id => ENGINES.find(e => e.id === id),
  // o: { prompt, negative, aspect, dur, image(Blob), refs[Blob], seed, strength }
  async run(e, o, onStatus) {
    const est = engCost(e, o.dur); SPEND.check(est, e.name);
    if (e.needImage && !o.image) throw new Error('이 엔진은 원본 그림이 필요해');
    const id = e.id.replace(/:t2v$/, ''), [pfx, model] = id.split(/:(.+)/), img = e.kind === 't2v' ? null : o.image;
    let out;
    if (e.id === 'nai') out = await RUN.nai({ ...o, image: img });
    else if (e.id === 'up:browser') out = await RUN.browserUp(o.image);
    else if (e.id === 'up:nai') out = await RUN.naiUp(o.image);
    else if (id.startsWith('up:krea:')) out = await RUN.kreaUp(id.slice(8), o.image, onStatus);
    else if (pfx === 'krea') out = e.kind === 'image' ? await RUN.kreaImage(e, model, { ...o, image: img }, onStatus) : await RUN.kreaVideo(e, model, { ...o, image: img }, onStatus);
    else if (pfx === 'civ') out = await RUN.civ(model, o, onStatus);
    else if (pfx === 'gem') out = await RUN.gemini(model, { ...o, image: img });
    else if (pfx === 'oai') out = await RUN.oai(model, { ...o, image: img });
    else if (pfx === 'poe') out = await RUN.poe(model, { ...o, image: img }, onStatus);
    else if (pfx === 'mm') out = await RUN.minimax(model, { ...o, image: img }, onStatus);
    else if (pfx === 'tts') out = await RUN.eleven(o);
    else if (pfx === 'ws') {
      const p = { prompt: o.prompt }; const A = o.aspect;
      if (e.kind === 'image') { if (/seedream|krea/.test(model)) Object.assign(p, { aspect_ratio: A, resolution: '1k' }); else p.size = { '9:16': '832*1472', '16:9': '1472*832', '1:1': '1024*1024' }[A]; if (/seedream/.test(model)) p.output_format = 'jpeg'; }
      else { if (e.kind === 'i2v') p.image = await RUN.wsUpload(o.image); if (/magi-2/.test(model)) Object.assign(p, { aspect_ratio: A, duration: o.dur || 5, generate_audio: true }); else Object.assign(p, { resolution: '480p', duration: 5 }); }
      out = await RUN.ws(model, p, onStatus);
    }
    else if (pfx === 'xai') out = await RUN.xaiImage(model, { ...o, image: img });
    else if (pfx === 'xaiv') out = await RUN.xaiVideo(model, { ...o, image: img }, onStatus);
    else if (pfx === 'meta') out = await RUN.meta(o);
    else if (pfx === 'or') out = await RUN.orImage(model, { ...o, image: img });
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
  // OpenRouter 자동 최신 모델로 엔진에 맞는 프롬프트 쓰기 (내 주문 반영)
  // 엔진별 프롬프트 규칙 (감독 AI도 같은 규칙을 씀)
  rules(e) {
    const nai = e.syntax === 'nai', tags = e.syntax === 'tags', video = e.kind === 'i2v' || e.kind === 't2v';
    const rules = nai
      ? 'NovelAI V5용 영어 Danbooru 태그를 쉼표로. 순서: 인원 태그(1girl 등) → 장면·인물·의상·몸·조명·배경·분위기 (디테일 태그 60개 이상). 작가·화풍 태그(oil painting, photorealistic, preset21, artist:)와 품질 태그는 쓰지 마 (앱이 고른 화풍 프리셋을 앞뒤에 붙임). 강조는 {태그}, 약화는 [태그]. (tag:1.2) 같은 SD식 가중치 금지. masterpiece/best quality/4k 금지. 음모가 보이면 {black pubic hair}, {thick curly pubic hair} (머리색과 상관없이 검정).'
      : tags ? '영어 Danbooru/SD 태그를 쉼표로 (인원 → 인물 → 의상 → 포즈 → 배경 → 조명). 품질 접두어(score_9 등)는 앱이 붙이니 쓰지 마. 성숙한 성인 여성, 21세 이상.'
        : video ? '영상 프롬프트(영어 자연어) 3층: (a) 인물·장소·화풍 고정 (b) 초 단위 동작 + 카메라 블록 (Movement/Speed/Framing/End) (c) 감정·반응. 의상·포즈·얼굴 유지 조건. handheld 와 vlog 두 단어를 반드시 모두 넣어 (예: handheld vlog footage, phone camera held in one hand, natural slight shake).'
          : e.kind === 'tts' ? '나레이션 대본: 한국어, 자연스럽게 읽히는 문장, 15~40초 분량. prompt에 대본만.'
            : '영어 자연어로 장면을 자세히 묘사 (인물, 의상, 포즈, 구도·카메라 각도, 조명, 배경, 화풍). 화풍이 preset21이면 "oil painting style, photorealistic, painterly" 같은 말로 풀어서.';
    const safety = e.sfw ? ' 이 엔진은 SFW 전용: 노출·성행위 묘사 없이 써.' : '';
    const noNai = nai ? '' : ' NAI 문법({}, [], ::, artist:)과 preset21 같은 프리셋 이름은 쓰지 마 — 화풍은 평범한 영어 단어로.';
    return { rules, safety, noNai };
  },
  async write(e, idea, aspect, extra, opt = {}) {
    const { rules, safety, noNai } = this.rules(e);
    const lock = opt.charBlock ? '\n캐릭터 고정 블록(바꾸지 말고 그대로 쓸 것, NAI면 앱이 자동으로 넣으니 프롬프트엔 빼도 됨): ' + opt.charBlock : '';
    const r = await OR.chat({ models: MODELS.chain(e.adult && !e.sfw ? 'adult' : 'general'), title: 'VideoMaker', max_tokens: 1400,
      messages: [{ role: 'system', content: '너는 이미지·영상 생성 프롬프트 작가다. 모든 인물은 21세 이상 성인 허구 인물.' + ORDERS.block() + '\n규칙: ' + rules + safety + noNai + lock + '\n출력 JSON: {"prompt":"…","nudity":true|false,"note":"한국어 한 줄"}' },
        { role: 'user', content: '아이디어: ' + idea + '\n화면비: ' + aspect + (extra ? '\n참고: ' + extra : '') }] });
    OR.addSpend(r.usage);
    return { ...r.data, usage: r.usage, model: r.model };
  },
  // 시리즈: 장면 목록 → 한 번에 엔진별 프롬프트
  async writeSeries(e, scenesText, aspect, charBlock) {
    const r = await OR.chat({ models: MODELS.chain(e.adult && !e.sfw ? 'adult' : 'general'), title: 'VideoMaker', max_tokens: 3500,
      messages: [{ role: 'system', content: '너는 시리즈 그림 프롬프트 작가다. 모든 인물은 21세 이상 성인 허구 인물.' + ORDERS.block() + '\n같은 주인공이 모든 장면에 나와야 해. ' + (e.syntax === 'nai' ? 'NovelAI 영어 태그 (인원 태그 → 장면 태그 60개 안팎, 작가·품질 태그 금지, {}/[] 가중치만).' : '영어 자연어.') + (e.sfw ? ' SFW 전용.' : '') + '\n캐릭터 고정 블록: ' + (charBlock || '(없음 — 장면 1에서 정해서 모든 장면에 같은 외모 묘사를 넣어)') + '\n출력 JSON: {"scenes":[{"prompt":"…","nudity":true|false}]}' },
        { role: 'user', content: '장면 목록:\n' + scenesText + '\n화면비: ' + aspect }] });
    OR.addSpend(r.usage); return { scenes: (r.data.scenes || []), usage: r.usage, model: r.model };
  },
  // 🛡 주문 검수 (선택): 비전 모델이 결과를 내 주문과 대조
  async orderCheck(blob, prompt) {
    const thumb = await blobToDataURL(await resizeMax(blob, 512));
    const r = await OR.chat({ models: MODELS.chain('general'), title: 'VideoMaker', max_tokens: 400,
      messages: [{ role: 'system', content: '너는 그림 검수관이다. 사용자의 고정 주문과 생성 의도에 맞는지 엄격히 본다: 성인으로 보이는지, 글자·워터마크·말풍선 없는지, 손·얼굴 망가짐, 음모 규칙(보이면 검정·짧고 굵은 곱슬), 3D/플라스틱 질감 금지.' + ORDERS.block() + '\n출력 JSON: {"pass":true|false,"score":0-10,"issues":["한국어 짧게"]}' },
        { role: 'user', content: [{ type: 'text', text: '의도: ' + String(prompt || '').slice(0, 800) }, { type: 'image_url', image_url: { url: thumb } }] }] });
    OR.addSpend(r.usage); return { ...r.data, model: r.model, usage: r.usage };
  }
};
