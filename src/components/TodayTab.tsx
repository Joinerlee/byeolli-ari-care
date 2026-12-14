import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Droplets,
  Image as ImageIcon,
  NotebookPen,
  Pencil,
  Pill,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppetiteLevel,
  CatProfile,
  DailyNote,
  FoodCategory,
  FoodItem,
  MealLog,
  Medication,
  MedicationLog,
  WaterLog,
} from '../types';
import {
  calculateCatAge,
  formatKoreanTime,
  formatShortDate,
  getRecentDatesKST,
  getTodayKST,
  getWaterEncouragement,
} from '../lib/healthGuide';
import { MealSection } from './MealSection';
import { MedicationFormModal } from './MedicationFormModal';
import { formatPillDescription, PillVisualBadge } from './PillVisualBadge';

interface TodayTabProps {
  cat: CatProfile;
  waterLogs: WaterLog[];
  foodItems: FoodItem[];
  mealLogs: MealLog[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
  dailyNotes: DailyNote[];
  onAddWater: (note?: string) => Promise<void>;
  onDeleteWater: (id: string) => Promise<void>;
  onAddMeal: (input: {
    food_name: string;
    category: FoodCategory;
    amount_label: string;
    appetite: AppetiteLevel;
    note?: string;
  }) => Promise<void>;
  onDeleteMeal: (id: string) => Promise<void>;
  onSaveFoodItem: (food: Omit<FoodItem, 'id'> & { id?: string }) => Promise<void>;
  onDeleteFoodItem: (id: string) => Promise<void>;
  onToggleMed: (med: Medication, existing?: MedicationLog) => Promise<void>;
  onSaveMed: (
    med: Omit<Medication, 'id'> & { id?: string },
    photoFile?: File | null
  ) => Promise<void>;
  onDeleteMed: (med: Medication) => Promise<void>;
  onSaveDailyNote: (moodTags: string[], note: string) => Promise<void>;
  onGoToProfile: () => void;
}

const WATER_QUICK_TAGS = ['물그릇', '분수대', '습식·국물'];
const MOOD_OPTIONS = [
  '밥 잘 먹어요 🍽️',
  '활기차요 🐾',
  '잘 잤어요 😴',
  '화장실 정상 🧻',
  '조금 늘어져요 💤',
  '구토·이상 있음 ⚠️',
];

export function TodayTab({
  cat,
  waterLogs,
  foodItems,
  mealLogs,
  medications,
  medicationLogs,
  dailyNotes,
  onAddWater,
  onDeleteWater,
  onAddMeal,
  onDeleteMeal,
  onSaveFoodItem,
  onDeleteFoodItem,
  onToggleMed,
  onSaveMed,
  onDeleteMed,
  onSaveDailyNote,
  onGoToProfile,
}: TodayTabProps) {
  const today = getTodayKST();
  const recent7Days = getRecentDatesKST(7);
  const ageInfo = calculateCatAge(cat.birthday);
  const isCheese = cat.theme_key === 'cheese';

  // Water state
  const [waterBusy, setWaterBusy] = useState(false);
  const todayWater = waterLogs
    .filter((w) => w.cat_id === cat.id && w.log_date === today)
    .sort((a, b) => b.logged_at.localeCompare(a.logged_at));

  const waterCount = todayWater.length;
  const waterGoal = cat.water_goal_times || 4;
  const encouragement = getWaterEncouragement(waterCount, waterGoal);

  const dailyWaterCounts = recent7Days.map((d) => ({
    date: d,
    count: waterLogs.filter((w) => w.cat_id === cat.id && w.log_date === d).length,
  }));
  const weekAvg =
    dailyWaterCounts.reduce((acc, item) => acc + item.count, 0) / 7;

  // Meals count today
  const todayMealCount = mealLogs.filter(
    (m) => m.cat_id === cat.id && m.log_date === today
  ).length;

  // Medication state
  const catMeds = medications
    .filter((m) => m.cat_id === cat.id && m.active)
    .sort((a, b) => a.sort_order - b.sort_order);
  const todayMedLogs = medicationLogs.filter(
    (l) => l.cat_id === cat.id && l.log_date === today
  );
  const takenCount = catMeds.filter((m) =>
    todayMedLogs.some((l) => l.medication_id === m.id)
  ).length;

  const [medModalOpen, setMedModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [zoomedMedPhoto, setZoomedMedPhoto] = useState<{
    url: string;
    title: string;
    desc: string;
  } | null>(null);

  // Daily Note state
  const existingNote = dailyNotes.find(
    (n) => n.cat_id === cat.id && n.log_date === today
  );
  const [selectedTags, setSelectedTags] = useState<string[]>(
    existingNote?.mood_tags || []
  );
  const [noteText, setNoteText] = useState(existingNote?.note || '');
  const [noteSavedMsg, setNoteSavedMsg] = useState(false);

  // Sync local note state when switching cats
  const [trackedCatId, setTrackedCatId] = useState(cat.id);
  if (trackedCatId !== cat.id) {
    setTrackedCatId(cat.id);
    setSelectedTags(existingNote?.mood_tags || []);
    setNoteText(existingNote?.note || '');
    setNoteSavedMsg(false);
    setMedModalOpen(false);
  }

  const handleWaterClick = async (tag?: string) => {
    if (waterBusy) return;
    setWaterBusy(true);
    try {
      await onAddWater(tag || '');
    } finally {
      setWaterBusy(false);
    }
  };

  const handleUndoLatestWater = async () => {
    const latest = todayWater[0];
    if (!latest || waterBusy) return;
    setWaterBusy(true);
    try {
      await onDeleteWater(latest.id);
    } finally {
      setWaterBusy(false);
    }
  };

  const toggleMoodTag = async (tag: string) => {
    const next = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag];
    setSelectedTags(next);
    await onSaveDailyNote(next, noteText);
    setNoteSavedMsg(true);
    setTimeout(() => setNoteSavedMsg(false), 1800);
  };

  const handleSaveNote = async () => {
    await onSaveDailyNote(selectedTags, noteText.trim());
    setNoteSavedMsg(true);
    setTimeout(() => setNoteSavedMsg(false), 2000);
  };

  const weekdayKo = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dayIdx = new Date(y, m - 1, d).getDay();
    return ['일', '월', '화', '수', '목', '금', '토'][dayIdx];
  };

