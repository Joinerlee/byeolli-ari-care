import { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Trash2, X } from 'lucide-react';
import type { CatProfile, Medication, PillColor, PillShape } from '../types';
import {
  formatPillDescription,
  PILL_COLORS,
  PILL_SHAPES,
  PillVisualBadge,
} from './PillVisualBadge';

interface MedicationFormModalProps {
  cat: CatProfile;
  editing?: Medication | null;
  nextSortOrder: number;
  onSave: (
    med: Omit<Medication, 'id'> & { id?: string },
    photoFile?: File | null
  ) => Promise<void>;
  onClose: () => void;
}

const IMPRINT_QUICK_CHIPS = ['글자 없음', '분할선 -', '십자 +', '반 알 절단'];

export function MedicationFormModal({
  cat,
  editing,
  nextSortOrder,
  onSave,
  onClose,
}: MedicationFormModalProps) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(editing?.name || '');
  const [timeOfDay, setTimeOfDay] = useState<Medication['time_of_day']>(
    editing?.time_of_day || '아침'
  );
  const [dosage, setDosage] = useState(editing?.dosage || '');
  const [purpose, setPurpose] = useState(editing?.purpose || '');

  const [pillShape, setPillShape] = useState<PillShape>(
    editing?.pill_shape || '원형'
  );
  const [pillColor, setPillColor] = useState<PillColor>(
    editing?.pill_color || '하양'
  );
  const [pillImprint, setPillImprint] = useState(editing?.pill_imprint || '');

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState(editing?.photo_url || '');
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  const handlePhotoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (photoFile && photoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoFile(f);
    setPhotoPreview(URL.createObjectURL(f));
    setRemoveExistingPhoto(false);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave(
        {
          id: editing?.id,
          cat_id: cat.id,
          name: name.trim(),
          dosage: dosage.trim(),
          time_of_day: timeOfDay,
          active: true,
          sort_order: editing?.sort_order ?? nextSortOrder,
          pill_shape: pillShape,
          pill_color: pillColor,
          pill_imprint: pillImprint.trim(),
          purpose: purpose.trim(),
          photo_url: removeExistingPhoto ? '' : editing?.photo_url || '',
          photo_storage_path: removeExistingPhoto
            ? ''
            : editing?.photo_storage_path || '',
        },
        photoFile
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const liveDesc = formatPillDescription({
    pill_color: pillColor,
    pill_shape: pillShape,
    pill_imprint: pillImprint,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="약 영양제 등록 및 알약 식별 정보"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] overflow-y-auto"
    >
      <div className="min-h-screen px-3 py-5 flex items-start justify-center">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-xl bg-[#FAF7F2] rounded-3xl overflow-hidden shadow-2xl border border-[#E5DACB]"
        >
          {/* Header */}
          <div className="bg-white px-5 py-4 border-b border-[#EAE1D5] flex items-center justify-between sticky top-0 z-10">
            <div>
              <h2 className="text-xl font-extrabold text-[#1F1D1A]">
                {editing ? `${cat.name} 약 · 알약 정보 수정` : `${cat.name} 새 약 · 영양제 등록`}
              </h2>
              <p className="text-sm text-[#6B6257]">
                사람 약처럼 색깔·모양·적힌 글자를 적어두면 헷갈리지 않아요!
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="w-10 h-10 rounded-full bg-[#FAF7F2] hover:bg-[#EFE6DA] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-5">
            {/* Live Pill Preview Banner */}
            <div className="rounded-2xl bg-white border-2 border-[#DCE7F2] p-4 flex items-center gap-4">
              <PillVisualBadge
                shape={pillShape}
                color={pillColor}
                imprint={pillImprint}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-[#1D6FA5]">
                  👀 이렇게 보이는 약이에요 (실시간 미리보기)
                </div>
                <div className="text-base font-extrabold text-[#1F1D1A] truncate mt-0.5">
                  {name.trim() || '약 이름을 입력해 주세요'}
                </div>
                <div className="text-sm font-semibold text-[#575047]">
                  {liveDesc || '모양과 색깔을 선택해 보세요'}
                </div>
              </div>
            </div>

            {/* Basic Info */}
            <div className="bg-white rounded-2xl p-4 border border-[#E6DDD0] space-y-3.5">
              <div>
                <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                  약 또는 영양제 이름 *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="예: 잇몸 항생제 (클라바목스), 신장 보조제, 유산균"
                  className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base font-bold"
                />
              </div>

              <div>
                <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                  무슨 약인가요? (부모님이 이해하기 쉽게!)
                </label>
                <input
                  type="text"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="예: 잇몸 염증 가라앉히는 약, 속 편하게 하는 약"
                  className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                    먹이는 시간
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['아침', '점심', '저녁', '수시'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTimeOfDay(t)}
                        className={`py-2.5 rounded-xl text-sm font-bold border transition cursor-pointer ${
                          timeOfDay === t
                            ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                            : 'bg-[#FAF7F2] text-[#4A433B] border-[#DDD3C5]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                    먹이는 양
                  </label>
                  <input
                    type="text"
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="예: 반 알, 1포, 0.5mL"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
                  />
                </div>
              </div>
            </div>

            {/* Pill Visual Identification (Shape, Color, Imprint) */}
            <div className="bg-white rounded-2xl p-4 border border-[#E6DDD0] space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-[#1F1D1A]">
                  💊 알약 모양 · 색깔 · 적힌 글자 (식별 정보)
                </h3>
                <p className="text-xs sm:text-sm text-[#6B6257]">
                  사람 약처럼 겉모습을 기록해 두면 헷갈리지 않고, 다른 병원에서도 바로 알아봐요!
                </p>
              </div>

              {/* Shape */}
              <div>
                <label className="block text-sm font-bold text-[#4A433B] mb-1.5">
                  약 모양
                </label>
                <div className="flex flex-wrap gap-2">
                  {PILL_SHAPES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      onClick={() => setPillShape(s.value)}
                      className={`px-3.5 py-2 rounded-xl text-sm font-extrabold border-2 transition cursor-pointer ${
                        pillShape === s.value
                          ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                          : 'bg-[#FAF7F2] text-[#4A433B] border-[#E4DACB]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color */}
              <div>
                <label className="block text-sm font-bold text-[#4A433B] mb-1.5">
                  약 색깔
                </label>
                <div className="flex flex-wrap gap-2">
                  {PILL_COLORS.map((c) => {
                    const active = pillColor === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setPillColor(c.value)}
                        className={`px-3 py-2 rounded-xl text-sm font-bold border-2 flex items-center gap-1.5 transition cursor-pointer ${
                          active
                            ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                            : 'bg-[#FAF7F2] text-[#4A433B] border-[#E4DACB]'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border shrink-0"
                          style={{
                            backgroundColor: c.fill,
                            borderColor: c.border,
                          }}
                        />
                        {c.value}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Imprint text */}
              <div>
                <label className="block text-sm font-bold text-[#4A433B] mb-1">
                  알약에 적힌 글자 · 숫자 · 기호 (각인)
                </label>
                <input
                  type="text"
                  value={pillImprint}
                  onChange={(e) => setPillImprint(e.target.value)}
                  placeholder="예: CL50, 250, 분할선 -, 글자 없음"
                  className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base font-bold"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {IMPRINT_QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setPillImprint(chip)}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE6DA] border border-[#E2D8CA] text-xs font-bold text-[#575047] cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Actual Pill / Envelope Photo */}
              <div className="pt-2 border-t border-[#EFE7DC]">
                <label className="block text-sm font-bold text-[#4A433B] mb-1.5">
                  실제 알약 · 약봉투 사진 찍어두기 (선택)
                </label>
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handlePhotoPick}
                />
                <input
                  ref={galleryRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoPick}
                />

                {photoPreview ? (
                  <div className="flex items-center gap-3 bg-[#FAF7F2] rounded-2xl p-3 border border-[#E2D8CA]">
                    <img
                      src={photoPreview}
                      alt="약 사진 미리보기"
                      className="w-20 h-20 rounded-xl object-cover border border-[#D8CEBF] shrink-0"
                    />
                    <div className="flex-1 space-y-1.5">
                      <p className="text-sm font-bold text-[#1F1D1A]">약 사진이 첨부되었어요</p>
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoFile(null);
                          setPhotoPreview('');
                          setRemoveExistingPhoto(true);
                        }}
                        className="text-xs font-bold text-[#C93636] flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        사진 지우기
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => cameraRef.current?.click()}
                      className="py-3 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE6DA] border border-[#DDD3C5] text-sm font-extrabold text-[#3E3831] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-4 h-4 text-[#E07A2F]" />
                      약 사진 찍기
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryRef.current?.click()}
                      className="py-3 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE6DA] border border-[#DDD3C5] text-sm font-extrabold text-[#3E3831] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-[#1D6FA5]" />
                      앨범에서 선택
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="bg-white px-5 py-4 border-t border-[#EAE1D5] flex gap-2.5 sticky bottom-0">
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
              className="flex-1 py-3.5 rounded-2xl bg-[#1D7A4E] hover:bg-[#16623E] disabled:opacity-60 text-white font-extrabold text-lg transition cursor-pointer"
            >
              {saving ? '저장 중...' : '약 정보 저장하기'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
