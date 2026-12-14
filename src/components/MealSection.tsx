import { useState } from 'react';
import { Plus, Settings2, Trash2, Utensils, X } from 'lucide-react';
import type {
  AppetiteLevel,
  CatProfile,
  FoodCategory,
  FoodItem,
  MealLog,
} from '../types';
import {
  formatKoreanTime,
  formatShortDate,
  getRecentDatesKST,
  getTodayKST,
} from '../lib/healthGuide';

interface MealSectionProps {
  cat: CatProfile;
  foodItems: FoodItem[];
  mealLogs: MealLog[];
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
}

const CATEGORY_META: Record<FoodCategory, { emoji: string; badge: string }> = {
  사료: { emoji: '🥣', badge: 'bg-[#FFF3E6] text-[#9E4A0B] border-[#F4CFA6]' },
  습식: { emoji: '🥫', badge: 'bg-[#E8F4FC] text-[#145580] border-[#B8DCF5]' },
  간식: { emoji: '🐟', badge: 'bg-[#F5ECFA] text-[#6B2D8F] border-[#DEC6EC]' },
};

const AMOUNT_PRESETS: Record<FoodCategory, string[]> = {
  사료: ['조금', '반 그릇', '한 그릇', '20g', '30g', '50g'],
  습식: ['조금', '반 캔', '한 캔', '반 파우치', '한 파우치', '1스푼'],
  간식: ['반 개', '1개', '2개', '조금', '츄르 1개'],
};

const APPETITE_OPTIONS: {
  value: AppetiteLevel;
  label: string;
  activeCls: string;
}[] = [
  {
    value: '완식',
    label: '싹싹 완식 ✨',
    activeCls: 'bg-[#E8F7EF] text-[#16653E] border-[#6BC797]',
  },
  {
    value: '보통',
    label: '보통 먹음 🙂',
    activeCls: 'bg-[#E8F4FC] text-[#145580] border-[#78BCEB]',
  },
  {
    value: '남김',
    label: '조금 남김 🟡',
    activeCls: 'bg-[#FEF4DB] text-[#9A4A07] border-[#EAB64F]',
  },
];

