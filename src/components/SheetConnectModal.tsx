import { useState } from 'react';
import {
  ArrowRight,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Loader2,
  PlusCircle,
  X,
} from 'lucide-react';
import {
  ColumnMapping,
  RecentSheetEntry,
  SheetConnection,
  SpreadsheetMeta,
} from '../types/audit';
import {
  DEFAULT_HEADERS,
  detectColumnMapping,
  extractSpreadsheetId,
  fetchSheetValues,
  fetchSpreadsheetMeta,
} from '../services/sheets';

interface SheetConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  accessToken: string;
  recentSheets: RecentSheetEntry[];
  onConnected: (connection: SheetConnection, values: string[][]) => void;
  onRequestCreateSheet: (title: string) => void;
  onUnauthorized: () => void;
}

const MAPPING_FIELDS: { key: keyof ColumnMapping; label: string; required?: boolean }[] = [
  { key: 'date', label: 'วันที่ Audit', required: true },
  { key: 'unitName', label: 'ชื่อสาขา / รายการ', required: true },
  { key: 'entryKind', label: 'ประเภทรายการ (Audit/บริษัท/เหตุการณ์)' },
  { key: 'auditType', label: 'ประเภท Audit (New/Old)' },
  { key: 'productCode', label: 'Code สินค้า' },
  { key: 'status', label: 'สถานะใบงาน' },
  { key: 'carStatus', label: 'สถานะจองรถ' },
  { key: 'systemBookingStatus', label: 'สถานะนัดหมายในระบบ' },
  { key: 'jobId', label: 'รหัสใบงาน (Job ID)' },
  { key: 'auditor', label: 'ผู้ตรวจ (Auditor)' },
  { key: 'timeSlot', label: 'เวลา' },
  { key: 'week', label: 'สัปดาห์ (Week)' },
  { key: 'requestedBy', label: 'ผู้ขอจอง' },
  { key: 'approvedBy', label: 'ผู้อนุมัติ' },
  { key: 'notes', label: 'หมายเหตุ' },
  { key: 'updatedAt', label: 'อัปเดตล่าสุด' },
];

