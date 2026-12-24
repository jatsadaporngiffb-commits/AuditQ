import {
  AuditJob,
  AuditJobDraft,
  ColumnMapping,
  SheetConnection,
  SpreadsheetMeta,
} from '../types/audit';
import { getISOWeekInfo, parseFlexibleDate } from '../utils/date2027';
import {
  CAR_STATUS_META,
  ENTRY_KIND_META,
  normalizeCarStatus,
  normalizeEntryKind,
  normalizeStatus,
  normalizeSystemBookingStatus,
  STATUS_META,
  SYSTEM_BOOKING_META,
} from '../utils/status';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const DEFAULT_HEADERS = [
  'Job ID',
  'วันที่ Audit',
  'สัปดาห์ (Week)',
  'ประเภทรายการ',
  'ชื่อสาขา / หน่วยงาน',
  'ประเภท Audit',
  'Code สินค้า',
  'ผู้ตรวจ (Auditor)',
  'สถานะใบงาน',
  'สถานะจองรถ',
  'สถานะนัดหมายในระบบ',
  'เวลา',
  'ผู้ขอจอง',
  'ผู้อนุมัติ',
  'หมายเหตุ',
  'อัปเดตล่าสุด',
];

export const DEFAULT_MAPPING: ColumnMapping = {
  jobId: 0,
  date: 1,
  week: 2,
  entryKind: 3,
  unitName: 4,
  auditType: 5,
  productCode: 6,
  auditor: 7,
  status: 8,
  carStatus: 9,
  systemBookingStatus: 10,
  timeSlot: 11,
  requestedBy: 12,
  approvedBy: 13,
  notes: 14,
  updatedAt: 15,
};

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

async function sheetsFetch<T>(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `ไม่สามารถเชื่อมต่อ Google Sheets ได้ (${res.status})`;
    try {
      const errBody = await res.json();
      const apiMsg = errBody?.error?.message;
      if (res.status === 401) {
        message = 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบด้วย Google อีกครั้ง';
      } else if (res.status === 403) {
        message = 'ไม่มีสิทธิ์เข้าถึงไฟล์ Google Sheets นี้ กรุณาตรวจสอบสิทธิ์การแชร์';
      } else if (res.status === 404) {
        message = 'ไม่พบไฟล์ Google Sheets ที่ระบุ กรุณาตรวจสอบลิงก์หรือรหัสไฟล์';
      } else if (apiMsg) {
        message = apiMsg;
      }
    } catch {
      // keep fallback Thai error message
    }
    throw new SheetsApiError(message, res.status);
  }

  return res.json() as Promise<T>;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch) return urlMatch[1];

  const idMatch = trimmed.match(/^([a-zA-Z0-9-_]{20,})$/);
  if (idMatch) return idMatch[1];

  return null;
}

