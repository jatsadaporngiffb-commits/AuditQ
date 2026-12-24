import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarHeart,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  AuditJob,
  AuditJobDraft,
  AuditStatus,
  CarBookingStatus,
  DuplicateConflict,
  EntryKind,
  SystemBookingStatus,
} from '../types/audit';
import { formatThaiDateFull, formatTimeStampTH, getISOWeekInfo } from '../utils/date2027';
import {
  CAR_STATUS_LIST,
  ENTRY_KIND_LIST,
  STATUS_LIST,
  SYSTEM_BOOKING_LIST,
} from '../utils/status';

interface JobFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingJob: AuditJob | null;
  defaultDate: string;
  defaultEntryKind: EntryKind;
  suggestedJobId: string;
  existingJobs: AuditJob[];
  existingAuditors: string[];
  dailyCapacity: number;
  isAdmin: boolean;
  currentUserEmail: string;
  onSubmitDraft: (
    draft: AuditJobDraft,
    existingJob: AuditJob | null,
    meta?: { isFullDayOverride?: boolean; isAdminForce?: boolean }
  ) => void;
  onRequestDelete?: (job: AuditJob) => void;
  onRequestApprove?: (job: AuditJob) => void;
}

const TIME_SLOTS = [
  '08:30 - 12:00',
  '09:00 - 12:00',
  '13:00 - 16:30',
  '09:00 - 16:30 (เต็มวัน)',
];

const AUDIT_TYPE_OPTIONS = ['New', 'Old'] as const;
const DRAFT_STORAGE_KEY = 'auditq_2027_booking_draft_v1';

