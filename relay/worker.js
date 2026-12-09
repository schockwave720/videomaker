// videomaker-relay — 그림과비디오생성툴 전용 중계. 비밀값 0개: 키는 앱(금고)에서 요청마다 Authorization으로 넘어오고, 여기선 저장·기록하지 않음.
// 브라우저가 직접 못 부르는 곳(CORS 없음)만: MiniMax 영상 API, RunPod GraphQL, RunPod ComfyUI 프록시, 결과 파일 받기.
const ORIGIN_OK = /^(https:\/\/[a-z0-9-]+\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const MEDIA_HOSTS = ['novelai.net', 'wavespeed.ai', 'cloudfront.net', 'x.ai', 'krea.ai', 'civitai.com', 'civitai.red', 'minimax.io', 'minimaxi.com', 'aliyuncs.com', 'hf.space', 'huggingface.co', 'runpod.net', 'poecdn.net', 'poe.com', 'googleusercontent.com', 'googleapis.com', 'oaiusercontent.com', 'openai.com', 'blob.core.windows.net', 'r2.dev', 'meta.ai', 'fbcdn.net', 'imgix.net', 'replicate.delivery', 'fal.media', 'amazonaws.com', 'byteimg.com', 'volces.com'];
const MINIMAX_OK = { 'v1/video_generation': 'POST', 'v1/query/video_generation': 'GET', 'v1/files/retrieve': 'GET' };
const RUNPOD_FIELDS = ['myself', 'podFindAndDeployOnDemand', 'podTerminate', 'podStop', 'gpuTypes', 'pod'];
const RUNPOD_DENY = /(apiKey|saveTemplate|deleteTemplate|NetworkVolume|saveEndpoint|deleteEndpoint|updateUser|pubKey|podEditJob|secret)/i;
const COMFY_PATH = /^(prompt|queue|system_stats|object_info(\/[A-Za-z0-9_]+)?|history(\/[a-f0-9-]+)?|view)$/;
function cors(o) { return { 'Access-Control-Allow-Origin': ORIGIN_OK.test(o || '') ? o : 'https://schockwave720.github.io', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' }; }
const json = (obj, o, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(o) } });
const pass = (r, o) => new Response(r.body, { status: r.status, headers: { 'Content-Type': r.headers.get('content-type') || 'application/octet-stream', 'Cache-Control': 'no-store', ...cors(o) } });
const hostOk = h => MEDIA_HOSTS.some(s => h === s || h.endsWith('.' + s));
export default {
  async fetch(req) {
    const o = req.headers.get('Origin') || '', u = new URL(req.url), p = u.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(o) });
    if (p === '/health') return json({ ok: true, name: 'videomaker-relay', secrets: 0 }, o);
    if (!ORIGIN_OK.test(o)) return json({ error: 'origin not allowed' }, o, 403);
    const auth = req.headers.get('Authorization') || '';
    try {
      if (p === '/media') {
        let t; try { t = new URL(u.searchParams.get('url') || ''); } catch (e) { return json({ error: 'bad url' }, o, 400); }
        if (t.protocol !== 'https:' || !hostOk(t.hostname.toLowerCase())) return json({ error: 'host not allowed: ' + t.hostname }, o, 403);
        const r = await fetch(t.toString(), { headers: { 'User-Agent': 'Mozilla/5.0 videomaker-relay' } });
        if (!r.ok) return json({ error: 'upstream ' + r.status }, o, 502);
        const len = +(r.headers.get('content-length') || 0); if (len > 150e6) return json({ error: 'too large' }, o, 413);
        return pass(r, o);
      }
      if (p.startsWith('/minimax/')) {
        const sub = p.slice('/minimax/'.length), m = MINIMAX_OK[sub];
        if (!m || m !== req.method) return json({ error: 'minimax path not allowed' }, o, 403);
        if (!auth) return json({ error: 'Authorization 필요' }, o, 401);
        const r = await fetch('https://api.minimax.io/' + sub + u.search, { method: m, headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: m === 'POST' ? await req.text() : undefined });
        return pass(r, o);
      }
      if (p === '/runpod/graphql' && req.method === 'POST') {
        if (!auth) return json({ error: 'Authorization 필요' }, o, 401);
        const body = await req.text(); let q; try { q = JSON.parse(body).query || ''; } catch (e) { return json({ error: 'bad json' }, o, 400); }
        if (body.length > 8000 || RUNPOD_DENY.test(q)) return json({ error: 'runpod op not allowed' }, o, 403);
        const m = q.replace(/^\s*(query|mutation)\s*[A-Za-z0-9_]*\s*(\([^)]*\))?\s*\{/, '').trim().match(/^([A-Za-z]+)/);
        if (!m || !RUNPOD_FIELDS.includes(m[1])) return json({ error: 'runpod op not allowed: ' + (m && m[1]) }, o, 403);
        const r = await fetch('https://api.runpod.io/graphql', { method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' }, body });
        return pass(r, o);
      }
      const cm = p.match(/^\/comfy\/([a-z0-9]{6,24})\/(.+)$/);
      if (cm) {
        if (!COMFY_PATH.test(cm[2])) return json({ error: 'comfy path not allowed' }, o, 403);
        const r = await fetch('https://' + cm[1] + '-8188.proxy.runpod.net/' + cm[2] + u.search, { method: req.method, headers: { 'Content-Type': 'application/json' }, body: req.method === 'POST' ? await req.text() : undefined });
        return pass(r, o);
      }
      return json({ error: 'not found' }, o, 404);
    } catch (e) { return json({ error: String(e && e.message || e).slice(0, 200) }, o, 500); }
  }
};
