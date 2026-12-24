import { useMemo, useState } from 'react';
import { ArrowUpDown, Check, Download, Edit3, Search, Trash2 } from 'lucide-react';
import {
  AuditJob,
  AuditStatus,
  CarBookingStatus,
  SystemBookingStatus,
} from '../types/audit';
import { formatThaiDate } from '../utils/date2027';
import {
  CAR_STATUS_LIST,
  CAR_STATUS_META,
  ENTRY_KIND_META,
  STATUS_LIST,
  STATUS_META,
  SYSTEM_BOOKING_LIST,
  SYSTEM_BOOKING_META,
} from '../utils/status';

interface LedgerTableViewProps {
  jobs: AuditJob[];
  isAdmin: boolean;
  onEditJob: (job: AuditJob) => void;
  onQuickStatusChange: (job: AuditJob, nextStatus: AuditStatus) => void;
  onQuickCarStatusChange: (job: AuditJob, nextCar: CarBookingStatus) => void;
  onQuickSystemStatusChange: (job: AuditJob, nextSys: SystemBookingStatus) => void;
  onRequestApprove: (job: AuditJob) => void;
  onRequestDelete: (job: AuditJob) => void;
}

type SortKey = 'date' | 'jobId' | 'unitName' | 'status' | 'rowNumber';

export function LedgerTableView({
  jobs,
  isAdmin,
  onEditJob,
  onQuickStatusChange,
  onQuickCarStatusChange,
  onQuickSystemStatusChange,
  onRequestApprove,
  onRequestDelete,
}: LedgerTableViewProps) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? jobs.filter(
          (j) =>
            j.jobId.toLowerCase().includes(q) ||
            j.unitName.toLowerCase().includes(q) ||
            j.productCode.toLowerCase().includes(q) ||
            j.auditor.toLowerCase().includes(q) ||
            j.auditType.toLowerCase().includes(q) ||
            j.weekLabel.toLowerCase().includes(q) ||
            j.notes.toLowerCase().includes(q)
        )
      : [...jobs];

    list.sort((a, b) => {
      const cmp =
        sortKey === 'rowNumber'
          ? a.rowNumber - b.rowNumber
          : String(a[sortKey]).localeCompare(String(b[sortKey]), 'th');
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [jobs, search, sortKey, sortDir]);

  const handleExportCSV = () => {
    const headers = [
      'Job ID',
      'วันที่',
      'Week',
      'ประเภทรายการ',
      'สาขา / รายการ',
      'ประเภท Audit',
      'Code สินค้า',
      'ผู้ตรวจ',
      'สถานะใบงาน',
      'สถานะจองรถ',
      'สถานะนัดหมายในระบบ',
      'เวลา',
      'ผู้ขอจอง',
      'ผู้อนุมัติ',
      'หมายเหตุ',
      'อัปเดตล่าสุด',
    ];
    const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = filtered.map((j) =>
      [
        j.jobId,
        j.date,
        j.weekLabel,
        ENTRY_KIND_META[j.entryKind].sheetValue,
        j.unitName,
        j.auditType,
        j.productCode,
        j.auditor,
        STATUS_META[j.status].label,
        j.entryKind === 'audit' ? CAR_STATUS_META[j.carStatus].label : '',
        j.entryKind === 'audit' ? SYSTEM_BOOKING_META[j.systemBookingStatus].label : '',
        j.timeSlot,
        j.requestedBy,
        j.approvedBy,
        j.notes,
        j.updatedAt,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'audit-queue-2027.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหา Job ID, Code สินค้า, สาขา, ผู้ตรวจ, W01..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400"
          />
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
            แสดง {filtered.length} รายการ
          </span>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            ดาวน์โหลด CSV
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto thin-scroll">
          <table className="w-full text-left border-collapse min-w-[1180px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-3.5 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('jobId')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Job ID
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3.5 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    วันที่ / Week
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3.5 py-3 whitespace-nowrap">หมวด</th>
                <th className="px-3.5 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('unitName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    สาขา / รายการ
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3.5 py-3 whitespace-nowrap">ประเภท / Code</th>
                <th className="px-3.5 py-3 whitespace-nowrap">สถานะจองรถ</th>
                <th className="px-3.5 py-3 whitespace-nowrap">นัดหมายในระบบ</th>
                <th className="px-3.5 py-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    สถานะใบงาน
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3.5 py-3 text-right whitespace-nowrap">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                    ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา
                  </td>
                </tr>
              ) : (
                filtered.map((job) => {
                  const meta = STATUS_META[job.status];
                  const carMeta = CAR_STATUS_META[job.carStatus];
                  const sysMeta = SYSTEM_BOOKING_META[job.systemBookingStatus];
                  const kMeta = ENTRY_KIND_META[job.entryKind];

                  return (
                    <tr key={job.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3.5 py-2.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {job.jobId}
                      </td>
                      <td className="px-3.5 py-2.5 text-xs text-slate-900 tabular-nums whitespace-nowrap">
                        <div>{formatThaiDate(job.date)}</div>
                        <div className="text-[11px] text-teal-700 font-mono">
                          {job.weekLabel}
                          {job.timeSlot ? ` · ${job.timeSlot}` : ''}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-xs whitespace-nowrap">
                        <span className={`font-medium ${kMeta.textClass}`}>{kMeta.sheetValue}</span>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="text-sm font-medium text-slate-900">{job.unitName}</div>
                        <div className="text-xs text-slate-500 truncate max-w-[240px]">
                          {[job.auditor, job.notes].filter(Boolean).join(' · ') || '—'}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-xs whitespace-nowrap">
                        {job.entryKind === 'audit' ? (
                          <div>
                            <div className="font-semibold text-slate-800">
                              {job.auditType || '—'}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {job.productCode || '—'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        {job.entryKind === 'audit' ? (
                          <select
                            aria-label={`จองรถ ${job.jobId}`}
                            value={job.carStatus}
                            onChange={(e) =>
                              onQuickCarStatusChange(job, e.target.value as CarBookingStatus)
                            }
                            className={`px-2 py-1 text-xs font-medium rounded-md border ${carMeta.bgClass} ${carMeta.borderClass} ${carMeta.textClass}`}
                          >
                            {CAR_STATUS_LIST.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        {job.entryKind === 'audit' ? (
                          <select
                            aria-label={`นัดหมายในระบบ ${job.jobId}`}
                            value={job.systemBookingStatus}
                            onChange={(e) =>
                              onQuickSystemStatusChange(job, e.target.value as SystemBookingStatus)
                            }
                            className={`px-2 py-1 text-xs font-medium rounded-md border ${sysMeta.bgClass} ${sysMeta.borderClass} ${sysMeta.textClass}`}
                          >
                            {SYSTEM_BOOKING_LIST.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        {job.entryKind === 'audit' ? (
                          <select
                            aria-label={`เปลี่ยนสถานะ ${job.jobId}`}
                            value={job.status}
                            onChange={(e) =>
                              onQuickStatusChange(job, e.target.value as AuditStatus)
                            }
                            className={`px-2 py-1 text-xs font-medium rounded-md border ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                          >
                            {STATUS_LIST.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-500">บันทึกแล้ว</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {job.status === 'pending_approval' && isAdmin && (
                            <button
                              type="button"
                              onClick={() => onRequestApprove(job)}
                              className="px-2 py-1 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-md inline-flex items-center gap-1"
                              title="อนุมัติคิววันเต็ม"
                            >
                              <Check className="w-3 h-3" />
                              อนุมัติ
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditJob(job)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                            aria-label="แก้ไข"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(job)}
                            className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors"
                            aria-label="ลบ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
