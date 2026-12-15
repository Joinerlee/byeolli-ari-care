import type {
  AppDataBundle,
  AppSettings,
  AppetiteLevel,
  CatId,
  CatProfile,
  CheckupFile,
  DailyNote,
  DentalPhoto,
  FoodCategory,
  FoodItem,
  HealthCheckup,
  MealLog,
  Medication,
  MedicationLog,
  WaterLog,
} from '../types';
import { prepareFileForUpload, sanitizeStorageFileName } from './imageUtils';
import { deleteLocalBlob, loadLocalBlobUrl, saveLocalBlob } from './localBlobDb';
import { createDefaultFoodItems, createInitialSeedData } from './seedData';
import { isCloudConfigured, STORAGE_BUCKET, supabase } from './supabaseClient';

const LOCAL_STORAGE_KEY = 'byeolli_ari_care_data_v1';

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function readLocalBundle(): AppDataBundle {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seed = createInitialSeedData();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppDataBundle>;
    const seed = createInitialSeedData();
    // Migrate older saved local data gracefully without losing records
    const merged: AppDataBundle = {
      settings: parsed.settings || seed.settings,
      cats: parsed.cats && parsed.cats.length > 0 ? parsed.cats : seed.cats,
      waterLogs: Array.isArray(parsed.waterLogs) ? parsed.waterLogs : [],
      foodItems: Array.isArray(parsed.foodItems)
        ? parsed.foodItems
        : createDefaultFoodItems(),
      mealLogs: Array.isArray(parsed.mealLogs) ? parsed.mealLogs : [],
      medications: Array.isArray(parsed.medications) ? parsed.medications : seed.medications,
      medicationLogs: Array.isArray(parsed.medicationLogs) ? parsed.medicationLogs : [],
      dailyNotes: Array.isArray(parsed.dailyNotes) ? parsed.dailyNotes : [],
      checkups: Array.isArray(parsed.checkups) ? parsed.checkups : seed.checkups,
      dentalPhotos: Array.isArray(parsed.dentalPhotos) ? parsed.dentalPhotos : [],
    };
    return merged;
  } catch {
    return createInitialSeedData();
  }
}

function writeLocalBundle(bundle: AppDataBundle): void {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(bundle));
}

async function hydrateLocalBlobs(bundle: AppDataBundle): Promise<AppDataBundle> {
  const checkups = await Promise.all(
    bundle.checkups.map(async (c) => {
      if (!c.files || c.files.length === 0) return c;
      const hydratedFiles = await Promise.all(
        c.files.map(async (f) => {
          if (f.storage_path.startsWith('local:')) {
            const url = await loadLocalBlobUrl(f.storage_path);
            return { ...f, public_url: url || f.public_url };
          }
          return f;
        })
      );
      return { ...c, files: hydratedFiles };
    })
  );

  const dentalPhotos = await Promise.all(
    bundle.dentalPhotos.map(async (p) => {
      if (p.storage_path.startsWith('local:')) {
        const url = await loadLocalBlobUrl(p.storage_path);
        return { ...p, public_url: url || p.public_url };
      }
      return p;
    })
  );

  const medications = await Promise.all(
    bundle.medications.map(async (m) => {
      if (m.photo_storage_path && m.photo_storage_path.startsWith('local:')) {
        const url = await loadLocalBlobUrl(m.photo_storage_path);
        return { ...m, photo_url: url || m.photo_url };
      }
      return m;
    })
  );

  return { ...bundle, checkups, dentalPhotos, medications };
}