export function JobFormModal({
  isOpen,
  onClose,
  editingJob,
  defaultDate,
  defaultEntryKind,
  suggestedJobId,
  existingJobs,
  existingAuditors,
  dailyCapacity,
  isAdmin,
  currentUserEmail,
  onSubmitDraft,
  onRequestDelete,
  onRequestApprove,
}: JobFormModalProps) {
  const [entryKind, setEntryKind] = useState<EntryKind>('audit');
  const [jobId, setJobId] = useState('');
  const [date, setDate] = useState('');
  const [unitName, setUnitName] = useState('');
  const [auditType, setAuditType] = useState('New');
  const [productCode, setProductCode] = useState('');
  const [auditor, setAuditor] = useState('');
  const [status, setStatus] = useState<AuditStatus>('pending');
  const [carStatus, setCarStatus] = useState<CarBookingStatus>('not_booked');
  const [systemBookingStatus, setSystemBookingStatus] =
    useState<SystemBookingStatus>('not_scheduled');
  const [timeSlot, setTimeSlot] = useState('09:00 - 12:00');
  const [notes, setNotes] = useState('');
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [autoSavedLabel, setAutoSavedLabel] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const hydratedRef = useRef(false);

  // Initialize form state or restore auto-saved draft for new entries
  useEffect(() => {
    if (!isOpen) {
      hydratedRef.current = false;
      return;
    }
    setFormError(null);
    setAllowDuplicate(false);
    setAutoSavedLabel(null);

    if (editingJob) {
      setEntryKind(editingJob.entryKind);
      setJobId(editingJob.jobId);
      setDate(editingJob.date);
      setUnitName(editingJob.unitName);
      setAuditType(editingJob.auditType || 'New');
      setProductCode(editingJob.productCode || '');
      setAuditor(editingJob.auditor);
      setStatus(editingJob.status);
      setCarStatus(editingJob.carStatus);
      setSystemBookingStatus(editingJob.systemBookingStatus);
      setTimeSlot(editingJob.timeSlot);
      setNotes(editingJob.notes);
      hydratedRef.current = true;
      return;
    }

    // Attempt to restore draft saved earlier (only if user has unsaved text)
    let restored = false;
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const draft = JSON.parse(raw) as {
          entryKind?: EntryKind;
          unitName?: string;
          auditType?: string;
          productCode?: string;
          auditor?: string;
          carStatus?: CarBookingStatus;
          systemBookingStatus?: SystemBookingStatus;
          timeSlot?: string;
          notes?: string;
          savedAt?: string;
        };
        if (draft && (draft.unitName || draft.productCode || draft.notes)) {
          setEntryKind(defaultEntryKind);
          setJobId(suggestedJobId);
          setDate(defaultDate || '2027-01-04');
          setUnitName(draft.unitName || '');
          setAuditType(draft.auditType || 'New');
          setProductCode(draft.productCode || '');
          setAuditor(draft.auditor || '');
          setStatus('pending');
          setCarStatus(draft.carStatus || 'not_booked');
          setSystemBookingStatus(draft.systemBookingStatus || 'not_scheduled');
          setTimeSlot(draft.timeSlot || '09:00 - 12:00');
          setNotes(draft.notes || '');
          setAutoSavedLabel(draft.savedAt || null);
          restored = true;
        }
      }
    } catch {
      // ignore corrupted draft
    }

    if (!restored) {
      setEntryKind(defaultEntryKind);
      setJobId(suggestedJobId);
      setDate(defaultDate || '2027-01-04');
      setUnitName('');
      setAuditType('New');
      setProductCode('');
      setAuditor('');
      setStatus('pending');
      setCarStatus('not_booked');
      setSystemBookingStatus('not_scheduled');
      setTimeSlot(defaultEntryKind === 'audit' ? '09:00 - 12:00' : 'ทั้งวัน');
      setNotes('');
    }
    hydratedRef.current = true;
  }, [isOpen, editingJob, defaultDate, defaultEntryKind, suggestedJobId]);

  // Auto-save draft to localStorage while creating a new entry
  useEffect(() => {
    if (!isOpen || editingJob || !hydratedRef.current) return;
    if (!unitName.trim() && !productCode.trim() && !notes.trim()) return;

    const timer = window.setTimeout(() => {
      const stamp = formatTimeStampTH(new Date());
      try {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({
            entryKind,
            unitName,
            auditType,
            productCode,
            auditor,
            carStatus,
            systemBookingStatus,
            timeSlot,
            notes,
            savedAt: stamp,
          })
        );
        setAutoSavedLabel(stamp);
      } catch {
        // ignore storage quota errors
      }
    }, 650);

    return () => window.clearTimeout(timer);
  }, [
    isOpen,
    editingJob,
    entryKind,
    unitName,
    auditType,
    productCode,
    auditor,
    carStatus,
    systemBookingStatus,
    timeSlot,
    notes,
  ]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
    setUnitName('');
    setProductCode('');
    setAuditor('');
    setNotes('');
    setAuditType('New');
    setCarStatus('not_booked');
    setSystemBookingStatus('not_scheduled');
    setAutoSavedLabel(null);
    setAllowDuplicate(false);
  };

  // Daily slot capacity calculation (hotel-room style: only confirmed Audit rows consume slots)
  const dateSlotInfo = useMemo(() => {
    if (!date) return { used: 0, pendingApprovals: 0, isFull: false, remaining: dailyCapacity };
    const sameDayAudits = existingJobs.filter(
      (j) =>
        j.date === date &&
        j.entryKind === 'audit' &&
        j.id !== editingJob?.id
    );
    const used = sameDayAudits.filter(
      (j) => j.status !== 'pending_approval' && j.status !== 'delayed'
    ).length;
    const pendingApprovals = sameDayAudits.filter((j) => j.status === 'pending_approval').length;
    const remaining = Math.max(0, dailyCapacity - used);
    return {
      used,
      pendingApprovals,
      remaining,
      isFull: used >= dailyCapacity,
    };
  }, [date, existingJobs, editingJob, dailyCapacity]);

  // Real-time duplicate queue detection
  const duplicateConflicts: DuplicateConflict[] = useMemo(() => {
    if (entryKind !== 'audit' || !date) return [];
    const normUnit = unitName.trim().toLowerCase();
    const normCode = productCode.trim().toLowerCase();
    const normAuditor = auditor.trim().toLowerCase();
    const normSlot = timeSlot.trim().toLowerCase();

    const conflicts: DuplicateConflict[] = [];
    for (const job of existingJobs) {
      if (job.entryKind !== 'audit') continue;
      if (editingJob && job.id === editingJob.id) continue;
      if (job.date !== date) continue;

      const reasons: string[] = [];
      if (normUnit && job.unitName.trim().toLowerCase() === normUnit) {
        reasons.push('ชื่อสาขา/หน่วยงานซ้ำในวันเดียวกัน');
      }
      if (normCode && job.productCode && job.productCode.trim().toLowerCase() === normCode) {
        reasons.push(`Code สินค้า "${job.productCode}" ซ้ำในวันเดียวกัน`);
      }
      if (
        normAuditor &&
        normSlot &&
        job.auditor.trim().toLowerCase() === normAuditor &&
        job.timeSlot.trim().toLowerCase() === normSlot
      ) {
        reasons.push(`ผู้ตรวจ "${job.auditor}" มีคิวช่วงเวลาเดียวกันแล้ว`);
      }

      if (reasons.length > 0) {
        conflicts.push({ job, reasons });
      }
    }
    return conflicts;
  }, [entryKind, date, unitName, productCode, auditor, timeSlot, existingJobs, editingJob]);

  if (!isOpen) return null;

  const weekInfo = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? getISOWeekInfo(date) : null;
  const hasLegacyType =
    Boolean(auditType) &&
    !AUDIT_TYPE_OPTIONS.includes(auditType as (typeof AUDIT_TYPE_OPTIONS)[number]);

  const isAuditFullForNew = entryKind === 'audit' && !editingJob && dateSlotInfo.isFull;
  const isEditingPendingApproval = editingJob?.status === 'pending_approval';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError('กรุณาเลือกวันที่');
      return;
    }
    if (!unitName.trim()) {
      setFormError(
        entryKind === 'audit'
          ? 'กรุณาระบุชื่อสาขาหรือหน่วยงานที่ตรวจ'
          : entryKind === 'office'
          ? 'กรุณาระบุรายละเอียดวันทำงานที่บริษัท'
          : 'กรุณาระบุชื่อเหตุการณ์สำคัญ'
      );
      return;
    }
    if (duplicateConflicts.length > 0 && !allowDuplicate) {
      setFormError('พบคิวซ้ำในวันเดียวกัน กรุณาตรวจสอบหรือติ๊กยืนยันก่อนดำเนินการ');
      return;
    }

    // Decide final status when creating a new Audit on a full day
    let finalStatus: AuditStatus = status;
    let approvedBy = editingJob?.approvedBy || '';
    let isFullDayOverride = false;
    let isAdminForce = false;

    if (isAuditFullForNew) {
      if (isAdmin) {
        finalStatus = status === 'pending_approval' ? 'pending' : status;
        approvedBy = currentUserEmail;
        isAdminForce = true;
      } else {
        finalStatus = 'pending_approval';
        isFullDayOverride = true;
      }
    }

    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }

    onSubmitDraft(
      {
        jobId: jobId.trim() || suggestedJobId,
        date,
        entryKind,
        unitName: unitName.trim(),
        auditType: entryKind === 'audit' ? auditType.trim() || 'New' : '',
        productCode: entryKind === 'audit' ? productCode.trim() : '',
        auditor: auditor.trim(),
        status: finalStatus,
        carStatus: entryKind === 'audit' ? carStatus : 'no_car',
        systemBookingStatus: entryKind === 'audit' ? systemBookingStatus : 'not_scheduled',
        timeSlot: timeSlot.trim(),
        requestedBy: editingJob?.requestedBy || currentUserEmail,
        approvedBy,
        notes: notes.trim(),
        rowNumber: editingJob?.rowNumber,
        rawRow: editingJob?.rawRow,
      },
      editingJob,
      { isFullDayOverride, isAdminForce }
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-form-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 id="job-form-title" className="text-base font-semibold text-slate-900">
              {editingJob
                ? 'แก้ไขรายการ / จัดการคิว'
                : entryKind === 'audit'
                ? 'จองคิวเข้าตรวจ Audit ปี 2027'
                : entryKind === 'office'
                ? 'ลงวันทำงานที่บริษัท'
                : 'ลงเหตุการณ์สำคัญ'}
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums">
              {editingJob ? (
                <span>
                  แถวที่ {editingJob.rowNumber} ใน Google Sheets · {editingJob.jobId}
                </span>
              ) : autoSavedLabel ? (
                <>
                  <span className="text-teal-700 font-medium">
                    บันทึกร่างอัตโนมัติเมื่อ {autoSavedLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={clearDraft}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 underline"
                  >
                    <RotateCcw className="w-3 h-3" />
                    ล้างร่าง
                  </button>
                </>
              ) : (
                <span>ระบบตรวจคิวซ้ำและบันทึกร่างให้อัตโนมัติระหว่างกรอกข้อมูล</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg transition-colors shrink-0"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="px-6 py-5 overflow-y-auto thin-scroll space-y-4">
            {/* Entry Kind Selector */}
            <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
              {ENTRY_KIND_LIST.map((item) => {
                const active = entryKind === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      setEntryKind(item.value);
                      if (!editingJob && item.value !== 'audit' && timeSlot === '09:00 - 12:00') {
                        setTimeSlot('ทั้งวัน');
                      }
                    }}
                    className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.value === 'audit' && <ClipboardCheck className="w-3.5 h-3.5" />}
                    {item.value === 'office' && <Building2 className="w-3.5 h-3.5" />}
                    {item.value === 'event' && <CalendarHeart className="w-3.5 h-3.5" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Hotel-Style Daily Slot Capacity Banner (for Audit entries) */}
            {entryKind === 'audit' && date && (
              <div
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                  dateSlotInfo.isFull
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : dateSlotInfo.remaining === 1
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                <div className="flex items-start gap-2">
                  {dateSlotInfo.isFull ? (
                    <Lock className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-semibold">
                      {dateSlotInfo.isFull
                        ? `คิววัน Audit เต็มแล้ว (${dateSlotInfo.used}/${dailyCapacity} คิว)`
                        : `เปิดจองได้ · เหลือ ${dateSlotInfo.remaining} จาก ${dailyCapacity} คิว`}
                    </p>
                    <p className="opacity-85 mt-0.5">
                      {dateSlotInfo.isFull
                        ? isAdmin
                          ? 'คุณมีสิทธิ์ผู้ดูแล สามารถกดอนุมัติหรือจองคิวเพิ่มกรณีพิเศษได้'
                          : 'ไม่สามารถจองคิวปกติได้ ระบบจะส่งเป็นคำขอให้ผู้ดูแลกดอนุมัติเท่านั้น'
                        : `วันที่ ${formatThaiDateFull(date)}${
                            dateSlotInfo.pendingApprovals > 0
                              ? ` · มีคำขอรออนุมัติ ${dateSlotInfo.pendingApprovals} รายการ`
                              : ''
                          }`}
                    </p>
                  </div>
                </div>
                <span className="font-mono font-semibold tabular-nums whitespace-nowrap shrink-0">
                  {dateSlotInfo.used}/{dailyCapacity}
                </span>
              </div>
            )}

            {/* Admin quick approval banner when editing a pending approval item */}
            {isEditingPendingApproval && isAdmin && editingJob && onRequestApprove && (
              <div className="p-3.5 rounded-xl border border-violet-200 bg-violet-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2 text-xs text-violet-900">
                  <ShieldCheck className="w-4 h-4 text-violet-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">คำขอจองคิวกรณีวันเต็ม (รออนุมัติจากผู้ดูแล)</p>
                    <p className="opacity-85 mt-0.5">
                      ผู้ขอ: {editingJob.requestedBy || 'ไม่ระบุ'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestApprove(editingJob);
                  }}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  อนุมัติคิวนี้
                </button>
              </div>
            )}

            {/* Core Row: Job ID + Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="job-id-input"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  รหัสใบงาน
                </label>
                <input
                  id="job-id-input"
                  type="text"
                  value={jobId}
                  onChange={(e) => setJobId(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white text-slate-900"
                  placeholder="AUD-27-001"
                />
              </div>

              <div>
                <label
                  htmlFor="job-date-input"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  วันที่ <span className="text-rose-600">*</span>
                </label>
                <input
                  id="job-date-input"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white text-slate-900"
                  required
                />
                {weekInfo && (
                  <p className="text-xs text-teal-700 mt-1 tabular-nums">
                    {formatThaiDateFull(date)} · สัปดาห์ {weekInfo.weekLabel}
                  </p>
                )}
              </div>
            </div>

            {/* Unit / Event title */}
            <div>
              <label
                htmlFor="job-unit-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {entryKind === 'audit'
                  ? 'ชื่อสาขา / หน่วยงาน'
                  : entryKind === 'office'
                  ? 'รายละเอียดวันทำงานที่บริษัท'
                  : 'ชื่อเหตุการณ์สำคัญ'}{' '}
                <span className="text-rose-600">*</span>
              </label>
              <input
                id="job-unit-input"
                type="text"
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                placeholder={
                  entryKind === 'audit'
                    ? 'เช่น สาขาบางนา, คลังสินค้า A'
                    : entryKind === 'office'
                    ? 'เช่น ทำงานประจำสำนักงานใหญ่ / สรุปรายงาน Week'
                    : 'เช่น Townhall ประจำปี / วันหยุดบริษัท'
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                required
              />
            </div>

            {/* Audit-specific fields: New/Old + Product Code */}
            {entryKind === 'audit' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="job-type-select"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    ชื่อประเภทการเข้าตรวจ (Audit Type)
                  </label>
                  <select
                    id="job-type-select"
                    value={auditType}
                    onChange={(e) => setAuditType(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    <option value="New">New</option>
                    <option value="Old">Old</option>
                    {hasLegacyType && <option value={auditType}>{auditType}</option>}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="job-product-code"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Code สินค้า
                  </label>
                  <input
                    id="job-product-code"
                    type="text"
                    value={productCode}
                    onChange={(e) => setProductCode(e.target.value)}
                    placeholder="เช่น PRD-2027-01, SKU-884"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white text-slate-900"
                  />
                </div>
              </div>
            )}

            {/* Auditor & Time Slot */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="job-auditor-input"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  {entryKind === 'audit' ? 'ผู้ตรวจ / ทีมผู้รับผิดชอบ' : 'ผู้รับผิดชอบ / ผู้บันทึก'}
                </label>
                <input
                  id="job-auditor-input"
                  type="text"
                  list="auditor-options"
                  value={auditor}
                  onChange={(e) => setAuditor(e.target.value)}
                  placeholder="เช่น คุณสมชาย / ทีม A"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                />
                <datalist id="auditor-options">
                  {existingAuditors.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="job-time-input"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  ช่วงเวลา
                </label>
                <input
                  id="job-time-input"
                  type="text"
                  list="time-slot-options"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  placeholder="09:00 - 12:00"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white text-slate-900"
                />
                <datalist id="time-slot-options">
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Car status & System booking status (for Audit) */}
            {entryKind === 'audit' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="job-car-select"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    สถานะจองรถ
                  </label>
                  <select
                    id="job-car-select"
                    value={carStatus}
                    onChange={(e) => setCarStatus(e.target.value as CarBookingStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    {CAR_STATUS_LIST.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="job-sysbooking-select"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    สถานะนัดหมายในระบบ
                  </label>
                  <select
                    id="job-sysbooking-select"
                    value={systemBookingStatus}
                    onChange={(e) =>
                      setSystemBookingStatus(e.target.value as SystemBookingStatus)
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    {SYSTEM_BOOKING_LIST.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="job-status-select"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    สถานะใบงานประจำ Week
                  </label>
                  <select
                    id="job-status-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AuditStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    {STATUS_LIST.filter(
                      (s) => s.value !== 'pending_approval' || isAdmin || isEditingPendingApproval
                    ).map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Notes */}
            <div>
              <label
                htmlFor="job-notes-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                หมายเหตุ / ขอบเขตเพิ่มเติม
              </label>
              <textarea
                id="job-notes-input"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="เอกสารที่ต้องเตรียม จุดเน้น หรือข้อสังเกต..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 resize-none"
              />
            </div>

            {/* Real-time Duplicate Queue Detector */}
            {duplicateConflicts.length > 0 && (
              <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50 space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-amber-950">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      ตรวจพบคิวซ้ำในวันที่ {formatThaiDateFull(date)} ({duplicateConflicts.length}{' '}
                      รายการ)
                    </p>
                    <ul className="space-y-0.5 text-amber-900">
                      {duplicateConflicts.map((c) => (
                        <li key={c.job.id}>
                          • <span className="font-mono font-medium">{c.job.jobId}</span>{' '}
                          {c.job.unitName} — {c.reasons.join(', ')}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-amber-950 font-medium cursor-pointer pt-1 border-t border-amber-200/80">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                    className="w-4 h-4 accent-amber-700 rounded"
                  />
                  ยืนยันว่าตรวจสอบแล้วและต้องการบันทึกซ้ำ
                </label>
              </div>
            )}

            {formError && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            <div>
              {editingJob && onRequestDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestDelete(editingJob);
                  }}
                  className="px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  ลบรายการ
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isAuditFullForNew && !isAdmin
                    ? 'bg-violet-700 hover:bg-violet-800'
                    : 'bg-teal-700 hover:bg-teal-800'
                }`}
              >
                {editingJob
                  ? 'บันทึกการแก้ไข'
                  : isAuditFullForNew
                  ? isAdmin
                    ? 'จองคิวพิเศษ (ผู้ดูแล)'
                    : 'ส่งคำขออนุมัติ (วันเต็ม)'
                  : entryKind === 'audit'
                  ? 'ตรวจสอบและจองคิว'
                  : 'บันทึกรายการ'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
