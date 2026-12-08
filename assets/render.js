// 캔버스로 프레임을 그리고 ffmpeg.wasm(단일 스레드 코어 · COOP/COEP 불필요)으로 MP4 인코딩.
const MOTIONS = ['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'pan_up', 'pan_down', 'none'];
const TRANS = ['fade', 'cut'];
const FADE = 0.5;
const CORE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd';
const FONT = '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

const R = {
  size(aspect, res) {
    const s = +res || 720, a = { '9:16': [9, 16], '16:9': [16, 9], '1:1': [1, 1] }[aspect] || [9, 16];
    const ev = n => Math.round(n / 2) * 2;
    return a[0] < a[1] ? [s, ev(s * a[1] / a[0])] : a[0] > a[1] ? [ev(s * a[0] / a[1]), s] : [s, s];
  },
  total(plan) { return plan.scenes.reduce((t, s) => t + s.duration, 0); },
  // 장면 i 시작 시각
  starts(plan) { let t = 0; return plan.scenes.map(s => { const a = t; t += s.duration; return a; }); },
  async seek(v, t) {
    t = Math.max(0, Math.min(t, (v.duration || 1) - 0.04));
    if (Math.abs(v.currentTime - t) < 0.01) return;
    await new Promise(res => { const f = () => { v.removeEventListener('seeked', f); res(); }; v.addEventListener('seeked', f); v.currentTime = t; });
  },
  async drawMedia(ctx, asset, motion, p, W, H, localT) {
    const el = asset.el;
    if (asset.type === 'video') await this.seek(el, localT);
    const iw = asset.type === 'video' ? el.videoWidth : el.naturalWidth, ih = asset.type === 'video' ? el.videoHeight : el.naturalHeight;
    if (!iw || !ih) return;
    const base = Math.max(W / iw, H / ih);
    const e = p * p * (3 - 2 * p); // ease
    let z = 1, dx = 0, dy = 0; const Z = 1.15, d = 0.06;
    if (motion === 'zoom_in') z = 1 + (Z - 1) * e;
    else if (motion === 'zoom_out') z = Z - (Z - 1) * e;
    else if (motion !== 'none') { z = Z; const m = (e - 0.5) * 2 * d; if (motion === 'pan_left') dx = -m; if (motion === 'pan_right') dx = m; if (motion === 'pan_up') dy = -m; if (motion === 'pan_down') dy = m; }
    const s = base * z, w = iw * s, h = ih * s;
    ctx.drawImage(el, (W - w) / 2 + dx * W, (H - h) / 2 + dy * H, w, h);
  },
  wrap(ctx, text, maxW) {
    const lines = [];
    for (const para of String(text).split('\n')) {
      let cur = '';
      for (const word of para.split(/(\s+)/)) {
        const tryL = cur + word;
        if (ctx.measureText(tryL).width <= maxW || !cur) { cur = tryL; continue; }
        lines.push(cur.trim()); cur = word.trimStart();
      }
      // 한 단어가 너무 길면 글자 단위로 자르기
      while (ctx.measureText(cur).width > maxW && cur.length > 1) { let i = cur.length; while (i > 1 && ctx.measureText(cur.slice(0, i)).width > maxW) i--; lines.push(cur.slice(0, i)); cur = cur.slice(i); }
      if (cur.trim()) lines.push(cur.trim());
    }
    return lines;
  },
  drawSub(ctx, text, style, W, H, alpha) {
    if (!text) return;
    const fs = Math.round((style.subSize || 44) * Math.min(W, H) / 720);
    ctx.save(); ctx.globalAlpha = alpha; ctx.font = `900 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lines = this.wrap(ctx, text, W * 0.86), lh = fs * 1.3, bh = lines.length * lh + fs * 0.6;
    const y0 = style.subPos === 'top' ? H * 0.1 : style.subPos === 'middle' ? H / 2 - bh / 2 : H * 0.86 - bh;
    if (style.subBox !== false) {
      const bw = Math.min(W * 0.94, Math.max(...lines.map(l => ctx.measureText(l).width)) + fs * 1.2);
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.roundRect((W - bw) / 2, y0, bw, bh, fs * 0.4); ctx.fill();
    }
    ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.14; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.fillStyle = style.subColor || '#fff';
    lines.forEach((l, i) => { const y = y0 + fs * 0.3 + lh * (i + 0.5); ctx.strokeText(l, W / 2, y); ctx.fillText(l, W / 2, y); });
    ctx.restore();
  },
  async drawFrame(ctx, plan, assets, t, W, H) {
    const st = this.starts(plan); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    let i = st.findIndex((a, k) => t >= a && t < a + plan.scenes[k].duration); if (i < 0) i = plan.scenes.length - 1;
    const sc = plan.scenes[i], lt = t - st[i];
    await this.drawMedia(ctx, assets[sc.media], sc.motion, Math.min(1, lt / sc.duration), W, H, lt);
    const nx = plan.scenes[i + 1], left = sc.duration - lt;
    let subA = Math.min(1, lt / 0.25);
    if (nx && nx.transition === 'fade' && left < FADE) {
      const a = 1 - left / FADE; ctx.save(); ctx.globalAlpha = a;
      await this.drawMedia(ctx, assets[nx.media], nx.motion, 0, W, H, 0); ctx.restore(); subA = Math.min(subA, 1 - a);
    }
    this.drawSub(ctx, sc.subtitle, plan.style || {}, W, H, subA);
  },
  ff: null,
  async loadFF(onlog) {
    if (this.ff) return this.ff;
    const { FFmpeg } = FFmpegWASM;
    const toBlobURL = async (url, type) => URL.createObjectURL(new Blob([await (await fetch(url)).arrayBuffer()], { type }));
    const ff = new FFmpeg(); if (onlog) ff.on('log', ({ message }) => onlog(message));
    await ff.load({ coreURL: await toBlobURL(CORE + '/ffmpeg-core.js', 'text/javascript'), wasmURL: await toBlobURL(CORE + '/ffmpeg-core.wasm', 'application/wasm') });
    return (this.ff = ff);
  },
  async render({ plan, assets, music, res, fps, onProgress, onStatus }) {
    const [W, H] = this.size(plan.aspect, res), T = this.total(plan), N = Math.round(T * fps);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
    await document.fonts.load(`900 40px "Noto Sans KR"`).catch(() => { });
    onStatus('ffmpeg 불러오는 중 (처음 한 번 ~30MB)…');
    const ff = await this.loadFF(); const t0 = performance.now();
    for (let f = 0; f < N; f++) {
      await this.drawFrame(ctx, plan, assets, f / fps, W, H);
      const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
      await ff.writeFile(`f${String(f).padStart(5, '0')}.jpg`, new Uint8Array(await b.arrayBuffer()));
      if (f % 6 === 0) { onProgress(0.6 * f / N); onStatus(`프레임 그리는 중 ${f}/${N}`); }
    }
    const args = ['-framerate', String(fps), '-i', 'f%05d.jpg'];
    if (music) { await ff.writeFile('music.bin', new Uint8Array(await music.arrayBuffer())); args.push('-i', 'music.bin', '-map', '0:v', '-map', '1:a', '-af', `volume=${plan.musicVolume ?? 0.8},afade=t=out:st=${Math.max(0, T - 1.5).toFixed(2)}:d=1.5`, '-c:a', 'aac', '-b:a', '128k'); }
    args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-t', T.toFixed(2), 'out.mp4');
    onStatus('MP4 인코딩 중…');
    const ph = ({ progress }) => onProgress(0.6 + 0.4 * Math.max(0, Math.min(1, progress)));
    ff.on('progress', ph);
    const rc = await ff.exec(args); ff.off('progress', ph);
    for (let f = 0; f < N; f++) await ff.deleteFile(`f${String(f).padStart(5, '0')}.jpg`).catch(() => { });
    if (music) await ff.deleteFile('music.bin').catch(() => { });
    if (rc !== 0) throw new Error('ffmpeg 실패 (코드 ' + rc + ')');
    const data = await ff.readFile('out.mp4'); await ff.deleteFile('out.mp4');
    onProgress(1);
    return { blob: new Blob([data.buffer], { type: 'video/mp4' }), W, H, T, N, secs: (performance.now() - t0) / 1000 };
  }
};
