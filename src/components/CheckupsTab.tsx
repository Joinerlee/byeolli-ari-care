import { useRef, useState } from 'react';
import {
  CalendarClock,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FilePlus2,
  FileText,
  Pencil,
  Plus,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type { CatProfile, CheckupFile, HealthCheckup } from '../types';
import {
  CHECKUP_CATEGORIES,
  evaluateLabMarker,
  formatFileSize,
  formatKoreanDate,
  getTodayKST,
  LAB_MARKER_DEFS,
  STATUS_BADGE,
} from '../lib/healthGuide';
import { CheckupFormModal } from './CheckupFormModal';
import { PhotoToPdfModal } from './PhotoToPdfModal';

interface CheckupsTabProps {
  cat: CatProfile;
  checkups: HealthCheckup[];
  onSaveCheckup: (
    data: Omit<HealthCheckup, 'id' | 'created_at' | 'files'> & { id?: string },
    newFiles: File[]
  ) => Promise<void>;
  onAddFiles: (checkupId: string, files: File[]) => Promise<void>;
  onDeleteCheckup: (checkup: HealthCheckup) => Promise<void>;
  onDeleteFile: (file: CheckupFile) => Promise<void>;
  onOpenEmergency: () => void;
}

export function CheckupsTab({
  cat,
  checkups,
  onSaveCheckup,
  onAddFiles,
  onDeleteCheckup,
  onDeleteFile,
  onOpenEmergency,
}: CheckupsTabProps) {
  const catCheckups = checkups
    .filter((c) => c.cat_id === cat.id)
    .sort((a, b) => b.checkup_date.localeCompare(a.checkup_date));

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeCheckup =
    catCheckups.find((c) => c.id === selectedId) || catCheckups[0] || null;

  const [expandedCatKey, setExpandedCatKey] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCheckup, setEditingCheckup] = useState<HealthCheckup | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [quickPdfOpen, setQuickPdfOpen] = useState(false);

  const quickFileInputRef = useRef<HTMLInputElement>(null);

  const handleQuickPdfConfirm = async (pdfFile: File) => {
    if (activeCheckup && !activeCheckup.is_sample) {
      await onAddFiles(activeCheckup.id, [pdfFile]);
      return;
    }
    // 실제 검진이 아직 없으면 오늘 날짜로 새 검진 기록을 만들며 PDF 바로 저장
    await onSaveCheckup(
      {
        cat_id: cat.id,
        checkup_date: getTodayKST(),
        clinic_name: cat.primary_vet_name || '동물병원',
        weight_kg: cat.weight_kg,
        overall_status: 'good',
        vet_summary: '종이 검진표를 사진으로 찍어 PDF로 저장한 기록이에요.',
        home_care_tip: '',
        next_checkup_date: '',
        categories: CHECKUP_CATEGORIES.map((m) => ({
          key: m.key,
          status: 'good',
          comment: '',
        })),
        lab_values: [],
      },
      [pdfFile]
    );
  };

  const handleQuickAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!activeCheckup || files.length === 0) return;
    setUploadingFiles(true);
    try {
      await onAddFiles(activeCheckup.id, files);
    } finally {
      setUploadingFiles(false);
      e.target.value = '';
    }
  };

  // Weight delta compared to previous checkup
  const activeIndex = activeCheckup
    ? catCheckups.findIndex((c) => c.id === activeCheckup.id)
    : -1;
  const prevCheckup = activeIndex >= 0 ? catCheckups[activeIndex + 1] : undefined;
  const weightDiff =
    activeCheckup?.weight_kg && prevCheckup?.weight_kg
      ? Number((activeCheckup.weight_kg - prevCheckup.weight_kg).toFixed(2))
      : null;

  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <section className="warm-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#E8F4FC] text-[#1D6FA5] flex items-center justify-center shrink-0">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-extrabold text-[#1F1D1A]">
              {cat.name} 건강검진 · 파일 보관함
            </h2>
            <p className="mt-1 text-[15px] text-[#575047]">
              어려운 영문 검사표 대신 쉬운 말과 신호등으로 정리해 두고,
              다른 병원이나 응급실에서도 원본 PDF·사진을 바로 꺼내 보여줄 수 있어요.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={() => setQuickPdfOpen(true)}
            className="w-full min-h-[58px] rounded-2xl bg-[#E07A2F] hover:bg-[#C96820] active:scale-[0.98] text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
          >
            <Camera className="w-5 h-5" />
            종이 검진표 찍어서 PDF로 바로 저장
          </button>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setEditingCheckup(null);
                setFormOpen(true);
              }}
              className="min-h-[52px] rounded-2xl bg-[#1D6FA5] hover:bg-[#165A87] active:scale-[0.98] text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Plus className="w-5 h-5 stroke-[2.8]" />새 건강검진 상세 등록
            </button>
            <button
              type="button"
              onClick={onOpenEmergency}
              className="min-h-[52px] rounded-2xl bg-[#FDECEC] hover:bg-[#FADADA] border border-[#F3BABA] text-[#B52828] font-extrabold text-base flex items-center justify-center gap-2 transition cursor-pointer"
            >
              🏥 병원 제출용 카드 열기
            </button>
          </div>
        </div>
      </section>

      {/* Checkup Switcher Pills (if multiple records exist) */}
      {catCheckups.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {catCheckups.map((ck) => {
            const selected = activeCheckup?.id === ck.id;
            const badge = STATUS_BADGE[ck.overall_status];
            return (
              <button
                key={ck.id}
                type="button"
                onClick={() => setSelectedId(ck.id)}
                className={`px-4 py-2.5 rounded-2xl border-2 text-sm font-extrabold whitespace-nowrap flex items-center gap-2 transition cursor-pointer ${
                  selected
                    ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                    : 'bg-white text-[#4A433B] border-[#E4DACB] hover:bg-[#FAF7F2]'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${badge.dot}`} />
                {ck.checkup_date}
                {ck.clinic_name ? ` · ${ck.clinic_name}` : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* Active Checkup Friendly Breakdown */}
      {!activeCheckup ? (
        <section className="warm-card rounded-3xl p-8 text-center">
          <div className="text-4xl mb-2">🩺</div>
          <p className="text-lg font-extrabold text-[#1F1D1A]">
            아직 {cat.name}의 건강검진 기록이 없어요
          </p>
          <p className="mt-1.5 text-[15px] text-[#6B6257]">
            병원에서 받은 건강검진 PDF나 결과지 사진을 올려두시면,
            <br />
            언제 어느 병원에 가셔도 휴대폰에서 바로 꺼내 보여줄 수 있어요!
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {activeCheckup.is_sample && (
            <div className="rounded-2xl bg-[#FFF6E5] border border-[#F2CF8D] px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
              <p className="text-sm font-bold text-[#8A4A06]">
                💡 화면 이해를 돕기 위한 <strong>예시 검진</strong>이에요. 실제 검진 파일을 등록하거나 예시를 지우셔도 됩니다!
              </p>
              <button
                type="button"
                onClick={() => onDeleteCheckup(activeCheckup)}
                className="text-xs font-extrabold px-3 py-1.5 rounded-xl bg-white border border-[#E6C587] text-[#8A4A06] cursor-pointer"
              >
                예시 지우기
              </button>
            </div>
          )}

          {/* Overall Friendly Summary Card */}
          <section className="warm-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-extrabold border ${
                      STATUS_BADGE[activeCheckup.overall_status].bg
                    } ${STATUS_BADGE[activeCheckup.overall_status].text} ${
                      STATUS_BADGE[activeCheckup.overall_status].border
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        STATUS_BADGE[activeCheckup.overall_status].dot
                      }`}
                    />
                    전체 상태: {STATUS_BADGE[activeCheckup.overall_status].label}
                  </span>
                </div>
                <h3 className="mt-2 text-2xl font-extrabold text-[#1F1D1A]">
                  {formatKoreanDate(activeCheckup.checkup_date)} 검진
                </h3>
                <p className="text-[15px] text-[#575047] font-semibold">
                  {activeCheckup.clinic_name || '병원명 미입력'}
                  {activeCheckup.weight_kg && (
                    <span className="ml-2 text-[#1F1D1A]">
                      · 몸무게 {activeCheckup.weight_kg} kg
                      {weightDiff !== null && weightDiff !== 0 && (
                        <span
                          className={`ml-1 text-sm font-bold ${
                            weightDiff > 0 ? 'text-[#C96820]' : 'text-[#1D6FA5]'
                          }`}
                        >
                          ({weightDiff > 0 ? `+${weightDiff}` : weightDiff}kg)
                        </span>
                      )}
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingCheckup(activeCheckup);
                    setFormOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE6DA] border border-[#DDD3C5] text-sm font-bold text-[#3E3831] flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  수정
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('이 건강검진 기록과 첨부파일을 삭제할까요?')) {
                      onDeleteCheckup(activeCheckup);
                    }
                  }}
                  className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FDECEC] border border-[#DDD3C5] text-[#8E8478] hover:text-[#C93636] cursor-pointer"
                  aria-label="검진 삭제"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {activeCheckup.vet_summary && (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE1D5] p-4">
                <div className="text-xs font-extrabold text-[#7A7166] mb-1">
                  🩺 수의사 선생님 소견 요약
                </div>
                <p className="text-base text-[#1F1D1A] font-medium leading-relaxed">
                  {activeCheckup.vet_summary}
                </p>
              </div>
            )}

            {activeCheckup.home_care_tip && (
              <div className="rounded-2xl bg-[#EDF9F2] border border-[#BEE5CF] p-4">
                <div className="text-xs font-extrabold text-[#16653E] mb-1">
                  🏡 집에서 챙겨줄 점
                </div>
                <p className="text-base text-[#164E32] font-bold">
                  {activeCheckup.home_care_tip}
                </p>
              </div>
            )}

            {activeCheckup.next_checkup_date && (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFF3E6] text-[#9E4A0B] text-sm font-bold">
                <CalendarClock className="w-4 h-4" />
                다음 검진 권장일: {formatKoreanDate(activeCheckup.next_checkup_date)}
              </div>
            )}

            {/* Original Checkup Files Vault */}
            <div className="pt-3 border-t border-[#EFE7DC]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h4 className="text-base font-extrabold text-[#1F1D1A] flex items-center gap-1.5">
                  <FileText className="w-5 h-5 text-[#1D6FA5]" />
                  검진 원본 파일 (병원 제출용)
                </h4>
                <input
                  ref={quickFileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,application/pdf,image/*"
                  className="hidden"
                  onChange={handleQuickAttach}
                />
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setQuickPdfOpen(true)}
                    className="px-3 py-2 rounded-xl bg-[#FFF3E6] hover:bg-[#FFE6CC] text-[#A14B0C] font-extrabold text-sm flex items-center gap-1 transition cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    찍어서 PDF
                  </button>
                  <button
                    type="button"
                    disabled={uploadingFiles}
                    onClick={() => quickFileInputRef.current?.click()}
                    className="px-3 py-2 rounded-xl bg-[#E8F4FC] hover:bg-[#D6EAF9] text-[#145580] font-extrabold text-sm flex items-center gap-1 transition cursor-pointer"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    {uploadingFiles ? '올리는 중...' : '+ 파일 추가'}
                  </button>
                </div>
              </div>

              {!activeCheckup.files || activeCheckup.files.length === 0 ? (
                <div className="rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D8CEBF] p-4 text-center text-sm text-[#6E6459]">
                  첨부된 PDF나 결과지 사진이 아직 없어요. 위의{' '}
                  <strong>+ 파일 추가</strong> 버튼으로 바로 올려두세요!
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeCheckup.files.map((file) => {
                    const isImage = file.file_type.startsWith('image/');
                    return (
                      <div
                        key={file.id}
                        className="rounded-2xl bg-[#F4FAFE] border border-[#CFE7F9] p-3.5 flex items-center justify-between gap-3 flex-wrap"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {isImage ? (
                            <img
                              src={file.public_url}
                              alt={file.file_name}
                              className="w-12 h-12 rounded-xl object-cover border border-[#BFDDF3] shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-white border border-[#BFDDF3] flex items-center justify-center text-[#1D6FA5] font-extrabold text-xs shrink-0">
                              PDF
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-extrabold text-[15px] text-[#144668] truncate">
                              {file.file_name}
                            </div>
                            <div className="text-xs text-[#4D7896]">
                              {formatFileSize(file.file_size)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={file.public_url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-2 rounded-xl bg-[#1D6FA5] hover:bg-[#165A87] text-white font-bold text-sm flex items-center gap-1"
                          >
                            <ExternalLink className="w-4 h-4" />
                            보기
                          </a>
                          <a
                            href={file.public_url}
                            download={file.file_name}
                            className="px-3 py-2 rounded-xl bg-white border border-[#BBDDF4] text-[#145580] font-bold text-sm flex items-center gap-1"
                          >
                            <Download className="w-4 h-4" />
                            저장
                          </a>
                          <button
                            type="button"
                            aria-label="첨부파일 삭제"
                            onClick={() => {
                              if (window.confirm(`'${file.file_name}' 파일을 지울까요?`)) {
                                onDeleteFile(file);
                              }
                            }}
                            className="p-2 rounded-xl text-[#7CA2BD] hover:text-[#C93636] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* 6 Easy Body-Area Traffic Light Cards (NOT lab-like!) */}
          <section className="warm-card rounded-3xl p-5 sm:p-6">
            <h4 className="text-lg font-extrabold text-[#1F1D1A]">
              항목별 쉬운 건강 해설
            </h4>
            <p className="text-sm text-[#6B6257] mt-0.5 mb-4">
              각 카드를 누르면 쉬운 설명과 집에서 살펴볼 포인트를 알려드려요
            </p>

            <div className="space-y-3">
              {CHECKUP_CATEGORIES.map((meta) => {
                const entry = activeCheckup.categories.find(
                  (c) => c.key === meta.key
                ) || { key: meta.key, status: 'good' as const, comment: '' };
                const badge = STATUS_BADGE[entry.status];
                const isExpanded = expandedCatKey === meta.key;

                // Related lab markers entered for this category
                const relatedLabs = activeCheckup.lab_values
                  .filter((lv) => {
                    const def = LAB_MARKER_DEFS.find((d) => d.code === lv.code);
                    return def?.category === meta.key;
                  })
                  .map((lv) => ({
                    ...lv,
                    evalInfo: evaluateLabMarker(lv.code, lv.value),
                  }));

                return (
                  <div
                    key={meta.key}
                    className={`rounded-2xl border-2 overflow-hidden transition ${
                      isExpanded
                        ? 'border-[#D5C7B5] bg-white'
                        : 'border-[#EDE4D8] bg-[#FCFBF8]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCatKey(isExpanded ? null : meta.key)
                      }
                      className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xl">{meta.emoji}</span>
                          <span className="text-base sm:text-lg font-extrabold text-[#1F1D1A]">
                            {meta.title}
                          </span>
                          <span
                            className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${badge.bg} ${badge.text} ${badge.border}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[15px] text-[#4A433B]">
                          {entry.comment || meta.parentTips[entry.status]}
                        </p>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-[#7A7166] shrink-0" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-[#7A7166] shrink-0" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-2 border-t border-[#F0E8DD] bg-[#FAF7F2]/60 space-y-3">
                        <div className="text-sm text-[#575047]">
                          <strong className="text-[#1F1D1A]">💡 무엇을 보는 검사인가요?</strong>
                          <p className="mt-0.5">{meta.whatItMeans}</p>
                        </div>
                        <div className="text-sm text-[#575047]">
                          <strong className="text-[#1F1D1A]">🏡 집에서 살펴볼 점</strong>
                          <p className="mt-0.5">{meta.parentTips[entry.status]}</p>
                        </div>

                        {relatedLabs.length > 0 && (
                          <div className="pt-1 space-y-2">
                            <div className="text-xs font-extrabold text-[#6B6257]">
                              기록된 상세 수치 (병원 참고용)
                            </div>
                            {relatedLabs.map((rl) => {
                              const lb = STATUS_BADGE[rl.evalInfo.status];
                              return (
                                <div
                                  key={rl.code}
                                  className="rounded-xl bg-white border border-[#E5DDD2] p-3"
                                >
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="font-extrabold text-sm text-[#1F1D1A]">
                                      {rl.evalInfo.def?.koreanName || rl.code} ({rl.code})
                                    </span>
                                    <span
                                      className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${lb.bg} ${lb.text}`}
                                    >
                                      {rl.value} {rl.evalInfo.def?.unit} · {rl.evalInfo.label}
                                    </span>
                                  </div>
                                  {rl.evalInfo.def && (
                                    <p className="mt-1 text-xs text-[#6B6257]">
                                      {rl.evalInfo.def.plainExplain} (참고 범위:{' '}
                                      {rl.evalInfo.def.min}~{rl.evalInfo.def.max}{' '}
                                      {rl.evalInfo.def.unit})
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {formOpen && (
        <CheckupFormModal
          cat={cat}
          editing={editingCheckup}
          onSave={onSaveCheckup}
          onClose={() => setFormOpen(false)}
        />
      )}

      {quickPdfOpen && (
        <PhotoToPdfModal
          catName={cat.name}
          defaultTitle={`${cat.name}_건강검진_${
            activeCheckup && !activeCheckup.is_sample
              ? activeCheckup.checkup_date
              : getTodayKST()
          }`}
          targetDescription={
            activeCheckup && !activeCheckup.is_sample
              ? `${formatKoreanDate(activeCheckup.checkup_date)} 검진 (${activeCheckup.clinic_name}) 파일 보관함에 바로 추가됩니다`
              : `${cat.name}의 오늘 날짜 새 건강검진 기록으로 PDF가 바로 저장됩니다`
          }
          onConfirmPdf={handleQuickPdfConfirm}
          onClose={() => setQuickPdfOpen(false)}
        />
      )}
    </div>
  );
}