export async function loadAllData(): Promise<AppDataBundle> {
  if (!isCloudConfigured || !supabase) {
    return hydrateLocalBlobs(readLocalBundle());
  }

  const [
    settingsRes,
    catsRes,
    waterRes,
    foodsRes,
    mealsRes,
    medsRes,
    medLogsRes,
    notesRes,
    checkupsRes,
    filesRes,
    dentalRes,
  ] = await Promise.all([
    supabase.from('app_settings').select('*').eq('id', 'default').maybeSingle(),
    supabase.from('cats').select('*').order('id', { ascending: false }),
    supabase.from('water_logs').select('*').order('logged_at', { ascending: false }).limit(600),
    supabase.from('food_items').select('*').order('sort_order', { ascending: true }),
    supabase.from('meal_logs').select('*').order('logged_at', { ascending: false }).limit(600),
    supabase.from('medications').select('*').order('sort_order', { ascending: true }),
    supabase.from('medication_logs').select('*').order('taken_at', { ascending: false }).limit(600),
    supabase.from('daily_notes').select('*').order('log_date', { ascending: false }).limit(200),
    supabase.from('checkups').select('*').order('checkup_date', { ascending: false }),
    supabase.from('checkup_files').select('*').order('uploaded_at', { ascending: false }),
    supabase.from('dental_photos').select('*').order('photo_date', { ascending: false }),
  ]);

  const firstError =
    settingsRes.error ||
    catsRes.error ||
    waterRes.error ||
    medsRes.error ||
    medLogsRes.error ||
    notesRes.error ||
    checkupsRes.error ||
    filesRes.error ||
    dentalRes.error;

  if (firstError) {
    throw new Error(`Supabase 불러오기 오류: ${firstError.message}`);
  }

  const seed = createInitialSeedData();
  const filesByCheckup = new Map<string, CheckupFile[]>();
  for (const f of (filesRes.data || []) as CheckupFile[]) {
    const arr = filesByCheckup.get(f.checkup_id) || [];
    arr.push(f);
    filesByCheckup.set(f.checkup_id, arr);
  }

  const catsRaw = (catsRes.data || []) as CatProfile[];
  const cats = (catsRaw.length > 0 ? catsRaw : seed.cats).sort((a, b) =>
    a.id === 'byeolli' ? -1 : b.id === 'byeolli' ? 1 : 0
  );

  const checkups = ((checkupsRes.data || []) as HealthCheckup[]).map((c) => ({
    ...c,
    categories: Array.isArray(c.categories) ? c.categories : [],
    lab_values: Array.isArray(c.lab_values) ? c.lab_values : [],
    files: filesByCheckup.get(c.id) || [],
  }));

  const cloudFoods = (!foodsRes.error ? (foodsRes.data as FoodItem[]) : null) || [];
  const cloudMeals = (!mealsRes.error ? (mealsRes.data as MealLog[]) : null) || [];

  return {
    settings: (settingsRes.data as AppSettings | null) || seed.settings,
    cats,
    waterLogs: (waterRes.data || []) as WaterLog[],
    foodItems: cloudFoods.length > 0 ? cloudFoods : createDefaultFoodItems(),
    mealLogs: cloudMeals,
    medications: (medsRes.data || []) as Medication[],
    medicationLogs: (medLogsRes.data || []) as MedicationLog[],
    dailyNotes: ((notesRes.data || []) as DailyNote[]).map((n) => ({
      ...n,
      mood_tags: Array.isArray(n.mood_tags) ? n.mood_tags : [],
    })),
    checkups,
    dentalPhotos: (dentalRes.data || []) as DentalPhoto[],
  };
}

export async function updateAppSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const updated: AppSettings = {
    id: 'default',
    family_pin: patch.family_pin || '1004',
    allow_emergency_without_pin: patch.allow_emergency_without_pin ?? true,
    updated_at: new Date().toISOString(),
  };

  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    bundle.settings = { ...bundle.settings, ...patch };
    writeLocalBundle(bundle);
    return bundle.settings;
  }

  const { data, error } = await supabase
    .from('app_settings')
    .upsert({ id: 'default', ...patch, updated_at: new Date().toISOString() })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return (data as AppSettings) || updated;
}