export function SheetConnectModal({
  isOpen,
  onClose,
  accessToken,
  recentSheets,
  onConnected,
  onRequestCreateSheet,
  onUnauthorized,
}: SheetConnectModalProps) {
  const [mode, setMode] = useState<'connect' | 'create'>('connect');
  const [urlInput, setUrlInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState('แผนคิว Audit ปี 2027 (AuditQ)');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [meta, setMeta] = useState<SpreadsheetMeta | null>(null);
  const [selectedTabTitle, setSelectedTabTitle] = useState<string>('');
  const [previewValues, setPreviewValues] = useState<string[][] | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);

  if (!isOpen) return null;

  const resetConnectState = () => {
    setMeta(null);
    setSelectedTabTitle('');
    setPreviewValues(null);
    setHeaders([]);
    setMapping(null);
    setError(null);
  };

  const handleLoadMeta = async (rawInput: string, preferredTab?: string) => {
    const spreadsheetId = extractSpreadsheetId(rawInput);
    if (!spreadsheetId) {
      setError('กรุณาวางลิงก์ Google Sheets หรือรหัสไฟล์ (Spreadsheet ID) ให้ถูกต้อง');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const loadedMeta = await fetchSpreadsheetMeta(accessToken, spreadsheetId);
      setMeta(loadedMeta);

      if (loadedMeta.sheets.length === 0) {
        throw new Error('ไม่พบแผ่นงาน (Sheet Tab) ในไฟล์นี้');
      }

      const tab =
        loadedMeta.sheets.find((s) => s.title === preferredTab) || loadedMeta.sheets[0];
      setSelectedTabTitle(tab.title);

      const values = await fetchSheetValues(accessToken, spreadsheetId, tab.title);
      setPreviewValues(values);
      const headerRow = values[0] || [];
      setHeaders(headerRow);
      setMapping(detectColumnMapping(headerRow));
    } catch (err: any) {
      if (err?.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'ไม่สามารถอ่านข้อมูลไฟล์ Google Sheets ได้');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectTab = async (tabTitle: string) => {
    if (!meta) return;
    setSelectedTabTitle(tabTitle);
    setLoading(true);
    setError(null);
    try {
      const values = await fetchSheetValues(accessToken, meta.spreadsheetId, tabTitle);
      setPreviewValues(values);
      const headerRow = values[0] || [];
      setHeaders(headerRow);
      setMapping(detectColumnMapping(headerRow));
    } catch (err: any) {
      if (err?.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'ไม่สามารถอ่านข้อมูลแผ่นงานที่เลือกได้');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmConnect = () => {
    if (!meta || !selectedTabTitle || !mapping) return;
    const tab = meta.sheets.find((s) => s.title === selectedTabTitle);
    if (!tab) return;

    onConnected(
      {
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        spreadsheetUrl: meta.spreadsheetUrl,
        sheetId: tab.sheetId,
        sheetTitle: tab.title,
        headers,
        mapping,
      },
      previewValues || []
    );
    resetConnectState();
    setUrlInput('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-connect-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="sheet-connect-title" className="text-base font-semibold text-slate-900">
              เชื่อมต่อ Google Sheets
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              เชื่อมไฟล์ตารางที่มีอยู่ หรือสร้างสเปรดชีตเทมเพลตปี 2027 ใหม่
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg transition-colors"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode selector */}
        <div className="px-6 pt-4 pb-2">
          <div className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200/80">
            <button
              type="button"
              onClick={() => {
                setMode('connect');
                setError(null);
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                mode === 'connect'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              เชื่อมไฟล์ที่มีอยู่
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError(null);
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                mode === 'create'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              สร้างไฟล์ใหม่ (2027)
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-4 overflow-y-auto thin-scroll flex-1 space-y-5">
          {mode === 'connect' ? (
            <>
              <div>
                <label
                  htmlFor="sheet-url-input"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  ลิงก์ Google Sheets หรือรหัสไฟล์ (Spreadsheet ID)
                </label>
                <div className="flex gap-2">
                  <input
                    id="sheet-url-input"
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleLoadMeta(urlInput);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleLoadMeta(urlInput)}
                    disabled={loading || !urlInput.trim()}
                    className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    ตรวจสอบไฟล์
                  </button>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-800">
                  {error}
                </div>
              )}

              {/* Loaded spreadsheet metadata & column mapping */}
              {meta && mapping && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <FileSpreadsheet className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {meta.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          พบ {meta.sheets.length} แผ่นงาน · ข้อมูล{' '}
                          {Math.max((previewValues?.length || 1) - 1, 0)} แถว
                        </p>
                      </div>
                    </div>
                    <a
                      href={meta.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                    >
                      เปิดไฟล์
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {/* Sheet Tab Selector */}
                  <div>
                    <label
                      htmlFor="sheet-tab-select"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      เลือกแผ่นงาน (Tab)
                    </label>
                    <select
                      id="sheet-tab-select"
                      value={selectedTabTitle}
                      onChange={(e) => handleSelectTab(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                    >
                      {meta.sheets.map((tab) => (
                        <option key={tab.sheetId} value={tab.title}>
                          {tab.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Column mapping */}
                  {headers.length > 0 ? (
                    <div>
                      <p className="text-xs font-medium text-slate-700 mb-2">
                        จับคู่คอลัมน์จากแถวหัวตาราง (ระบบเลือกให้อัตโนมัติ สามารถปรับแก้ได้)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {MAPPING_FIELDS.map((field) => (
                          <div key={field.key} className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={`map-${field.key}`}
                              className="text-xs text-slate-600 truncate"
                            >
                              {field.label}
                              {field.required && <span className="text-rose-600 ml-0.5">*</span>}
                            </label>
                            <select
                              id={`map-${field.key}`}
                              value={mapping[field.key]}
                              onChange={(e) =>
                                setMapping((prev) =>
                                  prev ? { ...prev, [field.key]: Number(e.target.value) } : prev
                                )
                              }
                              className="w-40 px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900"
                            >
                              <option value={-1}>— ไม่ใช้งาน —</option>
                              {headers.map((h, idx) => (
                                <option key={`${idx}-${h}`} value={idx}>
                                  {h || `คอลัมน์ ${idx + 1}`}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      แผ่นงานนี้ยังไม่มีแถวหัวตาราง ระบบแนะนำให้ใช้ปุ่ม “สร้างไฟล์ใหม่ (2027)” เพื่อให้ได้หัวคอลัมน์มาตรฐานครบถ้วน
                    </div>
                  )}
                </div>
              )}

              {/* Recent spreadsheets */}
              {!meta && recentSheets.length > 0 && (
                <div>
                  <h3 className="text-xs font-medium text-slate-500 mb-2">
                    ไฟล์ที่เชื่อมต่อล่าสุด
                  </h3>
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                    {recentSheets.map((item) => (
                      <button
                        key={`${item.spreadsheetId}-${item.sheetTitle}`}
                        type="button"
                        onClick={() => {
                          setUrlInput(item.spreadsheetId);
                          handleLoadMeta(item.spreadsheetId, item.sheetTitle);
                        }}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left bg-white hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileSpreadsheet className="w-4 h-4 text-teal-700 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {item.spreadsheetTitle}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              แผ่นงาน: {item.sheetTitle}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="new-sheet-title"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  ชื่อไฟล์ Google Sheets ใหม่
                </label>
                <input
                  id="new-sheet-title"
                  type="text"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-teal-700"
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-semibold text-slate-900 mb-2">
                  คอลัมน์มาตรฐานที่จะถูกสร้างให้อัตโนมัติ (แผ่นงาน Audit_Queue_2027)
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {DEFAULT_HEADERS.join(' · ')}
                </p>
                <p className="text-xs text-slate-500 mt-3">
                  ไฟล์จะถูกสร้างในบัญชี Google ของคุณ พร้อมล็อกแถวหัวตาราง ตัวกรอง และจัดความกว้างคอลัมน์ให้พร้อมใช้งานทันที
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            ปิด
          </button>
          {mode === 'connect' ? (
            <button
              type="button"
              onClick={handleConfirmConnect}
              disabled={!meta || !selectedTabTitle || !mapping || loading}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              เชื่อมต่อแผ่นงานนี้
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestCreateSheet(newSheetTitle.trim() || 'แผนคิว Audit ปี 2027 (AuditQ)');
              }}
              disabled={!newSheetTitle.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              สร้างสเปรดชีตใหม่
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
