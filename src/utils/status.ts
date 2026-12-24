import {
  AuditStatus,
  CarBookingStatus,
  EntryKind,
  SystemBookingStatus,
} from '../types/audit';

export interface StatusMeta {
  value: AuditStatus;
  label: string;
  shortLabel: string;
  sheetValue: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  barClass: string;
  dotClass: string;
}

export const STATUS_LIST: StatusMeta[] = [
  {
    value: 'pending_approval',
    label: 'รออนุมัติ (วันเต็ม)',
    shortLabel: 'รออนุมัติ',
    sheetValue: 'รออนุมัติ (วันเต็ม)',
    bgClass: 'bg-violet-50',
    textClass: 'text-violet-800',
    borderClass: 'border-violet-200',
    barClass: 'bg-violet-600',
    dotClass: 'bg-violet-600',
  },
  {
    value: 'pending',
    label: 'รอดำเนินการ',
    shortLabel: 'รอตรวจ',
    sheetValue: 'รอดำเนินการ',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-200',
    barClass: 'bg-sky-600',
    dotClass: 'bg-sky-600',
  },
  {
    value: 'in_progress',
    label: 'กำลังดำเนินการ',
    shortLabel: 'กำลังตรวจ',
    sheetValue: 'กำลังดำเนินการ',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
    barClass: 'bg-amber-500',
    dotClass: 'bg-amber-500',
  },
  {
    value: 'completed',
    label: 'เสร็จสิ้น',
    shortLabel: 'เสร็จสิ้น',
    sheetValue: 'เสร็จสิ้น',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    barClass: 'bg-emerald-600',
    dotClass: 'bg-emerald-600',
  },
  {
    value: 'delayed',
    label: 'เลื่อน / แก้ไข',
    shortLabel: 'เลื่อน/แก้ไข',
    sheetValue: 'เลื่อน / แก้ไข',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-200',
    barClass: 'bg-rose-600',
    dotClass: 'bg-rose-600',
  },
];

export const STATUS_META: Record<AuditStatus, StatusMeta> = {
  pending_approval: STATUS_LIST[0],
  pending: STATUS_LIST[1],
  in_progress: STATUS_LIST[2],
  completed: STATUS_LIST[3],
  delayed: STATUS_LIST[4],
};