export async function updateCatProfile(cat: CatProfile): Promise<CatProfile> {
  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    bundle.cats = bundle.cats.map((c) => (c.id === cat.id ? cat : c));
    writeLocalBundle(bundle);
    return cat;
  }

  const { error } = await supabase
    .from('cats')
    .upsert({ ...cat, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  return cat;
}

export async function addWaterLog(
  catId: CatId,
  logDate: string,
  note = ''
): Promise<WaterLog> {
  const entry: WaterLog = {
    id: uid('water'),
    cat_id: catId,
    log_date: logDate,
    logged_at: new Date().toISOString(),
    note,
  };

  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    bundle.waterLogs = [entry, ...bundle.waterLogs];
    writeLocalBundle(bundle);
    return entry;
  }

  const { error } = await supabase.from('water_logs').insert(entry);
  if (error) throw new Error(error.message);
  return entry;
}

export async function deleteWaterLog(id: string): Promise<void> {
  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    bundle.waterLogs = bundle.waterLogs.filter((w) => w.id !== id);
    writeLocalBundle(bundle);
    return;
  }
  const { error } = await supabase.from('water_logs').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ---------- Food Menu & Daily Meal Logs ----------

export async function saveFoodItem(
  food: Omit<FoodItem, 'id'> & { id?: string }
): Promise<FoodItem> {
  const item: FoodItem = {
    ...food,
    id: food.id || uid('food'),
  };

  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    const exists = bundle.foodItems.some((f) => f.id === item.id);
    bundle.foodItems = exists
      ? bundle.foodItems.map((f) => (f.id === item.id ? item : f))
      : [...bundle.foodItems, item];
    writeLocalBundle(bundle);
    return item;
  }

  const { error } = await supabase.from('food_items').upsert(item);
  if (error) throw new Error(error.message);
  return item;
}

export async function deleteFoodItem(id: string): Promise<void> {
  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    bundle.foodItems = bundle.foodItems.filter((f) => f.id !== id);
    writeLocalBundle(bundle);
    return;
  }
  const { error } = await supabase.from('food_items').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function addMealLog(input: {
  cat_id: CatId;
  log_date: string;
  food_name: string;
  category: FoodCategory;
  amount_label: string;
  appetite: AppetiteLevel;
  note?: string;
}): Promise<MealLog> {
  const entry: MealLog = {
    id: uid('meal'),
    cat_id: input.cat_id,
    log_date: input.log_date,
    logged_at: new Date().toISOString(),
    food_name: input.food_name,
    category: input.category,
    amount_label: input.amount_label,
    appetite: input.appetite,
    note: input.note || '',
  };

  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    bundle.mealLogs = [entry, ...bundle.mealLogs];
    writeLocalBundle(bundle);
    return entry;
  }

  const { error } = await supabase.from('meal_logs').insert(entry);
  if (error) throw new Error(error.message);
  return entry;
}

export async function deleteMealLog(id: string): Promise<void> {
  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    bundle.mealLogs = bundle.mealLogs.filter((m) => m.id !== id);
    writeLocalBundle(bundle);
    return;
  }
  const { error } = await supabase.from('meal_logs').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ---------- File Upload Helper ----------

async function uploadSingleFile(
  folder: string,
  rawFile: File
): Promise<{ storagePath: string; publicUrl: string; finalSize: number; finalType: string }> {
  const prepared = await prepareFileForUpload(rawFile);

  if (!isCloudConfigured || !supabase) {
    const storagePath = `local:${folder}/${sanitizeStorageFileName(prepared.name)}`;
    const publicUrl = await saveLocalBlob(storagePath, prepared);
    return {
      storagePath,
      publicUrl,
      finalSize: prepared.size,
      finalType: prepared.type || 'application/octet-stream',
    };
  }

  const storagePath = `${folder}/${sanitizeStorageFileName(prepared.name)}`;
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, prepared, {
      contentType: prepared.type || 'application/octet-stream',
      upsert: false,
    });
  if (error) throw new Error(`파일 업로드 오류: ${error.message}`);

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
  return {
    storagePath,
    publicUrl: data.publicUrl,
    finalSize: prepared.size,
    finalType: prepared.type || 'application/octet-stream',
  };
}

