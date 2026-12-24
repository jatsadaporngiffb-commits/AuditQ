export type AuditStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'delayed'
  | 'pending_approval';

export type EntryKind = 'audit' | 'office' | 'event';

export type CarBookingStatus = 'not_booked' | 'pending_car' | 'booked' | 'no_car';

export type SystemBookingStatus =
  | 'not_scheduled'
  | 'pending_system'
  | 'scheduled'
  | 'cancelled';

export type WorkspaceView = 'month' | 'week' | 'year' | 'ledger';

export type SyncIntervalSeconds = 0 | 15 | 30 | 60;

export interface AuditJob {
  /** Unique client key derived from sheet row + jobId */
  id: string;
  /** 1-based row number in the Google Sheet (row 1 is header, data starts at row >= 2) */
  rowNumber: number;
  jobId: string;
  /** Normalized YYYY-MM-DD date string */
  date: string;
  /** ISO Week key, e.g., "2027-W01" or "2026-W53" */
  weekKey: string;
  /** Numeric week display label, e.g., "W01" */
  weekLabel: string;
  /** Distinguishes Audit bookings from Office working days and Key events */
  entryKind: EntryKind;
  /** Site, branch, department, office note, or event name */
  unitName: string;
  /** Audit category/type ("New" | "Old") */
  auditType: string;
  /** Product / SKU code */
  productCode: string;
  /** Assigned lead auditor or team */
  auditor: string;
  status: AuditStatus;
  /** Raw status text read from Google Sheets */
  rawStatus: string;
  /** Car booking status */
  carStatus: CarBookingStatus;
  /** System appointment status */
  systemBookingStatus: SystemBookingStatus;
  /** Scheduled time window, e.g., "09:00 - 12:00" */
  timeSlot: string;
  /** Email or name of requester */
  requestedBy: string;
  /** Admin who approved a full-day override */
  approvedBy: string;
  notes: string;
  updatedAt: string;
  /** Original raw row cells from Google Sheets to preserve extra columns on update */
  rawRow: string[];
}

export type AuditJobDraft = Omit<
  AuditJob,
  'id' | 'rowNumber' | 'weekKey' | 'weekLabel' | 'rawStatus' | 'rawRow' | 'updatedAt'
> & {
  rowNumber?: number;
  rawRow?: string[];
};

export interface ColumnMapping {
  jobId: number;
  date: number;
  week: number;
  entryKind: number;
  unitName: number;
  auditType: number;
  productCode: number;
  auditor: number;
  status: number;
  carStatus: number;
  systemBookingStatus: number;
  timeSlot: number;
  requestedBy: number;
  approvedBy: number;
  notes: number;
  updatedAt: number;
}

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabInfo[];
}

export interface SheetConnection {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  sheetId: number;
  sheetTitle: string;
  headers: string[];
  mapping: ColumnMapping;
}

export interface RecentSheetEntry {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetTitle: string;
  sheetId: number;
  spreadsheetUrl: string;
  lastConnectedAt: string;
}

export interface WeekInfo {
  weekKey: string;
  isoYear: number;
  isoWeek: number;
  label: string;
  startDate: string; // YYYY-MM-DD (Monday)
  endDate: string; // YYYY-MM-DD (Sunday)
  dates: string[]; // 7 dates YYYY-MM-DD
  primaryMonth: number; // 0..11 in 2027
  quarter: number; // 1..4
  shortRangeLabel: string;
}

export interface LineNotifyPayload {
  action: string;
  title: string;
  date?: string;
  week?: string;
  entryKind?: string;
  auditType?: string;
  productCode?: string;
  auditor?: string;
  carStatus?: string;
  systemBookingStatus?: string;
  jobStatus?: string;
  notes?: string;
}

export interface PendingConfirmation {
  title: string;
  description: string;
  details: { label: string; value: string }[];
  confirmLabel: string;
  tone: 'default' | 'danger';
  linePayload?: LineNotifyPayload;
  onConfirm: (options?: { sendLine: boolean }) => Promise<void>;
}

export interface DuplicateConflict {
  job: AuditJob;
  reasons: string[];
}
