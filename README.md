# 🐱 별리 · 아리 건강수첩

별리(치즈냥)와 아리(검은 턱시도냥)의 건강을 40~50대 부모님도 한눈에 편하게 기록하고,
다른 병원이나 응급실에서도 **생일 · 복용약 · 건강검진 원본 파일**을 바로 보여줄 수 있는 가족 전용 모바일 웹앱입니다.

## 주요 기능
- **💧 간편 음수량 기록 (mL 입력 없음!)**: 물 마시는 걸 볼 때마다 큰 버튼으로 횟수만 체크 + 최근 7일 평균 흐름
- **💊 오늘 약 · 영양제 체크**: 복용 시각 자동 기록으로 가족 간 중복 급여 방지
- **🩺 쉬운 건강검진 해설 & 원본 PDF 보관함**: 실험실 같은 어려운 표 대신 부위별 3단계 신호등(좋음/지켜보기/확인필요)과 쉬운 한국어 해설 + 원본 PDF·결과지 사진 바로보기/저장
- **🦷 치아 · 잇몸 사진첩**: 휴대폰 카메라로 바로 촬영 & 저장, 이전 사진과 나란히 비교 보기
- **🏥 병원 · 응급 제출용 건강 카드**: 생일·만 나이·몸무게·알레르기·복용약·단골병원 전화·검진 원본 파일 원터치 제출 및 인쇄/PDF 저장
- **👀 40~50대 맞춤 가독성**: 깔끔한 Pretendard 폰트, 상단 `큰글씨` 버튼, 가족 공통 4자리 PIN 자동 로그인

## 100% 무료 연결 & 배포 가이드 (카드 등록 불필요)

### 1단계: Supabase 무료 프로젝트 생성 (DB + 검진 파일·사진 저장소)
1. [Supabase](https://supabase.com)에서 GitHub 또는 이메일로 무료 가입 → **New Project** 생성 (리전: **Northeast Asia (Seoul)** 추천)
2. 왼쪽 메뉴 **SQL Editor** → **New query** → 이 저장소의 `supabase/schema.sql` 전체 내용을 복사해서 붙여넣고 **Run** 클릭
3. 왼쪽 메뉴 **Project Settings → API**에서 아래 2가지를 복사:
   - **Project URL** (`https://xxxxx.supabase.co`)
   - **anon public key** (`eyJ...`)

### 2단계: Vercel 무료 웹 배포
1. [Vercel](https://vercel.com)에서 GitHub로 무료 로그인 → **Add New… → Project** → 이 GitHub 저장소 선택
2. **Environment Variables**에 아래 2개 추가:
   - `VITE_SUPABASE_URL` = 위에서 복사한 Project URL
   - `VITE_SUPABASE_ANON_KEY` = 위에서 복사한 anon public key
3. **Deploy** 클릭 → 몇 초 뒤 나오는 `https://...vercel.app` 주소를 부모님 카카오톡으로 보내드리고 **홈 화면에 추가**하시면 끝!

### 3단계: 무료 Supabase 자동 유지 (7일 미사용 정지 방지)
GitHub 저장소 → **Settings → Secrets and variables → Actions**에 위 2개(`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`)를 Secret으로 등록해 두면 `.github/workflows/supabase-keepalive.yml`이 3일마다 자동으로 깨워줍니다.