// ---------- Medications (with Pill Appearance, Imprint & Optional Photo) ----------

export async function saveMedication(
  med: Omit<Medication, 'id'> & { id?: string },
  photoFile?: File | null
): Promise<Medication> {
  let photoUrl = med.photo_url || '';
  let photoStoragePath = med.photo_storage_path || '';

  if (photoFile) {
    const up = await uploadSingleFile(`meds/${med.cat_id}`, photoFile);
    photoUrl = up.publicUrl;
    photoStoragePath = up.storagePath;
  }

  const item: Medication = {
    ...med,
    id: med.id || uid('med'),
    photo_url: photoUrl,
    photo_storage_path: photoStoragePath,
  };

  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    const exists = bundle.medications.some((m) => m.id === item.id);
    bundle.medications = exists
      ? bundle.medications.map((m) => (m.id === item.id ? item : m))
      : [...bundle.medications, item];
    writeLocalBundle(bundle);
    return item;
  }

  const { error } = await supabase.from('medications').upsert(item);
  if (error) throw new Error(error.message);
  return item;
}

export async function deleteMedication(med: Medication): Promise<void> {
  if (!isCloudConfigured || !supabase) {
    if (med.photo_storage_path?.startsWith('local:')) {
      await deleteLocalBlob(med.photo_storage_path);
    }
    const bundle = readLocalBundle();
    bundle.medications = bundle.medications.filter((m) => m.id !== med.id);
    bundle.medicationLogs = bundle.medicationLogs.filter((l) => l.medication_id !== med.id);
    writeLocalBundle(bundle);
    return;
  }
  if (med.photo_storage_path && !med.photo_storage_path.startsWith('local:')) {
    await supabase.storage.from(STORAGE_BUCKET).remove([med.photo_storage_path]);
  }
  const { error } = await supabase.from('medications').delete().eq('id', med.id);
  if (error) throw new Error(error.message);
}

export async function toggleMedicationLog(
  catId: CatId,
  medicationId: string,
  logDate: string,
  existingLog?: MedicationLog,
  checkerLabel = '가족'
): Promise<MedicationLog | null> {
  if (existingLog) {
    if (!isCloudConfigured || !supabase) {
      const bundle = readLocalBundle();
      bundle.medicationLogs = bundle.medicationLogs.filter((l) => l.id !== existingLog.id);
      writeLocalBundle(bundle);
      return null;
    }
    const { error } = await supabase.from('medication_logs').delete().eq('id', existingLog.id);
    if (error) throw new Error(error.message);
    return null;
  }

  const log: MedicationLog = {
    id: uid('medlog'),
    cat_id: catId,
    medication_id: medicationId,
    log_date: logDate,
    taken_at: new Date().toISOString(),
    checker_label: checkerLabel,
  };

  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    bundle.medicationLogs = [log, ...bundle.medicationLogs];
    writeLocalBundle(bundle);
    return log;
  }

  const { error } = await supabase.from('medication_logs').insert(log);
  if (error) throw new Error(error.message);
  return log;
}

export async function saveDailyNote(
  catId: CatId,
  logDate: string,
  moodTags: string[],
  note: string
): Promise<DailyNote> {
  const item: DailyNote = {
    id: `${catId}_${logDate}`,
    cat_id: catId,
    log_date: logDate,
    mood_tags: moodTags,
    note,
    updated_at: new Date().toISOString(),
  };

  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    const exists = bundle.dailyNotes.some((n) => n.id === item.id);
    bundle.dailyNotes = exists
      ? bundle.dailyNotes.map((n) => (n.id === item.id ? item : n))
      : [item, ...bundle.dailyNotes];
    writeLocalBundle(bundle);
    return item;
  }

  const { error } = await supabase.from('daily_notes').upsert(item);
  if (error) throw new Error(error.message);
  return item;
}

