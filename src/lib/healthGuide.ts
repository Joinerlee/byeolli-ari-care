import type { CheckupCategoryKey, DentalStatus, HealthStatus } from '../types';

export interface CategoryMeta {
  key: CheckupCategoryKey;
  title: string;
  emoji: string;
  whatItMeans: string;
  parentTips: Record<HealthStatus, string>;
}

export const CHECKUP_CATEGORIES: CategoryMeta[] = [
  {
    key: 'kidney',
    title: '신장 (콩팥)',
    emoji: '💧',
    whatItMeans: '몸속 노폐물을 소변으로 잘 걸러내고 있는지 살펴보는 항목이에요. 고양이에게 가장 중요해요!',
    parentTips: {
      good: '콩팥이 건강하게 잘 일하고 있어요. 지금처럼 신선한 물을 자주 마시게 해주세요.',
      watch: '경계선 부근이에요. 물그릇을 한두 곳 더 두고, 다음 검진 때 다시 비교해 보면 좋아요.',
      alert: '신장 관리가 필요한 단계예요. 처방식이나 수분 섭취 방법을 수의사 선생님과 꼭 상의해 주세요.',
    },
  },
  {
    key: 'liver',
    title: '간 건강',
    emoji: '🌿',
    whatItMeans: '영양분을 처리하고 독소를 해독하는 간이 무리하고 있지 않은지 확인해요.',
    parentTips: {
      good: '간 수치가 안정적이에요. 평소 식사와 간식을 적당량 유지해 주세요.',
      watch: '살짝 높거나 낮을 수 있어요. 기름진 간식은 줄이고, 식욕이나 구토 여부를 살펴주세요.',
      alert: '간에 부담이 있을 수 있어요. 식욕 저하나 노란 구토가 있으면 병원에 꼭 보여주세요.',
    },
  },
  {
    key: 'glucose',
    title: '혈당 · 췌장',
    emoji: '🍯',
    whatItMeans: '당뇨 위험이나 췌장 피로도가 없는지 확인해요. 병원 긴장 때문에 일시적으로 오르기도 해요.',
    parentTips: {
      good: '혈당과 췌장이 편안한 상태예요. 적정 체중을 유지하면 계속 건강해요.',
      watch: '긴장해서 일시적으로 올랐을 수도 있어요. 물을 갑자기 너무 많이 마시는지만 살펴봐 주세요.',
      alert: '정밀 확인이 필요해요. 물과 소변량이 갑자기 크게 늘었다면 꼭 진료를 받아보세요.',
    },
  },
  {
    key: 'blood',
    title: '빈혈 · 면역 (혈액)',
    emoji: '❤️',
    whatItMeans: '피가 튼튼한지(빈혈 여부)와 몸속에 숨은 염증이 없는지(백혈구) 확인해요.',
    parentTips: {
      good: '빈혈이나 염증 신호 없이 혈액 컨디션이 아주 좋아요.',
      watch: '컨디션에 따라 일시적으로 변동할 수 있어요. 평소보다 많이 늘어지지는 않는지 지켜봐 주세요.',
      alert: '염증이나 빈혈 가능성이 보여요. 잇몸 색이 창백하거나 기운이 없으면 바로 병원에 연락해 주세요.',
    },
  },
  {
    key: 'dental',
    title: '치아 · 잇몸',
    emoji: '🦷',
    whatItMeans: '치석이나 잇몸 붉어짐(구내염) 때문에 밥 먹을 때 아프지 않은지 살펴봐요.',
    parentTips: {
      good: '치아와 잇몸이 깔끔해요! 가끔 치아 사진을 찍어두면 변화를 바로 알 수 있어요.',
      watch: '치석이 조금 쌓이기 시작했어요. 칫솔질이나 치아 간식으로 가볍게 관리해 주세요.',
      alert: '잇몸이 붉거나 치석이 많아요. 침을 흘리거나 사료를 한쪽으로 씹으면 스케일링 상담이 필요해요.',
    },
  },
  {
    key: 'general',
    title: '체중 · 전반적 컨디션',
    emoji: '✨',
    whatItMeans: '몸무게 변화, 심장·호흡 소리, 털 윤기 등 전반적인 건강 상태예요.',
    parentTips: {
      good: '전체적으로 활기차고 균형 잡힌 컨디션이에요. 지금처럼 예쁘게 돌봐주세요!',
      watch: '몸무게가 조금 늘거나 줄었을 수 있어요. 한 달에 한 번 몸무게를 재보면 좋아요.',
      alert: '체중 급변이나 호흡·심장 이상 소견이 있어요. 병원 안내에 따라 재검 일정을 잡아주세요.',
    },
  },
];

