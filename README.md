# 🎬 그림과비디오생성툴 (videomaker)

내 Grok 봇들이 쓰는 그림·영상 생성 방식을 한 화면에 모았어. 만든 그림·영상과 내 파일을 AI가 장면으로 구성해 주고, **말로 고쳐서** 브라우저 안에서 MP4로 만들어.

## 🎨 생성 엔진 (1회 비용 · 엔진 고르는 칸에 표시)
| 종류 | 엔진 | 비용 |
|---|---|---|
| 그림 | **NAI V5 + preset21** (작가·품질 앞뒤로 자동, 하드 스톱 네거티브) | $0 (Opus 28스텝) |
| 그림 | WaveSpeed Seedream 5.0 Flash / Z-Image Turbo / Krea 2 Turbo / Qwen Image 2512 | $0.027 / $0.005 / $0.012 / $0.02 |
| 그림 | xAI Grok Imagine 이미지 | $0.02 |
| 그림 | Meta Muse Image (SFW) | $0.01 |
| 그림 | OpenRouter Gemini 3.1 Flash Lite Image (SFW) | ~$0.035 |
| 그림 | Qwen 쾌속 (무료 HF Space, SFW) | 무료 |
| 그림→영상 | Wan 2.2 (무료 HF Space, SFW) | 무료 |
| 그림→영상 | WaveSpeed Wan 2.2 Spicy 480p 5초 / MiniMax H3 Spicy 480p 5초 | $0.15 / $0.20 |
| 그림→영상 | Magi-2 1080p + 소리 (SFW) | $0.08/초 |
| 그림→영상 | xAI Grok Imagine 영상 lite (SFW) | ~$0.30 |
| 글→영상 | Fast H3 소리 포함 (무료 HF Space) / Magi-2 / Grok Imagine lite | 무료 / $0.08/초 / ~$0.30 |

- RunPod(자체 GPU)은 넣지 않았어. 봇에서만 써.
- **✍️ AI 프롬프트 쓰기**: 한국어 아이디어를 OpenRouter가 엔진 문법에 맞춰 영어로 바꿔 줘. 한 번에 약 $0.0001 들어.
  - NAI: Danbooru 태그로 쓰고, `{}`는 강조, `[]`는 약화야. `(tag:1.2)`, masterpiece, 4k는 자동으로 지워.
  - 영상: handheld와 vlog 단어를 넣어.
- 재료 타일의 🎞 버튼을 누르면 그 그림을 바로 **그림→영상**으로 보내.
- 타임라인의 "AI 움직임"은 위에서 고른 그림→영상 엔진을 써. 고른 게 없으면 무료 Wan을 써.
- 💸 **세션 한도**(기본 $1): 공급자별로 쓴 돈을 적고, 한도를 넘는 유료 호출은 시작 전에 막아.
- **📝 내 주문**은 모든 생성 프롬프트와 영상 구성에 최우선으로 들어가. 이 기기에 저장돼.

## 편집
1. **재료**: 그림이나 영상을 올리거나, 🎨 생성 결과를 써. 생성 결과는 자동으로 재료에 들어가.
2. **주제·대본**: 길이와 화면비를 정하고 ✨ AI 구성 만들기를 눌러.
3. **타임라인**: 장면마다 재료, 길이, 움직임, 전환, 자막을 직접 고칠 수 있어.
4. **말로 수정**: "3번 장면 길게"처럼 말하면 돼. 🔒를 켜 두면 전체 길이가 유지돼.
5. 🎞 **MP4 만들기**: 캔버스로 프레임을 그리고 ffmpeg.wasm(단일 스레드)으로 인코딩해. COOP/COEP가 필요 없어서 GitHub Pages에서 그대로 돌아가.

## 🔐 키
- `assets/keys.enc.js`에는 **암호문만** 있어. SOAP와 같은 방식이야(PBKDF2-SHA256 31만 회 + AES-GCM-256).
- ⚙️ 설정에서 PIN을 넣고 🔓를 누르면 키가 탭 메모리에만 30분 동안 있어.
- 키를 직접 넣으면 그 키는 이 기기의 localStorage에만 저장돼.
- NAI, WaveSpeed, xAI, Meta, OpenRouter는 모두 브라우저에서 바로 부를 수 있어(CORS 허용). 그래서 키를 서버에 둘 필요가 없어.
- 결과 파일을 직접 못 받을 때만 중계 `tastefinder-relay`의 `/media`를 써. 허용된 CDN만 받아.
- ⚠️ 공개 저장소의 암호문은 누구나 내려받아 PIN을 대입해 볼 수 있어. 그래서 PIN은 길게 하고, 공급자 쪽 지출 한도와 자동 충전 끄기를 꼭 해 둬.
- 성인 엔진은 21세 이상 허구 인물만 써. NAI 네거티브에 `child, loli, teen, underage`가 항상 붙어.

## 올릴 파일
`index.html`, `assets/`(`vendor/ffmpeg/` 포함), `README.md`, `.gitignore`. `proof/`는 올리지 않아.