export async function createOrUpdateCheckup(
  input: Omit<HealthCheckup, 'id' | 'created_at' | 'files'> & { id?: string },
  newFiles: File[]
): Promise<HealthCheckup> {
  const checkupId = input.id || uid('checkup');
  const now = new Date().toISOString();

  const row = {
    id: checkupId,
    cat_id: input.cat_id,
    title: input.title || '',
    checkup_date: input.checkup_date,
    clinic_name: input.clinic_name,
    weight_kg: input.weight_kg,
    overall_status: input.overall_status,
    vet_summary: input.vet_summary,
    home_care_tip: input.home_care_tip,
    next_checkup_date: input.next_checkup_date,
    categories: input.categories,
    lab_values: input.lab_values,
    is_sample: false,
    created_at: now,
  };

  if (!isCloudConfigured || !supabase) {
    const uploadedFiles: CheckupFile[] = [];
    for (const f of newFiles) {
      const up = await uploadSingleFile(`checkups/${input.cat_id}`, f);
      uploadedFiles.push({
        id: uid('file'),
        checkup_id: checkupId,
        cat_id: input.cat_id,
        file_name: f.name,
        file_type: up.finalType,
        file_size: up.finalSize,
        storage_path: up.storagePath,
        public_url: up.publicUrl,
        uploaded_at: now,
      });
    }

    const bundle = readLocalBundle();
    const existing = bundle.checkups.find((c) => c.id === checkupId);
    const merged: HealthCheckup = {
      ...row,
      files: [...uploadedFiles, ...(existing?.files || [])],
    };
    bundle.checkups = existing
      ? bundle.checkups.map((c) => (c.id === checkupId ? merged : c))
      : [merged, ...bundle.checkups];
    if (input.weight_kg) {
      bundle.cats = bundle.cats.map((c) =>
        c.id === input.cat_id ? { ...c, weight_kg: input.weight_kg } : c
      );
    }
    writeLocalBundle(bundle);
    return merged;
  }

  const { error: upsertErr } = await supabase.from('checkups').upsert(row);
  if (upsertErr) throw new Error(upsertErr.message);

  const uploadedFiles: CheckupFile[] = [];
  for (const f of newFiles) {
    const up = await uploadSingleFile(`checkups/${input.cat_id}`, f);
    const fileRow: CheckupFile = {
      id: uid('file'),
      checkup_id: checkupId,
      cat_id: input.cat_id,
      file_name: f.name,
      file_type: up.finalType,
      file_size: up.finalSize,
      storage_path: up.storagePath,
      public_url: up.publicUrl,
      uploaded_at: now,
    };
    const { error: fileErr } = await supabase.from('checkup_files').insert(fileRow);
    if (fileErr) throw new Error(fileErr.message);
    uploadedFiles.push(fileRow);
  }

  if (input.weight_kg) {
    await supabase
      .from('cats')
      .update({ weight_kg: input.weight_kg, updated_at: now })
      .eq('id', input.cat_id);
  }

  return { ...row, files: uploadedFiles };
}

export async function addFilesToCheckup(
  checkupId: string,
  catId: CatId,
  files: File[]
): Promise<CheckupFile[]> {
  const now = new Date().toISOString();
  const created: CheckupFile[] = [];

  for (const f of files) {
    const up = await uploadSingleFile(`checkups/${catId}`, f);
    const fileRow: CheckupFile = {
      id: uid('file'),
      checkup_id: checkupId,
      cat_id: catId,
      file_name: f.name,
      file_type: up.finalType,
      file_size: up.finalSize,
      storage_path: up.storagePath,
      public_url: up.publicUrl,
      uploaded_at: now,
    };
    if (!isCloudConfigured || !supabase) {
      const bundle = readLocalBundle();
      bundle.checkups = bundle.checkups.map((c) =>
        c.id === checkupId ? { ...c, files: [fileRow, ...(c.files || [])] } : c
      );
      writeLocalBundle(bundle);
    } else {
      const { error } = await supabase.from('checkup_files').insert(fileRow);
      if (error) throw new Error(error.message);
    }
    created.push(fileRow);
  }
  return created;
}

