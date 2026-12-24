import { WeekInfo } from '../types/audit';

export const TARGET_YEAR = 2027;
export const TARGET_BE_YEAR = 2570;

export const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

/** Monday-first short Thai weekday headers */
export const THAI_WEEKDAYS_MON = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];

export const THAI_WEEKDAYS_FULL = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
];

const pad2 = (n: number) => String(n).padStart(2, '0');

export function toISODateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function fromISODateString(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(iso: string, days: number): string {
  const dt = fromISODateString(iso);
  dt.setDate(dt.getDate() + days);
  return toISODateString(dt);
}

/**
 * Returns ISO-8601 week year, week number, key (YYYY-Www), and short label (Www).
 */
export function getISOWeekInfo(isoDate: string): {
  isoYear: number;
  isoWeek: number;
  weekKey: string;
  weekLabel: string;
} {
  const dt = fromISODateString(isoDate);
  // Shift to UTC midnight to avoid DST artifacts
  const target = new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()));
  const dayNr = (target.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
  target.setUTCDate(target.getUTCDate() - dayNr + 3); // Nearest Thursday
  const isoYear = target.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(isoYear, 0, 4));
  const firstDayNr = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNr + 3);
  const weekDiff = Math.round((target.getTime() - firstThursday.getTime()) / (7 * 86400000));
  const isoWeek = 1 + weekDiff;
  const weekStr = pad2(isoWeek);
  return {
    isoYear,
    isoWeek,
    weekKey: `${isoYear}-W${weekStr}`,
    weekLabel: isoYear === TARGET_YEAR ? `W${weekStr}` : `W${weekStr} (${isoYear})`,
  };
}

export function formatShortRange(startISO: string, endISO: string): string {
  const s = fromISODateString(startISO);
  const e = fromISODateString(endISO);
  if (s.getMonth() === e.getMonth()) {
    return `${s.getDate()}–${e.getDate()} ${THAI_MONTHS_SHORT[s.getMonth()]}`;
  }
  return `${s.getDate()} ${THAI_MONTHS_SHORT[s.getMonth()]} – ${e.getDate()} ${THAI_MONTHS_SHORT[e.getMonth()]}`;
}

export function formatThaiDate(isoDate: string, options?: { withWeekday?: boolean; withYear?: boolean }): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '—';
  const dt = fromISODateString(isoDate);
  const parts: string[] = [];
  if (options?.withWeekday) {
    parts.push(THAI_WEEKDAYS_FULL[dt.getDay()]);
  }
  parts.push(`${dt.getDate()} ${THAI_MONTHS_SHORT[dt.getMonth()]}`);
  if (options?.withYear !== false) {
    parts.push(`${dt.getFullYear()}`);
  }
  return parts.join(' ');
}

export function formatThaiDateFull(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '—';
  const dt = fromISODateString(isoDate);
  return `${dt.getDate()} ${THAI_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

/**
 * Generates all ISO weeks overlapping 2027 (2026-W53 for Jan 1-3, plus 2027-W01..2027-W52).
 */
export function getAll2027Weeks(): WeekInfo[] {
  const weeks: WeekInfo[] = [];
  // Start Monday of the week containing 2027-01-01 (Mon 2026-12-28)
  let currentMon = '2026-12-28';
  while (currentMon <= '2027-12-31') {
    const dates: string[] = [];
    for (let i = 0; i < 7; i++) {
      dates.push(addDaysISO(currentMon, i));
    }
    const endDate = dates[6];
    const thursday = dates[3];
    const { isoYear, isoWeek, weekKey, weekLabel } = getISOWeekInfo(thursday);
    const thuDate = fromISODateString(thursday);
    const primaryMonth = isoYear === TARGET_YEAR ? thuDate.getMonth() : 0;
    const quarter = Math.floor(primaryMonth / 3) + 1;

    weeks.push({
      weekKey,
      isoYear,
      isoWeek,
      label: weekLabel,
      startDate: currentMon,
      endDate,
      dates,
      primaryMonth,
      quarter,
      shortRangeLabel: formatShortRange(currentMon, endDate),
    });

    currentMon = addDaysISO(currentMon, 7);
  }
  return weeks;
}

export const WEEKS_2027: WeekInfo[] = getAll2027Weeks();

export interface CalendarWeekRow {
  week: WeekInfo;
  cells: {
    isoDate: string;
    dayNumber: number;
    inCurrentMonth: boolean;
    inTargetYear: boolean;
    isWeekend: boolean;
  }[];
}

/**
 * Builds Monday-first calendar week rows for a given month (0..11) in 2027.
 */
export function getMonthCalendarRows(monthIndex: number, year: number = TARGET_YEAR): CalendarWeekRow[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const lastOfMonth = new Date(year, monthIndex + 1, 0);

  // Monday = 0 .. Sunday = 6
  const startDayOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startDayOffset);

  const endDayOffset = 6 - ((lastOfMonth.getDay() + 6) % 7);
  const gridEnd = new Date(year, monthIndex, lastOfMonth.getDate() + endDayOffset);

  const rows: CalendarWeekRow[] = [];
  let cursor = new Date(gridStart);

  while (cursor <= gridEnd) {
    const cells: CalendarWeekRow['cells'] = [];
    const dates: string[] = [];
    for (let i = 0; i < 7; i++) {
      const isoDate = toISODateString(cursor);
      dates.push(isoDate);
      cells.push({
        isoDate,
        dayNumber: cursor.getDate(),
        inCurrentMonth: cursor.getMonth() === monthIndex && cursor.getFullYear() === year,
        inTargetYear: cursor.getFullYear() === year,
        isWeekend: i === 5 || i === 6,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    const thursdayISO = dates[3];
    const { isoYear, isoWeek, weekKey, weekLabel } = getISOWeekInfo(thursdayISO);
    const matched = WEEKS_2027.find((w) => w.weekKey === weekKey);
    const thuDate = fromISODateString(thursdayISO);
    const primaryMonth = isoYear === TARGET_YEAR ? thuDate.getMonth() : monthIndex;
    const week: WeekInfo = matched ?? {
      weekKey,
      isoYear,
      isoWeek,
      label: weekLabel,
      startDate: dates[0],
      endDate: dates[6],
      dates,
      primaryMonth,
      quarter: Math.floor(primaryMonth / 3) + 1,
      shortRangeLabel: formatShortRange(dates[0], dates[6]),
    };
    rows.push({ week, cells });
  }

  return rows;
}

/**
 * Parses common Google Sheets date strings into normalized YYYY-MM-DD.
 * Handles YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, DD-MM-YYYY, and Thai Buddhist years (e.g. 2570 -> 2027).
 */
export function parseFlexibleDate(raw: string): string | null {
  const s = (raw || '').trim();
  if (!s) return null;

  // ISO YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) {
    let year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (year >= 2400) year -= 543;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = Number(m[3]);
    if (year >= 2400) year -= 543;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${pad2(month)}-${pad2(day)}`;
    }
  }

  // Fallback native Date parse
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    let year = parsed.getFullYear();
    if (year >= 2400) year -= 543;
    return `${year}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}`;
  }

  return null;
}

export function formatTimeStampTH(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}
