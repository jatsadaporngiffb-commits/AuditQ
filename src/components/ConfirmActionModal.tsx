import { useEffect, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Copy, MessageSquare, X } from 'lucide-react';
import { PendingConfirmation } from '../types/audit';
import { formatLineMessageText } from '../services/line';

interface ConfirmActionModalProps {
  confirmation: PendingConfirmation | null;
  lineConfigured: boolean;
  onCancel: () => void;
}

export function ConfirmActionModal({
  confirmation,
  lineConfigured,
  onCancel,
}: ConfirmActionModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendLine, setSendLine] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setError(null);
    setCopied(false);
    setSendLine(lineConfigured);
  }, [confirmation, lineConfigured]);

  if (!confirmation) return null;

  const isDanger = confirmation.tone === 'danger';

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await confirmation.onConfirm({
        sendLine: Boolean(confirmation.linePayload && lineConfigured && sendLine),
      });
      onCancel();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถดำเนินการได้ กรุณาลองอีกครั้ง');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLineText = async () => {
    if (!confirmation.linePayload) return;
    try {
      await navigator.clipboard.writeText(formatLineMessageText(confirmation.linePayload));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                isDanger ? 'bg-rose-50 text-rose-700' : 'bg-teal-50 text-teal-700'
              }`}
            >
              {isDanger ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 id="confirm-modal-title" className="text-base font-semibold text-slate-900">
                {confirmation.title}
              </h2>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                {confirmation.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-md transition-colors disabled:opacity-50"
            aria-label="ปิดหน้าต่างยืนยัน"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmation.details.length > 0 && (
          <div className="px-6 pb-4">
            <dl className="rounded-xl border border-slate-200 bg-slate-50/80 divide-y divide-slate-200/70">
              {confirmation.details.map((item, idx) => (
                <div
                  key={`${item.label}-${idx}`}
                  className="px-3.5 py-2 flex items-start justify-between gap-4 text-xs"
                >
                  <dt className="text-slate-500 shrink-0">{item.label}</dt>
                  <dd className="text-slate-900 font-medium text-right break-words">
                    {item.value || '—'}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {/* LINE notification option */}
        {confirmation.linePayload && (
          <div className="px-6 pb-4">
            {lineConfigured ? (
              <label className="flex items-center gap-2.5 p-3 rounded-lg border border-emerald-200 bg-emerald-50/60 text-xs text-emerald-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendLine}
                  onChange={(e) => setSendLine(e.target.checked)}
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                <MessageSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="font-medium">ส่งแจ้งเตือนรายการนี้ลงกลุ่ม LINE อัตโนมัติ</span>
              </label>
            ) : (
              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs text-slate-600">
                <span className="truncate">
                  ยังไม่ได้ตั้งค่าบอท LINE · คัดลอกข้อความส่งเองได้
                </span>
                <button
                  type="button"
                  onClick={handleCopyLineText}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0 font-medium"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-700" />
                      คัดลอกแล้ว
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      คัดลอก
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="px-6 pb-4">
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          </div>
        )}

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
              isDanger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-teal-700 hover:bg-teal-800'
            }`}
          >
            {submitting ? 'กำลังดำเนินการ...' : confirmation.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