export function quoteSheetTitle(title: string): string {
  const escaped = title.replace(/'/g, "''");
  return `'${escaped}'`;
}

export function columnIndexToLetter(index: number): string {
  let num = index + 1;
  let letters = '';
  while (num > 0) {
    const mod = (num - 1) % 26;
    letters = String.fromCharCode(65 + mod) + letters;
    num = Math.floor((num - 1) / 26);
  }
  return letters;
}

export async function fetchSpreadsheetMeta(
  token: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  const fields = 'spreadsheetId,properties.title,spreadsheetUrl,sheets.properties';
  const data = await sheetsFetch<{
    spreadsheetId: string;
    properties: { title: string };
    spreadsheetUrl: string;
    sheets: Array<{
      properties: {
        sheetId: number;
        title: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=${encodeURIComponent(fields)}`,
    token
  );

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Google Sheets',
    spreadsheetUrl:
      data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}`,
    sheets: (data.sheets || []).map((s) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function createAuditSpreadsheet(
  token: string,
  title: string
): Promise<SheetConnection> {
  const sheetTitle = 'Audit_Queue_2027';
  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>(SHEETS_API_BASE, token, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: title.trim() || 'แผนคิว Audit ปี 2027 (AuditQ)',
        locale: 'th_TH',
        timeZone: 'Asia/Bangkok',
      },
      sheets: [
        {
          properties: {
            title: sheetTitle,
            gridProperties: {
              rowCount: 1000,
              columnCount: DEFAULT_HEADERS.length + 2,
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const sheetId = created.sheets[0].properties.sheetId;
  const spreadsheetId = created.spreadsheetId;
  const endCol = columnIndexToLetter(DEFAULT_HEADERS.length - 1);

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${quoteSheetTitle(sheetTitle)}!A1:${endCol}1`
    )}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [DEFAULT_HEADERS],
      }),
    }
  );

  try {
    const colWidths = [105, 118, 105, 125, 220, 105, 120, 140, 145, 125, 155, 120, 175, 165, 240, 145];
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: DEFAULT_HEADERS.length,
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.059, green: 0.463, blue: 0.431 },
                    textFormat: {
                      foregroundColor: { red: 1, green: 1, blue: 1 },
                      bold: true,
                      fontSize: 10,
                    },
                    horizontalAlignment: 'LEFT',
                    verticalAlignment: 'MIDDLE',
                  },
                },
                fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)',
              },
            },
            {
              updateDimensionProperties: {
                range: { sheetId, dimension: 'ROWS', startIndex: 0, endIndex: 1 },
                properties: { pixelSize: 38 },
                fields: 'pixelSize',
              },
            },
            ...colWidths.map((px, idx) => ({
              updateDimensionProperties: {
                range: { sheetId, dimension: 'COLUMNS', startIndex: idx, endIndex: idx + 1 },
                properties: { pixelSize: px },
                fields: 'pixelSize',
              },
            })),
            {
              setBasicFilter: {
                filter: {
                  range: {
                    sheetId,
                    startRowIndex: 0,
                    startColumnIndex: 0,
                    endColumnIndex: DEFAULT_HEADERS.length,
                  },
                },
              },
            },
          ],
        }),
      }
    );
  } catch {
    // Non-blocking formatting
  }

  return {
    spreadsheetId,
    spreadsheetTitle: created.properties?.title || title,
    spreadsheetUrl:
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    sheetId,
    sheetTitle,
    headers: [...DEFAULT_HEADERS],
    mapping: { ...DEFAULT_MAPPING },
  };
}

export async function fetchSheetValues(
  token: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<string[][]> {
  const range = `${quoteSheetTitle(sheetTitle)}!A:Z`;
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      range
    )}?valueRenderOption=FORMATTED_VALUE`,
    token
  );
  return data.values || [];
}

export function detectColumnMapping(headers: string[]): ColumnMapping {
  const findIdx = (patterns: string[], fallback: number): number => {
    const idx = headers.findIndex((h) => {
      const normalized = (h || '').trim().toLowerCase();
      return patterns.some((p) => normalized.includes(p));
    });
    return idx >= 0 ? idx : fallback;
  };

  if (headers.length === 0) return { ...DEFAULT_MAPPING };

  return {
    jobId: findIdx(['job id', 'jobid', 'เลขใบงาน', 'รหัสงาน', 'รหัสใบงาน', 'no.', 'id'], -1),
    date: findIdx(['วันที่', 'date', 'วัน audit', 'กำหนด', 'audit date', 'schedule'], 0),
    week: findIdx(['สัปดาห์', 'week', 'wk'], -1),
    entryKind: findIdx(['ประเภทรายการ', 'kind', 'ประเภทวัน', 'หมวด'], -1),
    unitName: findIdx(
      ['สาขา', 'หน่วยงาน', 'แผนก', 'บริษัท', 'ลูกค้า', 'ไซต์', 'site', 'branch', 'department', 'unit', 'location', 'subject', 'เรื่อง', 'รายการ'],
      Math.min(1, Math.max(headers.length - 1, 0))
    ),
    auditType: findIdx(['ประเภท audit', 'new/old', 'old/new', 'ประเภท', 'type', 'category'], -1),
    productCode: findIdx(['code สินค้า', 'product code', 'product', 'sku', 'รหัสสินค้า', 'code'], -1),
    auditor: findIdx(['ผู้ตรวจ', 'auditor', 'ทีม', 'ผู้รับผิดชอบ', 'owner', 'assignee', 'pic'], -1),
    status: findIdx(['สถานะใบงาน', 'สถานะ', 'status', 'state', 'progress'], -1),
    carStatus: findIdx(['สถานะจองรถ', 'จองรถ', 'รถ', 'car', 'vehicle'], -1),
    systemBookingStatus: findIdx(['สถานะนัดหมาย', 'นัดหมายในระบบ', 'นัดหมาย', 'appointment', 'booking'], -1),
    timeSlot: findIdx(['เวลา', 'time', 'ช่วงเวลา', 'slot'], -1),
    requestedBy: findIdx(['ผู้ขอจอง', 'ผู้ขอ', 'requester', 'requested by'], -1),
    approvedBy: findIdx(['ผู้อนุมัติ', 'approved by', 'approver'], -1),
    notes: findIdx(['หมายเหตุ', 'บันทึก', 'รายละเอียด', 'note', 'remark', 'comment'], -1),
    updatedAt: findIdx(['อัปเดต', 'แก้ไขล่าสุด', 'updated', 'timestamp', 'last modified'], -1),
  };
}

export function normalizeMapping(partial?: Partial<ColumnMapping>): ColumnMapping {
  return {
    jobId: partial?.jobId ?? -1,
    date: partial?.date ?? 0,
    week: partial?.week ?? -1,
    entryKind: partial?.entryKind ?? -1,
    unitName: partial?.unitName ?? 1,
    auditType: partial?.auditType ?? -1,
    productCode: partial?.productCode ?? -1,
    auditor: partial?.auditor ?? -1,
    status: partial?.status ?? -1,
    carStatus: partial?.carStatus ?? -1,
    systemBookingStatus: partial?.systemBookingStatus ?? -1,
    timeSlot: partial?.timeSlot ?? -1,
    requestedBy: partial?.requestedBy ?? -1,
    approvedBy: partial?.approvedBy ?? -1,
    notes: partial?.notes ?? -1,
    updatedAt: partial?.updatedAt ?? -1,
  };
}

export function parseRowsToJobs(values: string[][], rawMapping: ColumnMapping): AuditJob[] {
  const mapping = normalizeMapping(rawMapping);
  if (values.length <= 1) return [];

  const jobs: AuditJob[] = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i] || [];
    const nonEmpty = row.some((cell) => (cell || '').trim().length > 0);
    if (!nonEmpty) continue;

    const getCell = (colIdx: number) => (colIdx >= 0 ? (row[colIdx] || '').trim() : '');

    const rawDate = getCell(mapping.date);
    const parsedDate = parseFlexibleDate(rawDate);
    if (!parsedDate) continue;

    const rowNumber = i + 1;
    const rawJobId = getCell(mapping.jobId) || `AUD-${String(rowNumber - 1).padStart(3, '0')}`;
    const rawStatus = getCell(mapping.status);
    const status = normalizeStatus(rawStatus);
    const weekInfo = getISOWeekInfo(parsedDate);

    jobs.push({
      id: `row-${rowNumber}-${rawJobId}`,
      rowNumber,
      jobId: rawJobId,
      date: parsedDate,
      weekKey: weekInfo.weekKey,
      weekLabel: weekInfo.weekLabel,
      entryKind: normalizeEntryKind(getCell(mapping.entryKind)),
      unitName: getCell(mapping.unitName) || 'ไม่ระบุรายการ',
      auditType: getCell(mapping.auditType),
      productCode: getCell(mapping.productCode),
      auditor: getCell(mapping.auditor),
      status,
      rawStatus: rawStatus || STATUS_META[status].label,
      carStatus: normalizeCarStatus(getCell(mapping.carStatus)),
      systemBookingStatus: normalizeSystemBookingStatus(getCell(mapping.systemBookingStatus)),
      timeSlot: getCell(mapping.timeSlot),
      requestedBy: getCell(mapping.requestedBy),
      approvedBy: getCell(mapping.approvedBy),
      notes: getCell(mapping.notes),
      updatedAt: getCell(mapping.updatedAt),
      rawRow: [...row],
    });
  }

  return jobs.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.entryKind.localeCompare(b.entryKind) ||
      a.timeSlot.localeCompare(b.timeSlot) ||
      a.rowNumber - b.rowNumber
  );
}

function formatNowBangkok(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function buildSheetRow(connection: SheetConnection, draft: AuditJobDraft): string[] {
  const mapping = normalizeMapping(connection.mapping);
  const { headers } = connection;
  const maxMappedIdx = Math.max(
    headers.length - 1,
    mapping.jobId,
    mapping.date,
    mapping.week,
    mapping.entryKind,
    mapping.unitName,
    mapping.auditType,
    mapping.productCode,
    mapping.auditor,
    mapping.status,
    mapping.carStatus,
    mapping.systemBookingStatus,
    mapping.timeSlot,
    mapping.requestedBy,
    mapping.approvedBy,
    mapping.notes,
    mapping.updatedAt,
    0
  );

  const row = new Array<string>(maxMappedIdx + 1).fill('');
  if (draft.rawRow) {
    draft.rawRow.forEach((val, idx) => {
      if (idx < row.length) row[idx] = val ?? '';
    });
  }

  const weekInfo = getISOWeekInfo(draft.date);
  const setIfMapped = (idx: number, value: string) => {
    if (idx >= 0 && idx < row.length) row[idx] = value;
  };

  setIfMapped(mapping.jobId, draft.jobId);
  setIfMapped(mapping.date, draft.date);
  setIfMapped(mapping.week, weekInfo.weekLabel);
  setIfMapped(mapping.entryKind, ENTRY_KIND_META[draft.entryKind].sheetValue);
  setIfMapped(mapping.unitName, draft.unitName);
  setIfMapped(mapping.auditType, draft.entryKind === 'audit' ? draft.auditType : '');
  setIfMapped(mapping.productCode, draft.entryKind === 'audit' ? draft.productCode : '');
  setIfMapped(mapping.auditor, draft.auditor);
  setIfMapped(mapping.status, STATUS_META[draft.status].sheetValue);
  setIfMapped(
    mapping.carStatus,
    draft.entryKind === 'audit' ? CAR_STATUS_META[draft.carStatus].sheetValue : ''
  );
  setIfMapped(
    mapping.systemBookingStatus,
    draft.entryKind === 'audit'
      ? SYSTEM_BOOKING_META[draft.systemBookingStatus].sheetValue
      : ''
  );
  setIfMapped(mapping.timeSlot, draft.timeSlot);
  setIfMapped(mapping.requestedBy, draft.requestedBy);
  setIfMapped(mapping.approvedBy, draft.approvedBy);
  setIfMapped(mapping.notes, draft.notes);
  setIfMapped(mapping.updatedAt, formatNowBangkok());

  return row;
}

export async function appendAuditJob(
  token: string,
  connection: SheetConnection,
  draft: AuditJobDraft
): Promise<void> {
  const row = buildSheetRow(connection, draft);
  const endCol = columnIndexToLetter(row.length - 1);
  const range = `${quoteSheetTitle(connection.sheetTitle)}!A:${endCol}`;

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      connection.spreadsheetId
    )}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ values: [row] }),
    }
  );
}

export async function updateAuditJob(
  token: string,
  connection: SheetConnection,
  rowNumber: number,
  draft: AuditJobDraft
): Promise<void> {
  const row = buildSheetRow(connection, draft);
  const endCol = columnIndexToLetter(row.length - 1);
  const range = `${quoteSheetTitle(connection.sheetTitle)}!A${rowNumber}:${endCol}${rowNumber}`;

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      connection.spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [row] }),
    }
  );
}

export async function deleteAuditJob(
  token: string,
  connection: SheetConnection,
  rowNumber: number
): Promise<void> {
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(connection.spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId: connection.sheetId,
                dimension: 'ROWS',
                startIndex: rowNumber - 1,
                endIndex: rowNumber,
              },
            },
          },
        ],
      }),
    }
  );
}

export function suggestNextJobId(existingJobs: AuditJob[], kind: 'audit' | 'office' | 'event' = 'audit'): string {
  const prefix = kind === 'office' ? 'OFC' : kind === 'event' ? 'EVT' : 'AUD';
  let maxNum = 0;
  for (const job of existingJobs) {
    if (!job.jobId.startsWith(prefix)) continue;
    const match = job.jobId.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum && n < 100000) maxNum = n;
    }
  }
  return `${prefix}-27-${String(maxNum + 1).padStart(3, '0')}`;
}
