import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Download,
  FileText,
  Image as ImageIcon,
  Trash2,
  X,
} from 'lucide-react';
import { convertPhotosToPdfFile, triggerFileDownload } from '../lib/pdfGenerator';
import { getTodayKST } from '../lib/healthGuide';

interface PageEntry {
  id: string;
  file: File;
  previewUrl: string;
}

export interface PhotoPdfSaveMeta {
  mode: 'new' | 'append';
  checkupDate: string;
  checkupTitle: string;
  clinicName: string;
}

interface PhotoToPdfModalProps {
  catName: string;
  defaultTitle?: string;
  defaultClinicName?: string;
  targetDescription?: string;
  allowSeparateCheckupChoice?: boolean;
  existingCheckupLabel?: string;
  onConfirmPdf: (pdfFile: File, meta?: PhotoPdfSaveMeta) => Promise<void>;
  onClose: () => void;
}

export function PhotoToPdfModal({
  catName,
  defaultTitle,
  defaultClinicName = '',
  targetDescription,
  allowSeparateCheckupChoice = false,
  existingCheckupLabel,
  onConfirmPdf,
  onClose,
}: PhotoToPdfModalProps) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const [pages, setPages] = useState<PageEntry[]>([]);
  const [saveMode, setSaveMode] = useState<'new' | 'append'>('new');
  const [checkupDate, setCheckupDate] = useState(getTodayKST());
  const [checkupTitle, setCheckupTitle] = useState('건강검진 결과');
  const [clinicName, setClinicName] = useState(defaultClinicName);
  const [docTitle, setDocTitle] = useState(
    defaultTitle || `${catName}_건강검진_${getTodayKST()}`
  );
  const [alsoDownload, setAlsoDownload] = useState(false);
  const [converting, setConverting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const pagesRef = useRef<PageEntry[]>([]);
  pagesRef.current = pages;
  useEffect(() => {
    return () => {
      for (const p of pagesRef.current) {
        URL.revokeObjectURL(p.previewUrl);
      }
    };
  }, []);

  const addFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    if (list.length === 0) return;
    setErrorMsg('');
    const next: PageEntry[] = list.map((file, idx) => ({
      id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPages((prev) => [...prev, ...next]);
    e.target.value = '';
  };

  const removePage = (id: string) => {
    setPages((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const movePage = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleCreatePdf = async () => {
    if (pages.length === 0 || converting) return;
    setConverting(true);
    setErrorMsg('');
    try {
      const fallbackName = `${catName}_${checkupTitle.trim() || '건강검진'}_${checkupDate}`;
      const cleanName = (docTitle.trim() || fallbackName).replace(
        /[\\/:*?"<>|]/g,
        '_'
      );
      const pdfFile = await convertPhotosToPdfFile(
        pages.map((p) => p.file),
        `${cleanName}.pdf`
      );
      if (alsoDownload) {
        triggerFileDownload(pdfFile);
      }
      await onConfirmPdf(pdfFile, {
        mode: allowSeparateCheckupChoice && existingCheckupLabel ? saveMode : 'new',
        checkupDate,
        checkupTitle: checkupTitle.trim() || '건강검진 결과',
        clinicName: clinicName.trim() || '동물병원',
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'PDF 변환 중 문제가 생겼어요.'
      );
    } finally {
      setConverting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="사진 찍어서 PDF 파일 만들기"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] overflow-y-auto"
    >
      <div className="min-h-screen px-3 py-5 flex items-start justify-center">
        <div className="w-full max-w-xl bg-[#FAF7F2] rounded-3xl overflow-hidden shadow-2xl border border-[#E5DACB]">
          {/* Header */}
          <div className="bg-white px-5 py-4 border-b border-[#EAE1D5] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#E8F4FC] text-[#1D6FA5] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#1F1D1A]">
                  사진 찍어서 PDF로 저장하기
                </h2>
                <p className="text-xs sm:text-sm text-[#6B6257]">
                  종이 검진표·진료내역을 여러 장 찍어도 깔끔한 PDF 1개로 합쳐드려요
                </p>
              </div>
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

          <div className="p-5 space-y-4">
            {/* Choice: Save as a brand-new separate checkup vs append to current */}
            {allowSeparateCheckupChoice ? (
              <div className="rounded-2xl bg-white border border-[#E2D8CA] p-4 space-y-3">
                <div className="text-sm font-extrabold text-[#1F1D1A]">
                  어떻게 보관할까요?
                </div>
                {existingCheckupLabel && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSaveMode('new')}
                      className={`py-2.5 px-3 rounded-xl text-sm font-extrabold border-2 transition cursor-pointer ${
                        saveMode === 'new'
                          ? 'bg-[#E8F7EF] border-[#1D7A4E] text-[#155938]'
                          : 'bg-[#FAF7F2] border-[#E4DACB] text-[#575047]'
                      }`}
                    >
                      ✨ 새 검진 기록으로 따로 저장
                    </button>
                    <button
                      type="button"
                      onClick={() => setSaveMode('append')}
                      className={`py-2.5 px-3 rounded-xl text-sm font-extrabold border-2 transition cursor-pointer ${
                        saveMode === 'append'
                          ? 'bg-[#E8F4FC] border-[#1D6FA5] text-[#145580]'
                          : 'bg-[#FAF7F2] border-[#E4DACB] text-[#575047]'
                      }`}
                    >
                      📎 기존 검진에 파일 추가
                    </button>
                  </div>
                )}

                {saveMode === 'new' || !existingCheckupLabel ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-[#6B6257] mb-1">
                        검진 날짜
                      </label>
                      <input
                        type="date"
                        value={checkupDate}
                        onChange={(e) => {
                          setCheckupDate(e.target.value);
                          setDocTitle(`${catName}_건강검진_${e.target.value}`);
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6B6257] mb-1">
                        검진 종류 / 제목
                      </label>
                      <input
                        type="text"
                        value={checkupTitle}
                        onChange={(e) => setCheckupTitle(e.target.value)}
                        placeholder="예: 혈액검사, 종합검진"
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-sm font-bold"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-[#6B6257] mb-1">
                        병원 이름 (선택)
                      </label>
                      <input
                        type="text"
                        value={clinicName}
                        onChange={(e) => setClinicName(e.target.value)}
                        placeholder="예: 해맑은 동물병원"
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-sm"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs font-bold text-[#145580] bg-[#F4FAFE] rounded-xl px-3 py-2">
                    📎 {existingCheckupLabel} 파일 보관함에 함께 추가됩니다.
                  </p>
                )}
              </div>
            ) : (
              targetDescription && (
                <div className="rounded-2xl bg-[#EDF9F2] border border-[#BEE5CF] px-4 py-2.5 text-sm font-bold text-[#16653E]">
                  📎 저장 위치: {targetDescription}
                </div>
              )
            )}

            {/* Hidden File Inputs */}
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={addFiles}
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={addFiles}
            />

            {/* Capture / Pick Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="min-h-[58px] rounded-2xl bg-[#E07A2F] hover:bg-[#C96820] active:scale-[0.98] text-white font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Camera className="w-5 h-5" />
                {pages.length === 0 ? '종이 결과지 바로 찍기' : '+ 다음 장 계속 찍기'}
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="min-h-[58px] rounded-2xl bg-white hover:bg-[#F3ECE2] border-2 border-[#DDD3C5] text-[#2F2A24] font-extrabold text-base flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <ImageIcon className="w-5 h-5 text-[#6E6459]" />
                앨범에서 여러 장 고르기
              </button>
            </div>

            {/* Scanned Pages Preview Grid */}
            {pages.length === 0 ? (
              <div className="rounded-2xl bg-white border-2 border-dashed border-[#DCD1C2] p-7 text-center">
                <div className="text-4xl mb-2">📄</div>
                <p className="text-base font-extrabold text-[#3E3831]">
                  아직 추가된 사진이 없어요
                </p>
                <p className="mt-1 text-sm text-[#6B6257]">
                  병원에서 받은 종이 검진표를 1장씩 찍거나 앨범에서 고르시면
                  <br />
                  A4 용지 크기에 딱 맞춘 <strong>PDF 파일 1개</strong>로 자동 저장됩니다!
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-[#1F1D1A]">
                    PDF에 들어갈 사진 ({pages.length}쪽)
                  </span>
                  <span className="text-xs font-semibold text-[#7A7166]">
                    화살표로 순서를 바꿀 수 있어요
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {pages.map((page, idx) => (
                    <div
                      key={page.id}
                      className="rounded-2xl bg-white border border-[#E2D8CA] overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-[3/4] bg-[#F5EFE7]">
                        <img
                          src={page.previewUrl}
                          alt={`${idx + 1}쪽 미리보기`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#1F1D1A]/80 text-white text-xs font-extrabold">
                          {idx + 1}쪽
                        </span>
                        <button
                          type="button"
                          onClick={() => removePage(page.id)}
                          aria-label={`${idx + 1}쪽 삭제`}
                          className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-white/90 hover:bg-[#FDECEC] text-[#575047] hover:text-[#C93636] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="p-1.5 flex items-center justify-between bg-[#FAF7F2] border-t border-[#EFE7DC]">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePage(idx, -1)}
                          aria-label="앞으로 이동"
                          className="p-1.5 rounded-lg bg-white border border-[#E2D8CA] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-bold text-[#6E6459]">순서</span>
                        <button
                          type="button"
                          disabled={idx === pages.length - 1}
                          onClick={() => movePage(idx, 1)}
                          aria-label="뒤로 이동"
                          className="p-1.5 rounded-lg bg-white border border-[#E2D8CA] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl bg-white border border-[#E2D8CA] p-4 space-y-3">
                  <div>
                    <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                      저장할 PDF 파일 이름
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base font-bold"
                      />
                      <span className="text-sm font-extrabold text-[#6B6257]">.pdf</span>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={alsoDownload}
                      onChange={(e) => setAlsoDownload(e.target.checked)}
                      className="w-5 h-5 accent-[#1D6FA5] rounded"
                    />
                    <span className="text-sm font-bold text-[#4A433B] flex items-center gap-1">
                      <Download className="w-4 h-4 text-[#1D6FA5]" />
                      수첩에 저장하면서 내 휴대폰에도 PDF 파일 바로 내려받기
                    </span>
                  </label>
                </div>
              </div>
            )}

            {errorMsg && (
              <p className="text-sm font-bold text-[#C93636] bg-[#FDECEC] px-4 py-2.5 rounded-xl">
                ⚠️ {errorMsg}
              </p>
            )}
          </div>

          {/* Footer */}
          <div className="bg-white px-5 py-4 border-t border-[#EAE1D5] flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3.5 rounded-2xl bg-[#FAF7F2] border border-[#DDD3C5] text-[#4A433B] font-bold text-base cursor-pointer"
            >
              닫기
            </button>
            <button
              type="button"
              disabled={pages.length === 0 || converting}
              onClick={handleCreatePdf}
              className="flex-1 py-3.5 rounded-2xl bg-[#1D6FA5] hover:bg-[#165A87] disabled:opacity-45 text-white font-extrabold text-base sm:text-lg transition cursor-pointer"
            >
              {converting
                ? '깔끔한 PDF로 만드는 중...'
                : `📄 사진 ${pages.length}장을 PDF로 저장하기`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
