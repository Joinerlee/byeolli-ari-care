export type CatId = 'byeolli' | 'ari';

export type HealthStatus = 'good' | 'watch' | 'alert';

export type DentalStatus = 'good' | 'watch' | 'alert' | 'brushed';

export type CheckupCategoryKey =
  | 'kidney'
  | 'liver'
  | 'glucose'
  | 'blood'
  | 'dental'
  | 'general';

export interface AppSettings {
  id: string;
  family_pin: string;
  allow_emergency_without_pin: boolean;
  updated_at?: string;
}

export interface CatProfile {
  id: CatId;
  name: string;
  coat_type: string;
  avatar_key: 'byeolli' | 'ari';
  theme_key: 'cheese' | 'tuxedo';
  birthday: string; // YYYY-MM-DD or ''
  adoption_date: string;
  gender: string;
  neutered: boolean;
  weight_kg: number | null;
  blood_type: string;
  microchip_no: string;
  allergies: string;
  chronic_conditions: string;
  primary_vet_name: string;
  primary_vet_phone: string;
  notes: string;
  water_goal_times: number;
}

export interface WaterLog {
  id: string;
  cat_id: CatId;
  log_date: string; // YYYY-MM-DD
  logged_at: string; // ISO string
  note?: string;
}

export interface Medication {
  id: string;
  cat_id: CatId;
  name: string;
  dosage: string;
  time_of_day: '아침' | '점심' | '저녁' | '수시';
  active: boolean;
  sort_order: number;
}

export interface MedicationLog {
  id: string;
  cat_id: CatId;
  medication_id: string;
  log_date: string; // YYYY-MM-DD
  taken_at: string; // ISO string
  checker_label?: string;
}

export interface DailyNote {
  id: string;
  cat_id: CatId;
  log_date: string;
  mood_tags: string[];
  note: string;
  updated_at: string;
}

export interface CheckupCategoryItem {
  key: CheckupCategoryKey;
  status: HealthStatus;
  comment: string;
}

export interface LabMarkerValue {
  code: string;
  value: number;
}

export interface CheckupFile {
  id: string;
  checkup_id: string;
  cat_id: CatId;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  public_url: string;
  uploaded_at: string;
}

export interface HealthCheckup {
  id: string;
  cat_id: CatId;
  checkup_date: string; // YYYY-MM-DD
  clinic_name: string;
  weight_kg: number | null;
  overall_status: HealthStatus;
  vet_summary: string;
  home_care_tip: string;
  next_checkup_date: string;
  categories: CheckupCategoryItem[];
  lab_values: LabMarkerValue[];
  is_sample?: boolean;
  created_at: string;
  files?: CheckupFile[];
}

export interface DentalPhoto {
  id: string;
  cat_id: CatId;
  photo_date: string; // YYYY-MM-DD
  area_tag: '전체' | '왼쪽 어금니' | '오른쪽 어금니' | '앞니·송곳니' | '잇몸';
  status_tag: DentalStatus;
  memo: string;
  storage_path: string;
  public_url: string;
  created_at: string;
}

export interface AppDataBundle {
  settings: AppSettings;
  cats: CatProfile[];
  waterLogs: WaterLog[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
  dailyNotes: DailyNote[];
  checkups: HealthCheckup[];
  dentalPhotos: DentalPhoto[];
}
