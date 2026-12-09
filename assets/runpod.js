// 🖥 RunPod 팟 (ComfyUI) — 명시적 버튼으로만 켬. 켤 때 지출 한도 확인, 정한 분이 지나면 자동 종료(terminate), 페이지를 닫아도 다음에 열 때 만료된 팟을 끔.
// RunPod API는 브라우저 CORS가 없어서 videomaker-relay를 거침 (중계는 키를 저장 안 함, 허용된 GraphQL 작업만 통과).
const POD = {
  IMAGE: 'runpod/comfyui:1.6.1-rc.175-comfyuiv0.35.0-cuda12.8', MAXRATE: 0.9,
  GPUS: ['NVIDIA RTX 4000 Ada Generation', 'NVIDIA RTX 2000 Ada Generation', 'NVIDIA RTX A4000', 'NVIDIA RTX A4500', 'NVIDIA RTX A5000', 'NVIDIA GeForce RTX 3090', 'NVIDIA GeForce RTX 4090'],
  timers: {},
  async q(query, variables) {
    const r = await fetch(RELAY + '/runpod/graphql', { method: 'POST', headers: { Authorization: 'Bearer ' + needKey('runpod', 'RunPod'), 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.errors || j.error) throw new Error('RunPod ' + JSON.stringify(j.errors || j.error || j).slice(0, 220)); return j.data;
  },
  async list() { return (await this.q('query { myself { clientBalance currentSpendPerHr pods { id name desiredStatus costPerHr imageName runtime { uptimeInSeconds } } } }')).myself; },
  async start({ minutes, useVolume }) {
    const est = this.MAXRATE * minutes / 60; SPEND.check(est, 'RunPod 팟 ' + minutes + '분');
    let last;
    for (const gpu of this.GPUS) {
      try {
        const input = { cloudType: useVolume ? 'SECURE' : 'ALL', gpuCount: 1, gpuTypeId: gpu, name: 'videomaker-comfy', imageName: this.IMAGE, containerDiskInGb: 20, volumeInGb: 0, ports: '8188/http', ...(useVolume ? { networkVolumeId: '6fzuhafjs2', dataCenterId: 'EU-RO-1', volumeMountPath: '/vol' } : {}) };
        const d = await this.q('mutation Deploy($input: PodFindAndDeployOnDemandInput!) { podFindAndDeployOnDemand(input: $input) { id costPerHr } }', { input });
        const p = d && d.podFindAndDeployOnDemand; if (!p) continue;
        if (p.costPerHr > this.MAXRATE) { await this.stop(p.id); continue; }
        this.arm(p.id, minutes); SPEND.add('RunPod', p.costPerHr * minutes / 60); return { ...p, gpu };
      } catch (e) { last = e; }
    }
    throw last || new Error('빈 GPU 없음');
  },
  arm(id, minutes) { clearTimeout(this.timers[id]); this.timers[id] = setTimeout(() => this.stop(id).then(() => window.onPodChange && window.onPodChange('⏹ 시간 다 돼서 팟 ' + id + ' 자동 종료')).catch(() => { }), minutes * 60000); localStorage.setItem('vm_pod_' + id, String(Date.now() + minutes * 60000)); },
  async stop(id) { await this.q('mutation Kill($input: PodTerminateInput!) { podTerminate(input: $input) }', { input: { podId: id } }); clearTimeout(this.timers[id]); localStorage.removeItem('vm_pod_' + id); },
  // 다시 열었을 때: 시간 지난 팟은 끄고, 남은 팟은 타이머 다시 걸기
  async sweep() {
    const out = [];
    for (const k of Object.keys(localStorage).filter(k => k.startsWith('vm_pod_'))) {
      const id = k.slice(7), left = +localStorage.getItem(k) - Date.now();
      if (left <= 0) { try { await this.stop(id); out.push('⏹ 만료된 팟 ' + id + ' 종료'); } catch (e) { out.push('⚠️ ' + id + ' 종료 실패: ' + e.message); } }
      else { clearTimeout(this.timers[id]); this.timers[id] = setTimeout(() => this.stop(id).catch(() => { }), left); }
    }
    return out;
  },
  async comfy(id, path, body) {
    const r = await fetch(RELAY + '/comfy/' + id + '/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    if (!r.ok) throw new Error('ComfyUI ' + r.status + ' ' + (await r.text()).slice(0, 160));
    return path.startsWith('view') ? await r.blob() : await r.json();
  },
  async ckpts(id) { const j = await this.comfy(id, 'object_info/CheckpointLoaderSimple'); return j.CheckpointLoaderSimple.input.required.ckpt_name[0]; },
  async gen(id, { prompt, negative, aspect, seed, ckpt }, onStatus) {
    const [w, h] = NAI_SIZE[aspect] || [832, 1216], s = Number.isFinite(+seed) && seed !== '' ? +seed : Math.floor(Math.random() * 2 ** 31);
    const wf = { 3: { class_type: 'KSampler', inputs: { seed: s, steps: 28, cfg: 5, sampler_name: 'euler_ancestral', scheduler: 'karras', denoise: 1, model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } }, 4: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: ckpt } }, 5: { class_type: 'EmptyLatentImage', inputs: { width: w, height: h, batch_size: 1 } }, 6: { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['4', 1] } }, 7: { class_type: 'CLIPTextEncode', inputs: { text: negative || CIV_NEG, clip: ['4', 1] } }, 8: { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } }, 9: { class_type: 'SaveImage', inputs: { filename_prefix: 'vm', images: ['8', 0] } } };
    const { prompt_id } = await this.comfy(id, 'prompt', { prompt: wf });
    for (let i = 0; i < 200; i++) {
      await sleep(3000); onStatus && onStatus('ComfyUI 생성 중 (' + (i + 1) * 3 + '초)');
      const hst = await this.comfy(id, 'history/' + prompt_id), it = hst[prompt_id];
      const im = it && it.outputs && it.outputs['9'] && it.outputs['9'].images && it.outputs['9'].images[0];
      if (im) return { blob: await this.comfy(id, 'view?filename=' + encodeURIComponent(im.filename) + '&subfolder=' + encodeURIComponent(im.subfolder || '') + '&type=' + (im.type || 'output')), meta: { model: ckpt, seed: s, pod: id } };
    }
    throw new Error('ComfyUI 시간 초과');
  }
};
