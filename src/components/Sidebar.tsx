import {
  ExternalLink,
  FileSpreadsheet,
  LogOut,
  MessageSquare,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AuditStatus,
  EntryKind,
  SheetConnection,
  SyncIntervalSeconds,
} from '../types/audit';
import { STATUS_LIST } from '../utils/status';

interface SidebarProps {
  user: User | null;
  isAdmin: boolean;
  lineConfigured: boolean;
  onTestLine: () => void;
  isTestingLine: boolean;
  dailyCapacity: number;
  onDailyCapacityChange: (val: number) => void;
  connection: SheetConnection | null;
  syncInterval: SyncIntervalSeconds;
  onSyncIntervalChange: (val: SyncIntervalSeconds) => void;
  isSyncing: boolean;
  lastSyncedLabel: string | null;
  syncError: string | null;
  onManualSync: () => void;
  onOpenConnectModal: () => void;
  onSignOut: () => void;
  entryKindFilter: EntryKind | 'all';
  onEntryKindFilterChange: (val: EntryKind | 'all') => void;
  statusFilter: AuditStatus | 'all';
  onStatusFilterChange: (val: AuditStatus | 'all') => void;
  auditorFilter: string;
  onAuditorFilterChange: (val: string) => void;
  auditors: string[];
  statusCounts: Record<AuditStatus | 'all', number>;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  user,
  isAdmin,
  lineConfigured,
  onTestLine,
  isTestingLine,
  dailyCapacity,
  onDailyCapacityChange,
  connection,
  syncInterval,
  onSyncIntervalChange,
  isSyncing,
  lastSyncedLabel,
  syncError,
  onManualSync,
  onOpenConnectModal,
  onSignOut,
  entryKindFilter,
  onEntryKindFilterChange,
  statusFilter,
  onStatusFilterChange,
  auditorFilter,
  onAuditorFilterChange,
  auditors,
  statusCounts,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const userInitial = (user?.displayName || user?.email || 'U').slice(0, 1).toUpperCase();

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 shrink-0">
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
        <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          AuditQ 2027
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="ปิดแถบด้านข้าง"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto thin-scroll p-4 space-y-5">
        {/* Connected Google Sheet */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold text-slate-500">แหล่งข้อมูล Google Sheets</h2>
            {connection && (
              <a
                href={connection.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-teal-700 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                เปิดไฟล์
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          {connection ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <FileSpreadsheet className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p
                    className="text-xs font-semibold text-slate-900 truncate"
                    title={connection.spreadsheetTitle}
                  >
                    {connection.spreadsheetTitle}
                  </p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    แผ่นงาน: {connection.sheetTitle}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        syncError
                          ? 'bg-rose-500'
                          : isSyncing
                          ? 'bg-amber-500 animate-pulse'
                          : syncInterval > 0
                          ? 'bg-emerald-500'
                          : 'bg-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    {syncError
                      ? 'ซิงค์ขัดข้อง'
                      : isSyncing
                      ? 'กำลังซิงค์...'
                      : syncInterval > 0
                      ? 'ซิงค์อัตโนมัติ'
                      : 'ซิงค์ด้วยตนเอง'}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {lastSyncedLabel || '—'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onManualSync}
                    disabled={isSyncing}
                    className="flex-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    รีเฟรช
                  </button>
                  <select
                    aria-label="ความถี่ในการซิงค์อัตโนมัติ"
                    value={syncInterval}
                    onChange={(e) =>
                      onSyncIntervalChange(Number(e.target.value) as SyncIntervalSeconds)
                    }
                    className="px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-700 tabular-nums"
                  >
                    <option value={15}>15 วิ</option>
                    <option value={30}>30 วิ</option>
                    <option value={60}>60 วิ</option>
                    <option value={0}>ปิด</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={onOpenConnectModal}
                  className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  เปลี่ยนไฟล์ / คอลัมน์
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenConnectModal}
              className="w-full px-3.5 py-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-medium text-teal-800 hover:bg-teal-50/50 hover:border-teal-300 transition-colors inline-flex items-center justify-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4" />
              เชื่อมต่อ Google Sheets
            </button>
          )}
        </section>

        {/* Daily Capacity Control (Hotel-style quota) */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">โควตา Audit ต่อวัน</span>
            <span className="font-mono font-semibold text-teal-800 tabular-nums">
              {dailyCapacity} คิว/วัน
            </span>
          </div>
          {isAdmin ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">ปรับได้ (สิทธิ์ผู้ดูแล)</span>
              <select
                aria-label="จำนวนคิว Audit สูงสุดต่อวัน"
                value={dailyCapacity}
                onChange={(e) => onDailyCapacityChange(Number(e.target.value))}
                className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-900 font-mono tabular-nums"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} คิว
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              หากเต็มโควตาแล้วต้องรอผู้ดูแลกดอนุมัติเท่านั้น
            </p>
          )}
        </section>

        {/* LINE Notification Panel */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
              แจ้งเตือน LINE
            </span>
            <span
              className={`text-[11px] font-medium ${
                lineConfigured ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              {lineConfigured ? 'พร้อมส่ง' : 'รอตั้งค่า'}
            </span>
          </div>
          {lineConfigured ? (
            <button
              type="button"
              onClick={onTestLine}
              disabled={isTestingLine}
              className="w-full px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60"
            >
              <Send className="w-3 h-3" />
              {isTestingLine ? 'กำลังส่ง...' : 'ทดสอบส่งเข้า LINE'}
            </button>
          ) : (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              ตั้งค่า <code className="font-mono text-[10px]">LINE_CHANNEL_ACCESS_TOKEN</code> และ{' '}
              <code className="font-mono text-[10px]">LINE_TARGET_ID</code> ใน Secrets เพื่อส่งอัตโนมัติ
            </p>
          )}
        </section>

        {/* Entry Kind Filter */}
        <section>
          <h2 className="text-xs font-semibold text-slate-500 mb-2">หมวดหมู่รายการ</h2>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { key: 'all', label: 'ทั้งหมด' },
                { key: 'audit', label: 'คิว Audit' },
                { key: 'office', label: 'ทำงานบริษัท' },
                { key: 'event', label: 'เหตุการณ์' },
              ] as { key: EntryKind | 'all'; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => onEntryKindFilterChange(opt.key)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  entryKindFilter === opt.key
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Status filter */}
        <section>
          <h2 className="text-xs font-semibold text-slate-500 mb-2">กรองตามสถานะใบงาน</h2>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => onStatusFilterChange('all')}
              className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                statusFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="truncate">ทั้งหมด</span>
              <span
                className={`font-mono tabular-nums ${
                  statusFilter === 'all' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {statusCounts.all}
              </span>
            </button>

            {STATUS_LIST.map((meta) => {
              const active = statusFilter === meta.value;
              return (
                <button
                  key={meta.value}
                  type="button"
                  onClick={() => onStatusFilterChange(meta.value)}
                  className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                    active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <span
                      className={`w-2 h-2 rounded-sm shrink-0 ${meta.dotClass}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{meta.label}</span>
                  </span>
                  <span
                    className={`font-mono tabular-nums ${
                      active
                        ? 'text-slate-300'
                        : meta.value === 'pending_approval' && statusCounts[meta.value] > 0
                        ? 'text-violet-700 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {statusCounts[meta.value]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Auditor filter */}
        <section>
          <label
            htmlFor="sidebar-auditor-filter"
            className="block text-xs font-semibold text-slate-500 mb-2"
          >
            กรองตามผู้ตรวจ / ทีม
          </label>
          <select
            id="sidebar-auditor-filter"
            value={auditorFilter}
            onChange={(e) => onAuditorFilterChange(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900"
          >
            <option value="all">ผู้ตรวจทั้งหมด ({auditors.length} ทีม)</option>
            {auditors.map((auditor) => (
              <option key={auditor} value={auditor}>
                {auditor}
              </option>
            ))}
          </select>
        </section>
      </div>

      {/* User profile footer */}
      <div className="p-4 border-t border-slate-200 shrink-0">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-teal-700 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {user?.displayName || 'ผู้ใช้งาน Google'}
                </p>
                {isAdmin && (
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-label="ผู้ดูแลระบบ" />
                )}
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                {isAdmin ? 'ผู้ดูแลระบบ · ' : ''}
                {user?.email || ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="p-2 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
            title="ออกจากระบบ"
            aria-label="ออกจากระบบ"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block h-screen sticky top-0 shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full shadow-xl">{content}</aside>
        </div>
      )}
    </>
  );
}
