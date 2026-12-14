import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Droplets,
  NotebookPen,
  Pill,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CatProfile,
  DailyNote,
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

interface TodayTabProps {
  cat: CatProfile;
  waterLogs: WaterLog[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
  dailyNotes: DailyNote[];
  onAddWater: (note?: string) => Promise<void>;
  onDeleteWater: (id: string) => Promise<void>;
  onToggleMed: (med: Medication, existing?: MedicationLog) => Promise<void>;
  onAddMed: (med: Omit<Medication, 'id'>) => Promise<void>;
  onDeleteMed: (id: string) => Promise<void>;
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
  medications,
  medicationLogs,
  dailyNotes,
  onAddWater,
  onDeleteWater,
  onToggleMed,
  onAddMed,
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

  const [showAddMed, setShowAddMed] = useState(false);
  const [medName, setMedName] = useState('');
  const [medDosage, setMedDosage] = useState('');
  const [medTime, setMedTime] = useState<Medication['time_of_day']>('아침');
  const [medBusy, setMedBusy] = useState(false);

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
    setShowAddMed(false);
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

  const handleAddMedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || medBusy) return;
    setMedBusy(true);
    try {
      await onAddMed({
        cat_id: cat.id,
        name: medName.trim(),
        dosage: medDosage.trim(),
        time_of_day: medTime,
        active: true,
        sort_order: catMeds.length + 1,
      });
      setMedName('');
      setMedDosage('');
      setShowAddMed(false);
    } finally {
      setMedBusy(false);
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

            <div className="mt-2.5 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1 text-sm font-bold px-3 py-1 rounded-xl bg-white/90 border border-[#E6DDD0] text-[#165985]">
                💧 오늘 물 {waterCount}번
              </span>
              <span className="inline-flex items-center gap-1 text-sm font-bold px-3 py-1 rounded-xl bg-white/90 border border-[#E6DDD0] text-[#16653E]">
                💊 약 {takenCount}/{catMeds.length} 완료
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

          {/* Visual drops row */}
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

        {/* Big Primary Action Buttons */}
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

        {/* Optional Quick Water Source Tags */}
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

        {/* Today's Drink Time Chips */}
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

        {/* Friendly 7-day Trend Strip */}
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

      {/* 3. Daily Medication / Supplement Checklist */}
      <section className="warm-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-2xl bg-[#E8F7EF] text-[#1D7A4E] flex items-center justify-center">
              <Pill className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-xl font-extrabold text-[#1F1D1A]">
                오늘 약 · 영양제 체크
              </h3>
              <p className="text-sm text-[#6B6257]">
                먹인 뒤 한 번만 눌러두면 가족끼리 중복으로 먹일 걱정이 없어요
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {catMeds.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D8CEBF] p-5 text-center text-[15px] text-[#6E6459]">
              등록된 약이나 영양제가 없어요. 아래 버튼으로 쉽게 추가해 보세요!
            </div>
          ) : (
            catMeds.map((med) => {
              const log = todayMedLogs.find((l) => l.medication_id === med.id);
              const taken = Boolean(log);
              return (
                <div
                  key={med.id}
                  className={`rounded-2xl border-2 p-3.5 sm:p-4 flex items-center justify-between gap-3 transition ${
                    taken
                      ? 'bg-[#EDF9F2] border-[#9AD9B8]'
                      : 'bg-[#FAF7F2] border-[#E7DEC9] hover:border-[#D4C5AE]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleMed(med, log)}
                    className="flex-1 flex items-center gap-3.5 text-left cursor-pointer min-w-0"
                  >
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center border-2 shrink-0 transition ${
                        taken
                          ? 'bg-[#1D7A4E] border-[#1D7A4E] text-white'
                          : 'bg-white border-[#C9BEB0] text-transparent'
                      }`}
                    >
                      <Check className="w-6 h-6 stroke-[3]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold px-2 py-0.5 rounded-lg bg-white border border-[#DED4C5] text-[#575047]">
                          {med.time_of_day}
                        </span>
                        <span
                          className={`text-lg font-extrabold truncate ${
                            taken ? 'text-[#155938]' : 'text-[#1F1D1A]'
                          }`}
                        >
                          {med.name}
                        </span>
                      </div>
                      <div className="mt-0.5 text-sm text-[#575047]">
                        {med.dosage && <span>{med.dosage}</span>}
                        {taken && log && (
                          <span className="ml-2 font-bold text-[#1D7A4E] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {formatKoreanTime(log.taken_at)} 먹었어요
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-label={`${med.name} 목록에서 삭제`}
                    onClick={() => {
                      if (window.confirm(`'${med.name}' 항목을 목록에서 지울까요?`)) {
                        onDeleteMed(med.id);
                      }
                    }}
                    className="p-2 rounded-xl text-[#A3988C] hover:text-[#C93636] hover:bg-white/80 transition cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Add Medication Inline Form */}
        {!showAddMed ? (
          <button
            type="button"
            onClick={() => setShowAddMed(true)}
            className="mt-4 w-full py-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F2EAE0] border border-[#E0D5C5] text-[#3E3831] font-bold text-[15px] flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            약 · 영양제 새로 추가하기
          </button>
        ) : (
          <form
            onSubmit={handleAddMedSubmit}
            className="mt-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C5] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-base text-[#1F1D1A]">
                새 약 · 영양제 등록
              </span>
              <button
                type="button"
                onClick={() => setShowAddMed(false)}
                className="text-sm font-bold text-[#7A7166] cursor-pointer"
              >
                닫기
              </button>
            </div>
            <div>
              <label className="block text-sm font-bold text-[#4A433B] mb-1">
                약 또는 영양제 이름 *
              </label>
              <input
                type="text"
                required
                placeholder="예: 신장 보조제, 구내염 약, 유산균"
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white border border-[#D8CEBF] text-base focus:outline-none focus:border-[#E07A2F]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-bold text-[#4A433B] mb-1">
                  먹이는 시간
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['아침', '점심', '저녁', '수시'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setMedTime(t)}
                      className={`py-2.5 rounded-xl text-sm font-bold border transition cursor-pointer ${
                        medTime === t
                          ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                          : 'bg-white text-[#4A433B] border-[#D8CEBF]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-[#4A433B] mb-1">
                  먹이는 양 (선택)
                </label>
                <input
                  type="text"
                  placeholder="예: 반 알, 1포, 츄르에 섞어서"
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#D8CEBF] text-base focus:outline-none focus:border-[#E07A2F]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={medBusy}
              className="w-full py-3.5 rounded-xl bg-[#1D7A4E] hover:bg-[#17643F] text-white font-extrabold text-base transition cursor-pointer"
            >
              저장하기
            </button>
          </form>
        )}
      </section>

      {/* 4. Today's Gentle Condition Note */}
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
    </div>
  );
}
