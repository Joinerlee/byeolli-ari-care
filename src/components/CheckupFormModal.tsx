import { useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  FilePlus2,
  Paperclip,
  Trash2,
  X,
} from 'lucide-react';
import { PhotoToPdfModal } from './PhotoToPdfModal';
import type {
  CatProfile,
  CheckupCategoryItem,
  HealthCheckup,
  HealthStatus,
  LabMarkerValue,
} from '../types';
import {
  CHECKUP_CATEGORIES,
  evaluateLabMarker,
  formatFileSize,
  getTodayKST,
  LAB_MARKER_DEFS,
  STATUS_BADGE,
} from '../lib/healthGuide';

interface CheckupFormModalProps {
  cat: CatProfile;
  editing?: HealthCheckup | null;
  onSave: (
    data: Omit<HealthCheckup, 'id' | 'created_at' | 'files'> & { id?: string },
    newFiles: File[]
  ) => Promise<void>;
  onClose: () => void;
}

export function CheckupFormModal({
  cat,
  editing,
  onSave,
  onClose,
}: CheckupFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [checkupTitle, setCheckupTitle] = useState(
    editing?.is_sample ? '' : editing?.title || ''
  );
  const [checkupDate, setCheckupDate] = useState(
    editing?.checkup_date || getTodayKST()
  );
  const [clinicName, setClinicName] = useState(
    editing?.is_sample ? '' : editing?.clinic_name || cat.primary_vet_name || ''
  );
  const [weightStr, setWeightStr] = useState(
    editing?.weight_kg ? String(editing.weight_kg) : cat.weight_kg ? String(cat.weight_kg) : ''
  );
  const [overallStatus, setOverallStatus] = useState<HealthStatus>(
    editing?.overall_status || 'good'
  );
  const [vetSummary, setVetSummary] = useState(
    editing?.is_sample ? '' : editing?.vet_summary || ''
  );
  const [homeCareTip, setHomeCareTip] = useState(
    editing?.is_sample ? '' : editing?.home_care_tip || ''
  );
  const [nextCheckupDate, setNextCheckupDate] = useState(
    editing?.next_checkup_date || ''
  );

  const [categories, setCategories] = useState<CheckupCategoryItem[]>(() =>
    CHECKUP_CATEGORIES.map((meta) => {
      const found = editing?.categories.find((c) => c.key === meta.key);
      return {
        key: meta.key,
        status: found?.status || 'good',
        comment: found?.comment || '',
      };
    })
  );

  const [showLabInputs, setShowLabInputs] = useState(
    Boolean(editing && !editing.is_sample && editing.lab_values.length > 0)
  );
  const [labMap, setLabMap] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    if (editing && !editing.is_sample) {
      for (const lv of editing.lab_values) {
        map[lv.code] = String(lv.value);
      }
    }
    return map;
  });

  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [pdfScannerOpen, setPdfScannerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    if (list.length > 0) {
      setPendingFiles((prev) => [...prev, ...list]);
    }
    e.target.value = '';
  };

  const updateCategory = (
    key: CheckupCategoryItem['key'],
    patch: Partial<CheckupCategoryItem>
  ) => {
    setCategories((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const labValues: LabMarkerValue[] = [];
      for (const def of LAB_MARKER_DEFS) {
        const raw = labMap[def.code]?.trim();
        if (raw) {
          const parsed = Number(raw);
          if (!Number.isNaN(parsed)) {
            labValues.push({ code: def.code, value: parsed });
          }
        }
      }

      const parsedWeight = weightStr.trim() ? Number(weightStr) : null;
      await onSave(
        {
          id: editing && !editing.is_sample ? editing.id : undefined,
          cat_id: cat.id,
          title: checkupTitle.trim() || '정기 건강검진',
          checkup_date: checkupDate,
          clinic_name: clinicName.trim() || '동물병원',
          weight_kg: parsedWeight && !Number.isNaN(parsedWeight) ? parsedWeight : null,
          overall_status: overallStatus,
          vet_summary: vetSummary.trim(),
          home_care_tip: homeCareTip.trim(),
          next_checkup_date: nextCheckupDate,
          categories,
          lab_values: labValues,
        },
        pendingFiles
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] overflow-y-auto">
      <div className="min-h-screen px-3 py-5 flex items-start justify-center">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-2xl bg-[#FAF7F2] rounded-3xl overflow-hidden shadow-2xl border border-[#E5DACB]"
        >
          {/* Header */}
          <div className="bg-white px-5 py-4 border-b border-[#EAE1D5] flex items-center justify-between sticky top-0 z-10">
            <div>
              <h2 className="text-xl font-extrabold text-[#1F1D1A]">
                {editing && !editing.is_sample
                  ? `${cat.name} 건강검진 수정`
                  : `${cat.name} 새 건강검진 등록`}
              </h2>
              <p className="text-sm text-[#6B6257]">
                원본 파일만 올려도 되고, 쉬운 요약도 같이 적어두면 부모님이 보기 편해요
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-[#FAF7F2] hover:bg-[#EFE6DA] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-6">
            {/* Step 1: Original Files (PDF / Photos) */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E6DDD0]">
              <h3 className="text-base font-extrabold text-[#1F1D1A] flex items-center gap-2">
                <Paperclip className="w-5 h-5 text-[#1D6FA5]" />
                1. 건강검진 원본 파일 (PDF · 결과지 사진)
              </h3>
              <p className="mt-1 text-sm text-[#6B6257]">
                병원에서 받은 PDF 파일이나 종이 결과지를 찍은 사진을 여러 장 올릴 수 있어요.
              </p>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,application/pdf,image/*"
                className="hidden"
                onChange={handleFilesSelected}
              />

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPdfScannerOpen(true)}
                  className="py-4 px-3 rounded-2xl bg-[#FFF3E6] hover:bg-[#FFE6CC] border-2 border-dashed border-[#E69E5D] text-[#A14B0C] font-extrabold text-base flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Camera className="w-5 h-5" />
                  사진 찍어서 PDF 만들기
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="py-4 px-3 rounded-2xl bg-[#E8F4FC] hover:bg-[#D9ECF9] border-2 border-dashed border-[#8CC6EC] text-[#145580] font-extrabold text-base flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <FilePlus2 className="w-5 h-5" />
                  기존 PDF · 사진 선택
                </button>
              </div>

              {pendingFiles.length > 0 && (
                <div className="mt-3 space-y-2">
                  {pendingFiles.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between gap-2 bg-[#FAF7F2] rounded-xl px-3.5 py-2.5 border border-[#E6DDD0]"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#1F1D1A] truncate">
                          {f.name}
                        </div>
                        <div className="text-xs text-[#7A7166]">
                          {formatFileSize(f.size)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 text-[#9E9386] hover:text-[#C93636] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Basic Checkup Info */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E6DDD0] space-y-4">
              <h3 className="text-base font-extrabold text-[#1F1D1A]">
                2. 검진 종류 · 날짜 · 병원 · 전체 결과
              </h3>

              <div>
                <label className="block text-sm font-bold text-[#4A433B] mb-1">
                  검진 제목 / 종류 (나중에 날짜별로 구분하기 쉬워요)
                </label>
                <input
                  type="text"
                  placeholder="예: 2026 상반기 종합검진, 혈액검사, 신장 추적검진"
                  value={checkupTitle}
                  onChange={(e) => setCheckupTitle(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base font-bold"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {['정기 종합검진', '혈액검사', '신장 추적검진', '치과·구강검진', '초음파·엑스레이'].map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCheckupTitle(preset)}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE6DA] border border-[#E2D8CA] text-xs font-bold text-[#575047] cursor-pointer"
                      >
                        {preset}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold text-[#4A433B] mb-1">
                    검진 날짜 *
                  </label>
                  <input
                    type="date"
                    required
                    value={checkupDate}
                    onChange={(e) => setCheckupDate(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#4A433B] mb-1">
                    병원 이름
                  </label>
                  <input
                    type="text"
                    placeholder="예: 해맑은 동물의료센터"
                    value={clinicName}
                    onChange={(e) => setClinicName(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#4A433B] mb-1">
                    당시 몸무게 (kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="예: 4.8"
                    value={weightStr}
                    onChange={(e) => setWeightStr(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#4A433B] mb-1">
                    다음 검진 권장일 (선택)
                  </label>
                  <input
                    type="date"
                    value={nextCheckupDate}
                    onChange={(e) => setNextCheckupDate(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#4A433B] mb-1.5">
                  전체 건강 신호등
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['good', 'watch', 'alert'] as HealthStatus[]).map((st) => {
                    const b = STATUS_BADGE[st];
                    const active = overallStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setOverallStatus(st)}
                        className={`py-3 px-2 rounded-xl text-sm sm:text-base font-extrabold border-2 transition cursor-pointer ${
                          active
                            ? `${b.bg} ${b.text} border-current shadow-sm`
                            : 'bg-[#FAF7F2] text-[#575047] border-[#E0D6C8]'
                        }`}
                      >
                        {b.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#4A433B] mb-1">
                  수의사 선생님 쉬운 요약 (부모님이 읽기 편하게!)
                </label>
                <textarea
                  rows={3}
                  placeholder="예: 전체적으로 아주 건강하고, 신장·간 수치 모두 정상이에요. 오른쪽 어금니 치석만 조금 신경 써주세요."
                  value={vetSummary}
                  onChange={(e) => setVetSummary(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#4A433B] mb-1">
                  집에서 챙겨줄 포인트 (선택)
                </label>
                <input
                  type="text"
                  placeholder="예: 물 하루 4번 이상 마시기, 치아 간식 일주일 3번"
                  value={homeCareTip}
                  onChange={(e) => setHomeCareTip(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
                />
              </div>
            </div>

            {/* Step 3: 6 Friendly Area Traffic Lights */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E6DDD0] space-y-3">
              <div>
                <h3 className="text-base font-extrabold text-[#1F1D1A]">
                  3. 부위별 쉬운 신호등 체크
                </h3>
                <p className="text-sm text-[#6B6257]">
                  복잡한 영문 용어 대신 부위별로 상태만 톡톡 골라두세요
                </p>
              </div>

              <div className="space-y-3">
                {CHECKUP_CATEGORIES.map((meta) => {
                  const item = categories.find((c) => c.key === meta.key)!;
                  return (
                    <div
                      key={meta.key}
                      className="rounded-2xl bg-[#FAF7F2] border border-[#EAE1D5] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-extrabold text-base text-[#1F1D1A]">
                          {meta.emoji} {meta.title}
                        </span>
                        <div className="flex gap-1.5">
                          {(['good', 'watch', 'alert'] as HealthStatus[]).map((st) => {
                            const b = STATUS_BADGE[st];
                            const active = item.status === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => updateCategory(meta.key, { status: st })}
                                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                                  active
                                    ? `${b.bg} ${b.text} border-current`
                                    : 'bg-white text-[#6E6459] border-[#DDD3C5]'
                                }`}
                              >
                                {b.short}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <input
                        type="text"
                        placeholder="한 줄 설명 (비워두면 친절한 기본 안내가 자동으로 보여요)"
                        value={item.comment}
                        onChange={(e) =>
                          updateCategory(meta.key, { comment: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8CA] text-sm"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Step 4: Optional Lab Numbers Helper */}
            <div className="bg-white rounded-2xl border border-[#E6DDD0] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowLabInputs((v) => !v)}
                className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer hover:bg-[#FAF7F2]"
              >
                <div>
                  <div className="font-extrabold text-base text-[#1F1D1A]">
                    4. (선택) 주요 혈액검사 수치 적어두기
                  </div>
                  <div className="text-sm text-[#6B6257]">
                    결과지에 적힌 숫자(CREA, SDMA, ALT 등)를 넣으면 쉬운 말로 풀어드려요
                  </div>
                </div>
                {showLabInputs ? (
                  <ChevronUp className="w-5 h-5 text-[#6B6257] shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-[#6B6257] shrink-0" />
                )}
              </button>

              {showLabInputs && (
                <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-[#EFE6DA] grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {LAB_MARKER_DEFS.map((def) => {
                    const valStr = labMap[def.code] || '';
                    const num = valStr.trim() ? Number(valStr) : NaN;
                    const evaluated = !Number.isNaN(num)
                      ? evaluateLabMarker(def.code, num)
                      : null;
                    return (
                      <div
                        key={def.code}
                        className="rounded-xl bg-[#FAF7F2] border border-[#E8DFD3] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-sm font-extrabold text-[#1F1D1A]">
                            {def.code}{' '}
                            <span className="font-medium text-[#6B6257]">
                              {def.koreanName}
                            </span>
                          </label>
                          <span className="text-xs text-[#7A7166]">
                            정상 {def.min}~{def.max}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <input
                            type="number"
                            step="any"
                            placeholder={`예: ${((def.min + def.max) / 2).toFixed(1)}`}
                            value={valStr}
                            onChange={(e) =>
                              setLabMap((prev) => ({
                                ...prev,
                                [def.code]: e.target.value,
                              }))
                            }
                            className="w-full px-3 py-2 rounded-lg bg-white border border-[#DDD3C5] text-base font-semibold"
                          />
                          <span className="text-xs font-bold text-[#7A7166] shrink-0">
                            {def.unit}
                          </span>
                        </div>
                        {evaluated && (
                          <p
                            className={`mt-1.5 text-xs font-bold ${
                              STATUS_BADGE[evaluated.status].text
                            }`}
                          >
                            → {evaluated.label}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="bg-white px-5 py-4 border-t border-[#EAE1D5] flex gap-3 sticky bottom-0">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3.5 rounded-2xl bg-[#FAF7F2] border border-[#DDD3C5] text-[#4A433B] font-bold text-base cursor-pointer"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3.5 rounded-2xl bg-[#1D6FA5] hover:bg-[#165A87] disabled:opacity-60 text-white font-extrabold text-lg transition cursor-pointer"
            >
              {saving ? '검진 기록과 파일 저장 중...' : '건강검진 저장하기'}
            </button>
          </div>
        </form>
      </div>

      {pdfScannerOpen && (
        <PhotoToPdfModal
          catName={cat.name}
          defaultTitle={`${cat.name}_건강검진_${checkupDate}`}
          targetDescription="이 건강검진 기록의 첨부 PDF로 추가됩니다"
          onConfirmPdf={async (pdfFile) => {
            setPendingFiles((prev) => [...prev, pdfFile]);
          }}
          onClose={() => setPdfScannerOpen(false)}
        />
      )}
    </div>
  );
}
