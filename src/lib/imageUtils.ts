/**
 * 모바일에서 찍은 고해상도 사진(5~10MB)을 화질 저하 없이 150~300KB 수준으로
 * 자동 압축해서 무료 클라우드 저장공간(1GB)을 몇 년 동안 넉넉하게 쓸 수 있게 합니다.
 * PDF 파일은 원본 그대로 반환합니다.
 */
export async function prepareFileForUpload(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') {
    return file;
  }

  // 이미 350KB 이하이면 그대로 사용
  if (file.size <= 350 * 1024) {
    return file;
  }

  try {
    const imgUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const maxDim = 1400;
    let { width, height } = img;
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
    if (!ctx) return file;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.82)
    );
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '');
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export function sanitizeStorageFileName(name: string): string {
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '';
  const safeExt = ext.replace(/[^a-z0-9.]/g, '') || '.bin';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${Date.now()}_${rand}${safeExt}`;
}
