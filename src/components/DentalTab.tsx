import { useRef, useState } from 'react';
import {
  Camera,
  Columns2,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import type { CatProfile, DentalPhoto, DentalStatus } from '../types';
import {
  DENTAL_STATUS_META,
  formatKoreanDate,
  getTodayKST,
} from '../lib/healthGuide';

interface DentalTabProps {
  cat: CatProfile;
  photos: DentalPhoto[];
  onAddPhoto: (
    file: File,
    meta: {
      photo_date: string;
      area_tag: DentalPhoto['area_tag'];
      status_tag: DentalStatus;
      memo: string;
    }
  ) => Promise<void>;
  onDeletePhoto: (photo: DentalPhoto) => Promise<void>;
}

const AREA_TAGS: DentalPhoto['area_tag'][] = [
  '전체',
  '왼쪽 어금니',
  '오른쪽 어금니',
  '앞니·송곳니',
  '잇몸',
];

const STATUS_OPTIONS: DentalStatus[] = ['good', 'brushed', 'watch', 'alert'];

export function DentalTab({
  cat,
  photos,
  onAddPhoto,
  onDeletePhoto,
}: DentalTabProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const catPhotos = photos
    .filter((p) => p.cat_id === cat.id)
    .sort((a, b) => b.photo_date.localeCompare(a.photo_date) || b.created_at.localeCompare(a.created_at));

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [photoDate, setPhotoDate] = useState(getTodayKST());
  const [areaTag, setAreaTag] = useState<DentalPhoto['area_tag']>('전체');
  const [statusTag, setStatusTag] = useState<DentalStatus>('good');
  const [memo, setMemo] = useState('');
  const [uploading, setUploading] = useState(false);

  const [compareMode, setCompareMode] = useState(false);
  const [compareLeftId, setCompareLeftId] = useState('');
  const [compareRightId, setCompareRightId] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState<DentalPhoto | null>(null);

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPhotoDate(getTodayKST());
    e.target.value = '';
  };

  const handleCancelUpload = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(null);
    setPreviewUrl('');
    setMemo('');
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingFile || uploading) return;
    setUploading(true);
    try {
      await onAddPhoto(pendingFile, {
        photo_date: photoDate,
        area_tag: areaTag,
        status_tag: statusTag,
        memo: memo.trim(),
      });
      handleCancelUpload();
    } finally {
      setUploading(false);
    }
  };

  const toggleCompare = () => {
    if (!compareMode && catPhotos.length >= 2) {
      setCompareLeftId(catPhotos[catPhotos.length - 1].id);
      setCompareRightId(catPhotos[0].id);
    }
    setCompareMode((v) => !v);
  };

  const leftPhoto = catPhotos.find((p) => p.id === compareLeftId) || catPhotos[catPhotos.length - 1];
  const rightPhoto = catPhotos.find((p) => p.id === compareRightId) || catPhotos[0];

  return (
    <div className="space-y-5">
      {/* Intro & Camera Action Card */}
      <section className="warm-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FFF3E6] text-[#D96B1F] flex items-center justify-center text-2xl shrink-0">
            🦷
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#1F1D1A]">
              {cat.name} 치아 · 잇몸 사진첩
            </h2>
            <p className="mt-1 text-[15px] text-[#575047]">
              입술을 살짝 들었을 때 사진을 찍어두면, 잇몸이 붉어지거나 치석이 늘었는지
              예전 사진과 한눈에 비교할 수 있어요.
            </p>
          </div>
        </div>

        {/* Hidden Inputs: one with capture="environment", one for gallery */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFilePicked}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFilePicked}
        />

        {!pendingFile ? (
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-[60px] rounded-2xl bg-[#E07A2F] hover:bg-[#C96820] active:scale-[0.98] text-white font-extrabold text-lg flex items-center justify-center gap-2.5 shadow-sm transition cursor-pointer"
            >
              <Camera className="w-6 h-6" />
              지금 치아 사진 찍기
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="min-h-[60px] rounded-2xl bg-[#FAF7F2] hover:bg-[#F1E8DC] border-2 border-[#E2D6C5] text-[#2F2A24] font-extrabold text-lg flex items-center justify-center gap-2.5 transition cursor-pointer"
            >
              <ImageIcon className="w-6 h-6 text-[#7A6B5D]" />
              앨범에서 사진 고르기
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSavePhoto}
            className="mt-5 rounded-2xl bg-[#FAF7F2] border-2 border-[#E9DAC5] p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-lg font-extrabold text-[#1F1D1A]">
                사진 확인 후 저장해 주세요
              </span>
              <button
                type="button"
                onClick={handleCancelUpload}
                className="text-sm font-bold text-[#7A7166] hover:text-[#1F1D1A] cursor-pointer"
              >
                취소
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-black/5 max-h-72 flex items-center justify-center border border-[#E0D5C5]">
              <img
                src={previewUrl}
                alt="치아 사진 미리보기"
                className="max-h-72 w-full object-contain"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#4A433B] mb-1.5">
                찍은 날짜
              </label>
              <input
                type="date"
                value={photoDate}
                onChange={(e) => setPhotoDate(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white border border-[#D8CEBF] text-base font-semibold"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#4A433B] mb-1.5">
                어느 쪽 치아인가요?
              </label>
              <div className="flex flex-wrap gap-2">
                {AREA_TAGS.map((area) => (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setAreaTag(area)}
                    className={`px-3.5 py-2.5 rounded-xl text-[15px] font-bold border-2 transition cursor-pointer ${
                      areaTag === area
                        ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                        : 'bg-white text-[#4A433B] border-[#DDD3C5]'
                    }`}
                  >
                    {area}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-[#4A433B] mb-1.5">
                눈으로 보기에 어떤가요?
              </label>
              <div className="grid grid-cols-2 gap-2">
                {STATUS_OPTIONS.map((st) => {
                  const meta = DENTAL_STATUS_META[st];
                  const active = statusTag === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusTag(st)}
                      className={`py-3 px-3 rounded-xl text-[15px] font-extrabold border-2 transition cursor-pointer ${
                        active
                          ? `${meta.bg} ${meta.text} border-current shadow-sm`
                          : 'bg-white text-[#4A433B] border-[#DDD3C5]'
                      }`}
                    >
                      {meta.emoji} {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-[#4A433B] mb-1.5">
                메모 (선택)
              </label>
              <input
                type="text"
                placeholder="예: 오른쪽 어금니 잇몸이 살짝 붉은 것 같아 기록"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-white border border-[#D8CEBF] text-base"
              />
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="w-full min-h-[56px] rounded-2xl bg-[#1D7A4E] hover:bg-[#16623E] disabled:opacity-60 text-white font-extrabold text-lg transition cursor-pointer"
            >
              {uploading ? '사진을 안전하게 저장 중...' : '치아 사진 저장하기'}
            </button>
          </form>
        )}
      </section>

      {/* Side-by-Side Before/After Comparison */}
      {catPhotos.length >= 2 && (
        <section className="warm-card rounded-3xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-extrabold text-[#1F1D1A] flex items-center gap-2">
                <Columns2 className="w-5 h-5 text-[#1D6FA5]" />
                예전 사진과 나란히 비교하기
              </h3>
              <p className="text-sm text-[#6B6257]">
                치석이나 잇몸 색 변화를 한눈에 비교해 보세요
              </p>
            </div>
            <button
              type="button"
              onClick={toggleCompare}
              className={`px-4 py-2.5 rounded-xl font-bold text-sm border transition cursor-pointer shrink-0 ${
                compareMode
                  ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                  : 'bg-[#FAF7F2] text-[#2F2A24] border-[#DDD3C5]'
              }`}
            >
              {compareMode ? '비교 닫기' : '비교 켜기'}
            </button>
          </div>

          {compareMode && leftPhoto && rightPhoto && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { label: '이전 사진', value: leftPhoto, setId: setCompareLeftId },
                { label: '최근 사진', value: rightPhoto, setId: setCompareRightId },
              ].map((slot) => (
                <div key={slot.label} className="space-y-2">
                  <select
                    value={slot.value.id}
                    onChange={(e) => slot.setId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-sm font-bold"
                  >
                    {catPhotos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.photo_date} ({p.area_tag})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setLightboxPhoto(slot.value)}
                    className="w-full aspect-square rounded-2xl overflow-hidden border border-[#E4DACB] bg-[#FAF7F2] cursor-pointer"
                  >
                    <img
                      src={slot.value.public_url}
                      alt={slot.value.area_tag}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <p className="text-xs font-bold text-[#575047] text-center">
                    {DENTAL_STATUS_META[slot.value.status_tag].emoji}{' '}
                    {DENTAL_STATUS_META[slot.value.status_tag].label}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Photo Timeline Gallery */}
      <section className="space-y-3">
        <h3 className="text-lg font-extrabold text-[#1F1D1A] px-1">
          기록된 치아 사진 ({catPhotos.length}장)
        </h3>

        {catPhotos.length === 0 ? (
          <div className="warm-card rounded-3xl p-8 text-center">
            <div className="text-4xl mb-2">📸</div>
            <p className="text-base font-bold text-[#3E3831]">
              아직 {cat.name}의 치아 사진이 없어요
            </p>
            <p className="mt-1 text-sm text-[#6B6257]">
              위의 주황색 버튼을 눌러 첫 치아 사진을 남겨두시면,
              <br />
              나중에 병원에 갔을 때 수의사 선생님께 보여드리기도 아주 좋아요!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {catPhotos.map((photo) => {
              const st = DENTAL_STATUS_META[photo.status_tag];
              return (
                <article
                  key={photo.id}
                  className="warm-card rounded-3xl overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxPhoto(photo)}
                    className="relative aspect-[4/3] w-full bg-[#F5EFE7] overflow-hidden group cursor-pointer"
                  >
                    <img
                      src={photo.public_url}
                      alt={`${cat.name} 치아 ${photo.photo_date}`}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-200"
                    />
                    <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-xl bg-black/60 text-white text-xs font-bold flex items-center gap-1">
                      <ZoomIn className="w-3.5 h-3.5" />
                      크게 보기
                    </span>
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                    <div>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-base font-extrabold text-[#1F1D1A]">
                          {formatKoreanDate(photo.photo_date)}
                        </span>
                        <span
                          className={`text-xs font-extrabold px-2.5 py-1 rounded-full border ${st.bg} ${st.text} ${st.border}`}
                        >
                          {st.emoji} {st.label}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#6E6459]">
                        부위: {photo.area_tag}
                      </p>
                      {photo.memo && (
                        <p className="mt-1.5 text-[15px] text-[#332E28] bg-[#FAF7F2] rounded-xl px-3 py-2">
                          {photo.memo}
                        </p>
                      )}
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('이 치아 사진을 삭제할까요?')) {
                            onDeletePhoto(photo);
                          }
                        }}
                        className="text-xs font-bold text-[#9E9386] hover:text-[#C93636] flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        삭제
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Lightbox Full-Screen Viewer */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            className="self-end mb-3 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxPhoto.public_url}
            alt="치아 사진 확대"
            className="max-h-[75vh] max-w-full rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <div
            className="mt-3 text-center text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-extrabold text-lg">
              {formatKoreanDate(lightboxPhoto.photo_date)} · {lightboxPhoto.area_tag}
            </p>
            {lightboxPhoto.memo && (
              <p className="mt-1 text-sm text-white/85 flex items-center justify-center gap-1">
                <Sparkles className="w-4 h-4" />
                {lightboxPhoto.memo}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