export function MealSection({
  cat,
  foodItems,
  mealLogs,
  onAddMeal,
  onDeleteMeal,
  onSaveFoodItem,
  onDeleteFoodItem,
}: MealSectionProps) {
  const today = getTodayKST();
  const recent7Days = getRecentDatesKST(7);

  const catFoods = foodItems
    .filter((f) => f.cat_id === cat.id && f.active)
    .sort((a, b) => a.sort_order - b.sort_order);

  const todayMeals = mealLogs
    .filter((m) => m.cat_id === cat.id && m.log_date === today)
    .sort((a, b) => b.logged_at.localeCompare(a.logged_at));

  // Quick meal input state
  const [selectedFoodId, setSelectedFoodId] = useState<string>(catFoods[0]?.id || 'custom');
  const [customFoodName, setCustomFoodName] = useState('');
  const [category, setCategory] = useState<FoodCategory>(catFoods[0]?.category || '사료');
  const [amountLabel, setAmountLabel] = useState(catFoods[0]?.default_amount || '반 그릇');
  const [customAmount, setCustomAmount] = useState('');
  const [appetite, setAppetite] = useState<AppetiteLevel>('완식');
  const [note, setNote] = useState('');
  const [savingMeal, setSavingMeal] = useState(false);

  // Manage favorite food menu state
  const [manageMenuOpen, setManageMenuOpen] = useState(false);
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodCategory, setNewFoodCategory] = useState<FoodCategory>('사료');
  const [newFoodAmount, setNewFoodAmount] = useState('반 그릇');
  const [newFoodMemo, setNewFoodMemo] = useState('');

  // Reset selected food when switching cat
  const [trackedCatId, setTrackedCatId] = useState(cat.id);
  if (trackedCatId !== cat.id) {
    setTrackedCatId(cat.id);
    const first = catFoods[0];
    setSelectedFoodId(first?.id || 'custom');
    setCategory(first?.category || '사료');
    setAmountLabel(first?.default_amount || '반 그릇');
    setCustomAmount('');
    setCustomFoodName('');
    setNote('');
    setManageMenuOpen(false);
  }

  const handleSelectFoodPreset = (food: FoodItem) => {
    setSelectedFoodId(food.id);
    setCategory(food.category);
    setAmountLabel(food.default_amount || AMOUNT_PRESETS[food.category][1]);
    setCustomAmount('');
  };

  const handleLogMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingMeal) return;

    const pickedPreset = catFoods.find((f) => f.id === selectedFoodId);
    const finalName =
      selectedFoodId === 'custom'
        ? customFoodName.trim()
        : pickedPreset?.name || customFoodName.trim();

    if (!finalName) return;

    const finalAmount = customAmount.trim() || amountLabel || '보통';
    setSavingMeal(true);
    try {
      await onAddMeal({
        food_name: finalName,
        category,
        amount_label: finalAmount,
        appetite,
        note: note.trim(),
      });
      setCustomAmount('');
      setNote('');
      if (selectedFoodId === 'custom') setCustomFoodName('');
    } finally {
      setSavingMeal(false);
    }
  };

  const handleAddFavoriteFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFoodName.trim()) return;
    await onSaveFoodItem({
      cat_id: cat.id,
      name: newFoodName.trim(),
      category: newFoodCategory,
      default_amount: newFoodAmount.trim() || '보통',
      brand_memo: newFoodMemo.trim(),
      active: true,
      sort_order: catFoods.length + 1,
    });
    setNewFoodName('');
    setNewFoodMemo('');
  };

  const dailyMealCounts = recent7Days.map((d) => ({
    date: d,
    count: mealLogs.filter((m) => m.cat_id === cat.id && m.log_date === d).length,
  }));

  const weekdayKo = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    return ['일', '월', '화', '수', '목', '금', '토'][new Date(y, m - 1, d).getDay()];
  };

  return (
    <section className="warm-card rounded-3xl p-5 sm:p-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-2xl bg-[#FFF3E6] text-[#D96B1F] flex items-center justify-center shrink-0">
            <Utensils className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-xl font-extrabold text-[#1F1D1A]">
              오늘 뭘 얼마나 먹었나요?
            </h3>
            <p className="text-sm text-[#6B6257]">
              먹은 사료·습식·간식과 양을 버튼으로 톡톡 눌러 기록해요
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setManageMenuOpen((v) => !v)}
          className="px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE6DA] border border-[#E2D8CA] text-xs sm:text-sm font-extrabold text-[#4A433B] flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <Settings2 className="w-4 h-4" />
          {manageMenuOpen ? '닫기' : '사료 관리'}
        </button>
      </div>

      {/* Manage Regular Foods Panel */}
      {manageMenuOpen && (
        <div className="mt-4 rounded-2xl bg-[#FAF7F2] border-2 border-[#E7DAC8] p-4 space-y-3">
          <div className="text-sm font-extrabold text-[#1F1D1A]">
            🍽️ {cat.name}가 평소 먹는 사료 · 습식 · 간식 등록
          </div>
          <p className="text-xs text-[#6B6257]">
            브랜드와 이름을 적어두면 매일 한 번만 눌러 기록할 수 있고, 병원 응급 카드에도 자동으로 올라가요!
          </p>

          {/* Existing items */}
          <div className="space-y-2">
            {catFoods.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-2 bg-white rounded-xl px-3.5 py-2.5 border border-[#E6DDD0]"
              >
                <div className="min-w-0">
                  <span className="text-sm mr-1.5">{CATEGORY_META[f.category].emoji}</span>
                  <span className="font-extrabold text-sm text-[#1F1D1A]">{f.name}</span>
                  <span className="ml-1.5 text-xs font-semibold text-[#7A7166]">
                    (기본: {f.default_amount})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteFoodItem(f.id)}
                  aria-label={`${f.name} 삭제`}
                  className="p-1.5 text-[#A3988C] hover:text-[#C93636] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddFavoriteFood} className="pt-2 border-t border-[#E6DDD0] space-y-2.5">
            <div className="grid grid-cols-3 gap-1.5">
              {(['사료', '습식', '간식'] as FoodCategory[]).map((catOpt) => (
                <button
                  key={catOpt}
                  type="button"
                  onClick={() => {
                    setNewFoodCategory(catOpt);
                    setNewFoodAmount(AMOUNT_PRESETS[catOpt][1]);
                  }}
                  className={`py-2 rounded-xl text-sm font-bold border cursor-pointer ${
                    newFoodCategory === catOpt
                      ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                      : 'bg-white text-[#4A433B] border-[#DDD3C5]'
                  }`}
                >
                  {CATEGORY_META[catOpt].emoji} {catOpt}
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={newFoodName}
              onChange={(e) => setNewFoodName(e.target.value)}
              placeholder="예: 로얄캐닌 유리너리 사료, 이나바 츄르 참치"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DDD3C5] text-sm font-semibold"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newFoodAmount}
                onChange={(e) => setNewFoodAmount(e.target.value)}
                placeholder="보통 주는 양 (예: 반 그릇, 30g)"
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#DDD3C5] text-sm"
              />
              <input
                type="text"
                value={newFoodMemo}
                onChange={(e) => setNewFoodMemo(e.target.value)}
                placeholder="메모 (선택, 예: 처방식)"
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#DDD3C5] text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#D96B1F] hover:bg-[#BF5C18] text-white font-extrabold text-sm cursor-pointer"
            >
              + 평소 메뉴에 추가하기
            </button>
          </form>
        </div>
      )}

      {/* Quick Meal Logging Form */}
      <form onSubmit={handleLogMeal} className="mt-4 space-y-3.5">
        {/* Step 1: What did they eat? */}
        <div>
          <label className="block text-sm font-extrabold text-[#4A433B] mb-1.5">
            1. 뭘 먹었나요?
          </label>
          <div className="flex flex-wrap gap-2">
            {catFoods.map((food) => {
              const active = selectedFoodId === food.id;
              return (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => handleSelectFoodPreset(food)}
                  className={`px-3.5 py-2.5 rounded-2xl text-[15px] font-extrabold border-2 transition cursor-pointer ${
                    active
                      ? 'bg-[#FFF3E6] border-[#E07A2F] text-[#9A420A] shadow-xs'
                      : 'bg-[#FAF7F2] border-[#E8DFD3] text-[#4A433B] hover:bg-[#F3ECE2]'
                  }`}
                >
                  {CATEGORY_META[food.category].emoji} {food.name}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSelectedFoodId('custom')}
              className={`px-3.5 py-2.5 rounded-2xl text-[15px] font-bold border-2 transition cursor-pointer ${
                selectedFoodId === 'custom'
                  ? 'bg-[#1F1D1A] border-[#1F1D1A] text-white'
                  : 'bg-[#FAF7F2] border-dashed border-[#D6CBBF] text-[#6B6257]'
              }`}
            >
              ✏️ 직접 적기
            </button>
          </div>

          {selectedFoodId === 'custom' && (
            <div className="mt-2.5 space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {(['사료', '습식', '간식'] as FoodCategory[]).map((catOpt) => (
                  <button
                    key={catOpt}
                    type="button"
                    onClick={() => setCategory(catOpt)}
                    className={`py-2 rounded-xl text-sm font-bold border cursor-pointer ${
                      category === catOpt
                        ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                        : 'bg-[#FAF7F2] text-[#4A433B] border-[#DDD3C5]'
                    }`}
                  >
                    {CATEGORY_META[catOpt].emoji} {catOpt}
                  </button>
                ))}
              </div>
              <input
                type="text"
                required
                value={customFoodName}
                onChange={(e) => setCustomFoodName(e.target.value)}
                placeholder="먹은 음식 이름 (예: 삶은 닭가슴살, 북어 트릿)"
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base font-semibold"
              />
            </div>
          )}
        </div>

        {/* Step 2: How much did they eat? */}
        <div>
          <label className="block text-sm font-extrabold text-[#4A433B] mb-1.5">
            2. 얼마나 먹었나요?
          </label>
          <div className="flex flex-wrap gap-1.5">
            {AMOUNT_PRESETS[category].map((amt) => {
              const active = !customAmount && amountLabel === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setAmountLabel(amt);
                    setCustomAmount('');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-sm font-extrabold border-2 transition cursor-pointer ${
                    active
                      ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                      : 'bg-[#FAF7F2] text-[#4A433B] border-[#E5DBCE] hover:bg-[#F2EAE0]'
                  }`}
                >
                  {amt}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            placeholder="직접 양 입력 (선택: 예 35g, 1스푼 반)"
            className="mt-2 w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E2D8CA] text-sm"
          />
        </div>

        {/* Step 3: Appetite check */}
        <div>
          <label className="block text-sm font-extrabold text-[#4A433B] mb-1.5">
            3. 잘 먹었나요?
          </label>
          <div className="grid grid-cols-3 gap-2">
            {APPETITE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAppetite(opt.value)}
                className={`py-2.5 px-2 rounded-xl text-sm font-extrabold border-2 transition cursor-pointer ${
                  appetite === opt.value
                    ? opt.activeCls
                    : 'bg-[#FAF7F2] text-[#575047] border-[#E5DBCE]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={savingMeal}
          className="w-full min-h-[56px] rounded-2xl bg-[#E07A2F] hover:bg-[#C96820] active:scale-[0.98] disabled:opacity-60 text-white font-extrabold text-lg flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
        >
          <Plus className="w-5 h-5 stroke-[2.8]" />
          식사 · 간식 기록하기
        </button>
      </form>

      {/* Today's Logged Meals */}
      <div className="mt-5 pt-4 border-t border-[#F0E9DF]">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-sm font-extrabold text-[#3E3831]">
            오늘 먹은 기록 ({todayMeals.length}번)
          </span>
        </div>

        {todayMeals.length === 0 ? (
          <p className="text-sm text-[#7A7166] bg-[#FAF7F2] rounded-2xl p-3.5 text-center">
            아직 오늘 식사 기록이 없어요. 밥이나 간식을 준 뒤 위 버튼을 눌러주세요!
          </p>
        ) : (
          <div className="space-y-2">
            {todayMeals.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE1D5] px-3.5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-[#7A7166]">
                      {formatKoreanTime(m.logged_at)}
                    </span>
                    <span
                      className={`text-xs font-extrabold px-2 py-0.5 rounded-md border ${
                        CATEGORY_META[m.category].badge
                      }`}
                    >
                      {CATEGORY_META[m.category].emoji} {m.category}
                    </span>
                    <span className="font-extrabold text-[15px] text-[#1F1D1A]">
                      {m.food_name}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-sm">
                    <span className="font-extrabold text-[#D96B1F]">
                      {m.amount_label}
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white border border-[#E2D8CA] text-[#4A433B]">
                      {m.appetite === '완식'
                        ? '싹싹 완식 ✨'
                        : m.appetite === '보통'
                          ? '보통 먹음'
                          : '조금 남김 🟡'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="식사 기록 삭제"
                  onClick={() => onDeleteMeal(m.id)}
                  className="p-1.5 text-[#9E9386] hover:text-[#C93636] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 7-day Meal Frequency Mini Strip */}
      <div className="mt-4 pt-3.5 border-t border-[#F0E9DF]">
        <div className="text-xs font-extrabold text-[#6B6257] mb-2">
          최근 7일 식사·간식 기록 횟수
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {dailyMealCounts.map((day) => {
            const isToday = day.date === today;
            return (
              <div
                key={day.date}
                className={`rounded-xl py-1.5 px-1 text-center border ${
                  isToday
                    ? 'bg-[#FFF3E6] border-[#F0BE8A]'
                    : 'bg-[#FAF7F2] border-[#EFE7DC]'
                }`}
              >
                <div className="text-[11px] font-bold text-[#7A7166]">
                  {isToday ? '오늘' : weekdayKo(day.date)}
                </div>
                <div
                  className={`text-sm font-extrabold tabular-nums ${
                    day.count > 0 ? 'text-[#C86419]' : 'text-[#B5ABA0]'
                  }`}
                >
                  {day.count}
                </div>
                <div className="text-[10px] text-[#8E8478]">
                  {formatShortDate(day.date)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
