-- ============================================================
-- 별리 · 아리 건강수첩 — Supabase 1회 실행 SQL 스크립트
-- Supabase 대시보드 > SQL Editor > New query 에 붙여넣고 Run 클릭!
-- (여러 번 실행해도 안전합니다)
-- ============================================================

-- 1. 앱 공통 설정 (가족 4자리 PIN, 응급카드 공개 여부)
CREATE TABLE IF NOT EXISTS public.app_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  family_pin TEXT NOT NULL DEFAULT '1004',
  allow_emergency_without_pin BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (id, family_pin, allow_emergency_without_pin)
VALUES ('default', '1004', true)
ON CONFLICT (id) DO NOTHING;

-- 2. 반려묘 프로필 (별리 · 아리)
CREATE TABLE IF NOT EXISTS public.cats (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  coat_type TEXT NOT NULL,
  avatar_key TEXT NOT NULL,
  theme_key TEXT NOT NULL,
  birthday TEXT DEFAULT '',
  adoption_date TEXT DEFAULT '',
  gender TEXT DEFAULT '미입력',
  neutered BOOLEAN NOT NULL DEFAULT true,
  weight_kg NUMERIC(4,2),
  blood_type TEXT DEFAULT '미확인',
  microchip_no TEXT DEFAULT '',
  allergies TEXT DEFAULT '특이 알레르기 없음',
  chronic_conditions TEXT DEFAULT '',
  primary_vet_name TEXT DEFAULT '',
  primary_vet_phone TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  water_goal_times INTEGER NOT NULL DEFAULT 4,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.cats (
  id, name, coat_type, avatar_key, theme_key, birthday, gender, neutered, weight_kg, allergies, notes, water_goal_times
) VALUES
  (
    'byeolli',
    '별리',
    '치즈 태비 (치즈냥)',
    'byeolli',
    'cheese',
    '',
    '미입력',
    true,
    4.8,
    '특이 알레르기 없음',
    '물그릇은 하루에 한 번 새 물로 갈아주면 더 잘 마셔요.',
    4
  ),
  (
    'ari',
    '아리',
    '검은 턱시도냥',
    'ari',
    'tuxedo',
    '',
    '미입력',
    true,
    4.3,
    '특이 알레르기 없음',
    '간식 줄 때 치아 상태도 같이 한 번씩 살펴봐 주세요.',
    4
  )
ON CONFLICT (id) DO NOTHING;

-- 3. 하루 음수 횟수 기록 (mL 없이 '몇 번 마셨는지' 간편 기록)
CREATE TABLE IF NOT EXISTS public.water_logs (
  id TEXT PRIMARY KEY,
  cat_id TEXT NOT NULL REFERENCES public.cats(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL, -- YYYY-MM-DD (KST 기준)
  logged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  note TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_water_logs_cat_date ON public.water_logs(cat_id, log_date);

-- 4. 평소 먹는 사료 · 습식 · 간식 메뉴 목록
CREATE TABLE IF NOT EXISTS public.food_items (
  id TEXT PRIMARY KEY,
  cat_id TEXT NOT NULL REFERENCES public.cats(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '사료', -- 사료 / 습식 / 간식
  default_amount TEXT DEFAULT '반 그릇',
  brand_memo TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_food_items_cat ON public.food_items(cat_id);

-- 5. 오늘 식사 · 간식 섭취 기록 (뭘 얼마나 먹었는지)
CREATE TABLE IF NOT EXISTS public.meal_logs (
  id TEXT PRIMARY KEY,
  cat_id TEXT NOT NULL REFERENCES public.cats(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL, -- YYYY-MM-DD
  logged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  food_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '사료', -- 사료 / 습식 / 간식
  amount_label TEXT NOT NULL DEFAULT '보통',
  appetite TEXT NOT NULL DEFAULT '완식', -- 완식 / 보통 / 남김
  note TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_meal_logs_cat_date ON public.meal_logs(cat_id, log_date);

-- 6. 복용 약 · 영양제 목록 (인간 약 식별처럼 모양·색깔·각인·사진 포함)
CREATE TABLE IF NOT EXISTS public.medications (
  id TEXT PRIMARY KEY,
  cat_id TEXT NOT NULL REFERENCES public.cats(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  dosage TEXT DEFAULT '',
  time_of_day TEXT NOT NULL DEFAULT '아침', -- 아침 / 점심 / 저녁 / 수시
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  pill_shape TEXT DEFAULT '',
  pill_color TEXT DEFAULT '',
  pill_imprint TEXT DEFAULT '',
  purpose TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  photo_storage_path TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_medications_cat ON public.medications(cat_id);

-- 기존 테이블이 이미 있을 경우 새 컬럼 안전하게 추가
ALTER TABLE public.medications ADD COLUMN IF NOT EXISTS pill_shape TEXT DEFAULT '';
ALTER TABLE public.medications ADD COLUMN IF NOT EXISTS pill_color TEXT DEFAULT '';
ALTER TABLE public.medications ADD COLUMN IF NOT EXISTS pill_imprint TEXT DEFAULT '';
ALTER TABLE public.medications ADD COLUMN IF NOT EXISTS purpose TEXT DEFAULT '';
ALTER TABLE public.medications ADD COLUMN IF NOT EXISTS photo_url TEXT DEFAULT '';
ALTER TABLE public.medications ADD COLUMN IF NOT EXISTS photo_storage_path TEXT DEFAULT '';

-- 7. 일일 약 복용 체크 기록
CREATE TABLE IF NOT EXISTS public.medication_logs (
  id TEXT PRIMARY KEY,
  cat_id TEXT NOT NULL REFERENCES public.cats(id) ON DELETE CASCADE,
  medication_id TEXT NOT NULL REFERENCES public.medications(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL, -- YYYY-MM-DD
  taken_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  checker_label TEXT DEFAULT '가족'
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_med_logs_unique ON public.medication_logs(medication_id, log_date);

-- 8. 오늘 한 줄 컨디션 메모
CREATE TABLE IF NOT EXISTS public.daily_notes (
  id TEXT PRIMARY KEY, -- `${cat_id}_${log_date}`
  cat_id TEXT NOT NULL REFERENCES public.cats(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,
  mood_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  note TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. 건강검진 기록 (친절한 항목별 신호등 + 의사 소견 + 선택적 수치)
CREATE TABLE IF NOT EXISTS public.checkups (
  id TEXT PRIMARY KEY,
  cat_id TEXT NOT NULL REFERENCES public.cats(id) ON DELETE CASCADE,
  title TEXT DEFAULT '',
  checkup_date TEXT NOT NULL,
  clinic_name TEXT NOT NULL DEFAULT '',
  weight_kg NUMERIC(4,2),
  overall_status TEXT NOT NULL DEFAULT 'good', -- good | watch | alert
  vet_summary TEXT DEFAULT '',
  home_care_tip TEXT DEFAULT '',
  next_checkup_date TEXT DEFAULT '',
  categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  lab_values JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_sample BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.checkups ADD COLUMN IF NOT EXISTS title TEXT DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_checkups_cat_date ON public.checkups(cat_id, checkup_date DESC);

-- 10. 건강검진 첨부 파일 (원본 PDF · 사진→PDF 변환본 · 결과지 사진)
CREATE TABLE IF NOT EXISTS public.checkup_files (
  id TEXT PRIMARY KEY,
  checkup_id TEXT NOT NULL REFERENCES public.checkups(id) ON DELETE CASCADE,
  cat_id TEXT NOT NULL REFERENCES public.cats(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_checkup_files_checkup ON public.checkup_files(checkup_id);

-- 11. 치아 · 잇몸 사진 기록
CREATE TABLE IF NOT EXISTS public.dental_photos (
  id TEXT PRIMARY KEY,
  cat_id TEXT NOT NULL REFERENCES public.cats(id) ON DELETE CASCADE,
  photo_date TEXT NOT NULL,
  area_tag TEXT NOT NULL DEFAULT '전체',
  status_tag TEXT NOT NULL DEFAULT 'good', -- good | watch | alert | brushed
  memo TEXT DEFAULT '',
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_dental_photos_cat_date ON public.dental_photos(cat_id, photo_date DESC);

-- ============================================================
-- 12. 파일 저장소 버킷 생성 (검진 PDF · 치아 사진 · 약 사진용, 1GB 무료)
-- ============================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('pet-records', 'pet-records', true, 20971520)
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 20971520;

-- ============================================================
-- 13. RLS (Row Level Security) 정책 — 가족 웹앱 바로 동작하도록 구성
-- ============================================================
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.water_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medication_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkup_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dental_photos ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'app_settings', 'cats', 'water_logs', 'food_items', 'meal_logs',
    'medications', 'medication_logs', 'daily_notes', 'checkups', 'checkup_files', 'dental_photos'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "family_full_access_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "family_full_access_%s" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "pet_records_public_read" ON storage.objects;
CREATE POLICY "pet_records_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'pet-records');

DROP POLICY IF EXISTS "pet_records_public_insert" ON storage.objects;
CREATE POLICY "pet_records_public_insert" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'pet-records');

DROP POLICY IF EXISTS "pet_records_public_update" ON storage.objects;
CREATE POLICY "pet_records_public_update" ON storage.objects
  FOR UPDATE TO anon, authenticated
  USING (bucket_id = 'pet-records');

DROP POLICY IF EXISTS "pet_records_public_delete" ON storage.objects;
CREATE POLICY "pet_records_public_delete" ON storage.objects
  FOR DELETE TO anon, authenticated
  USING (bucket_id = 'pet-records');