  return (
    <div className="space-y-5">
      {/* 1. Cat Greeting & Daily Summary Card */}
      <section
        className={`rounded-3xl p-5 border-2 transition-colors ${
          isCheese
            ? 'bg-gradient-to-br from-[#FFF7EE] to-[#FFFDF9] border-[#F3CFA9]'
            : 'bg-gradient-to-br from-[#F1F4FA] to-[#FCFDFE] border-[#CDD7EA]'
        }`}
      >
        <div className="flex items-center gap-4">
          <div
            className={`w-20 h-20 sm:w-24 sm:h-24 rounded-3xl overflow-hidden border-2 shrink-0 shadow-sm ${
              isCheese ? 'border-[#EFA968] bg-[#FFF3E6]' : 'border-[#8D9DB8] bg-[#EEF1F7]'
            }`}
          >
            <img
              src={cat.avatar_key === 'byeolli' ? './images/byeolli.jpg' : './images/ari.jpg'}
              alt={cat.name}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-extrabold text-[#1F1D1A]">{cat.name}</h2>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  isCheese
                    ? 'bg-[#FFE8CF] text-[#9E4A0B]'
                    : 'bg-[#DFE6F2] text-[#263147]'
                }`}
              >
                {cat.coat_type}
              </span>
            </div>

            {cat.birthday ? (
              <p className="mt-1 text-[15px] font-semibold text-[#4A433B]">
                {ageInfo.ageText}
                {ageInfo.ddayText && (
                  <span className="ml-2 text-sm font-bold text-[#D96B1F]">
                    · {ageInfo.ddayText}
                  </span>
                )}
              </p>
            ) : (
              <button
                type="button"
                onClick={onGoToProfile}
                className="mt-1 text-sm font-bold text-[#C86419] underline underline-offset-4 cursor-pointer"
              >
                🎂 생일을 아직 안 넣었어요 — 여기서 바로 등록하기
              </button>
            )}

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 text-sm font-bold px-2.5 py-1 rounded-xl bg-white/90 border border-[#E6DDD0] text-[#165985]">
                💧 물 {waterCount}번
              </span>
              <span className="inline-flex items-center gap-1 text-sm font-bold px-2.5 py-1 rounded-xl bg-white/90 border border-[#E6DDD0] text-[#B85A14]">
                🍽️ 식사 {todayMealCount}번
              </span>
              <span className="inline-flex items-center gap-1 text-sm font-bold px-2.5 py-1 rounded-xl bg-white/90 border border-[#E6DDD0] text-[#16653E]">
                💊 약 {takenCount}/{catMeds.length}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Simple Water Intake Counter (NO mL! Just "how many times") */}
      <section className="warm-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-2xl bg-[#E8F4FC] text-[#1D6FA5] flex items-center justify-center">
                <Droplets className="w-5 h-5" />
              </span>
              <h3 className="text-xl font-extrabold text-[#1F1D1A]">
                오늘 물 몇 번 마셨나요?
              </h3>
            </div>
            <p className="mt-1 text-sm text-[#6B6257]">
              어려운 mL 계산 없이, 물 마시는 걸 볼 때마다 한 번씩만 눌러주세요!
            </p>
          </div>
        </div>

        {/* Visual Water Drop Progress + Big Count */}
        <div className="mt-5 rounded-2xl bg-[#F4FAFE] border border-[#D4EAFB] p-4 sm:p-5 text-center">
          <div className="flex items-baseline justify-center gap-1.5">
            <span className="text-5xl font-black text-[#156091] tabular-nums">
              {waterCount}
            </span>
            <span className="text-xl font-extrabold text-[#3679A6]">번</span>
            <span className="text-sm font-semibold text-[#668BA6] ml-1">
              / 하루 목표 {waterGoal}번
            </span>
          </div>

          <div className="mt-3.5 flex items-center justify-center gap-2 flex-wrap">
            {Array.from({ length: Math.max(waterGoal, waterCount) }).map((_, i) => {
              const filled = i < waterCount;
              return (
                <div
                  key={i}
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-lg border-2 transition-all ${
                    filled
                      ? 'bg-[#1D7BB8] border-[#1D7BB8] text-white scale-105 shadow-sm'
                      : 'bg-white border-[#CBE4F6] text-[#B0D5EE]'
                  }`}
                >
                  💧
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-base font-extrabold text-[#144F75]">
            {encouragement.headline}
          </p>
          <p className="mt-0.5 text-sm text-[#496F8A]">{encouragement.sub}</p>
        </div>

        <div className="mt-4 flex items-stretch gap-2.5">
          <button
            type="button"
            disabled={waterBusy}
            onClick={() => handleWaterClick()}
            className="flex-1 min-h-[60px] rounded-2xl bg-[#1D6FA5] hover:bg-[#175C8A] active:scale-[0.98] disabled:opacity-60 text-white font-extrabold text-lg sm:text-xl flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
          >
            <Plus className="w-6 h-6 stroke-[2.8]" />물 한 번 마셨어요
          </button>
          <button
            type="button"
            disabled={waterBusy || waterCount === 0}
            onClick={handleUndoLatestWater}
            title="방금 누른 물 기록 취소"
            className="px-4 min-h-[60px] rounded-2xl bg-[#FAF7F2] hover:bg-[#F0E7DA] disabled:opacity-40 border border-[#DFD5C7] text-[#575047] font-bold text-sm flex flex-col items-center justify-center gap-0.5 transition cursor-pointer shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span>-1 취소</span>
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-[#7A7166]">빠른 메모 추가:</span>
          {WATER_QUICK_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              disabled={waterBusy}
              onClick={() => handleWaterClick(tag)}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#E8F4FC] border border-[#E5DBCE] hover:border-[#B5DBF4] text-sm font-bold text-[#474038] hover:text-[#145580] transition cursor-pointer"
            >
              + {tag}
            </button>
          ))}
        </div>

