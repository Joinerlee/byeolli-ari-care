import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  Droplets,
  HeartPulse,
  RefreshCw,
  Stethoscope,
  Type,
  UserRound,
} from 'lucide-react';
import type {
  AppDataBundle,
  AppSettings,
  AppetiteLevel,
  CatId,
  CatProfile,
  CheckupFile,
  DentalPhoto,
  FoodCategory,
  FoodItem,
  HealthCheckup,
  Medication,
  MedicationLog,
} from './types';
import { getTodayKST } from './lib/healthGuide';
import * as store from './lib/storage';
import { PinLockScreen } from './components/PinLockScreen';
import { TodayTab } from './components/TodayTab';
import { CheckupsTab } from './components/CheckupsTab';
import { DentalTab } from './components/DentalTab';
import { ProfileSettingsTab } from './components/ProfileSettingsTab';
import { EmergencyPassportModal } from './components/EmergencyPassportModal';

type TabKey = 'today' | 'checkups' | 'dental' | 'profile';

const PIN_UNLOCK_STORAGE_KEY = 'byeolli_ari_unlocked_pin_v1';
const LARGE_FONT_STORAGE_KEY = 'byeolli_ari_large_font_v1';

export default function App() {
  const [bundle, setBundle] = useState<AppDataBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState('');
  const [toast, setToast] = useState('');

  const [activeCatId, setActiveCatId] = useState<CatId>('byeolli');
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  const [unlocked, setUnlocked] = useState<boolean>(false);
  const [largeFont, setLargeFont] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LARGE_FONT_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2400);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('font-large', largeFont);
    try {
      localStorage.setItem(LARGE_FONT_STORAGE_KEY, String(largeFont));
    } catch {
      // ignore
    }
  }, [largeFont]);

  const refreshData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setErrorBanner('');
    try {
      const data = await store.loadAllData();
      setBundle(data);

      try {
        const savedPin = localStorage.getItem(PIN_UNLOCK_STORAGE_KEY);
        if (savedPin && savedPin === data.settings.family_pin) {
          setUnlocked(true);
        }
      } catch {
        // ignore
      }

      const params = new URLSearchParams(window.location.search);
      if (
        params.get('mode') === 'emergency' &&
        data.settings.allow_emergency_without_pin
      ) {
        setEmergencyOpen(true);
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : '데이터를 불러오는 중 문제가 생겼어요.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const handleUnlock = () => {
    if (!bundle) return;
    setUnlocked(true);
    try {
      localStorage.setItem(PIN_UNLOCK_STORAGE_KEY, bundle.settings.family_pin);
    } catch {
      // ignore
    }
  };

  const handleLockNow = () => {
    setUnlocked(false);
    try {
      localStorage.removeItem(PIN_UNLOCK_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  if (loading && !bundle) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center px-6 text-center">
        <img
          src="./images/cats-together.jpg"
          alt="별리와 아리"
          className="w-28 h-28 rounded-3xl object-cover shadow-sm border-2 border-[#EFE6DA] mb-4"
        />
        <p className="text-xl font-extrabold text-[#1F1D1A]">
          별리 · 아리 건강수첩 여는 중...
        </p>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center px-6 text-center">
        <p className="text-lg font-extrabold text-[#B52828] mb-3">
          {errorBanner || '수첩을 열지 못했어요.'}
        </p>
        <button
          type="button"
          onClick={() => refreshData()}
          className="px-6 py-3 rounded-2xl bg-[#1F1D1A] text-white font-bold cursor-pointer"
        >
          다시 불러오기
        </button>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <>
        <PinLockScreen
          expectedPin={bundle.settings.family_pin}
          allowEmergencyWithoutPin={bundle.settings.allow_emergency_without_pin}
          onUnlock={handleUnlock}
          onOpenEmergency={() => setEmergencyOpen(true)}
        />
        {emergencyOpen && (
          <EmergencyPassportModal
            cats={bundle.cats}
            initialCatId={activeCatId}
            waterLogs={bundle.waterLogs}
            foodItems={bundle.foodItems}
            mealLogs={bundle.mealLogs}
            medications={bundle.medications}
            medicationLogs={bundle.medicationLogs}
            checkups={bundle.checkups}
            onClose={() => setEmergencyOpen(false)}
          />
        )}
      </>
    );
  }

  const activeCat =
    bundle.cats.find((c) => c.id === activeCatId) || bundle.cats[0];
  const today = getTodayKST();

  // Water handlers
  const handleAddWater = async (note = '') => {
    const created = await store.addWaterLog(activeCat.id, today, note);
    setBundle((prev) =>
      prev ? { ...prev, waterLogs: [created, ...prev.waterLogs] } : prev
    );
    showToast(`💧 ${activeCat.name} 물 마시기 +1 기록했어요!`);
  };

  const handleDeleteWater = async (id: string) => {
    await store.deleteWaterLog(id);
    setBundle((prev) =>
      prev
        ? { ...prev, waterLogs: prev.waterLogs.filter((w) => w.id !== id) }
        : prev
    );
  };

  // Food & Meal handlers
  const handleAddMeal = async (input: {
    food_name: string;
    category: FoodCategory;
    amount_label: string;
    appetite: AppetiteLevel;
    note?: string;
  }) => {
    const created = await store.addMealLog({
      ...input,
      cat_id: activeCat.id,
      log_date: today,
    });
    setBundle((prev) =>
      prev ? { ...prev, mealLogs: [created, ...prev.mealLogs] } : prev
    );
    showToast(`🍽️ ${input.food_name} (${input.amount_label}) 기록했어요!`);
  };

  const handleDeleteMeal = async (id: string) => {
    await store.deleteMealLog(id);
    setBundle((prev) =>
      prev
        ? { ...prev, mealLogs: prev.mealLogs.filter((m) => m.id !== id) }
        : prev
    );
  };

  const handleSaveFoodItem = async (
    food: Omit<FoodItem, 'id'> & { id?: string }
  ) => {
    const saved = await store.saveFoodItem(food);
    setBundle((prev) => {
      if (!prev) return prev;
      const exists = prev.foodItems.some((f) => f.id === saved.id);
      return {
        ...prev,
        foodItems: exists
          ? prev.foodItems.map((f) => (f.id === saved.id ? saved : f))
          : [...prev.foodItems, saved],
      };
    });
    showToast(`🍽️ '${saved.name}' 메뉴에 등록했어요!`);
  };

  const handleDeleteFoodItem = async (id: string) => {
    await store.deleteFoodItem(id);
    setBundle((prev) =>
      prev
        ? { ...prev, foodItems: prev.foodItems.filter((f) => f.id !== id) }
        : prev
    );
  };

  // Medication handlers
  const handleToggleMed = async (med: Medication, existing?: MedicationLog) => {
    const result = await store.toggleMedicationLog(
      activeCat.id,
      med.id,
      today,
      existing
    );
    setBundle((prev) => {
      if (!prev) return prev;
      if (existing) {
        return {
          ...prev,
          medicationLogs: prev.medicationLogs.filter((l) => l.id !== existing.id),
        };
      }
      return result
        ? { ...prev, medicationLogs: [result, ...prev.medicationLogs] }
        : prev;
    });
    if (!existing) {
      showToast(`💊 ${med.name} 복용 완료 체크!`);
    }
  };

  const handleSaveMed = async (
    med: Omit<Medication, 'id'> & { id?: string },
    photoFile?: File | null
  ) => {
    const saved = await store.saveMedication(med, photoFile);
    setBundle((prev) => {
      if (!prev) return prev;
      const exists = prev.medications.some((m) => m.id === saved.id);
      return {
        ...prev,
        medications: exists
          ? prev.medications.map((m) => (m.id === saved.id ? saved : m))
          : [...prev.medications, saved],
      };
    });
    showToast(`💊 '${saved.name}' 약 정보가 저장되었어요!`);
  };

  const handleDeleteMed = async (med: Medication) => {
    await store.deleteMedication(med);
    setBundle((prev) =>
      prev
        ? {
            ...prev,
            medications: prev.medications.filter((m) => m.id !== med.id),
            medicationLogs: prev.medicationLogs.filter((l) => l.medication_id !== med.id),
          }
        : prev
    );
  };

  const handleSaveDailyNote = async (moodTags: string[], note: string) => {
    const saved = await store.saveDailyNote(activeCat.id, today, moodTags, note);
    setBundle((prev) => {
      if (!prev) return prev;
      const exists = prev.dailyNotes.some((n) => n.id === saved.id);
      return {
        ...prev,
        dailyNotes: exists
          ? prev.dailyNotes.map((n) => (n.id === saved.id ? saved : n))
          : [saved, ...prev.dailyNotes],
      };
    });
  };

  const handleSaveCheckup = async (
    data: Omit<HealthCheckup, 'id' | 'created_at' | 'files'> & { id?: string },
    newFiles: File[]
  ) => {
    await store.createOrUpdateCheckup(data, newFiles);
    await refreshData(true);
    showToast('🩺 건강검진 기록과 PDF 파일이 저장되었어요!');
  };

  const handleAddCheckupFiles = async (checkupId: string, files: File[]) => {
    const added = await store.addFilesToCheckup(checkupId, activeCat.id, files);
    setBundle((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        checkups: prev.checkups.map((c) =>
          c.id === checkupId ? { ...c, files: [...added, ...(c.files || [])] } : c
        ),
      };
    });
    showToast(`📄 검진 파일 ${added.length}건이 저장되었어요!`);
  };

  const handleDeleteCheckup = async (checkup: HealthCheckup) => {
    await store.deleteCheckup(checkup);
    setBundle((prev) =>
      prev
        ? { ...prev, checkups: prev.checkups.filter((c) => c.id !== checkup.id) }
        : prev
    );
    showToast('검진 기록을 삭제했어요');
  };

  const handleDeleteCheckupFile = async (file: CheckupFile) => {
    await store.deleteCheckupFile(file);
    setBundle((prev) =>
      prev
        ? {
            ...prev,
            checkups: prev.checkups.map((c) =>
              c.id === file.checkup_id
                ? { ...c, files: (c.files || []).filter((f) => f.id !== file.id) }
                : c
            ),
          }
        : prev
    );
  };

  const handleAddDentalPhoto = async (
    file: File,
    meta: {
      photo_date: string;
      area_tag: DentalPhoto['area_tag'];
      status_tag: DentalPhoto['status_tag'];
      memo: string;
    }
  ) => {
    const created = await store.addDentalPhoto(activeCat.id, file, meta);
    setBundle((prev) =>
      prev ? { ...prev, dentalPhotos: [created, ...prev.dentalPhotos] } : prev
    );
    showToast('📸 치아 사진이 저장되었어요!');
  };

  const handleDeleteDentalPhoto = async (photo: DentalPhoto) => {
    await store.deleteDentalPhoto(photo);
    setBundle((prev) =>
      prev
        ? {
            ...prev,
            dentalPhotos: prev.dentalPhotos.filter((p) => p.id !== photo.id),
          }
        : prev
    );
    showToast('치아 사진을 삭제했어요');
  };

  const handleUpdateCat = async (updated: CatProfile) => {
    await store.updateCatProfile(updated);
    setBundle((prev) =>
      prev
        ? {
            ...prev,
            cats: prev.cats.map((c) => (c.id === updated.id ? updated : c)),
          }
        : prev
    );
    showToast(`✨ ${updated.name} 정보가 저장되었어요!`);
  };

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const next = await store.updateAppSettings(patch);
    setBundle((prev) =>
      prev ? { ...prev, settings: { ...prev.settings, ...next } } : prev
    );
    if (patch.family_pin) {
      try {
        localStorage.setItem(PIN_UNLOCK_STORAGE_KEY, patch.family_pin);
      } catch {
        // ignore
      }
    }
  };

  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'today', label: '오늘 기록', icon: <Droplets className="w-6 h-6" /> },
    { key: 'checkups', label: '건강검진', icon: <Stethoscope className="w-6 h-6" /> },
    { key: 'dental', label: '치아 사진', icon: <Camera className="w-6 h-6" /> },
    { key: 'profile', label: '병원·정보', icon: <UserRound className="w-6 h-6" /> },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-28">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#EAE1D5]">
        <div className="max-w-2xl mx-auto px-4 py-3 space-y-2.5">
          {/* Top Utility Bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="./images/cats-together.jpg"
                alt="별리 아리"
                className="w-8 h-8 rounded-xl object-cover border border-[#E6DACB] shrink-0"
              />
              <h1 className="text-base sm:text-lg font-extrabold text-[#1F1D1A] whitespace-nowrap">
                별리·아리 수첩
              </h1>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => refreshData(true)}
                aria-label="새로고침"
                title="가족 기록 새로고침"
                className="p-2 rounded-xl bg-white border border-[#E4DACB] text-[#575047] hover:bg-[#F3ECE2] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLargeFont((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs sm:text-sm font-extrabold flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
                  largeFont
                    ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                    : 'bg-white text-[#4A433B] border-[#E4DACB]'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                큰글씨
              </button>
              <button
                type="button"
                onClick={() => setEmergencyOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[#C93636] hover:bg-[#AD2B2B] text-white text-xs sm:text-sm font-extrabold flex items-center gap-1 shadow-xs transition cursor-pointer"
              >
                <HeartPulse className="w-4 h-4" />
                병원용
              </button>
            </div>
          </div>

          {/* Huge 2-Cat Switcher (별리 치즈냥 / 아리 검은 턱시도냥) */}
          <div className="grid grid-cols-2 gap-2.5">
            {bundle.cats.map((c) => {
              const selected = c.id === activeCat.id;
              const isCheese = c.theme_key === 'cheese';
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCatId(c.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border-2 transition cursor-pointer ${
                    selected
                      ? isCheese
                        ? 'bg-[#FFF3E6] border-[#E07A2F] shadow-xs'
                        : 'bg-[#EEF1F7] border-[#2D3548] shadow-xs'
                      : 'bg-white border-[#EAE1D5] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={c.avatar_key === 'byeolli' ? './images/byeolli.jpg' : './images/ari.jpg'}
                    alt={c.name}
                    className="w-10 h-10 rounded-xl object-cover shrink-0 border border-black/10"
                  />
                  <div className="text-left min-w-0">
                    <div className="text-base sm:text-lg font-extrabold text-[#1F1D1A] leading-tight">
                      {c.name}
                    </div>
                    <div className="text-xs font-bold text-[#6B6257] truncate">
                      {isCheese ? '치즈냥' : '턱시도냥'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto px-4 pt-4">
        {errorBanner && (
          <div className="mb-4 rounded-2xl bg-[#FDECEC] border border-[#F3BABA] px-4 py-3 text-sm font-bold text-[#B52828]">
            ⚠️ {errorBanner}
          </div>
        )}

        {activeTab === 'today' && (
          <TodayTab
            cat={activeCat}
            waterLogs={bundle.waterLogs}
            foodItems={bundle.foodItems}
            mealLogs={bundle.mealLogs}
            medications={bundle.medications}
            medicationLogs={bundle.medicationLogs}
            dailyNotes={bundle.dailyNotes}
            onAddWater={handleAddWater}
            onDeleteWater={handleDeleteWater}
            onAddMeal={handleAddMeal}
            onDeleteMeal={handleDeleteMeal}
            onSaveFoodItem={handleSaveFoodItem}
            onDeleteFoodItem={handleDeleteFoodItem}
            onToggleMed={handleToggleMed}
            onSaveMed={handleSaveMed}
            onDeleteMed={handleDeleteMed}
            onSaveDailyNote={handleSaveDailyNote}
            onGoToProfile={() => setActiveTab('profile')}
          />
        )}

        {activeTab === 'checkups' && (
          <CheckupsTab
            cat={activeCat}
            checkups={bundle.checkups}
            onSaveCheckup={handleSaveCheckup}
            onAddFiles={handleAddCheckupFiles}
            onDeleteCheckup={handleDeleteCheckup}
            onDeleteFile={handleDeleteCheckupFile}
            onOpenEmergency={() => setEmergencyOpen(true)}
          />
        )}

        {activeTab === 'dental' && (
          <DentalTab
            cat={activeCat}
            photos={bundle.dentalPhotos}
            onAddPhoto={handleAddDentalPhoto}
            onDeletePhoto={handleDeleteDentalPhoto}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileSettingsTab
            cat={activeCat}
            settings={bundle.settings}
            fullBundle={bundle}
            largeFont={largeFont}
            onToggleLargeFont={setLargeFont}
            onUpdateCat={handleUpdateCat}
            onUpdateSettings={handleUpdateSettings}
            onOpenEmergency={() => setEmergencyOpen(true)}
            onLockNow={handleLockNow}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 px-5 py-3 rounded-2xl bg-[#1F1D1A] text-white font-bold text-sm sm:text-base shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Parent-Friendly Large Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6DDD0] pb-safe">
        <div className="max-w-2xl mx-auto grid grid-cols-4 px-2 pt-2 pb-1">
          {tabs.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActiveTab(t.key);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center py-1.5 rounded-2xl gap-1 transition cursor-pointer ${
                  active
                    ? 'text-[#D96B1F] bg-[#FFF5EB]'
                    : 'text-[#6E6459] hover:text-[#1F1D1A]'
                }`}
              >
                {t.icon}
                <span className="text-xs sm:text-sm font-extrabold">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Emergency / Vet Passport Modal */}
      {emergencyOpen && (
        <EmergencyPassportModal
          cats={bundle.cats}
          initialCatId={activeCat.id}
          waterLogs={bundle.waterLogs}
          foodItems={bundle.foodItems}
          mealLogs={bundle.mealLogs}
          medications={bundle.medications}
          medicationLogs={bundle.medicationLogs}
          checkups={bundle.checkups}
          onClose={() => setEmergencyOpen(false)}
        />
      )}
    </div>
  );
}
