import {
  Building2,
  CalendarHeart,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
} from 'lucide-react';
import { AuditJob, EntryKind } from '../types/audit';
import {
  getMonthCalendarRows,
  TARGET_BE_YEAR,
  TARGET_YEAR,
  THAI_MONTHS,
  THAI_MONTHS_SHORT,
  THAI_WEEKDAYS_MON,
} from '../utils/date2027';
import { ENTRY_KIND_META, STATUS_META } from '../utils/status';

interface MonthCalendarViewProps {
  monthIndex: number;
  onMonthChange: (nextMonth: number) => void;
  jobs: AuditJob[];
  /** All unfiltered jobs for accurate hotel-style slot capacity computation */
  allJobsForCapacity: AuditJob[];
  dailyCapacity: number;
  isAdmin: boolean;
  onAddJobOnDate: (isoDate: string, kind?: EntryKind) => void;
  onSelectJob: (job: AuditJob) => void;
  onJumpToWeek: (weekKey: string) => void;
}

export function MonthCalendarView({
  monthIndex,
  onMonthChange,
  jobs,
  allJobsForCapacity,
  dailyCapacity,
  isAdmin,
  onAddJobOnDate,
  onSelectJob,
  onJumpToWeek,
}: MonthCalendarViewProps) {
  const rows = getMonthCalendarRows(monthIndex, TARGET_YEAR);

  const jobsByDate = new Map<string, AuditJob[]>();
  const jobsByWeek = new Map<string, AuditJob[]>();
  const usedSlotsByDate = new Map<string, number>();

  for (const job of jobs) {
    const dayArr = jobsByDate.get(job.date);
    if (dayArr) dayArr.push(job);
    else jobsByDate.set(job.date, [job]);

    const weekArr = jobsByWeek.get(job.weekKey);
    if (weekArr) weekArr.push(job);
    else jobsByWeek.set(job.weekKey, [job]);
  }

  // Always compute room/slot availability against ALL confirmed Audit rows
  for (const job of allJobsForCapacity) {
    if (
      job.entryKind === 'audit' &&
      job.status !== 'pending_approval' &&
      job.status !== 'delayed'
    ) {
      usedSlotsByDate.set(job.date, (usedSlotsByDate.get(job.date) || 0) + 1);
    }
  }

  return (
    <div className="space-y-4">
      {/* Month controls & quick entry shortcuts */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onMonthChange(Math.max(0, monthIndex - 1))}
            disabled={monthIndex === 0}
            className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-40"
            aria-label="เดือนก่อนหน้า"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="min-w-[200px] text-center">
            <h2 className="text-lg font-bold text-slate-900 tabular-nums">
              {THAI_MONTHS[monthIndex]} {TARGET_YEAR}
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              พ.ศ. {TARGET_BE_YEAR} · โควตา Audit {dailyCapacity} คิว/วัน
            </p>
          </div>
          <button
            type="button"
            onClick={() => onMonthChange(Math.min(11, monthIndex + 1))}
            disabled={monthIndex === 11}
            className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-40"
            aria-label="เดือนถัดไป"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Quick 12-month switcher */}
        <div className="flex items-center gap-1 overflow-x-auto thin-scroll pb-1 xl:pb-0">
          {THAI_MONTHS_SHORT.map((label, idx) => {
            const active = idx === monthIndex;
            return (
              <button
                key={label}
                type="button"
                onClick={() => onMonthChange(idx)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Availability & Entry Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
            คิวว่าง
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
            ใกล้เต็ม (เหลือ 1)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-rose-700" aria-hidden="true" />
            เต็ม (ต้องผู้ดูแลอนุมัติ)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-violet-600" aria-hidden="true" />
            รออนุมัติ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
            ทำงานบริษัท
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarHeart className="w-3.5 h-3.5 text-orange-700" aria-hidden="true" />
            เหตุการณ์สำคัญ
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onAddJobOnDate(`2027-${String(monthIndex + 1).padStart(2, '0')}-04`, 'office')
            }
            className="px-2.5 py-1 text-xs font-medium text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-md hover:bg-indigo-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Building2 className="w-3.5 h-3.5" />
            ลงวันทำงานบริษัท
          </button>
          <button
            type="button"
            onClick={() =>
              onAddJobOnDate(`2027-${String(monthIndex + 1).padStart(2, '0')}-04`, 'event')
            }
            className="px-2.5 py-1 text-xs font-medium text-orange-800 bg-orange-50 border border-orange-200 rounded-md hover:bg-orange-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <CalendarHeart className="w-3.5 h-3.5" />
            ลงเหตุการณ์สำคัญ
          </button>
        </div>
      </div>

      {/* Hotel-Style Calendar Grid */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto thin-scroll">
          <div className="min-w-[960px]">
            <div className="grid grid-cols-[128px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50">
              <div className="px-3 py-2.5 text-xs font-semibold text-slate-500 border-r border-slate-200">
                สัปดาห์ (Week)
              </div>
              {THAI_WEEKDAYS_MON.map((day, idx) => (
                <div
                  key={day}
                  className={`px-3 py-2.5 text-xs font-semibold border-r last:border-r-0 border-slate-200 ${
                    idx >= 5 ? 'text-slate-400' : 'text-slate-700'
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="divide-y divide-slate-200">
              {rows.map(({ week, cells }) => {
                const weekAudits = (jobsByWeek.get(week.weekKey) || []).filter(
                  (j) => j.entryKind === 'audit'
                );
                const completedCount = weekAudits.filter((j) => j.status === 'completed').length;
                const pendingApprovalCount = weekAudits.filter(
                  (j) => j.status === 'pending_approval'
                ).length;
                const delayedCount = weekAudits.filter((j) => j.status === 'delayed').length;
                const completionPct =
                  weekAudits.length > 0
                    ? Math.round((completedCount / weekAudits.length) * 100)
                    : 0;

                return (
                  <div
                    key={week.weekKey}
                    className="grid grid-cols-[128px_repeat(7,minmax(0,1fr))] min-h-[142px]"
                  >
                    {/* Left Week Summary Cell */}
                    <button
                      type="button"
                      onClick={() => onJumpToWeek(week.weekKey)}
                      className="p-3 text-left bg-slate-50/70 hover:bg-teal-50/60 border-r border-slate-200 transition-colors flex flex-col justify-between group"
                    >
                      <div>
                        <span className="font-mono text-xs font-semibold text-slate-900 group-hover:text-teal-800 tabular-nums">
                          {week.label}
                        </span>
                        <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          {week.shortRangeLabel}
                        </p>
                      </div>

                      <div className="mt-3 space-y-1.5">
                        {weekAudits.length > 0 ? (
                          <>
                            <div className="flex items-center justify-between text-[11px] tabular-nums">
                              <span className="text-slate-600 font-medium">
                                {completedCount}/{weekAudits.length} เสร็จ
                              </span>
                              <span className="font-mono text-slate-500">{completionPct}%</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden flex">
                              <div
                                className="h-full bg-emerald-600 transition-all"
                                style={{ width: `${completionPct}%` }}
                              />
                              {delayedCount > 0 && (
                                <div
                                  className="h-full bg-rose-500 transition-all"
                                  style={{
                                    width: `${Math.round((delayedCount / weekAudits.length) * 100)}%`,
                                  }}
                                />
                              )}
                            </div>
                            {pendingApprovalCount > 0 && (
                              <p className="text-[10px] font-semibold text-violet-700 tabular-nums">
                                รออนุมัติ {pendingApprovalCount} รายการ
                              </p>
                            )}
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-400">ไม่มีคิว Audit</span>
                        )}
                      </div>
                    </button>

                    {/* 7 Day Cells with Hotel-Style Availability */}
                    {cells.map((cell) => {
                      const dayJobs = jobsByDate.get(cell.isoDate) || [];
                      const usedSlots = usedSlotsByDate.get(cell.isoDate) || 0;
                      const remaining = Math.max(0, dailyCapacity - usedSlots);
                      const isFull = usedSlots >= dailyCapacity;

                      return (
                        <div
                          key={cell.isoDate}
                          className={`p-2 border-r last:border-r-0 border-slate-200 flex flex-col group/cell transition-colors ${
                            !cell.inCurrentMonth
                              ? 'bg-slate-50/50 text-slate-400'
                              : isFull
                              ? 'bg-rose-50/35'
                              : cell.isWeekend
                              ? 'bg-slate-50/30'
                              : 'bg-white'
                          }`}
                        >
                          {/* Day header + Hotel Availability status */}
                          <div className="flex items-center justify-between gap-1 mb-1.5">
                            <span
                              className={`font-mono text-xs tabular-nums ${
                                cell.inCurrentMonth
                                  ? 'font-semibold text-slate-900'
                                  : 'font-normal text-slate-400'
                              }`}
                            >
                              {cell.dayNumber}
                            </span>

                            {cell.inCurrentMonth && (
                              <button
                                type="button"
                                onClick={() => onAddJobOnDate(cell.isoDate, 'audit')}
                                title={
                                  isFull
                                    ? isAdmin
                                      ? 'วันเต็ม — จองเพิ่มด้วยสิทธิ์ผู้ดูแล'
                                      : 'วันเต็ม — ส่งคำขอให้ผู้ดูแลอนุมัติ'
                                    : `จองคิว Audit (เหลือ ${remaining} คิว)`
                                }
                                className={`inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                                  isFull
                                    ? 'text-rose-800 bg-rose-100/90 hover:bg-rose-200'
                                    : remaining === 1
                                    ? 'text-amber-800 bg-amber-50 hover:bg-amber-100'
                                    : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                                }`}
                              >
                                {isFull ? (
                                  <>
                                    <Lock className="w-2.5 h-2.5" />
                                    เต็ม {usedSlots}/{dailyCapacity}
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-2.5 h-2.5" />
                                    ว่าง {remaining}/{dailyCapacity}
                                  </>
                                )}
                              </button>
                            )}
                          </div>

                          {/* Entries inside day cell */}
                          <div className="space-y-1 flex-1">
                            {dayJobs.slice(0, 3).map((job) => {
                              if (job.entryKind === 'office' || job.entryKind === 'event') {
                                const kMeta = ENTRY_KIND_META[job.entryKind];
                                return (
                                  <button
                                    key={job.id}
                                    type="button"
                                    onClick={() => onSelectJob(job)}
                                    className={`w-full text-left px-2 py-1 rounded-md border transition-colors hover:brightness-95 ${kMeta.bgClass} ${kMeta.borderClass} ${kMeta.textClass}`}
                                  >
                                    <div className="flex items-center gap-1 text-[10px] font-semibold truncate">
                                      {job.entryKind === 'office' ? (
                                        <Building2 className="w-2.5 h-2.5 shrink-0" />
                                      ) : (
                                        <CalendarHeart className="w-2.5 h-2.5 shrink-0" />
                                      )}
                                      <span className="truncate">{job.unitName}</span>
                                    </div>
                                  </button>
                                );
                              }

                              const meta = STATUS_META[job.status];
                              return (
                                <button
                                  key={job.id}
                                  type="button"
                                  onClick={() => onSelectJob(job)}
                                  className={`w-full text-left px-2 py-1.5 rounded-md border transition-colors hover:brightness-95 ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                                >
                                  <div className="text-[11px] font-semibold truncate leading-snug">
                                    {job.auditType ? `[${job.auditType}] ` : ''}
                                    {job.unitName}
                                  </div>
                                  <div className="text-[10px] opacity-85 truncate mt-0.5 tabular-nums">
                                    {job.productCode ? `${job.productCode} · ` : ''}
                                    {meta.shortLabel}
                                  </div>
                                </button>
                              );
                            })}
                            {dayJobs.length > 3 && (
                              <button
                                type="button"
                                onClick={() => onJumpToWeek(week.weekKey)}
                                className="w-full text-left px-2 py-0.5 text-[11px] font-medium text-teal-700 hover:bg-teal-50 rounded transition-colors tabular-nums"
                              >
                                +{dayJobs.length - 3} รายการเพิ่มเติม
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
