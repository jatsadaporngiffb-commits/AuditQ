import { AuditJob } from '../types/audit';
import { TARGET_BE_YEAR, TARGET_YEAR, WEEKS_2027 } from '../utils/date2027';

interface YearOverviewViewProps {
  jobs: AuditJob[];
  onJumpToWeek: (weekKey: string) => void;
}

export function YearOverviewView({ jobs, onJumpToWeek }: YearOverviewViewProps) {
  const jobsByWeek = new Map<string, AuditJob[]>();
  for (const job of jobs) {
    if (job.entryKind !== 'audit') continue;
    const arr = jobsByWeek.get(job.weekKey);
    if (arr) arr.push(job);
    else jobsByWeek.set(job.weekKey, [job]);
  }

  const auditJobs = jobs.filter((j) => j.entryKind === 'audit');
  const totalJobs = auditJobs.length;
  const totalDone = auditJobs.filter((j) => j.status === 'completed').length;
  const totalPendingApprove = auditJobs.filter((j) => j.status === 'pending_approval').length;
  const totalDelayed = auditJobs.filter((j) => j.status === 'delayed').length;
  const overallPct = totalJobs > 0 ? Math.round((totalDone / totalJobs) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tabular-nums">
            ภาพรวมแผน Audit ทั้งปี {TARGET_YEAR} (พ.ศ. {TARGET_BE_YEAR})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            คลิกที่แต่ละสัปดาห์เพื่อเปิดดูสถานะใบงานประจำ Week และรายการรออนุมัติ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums">
          <span>
            ทั้งหมด <strong className="text-slate-900 font-mono">{totalJobs}</strong> งาน
          </span>
          <span aria-hidden="true">·</span>
          <span>
            เสร็จสิ้น <strong className="text-emerald-700 font-mono">{totalDone}</strong> (
            {overallPct}%)
          </span>
          {totalPendingApprove > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                รออนุมัติ{' '}
                <strong className="text-violet-700 font-mono">{totalPendingApprove}</strong>
              </span>
            </>
          )}
          {totalDelayed > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                เลื่อน/แก้ไข <strong className="text-rose-700 font-mono">{totalDelayed}</strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
          เสร็จสิ้น
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
          กำลังดำเนินการ
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-sky-500" aria-hidden="true" />
          รอดำเนินการ
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-violet-600" aria-hidden="true" />
          รออนุมัติ (วันเต็ม)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" aria-hidden="true" />
          เลื่อน / แก้ไข
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {[1, 2, 3, 4].map((quarter) => {
          const qWeeks = WEEKS_2027.filter((w) => w.quarter === quarter);
          const qJobs = qWeeks.flatMap((w) => jobsByWeek.get(w.weekKey) || []);
          const qDone = qJobs.filter((j) => j.status === 'completed').length;

          return (
            <section
              key={quarter}
              className="rounded-xl border border-slate-200 bg-white overflow-hidden"
            >
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  ไตรมาสที่ {quarter} (Q{quarter})
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {qDone}/{qJobs.length} งานเสร็จสิ้น
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {qWeeks.map((week) => {
                  const wJobs = jobsByWeek.get(week.weekKey) || [];
                  const done = wJobs.filter((j) => j.status === 'completed').length;
                  const prog = wJobs.filter((j) => j.status === 'in_progress').length;
                  const pend = wJobs.filter((j) => j.status === 'pending').length;
                  const waitApprove = wJobs.filter((j) => j.status === 'pending_approval').length;
                  const delay = wJobs.filter((j) => j.status === 'delayed').length;
                  const count = wJobs.length;

                  return (
                    <button
                      key={week.weekKey}
                      type="button"
                      onClick={() => onJumpToWeek(week.weekKey)}
                      className="w-full px-4 py-2.5 grid grid-cols-[78px_118px_1fr_92px] items-center gap-3 text-left hover:bg-teal-50/50 transition-colors"
                    >
                      <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {week.label}
                      </span>
                      <span className="text-xs text-slate-500 truncate tabular-nums">
                        {week.shortRangeLabel}
                      </span>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex">
                        {count > 0 && (
                          <>
                            <div
                              className="h-full bg-emerald-600"
                              style={{ width: `${(done / count) * 100}%` }}
                            />
                            <div
                              className="h-full bg-amber-500"
                              style={{ width: `${(prog / count) * 100}%` }}
                            />
                            <div
                              className="h-full bg-sky-500"
                              style={{ width: `${(pend / count) * 100}%` }}
                            />
                            <div
                              className="h-full bg-violet-600"
                              style={{ width: `${(waitApprove / count) * 100}%` }}
                            />
                            <div
                              className="h-full bg-rose-500"
                              style={{ width: `${(delay / count) * 100}%` }}
                            />
                          </>
                        )}
                      </div>
                      <span className="text-xs text-right font-mono tabular-nums text-slate-600">
                        {count > 0 ? `${done}/${count} เสร็จ` : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
