import { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  HeartPulse,
  Phone,
  Pill,
  Printer,
  Utensils,
  X,
} from 'lucide-react';
import type {
  CatId,
  CatProfile,
  FoodItem,
  HealthCheckup,
  MealLog,
  Medication,
  MedicationLog,
  WaterLog,
} from '../types';
import {
  calculateCatAge,
  CHECKUP_CATEGORIES,
  formatKoreanDate,
  formatKoreanTime,
  getTodayKST,
  STATUS_BADGE,
} from '../lib/healthGuide';
import {
  downloadSingleCheckupPdf,
  downloadVetPassportPdf,
} from '../lib/vetReportPdf';
import { formatPillDescription, PillVisualBadge } from './PillVisualBadge';

interface EmergencyPassportModalProps {
  cats: CatProfile[];
  initialCatId: CatId;
  waterLogs: WaterLog[];
  foodItems: FoodItem[];
  mealLogs: MealLog[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
  checkups: HealthCheckup[];
  onClose: () => void;
}

export function EmergencyPassportModal({
  cats,
  initialCatId,
  waterLogs,
  foodItems,
  mealLogs,
  medications,
  medicationLogs,
  checkups,
  onClose,
}: EmergencyPassportModalProps) {
  const [selectedId, setSelectedId] = useState<CatId | 'all'>(initialCatId);
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState('');

  const today = getTodayKST();
  const visibleCats =
    selectedId === 'all' ? cats : cats.filter((c) => c.id === selectedId);

  const handleDownloadFullVetPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setPdfNotice('');
    try {
      const res = await downloadVetPassportPdf({
        cats: visibleCats,
        waterLogs,
        foodItems,
        mealLogs,
        medications,
        medicationLogs,
        checkups,
      });
      setPdfNotice(
        `✅ '${res.fileName}' 다운 완료! (총 ${res.totalPages}쪽${
          res.mergedAttachmentCount > 0
            ? ` · 최근 검진 첨부파일 ${res.mergedAttachmentCount}건 자동 합본`
            : ''
        })`
      );
    } catch (err) {
      setPdfNotice(
        `⚠️ PDF 생성 중 문제가 생겼어요: ${err instanceof Error ? err.message : ''}`
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleCopyUrl = async () => {
    try {
      const url = `${window.location.origin}${window.location.pathname}?mode=emergency`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // fallback ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="병원 응급 제출용 건강 카드"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] overflow-y-auto"
    >
      <div className="min-h-screen px-3 py-4 sm:py-8 flex items-start justify-center">
        <div className="w-full max-w-2xl bg-[#FAF7F2] rounded-3xl overflow-hidden shadow-2xl border border-[#E5DACB]">
          {/* Header */}
          <div className="bg-[#B83232] text-white px-5 py-4 flex items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-2.5">
              <HeartPulse className="w-6 h-6 shrink-0" />
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold leading-tight">
                  병원 · 응급 제출용 건강 카드
                </h2>
                <p className="text-xs sm:text-sm text-white/90">
                  다른 병원이나 응급실 접수 시 이 화면을 바로 보여주세요
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Controls & Huge One-Tap Vet PDF Download Button */}
          <div className="px-4 sm:px-6 pt-4 pb-2 space-y-3 no-print">
            {/* Primary Big One-Tap PDF Download Button for Parents */}
            <div className="rounded-2xl bg-white border-2 border-[#C93636]/25 p-3.5 sm:p-4 space-y-2 shadow-xs">
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={handleDownloadFullVetPdf}
                className="w-full min-h-[58px] rounded-2xl bg-[#1D6FA5] hover:bg-[#155987] active:scale-[0.98] disabled:opacity-60 text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 shadow-sm transition cursor-pointer px-4"
              >
                <Download className="w-5 h-5 shrink-0" />
                {downloadingPdf
                  ? '병원 제출용 PDF 만드는 중... (잠시만요)'
                  : `병원 제출용 PDF 바로 다운 (${
                      selectedId === 'all'
                        ? '별리·아리 전체'
                        : visibleCats[0]?.name || ''
                    } + 최근 검진)`}
              </button>
              <p className="text-xs sm:text-sm text-[#575047] text-center font-medium">
                생일 · 알레르기 · 복용약(알약 모양) · 최근 건강검진 상세 · 첨부 검진 PDF까지{' '}
                <strong className="text-[#144668]">A4 PDF 양식 1개</strong>로 바로 내려받아요!
              </p>
              {pdfNotice && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-extrabold text-center ${
                    pdfNotice.startsWith('✅')
                      ? 'bg-[#E8F7EF] text-[#155938] border border-[#9EDBB9]'
                      : 'bg-[#FDECEC] text-[#B52828] border border-[#F3BABA]'
                  }`}
                >
                  {pdfNotice}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                {cats.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`px-4 py-2 rounded-xl font-bold text-[15px] border transition cursor-pointer ${
                      selectedId === c.id
                        ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                        : 'bg-white text-[#4A433B] border-[#DDD3C5] hover:bg-[#F3ECE2]'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedId('all')}
                  className={`px-4 py-2 rounded-xl font-bold text-[15px] border transition cursor-pointer ${
                    selectedId === 'all'
                      ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                      : 'bg-white text-[#4A433B] border-[#DDD3C5] hover:bg-[#F3ECE2]'
                  }`}
                >
                  둘 다 보기
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#DDD3C5] hover:bg-[#F3ECE2] text-[#332E28] text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-[#1D7A4E]" />
                      주소 복사됨
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      링크 복사
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#DDD3C5] hover:bg-[#F3ECE2] text-[#332E28] text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  인쇄
                </button>
              </div>
            </div>
          </div>

          {/* Cat Cards */}
          <div className="p-4 sm:p-6 space-y-6">
            {visibleCats.map((cat) => {
              const ageInfo = calculateCatAge(cat.birthday);
              const catFoods = foodItems.filter((f) => f.cat_id === cat.id && f.active);
              const todayMeals = mealLogs
                .filter((m) => m.cat_id === cat.id && m.log_date === today)
                .sort((a, b) => b.logged_at.localeCompare(a.logged_at));
              const catMeds = medications.filter((m) => m.cat_id === cat.id && m.active);
              const todayTakenIds = new Set(
                medicationLogs
                  .filter((l) => l.cat_id === cat.id && l.log_date === today)
                  .map((l) => l.medication_id)
              );
              const catCheckups = checkups
                .filter((ck) => ck.cat_id === cat.id)
                .sort((a, b) => b.checkup_date.localeCompare(a.checkup_date));
              const latestCheckup = catCheckups[0];
              const allFiles = catCheckups.flatMap((ck) =>
                (ck.files || []).map((f) => ({
                  ...f,
                  checkupDate: ck.checkup_date,
                  clinicName: ck.clinic_name,
                }))
              );
              const isCheese = cat.theme_key === 'cheese';

              return (
                <div
                  key={cat.id}
                  className="bg-white rounded-3xl border-2 border-[#E6DACB] p-5 sm:p-6 space-y-5 print-only-clean"
                >
                  {/* Profile Header */}
                  <div className="flex items-center gap-4">
                    <img
                      src={cat.avatar_key === 'byeolli' ? './images/byeolli.jpg' : './images/ari.jpg'}
                      alt={cat.name}
                      className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 shrink-0 ${
                        isCheese ? 'border-[#F2C79B]' : 'border-[#C6D0E3]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-2xl font-extrabold text-[#1F1D1A]">{cat.name}</h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-sm font-bold ${
                            isCheese
                              ? 'bg-[#FFF3E6] text-[#B85A14]'
                              : 'bg-[#EEF1F7] text-[#2D3548]'
                          }`}
                        >
                          {cat.coat_type}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-start gap-1.5 text-[15px] font-bold text-[#1F1D1A] leading-snug">
                        <Calendar className="w-4 h-4 text-[#E07A2F] shrink-0 mt-0.5" />
                        <div>
                          {cat.birthday ? (
                            <>
                              <span>{ageInfo.birthdayLabel}</span>{' '}
                              <span className="text-[#E07A2F]">({ageInfo.ageText})</span>
                            </>
                          ) : (
                            <span className="text-[#B85A14]">
                              생일 미등록 (병원·정보 탭에서 등록)
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-1 text-[15px] text-[#575047]">
                        몸무게 <strong>{cat.weight_kg ? `${cat.weight_kg} kg` : '미입력'}</strong> ·{' '}
                        {cat.gender} ({cat.neutered ? '중성화 완료' : '중성화 안 함'})
                      </p>
                    </div>
                  </div>

                  {/* Vital Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="bg-[#FAF7F2] rounded-2xl p-3 border border-[#EFE6DA]">
                      <div className="text-xs font-semibold text-[#7A7166]">혈액형</div>
                      <div className="text-base font-bold text-[#1F1D1A] mt-0.5">
                        {cat.blood_type || '미확인'}
                      </div>
                    </div>
                    <div className="bg-[#FAF7F2] rounded-2xl p-3 border border-[#EFE6DA]">
                      <div className="text-xs font-semibold text-[#7A7166]">내장칩(마이크로칩)</div>
                      <div className="text-base font-bold text-[#1F1D1A] mt-0.5 break-all">
                        {cat.microchip_no || '미등록'}
                      </div>
                    </div>
                    <div className="bg-[#FAF7F2] rounded-2xl p-3 border border-[#EFE6DA] col-span-2 sm:col-span-1">
                      <div className="text-xs font-semibold text-[#7A7166]">단골 병원</div>
                      <div className="text-base font-bold text-[#1F1D1A] mt-0.5">
                        {cat.primary_vet_name || '미등록'}
                      </div>
                      {cat.primary_vet_phone && (
                        <a
                          href={`tel:${cat.primary_vet_phone}`}
                          className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-[#1D6FA5] underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {cat.primary_vet_phone}
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Allergies & Chronic Conditions */}
                  <div className="rounded-2xl bg-[#FFF6EB] border border-[#F5D6B0] p-4">
                    <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#9A4A07] mb-1">
                      <AlertTriangle className="w-4 h-4" />
                      알레르기 · 기저질환 · 주의사항
                    </div>
                    <p className="text-[15px] text-[#2D2822] font-medium">
                      • 알레르기: {cat.allergies || '특이사항 없음'}
                    </p>
                    {cat.chronic_conditions && (
                      <p className="text-[15px] text-[#B52828] font-bold mt-1">
                        • 기저질환/병력: {cat.chronic_conditions}
                      </p>
                    )}
                    {cat.notes && (
                      <p className="text-sm text-[#575047] mt-1">• 참고 메모: {cat.notes}</p>
                    )}
                  </div>

                  {/* Diet / Regular Food & Today's Meals */}
                  <div>
                    <h4 className="text-base font-extrabold text-[#1F1D1A] flex items-center gap-1.5 mb-2">
                      <Utensils className="w-4 h-4 text-[#D96B1F]" />
                      평소 먹는 사료 · 오늘 식사 내역
                    </h4>
                    <div className="bg-[#FAF7F2] rounded-2xl p-3.5 border border-[#EFE6DA] space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {catFoods.map((f) => (
                          <span
                            key={f.id}
                            className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E2D8CA] text-[#3E3831]"
                          >
                            [{f.category}] {f.name} ({f.default_amount})
                          </span>
                        ))}
                      </div>
                      {todayMeals.length > 0 ? (
                        <div className="pt-1.5 border-t border-[#EAE1D5] text-sm text-[#3E3831] space-y-1">
                          <div className="text-xs font-extrabold text-[#7A7166]">
                            오늘 섭취 기록 ({todayMeals.length}회)
                          </div>
                          {todayMeals.map((m) => (
                            <div key={m.id}>
                              • {formatKoreanTime(m.logged_at)} —{' '}
                              <strong>{m.food_name}</strong> ({m.amount_label} · {m.appetite})
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#7A7166]">오늘 등록된 식사 기록 없음</p>
                      )}
                    </div>
                  </div>

                  {/* Current Medications (with Pill Visual Identification!) */}
                  <div>
                    <h4 className="text-base font-extrabold text-[#1F1D1A] flex items-center gap-1.5 mb-2">
                      <Pill className="w-4 h-4 text-[#1D7A4E]" />
                      현재 복용 중인 약 · 알약 모양 식별 정보
                    </h4>
                    {catMeds.length === 0 ? (
                      <p className="text-sm text-[#7A7166] bg-[#FAF7F2] rounded-xl p-3">
                        등록된 상시 복용 약이 없어요.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {catMeds.map((m) => {
                          const takenToday = todayTakenIds.has(m.id);
                          const pillDesc = formatPillDescription(m);
                          const hasPillInfo = Boolean(
                            m.pill_shape || m.pill_color || m.pill_imprint
                          );
                          return (
                            <div
                              key={m.id}
                              className="bg-[#FAF7F2] rounded-2xl px-3.5 py-3 border border-[#EFE6DA] space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-block text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-white border border-[#E2D8CA] text-[#575047]">
                                  {m.time_of_day}
                                </span>
                                <span
                                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                                    takenToday
                                      ? 'bg-[#E8F7EF] text-[#16653E]'
                                      : 'bg-[#F3ECE2] text-[#6E6459]'
                                  }`}
                                >
                                  {takenToday ? '오늘 복용함' : '오늘 미복용'}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 min-w-0">
                                {hasPillInfo && (
                                  <PillVisualBadge
                                    shape={m.pill_shape || '원형'}
                                    color={m.pill_color || '하양'}
                                    imprint={m.pill_imprint || ''}
                                    size="sm"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="font-extrabold text-[15px] text-[#1F1D1A] leading-snug">
                                    {m.name}
                                    {m.dosage && (
                                      <span className="text-sm font-semibold text-[#575047] ml-1.5 whitespace-nowrap">
                                        ({m.dosage})
                                      </span>
                                    )}
                                  </div>
                                  {pillDesc && (
                                    <div className="text-xs font-bold text-[#4A433B] mt-0.5">
                                      외형: {pillDesc}
                                    </div>
                                  )}
                                  {m.purpose && (
                                    <div className="text-xs font-bold text-[#1D6FA5] mt-0.5">
                                      용도: {m.purpose}
                                    </div>
                                  )}
                                </div>
                              </div>
                              {m.photo_url && (
                                <a
                                  href={m.photo_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#1D6FA5] underline no-print"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  실제 약 · 봉투 사진 열기
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Latest Checkup + All Original Checkup Files */}
                  <div>
                    <h4 className="text-base font-extrabold text-[#1F1D1A] flex items-center gap-1.5 mb-2">
                      <FileText className="w-4 h-4 text-[#1D6FA5]" />
                      최근 건강검진 요약 & PDF 원본 파일
                    </h4>

                    {latestCheckup ? (
                      <div className="rounded-2xl bg-[#F8FAFC] border border-[#DCE5F0] p-4 space-y-2.5">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="font-extrabold text-[15px] text-[#1F1D1A]">
                            {latestCheckup.title || '최근 건강검진'} ·{' '}
                            {formatKoreanDate(latestCheckup.checkup_date)} (
                            {latestCheckup.clinic_name || '병원명 미입력'})
                          </div>
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                              STATUS_BADGE[latestCheckup.overall_status].bg
                            } ${STATUS_BADGE[latestCheckup.overall_status].text} ${
                              STATUS_BADGE[latestCheckup.overall_status].border
                            }`}
                          >
                            {STATUS_BADGE[latestCheckup.overall_status].label}
                          </span>
                        </div>
                        {latestCheckup.vet_summary && (
                          <p className="text-[15px] text-[#332E28] leading-relaxed">
                            {latestCheckup.vet_summary}
                          </p>
                        )}
                        {/* 6-area quick traffic lights inside passport */}
                        <div className="flex flex-wrap gap-1.5">
                          {CHECKUP_CATEGORIES.map((meta) => {
                            const found = latestCheckup.categories.find(
                              (c) => c.key === meta.key
                            );
                            const st = STATUS_BADGE[found?.status || 'good'];
                            return (
                              <span
                                key={meta.key}
                                className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${st.bg} ${st.text} ${st.border}`}
                              >
                                {meta.title}: {st.short}
                              </span>
                            );
                          })}
                        </div>
                        {latestCheckup.lab_values.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {latestCheckup.lab_values.map((lv) => (
                              <span
                                key={lv.code}
                                className="text-xs font-bold bg-white border border-[#D4DFEC] px-2.5 py-1 rounded-lg text-[#2C3E50]"
                              >
                                {lv.code}: {lv.value}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-[#7A7166] bg-[#FAF7F2] rounded-xl p-3">
                        등록된 건강검진 기록이 아직 없어요.
                      </p>
                    )}

                    {/* Past saved checkups quick PDF buttons (when 2+ checkups exist) */}
                    {catCheckups.length > 1 && (
                      <div className="mt-3 space-y-1.5 no-print">
                        <p className="text-xs font-bold text-[#575047]">
                          📚 따로 저장된 과거 검진 이력 ({catCheckups.length}건)
                        </p>
                        {catCheckups.slice(1).map((past) => (
                          <div
                            key={past.id}
                            className="flex items-center justify-between gap-2 bg-[#FAF7F2] rounded-xl px-3 py-2 border border-[#EAE1D5]"
                          >
                            <div className="min-w-0 text-sm">
                              <span className="font-bold text-[#1F1D1A]">
                                {past.title || '건강검진'}
                              </span>
                              <span className="text-xs text-[#6B6257] ml-1.5">
                                {formatKoreanDate(past.checkup_date)} · {past.clinic_name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => downloadSingleCheckupPdf(cat, past)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-[#D4DFEC] text-[#145580] text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              PDF
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Direct Checkup File Links */}
                    {allFiles.length > 0 && (
                      <div className="mt-3 space-y-2 no-print">
                        <p className="text-xs font-bold text-[#575047]">
                          📎 바로 열 수 있는 검진 PDF · 원본 파일 ({allFiles.length}건)
                        </p>
                        {allFiles.map((file) => (
                          <a
                            key={file.id}
                            href={file.public_url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between gap-3 bg-[#E8F4FC] hover:bg-[#D9ECF9] border border-[#BADDF5] rounded-xl px-4 py-3 text-[#144F75] font-bold text-[15px] transition"
                          >
                            <div className="min-w-0">
                              <div className="truncate">{file.file_name}</div>
                              <div className="text-xs font-medium text-[#2F6D96]">
                                {formatKoreanDate(file.checkupDate)} · {file.clinicName || '검진 파일'}
                              </div>
                            </div>
                            <ExternalLink className="w-5 h-5 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
