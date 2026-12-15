import { jsPDF } from 'jspdf';
import { PDFDocument } from 'pdf-lib';
import type {
  CatProfile,
  CheckupFile,
  FoodItem,
  HealthCheckup,
  HealthStatus,
  MealLog,
  Medication,
  MedicationLog,
  WaterLog,
} from '../types';
import {
  calculateCatAge,
  CHECKUP_CATEGORIES,
  evaluateLabMarker,
  formatKoreanDate,
  formatKoreanTime,
  getTodayKST,
  LAB_MARKER_DEFS,
} from './healthGuide';
import {
  formatPillDescription,
  getPillColorStyle,
} from '../components/PillVisualBadge';

const PAGE_W = 1654; // A4 @ 200 DPI
const PAGE_H = 2339;
const MARGIN_X = 88;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const TOP_START_Y = 86;
const BOTTOM_LIMIT_Y = PAGE_H - 120;

const FONT_FAMILY =
  '"Pretendard Variable", Pretendard, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

const STATUS_STYLE: Record<
  HealthStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  good: {
    label: '좋음 (안심)',
    bg: '#E8F7EF',
    text: '#16653E',
    border: '#9EDBB9',
  },
  watch: {
    label: '조금 지켜보기',
    bg: '#FEF4DB',
    text: '#9A4A07',
    border: '#F2CA78',
  },
  alert: {
    label: '병원 확인 필요',
    bg: '#FDECEC',
    text: '#B52828',
    border: '#F2AEAE',
  },
};

async function loadImageSafe(url: string): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    return await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  } catch {
    return null;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
  lineWidth = 2
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function wrapKoreanLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [];
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of Array.from(para)) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current.trimEnd());
        current = ch === ' ' ? '' : ch;
      } else {
        current = test;
      }
    }
    if (current.length > 0) lines.push(current);
  }
  return lines;
}

class A4CanvasBuilder {
  pages: HTMLCanvasElement[] = [];
  ctx!: CanvasRenderingContext2D;
  y = TOP_START_Y;
  continuationTitle = '';

  constructor(continuationTitle = '') {
    this.continuationTitle = continuationTitle;
    this.addPage(false);
  }

  addPage(withContinuationHeader = true) {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.textBaseline = 'top';

    this.pages.push(canvas);
    this.ctx = ctx;
    this.y = TOP_START_Y;

    if (withContinuationHeader && this.continuationTitle) {
      ctx.font = `700 26px ${FONT_FAMILY}`;
      ctx.fillStyle = '#6B6257';
      ctx.fillText(this.continuationTitle, MARGIN_X, 46);
      ctx.strokeStyle = '#E6DDD0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, 88);
      ctx.lineTo(PAGE_W - MARGIN_X, 88);
      ctx.stroke();
      this.y = 114;
    }
  }

  ensureSpace(heightNeeded: number) {
    if (this.y + heightNeeded > BOTTOM_LIMIT_Y) {
      this.addPage(true);
    }
  }

  drawSectionHeader(title: string, accentColor = '#1F1D1A') {
    this.ensureSpace(78);
    const ctx = this.ctx;
    drawRoundedRect(ctx, MARGIN_X, this.y + 6, 10, 34, 5, accentColor);
    ctx.font = `800 34px ${FONT_FAMILY}`;
    ctx.fillStyle = '#1F1D1A';
    ctx.fillText(title, MARGIN_X + 24, this.y + 2);
    this.y += 56;
  }

