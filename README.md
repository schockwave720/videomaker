# 🎬 그림과비디오생성툴 (videomaker) v4

내 Grok 봇들이 쓰는 그림·영상 생성 모델과 방식을 한 화면에 모았어. 만든 그림·영상과 내 파일을 AI가 장면으로 구성해 주고, **말로 고쳐서** 브라우저 안에서 MP4로 만들어.

## ✅ v4 메인 흐름 (4단계)
1. **감독 AI 고르기** — 기본은 OpenRouter 자동 최신. Gemini·xAI Grok·Claude·DeepSeek·Groq·Cerebras·Mercury·Meta도 (금고에 키가 있는 것만, 24시간마다 최신 목록).
2. **그림·영상 모델** — 기본은 "감독 AI가 고르기": 지시·참고 그림을 읽고 엔진·모드(글→그림 / 그림 고치기 / 글→영상 / 그림→영상 / 시리즈 / 업스케일)·화면비·길이·프롬프트를 정하고 이유를 한 줄로 보여 줘. 내 주문·NAI 규칙·preset21 적용. 직접 엔진을 고정할 수도 있어.
3. **지시 / 참고 그림** — 글만, 그림만, 둘 다 OK. 끌어놓기·붙여넣기·파일 고르기 (최대 3장).
4. **만들기** — 결과 그림·영상이 바로 뜨고 ⬇ 받기. 한 번에 $0.25가 넘으면 확인을 물어봐.
고급(엔진 하나씩 · 시리즈 · RunPod · 타임라인 · MP4)은 아래 접힌 칸에 v3 그대로 있어.
OpenRouter 크레딧이 바닥나면(402) 금고에 있는 다른 글 모델(Gemini → Grok → Claude → DeepSeek …)로 자동으로 넘어가.

## 🤖 기본 AI = OpenRouter 자동 최신
- 열 때마다(24시간 캐시) OpenRouter 모델 목록을 받아서 규칙대로 고름. ⚙️ 설정에서 🔄로 바로 다시 고를 수 있고, 수동 고정도 돼.
- 규칙: Gemini·Claude Sonnet·GPT·Grok·DeepSeek·Qwen 계열 → 무료/배치/작은 모델(mini·lite·nano·haiku·a3b)·미리보기·이미지 출력 모델 제외 → 문맥 128k 이상 → 값 상한(기본 입력 $2/M, 출력 $10/M) → 그림 분석은 이미지 입력 되는 모델 → 출시일 최신.
- 성인 글은 거절이 적은 계열(Grok·DeepSeek·Qwen·Mistral·GLM·Kimi)에서 따로 고름. 실패하면 대체 목록(gemini-2.5-flash-lite → deepseek-v4.1-flash → gemma 무료)으로 넘어가.
- 프롬프트 쓰기, 시리즈 장면 쓰기, 내 주문 반영, 영상 구성, 🛡 주문 검수에 다 이 모델을 써.

## 🎨 엔진
| 종류 | 엔진 |
|---|---|
| 그림 | NAI V5 (preset21 기본 · 집 유화 프리셋 · 없음) t2i + i2i, Krea (Z-Image·Krea 2·Krea 3·Seedream 5 Lite·Qwen 2512·Nano Banana 2.1·Grok Imagine 2·FLUX Kontext 편집), Civitai (Pony·SDXL·Moss·Anima·krea2 체크포인트), xAI Grok Imagine (생성+편집), Gemini API Nano Banana 계열, OpenRouter 그림 모델(자동 최신 목록), GPT Image 2, Poe 그림 봇, Meta Muse, 무료 HF Qwen, WaveSpeed |
| 업스케일 | 브라우저 2배(무료), NAI 4배, Krea Enhance, Topaz(Krea) |
| 그림→영상 / 글→영상 | Krea (Hailuo 2.3 Fast·H3 Max Turbo·Wan 2.2·Veo 3.1 Lite·Kling 4 Flash·Seedance 2 Fast·Grok Video), xAI Grok Imagine 영상, MiniMax Hailuo-02(중계), Poe 영상 봇, 무료 HF Wan 2.2 / Fast H3, WaveSpeed Wan Spicy·H3 Spicy·Magi-2 |
| 나레이션 | ElevenLabs 다국어 v2 (배경음 칸으로) |

- 규칙 그대로: NAI는 화풍 태그 먼저, `{}` 강조 / `[]` 약화, SD식 가중치·품질 단어 자동 삭제, 음모가 보이면 검정·굵은 곱슬 태그 자동, 네거티브에 하드 스톱 항상. 영상 프롬프트엔 handheld + vlog 자동.
- 🧬 **시리즈**: 캐릭터 고정 블록 + 같은 seed로 여러 장. seed가 없는 엔진은 1번 그림을 참고 그림으로 넣어 얼굴을 맞춤. → 🎞 시리즈 전부 영상으로(i2v 체인) → 🧩 이어붙이기 → MP4.
- 🖥 **RunPod**: ▶ 버튼으로만 켬, 켜기 전에 지출 한도 확인, 정한 분 뒤 자동 종료(페이지를 닫았다 다시 열어도 만료된 팟은 끔). ComfyUI SDXL 생성은 중계를 거침.
- 🚫 웹페이지에서 못 하는 것(Grok Imagine 웹, Google Flow, Dreamina, RunPod H3 자체 호스팅, Remotion)은 생성 칸 아래에 이유와 대신 쓰는 엔진이 적혀 있어.
- 💸 세션 한도(기본 $1)와 📝 내 주문은 그대로.

## 🔐 키
- `assets/keys.enc.js`에는 암호문만 있어 (PBKDF2-SHA256 31만 회 + AES-GCM-256, 키 20개). 처음 한 번 PIN을 넣고 **"이 기기에서 기억"** 을 켜 두면, 풀린 키를 이 브라우저의 IndexedDB에 **추출 불가능한 AES-GCM 키로 암호화**해서 저장해. 다음 방문부터는 PIN 없이 자동으로 열리고 자동 잠금도 없어. 저장소에는 평문 키가 없고, 기억된 키는 이 기기 밖으로 안 나가. 위쪽 "🔒 잠그기 · 기억 지우기"로 언제든 지워.
- 중계 `videomaker-relay` (Cloudflare Worker, 소스 `relay/`)는 github.io와 localhost에서만 받고 비밀값이 0개야. MiniMax·RunPod·ComfyUI·결과 파일 받기만 함.
- ⚠️ 공개 저장소의 암호문은 누구나 받아서 PIN을 대입해 볼 수 있어. PIN은 길게, 공급자 쪽 자동 충전은 꺼 둬.
- 성인 엔진은 21세 이상 허구 인물만.

## 올릴 파일
`index.html`, `assets/`(`vendor/ffmpeg/` 포함), `relay/`, `README.md`, `.gitignore`. `proof/`는 올리지 않아.
