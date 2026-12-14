import { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  HeartPulse,
  Lock,
  Save,
  Smartphone,
  Type,
} from 'lucide-react';
import type { AppDataBundle, AppSettings, CatProfile } from '../types';
import { calculateCatAge } from '../lib/healthGuide';
import { exportBackupJson } from '../lib/storage';
import { isCloudConfigured } from '../lib/supabaseClient';

interface ProfileSettingsTabProps {
  cat: CatProfile;
  settings: AppSettings;
  fullBundle: AppDataBundle;
  largeFont: boolean;
  onToggleLargeFont: (large: boolean) => void;
  onUpdateCat: (cat: CatProfile) => Promise<void>;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onOpenEmergency: () => void;
  onLockNow: () => void;
}

export function ProfileSettingsTab({
  cat,
  settings,
  fullBundle,
  largeFont,
  onToggleLargeFont,
  onUpdateCat,
  onUpdateSettings,
  onOpenEmergency,
  onLockNow,
}: ProfileSettingsTabProps) {
  const [form, setForm] = useState<CatProfile>(cat);
  const [trackedId, setTrackedId] = useState(cat.id);
  const [savingCat, setSavingCat] = useState(false);
  const [catSaved, setCatSaved] = useState(false);

  const [newPin, setNewPin] = useState(settings.family_pin || '1004');
  const [pinMsg, setPinMsg] = useState('');

  if (trackedId !== cat.id) {
    setTrackedId(cat.id);
    setForm(cat);
    setCatSaved(false);
  }

  const ageInfo = calculateCatAge(form.birthday);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      await onUpdateCat(form);
      setCatSaved(true);
      setTimeout(() => setCatSaved(false), 2400);
    } finally {
      setSavingCat(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPin.replace(/\D/g, '');
    if (cleaned.length !== 4) {
      setPinMsg('비밀번호는 숫자 4자리로 입력해 주세요.');
      return;
    }
    await onUpdateSettings({ family_pin: cleaned });
    setNewPin(cleaned);
    setPinMsg('가족 비밀번호가 저장되었어요!');
    setTimeout(() => setPinMsg(''), 2500);
  };

  return (
    <div className="space-y-5">
      {/* 1. Emergency Vet Passport Hero Button */}
      <section className="rounded-3xl bg-gradient-to-br from-[#C93B3B] to-[#A62828] text-white p-5 sm:p-6 shadow-md">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <HeartPulse className="w-7 h-7" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-extrabold">
              병원 · 응급 제출용 건강 카드
            </h2>
            <p className="mt-1 text-sm sm:text-[15px] text-white/90">
              처음 가는 병원이나 야간 응급실에서도 별리·아리의 생일, 몸무게, 복용약,
              건강검진 원본 파일을 한 번에 보여줄 수 있어요.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenEmergency}
          className="mt-4 w-full min-h-[54px] rounded-2xl bg-white text-[#A62828] hover:bg-[#FFF5F5] font-extrabold text-lg transition cursor-pointer"
        >
          🏥 지금 병원 제출용 카드 열기
        </button>
      </section>

      {/* 2. Editable Cat Profile & Birthday Registration */}
      <section className="warm-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-3.5 mb-5">
          <img
            src={cat.avatar_key === 'byeolli' ? './images/byeolli.jpg' : './images/ari.jpg'}
            alt={cat.name}
            className="w-16 h-16 rounded-2xl object-cover border-2 border-[#E7DCCD]"
          />
          <div>
            <h3 className="text-xl font-extrabold text-[#1F1D1A]">
              {cat.name} 기본 정보 · 생일 등록
            </h3>
            <p className="text-sm font-semibold text-[#6B6257]">
              {form.birthday ? `${ageInfo.birthdayLabel} (${ageInfo.ageText})` : '생일을 입력해 두면 나이가 자동으로 계산돼요'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                🎂 생일 (병원 접수용 필수!)
              </label>
              <input
                type="date"
                value={form.birthday}
                onChange={(e) => setForm({ ...form, birthday: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base font-bold"
              />
            </div>

            <div>
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                ⚖️ 최근 몸무게 (kg)
              </label>
              <input
                type="number"
                step="0.01"
                value={form.weight_kg ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    weight_kg: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder="예: 4.8"
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base font-bold"
              />
            </div>

            <div>
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                성별
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {['여아', '남아', '미입력'].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setForm({ ...form, gender: g })}
                    className={`py-3 rounded-xl text-sm font-bold border transition cursor-pointer ${
                      form.gender === g
                        ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                        : 'bg-[#FAF7F2] text-[#4A433B] border-[#DDD3C5]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                중성화 여부
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: '중성화 완료', val: true },
                  { label: '안 함', val: false },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setForm({ ...form, neutered: opt.val })}
                    className={`py-3 rounded-xl text-sm font-bold border transition cursor-pointer ${
                      form.neutered === opt.val
                        ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                        : 'bg-[#FAF7F2] text-[#4A433B] border-[#DDD3C5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                💧 하루 물 마시기 목표 횟수
              </label>
              <select
                value={form.water_goal_times || 4}
                onChange={(e) =>
                  setForm({ ...form, water_goal_times: Number(e.target.value) })
                }
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base font-bold"
              >
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    하루 {n}번 목표
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                혈액형 (알고 있으면 입력)
              </label>
              <select
                value={form.blood_type || '미확인'}
                onChange={(e) => setForm({ ...form, blood_type: e.target.value })}
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base font-bold"
              >
                {['미확인', 'A형', 'B형', 'AB형'].map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                내장칩 (마이크로칩) 번호
              </label>
              <input
                type="text"
                value={form.microchip_no}
                onChange={(e) => setForm({ ...form, microchip_no: e.target.value })}
                placeholder="예: 4101000..."
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
              />
            </div>

            <div>
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                단골 동물병원 이름
              </label>
              <input
                type="text"
                value={form.primary_vet_name}
                onChange={(e) =>
                  setForm({ ...form, primary_vet_name: e.target.value })
                }
                placeholder="예: 해맑은 동물병원"
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                단골 동물병원 전화번호 (응급카드에서 바로 전화 가능)
              </label>
              <input
                type="tel"
                value={form.primary_vet_phone}
                onChange={(e) =>
                  setForm({ ...form, primary_vet_phone: e.target.value })
                }
                placeholder="예: 02-1234-5678"
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                알레르기 · 못 먹는 음식/약
              </label>
              <input
                type="text"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                placeholder="예: 닭고기 알레르기 있음 / 특이사항 없음"
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                기저질환 · 과거 큰 병력 (응급실 전달용)
              </label>
              <input
                type="text"
                value={form.chronic_conditions}
                onChange={(e) =>
                  setForm({ ...form, chronic_conditions: e.target.value })
                }
                placeholder="예: 방광염 이력 있음, 심잡음 관찰 중 (없으면 비워두세요)"
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-extrabold text-[#3E3831] mb-1">
                성격 · 돌봄 참고 메모
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="예: 병원에서 조금 긴장하는 편이에요."
                className="w-full px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-base"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingCat}
            className="w-full min-h-[54px] rounded-2xl bg-[#1F1D1A] hover:bg-[#332F29] disabled:opacity-60 text-white font-extrabold text-lg flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Save className="w-5 h-5" />
            {savingCat ? '저장 중...' : `${cat.name} 정보 저장하기`}
          </button>

          {catSaved && (
            <p className="text-center text-base font-bold text-[#1D7A4E] flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-5 h-5" />
              {cat.name}의 정보가 저장되었어요!
            </p>
          )}
        </form>
      </section>

      {/* 3. Font Size & Family Security */}
      <section className="warm-card rounded-3xl p-5 sm:p-6 space-y-5">
        <h3 className="text-lg font-extrabold text-[#1F1D1A]">
          화면 크기 · 가족 비밀번호 설정
        </h3>

        {/* Font size */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <Type className="w-5 h-5 text-[#E07A2F]" />
            <div>
              <div className="font-extrabold text-base text-[#1F1D1A]">글자 크기</div>
              <div className="text-sm text-[#6B6257]">
                눈이 편한 크기로 언제든 바꿀 수 있어요
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onToggleLargeFont(false)}
              className={`px-4 py-2.5 rounded-xl font-bold text-sm border cursor-pointer ${
                !largeFont
                  ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                  : 'bg-[#FAF7F2] text-[#4A433B] border-[#DDD3C5]'
              }`}
            >
              보통
            </button>
            <button
              type="button"
              onClick={() => onToggleLargeFont(true)}
              className={`px-4 py-2.5 rounded-xl font-bold text-sm border cursor-pointer ${
                largeFont
                  ? 'bg-[#1F1D1A] text-white border-[#1F1D1A]'
                  : 'bg-[#FAF7F2] text-[#4A433B] border-[#DDD3C5]'
              }`}
            >
              크게 (추천)
            </button>
          </div>
        </div>

        {/* Family 4-digit PIN */}
        <form
          onSubmit={handleSavePin}
          className="pt-4 border-t border-[#EFE7DC] space-y-3"
        >
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#1D7A4E]" />
            <span className="font-extrabold text-base text-[#1F1D1A]">
              가족 공통 4자리 비밀번호
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="숫자 4자리"
              className="w-40 px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-lg font-extrabold tracking-widest text-center"
            />
            <button
              type="submit"
              className="px-5 py-3 rounded-xl bg-[#1D7A4E] hover:bg-[#16623E] text-white font-bold text-base cursor-pointer"
            >
              변경 저장
            </button>
            <button
              type="button"
              onClick={onLockNow}
              className="px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#DDD3C5] text-[#4A433B] font-bold text-sm cursor-pointer"
            >
              잠금 테스트
            </button>
          </div>
          {pinMsg && <p className="text-sm font-bold text-[#1D7A4E]">{pinMsg}</p>}
        </form>

        {/* Emergency without PIN toggle */}
        <div className="pt-4 border-t border-[#EFE7DC] flex items-center justify-between gap-4">
          <div>
            <div className="font-extrabold text-base text-[#1F1D1A]">
              잠금 화면에서 병원·응급 카드 바로 열기
            </div>
            <div className="text-sm text-[#6B6257]">
              응급 시 비밀번호를 몰라도 생일·복용약·검진 파일을 바로 볼 수 있어요
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.allow_emergency_without_pin}
            onClick={() =>
              onUpdateSettings({
                allow_emergency_without_pin: !settings.allow_emergency_without_pin,
              })
            }
            className={`w-14 h-8 rounded-full p-1 transition shrink-0 cursor-pointer ${
              settings.allow_emergency_without_pin ? 'bg-[#1D7A4E]' : 'bg-[#CFC5B8]'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full bg-white shadow transition-transform ${
                settings.allow_emergency_without_pin ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* 4. Cloud Sync Status & Parent Home Screen Tip */}
      <section className="warm-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          {isCloudConfigured ? (
            <div className="w-10 h-10 rounded-2xl bg-[#E8F7EF] text-[#1D7A4E] flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-2xl bg-[#FFF3E6] text-[#C96820] flex items-center justify-center shrink-0">
              <CloudOff className="w-5 h-5" />
            </div>
          )}
          <div className="flex-1">
            <h3 className="text-base font-extrabold text-[#1F1D1A]">
              {isCloudConfigured
                ? '클라우드 실시간 동기화 연결됨 (Supabase)'
                : '현재 이 기기 저장 모드 (클라우드 연결 전)'}
            </h3>
            <p className="mt-0.5 text-sm text-[#6B6257]">
              {isCloudConfigured
                ? '부모님 휴대폰과 내 휴대폰, 병원에서도 기록과 파일이 실시간으로 안전하게 공유됩니다.'
                : '지금도 바로 써보실 수 있고, GitHub Secrets 또는 Vercel 환경변수에 무료 Supabase 주소와 키를 넣으면 가족 모두의 폰에서 실시간 공유됩니다.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => exportBackupJson(fullBundle)}
          className="w-full py-3 rounded-2xl bg-[#FAF7F2] hover:bg-[#F1E8DC] border border-[#DDD3C5] text-[#3E3831] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          전체 기록 백업 파일(JSON) 내보내기
        </button>

        <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE1D5] p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 font-extrabold text-sm text-[#1F1D1A]">
            <Smartphone className="w-4 h-4 text-[#E07A2F]" />
            부모님 휴대폰 바탕화면에 앱처럼 꺼내두기
          </div>
          <p className="text-sm text-[#575047]">
            • <strong>갤럭시 (크롬):</strong> 오른쪽 위 <strong>⋮</strong> →{' '}
            <strong>홈 화면에 추가</strong>
          </p>
          <p className="text-sm text-[#575047]">
            • <strong>아이폰 (사파리):</strong> 아래 가운데{' '}
            <strong>공유 버튼(□↑)</strong> → <strong>홈 화면에 추가</strong>
          </p>
        </div>
      </section>
    </div>
  );
}