  drawPillIcon(
    x: number,
    y: number,
    med: Pick<Medication, 'pill_shape' | 'pill_color' | 'pill_imprint'>
  ) {
    const ctx = this.ctx;
    const c = getPillColorStyle(med.pill_color);
    const shape = med.pill_shape || '원형';
    const imprint = (med.pill_imprint || '').trim().slice(0, 6);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (shape === '타원형') {
      drawRoundedRect(ctx, x, y + 6, 94, 42, 21, c.fill, c.border, 3);
      ctx.font = `800 18px ${FONT_FAMILY}`;
      ctx.fillStyle = c.ink;
      ctx.fillText(imprint || '—', x + 47, y + 27);
    } else if (shape === '캡슐') {
      drawRoundedRect(ctx, x, y + 6, 94, 42, 21, '#FFFFFF', c.border, 3);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y + 6, 47, 42);
      ctx.clip();
      drawRoundedRect(ctx, x, y + 6, 94, 42, 21, c.fill, c.border, 3);
      ctx.restore();
      drawRoundedRect(ctx, x, y + 6, 94, 42, 21, undefined, c.border, 3);
      ctx.font = `800 17px ${FONT_FAMILY}`;
      ctx.fillStyle = c.ink;
      ctx.fillText(imprint || '캡슐', x + 47, y + 27);
    } else if (shape === '가루약' || shape === '물약' || shape === '연고·안약') {
      drawRoundedRect(ctx, x + 4, y + 4, 86, 46, 12, c.fill, c.border, 3);
      ctx.font = `800 17px ${FONT_FAMILY}`;
      ctx.fillStyle = c.ink;
      ctx.fillText(imprint || shape.slice(0, 3), x + 47, y + 27);
    } else if (shape === '반알') {
      ctx.beginPath();
      ctx.arc(x + 47, y + 40, 28, Math.PI, 0, false);
      ctx.closePath();
      ctx.fillStyle = c.fill;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = c.border;
      ctx.stroke();
      ctx.font = `800 15px ${FONT_FAMILY}`;
      ctx.fillStyle = c.ink;
      ctx.fillText(imprint || '반알', x + 47, y + 28);
    } else {
      // 원형
      ctx.beginPath();
      ctx.arc(x + 47, y + 27, 26, 0, Math.PI * 2);
      ctx.fillStyle = c.fill;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = c.border;
      ctx.stroke();
      ctx.font = `800 17px ${FONT_FAMILY}`;
      ctx.fillStyle = c.ink;
      ctx.fillText(imprint || '—', x + 47, y + 27);
    }

