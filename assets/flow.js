// 🎬 v4 메인 흐름: ① 감독 AI → ② 그림·영상 모델(또는 감독이 고름) → ③ 지시/참고 그림 → ④ 만들기
const FLOW = { refs: [], busy: false };
const MODE_KO = { t2i: '글→그림', i2i: '참고 그림 고치기', t2v: '글→영상', i2v: '그림→영상', series: '시리즈(같은 주인공)', up: '업스케일' };
async function flowAddFiles(files) {
  for (const f of files) {
    if (!/^image\//.test(f.type) || FLOW.refs.length >= 3) continue;
    try { const bmp = await createImageBitmap(f), dataUrl = await blobToDataURL(await resizeMax(f, 768));
      FLOW.refs.push({ file: f, name: f.name || '붙여넣은 그림', dataUrl, w: bmp.width, h: bmp.height, url: URL.createObjectURL(f) }); bmp.close && bmp.close(); } catch (e) { }
  }
  flowPaintRefs();
}
function flowPaintRefs() {
  $('#dirRefs').innerHTML = FLOW.refs.map((r, i) => '<div class="m"><img src="' + r.url + '"><span>' + (i + 1) + '</span><button data-i="' + i + '">✕</button></div>').join('');
  $('#dirRefs').querySelectorAll('button').forEach(b => b.onclick = () => { FLOW.refs.splice(+b.dataset.i, 1); flowPaintRefs(); });
  $('#dirRefInfo').textContent = FLOW.refs.length ? FLOW.refs.length + '장 (첫 장이 주 원본)' : '';
}
async function flowPaint(force) {
  const sel = $('#dirModel'); if (!sel) return;
  try { await DIR.listModels(!!force); } catch (e) { }
  const keep = sel.value || store('vm_dir_model') || 'or:auto';
  sel.innerHTML = DIR.options().map(g => '<optgroup label="' + esc(g.label) + '">' + g.items.map(([v, t]) => '<option value="' + esc(v) + '">' + esc(t) + '</option>').join('') + '</optgroup>').join('');
  sel.value = keep; if (!sel.value) sel.value = 'or:auto';
  const es = $('#dirEngine'), ek = es.value || store('vm_dir_engine') || 'auto';
  es.innerHTML = '<option value="auto">🎬 감독 AI가 고르기 (기본)</option>' + Object.entries(KIND_LABEL).map(([k, lab]) => '<optgroup label="' + lab + '">' + ENGINES.filter(e => e.kind === k).map(e => '<option value="' + e.id + '">' + engineLabel(e) + '</option>').join('') + '</optgroup>').join('');
  es.value = ek; if (!es.value) es.value = 'auto';
  flowInfo();
}
function flowInfo() {
  const v = $('#dirModel').value; $('#dirModelInfo').textContent = v === 'or:auto' ? MODELS.label() : '고른 감독: ' + v + (DIR.canSee(v) ? '' : ' · 그림을 못 보는 모델이라 참고 그림은 비전 AI가 먼저 설명해 줘');
  const e = $('#dirEngine').value; $('#dirEngInfo').textContent = e === 'auto' ? '감독이 지시·참고 그림을 읽고 엔진·모드·화면비·길이·프롬프트를 정해 (내 주문·NAI 규칙·preset21 적용)' : '엔진 고정: ' + (GEN.find(e) || {}).name;
}
function flowInit() {
  $('#dirModel').onchange = () => { store('vm_dir_model', $('#dirModel').value); flowInfo(); };
  $('#dirEngine').onchange = () => { store('vm_dir_engine', $('#dirEngine').value); flowInfo(); };
  $('#dirAspect').value = store('vm_dir_aspect') || 'auto'; $('#dirAspect').onchange = () => store('vm_dir_aspect', $('#dirAspect').value);
  $('#btnDirModels').onclick = async () => { $('#dirModelInfo').textContent = '🔄 최신 모델 목록 확인 중…'; try { await MODELS.load(true); addOrImageEngines(MODELS.state); } catch (e) { } await flowPaint(true); };
  $('#dirFile').onchange = e => { flowAddFiles([...e.target.files]); e.target.value = ''; }; $('#btnDirPick').onclick = () => $('#dirFile').click();
  const dz = $('#dirDrop'); ['dragenter', 'dragover'].forEach(n => dz.addEventListener(n, e => { e.preventDefault(); dz.classList.add('over'); })); ['dragleave', 'drop'].forEach(n => dz.addEventListener(n, e => { e.preventDefault(); dz.classList.remove('over'); }));
  dz.addEventListener('drop', e => flowAddFiles([...(e.dataTransfer.files || [])]));
  document.addEventListener('paste', e => { const fs = [...(e.clipboardData ? e.clipboardData.files : [])]; if (fs.length) { e.preventDefault(); flowAddFiles(fs); } });
  $('#btnDirGo').onclick = flowGo; $('#dirText').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) flowGo(); });
  flowPaint(false);
}
function flowEst(p) {
  const e = GEN.find(p.engine), ve = p.video_engine ? GEN.find(p.video_engine) : null, se = p.stillEngine ? GEN.find(p.stillEngine) : null;
  if (p.mode === 'series') return Math.max(1, p.scenes.length) * (engCost(e, p.dur) || 0) + (ve ? Math.max(1, p.scenes.length) * (engCost(ve, p.dur) || 0) : 0);
  return (engCost(e, p.dur) || 0) + (se ? engCost(se, p.dur) || 0 : 0);
}
function flowTile(e, blob, cost, label) {
  const url = URL.createObjectURL(blob), isV = e.kind === 'i2v' || e.kind === 't2v', ext = isV ? 'mp4' : (blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg'), name = 'videomaker_' + Date.now() + '.' + ext;
  $('#dirOut').insertAdjacentHTML('afterbegin', '<figure class="res">' + (isV ? '<video src="' + url + '" controls loop playsinline></video>' : '<img src="' + url + '">') + '<figcaption>' + esc(label) + ' · $' + (+cost || 0).toFixed(3) + ' <a href="' + url + '" download="' + name + '">⬇ 받기</a></figcaption></figure>');
}
async function flowExec(plan, refs, st, rep) {
  const e = GEN.find(plan.engine), ve = plan.video_engine ? GEN.find(plan.video_engine) : null, base = { aspect: plan.aspect, dur: plan.dur, strength: plan.strength, style: plan.style, nudity: plan.nudity, block: plan.char_block, negative: plan.negative, seed: plan.seed == null ? undefined : plan.seed };
  const run = async (eng, prompt, ex, o2, label) => {
    const o = buildInput(eng, prompt, { ...base, ...ex }); Object.assign(o, o2 || {}); st('🎨 ' + label + ' — ' + eng.name + ' 생성 중…');
    const r = await GEN.run(eng, o, t => st('⏳ ' + label + ' · ' + t)), asset = await addGenAsset(eng, r, o);
    flowTile(eng, r.blob, r.cost, label + ' · ' + eng.name); rep.results.push({ engine: eng.id, label, type: r.blob.type, size: r.blob.size, cost: r.cost, seed: r.meta && r.meta.seed, prompt: (o.prompt || '').slice(0, 1500) });
    return { r, asset, o };
  };
  const m = plan.mode, ref0 = refs[0] && refs[0].file;
  if (m !== 'up' && m !== 'series' && !plan.prompt) throw new Error('감독이 프롬프트를 안 써 줬어. 다시 눌러 줘');
  if (m === 't2i' || m === 'i2i') { const o2 = {}; if (m === 'i2i') o2.image = ref0; if (e.refs && refs.length > (m === 'i2i' ? 1 : 0)) o2.refs = refs.slice(m === 'i2i' ? 1 : 0).map(x => x.file); await run(e, plan.prompt, {}, o2, MODE_KO[m]); }
  else if (m === 'up') await run(e, '', {}, { image: ref0 }, MODE_KO[m]);
  else if (m === 't2v') await run(e, plan.prompt, {}, {}, MODE_KO[m]);
  else if (m === 'i2v') {
    let img = ref0;
    if (!img) { const se = GEN.find(plan.stillEngine); const still = await run(se, plan.still_prompt || plan.prompt, {}, {}, '첫 그림'); img = still.asset && still.asset.file; }
    await run(e, plan.prompt, {}, { image: img }, MODE_KO[m]);
  } else if (m === 'series') {
    const scenes = plan.scenes.length ? plan.scenes : [{ prompt: plan.prompt, nudity: plan.nudity }], seed = plan.seed == null ? Math.floor(Math.random() * 4294967295) : plan.seed, stills = [];
    for (const [i, sc] of scenes.entries()) {
      const o2 = {}; if (!e.seed && stills[0] && e.i2i) { o2.image = stills[0].asset.file; }
      stills.push(await run(e, sc.prompt || plan.prompt, { seed, nudity: !!sc.nudity && !e.sfw, strength: o2.image ? 0.55 : plan.strength }, o2, '장면 ' + (i + 1)));
    }
    if (ve) for (const [i, s] of stills.entries()) await run(ve, plan.prompt || (scenes[i] && scenes[i].prompt) || 'gentle natural motion', { nudity: false }, { image: s.asset.file }, '장면 ' + (i + 1) + ' 영상');
  }
}
async function flowGo() {
  if (FLOW.busy) return; const text = $('#dirText').value.trim(), st = t => $('#dirStatus').textContent = t;
  if (!text && !FLOW.refs.length) return st('지시를 쓰거나 참고 그림을 올려 줘');
  FLOW.busy = true; $('#btnDirGo').disabled = true; $('#dirReason').innerHTML = ''; const spend0 = SPEND.total(), rep = window.__flow = { t0: Date.now(), results: [], text: text.slice(0, 300), refs: FLOW.refs.length, engineSel: $('#dirEngine').value, modelSel: $('#dirModel').value };
  try {
    st('🎬 감독 AI가 읽는 중…');
    const d = await DIR.plan({ text, refs: FLOW.refs, engineId: $('#dirEngine').value, modelSel: $('#dirModel').value, aspect: $('#dirAspect').value }), p = d.plan, e = GEN.find(p.engine), est = flowEst(p);
    Object.assign(rep, { plan: { ...p, prompt: p.prompt.slice(0, 1500) }, director: d.model, est });
    $('#dirReason').innerHTML = '<b>🎬 ' + esc(e.name) + '</b> · ' + MODE_KO[p.mode] + ' · ' + p.aspect + (/v$/.test(e.kind) ? ' · ' + p.dur + '초' : '') + ' · 예상 ' + (est ? '$' + est.toFixed(3) : '무료') + '<br>' + esc(p.reason) + (p.fixes.length ? '<br><span class="muted">고침: ' + esc(p.fixes.join(' · ')) + '</span>' : '') + '<br><span class="muted">감독: ' + esc(d.model) + esc(d.note || '') + '</span>' +
      '<details><summary>감독이 쓴 프롬프트</summary><pre style="white-space:pre-wrap">' + esc(p.prompt || p.scenes.map(s => s.prompt).join('\n\n')) + '</pre></details>';
    if (est > 0.25 && !confirm('이번 한 번에 약 $' + est.toFixed(2) + ' 들어. 진행할까?')) throw new Error('취소했어');
    await flowExec(p, FLOW.refs, st, rep);
    st('✓ 끝 · ' + rep.results.length + '개 · 이번 $' + (SPEND.total() - spend0).toFixed(3));
  } catch (x) { rep.error = String(x.message || x); st('⚠️ ' + rep.error); }
  rep.spend = +(SPEND.total() - spend0).toFixed(4); rep.done = true; FLOW.busy = false; $('#btnDirGo').disabled = false; showSpend();
}
