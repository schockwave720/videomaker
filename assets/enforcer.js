// 🌃 Enforcer 네온 느와르 (선택 · 기본 아님) — 원본: /workspace/styles/enforcer_style.md, 그레이드: apply_enforcer_grade.sh
// The Enforcer (2022) 네온 느와르: 앰버/틸 그레이드, 아나모픽 플레어 느낌, 느린 롱테이크, 디스토션 신스 미니멀 스코어. 밤·도시·긴장 톤일 때만.
// 프롬프트 블록은 원문 그대로(줄바꿈만 공백으로).
const ENFORCER = {
  LOOK: 'Cinematic nighttime still, large-format digital anamorphic look (ARRI Alexa Mini LF, Hawk V-Lite 2x anamorphic character). Neon-noir grade: saturated cyan and amber, occasional magenta practicals; crushed but not crushed-to-black shadows; strong contrast; warm, abundant color; a faint black-light phosphorescence on neon and wet surfaces; silvery film-like texture, fine grain, 24fps cadence. Mostly nocturnal city: heat, humid air, reflective wet asphalt, practical neon signs, car headlights, dim interiors lit with red/amber and cool cyan. Shallow depth of field, oval anamorphic bokeh, horizontal lens flares, grounded character-driven framing, subject held in the center of mind even when the frame is wide. Naturalism plus a heightened crime-thriller aesthetic. Photoreal, no comic-book grading, no daylight golden-hour wash.',
  // i2v 카메라 어휘(§2) 중 느린 롱테이크 기본값
  CAMERA: 'slow long take, one slow steadicam move only, modest motion, no frantic orbit, no crash zoom',
  // 스코어 참고(§4) — 소리 만드는 AI용 문구
  SCORE: 'Minimalist crime-thriller underscore, atmospheric and slightly rude. Distorted synthesizers and a growling bass throughout. A sustained drone against slow, amorphous electronics; little rhythmic urgency. No pop vocal, no bright trailer drums, no EDM drop.',
  // §5 ffmpeg 그레이드 v1 — apply_enforcer_grade.sh의 FILTER와 글자까지 같음
  FILTER: 'eq=contrast=1.20:brightness=-0.04:saturation=1.16:gamma=0.95:gamma_r=1.03:gamma_g=0.98:gamma_b=1.05,colorbalance=rs=-0.08:gs=-0.03:bs=0.16:rm=0.05:gm=-0.05:bm=0.08:rh=0.14:gh=0.02:bh=-0.10,vignette=angle=PI/4.5,unsharp=5:5:0.4:5:5:0.0',
  on() { return typeof document !== 'undefined' && !!document.getElementById('enfStyle') && document.getElementById('enfStyle').checked; },
  // 그림·영상 프롬프트에 스타일 블록 붙이기 (e.kind: image | i2v | t2v)
  add(prompt, kind) {
    if (!this.on() || !['image', 'i2v', 't2v'].includes(kind) || !prompt) return prompt;
    if (prompt.includes('Hawk V-Lite')) return prompt;
    return prompt.replace(/[,\s]+$/, '') + ', ' + this.LOOK + ((kind === 'i2v' || kind === 't2v') ? '. ' + this.CAMERA : '');
  },
  // ffmpeg.wasm으로 그레이드 (그림·영상 둘 다). 소리는 다시 인코딩하지 않고 복사.
  async grade(blob) {
    const ff = await R.loadFF(), isV = /video/.test(blob.type) || !/^image/.test(blob.type);
    const ext = isV ? 'mp4' : /png/.test(blob.type) ? 'png' : 'jpg', inp = 'enf_in.' + ext, out = 'enf_out.' + ext;
    await ff.writeFile(inp, new Uint8Array(await blob.arrayBuffer()));
    const args = isV ? ['-i', inp, '-vf', this.FILTER, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', out] : ['-i', inp, '-vf', this.FILTER, '-q:v', '2', out];
    const rc = await ff.exec(args); await ff.deleteFile(inp).catch(() => { });
    if (rc !== 0) throw new Error('Enforcer 그레이드 실패 (ffmpeg 코드 ' + rc + ')');
    const data = await ff.readFile(out); await ff.deleteFile(out).catch(() => { });
    return new Blob([data.buffer], { type: isV ? 'video/mp4' : ext === 'png' ? 'image/png' : 'image/jpeg' });
  }
};