    ctx.restore();
    ctx.textBaseline = 'top';
  }

  async drawCatProfileHeader(
    cat: CatProfile,
    bannerTitle: string,
    bannerColor: string,
    subtitle: string
  ) {
    const ctx = this.ctx;

    // Top formal banner
    drawRoundedRect(ctx, MARGIN_X, this.y, CONTENT_W, 134, 24, bannerColor);
    ctx.font = `800 44px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(bannerTitle, MARGIN_X + 36, this.y + 24);

    ctx.font = `600 24px ${FONT_FAMILY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(subtitle, MARGIN_X + 36, this.y + 84);

    const issued = `발급일: ${formatKoreanDate(getTodayKST())}`;
    ctx.font = `700 24px ${FONT_FAMILY}`;
    const issuedW = ctx.measureText(issued).width;
    ctx.fillText(issued, MARGIN_X + CONTENT_W - issuedW - 36, this.y + 34);

    this.y += 162;

    // Cat identity box
    const boxH = 266;
    drawRoundedRect(ctx, MARGIN_X, this.y, CONTENT_W, boxH, 24, '#FAF7F2', '#E2D6C5', 2.5);

    const imgUrl =
      cat.avatar_key === 'byeolli' ? './images/byeolli.jpg' : './images/ari.jpg';
    const portrait = await loadImageSafe(imgUrl);
    if (portrait) {
      ctx.save();
      drawRoundedRect(ctx, MARGIN_X + 28, this.y + 28, 194, 194, 24);
      ctx.clip();
      ctx.drawImage(portrait, MARGIN_X + 28, this.y + 28, 194, 194);
      ctx.restore();
      drawRoundedRect(ctx, MARGIN_X + 28, this.y + 28, 194, 194, 24, undefined, '#D9CBB8', 3);
    }

    const infoX = MARGIN_X + 252;
    const ageInfo = calculateCatAge(cat.birthday);

    ctx.font = `900 46px ${FONT_FAMILY}`;
    ctx.fillStyle = '#1F1D1A';
    ctx.fillText(cat.name, infoX, this.y + 26);

    const nameW = ctx.measureText(cat.name).width;
    const coatPillX = infoX + nameW + 18;
    ctx.font = `700 24px ${FONT_FAMILY}`;
    const coatW = ctx.measureText(cat.coat_type).width + 32;
    drawRoundedRect(
      ctx,
      coatPillX,
      this.y + 34,
      coatW,
      40,
      20,
      cat.theme_key === 'cheese' ? '#FFF0DD' : '#E5EBF5',
      cat.theme_key === 'cheese' ? '#EBC090' : '#BCC8DF',
      2
    );
    ctx.fillStyle = cat.theme_key === 'cheese' ? '#9E4A0B' : '#263147';
    ctx.fillText(cat.coat_type, coatPillX + 16, this.y + 42);

    // Birthday & Age (big and unmistakable for vet triage!)
    ctx.font = `800 29px ${FONT_FAMILY}`;
    ctx.fillStyle = '#1F1D1A';
    const bdayLine = cat.birthday
      ? `생일: ${ageInfo.birthdayLabel} (${ageInfo.ageText})`
      : '생일: 미등록';
    ctx.fillText(bdayLine, infoX, this.y + 92);

    // Vital details row 1
    ctx.font = `600 25px ${FONT_FAMILY}`;
    ctx.fillStyle = '#4A433B';
    const weightStr = cat.weight_kg ? `${cat.weight_kg} kg` : '미입력';
    const neuterStr = cat.neutered ? '중성화 완료' : '중성화 안 함';
    ctx.fillText(
      `몸무게: ${weightStr}   |   성별: ${cat.gender} (${neuterStr})   |   혈액형: ${cat.blood_type || '미확인'}`,
      infoX,
      this.y + 140
    );

    // Vital details row 2
    const vetStr = cat.primary_vet_name
      ? `${cat.primary_vet_name}${cat.primary_vet_phone ? ` (${cat.primary_vet_phone})` : ''}`
      : '미등록';
    ctx.fillText(
      `내장칩: ${cat.microchip_no || '미등록'}   |   단골병원: ${vetStr}`,
      infoX,
      this.y + 184
    );

    this.y += boxH + 28;
  }

  drawCheckupDetailedSection(checkup: HealthCheckup, headingTitle: string) {
    this.drawSectionHeader(headingTitle, '#1D6FA5');

    const ctx = this.ctx;
    const st = STATUS_STYLE[checkup.overall_status];
    const titleStr = checkup.title
      ? `${checkup.title} · ${formatKoreanDate(checkup.checkup_date)}`
      : `${formatKoreanDate(checkup.checkup_date)} 건강검진`;

    // Summary header card
    ctx.font = `600 25px ${FONT_FAMILY}`;
    const vetLines = checkup.vet_summary
      ? wrapKoreanLines(ctx, `수의사 소견: ${checkup.vet_summary}`, CONTENT_W - 64)
      : [];
    const tipLines = checkup.home_care_tip
      ? wrapKoreanLines(ctx, `집에서 챙길 점: ${checkup.home_care_tip}`, CONTENT_W - 64)
      : [];

    const summaryCardH =
      126 +
      (vetLines.length > 0 ? vetLines.length * 36 + 18 : 0) +
      (tipLines.length > 0 ? tipLines.length * 36 + 18 : 0);

    this.ensureSpace(summaryCardH + 20);
    drawRoundedRect(
      ctx,
      MARGIN_X,
      this.y,
      CONTENT_W,
      summaryCardH,
      20,
      '#F6FAFD',
      '#CFE3F5',
      2
    );

    ctx.font = `800 31px ${FONT_FAMILY}`;
    ctx.fillStyle = '#144668';
    ctx.fillText(titleStr, MARGIN_X + 30, this.y + 24);

    // Overall status pill on right
    ctx.font = `800 23px ${FONT_FAMILY}`;
    const badgeW = ctx.measureText(st.label).width + 36;
    drawRoundedRect(
      ctx,
      MARGIN_X + CONTENT_W - badgeW - 28,
      this.y + 22,
      badgeW,
      44,
      22,
      st.bg,
      st.border,
      2
    );
    ctx.fillStyle = st.text;
    ctx.fillText(st.label, MARGIN_X + CONTENT_W - badgeW - 10, this.y + 32);

    // Clinic + weight + next date
    ctx.font = `600 24px ${FONT_FAMILY}`;
    ctx.fillStyle = '#4A433B';
    const metaParts = [
      `병원: ${checkup.clinic_name || '미입력'}`,
      checkup.weight_kg ? `당시 몸무게: ${checkup.weight_kg} kg` : '',
      checkup.next_checkup_date
        ? `다음 검진 권장일: ${formatKoreanDate(checkup.next_checkup_date)}`
        : '',
    ].filter(Boolean);
    ctx.fillText(metaParts.join('   |   '), MARGIN_X + 30, this.y + 74);

    let innerY = this.y + 120;
    if (vetLines.length > 0) {
      ctx.font = `600 25px ${FONT_FAMILY}`;
      ctx.fillStyle = '#1F1D1A';
      for (const line of vetLines) {
        ctx.fillText(line, MARGIN_X + 30, innerY);
        innerY += 36;
      }
      innerY += 14;
    }
    if (tipLines.length > 0) {
      ctx.font = `700 24px ${FONT_FAMILY}`;
      ctx.fillStyle = '#16653E';
      for (const line of tipLines) {
        ctx.fillText(line, MARGIN_X + 30, innerY);
        innerY += 36;
      }
    }

    this.y += summaryCardH + 22;

    // 6 Body-Area Status Grid (2 columns)
    const colGap = 20;
    const colW = (CONTENT_W - colGap) / 2;

    for (let i = 0; i < CHECKUP_CATEGORIES.length; i += 2) {
      const pair = [CHECKUP_CATEGORIES[i], CHECKUP_CATEGORIES[i + 1]].filter(Boolean);
      ctx.font = `500 22px ${FONT_FAMILY}`;
      const heights = pair.map((meta) => {
        const entry = checkup.categories.find((c) => c.key === meta.key) || {
          key: meta.key,
          status: 'good' as HealthStatus,
          comment: '',
        };
        const text = entry.comment || meta.parentTips[entry.status];
        const wrapped = wrapKoreanLines(ctx, text, colW - 44);
        return Math.max(118, 72 + wrapped.length * 30 + 18);
      });
      const rowH = Math.max(...heights);
      this.ensureSpace(rowH + 16);

      pair.forEach((meta, colIdx) => {
        const entry = checkup.categories.find((c) => c.key === meta.key) || {
          key: meta.key,
          status: 'good' as HealthStatus,
          comment: '',
        };
        const cSt = STATUS_STYLE[entry.status];
        const cardX = MARGIN_X + colIdx * (colW + colGap);

        drawRoundedRect(ctx, cardX, this.y, colW, rowH, 18, '#FFFFFF', '#E2D8CA', 2);
        ctx.font = `800 25px ${FONT_FAMILY}`;
        ctx.fillStyle = '#1F1D1A';
        ctx.fillText(meta.title, cardX + 22, this.y + 18);

        ctx.font = `800 20px ${FONT_FAMILY}`;
        const bw = ctx.measureText(cSt.label).width + 26;
        drawRoundedRect(
          ctx,
          cardX + colW - bw - 18,
          this.y + 16,
          bw,
          34,
          17,
          cSt.bg,
          cSt.border,
          1.5
        );
        ctx.fillStyle = cSt.text;
        ctx.fillText(cSt.label, cardX + colW - bw - 5, this.y + 23);

        ctx.font = `500 22px ${FONT_FAMILY}`;
        ctx.fillStyle = '#4A433B';
        const wrapped = wrapKoreanLines(
          ctx,
          entry.comment || meta.parentTips[entry.status],
          colW - 44
        );
        let ly = this.y + 62;
        for (const l of wrapped) {
          ctx.fillText(l, cardX + 22, ly);
          ly += 30;
        }
      });

      this.y += rowH + 16;
    }

    // Recorded Lab Values (if present)
    if (checkup.lab_values.length > 0) {
      const labRowH = 54;
      const boxH = 66 + checkup.lab_values.length * labRowH + 14;
      this.ensureSpace(boxH + 20);

      drawRoundedRect(ctx, MARGIN_X, this.y, CONTENT_W, boxH, 18, '#FAF7F2', '#E2D8CA', 2);
      ctx.font = `800 25px ${FONT_FAMILY}`;
      ctx.fillStyle = '#1F1D1A';
      ctx.fillText('기록된 주요 혈액검사 수치 (병원 참고용)', MARGIN_X + 26, this.y + 20);

      let ly = this.y + 66;
      for (const lv of checkup.lab_values) {
        const def = LAB_MARKER_DEFS.find((d) => d.code === lv.code);
        const ev = evaluateLabMarker(lv.code, lv.value);
        const evSt = STATUS_STYLE[ev.status];

        ctx.font = `700 23px ${FONT_FAMILY}`;
        ctx.fillStyle = '#1F1D1A';
        ctx.fillText(
          `${lv.code} (${def?.koreanName || lv.code})`,
          MARGIN_X + 28,
          ly + 8
        );

        ctx.font = `800 24px ${FONT_FAMILY}`;
        ctx.fillStyle = '#144668';
        ctx.fillText(
          `${lv.value} ${def?.unit || ''}`,
          MARGIN_X + 540,
          ly + 8
        );

        ctx.font = `500 21px ${FONT_FAMILY}`;
        ctx.fillStyle = '#6B6257';
        if (def) {
          ctx.fillText(
            `참고 ${def.min}~${def.max} ${def.unit}`,
            MARGIN_X + 760,
            ly + 10
          );
        }

        ctx.font = `800 20px ${FONT_FAMILY}`;
        const pillW = ctx.measureText(ev.label).width + 26;
        drawRoundedRect(
          ctx,
          MARGIN_X + CONTENT_W - pillW - 24,
          ly + 4,
          pillW,
          36,
          18,
          evSt.bg,
          evSt.border,
          1.5
        );
        ctx.fillStyle = evSt.text;
        ctx.fillText(ev.label, MARGIN_X + CONTENT_W - pillW - 11, ly + 12);

        ly += labRowH;
      }

      this.y += boxH + 22;
    }
  }

  async appendImageFilePage(file: CheckupFile) {
    const img = await loadImageSafe(file.public_url);
    if (!img) return false;
    this.addPage(false);
    const ctx = this.ctx;

    ctx.font = `800 28px ${FONT_FAMILY}`;
    ctx.fillStyle = '#1F1D1A';
    ctx.fillText(`첨부 검진 결과 사진: ${file.file_name}`, MARGIN_X, 54);
    ctx.strokeStyle = '#E2D8CA';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, 100);
    ctx.lineTo(PAGE_W - MARGIN_X, 100);
    ctx.stroke();

    const maxW = CONTENT_W;
    const maxH = PAGE_H - 220;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.min(maxW / iw, maxH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = MARGIN_X + (maxW - dw) / 2;
    const dy = 122 + (maxH - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  }

  stampFooters() {
    const total = this.pages.length;
    this.pages.forEach((canvas, idx) => {
      const ctx = canvas.getContext('2d')!;
      ctx.strokeStyle = '#E8DFD3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, PAGE_H - 86);
      ctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 86);
      ctx.stroke();

      ctx.font = `600 22px ${FONT_FAMILY}`;
      ctx.fillStyle = '#7A7166';
      ctx.fillText('별리 · 아리 건강수첩 (병원 · 응급 제출용)', MARGIN_X, PAGE_H - 68);

      const pageText = `요약 ${idx + 1} / ${total}쪽`;
      const pw = ctx.measureText(pageText).width;
      ctx.fillText(pageText, PAGE_W - MARGIN_X - pw, PAGE_H - 68);
    });
  }

  toJsPdfBytes(): ArrayBuffer {
    this.stampFooters();
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    this.pages.forEach((canvas, idx) => {
      if (idx > 0) pdf.addPage('a4', 'portrait');
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      pdf.addImage(dataUrl, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    });

    return pdf.output('arraybuffer');
  }
}

async function mergeBaseWithAttachedPdfs(
  basePdfBytes: ArrayBuffer,
  attachments: CheckupFile[]
): Promise<{ pdfBytes: Uint8Array; mergedPdfFiles: number; totalPages: number }> {
  const mergedDoc = await PDFDocument.load(basePdfBytes);
  let mergedPdfFiles = 0;

  for (const file of attachments) {
    const isPdf =
      file.file_type === 'application/pdf' ||
      file.file_name.toLowerCase().endsWith('.pdf');
    if (!isPdf || !file.public_url) continue;

    try {
      const resp = await fetch(file.public_url);
      if (!resp.ok) continue;
      const arr = await resp.arrayBuffer();
      const srcDoc = await PDFDocument.load(arr, { ignoreEncryption: true });
      const copied = await mergedDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      for (const page of copied) {
        mergedDoc.addPage(page);
      }
      mergedPdfFiles += 1;
    } catch {
      // Skip unmergeable external/protected PDF without breaking the download
    }
  }

  const finalBytes = await mergedDoc.save();
  return {
    pdfBytes: finalBytes,
    mergedPdfFiles,
    totalPages: mergedDoc.getPageCount(),
  };
}

function downloadPdfBytes(bytes: Uint8Array, fileName: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

/**
 * 🏥 병원 · 응급 제출용 종합 PDF 즉시 다운로드
 * (생일·프로필·알레르기·식단·알약 식별·최근 건강검진 상세·과거 이력 + 최근 검진 첨부 PDF/사진 자동 합본!)
 */
export async function downloadVetPassportPdf(params: {
  cats: CatProfile[];
  waterLogs: WaterLog[];
  foodItems: FoodItem[];
  mealLogs: MealLog[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
  checkups: HealthCheckup[];
}): Promise<{ fileName: string; totalPages: number; mergedAttachmentCount: number }> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const today = getTodayKST();
  const builder = new A4CanvasBuilder('병원 · 응급 제출용 반려묘 건강 카드 (계속)');
  const pdfFilesToMerge: CheckupFile[] = [];
  let attachedImageCount = 0;

  for (let idx = 0; idx < params.cats.length; idx++) {
    const cat = params.cats[idx];
    if (idx > 0) {
      builder.addPage(false);
    }

    builder.continuationTitle = `${cat.name} 병원 · 응급 제출용 건강 카드 (계속)`;
    await builder.drawCatProfileHeader(
      cat,
      '병원 · 응급 제출용 반려묘 건강 카드',
      '#B83232',
      '응급실 · 타 병원 접수 시 바로 제출하는 반려묘 건강 요약서입니다'
    );

    const ctx = builder.ctx;

    // 1. Allergies & Chronic Conditions
    const alertLines: string[] = [
      `• 알레르기: ${cat.allergies || '특이사항 없음'}`,
    ];
    if (cat.chronic_conditions) {
      alertLines.push(`• 기저질환 / 병력: ${cat.chronic_conditions}`);
    }
    if (cat.notes) {
      alertLines.push(`• 참고 메모: ${cat.notes}`);
    }
    ctx.font = `600 25px ${FONT_FAMILY}`;
    const wrappedAlerts = alertLines.flatMap((l) =>
      wrapKoreanLines(ctx, l, CONTENT_W - 60)
    );
    const alertH = 68 + wrappedAlerts.length * 36 + 18;
    builder.ensureSpace(alertH + 24);
    drawRoundedRect(
      builder.ctx,
      MARGIN_X,
      builder.y,
      CONTENT_W,
      alertH,
      20,
      '#FFF6EB',
      '#F2CA96',
      2
    );
    builder.ctx.font = `800 26px ${FONT_FAMILY}`;
    builder.ctx.fillStyle = '#9A4A07';
    builder.ctx.fillText('주의 · 알레르기 · 기저질환', MARGIN_X + 28, builder.y + 20);
    let ay = builder.y + 62;
    builder.ctx.font = `600 25px ${FONT_FAMILY}`;
    builder.ctx.fillStyle = '#2B251F';
    for (const line of wrappedAlerts) {
      builder.ctx.fillText(line, MARGIN_X + 28, ay);
      ay += 36;
    }
    builder.y += alertH + 26;

    // 2. Current Medications (with Pill Visual Graphics!)
    const catMeds = params.medications.filter((m) => m.cat_id === cat.id && m.active);
    const todayTakenIds = new Set(
      params.medicationLogs
        .filter((l) => l.cat_id === cat.id && l.log_date === today)
        .map((l) => l.medication_id)
    );

    builder.drawSectionHeader('현재 복용 중인 약 · 알약 모양 식별 정보', '#1D7A4E');
    if (catMeds.length === 0) {
      builder.ensureSpace(70);
      drawRoundedRect(builder.ctx, MARGIN_X, builder.y, CONTENT_W, 64, 16, '#FAF7F2', '#E6DDD0', 1.5);
      builder.ctx.font = `600 24px ${FONT_FAMILY}`;
      builder.ctx.fillStyle = '#7A7166';
      builder.ctx.fillText('등록된 상시 복용 약이 없습니다.', MARGIN_X + 26, builder.y + 19);
      builder.y += 84;
    } else {
      for (const m of catMeds) {
        const pillDesc = formatPillDescription(m);
        const taken = todayTakenIds.has(m.id);
        const cardH = m.purpose ? 132 : 102;
        builder.ensureSpace(cardH + 14);

        drawRoundedRect(
          builder.ctx,
          MARGIN_X,
          builder.y,
          CONTENT_W,
          cardH,
          18,
          '#FAF7F2',
          '#E2D8CA',
          2
        );

        builder.drawPillIcon(MARGIN_X + 24, builder.y + (cardH - 54) / 2, m);

        const tx = MARGIN_X + 142;
        builder.ctx.font = `800 27px ${FONT_FAMILY}`;
        builder.ctx.fillStyle = '#1F1D1A';
        const titleTxt = `[${m.time_of_day}] ${m.name}${m.dosage ? ` (${m.dosage})` : ''}`;
        builder.ctx.fillText(titleTxt, tx, builder.y + 18);

        if (pillDesc) {
          builder.ctx.font = `700 22px ${FONT_FAMILY}`;
          builder.ctx.fillStyle = '#4A433B';
          builder.ctx.fillText(`외형: ${pillDesc}`, tx, builder.y + 58);
        }
        if (m.purpose) {
          builder.ctx.font = `700 22px ${FONT_FAMILY}`;
          builder.ctx.fillStyle = '#1D6FA5';
          builder.ctx.fillText(`용도: ${m.purpose}`, tx, builder.y + 92);
        }

        // Taken status pill
        const stTxt = taken ? '오늘 복용함' : '오늘 미복용';
        builder.ctx.font = `800 21px ${FONT_FAMILY}`;
        const sw = builder.ctx.measureText(stTxt).width + 30;
        drawRoundedRect(
          builder.ctx,
          MARGIN_X + CONTENT_W - sw - 24,
          builder.y + 18,
          sw,
          38,
          19,
          taken ? '#E8F7EF' : '#EFE7DC',
          taken ? '#9EDBB9' : '#D9CEBF',
          1.5
        );
        builder.ctx.fillStyle = taken ? '#16653E' : '#575047';
        builder.ctx.fillText(stTxt, MARGIN_X + CONTENT_W - sw - 9, builder.y + 26);

        builder.y += cardH + 14;
      }
      builder.y += 12;
    }

    // 3. Diet + Today's Water & Meals
    const catFoods = params.foodItems.filter((f) => f.cat_id === cat.id && f.active);
    const todayWaterCount = params.waterLogs.filter(
      (w) => w.cat_id === cat.id && w.log_date === today
    ).length;
    const todayMeals = params.mealLogs
      .filter((m) => m.cat_id === cat.id && m.log_date === today)
      .sort((a, b) => b.logged_at.localeCompare(a.logged_at));

    builder.drawSectionHeader('평소 식단 · 오늘 음수 및 식사 기록', '#D96B1F');
    const dietLines: string[] = [
      `• 평소 먹는 음식: ${
        catFoods.length > 0
          ? catFoods.map((f) => `[${f.category}] ${f.name}(${f.default_amount})`).join(', ')
          : '미등록'
      }`,
      `• 오늘 물 마신 횟수: ${todayWaterCount}번 (하루 목표 ${cat.water_goal_times || 4}번)`,
    ];
    if (todayMeals.length > 0) {
      dietLines.push(
        `• 오늘 식사 (${todayMeals.length}회): ${todayMeals
          .map(
            (m) =>
              `${formatKoreanTime(m.logged_at)} ${m.food_name} ${m.amount_label}(${m.appetite})`
          )
          .join(' / ')}`
      );
    } else {
      dietLines.push('• 오늘 식사 기록: 아직 없음');
    }

    builder.ctx.font = `600 24px ${FONT_FAMILY}`;
    const wrappedDiet = dietLines.flatMap((l) =>
      wrapKoreanLines(builder.ctx, l, CONTENT_W - 56)
    );
    const dietH = 34 + wrappedDiet.length * 36 + 18;
    builder.ensureSpace(dietH + 24);
    drawRoundedRect(builder.ctx, MARGIN_X, builder.y, CONTENT_W, dietH, 18, '#FAF7F2', '#E2D8CA', 2);
    let dy = builder.y + 24;
    builder.ctx.font = `600 24px ${FONT_FAMILY}`;
    builder.ctx.fillStyle = '#2B251F';
    for (const l of wrappedDiet) {
      builder.ctx.fillText(l, MARGIN_X + 28, dy);
      dy += 36;
    }
    builder.y += dietH + 26;

    // 4. Latest Health Checkup (Detailed) + Past Checkup History
    const catCheckups = params.checkups
      .filter((ck) => ck.cat_id === cat.id)
      .sort((a, b) => b.checkup_date.localeCompare(a.checkup_date));

    if (catCheckups.length === 0) {
      builder.drawSectionHeader('최근 건강검진 내용', '#1D6FA5');
      builder.ensureSpace(70);
      drawRoundedRect(builder.ctx, MARGIN_X, builder.y, CONTENT_W, 64, 16, '#FAF7F2', '#E6DDD0', 1.5);
      builder.ctx.font = `600 24px ${FONT_FAMILY}`;
      builder.ctx.fillStyle = '#7A7166';
      builder.ctx.fillText('등록된 건강검진 기록이 아직 없습니다.', MARGIN_X + 26, builder.y + 19);
      builder.y += 84;
    } else {
      const latest = catCheckups[0];
      builder.drawCheckupDetailedSection(latest, '최근 건강검진 상세 내용');

      // Past checkups summary table if more than 1 saved checkup
      if (catCheckups.length > 1) {
        builder.drawSectionHeader(`이전 건강검진 이력 (총 ${catCheckups.length}건 보관)`, '#575047');
        for (const past of catCheckups.slice(1, 6)) {
          const pSt = STATUS_STYLE[past.overall_status];
          const pTitle = past.title ? ` · ${past.title}` : '';
          const summaryOneLine = past.vet_summary
            ? wrapKoreanLines(builder.ctx, past.vet_summary, CONTENT_W - 60).slice(0, 2)
            : [];
          const rowH = 74 + summaryOneLine.length * 32;
          builder.ensureSpace(rowH + 12);

          drawRoundedRect(builder.ctx, MARGIN_X, builder.y, CONTENT_W, rowH, 16, '#FAF7F2', '#E2D8CA', 1.5);
          builder.ctx.font = `800 24px ${FONT_FAMILY}`;
          builder.ctx.fillStyle = '#1F1D1A';
          builder.ctx.fillText(
            `${formatKoreanDate(past.checkup_date)}${pTitle} (${past.clinic_name || '병원'})${
              past.weight_kg ? ` · ${past.weight_kg}kg` : ''
            }`,
            MARGIN_X + 24,
            builder.y + 18
          );

          builder.ctx.font = `800 20px ${FONT_FAMILY}`;
          const bw = builder.ctx.measureText(pSt.label).width + 26;
          drawRoundedRect(
            builder.ctx,
            MARGIN_X + CONTENT_W - bw - 20,
            builder.y + 15,
            bw,
            34,
            17,
            pSt.bg,
            pSt.border,
            1.5
          );
          builder.ctx.fillStyle = pSt.text;
          builder.ctx.fillText(pSt.label, MARGIN_X + CONTENT_W - bw - 7, builder.y + 22);

          let py = builder.y + 56;
          builder.ctx.font = `500 22px ${FONT_FAMILY}`;
          builder.ctx.fillStyle = '#4A433B';
          for (const sl of summaryOneLine) {
            builder.ctx.fillText(sl, MARGIN_X + 24, py);
            py += 32;
          }
          builder.y += rowH + 12;
        }
      }

      // Append latest checkup's image files directly as appendix pages & queue its PDF files for merge
      const latestFiles = latest.files || [];
      for (const f of latestFiles) {
        if (f.file_type.startsWith('image/')) {
          const ok = await builder.appendImageFilePage(f);
          if (ok) attachedImageCount += 1;
        } else if (
          f.file_type === 'application/pdf' ||
          f.file_name.toLowerCase().endsWith('.pdf')
        ) {
          pdfFilesToMerge.push(f);
        }
      }
    }
  }

  const baseBytes = builder.toJsPdfBytes();
  const { pdfBytes, mergedPdfFiles, totalPages } = await mergeBaseWithAttachedPdfs(
    baseBytes,
    pdfFilesToMerge
  );

  const label =
    params.cats.length === 1 ? params.cats[0].name : '별리아리';
  const fileName = `${label}_병원제출용_건강카드_${today}.pdf`;
  downloadPdfBytes(pdfBytes, fileName);

  return {
    fileName,
    totalPages,
    mergedAttachmentCount: mergedPdfFiles + attachedImageCount,
  };
}

/**
 * 📄 개별 건강검진 1건만 따로 깔끔한 A4 PDF로 다운로드
 * (해당 검진의 상세 해설 + 부위별 신호등 + 혈액수치 + 그 검진에 첨부된 원본 PDF/사진 자동 합본!)
 */
export async function downloadSingleCheckupPdf(
  cat: CatProfile,
  checkup: HealthCheckup
): Promise<{ fileName: string; totalPages: number; mergedAttachmentCount: number }> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const builder = new A4CanvasBuilder(
    `${cat.name} 건강검진 리포트 (${formatKoreanDate(checkup.checkup_date)})`
  );

  await builder.drawCatProfileHeader(
    cat,
    `${cat.name} 건강검진 상세 리포트`,
    '#1D6FA5',
    `${checkup.title || '건강검진'} · ${formatKoreanDate(checkup.checkup_date)} (${checkup.clinic_name || '동물병원'})`
  );

  builder.drawCheckupDetailedSection(checkup, '건강검진 상세 결과 및 쉬운 해설');

  const pdfFilesToMerge: CheckupFile[] = [];
  let attachedImageCount = 0;

  for (const f of checkup.files || []) {
    if (f.file_type.startsWith('image/')) {
      const ok = await builder.appendImageFilePage(f);
      if (ok) attachedImageCount += 1;
    } else if (
      f.file_type === 'application/pdf' ||
      f.file_name.toLowerCase().endsWith('.pdf')
    ) {
      pdfFilesToMerge.push(f);
    }
  }

  const baseBytes = builder.toJsPdfBytes();
  const { pdfBytes, mergedPdfFiles, totalPages } = await mergeBaseWithAttachedPdfs(
    baseBytes,
    pdfFilesToMerge
  );

  const safeTitle = (checkup.title || '건강검진').replace(/[\\/:*?"<>|\s]+/g, '_');
  const fileName = `${cat.name}_${safeTitle}_${checkup.checkup_date}.pdf`;
  downloadPdfBytes(pdfBytes, fileName);

  return {
    fileName,
    totalPages,
    mergedAttachmentCount: mergedPdfFiles + attachedImageCount,
  };
}