export async function deleteCheckup(checkup: HealthCheckup): Promise<void> {
  const files = checkup.files || [];
  if (!isCloudConfigured || !supabase) {
    for (const f of files) {
      if (f.storage_path.startsWith('local:')) {
        await deleteLocalBlob(f.storage_path);
      }
    }
    const bundle = readLocalBundle();
    bundle.checkups = bundle.checkups.filter((c) => c.id !== checkup.id);
    writeLocalBundle(bundle);
    return;
  }

  const paths = files.map((f) => f.storage_path).filter((p) => p && !p.startsWith('local:'));
  if (paths.length > 0) {
    await supabase.storage.from(STORAGE_BUCKET).remove(paths);
  }
  const { error } = await supabase.from('checkups').delete().eq('id', checkup.id);
  if (error) throw new Error(error.message);
}

export async function deleteCheckupFile(file: CheckupFile): Promise<void> {
  if (!isCloudConfigured || !supabase) {
    if (file.storage_path.startsWith('local:')) {
      await deleteLocalBlob(file.storage_path);
    }
    const bundle = readLocalBundle();
    bundle.checkups = bundle.checkups.map((c) =>
      c.id === file.checkup_id
        ? { ...c, files: (c.files || []).filter((f) => f.id !== file.id) }
        : c
    );
    writeLocalBundle(bundle);
    return;
  }

  if (file.storage_path && !file.storage_path.startsWith('local:')) {
    await supabase.storage.from(STORAGE_BUCKET).remove([file.storage_path]);
  }
  const { error } = await supabase.from('checkup_files').delete().eq('id', file.id);
  if (error) throw new Error(error.message);
}

export async function addDentalPhoto(
  catId: CatId,
  file: File,
  meta: {
    photo_date: string;
    area_tag: DentalPhoto['area_tag'];
    status_tag: DentalPhoto['status_tag'];
    memo: string;
  }
): Promise<DentalPhoto> {
  const up = await uploadSingleFile(`dental/${catId}`, file);
  const item: DentalPhoto = {
    id: uid('dental'),
    cat_id: catId,
    photo_date: meta.photo_date,
    area_tag: meta.area_tag,
    status_tag: meta.status_tag,
    memo: meta.memo,
    storage_path: up.storagePath,
    public_url: up.publicUrl,
    created_at: new Date().toISOString(),
  };

  if (!isCloudConfigured || !supabase) {
    const bundle = readLocalBundle();
    bundle.dentalPhotos = [item, ...bundle.dentalPhotos];
    writeLocalBundle(bundle);
    return item;
  }

  const { error } = await supabase.from('dental_photos').insert(item);
  if (error) throw new Error(error.message);
  return item;
}

export async function deleteDentalPhoto(photo: DentalPhoto): Promise<void> {
  if (!isCloudConfigured || !supabase) {
    if (photo.storage_path.startsWith('local:')) {
      await deleteLocalBlob(photo.storage_path);
    }
    const bundle = readLocalBundle();
    bundle.dentalPhotos = bundle.dentalPhotos.filter((p) => p.id !== photo.id);
    writeLocalBundle(bundle);
    return;
  }

  if (photo.storage_path && !photo.storage_path.startsWith('local:')) {
    await supabase.storage.from(STORAGE_BUCKET).remove([photo.storage_path]);
  }
  const { error } = await supabase.from('dental_photos').delete().eq('id', photo.id);
  if (error) throw new Error(error.message);
}

export function exportBackupJson(bundle: AppDataBundle): void {
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `별리아리_건강수첩_백업_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