export interface LabMarkerDefinition {
  code: string;
  koreanName: string;
  category: CheckupCategoryKey;
  unit: string;
  min: number;
  max: number;
  watchMargin: number;
  plainExplain: string;
}

export const LAB_MARKER_DEFS: LabMarkerDefinition[] = [
  {
    code: 'CREA',
    koreanName: '크레아티닌 (신장)',
    category: 'kidney',
    unit: 'mg/dL',
    min: 0.8,
    max: 2.0,
    watchMargin: 0.3,
    plainExplain: '콩팥이 노폐물을 얼마나 잘 걸러내는지 보여주는 대표 수치예요.',
  },
  {
    code: 'SDMA',
    koreanName: 'SDMA (초기 신장)',
    category: 'kidney',
    unit: 'µg/dL',
    min: 0,
    max: 14,
    watchMargin: 2,
    plainExplain: '신장 변화를 가장 일찍 알아채는 친절한 조기 경보 수치예요.',
  },
  {
    code: 'BUN',
    koreanName: '혈중요소질소 (신장·수분)',
    category: 'kidney',
    unit: 'mg/dL',
    min: 16,
    max: 36,
    watchMargin: 5,
    plainExplain: '신장 기능과 몸속 수분 상태를 함께 보여줘요. 물을 적게 마셔도 올라갈 수 있어요.',
  },
  {
    code: 'ALT',
    koreanName: 'ALT (간 효소)',
    category: 'liver',
    unit: 'U/L',
    min: 12,
    max: 130,
    watchMargin: 20,
    plainExplain: '간세포가 건강한지 확인하는 대표 수치예요.',
  },
  {
    code: 'ALP',
    koreanName: 'ALP (간·담도)',
    category: 'liver',
    unit: 'U/L',
    min: 14,
    max: 111,
    watchMargin: 15,
    plainExplain: '간과 담즙 통로가 편안한지 살펴보는 수치예요.',
  },
  {
    code: 'GLU',
    koreanName: '혈당',
    category: 'glucose',
    unit: 'mg/dL',
    min: 71,
    max: 159,
    watchMargin: 35,
    plainExplain: '피 속 당 수치예요. 고양이는 병원 스트레스만으로도 꽤 올라갈 수 있어요.',
  },
  {
    code: 'FRU',
    koreanName: '프룩토사민 (평균 혈당)',
    category: 'glucose',
    unit: 'µmol/L',
    min: 191,
    max: 349,
    watchMargin: 30,
    plainExplain: '긴장과 상관없이 최근 2~3주간 진짜 혈당 평균을 정확히 알려줘요.',
  },
  {
    code: 'HCT',
    koreanName: '적혈구 용적 (빈혈)',
    category: 'blood',
    unit: '%',
    min: 30.3,
    max: 52.3,
    watchMargin: 3,
    plainExplain: '몸에 산소를 나르는 적혈구가 충분한지(빈혈 여부) 확인해요.',
  },
  {
    code: 'WBC',
    koreanName: '백혈구 (염증·면역)',
    category: 'blood',
    unit: 'K/µL',
    min: 2.87,
    max: 17.02,
    watchMargin: 2,
    plainExplain: '몸속에 염증이나 감염이 없는지 확인하는 면역 수치예요.',
  },
];

export function evaluateLabMarker(code: string, value: number): {
  status: HealthStatus;
  label: string;
  def?: LabMarkerDefinition;
} {
  const def = LAB_MARKER_DEFS.find((d) => d.code === code);
  if (!def) return { status: 'good', label: '참고 수치' };

  if (value >= def.min && value <= def.max) {
    return { status: 'good', label: '안심 범위예요', def };
  }
  if (
    value >= def.min - def.watchMargin &&
    value <= def.max + def.watchMargin
  ) {
    return {
      status: 'watch',
      label: value > def.max ? '기준보다 살짝 높아요' : '기준보다 살짝 낮아요',
      def,
    };
  }
  return {
    status: 'alert',
    label: value > def.max ? '기준보다 높아 확인 필요' : '기준보다 낮아 확인 필요',
    def,
  };
}

export const STATUS_BADGE: Record<
  HealthStatus,
  { label: string; short: string; bg: string; text: string; border: string; dot: string }
> = {
  good: {
    label: '좋음 (안심)',
    short: '좋음',
    bg: 'bg-[#E8F7EF]',
    text: 'text-[#16653E]',
    border: 'border-[#B9E6CE]',
    dot: 'bg-[#1D8A56]',
  },
  watch: {
    label: '조금 지켜보기',
    short: '지켜보기',
    bg: 'bg-[#FEF4DB]',
    text: 'text-[#9A4A07]',
    border: 'border-[#F7D794]',
    dot: 'bg-[#D97706]',
  },
  alert: {
    label: '병원 확인 필요',
    short: '확인필요',
    bg: 'bg-[#FDECEC]',
    text: 'text-[#B52828]',
    border: 'border-[#F5BDBD]',
    dot: 'bg-[#DC2626]',
  },
};

