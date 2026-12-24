import { CalendarRange, FileSpreadsheet, RefreshCw, ShieldCheck } from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

const QUARTER_BLOCKS = [
  { label: 'Q1', range: 'W01 – W13', months: 'ม.ค. · ก.พ. · มี.ค.' },
  { label: 'Q2', range: 'W14 – W26', months: 'เม.ย. · พ.ค. · มิ.ย.' },
  { label: 'Q3', range: 'W27 – W39', months: 'ก.ค. · ส.ค. · ก.ย.' },
  { label: 'Q4', range: 'W40 – W52', months: 'ต.ค. · พ.ย. · ธ.ค.' },
];

export function SignedOutLanding({ onSignIn, isSigningIn, notice }: SignedOutLandingProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Minimal single-row header */}
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          AuditQ 2027
        </span>
        <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
          ปฏิทินคิวงาน · Google Sheets
        </span>
      </header>

      {/* Main split content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
          {/* Left column: clear sign-in statement & CTA */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-teal-700 mb-4 tracking-wide">
              แผนงานตรวจสอบประจำปี 2027 (พ.ศ. 2570)
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-bold text-slate-900 leading-[1.18] tracking-tight mb-5 [text-wrap:balance]">
              ปฏิทินลงคิววัน Audit ปี 2027 ซิงค์กับ Google Sheets แบบเรียลไทม์
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              เชื่อมต่อบัญชี Google เพื่อเข้าถึง Google Sheets สำหรับลงคิวตรวจสอบทั้ง 52 สัปดาห์
              ติดตามสถานะใบงานประจำ Week และอัปเดตข้อมูลตรงกับทีมได้ทันที
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-5">
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isSigningIn}
                label={isSigningIn ? 'กำลังเชื่อมต่อบัญชี Google...' : 'Sign in with Google'}
              />
            </div>

            {notice && (
              <div
                role="alert"
                className="mt-2 p-3.5 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-800 max-w-md"
              >
                {notice}
              </div>
            )}

            <div className="mt-8 pt-6 border-t border-slate-200 flex items-start gap-2.5 text-xs text-slate-500 max-w-md">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                แอปจะขอสิทธิ์เข้าถึง Google Sheets ด้วยความยินยอมของคุณ เพื่ออ่าน สร้าง และอัปเดตเฉพาะสเปรดชีตที่คุณเลือกเชื่อมต่อ โดยมีการยืนยันก่อนแก้ไขข้อมูลทุกครั้ง
              </p>
            </div>
          </div>

          {/* Right column: clean architectural 2027 calendar structure diagram (no fake data) */}
          <div className="lg:col-span-6 flex items-stretch">
            <div className="w-full rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-5 border-b border-slate-100">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      โครงสร้างแผน Audit ประจำปี 2027
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      มาตรฐานสัปดาห์ ISO-8601 · เริ่มวันจันทร์ถึงวันอาทิตย์
                    </p>
                  </div>
                  <span className="font-mono text-xs font-medium text-teal-700 tabular-nums">
                    52 Weeks
                  </span>
                </div>

                {/* Structural 4-quarter grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-6">
                  {QUARTER_BLOCKS.map((q) => (
                    <div
                      key={q.label}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex items-baseline justify-between mb-1.5">
                        <span className="text-sm font-semibold text-slate-900">{q.label}</span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {q.range}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">{q.months}</p>
                      <div className="mt-3 grid grid-cols-13 gap-1" aria-hidden="true">
                        {Array.from({ length: 13 }).map((_, idx) => (
                          <div
                            key={idx}
                            className="h-3 rounded-[3px] bg-slate-200/80"
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Real capabilities summary */}
              <div className="mt-7 pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="flex items-start gap-2.5">
                  <CalendarRange className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">ปฏิทินทั้งปี</p>
                    <p className="text-xs text-slate-500 mt-0.5">มุมมองเดือน สัปดาห์ และทั้งปี</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <FileSpreadsheet className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">Google Sheets</p>
                    <p className="text-xs text-slate-500 mt-0.5">เชื่อมไฟล์เดิมหรือสร้างเทมเพลต</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <RefreshCw className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">ซิงค์เรียลไทม์</p>
                    <p className="text-xs text-slate-500 mt-0.5">อัปเดตสถานะใบงานอัตโนมัติ</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
