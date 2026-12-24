/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Link2,
  Loader2,
  Menu,
  Plus,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  AuditJob,
  AuditJobDraft,
  AuditStatus,
  CarBookingStatus,
  EntryKind,
  LineNotifyPayload,
  PendingConfirmation,
  RecentSheetEntry,
  SheetConnection,
  SyncIntervalSeconds,
  SystemBookingStatus,
  WorkspaceView,
} from './types/audit';
import { clearAccessToken, getAccessToken, googleSignIn, initAuth, logout } from './services/auth';
import {
  appendAuditJob,
  createAuditSpreadsheet,
  deleteAuditJob,
  fetchSheetValues,
  normalizeMapping,
  parseRowsToJobs,
  suggestNextJobId,
  updateAuditJob,
} from './services/sheets';
import {
  fetchWorkspaceServerStatus,
  sendLineNotification,
  sendLineTest,
} from './services/line';
import { formatThaiDate, formatTimeStampTH, getISOWeekInfo, WEEKS_2027 } from './utils/date2027';
import {
  CAR_STATUS_META,
  ENTRY_KIND_META,
  STATUS_META,
  SYSTEM_BOOKING_META,
} from './utils/status';
import { SignedOutLanding } from './components/SignedOutLanding';
import { Sidebar } from './components/Sidebar';
import { MonthCalendarView } from './components/MonthCalendarView';
import { WeeklyStatusView } from './components/WeeklyStatusView';
import { YearOverviewView } from './components/YearOverviewView';
import { LedgerTableView } from './components/LedgerTableView';
import { SheetConnectModal } from './components/SheetConnectModal';
import { JobFormModal } from './components/JobFormModal';
import { ConfirmActionModal } from './components/ConfirmActionModal';

const STORAGE_CONNECTION_KEY = 'auditq_2027_connection_v1';
const STORAGE_RECENT_KEY = 'auditq_2027_recent_sheets_v1';
const STORAGE_SYNC_INTERVAL_KEY = 'auditq_2027_sync_interval_v1';
const STORAGE_CAPACITY_KEY = 'auditq_2027_daily_capacity_v1';

function loadSavedConnection(): SheetConnection | null {
  try {
    const raw = localStorage.getItem(STORAGE_CONNECTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SheetConnection;
    return {
      ...parsed,
      mapping: normalizeMapping(parsed.mapping),
    };
  } catch {
    return null;
  }
}

function loadRecentSheets(): RecentSheetEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_KEY);
    return raw ? (JSON.parse(raw) as RecentSheetEntry[]) : [];
  } catch {
    return [];
  }
}

function loadSyncInterval(): SyncIntervalSeconds {
  try {
    const val = Number(localStorage.getItem(STORAGE_SYNC_INTERVAL_KEY));
    if (val === 0 || val === 15 || val === 30 || val === 60) return val;
  } catch {
    // ignore
  }
  return 30;
}

function loadDailyCapacity(): number {
  try {
    const val = Number(localStorage.getItem(STORAGE_CAPACITY_KEY));
    if (Number.isInteger(val) && val >= 1 && val <= 10) return val;
  } catch {
    // ignore
  }
  return 2;
}

const VIEW_TABS: { key: WorkspaceView; label: string }[] = [
  { key: 'month', label: 'ปฏิทินเดือน' },
  { key: 'week', label: 'รายสัปดาห์' },
  { key: 'year', label: 'ทั้งปี 2027' },
  { key: 'ledger', label: 'รายการใบงาน' },
];

