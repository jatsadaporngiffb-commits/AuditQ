import {
  Building2,
  CalendarHeart,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Lock,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  AuditJob,
  AuditStatus,
  CarBookingStatus,
  EntryKind,
  SystemBookingStatus,
} from '../types/audit';
import {
  formatThaiDate,
  fromISODateString,
  TARGET_YEAR,
  THAI_WEEKDAYS_FULL,
  WEEKS_2027,
} from '../utils/date2027';
import {
  CAR_STATUS_LIST,
  CAR_STATUS_META,
  ENTRY_KIND_META,
  STATUS_LIST,
  STATUS_META,
  SYSTEM_BOOKING_LIST,
  SYSTEM_BOOKING_META,
} from '../utils/status';

interface WeeklyStatusViewProps {
  selectedWeekKey: string;
  onSelectWeekKey: (weekKey: string) => void;
  jobs: AuditJob[];
  allJobsForCapacity: AuditJob[];
  dailyCapacity: number;
  isAdmin: boolean;
  onAddJobOnDate: (isoDate: string, kind?: EntryKind) => void;
  onEditJob: (job: AuditJob) => void;
  onQuickStatusChange: (job: AuditJob, nextStatus: AuditStatus) => void;
  onQuickCarStatusChange: (job: AuditJob, nextCar: CarBookingStatus) => void;
  onQuickSystemStatusChange: (job: AuditJob, nextSys: SystemBookingStatus) => void;
  onRequestApprove: (job: AuditJob) => void;
  onRequestReject: (job: AuditJob) => void;
  onRequestDelete: (job: AuditJob) => void;
}