export interface SimpleOptionMeta<T extends string> {
  value: T;
  label: string;
  sheetValue: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const CAR_STATUS_LIST: SimpleOptionMeta<CarBookingStatus>[] = [
  {
    value: 'not_booked',
    label: 'ยังไม่จองรถ',
    sheetValue: 'ยังไม่จองรถ',
    bgClass: 'bg-slate-50',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-200',
  },
  {
    value: 'pending_car',
    label: 'รออนุมัติรถ',
    sheetValue: 'รออนุมัติรถ',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
  },
  {
    value: 'booked',
    label: 'จองรถแล้ว',
    sheetValue: 'จองรถแล้ว',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
  },
  {
    value: 'no_car',
    label: 'ไม่ต้องใช้รถ',
    sheetValue: 'ไม่ต้องใช้รถ',
    bgClass: 'bg-slate-50',
    textClass: 'text-slate-500',
    borderClass: 'border-slate-200',
  },
];

export const CAR_STATUS_META: Record<CarBookingStatus, SimpleOptionMeta<CarBookingStatus>> = {
  not_booked: CAR_STATUS_LIST[0],
  pending_car: CAR_STATUS_LIST[1],
  booked: CAR_STATUS_LIST[2],
  no_car: CAR_STATUS_LIST[3],
};

export const SYSTEM_BOOKING_LIST: SimpleOptionMeta<SystemBookingStatus>[] = [
  {
    value: 'not_scheduled',
    label: 'ยังไม่ได้นัดหมาย',
    sheetValue: 'ยังไม่ได้นัดหมาย',
    bgClass: 'bg-slate-50',
    textClass: 'text-slate-700',
    borderClass: 'border-slate-200',
  },
  {
    value: 'pending_system',
    label: 'รอนัดหมายในระบบ',
    sheetValue: 'รอนัดหมายในระบบ',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
  },
  {
    value: 'scheduled',
    label: 'นัดหมายแล้ว',
    sheetValue: 'นัดหมายแล้ว',
    bgClass: 'bg-teal-50',
    textClass: 'text-teal-800',
    borderClass: 'border-teal-200',
  },
  {
    value: 'cancelled',
    label: 'เลื่อน/ยกเลิกนัด',
    sheetValue: 'เลื่อน/ยกเลิกนัด',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-200',
  },
];

export const SYSTEM_BOOKING_META: Record<
  SystemBookingStatus,
  SimpleOptionMeta<SystemBookingStatus>
> = {
  not_scheduled: SYSTEM_BOOKING_LIST[0],
  pending_system: SYSTEM_BOOKING_LIST[1],
  scheduled: SYSTEM_BOOKING_LIST[2],
  cancelled: SYSTEM_BOOKING_LIST[3],
};

export const ENTRY_KIND_LIST: SimpleOptionMeta<EntryKind>[] = [
  {
    value: 'audit',
    label: 'คิวเข้าตรวจ Audit',
    sheetValue: 'Audit',
    bgClass: 'bg-teal-50',
    textClass: 'text-teal-800',
    borderClass: 'border-teal-200',
  },
  {
    value: 'office',
    label: 'วันทำงานที่บริษัท',
    sheetValue: 'ทำงานบริษัท',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-800',
    borderClass: 'border-indigo-200',
  },
  {
    value: 'event',
    label: 'เหตุการณ์สำคัญ',
    sheetValue: 'เหตุการณ์สำคัญ',
    bgClass: 'bg-orange-50',
    textClass: 'text-orange-800',
    borderClass: 'border-orange-200',
  },
];

export const ENTRY_KIND_META: Record<EntryKind, SimpleOptionMeta<EntryKind>> = {
  audit: ENTRY_KIND_LIST[0],
  office: ENTRY_KIND_LIST[1],
  event: ENTRY_KIND_LIST[2],
};

export function normalizeStatus(raw: string): AuditStatus {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return 'pending';

  if (
    s.includes('รออนุมัติ') ||
    s.includes('pending approval') ||
    s.includes('awaiting approval') ||
    s.includes('override')
  ) {
    return 'pending_approval';
  }

  if (
    s.includes('เสร็จ') ||
    s.includes('ปิดงาน') ||
    s.includes('ผ่าน') ||
    s.includes('เรียบร้อย') ||
    s.includes('complete') ||
    s.includes('done') ||
    s.includes('closed') ||
    s.includes('pass') ||
    s.includes('finished')
  ) {
    return 'completed';
  }

  if (
    s.includes('กำลัง') ||
    s.includes('ดำเนิน') ||
    s.includes('อยู่ระหว่าง') ||
    s.includes('progress') ||
    s.includes('ongoing') ||
    s.includes('doing') ||
    s.includes('active') ||
    s.includes('review')
  ) {
    return 'in_progress';
  }

  if (
    s.includes('เลื่อน') ||
    s.includes('ยกเลิก') ||
    s.includes('แก้ไข') ||
    s.includes('ไม่ผ่าน') ||
    s.includes('ติดปัญหา') ||
    s.includes('ค้าง') ||
    s.includes('ล่าช้า') ||
    s.includes('delay') ||
    s.includes('resched') ||
    s.includes('cancel') ||
    s.includes('hold') ||
    s.includes('overdue') ||
    s.includes('fail') ||
    s.includes('issue') ||
    s.includes('blocked')
  ) {
    return 'delayed';
  }

  return 'pending';
}

export function normalizeCarStatus(raw: string): CarBookingStatus {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return 'not_booked';
  if (s.includes('ไม่ต้อง') || s.includes('no car') || s.includes('none') || s === '-') {
    return 'no_car';
  }
  if (s.includes('จองแล้ว') || s.includes('จองรถแล้ว') || s.includes('booked') || s.includes('confirmed')) {
    return 'booked';
  }
  if (s.includes('รอ') || s.includes('pending')) {
    return 'pending_car';
  }
  return 'not_booked';
}

export function normalizeSystemBookingStatus(raw: string): SystemBookingStatus {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return 'not_scheduled';
  if (s.includes('ยกเลิก') || s.includes('เลื่อน') || s.includes('cancel')) {
    return 'cancelled';
  }
  if (
    s.includes('นัดหมายแล้ว') ||
    s.includes('นัดแล้ว') ||
    s.includes('scheduled') ||
    s.includes('booked') ||
    s.includes('done')
  ) {
    return 'scheduled';
  }
  if (s.includes('รอ') || s.includes('pending')) {
    return 'pending_system';
  }
  return 'not_scheduled';
}

export function normalizeEntryKind(raw: string): EntryKind {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return 'audit';
  if (s.includes('บริษัท') || s.includes('office') || s.includes('work') || s.includes('in-house') || s.includes('wfo')) {
    return 'office';
  }
  if (s.includes('เหตุการณ์') || s.includes('กิจกรรม') || s.includes('สำคัญ') || s.includes('event') || s.includes('holiday') || s.includes('ประชุมใหญ่')) {
    return 'event';
  }
  return 'audit';
}