export default function App() {
  // Auth state (in-memory token only)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Server-verified role & LINE notification readiness
  const [isAdmin, setIsAdmin] = useState(false);
  const [lineConfigured, setLineConfigured] = useState(false);
  const [isTestingLine, setIsTestingLine] = useState(false);

  // Hotel-style daily capacity config
  const [dailyCapacity, setDailyCapacity] = useState<number>(() => loadDailyCapacity());

  // Google Sheets state
  const [connection, setConnection] = useState<SheetConnection | null>(() => loadSavedConnection());
  const [recentSheets, setRecentSheets] = useState<RecentSheetEntry[]>(() => loadRecentSheets());
  const [jobs, setJobs] = useState<AuditJob[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncInterval, setSyncInterval] = useState<SyncIntervalSeconds>(() => loadSyncInterval());
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Navigation & filters
  const [view, setView] = useState<WorkspaceView>('month');
  const [selectedMonth, setSelectedMonth] = useState<number>(0);
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>('2027-W01');
  const [entryKindFilter, setEntryKindFilter] = useState<EntryKind | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<AuditStatus | 'all'>('all');
  const [auditorFilter, setAuditorFilter] = useState<string>('all');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Modals & toast
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<AuditJob | null>(null);
  const [jobDefaultDate, setJobDefaultDate] = useState('2027-01-04');
  const [jobDefaultKind, setJobDefaultKind] = useState<EntryKind>('audit');
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setIsAdmin(false);
    setNeedsAuth(true);
    setSyncError(null);
    setAuthNotice('เซสชัน Google หมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้งเพื่อซิงค์ Google Sheets');
  }, []);

  const persistConnection = useCallback((conn: SheetConnection) => {
    const normalized: SheetConnection = { ...conn, mapping: normalizeMapping(conn.mapping) };
    setConnection(normalized);
    try {
      localStorage.setItem(STORAGE_CONNECTION_KEY, JSON.stringify(normalized));
    } catch {
      // ignore
    }

    setRecentSheets((prev) => {
      const entry: RecentSheetEntry = {
        spreadsheetId: normalized.spreadsheetId,
        spreadsheetTitle: normalized.spreadsheetTitle,
        sheetTitle: normalized.sheetTitle,
        sheetId: normalized.sheetId,
        spreadsheetUrl: normalized.spreadsheetUrl,
        lastConnectedAt: new Date().toISOString(),
      };
      const next = [
        entry,
        ...prev.filter(
          (item) =>
            !(
              item.spreadsheetId === normalized.spreadsheetId &&
              item.sheetTitle === normalized.sheetTitle
            )
        ),
      ].slice(0, 6);
      try {
        localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const maybeSendLine = useCallback(
    async (bearer: string, payload: LineNotifyPayload | undefined, shouldSend?: boolean) => {
      if (!shouldSend || !payload) return '';
      const result = await sendLineNotification(bearer, payload);
      if (result.sent) return ' · แจ้งเตือน LINE แล้ว';
      return result.configured ? ` · LINE แจ้งเตือนไม่สำเร็จ (${result.message})` : '';
    },
    []
  );

  const syncSheetData = useCallback(
    async (
      activeConnection: SheetConnection,
      activeToken?: string | null,
      options?: { initial?: boolean }
    ) => {
      const bearer = activeToken ?? (await getAccessToken());
      if (!bearer) {
        handleUnauthorized();
        return;
      }

      if (options?.initial) setIsInitialLoading(true);
      setIsSyncing(true);
      setSyncError(null);

      try {
        const values = await fetchSheetValues(
          bearer,
          activeConnection.spreadsheetId,
          activeConnection.sheetTitle
        );
        const headerRow = values[0] || [];
        const updatedConn =
          headerRow.length > 0 ? { ...activeConnection, headers: headerRow } : activeConnection;
        const parsed = parseRowsToJobs(values, updatedConn.mapping);
        setJobs(parsed);
        setLastSyncedLabel(formatTimeStampTH(new Date()));
      } catch (err: any) {
        if (err?.status === 401) {
          handleUnauthorized();
          return;
        }
        setSyncError(err instanceof Error ? err.message : 'ไม่สามารถซิงค์ข้อมูลจาก Google Sheets ได้');
      } finally {
        setIsSyncing(false);
        if (options?.initial) setIsInitialLoading(false);
      }
    },
    [handleUnauthorized]
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setIsAdmin(false);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Verify admin role & LINE configuration via server
  useEffect(() => {
    if (needsAuth || !token) return;
    let active = true;
    fetchWorkspaceServerStatus(token).then((status) => {
      if (!active || !status) return;
      setIsAdmin(status.isAdmin);
      setLineConfigured(status.lineConfigured);
    });
    return () => {
      active = false;
    };
  }, [needsAuth, token]);

  // Initial sheet load on sign-in
  const loadedOnceRef = useRef(false);
  useEffect(() => {
    if (!needsAuth && token && connection && !loadedOnceRef.current) {
      loadedOnceRef.current = true;
      syncSheetData(connection, token, { initial: true });
    }
    if (needsAuth) loadedOnceRef.current = false;
  }, [needsAuth, token, connection, syncSheetData]);

  // Real-time auto-polling
  useEffect(() => {
    if (needsAuth || !token || !connection || syncInterval <= 0) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncSheetData(connection, token);
      }
    }, syncInterval * 1000);
    return () => window.clearInterval(timer);
  }, [needsAuth, token, connection, syncInterval, syncSheetData]);

  const handleSyncIntervalChange = (val: SyncIntervalSeconds) => {
    setSyncInterval(val);
    try {
      localStorage.setItem(STORAGE_SYNC_INTERVAL_KEY, String(val));
    } catch {
      // ignore
    }
  };

  const handleDailyCapacityChange = (val: number) => {
    setDailyCapacity(val);
    try {
      localStorage.setItem(STORAGE_CAPACITY_KEY, String(val));
    } catch {
      // ignore
    }
    showToast(`อัปเดตโควตา Audit เป็น ${val} คิว/วันแล้ว`);
  };

  const handleTestLine = async () => {
    const bearer = token ?? (await getAccessToken());
    if (!bearer) {
      handleUnauthorized();
      return;
    }
    setIsTestingLine(true);
    try {
      const result = await sendLineTest(bearer);
      showToast(result.message);
    } finally {
      setIsTestingLine(false);
    }
  };

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setToken(result.accessToken);
      setUser(result.user);
      setNeedsAuth(false);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthNotice('หน้าต่างเข้าสู่ระบบถูกปิดก่อนดำเนินการเสร็จ กรุณาลองอีกครั้ง');
      } else {
        setAuthNotice(
          'ไม่สามารถเข้าสู่ระบบด้วย Google ได้ กรุณาอนุญาตป๊อปอัป (Pop-up) และลองใหม่อีกครั้ง'
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setIsAdmin(false);
    setJobs([]);
    setLastSyncedLabel(null);
    setSyncError(null);
    setNeedsAuth(true);
  };

  const handleConnectedSheet = (conn: SheetConnection, values: string[][]) => {
    persistConnection(conn);
    const parsed = parseRowsToJobs(values, conn.mapping);
    setJobs(parsed);
    setLastSyncedLabel(formatTimeStampTH(new Date()));
    setSyncError(null);
    loadedOnceRef.current = true;
    showToast(`เชื่อมต่อ "${conn.spreadsheetTitle}" สำเร็จแล้ว`);
  };

  const handleRequestCreateSheet = (title: string) => {
    setConfirmation({
      title: 'สร้างไฟล์ Google Sheets ใหม่',
      description:
        'ระบบจะสร้างสเปรดชีตใหม่ในบัญชี Google พร้อมหัวคอลัมน์ครบทั้งคิว Audit, Code สินค้า, สถานะจองรถ, สถานะนัดหมายในระบบ และวันทำงาน/เหตุการณ์สำคัญ',
      details: [
        { label: 'ชื่อไฟล์', value: title },
        { label: 'ชื่อแผ่นงาน', value: 'Audit_Queue_2027' },
        { label: 'โซนเวลา', value: 'Asia/Bangkok (พ.ศ. 2570 / 2027)' },
      ],
      confirmLabel: 'ยืนยันสร้างไฟล์',
      tone: 'default',
      onConfirm: async () => {
        const bearer = await getAccessToken();
        if (!bearer) {
          handleUnauthorized();
          return;
        }
        const created = await createAuditSpreadsheet(bearer, title);
        persistConnection(created);
        setJobs([]);
        setLastSyncedLabel(formatTimeStampTH(new Date()));
        setSyncError(null);
        loadedOnceRef.current = true;
        showToast(`สร้างไฟล์ "${created.spreadsheetTitle}" พร้อมใช้งานแล้ว`);
      },
    });
  };

  const handleOpenNewJob = (isoDate?: string, kind: EntryKind = 'audit') => {
    if (!connection) {
      setConnectModalOpen(true);
      return;
    }
    setEditingJob(null);
    setJobDefaultKind(kind);
    if (isoDate) {
      setJobDefaultDate(isoDate);
    } else if (view === 'week') {
      const week = WEEKS_2027.find((w) => w.weekKey === selectedWeekKey);
      setJobDefaultDate(week ? week.startDate : '2027-01-04');
    } else {
      const m = String(selectedMonth + 1).padStart(2, '0');
      setJobDefaultDate(`2027-${m}-04`);
    }
    setJobModalOpen(true);
  };

  const handleOpenEditJob = (job: AuditJob) => {
    setEditingJob(job);
    setJobDefaultDate(job.date);
    setJobDefaultKind(job.entryKind);
    setJobModalOpen(true);
  };

  const buildDraftFromJob = (job: AuditJob, overrides: Partial<AuditJobDraft>): AuditJobDraft => ({
    jobId: job.jobId,
    date: job.date,
    entryKind: job.entryKind,
    unitName: job.unitName,
    auditType: job.auditType,
    productCode: job.productCode,
    auditor: job.auditor,
    status: job.status,
    carStatus: job.carStatus,
    systemBookingStatus: job.systemBookingStatus,
    timeSlot: job.timeSlot,
    requestedBy: job.requestedBy,
    approvedBy: job.approvedBy,
    notes: job.notes,
    rowNumber: job.rowNumber,
    rawRow: job.rawRow,
    ...overrides,
  });

  const makeLinePayload = (action: string, draft: AuditJobDraft): LineNotifyPayload => {
    const wk = getISOWeekInfo(draft.date);
    return {
      action,
      title: `${draft.jobId} · ${draft.unitName}`,
      entryKind: ENTRY_KIND_META[draft.entryKind].label,
      date: formatThaiDate(draft.date),
      week: wk.weekLabel,
      auditType: draft.entryKind === 'audit' ? draft.auditType : undefined,
      productCode: draft.entryKind === 'audit' ? draft.productCode : undefined,
      auditor: draft.auditor || undefined,
      jobStatus: draft.entryKind === 'audit' ? STATUS_META[draft.status].label : undefined,
      carStatus: draft.entryKind === 'audit' ? CAR_STATUS_META[draft.carStatus].label : undefined,
      systemBookingStatus:
        draft.entryKind === 'audit'
          ? SYSTEM_BOOKING_META[draft.systemBookingStatus].label
          : undefined,
      notes: draft.notes || undefined,
    };
  };

  const handleSubmitJobDraft = (
    draft: AuditJobDraft,
    existing: AuditJob | null,
    meta?: { isFullDayOverride?: boolean; isAdminForce?: boolean }
  ) => {
    if (!connection) return;
    const wk = getISOWeekInfo(draft.date);

    const actionText = existing
      ? 'แก้ไขข้อมูลคิว'
      : meta?.isFullDayOverride
      ? 'ขออนุมัติจองคิว (วันเต็ม)'
      : meta?.isAdminForce
      ? 'ผู้ดูแลอนุมัติจองคิวพิเศษ (วันเต็ม)'
      : draft.entryKind === 'office'
      ? 'ลงวันทำงานที่บริษัท'
      : draft.entryKind === 'event'
      ? 'ลงเหตุการณ์สำคัญ'
      : 'จองคิว Audit ใหม่';

    const linePayload = makeLinePayload(actionText, draft);

    const details = [
      { label: 'หมวดรายการ', value: ENTRY_KIND_META[draft.entryKind].label },
      { label: 'รหัสใบงาน', value: draft.jobId },
      { label: 'วันที่ / สัปดาห์', value: `${formatThaiDate(draft.date)} · ${wk.weekLabel}` },
      { label: 'รายการ / สาขา', value: draft.unitName },
    ];
    if (draft.entryKind === 'audit') {
      details.push({ label: 'ประเภท Audit', value: draft.auditType || '—' });
      details.push({ label: 'Code สินค้า', value: draft.productCode || '—' });
      details.push({ label: 'สถานะจองรถ', value: CAR_STATUS_META[draft.carStatus].label });
      details.push({
        label: 'นัดหมายในระบบ',
        value: SYSTEM_BOOKING_META[draft.systemBookingStatus].label,
      });
      details.push({ label: 'สถานะใบงาน', value: STATUS_META[draft.status].label });
    }

    if (existing) {
      setConfirmation({
        title: 'ยืนยันการแก้ไขรายการใน Google Sheets',
        description: `ต้องการอัปเดตแถวที่ ${existing.rowNumber} ในแผ่นงาน "${connection.sheetTitle}" หรือไม่?`,
        details,
        confirmLabel: 'ยืนยันบันทึกการแก้ไข',
        tone: 'default',
        linePayload,
        onConfirm: async (opts) => {
          const bearer = await getAccessToken();
          if (!bearer) {
            handleUnauthorized();
            return;
          }
          await updateAuditJob(bearer, connection, existing.rowNumber, draft);
          await syncSheetData(connection, bearer);
          const lineSuffix = await maybeSendLine(bearer, linePayload, opts?.sendLine);
          showToast(`อัปเดต ${draft.jobId} เรียบร้อยแล้ว${lineSuffix}`);
        },
      });
    } else {
      setConfirmation({
        title: meta?.isFullDayOverride
          ? 'ส่งคำขออนุมัติจองคิว (วันเต็ม)'
          : `ยืนยัน${actionText}`,
        description: meta?.isFullDayOverride
          ? 'วันนี้เต็มโควตาแล้ว คำขอจะถูกบันทึกในสถานะ "รออนุมัติ (วันเต็ม)" และรอผู้ดูแลกดอนุมัติ'
          : `ระบบจะบันทึกรายการลงแผ่นงาน "${connection.sheetTitle}" ทันที`,
        details,
        confirmLabel: meta?.isFullDayOverride ? 'ส่งคำขออนุมัติ' : 'ยืนยันบันทึกข้อมูล',
        tone: 'default',
        linePayload,
        onConfirm: async (opts) => {
          const bearer = await getAccessToken();
          if (!bearer) {
            handleUnauthorized();
            return;
          }
          await appendAuditJob(bearer, connection, draft);
          await syncSheetData(connection, bearer);
          const lineSuffix = await maybeSendLine(bearer, linePayload, opts?.sendLine);
          showToast(`บันทึก ${draft.jobId} เรียบร้อยแล้ว${lineSuffix}`);
        },
      });
    }
  };

  // Admin approval action for full-day requests
  const handleRequestApproveJob = (job: AuditJob) => {
    if (!connection || !isAdmin) return;
    const draft = buildDraftFromJob(job, {
      status: 'pending',
      approvedBy: user?.email || 'admin',
    });
    const linePayload = makeLinePayload('ผู้ดูแลอนุมัติคิววันเต็มแล้ว', draft);

    setConfirmation({
      title: 'อนุมัติคำขอจองคิวกรณีวันเต็ม',
      description: `ยืนยันอนุมัติให้ "${job.unitName}" (${job.jobId}) เข้าตรวจวันที่ ${formatThaiDate(
        job.date
      )} หรือไม่?`,
      details: [
        { label: 'รหัสใบงาน', value: job.jobId },
        { label: 'ประเภท / Code', value: `${job.auditType || '—'} · ${job.productCode || '—'}` },
        { label: 'ผู้ขอจอง', value: job.requestedBy || '—' },
        { label: 'ผู้อนุมัติ', value: user?.email || 'Admin' },
      ],
      confirmLabel: 'ยืนยันอนุมัติคิว',
      tone: 'default',
      linePayload,
      onConfirm: async (opts) => {
        const bearer = await getAccessToken();
        if (!bearer) {
          handleUnauthorized();
          return;
        }
        await updateAuditJob(bearer, connection, job.rowNumber, draft);
        await syncSheetData(connection, bearer);
        const lineSuffix = await maybeSendLine(bearer, linePayload, opts?.sendLine);
        showToast(`อนุมัติคิว ${job.jobId} เรียบร้อยแล้ว${lineSuffix}`);
      },
    });
  };

  const handleRequestRejectJob = (job: AuditJob) => {
    if (!connection || !isAdmin) return;
    const linePayload = makeLinePayload(
      'ผู้ดูแลไม่อนุมัติคำขอคิววันเต็ม',
      buildDraftFromJob(job, {})
    );

    setConfirmation({
      title: 'ไม่อนุมัติคำขอคิววันเต็ม',
      description: `ต้องการปฏิเสธและลบคำขอของ "${job.unitName}" (${job.jobId}) ออกจาก Google Sheets หรือไม่?`,
      details: [
        { label: 'วันที่', value: formatThaiDate(job.date) },
        { label: 'ผู้ขอจอง', value: job.requestedBy || '—' },
      ],
      confirmLabel: 'ยืนยันไม่อนุมัติและลบคำขอ',
      tone: 'danger',
      linePayload,
      onConfirm: async (opts) => {
        const bearer = await getAccessToken();
        if (!bearer) {
          handleUnauthorized();
          return;
        }
        await deleteAuditJob(bearer, connection, job.rowNumber);
        await syncSheetData(connection, bearer);
        const lineSuffix = await maybeSendLine(bearer, linePayload, opts?.sendLine);
        showToast(`ปฏิเสธคำขอ ${job.jobId} แล้ว${lineSuffix}`);
      },
    });
  };

  const handleQuickStatusChange = (job: AuditJob, nextStatus: AuditStatus) => {
    if (!connection || job.status === nextStatus) return;
    if (nextStatus === 'pending_approval' && !isAdmin && job.status !== 'pending_approval') return;

    const draft = buildDraftFromJob(job, {
      status: nextStatus,
      approvedBy:
        job.status === 'pending_approval' && nextStatus !== 'pending_approval' && isAdmin
          ? user?.email || 'admin'
          : job.approvedBy,
    });
    const linePayload = makeLinePayload('อัปเดตสถานะใบงานประจำ Week', draft);

    setConfirmation({
      title: 'ยืนยันการเปลี่ยนสถานะใบงาน',
      description: `ต้องการอัปเดตสถานะของ "${job.unitName}" (${job.jobId}) หรือไม่?`,
      details: [
        { label: 'สัปดาห์', value: job.weekLabel },
        { label: 'สถานะเดิม', value: STATUS_META[job.status].label },
        { label: 'สถานะใหม่', value: STATUS_META[nextStatus].label },
      ],
      confirmLabel: 'ยืนยันเปลี่ยนสถานะ',
      tone: 'default',
      linePayload,
      onConfirm: async (opts) => {
        const bearer = await getAccessToken();
        if (!bearer) {
          handleUnauthorized();
          return;
        }
        await updateAuditJob(bearer, connection, job.rowNumber, draft);
        await syncSheetData(connection, bearer);
        const lineSuffix = await maybeSendLine(bearer, linePayload, opts?.sendLine);
        showToast(`เปลี่ยนสถานะ ${job.jobId} เป็น "${STATUS_META[nextStatus].label}"${lineSuffix}`);
      },
    });
  };

  const handleQuickCarStatusChange = (job: AuditJob, nextCar: CarBookingStatus) => {
    if (!connection || job.carStatus === nextCar) return;
    const draft = buildDraftFromJob(job, { carStatus: nextCar });
    const linePayload = makeLinePayload('อัปเดตสถานะจองรถ', draft);

    setConfirmation({
      title: 'ยืนยันการเปลี่ยนสถานะจองรถ',
      description: `ต้องการอัปเดตสถานะจองรถของ "${job.unitName}" (${job.jobId}) หรือไม่?`,
      details: [
        { label: 'วันที่', value: formatThaiDate(job.date) },
        { label: 'สถานะเดิม', value: CAR_STATUS_META[job.carStatus].label },
        { label: 'สถานะใหม่', value: CAR_STATUS_META[nextCar].label },
      ],
      confirmLabel: 'ยืนยันบันทึก',
      tone: 'default',
      linePayload,
      onConfirm: async (opts) => {
        const bearer = await getAccessToken();
        if (!bearer) {
          handleUnauthorized();
          return;
        }
        await updateAuditJob(bearer, connection, job.rowNumber, draft);
        await syncSheetData(connection, bearer);
        const lineSuffix = await maybeSendLine(bearer, linePayload, opts?.sendLine);
        showToast(`อัปเดตสถานะรถ ${job.jobId} แล้ว${lineSuffix}`);
      },
    });
  };

  const handleQuickSystemStatusChange = (job: AuditJob, nextSys: SystemBookingStatus) => {
    if (!connection || job.systemBookingStatus === nextSys) return;
    const draft = buildDraftFromJob(job, { systemBookingStatus: nextSys });
    const linePayload = makeLinePayload('อัปเดตสถานะนัดหมายในระบบ', draft);

    setConfirmation({
      title: 'ยืนยันการเปลี่ยนสถานะนัดหมายในระบบ',
      description: `ต้องการอัปเดตสถานะนัดหมายของ "${job.unitName}" (${job.jobId}) หรือไม่?`,
      details: [
        { label: 'วันที่', value: formatThaiDate(job.date) },
        { label: 'สถานะเดิม', value: SYSTEM_BOOKING_META[job.systemBookingStatus].label },
        { label: 'สถานะใหม่', value: SYSTEM_BOOKING_META[nextSys].label },
      ],
      confirmLabel: 'ยืนยันบันทึก',
      tone: 'default',
      linePayload,
      onConfirm: async (opts) => {
        const bearer = await getAccessToken();
        if (!bearer) {
          handleUnauthorized();
          return;
        }
        await updateAuditJob(bearer, connection, job.rowNumber, draft);
        await syncSheetData(connection, bearer);
        const lineSuffix = await maybeSendLine(bearer, linePayload, opts?.sendLine);
        showToast(`อัปเดตสถานะนัดหมาย ${job.jobId} แล้ว${lineSuffix}`);
      },
    });
  };

  const handleRequestDeleteJob = (job: AuditJob) => {
    if (!connection) return;
    const linePayload = makeLinePayload('ลบรายการออกจากปฏิทิน', buildDraftFromJob(job, {}));
    setConfirmation({
      title: 'ยืนยันการลบรายการออกจาก Google Sheets',
      description: `แถวที่ ${job.rowNumber} ในแผ่นงาน "${connection.sheetTitle}" จะถูกลบออกอย่างถาวร`,
      details: [
        { label: 'รหัสใบงาน', value: job.jobId },
        { label: 'รายการ / สาขา', value: job.unitName },
        { label: 'วันที่ / สัปดาห์', value: `${formatThaiDate(job.date)} · ${job.weekLabel}` },
      ],
      confirmLabel: 'ลบรายการถาวร',
      tone: 'danger',
      linePayload,
      onConfirm: async (opts) => {
        const bearer = await getAccessToken();
        if (!bearer) {
          handleUnauthorized();
          return;
        }
        await deleteAuditJob(bearer, connection, job.rowNumber);
        await syncSheetData(connection, bearer);
        const lineSuffix = await maybeSendLine(bearer, linePayload, opts?.sendLine);
        showToast(`ลบรายการ ${job.jobId} แล้ว${lineSuffix}`);
      },
    });
  };

  // Derived lists & counts
  const auditors = useMemo(() => {
    return Array.from(new Set(jobs.map((j) => j.auditor).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, 'th')
    );
  }, [jobs]);

  const pendingApprovals = useMemo(() => {
    return jobs.filter((j) => j.entryKind === 'audit' && j.status === 'pending_approval');
  }, [jobs]);

  const statusCounts = useMemo(() => {
    const base = jobs.filter((j) => {
      if (auditorFilter !== 'all' && j.auditor !== auditorFilter) return false;
      if (entryKindFilter !== 'all' && j.entryKind !== entryKindFilter) return false;
      return j.entryKind === 'audit';
    });
    return {
      all: base.length,
      pending_approval: base.filter((j) => j.status === 'pending_approval').length,
      pending: base.filter((j) => j.status === 'pending').length,
      in_progress: base.filter((j) => j.status === 'in_progress').length,
      completed: base.filter((j) => j.status === 'completed').length,
      delayed: base.filter((j) => j.status === 'delayed').length,
    };
  }, [jobs, auditorFilter, entryKindFilter]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (entryKindFilter !== 'all' && j.entryKind !== entryKindFilter) return false;
      if (statusFilter !== 'all') {
        if (j.entryKind !== 'audit') return false;
        if (j.status !== statusFilter) return false;
      }
      if (auditorFilter !== 'all' && j.auditor !== auditorFilter) return false;
      return true;
    });
  }, [jobs, entryKindFilter, statusFilter, auditorFilter]);

  const suggestedJobId = useMemo(
    () => suggestNextJobId(jobs, jobDefaultKind),
    [jobs, jobDefaultKind]
  );

  const handleJumpToWeek = (weekKey: string) => {
    setSelectedWeekKey(weekKey);
    const matched = WEEKS_2027.find((w) => w.weekKey === weekKey);
    if (matched) setSelectedMonth(matched.primaryMonth);
    setView('week');
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 text-teal-700 animate-spin" />
        <p className="text-sm text-slate-600">กำลังตรวจสอบสถานะการเข้าสู่ระบบ...</p>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        user={user}
        isAdmin={isAdmin}
        lineConfigured={lineConfigured}
        onTestLine={handleTestLine}
        isTestingLine={isTestingLine}
        dailyCapacity={dailyCapacity}
        onDailyCapacityChange={handleDailyCapacityChange}
        connection={connection}
        syncInterval={syncInterval}
        onSyncIntervalChange={handleSyncIntervalChange}
        isSyncing={isSyncing}
        lastSyncedLabel={lastSyncedLabel}
        syncError={syncError}
        onManualSync={() => connection && syncSheetData(connection, token)}
        onOpenConnectModal={() => setConnectModalOpen(true)}
        onSignOut={handleSignOut}
        entryKindFilter={entryKindFilter}
        onEntryKindFilterChange={setEntryKindFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        auditorFilter={auditorFilter}
        onAuditorFilterChange={setAuditorFilter}
        auditors={auditors}
        statusCounts={statusCounts}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean single-row Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="เปิดเมนูด้านข้าง"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-slate-900 whitespace-nowrap shrink-0">
              {connection ? connection.sheetTitle : 'แผนจองคิว Audit ปี 2027'}
            </span>
          </div>

          <nav
            aria-label="มุมมองปฏิทิน"
            className="hidden md:flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200/80"
          >
            {VIEW_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setView(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  view === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleOpenNewJob(undefined, 'audit')}
              className="px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{connection ? 'จองคิว Audit' : 'เชื่อม Google Sheets'}</span>
            </button>
          </div>
        </header>

        {/* Mobile view tabs */}
        <div className="md:hidden px-4 pt-3 pb-1 bg-slate-50 border-b border-slate-200 overflow-x-auto thin-scroll">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70">
            {VIEW_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setView(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  view === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-4">
          {syncError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-sm text-rose-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{syncError}</span>
              </div>
              <button
                type="button"
                onClick={() => connection && syncSheetData(connection, token)}
                className="px-3 py-1.5 text-xs font-medium text-rose-800 bg-white border border-rose-300 rounded-lg hover:bg-rose-50 inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                ลองซิงค์ใหม่
              </button>
            </div>
          )}

          {/* Admin pending full-day approval banner */}
          {connection && pendingApprovals.length > 0 && isAdmin && (
            <div className="p-3.5 rounded-xl border border-violet-200 bg-violet-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-violet-950">
                <ShieldCheck className="w-4 h-4 text-violet-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    มีคำขอจองคิวกรณีวันเต็มรออนุมัติ {pendingApprovals.length} รายการ
                  </p>
                  <p className="text-violet-800 mt-0.5">
                    รายการล่าสุด: {pendingApprovals[0].unitName} ({formatThaiDate(pendingApprovals[0].date)})
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRequestApproveJob(pendingApprovals[0])}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  อนุมัติรายการล่าสุด
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('pending_approval');
                    setEntryKindFilter('audit');
                    setView('ledger');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-violet-800 bg-white border border-violet-300 hover:bg-violet-100 rounded-lg whitespace-nowrap"
                >
                  ดูทั้งหมด
                </button>
              </div>
            </div>
          )}

          {!connection ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center max-w-2xl mx-auto mt-8">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-5">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-slate-900 mb-2">
                เริ่มต้นเชื่อมต่อ Google Sheets สำหรับระบบจองคิว Audit ปี 2027
              </h1>
              <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed mb-7">
                สร้างไฟล์เทมเพลตใหม่ที่มาพร้อมหัวคอลัมน์ครบถ้วน (New/Old, Code สินค้า, สถานะจองรถ, สถานะนัดหมายในระบบ และวันทำงาน/เหตุการณ์สำคัญ) หรือเชื่อมไฟล์ที่มีอยู่เดิม
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => handleRequestCreateSheet('แผนคิว Audit ปี 2027 (AuditQ)')}
                  className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  <PlusCircle className="w-4 h-4" />
                  สร้างสเปรดชีตปี 2027 ใหม่
                </button>
                <button
                  type="button"
                  onClick={() => setConnectModalOpen(true)}
                  className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Link2 className="w-4 h-4" />
                  เชื่อมต่อไฟล์ที่มีอยู่
                </button>
              </div>
            </div>
          ) : isInitialLoading ? (
            <div className="space-y-4 animate-pulse" aria-label="กำลังโหลดข้อมูลจาก Google Sheets">
              <div className="h-10 w-64 bg-slate-200 rounded-lg" />
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="h-11 bg-slate-100 border-b border-slate-200" />
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-28 border-b last:border-b-0 border-slate-100 grid grid-cols-8 gap-2 p-3"
                  >
                    {Array.from({ length: 8 }).map((__, j) => (
                      <div key={j} className="rounded-md bg-slate-100" />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {jobs.length === 0 && (
                <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      ยังไม่มีรายการจองคิวในแผ่นงาน “{connection.sheetTitle}”
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      คลิก “ว่าง” ในวันที่ต้องการเพื่อจองคิว Audit หรือลงวันทำงานบริษัท/เหตุการณ์สำคัญได้ทันที
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenNewJob('2027-01-04', 'audit')}
                    className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
                  >
                    จองคิวแรก
                  </button>
                </div>
              )}

              {view === 'month' && (
                <MonthCalendarView
                  monthIndex={selectedMonth}
                  onMonthChange={setSelectedMonth}
                  jobs={filteredJobs}
                  allJobsForCapacity={jobs}
                  dailyCapacity={dailyCapacity}
                  isAdmin={isAdmin}
                  onAddJobOnDate={handleOpenNewJob}
                  onSelectJob={handleOpenEditJob}
                  onJumpToWeek={handleJumpToWeek}
                />
              )}

              {view === 'week' && (
                <WeeklyStatusView
                  selectedWeekKey={selectedWeekKey}
                  onSelectWeekKey={setSelectedWeekKey}
                  jobs={filteredJobs}
                  allJobsForCapacity={jobs}
                  dailyCapacity={dailyCapacity}
                  isAdmin={isAdmin}
                  onAddJobOnDate={handleOpenNewJob}
                  onEditJob={handleOpenEditJob}
                  onQuickStatusChange={handleQuickStatusChange}
                  onQuickCarStatusChange={handleQuickCarStatusChange}
                  onQuickSystemStatusChange={handleQuickSystemStatusChange}
                  onRequestApprove={handleRequestApproveJob}
                  onRequestReject={handleRequestRejectJob}
                  onRequestDelete={handleRequestDeleteJob}
                />
              )}

              {view === 'year' && (
                <YearOverviewView jobs={filteredJobs} onJumpToWeek={handleJumpToWeek} />
              )}

              {view === 'ledger' && (
                <LedgerTableView
                  jobs={filteredJobs}
                  isAdmin={isAdmin}
                  onEditJob={handleOpenEditJob}
                  onQuickStatusChange={handleQuickStatusChange}
                  onQuickCarStatusChange={handleQuickCarStatusChange}
                  onQuickSystemStatusChange={handleQuickSystemStatusChange}
                  onRequestApprove={handleRequestApproveJob}
                  onRequestDelete={handleRequestDeleteJob}
                />
              )}
            </>
          )}
        </main>
      </div>

      {token && (
        <SheetConnectModal
          isOpen={connectModalOpen}
          onClose={() => setConnectModalOpen(false)}
          accessToken={token}
          recentSheets={recentSheets}
          onConnected={handleConnectedSheet}
          onRequestCreateSheet={handleRequestCreateSheet}
          onUnauthorized={handleUnauthorized}
        />
      )}

      <JobFormModal
        isOpen={jobModalOpen}
        onClose={() => setJobModalOpen(false)}
        editingJob={editingJob}
        defaultDate={jobDefaultDate}
        defaultEntryKind={jobDefaultKind}
        suggestedJobId={suggestedJobId}
        existingJobs={jobs}
        existingAuditors={auditors}
        dailyCapacity={dailyCapacity}
        isAdmin={isAdmin}
        currentUserEmail={user?.email || ''}
        onSubmitDraft={handleSubmitJobDraft}
        onRequestDelete={handleRequestDeleteJob}
        onRequestApprove={handleRequestApproveJob}
      />

      <ConfirmActionModal
        confirmation={confirmation}
        lineConfigured={lineConfigured}
        onCancel={() => setConfirmation(null)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-slate-900 text-white text-sm shadow-lg flex items-center gap-2.5 max-w-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