export function WeeklyStatusView({
  selectedWeekKey,
  onSelectWeekKey,
  jobs,
  allJobsForCapacity,
  dailyCapacity,
  isAdmin,
  onAddJobOnDate,
  onEditJob,
  onQuickStatusChange,
  onQuickCarStatusChange,
  onQuickSystemStatusChange,
  onRequestApprove,
  onRequestReject,
  onRequestDelete,
}: WeeklyStatusViewProps) {
  const weekIdx = Math.max(
    0,
    WEEKS_2027.findIndex((w) => w.weekKey === selectedWeekKey)
  );
  const currentWeek = WEEKS_2027[weekIdx];

  const weekEntries = jobs.filter((j) => j.weekKey === currentWeek.weekKey);
  const weekAudits = weekEntries.filter((j) => j.entryKind === 'audit');
  const pendingApprovalCount = weekAudits.filter((j) => j.status === 'pending_approval').length;
  const pendingCount = weekAudits.filter((j) => j.status === 'pending').length;
  const inProgressCount = weekAudits.filter((j) => j.status === 'in_progress').length;
  const completedCount = weekAudits.filter((j) => j.status === 'completed').length;
  const delayedCount = weekAudits.filter((j) => j.status === 'delayed').length;
  const completionPct =
    weekAudits.length > 0 ? Math.round((completedCount / weekAudits.length) * 100) : 0;

  const quarterWeeks = WEEKS_2027.filter((w) => w.quarter === currentWeek.quarter);

  return (
    <div className="space-y-5">
      {/* Week navigator header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => weekIdx > 0 && onSelectWeekKey(WEEKS_2027[weekIdx - 1].weekKey)}
            disabled={weekIdx === 0}
            className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-40"
            aria-label="สัปดาห์ก่อนหน้า"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="min-w-[230px] text-center">
            <h2 className="text-lg font-bold text-slate-900 tabular-nums">
              สัปดาห์ {currentWeek.label} · {currentWeek.shortRangeLabel}
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              ไตรมาสที่ {currentWeek.quarter} ปี {TARGET_YEAR}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              weekIdx < WEEKS_2027.length - 1 && onSelectWeekKey(WEEKS_2027[weekIdx + 1].weekKey)
            }
            disabled={weekIdx === WEEKS_2027.length - 1}
            className="p-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-40"
            aria-label="สัปดาห์ถัดไป"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Quarter jumper */}
        <div className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200 self-start lg:self-auto">
          {[1, 2, 3, 4].map((q) => {
            const active = currentWeek.quarter === q;
            return (
              <button
                key={q}
                type="button"
                onClick={() => {
                  const firstOfQuarter = WEEKS_2027.find(
                    (w) => w.quarter === q && w.isoYear === TARGET_YEAR
                  );
                  if (firstOfQuarter) onSelectWeekKey(firstOfQuarter.weekKey);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Q{q}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quarter week strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto thin-scroll pb-1">
        {quarterWeeks.map((w) => {
          const wAudits = jobs.filter((j) => j.weekKey === w.weekKey && j.entryKind === 'audit');
          const wDone = wAudits.filter((j) => j.status === 'completed').length;
          const wWait = wAudits.filter((j) => j.status === 'pending_approval').length;
          const active = w.weekKey === currentWeek.weekKey;
          return (
            <button
              key={w.weekKey}
              type="button"
              onClick={() => onSelectWeekKey(w.weekKey)}
              className={`px-3 py-2 rounded-lg border text-left transition-colors shrink-0 min-w-[82px] ${
                active
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="font-mono text-xs font-semibold tabular-nums">{w.label}</div>
              <div
                className={`text-[11px] mt-0.5 tabular-nums ${
                  active ? 'text-teal-100' : 'text-slate-500'
                }`}
              >
                {wAudits.length > 0 ? `${wDone}/${wAudits.length} เสร็จ` : 'ว่าง'}
                {wWait > 0 ? ` · รอ ${wWait}` : ''}
              </div>
            </button>
          );
        })}
      </div>

      {/* Weekly KPI summary row */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
          <div className="pt-2 lg:pt-0">
            <p className="text-xs text-slate-500">คิว Audit ทั้งหมด</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {weekAudits.length}
            </p>
          </div>
          <div className="pt-2 lg:pt-0 lg:pl-4">
            <p className="text-xs text-violet-700">รออนุมัติ (วันเต็ม)</p>
            <p className="text-2xl font-bold text-violet-700 font-mono tabular-nums mt-1">
              {pendingApprovalCount}
            </p>
          </div>
          <div className="pt-2 lg:pt-0 lg:pl-4">
            <p className="text-xs text-emerald-700">เสร็จสิ้น</p>
            <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
              {completedCount}
            </p>
          </div>
          <div className="pt-2 lg:pt-0 lg:pl-4">
            <p className="text-xs text-amber-700">กำลังดำเนินการ</p>
            <p className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1">
              {inProgressCount}
            </p>
          </div>
          <div className="pt-2 lg:pt-0 lg:pl-4">
            <p className="text-xs text-sky-700">รอดำเนินการ</p>
            <p className="text-2xl font-bold text-sky-700 font-mono tabular-nums mt-1">
              {pendingCount}
            </p>
          </div>
          <div className="pt-2 lg:pt-0 lg:pl-4">
            <p className="text-xs text-rose-700">เลื่อน / แก้ไข</p>
            <p className="text-2xl font-bold text-rose-700 font-mono tabular-nums mt-1">
              {delayedCount}
            </p>
          </div>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span>ความคืบหน้าใบงานประจำสัปดาห์ {currentWeek.label}</span>
            <span className="font-mono font-semibold text-slate-900">{completionPct}% เสร็จสิ้น</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
            {weekAudits.length > 0 && (
              <>
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${(completedCount / weekAudits.length) * 100}%` }}
                />
                <div
                  className="h-full bg-amber-500 transition-all"
                  style={{ width: `${(inProgressCount / weekAudits.length) * 100}%` }}
                />
                <div
                  className="h-full bg-sky-500 transition-all"
                  style={{ width: `${(pendingCount / weekAudits.length) * 100}%` }}
                />
                <div
                  className="h-full bg-violet-600 transition-all"
                  style={{ width: `${(pendingApprovalCount / weekAudits.length) * 100}%` }}
                />
                <div
                  className="h-full bg-rose-500 transition-all"
                  style={{ width: `${(delayedCount / weekAudits.length) * 100}%` }}
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Day-by-day Breakdown */}
      <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
        {currentWeek.dates.map((isoDate, idx) => {
          const dt = fromISODateString(isoDate);
          const dayName = THAI_WEEKDAYS_FULL[dt.getDay()];
          const dayEntries = weekEntries.filter((j) => j.date === isoDate);
          const usedSlots = allJobsForCapacity.filter(
            (j) =>
              j.date === isoDate &&
              j.entryKind === 'audit' &&
              j.status !== 'pending_approval' &&
              j.status !== 'delayed'
          ).length;
          const isFull = usedSlots >= dailyCapacity;
          const isWeekend = idx >= 5;

          return (
            <div key={isoDate} className={isWeekend ? 'bg-slate-50/40' : 'bg-white'}>
              <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-sm font-semibold text-slate-900">{dayName}</span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {formatThaiDate(isoDate, { withYear: true })}
                  </span>
                  <span
                    className={`text-xs font-medium inline-flex items-center gap-1 tabular-nums ${
                      isFull ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {isFull && <Lock className="w-3 h-3" />}
                    {isFull
                      ? `เต็ม ${usedSlots}/${dailyCapacity}`
                      : `ว่าง ${Math.max(0, dailyCapacity - usedSlots)}/${dailyCapacity}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onAddJobOnDate(isoDate, 'audit')}
                  className="text-xs font-medium text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isFull ? (isAdmin ? 'จองเพิ่ม (ผู้ดูแล)' : 'ขออนุมัติ (วันเต็ม)') : 'จองคิววันนี้'}
                </button>
              </div>

              {dayEntries.length > 0 && (
                <div className="divide-y divide-slate-100">
                  {dayEntries.map((job) => {
                    if (job.entryKind === 'office' || job.entryKind === 'event') {
                      const kMeta = ENTRY_KIND_META[job.entryKind];
                      return (
                        <div
                          key={job.id}
                          className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 border ${kMeta.bgClass} ${kMeta.borderClass} ${kMeta.textClass}`}
                            >
                              {job.entryKind === 'office' ? (
                                <Building2 className="w-3.5 h-3.5" />
                              ) : (
                                <CalendarHeart className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {job.unitName}
                              </p>
                              <p className="text-xs text-slate-500">
                                {[kMeta.label, job.timeSlot, job.auditor, job.notes]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onEditJob(job)}
                              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                              aria-label="แก้ไข"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDelete(job)}
                              className="p-2 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                              aria-label="ลบ"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    const meta = STATUS_META[job.status];
                    const carMeta = CAR_STATUS_META[job.carStatus];
                    const sysMeta = SYSTEM_BOOKING_META[job.systemBookingStatus];

                    return (
                      <div
                        key={job.id}
                        className="px-5 py-3.5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between hover:bg-slate-50/80 transition-colors"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                            <span className="font-mono text-xs text-slate-500 tabular-nums">
                              {job.jobId}
                            </span>
                            {job.auditType && (
                              <span className="font-mono text-xs font-semibold text-teal-800">
                                {job.auditType}
                              </span>
                            )}
                            <span className="text-sm font-semibold text-slate-900">
                              {job.unitName}
                            </span>
                            {job.productCode && (
                              <span className="font-mono text-xs text-slate-600">
                                Code: {job.productCode}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {[
                              job.auditor ? `ผู้ตรวจ: ${job.auditor}` : null,
                              job.timeSlot || null,
                              job.requestedBy ? `ผู้ขอ: ${job.requestedBy}` : null,
                              job.approvedBy ? `อนุมัติโดย: ${job.approvedBy}` : null,
                              job.notes || null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'ไม่มีรายละเอียดเพิ่มเติม'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {job.status === 'pending_approval' && isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => onRequestApprove(job)}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <Check className="w-3.5 h-3.5" />
                                อนุมัติ
                              </button>
                              <button
                                type="button"
                                onClick={() => onRequestReject(job)}
                                className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                ไม่อนุมัติ
                              </button>
                            </>
                          )}

                          <select
                            aria-label={`สถานะจองรถ ${job.jobId}`}
                            value={job.carStatus}
                            onChange={(e) =>
                              onQuickCarStatusChange(job, e.target.value as CarBookingStatus)
                            }
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border ${carMeta.bgClass} ${carMeta.borderClass} ${carMeta.textClass}`}
                          >
                            {CAR_STATUS_LIST.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label={`สถานะนัดหมายในระบบ ${job.jobId}`}
                            value={job.systemBookingStatus}
                            onChange={(e) =>
                              onQuickSystemStatusChange(job, e.target.value as SystemBookingStatus)
                            }
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border ${sysMeta.bgClass} ${sysMeta.borderClass} ${sysMeta.textClass}`}
                          >
                            {SYSTEM_BOOKING_LIST.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label={`เปลี่ยนสถานะใบงาน ${job.jobId}`}
                            value={job.status}
                            onChange={(e) =>
                              onQuickStatusChange(job, e.target.value as AuditStatus)
                            }
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                          >
                            {STATUS_LIST.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => onEditJob(job)}
                            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                            title="แก้ไขรายละเอียด"
                            aria-label="แก้ไขรายละเอียด"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onRequestDelete(job)}
                            className="p-2 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                            title="ลบใบงาน"
                            aria-label="ลบใบงาน"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
