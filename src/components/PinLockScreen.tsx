import { useState } from 'react';
import { Delete, HeartPulse, ShieldCheck } from 'lucide-react';

interface PinLockScreenProps {
  expectedPin: string;
  allowEmergencyWithoutPin: boolean;
  onUnlock: () => void;
  onOpenEmergency: () => void;
}

export function PinLockScreen({
  expectedPin,
  allowEmergencyWithoutPin,
  onUnlock,
  onOpenEmergency,
}: PinLockScreenProps) {
  const [digits, setDigits] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handlePress = (num: string) => {
    if (digits.length >= 4) return;
    const next = digits + num;
    setDigits(next);
    setErrorMsg('');

    if (next.length === 4) {
      if (next === expectedPin) {
        setTimeout(() => onUnlock(), 120);
      } else {
        setErrorMsg('비밀번호가 맞지 않아요. 다시 눌러주세요!');
        setTimeout(() => setDigits(''), 450);
      }
    }
  };

  const handleBackspace = () => {
    setDigits((prev) => prev.slice(0, -1));
    setErrorMsg('');
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center px-5 py-8">
      <div className="w-full max-w-md warm-card rounded-3xl p-6 sm:p-8 text-center">
        <div className="mx-auto w-28 h-28 rounded-3xl overflow-hidden border-2 border-[#EFE5D8] shadow-sm mb-4 bg-[#FAF7F2]">
          <img
            src="./images/cats-together.jpg"
            alt="별리와 아리"
            className="w-full h-full object-cover"
          />
        </div>

        <h1 className="text-2xl font-extrabold text-[#1F1D1A] tracking-tight">
          별리 · 아리 건강수첩
        </h1>
        <p className="mt-1.5 text-[15px] text-[#575047]">
          가족 비밀번호 4자리를 눌러주세요
          <br />
          <span className="text-sm text-[#7A7166]">
            (한 번만 입력하면 이 휴대폰에 자동 저장돼요)
          </span>
        </p>

        {/* PIN Dots */}
        <div className="flex items-center justify-center gap-4 my-6">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <div
                key={idx}
                className={`w-5 h-5 rounded-full border-2 transition-all duration-150 ${
                  filled
                    ? 'bg-[#E07A2F] border-[#E07A2F] scale-110'
                    : 'bg-[#FAF7F2] border-[#D6CBBF]'
                }`}
              />
            );
          })}
        </div>

        {errorMsg ? (
          <p className="text-[15px] font-semibold text-[#C93636] mb-4">{errorMsg}</p>
        ) : (
          <p className="text-sm text-[#8A8074] mb-4 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#1D7A4E]" />
            초기 기본 번호는 <strong className="text-[#1F1D1A]">1004</strong>예요 (설정에서 변경 가능)
          </p>
        )}

        {/* Large Parent-Friendly Keypad */}
        <div className="grid grid-cols-3 gap-3 max-w-[300px] mx-auto">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => handlePress(n)}
              className="h-15 rounded-2xl bg-[#FAF7F2] hover:bg-[#F3ECE2] active:scale-95 border border-[#E7DEC9] text-2xl font-bold text-[#1F1D1A] transition cursor-pointer"
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setDigits('');
              setErrorMsg('');
            }}
            className="h-15 rounded-2xl bg-[#FAF7F2] hover:bg-[#F3ECE2] active:scale-95 border border-[#E7DEC9] text-base font-semibold text-[#6B6257] transition cursor-pointer"
          >
            지우기
          </button>
          <button
            type="button"
            onClick={() => handlePress('0')}
            className="h-15 rounded-2xl bg-[#FAF7F2] hover:bg-[#F3ECE2] active:scale-95 border border-[#E7DEC9] text-2xl font-bold text-[#1F1D1A] transition cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="한 글자 지우기"
            className="h-15 rounded-2xl bg-[#FAF7F2] hover:bg-[#F3ECE2] active:scale-95 border border-[#E7DEC9] flex items-center justify-center text-[#575047] transition cursor-pointer"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>

        {allowEmergencyWithoutPin && (
          <div className="mt-6 pt-5 border-t border-[#EFE7DC]">
            <button
              type="button"
              onClick={onOpenEmergency}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#FDECEC] hover:bg-[#FADADA] border border-[#F3BABA] text-[#B52828] font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <HeartPulse className="w-5 h-5" />
              응급 · 병원 제출용 카드 바로 보기
            </button>
            <p className="mt-2 text-xs text-[#7A7166]">
              다른 병원이나 응급실에서 생일·복용약·검진 파일을 바로 보여줄 수 있어요
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