export const DENTAL_STATUS_META: Record<
  DentalStatus,
  { label: string; emoji: string; bg: string; text: string; border: string }
> = {
  good: {
    label: '깨끗해요',
    emoji: '🟢',
    bg: 'bg-[#E8F7EF]',
    text: 'text-[#16653E]',
    border: 'border-[#B9E6CE]',
  },
  brushed: {
    label: '양치 완료',
    emoji: '✨',
    bg: 'bg-[#E8F4FC]',
    text: 'text-[#165985]',
    border: 'border-[#BAE0F7]',
  },
  watch: {
    label: '치석 조금',
    emoji: '🟡',
    bg: 'bg-[#FEF4DB]',
    text: 'text-[#9A4A07]',
    border: 'border-[#F7D794]',
  },
  alert: {
    label: '잇몸 붉음',
    emoji: '🔴',
    bg: 'bg-[#FDECEC]',
    text: 'text-[#B52828]',
    border: 'border-[#F5BDBD]',
  },
};

export function getTodayKST(): string {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

export function getRecentDatesKST(days: number): string[] {
  const result: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() + 9 * 60 * 60 * 1000 - i * 86400000);
    result.push(d.toISOString().slice(0, 10));
  }
  return result;
}

export function formatKoreanDate(dateStr: string): string {
  if (!dateStr) return '미등록';
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${y}년 ${Number(m)}월 ${Number(d)}일`;
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const [, m, d] = dateStr.split('-');
  return `${Number(m)}/${Number(d)}`;
}

export function formatKoreanTime(isoStr: string): string {
  try {
    const d = new Date(isoStr);
    const hours = d.getHours();
    const mins = d.getMinutes().toString().padStart(2, '0');
    const period = hours < 12 ? '오전' : '오후';
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    return `${period} ${h12}:${mins}`;
  } catch {
    return '';
  }
}

export function calculateCatAge(birthday: string): {
  ageText: string;
  birthdayLabel: string;
  ddayText: string | null;
} {
  if (!birthday) {
    return {
      ageText: '생일을 등록해 주세요',
      birthdayLabel: '생일 미등록',
      ddayText: null,
    };
  }
  const [by, bm, bd] = birthday.split('-').map(Number);
  if (!by || !bm || !bd) {
    return { ageText: '생일 확인 필요', birthdayLabel: birthday, ddayText: null };
  }

  const todayStr = getTodayKST();
  const [ty, tm, td] = todayStr.split('-').map(Number);

  let years = ty - by;
  let months = tm - bm;
  if (td < bd) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const ageText =
    years <= 0
      ? `${Math.max(0, months)}개월`
      : months > 0
        ? `만 ${years}살 ${months}개월`
        : `만 ${years}살`;

  // Next birthday D-day
  const todayMidnight = Date.UTC(ty, tm - 1, td);
  let nextBday = Date.UTC(ty, bm - 1, bd);
  if (nextBday < todayMidnight) {
    nextBday = Date.UTC(ty + 1, bm - 1, bd);
  }
  const diffDays = Math.round((nextBday - todayMidnight) / 86400000);
  const ddayText = diffDays === 0 ? '🎉 오늘이 생일이에요!' : `생일 D-${diffDays}`;

  return {
    ageText,
    birthdayLabel: `${by}년 ${bm}월 ${bd}일생`,
    ddayText,
  };
}

export function getWaterEncouragement(count: number, goal: number): {
  headline: string;
  sub: string;
  tone: 'empty' | 'low' | 'good' | 'great';
} {
  if (count <= 0) {
    return {
      headline: '아직 물 기록이 없어요',
      sub: '물 마시는 걸 보실 때마다 아래 큰 버튼을 한 번 눌러주세요!',
      tone: 'empty',
    };
  }
  if (count < Math.max(2, goal - 1)) {
    return {
      headline: '조금 더 마시면 좋아요',
      sub: `오늘 목표(${goal}번)까지 ${goal - count}번 남았어요. 새 물로 갈아주면 좋아해요.`,
      tone: 'low',
    };
  }
  if (count < goal) {
    return {
      headline: '잘 마시고 있어요 👍',
      sub: '한 번만 더 마시면 오늘 목표 달성이에요!',
      tone: 'good',
    };
  }
  return {
    headline: '오늘 물 아주 충분해요! 💧',
    sub: `목표(${goal}번)를 채웠어요. 신장 건강에 최고예요!`,
    tone: 'great',
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