        {todayWater.length > 0 && (
          <div className="mt-4 pt-3.5 border-t border-[#F0E9DF]">
            <p className="text-xs font-bold text-[#7A7166] mb-2">
              오늘 기록된 시간 (잘못 누른 기록은 × 로 지울 수 있어요)
            </p>
            <div className="flex flex-wrap gap-2">
              {todayWater.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4FAFE] border border-[#D4EAFB] text-sm font-bold text-[#1A5882]"
                >
                  {formatKoreanTime(item.logged_at)}
                  {item.note && (
                    <span className="text-xs font-semibold text-[#4B7B9E]">
                      ({item.note})
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label="물 기록 삭제"
                    onClick={() => onDeleteWater(item.id)}
                    className="ml-0.5 text-[#7CA2BD] hover:text-[#C93636] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-[#F0E9DF]">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-sm font-extrabold text-[#3E3831]">
              최근 7일 음수 흐름
            </span>
            <span className="text-sm font-bold text-[#1D6FA5]">
              평균 하루 {weekAvg.toFixed(1)}번
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {dailyWaterCounts.map((day) => {
              const isToday = day.date === today;
              const metGoal = day.count >= waterGoal;
              return (
                <div
                  key={day.date}
                  className={`rounded-xl py-2 px-1 text-center border ${
                    isToday
                      ? 'bg-[#E8F4FC] border-[#9ACCF0]'
                      : 'bg-[#FAF7F2] border-[#EFE7DC]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#7A7166]">
                    {isToday ? '오늘' : weekdayKo(day.date)}
                  </div>
                  <div
                    className={`mt-1 text-base font-extrabold tabular-nums ${
                      metGoal
                        ? 'text-[#16653E]'
                        : day.count > 0
                          ? 'text-[#1D6FA5]'
                          : 'text-[#B5ABA0]'
                    }`}
                  >
                    {day.count}
                  </div>
                  <div className="text-[11px] text-[#8E8478]">
                    {formatShortDate(day.date)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Food & Meal Intake Section ("뭘 먹는지, 뭘 얼마나 먹었는지") */}
      <MealSection
        cat={cat}
        foodItems={foodItems}
        mealLogs={mealLogs}
        onAddMeal={onAddMeal}
        onDeleteMeal={onDeleteMeal}
        onSaveFoodItem={onSaveFoodItem}
        onDeleteFoodItem={onDeleteFoodItem}
      />

      {/* 4. Daily Medication / Supplement Checklist (with Human-Pill-Style Identification!) */}
      <section className="warm-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#E8F7EF] text-[#1D7A4E] flex items-center justify-center shrink-0">
              <Pill className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-xl font-extrabold text-[#1F1D1A]">
                오늘 약 · 영양제 체크
              </h3>
              <p className="text-sm text-[#6B6257]">
                알약 모양·색깔·적힌 글자까지 한눈에 보고 중복 없이 체크해요
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {catMeds.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D8CEBF] p-5 text-center text-[15px] text-[#6E6459]">
              등록된 약이나 영양제가 없어요. 아래 버튼으로 알약 모양과 함께 추가해 보세요!
            </div>
          ) : (
            catMeds.map((med) => {
              const log = todayMedLogs.find((l) => l.medication_id === med.id);
              const taken = Boolean(log);
              const pillDesc = formatPillDescription(med);
              const hasPillInfo = Boolean(
                med.pill_shape || med.pill_color || med.pill_imprint
              );

              return (
                <div
                  key={med.id}
                  className={`rounded-2xl border-2 p-3.5 sm:p-4 transition ${
                    taken
                      ? 'bg-[#EDF9F2] border-[#9AD9B8]'
                      : 'bg-[#FAF7F2] border-[#E7DEC9] hover:border-[#D4C5AE]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleMed(med, log)}
                      className="flex-1 flex items-start gap-3 text-left cursor-pointer min-w-0"
                    >
                      <div
                        className={`mt-0.5 w-10 h-10 rounded-2xl flex items-center justify-center border-2 shrink-0 transition ${
                          taken
                            ? 'bg-[#1D7A4E] border-[#1D7A4E] text-white'
                            : 'bg-white border-[#C9BEB0] text-transparent'
                        }`}
                      >
                        <Check className="w-6 h-6 stroke-[3]" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-extrabold px-2 py-0.5 rounded-lg bg-white border border-[#DED4C5] text-[#575047]">
                            {med.time_of_day}
                          </span>
                          <span
                            className={`text-lg font-extrabold ${
                              taken ? 'text-[#155938]' : 'text-[#1F1D1A]'
                            }`}
                          >
                            {med.name}
                          </span>
                        </div>

                        {med.purpose && (
                          <p className="mt-0.5 text-sm font-bold text-[#1D6FA5]">
                            💡 {med.purpose}
                          </p>
                        )}

                        <div className="mt-0.5 text-sm text-[#575047] flex flex-wrap items-center gap-x-2">
                          {med.dosage && <span>복용량: {med.dosage}</span>}
                          {taken && log && (
                            <span className="font-bold text-[#1D7A4E] inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {formatKoreanTime(log.taken_at)} 먹었어요
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`${med.name} 수정`}
                        onClick={() => {
                          setEditingMed(med);
                          setMedModalOpen(true);
                        }}
                        className="p-2 rounded-xl text-[#7A7166] hover:text-[#1F1D1A] hover:bg-white/80 transition cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${med.name} 목록에서 삭제`}
                        onClick={() => {
                          if (window.confirm(`'${med.name}' 항목을 목록에서 지울까요?`)) {
                            onDeleteMed(med);
                          }
                        }}
                        className="p-2 rounded-xl text-[#A3988C] hover:text-[#C93636] hover:bg-white/80 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Pill Appearance Identification Row */}
                  {(hasPillInfo || med.photo_url) && (
                    <div className="mt-3 pt-2.5 border-t border-black/8 flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3 min-w-0">
                        {hasPillInfo && (
                          <PillVisualBadge
                            shape={med.pill_shape || '원형'}
                            color={med.pill_color || '하양'}
                            imprint={med.pill_imprint || ''}
                            size="sm"
                          />
                        )}
                        <div className="text-xs sm:text-sm font-bold text-[#4A433B] leading-snug">
                          {pillDesc || '알약 식별 정보'}
                        </div>
                      </div>

                      {med.photo_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setZoomedMedPhoto({
                              url: med.photo_url!,
                              title: med.name,
                              desc: pillDesc,
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#F3ECE2] border border-[#DDD3C5] text-xs font-extrabold text-[#3E3831] flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-[#1D6FA5]" />
                          실제 약 사진 보기
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingMed(null);
            setMedModalOpen(true);
          }}
          className="mt-4 w-full py-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F2EAE0] border border-[#E0D5C5] text-[#3E3831] font-extrabold text-[15px] flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          약 · 영양제 새로 추가 (알약 모양·글자 함께 등록)
        </button>
      </section>

      {/* 5. Today's Gentle Condition Note */}
      <section className="warm-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-9 h-9 rounded-2xl bg-[#FFF3E6] text-[#D96B1F] flex items-center justify-center">
            <NotebookPen className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-xl font-extrabold text-[#1F1D1A]">
              오늘 {cat.name} 컨디션 한 줄
            </h3>
            <p className="text-sm text-[#6B6257]">
              해당하는 상태를 톡 누르거나 짧은 메모를 남겨두세요
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {MOOD_OPTIONS.map((tag) => {
            const active = selectedTags.includes(tag);
            const isAlert = tag.includes('구토');
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleMoodTag(tag)}
                className={`px-3.5 py-2.5 rounded-2xl text-[15px] font-bold border-2 transition cursor-pointer ${
                  active
                    ? isAlert
                      ? 'bg-[#FDECEC] border-[#DF5B5B] text-[#B52828]'
                      : 'bg-[#FFF3E6] border-[#E07A2F] text-[#9A420A]'
                    : 'bg-[#FAF7F2] border-[#E8DFD3] text-[#4A433B] hover:bg-[#F3ECE2]'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <div className="mt-3.5 flex gap-2">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={`예: 오늘 ${cat.name}가 간식도 잘 먹고 기분이 좋아 보여요`}
            className="flex-1 px-4 py-3 rounded-2xl bg-[#FAF7F2] border border-[#E2D8CA] text-base focus:outline-none focus:bg-white focus:border-[#E07A2F]"
          />
          <button
            type="button"
            onClick={handleSaveNote}
            className="px-5 py-3 rounded-2xl bg-[#2E2A25] hover:bg-[#1F1D1A] text-white font-bold text-base shrink-0 transition cursor-pointer"
          >
            저장
          </button>
        </div>

        {noteSavedMsg && (
          <p className="mt-2 text-sm font-bold text-[#1D7A4E] flex items-center gap-1">
            <Sparkles className="w-4 h-4" />
            오늘 컨디션이 기록되었어요!
          </p>
        )}
      </section>

      {/* Medication Add / Edit Modal */}
      {medModalOpen && (
        <MedicationFormModal
          cat={cat}
          editing={editingMed}
          nextSortOrder={catMeds.length + 1}
          onSave={onSaveMed}
          onClose={() => setMedModalOpen(false)}
        />
      )}

      {/* Pill Photo Lightbox */}
      {zoomedMedPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4"
          onClick={() => setZoomedMedPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setZoomedMedPhoto(null)}
            className="self-end mb-3 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={zoomedMedPhoto.url}
            alt={zoomedMedPhoto.title}
            className="max-h-[75vh] max-w-full rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="mt-3 text-center text-white" onClick={(e) => e.stopPropagation()}>
            <p className="font-extrabold text-lg">{zoomedMedPhoto.title}</p>
            {zoomedMedPhoto.desc && (
              <p className="text-sm text-white/85 mt-0.5">{zoomedMedPhoto.desc}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
