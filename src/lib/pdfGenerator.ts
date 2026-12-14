import { jsPDF } from 'jspdf';

/**
 * 휴대폰 카메라로 찍은 1장 또는 여러 장의 검진 결과지/처방전 사진을
 * 병원 제출용 깔끔한 A4 PDF 파일 1개로 자동 변환합니다.
 */
async function fileToCleanJpegDataUrl(
  file: File
): Promise<{ dataUrl: string; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('이미지를 불러오지 못했어요.'));
      el.src = objectUrl;
    });

    // 가독성 좋은 A4 스캔 해상도 (글자가 선명하게 읽히면서 용량은 적당하게 유지)
    const maxDim = 1800;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('이미지 변환 중 오류가 발생했어요.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    return { dataUrl, width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function convertPhotosToPdfFile(
  photoFiles: File[],
  outputFileName: string
): Promise<File> {
  if (photoFiles.length === 0) {
    throw new Error('PDF로 만들 사진을 1장 이상 선택해 주세요.');
  }

  let pdf: jsPDF | null = null;

  for (let i = 0; i < photoFiles.length; i++) {
    const { dataUrl, width, height } = await fileToCleanJpegDataUrl(photoFiles[i]);
    const isLandscape = width > height * 1.15;
    const orientation = isLandscape ? 'landscape' : 'portrait';

    if (!pdf) {
      pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format: 'a4',
        compress: true,
      });
    } else {
      pdf.addPage('a4', orientation);
    }

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8; // 깔끔한 8mm 여백
    const maxW = pageWidth - margin * 2;
    const maxH = pageHeight - margin * 2;

    const imgRatio = width / height;
    const boxRatio = maxW / maxH;

    let drawW = maxW;
    let drawH = maxH;
    if (imgRatio > boxRatio) {
      drawW = maxW;
      drawH = maxW / imgRatio;
    } else {
      drawH = maxH;
      drawW = maxH * imgRatio;
    }

    const x = (pageWidth - drawW) / 2;
    const y = (pageHeight - drawH) / 2;

    pdf.addImage(dataUrl, 'JPEG', x, y, drawW, drawH, undefined, 'FAST');
  }

  if (!pdf) {
    throw new Error('PDF 생성에 실패했어요.');
  }

  const safeName = outputFileName.endsWith('.pdf')
    ? outputFileName
    : `${outputFileName}.pdf`;
  const blob = pdf.output('blob');
  return new File([blob], safeName, { type: 'application/pdf' });
}

export function triggerFileDownload(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
