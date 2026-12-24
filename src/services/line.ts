import { LineNotifyPayload } from '../types/audit';

export interface WorkspaceServerStatus {
  lineConfigured: boolean;
  isAdmin: boolean;
  userEmail: string;
  userName: string;
}

export interface LineSendResult {
  sent: boolean;
  configured: boolean;
  message: string;
}

export async function fetchWorkspaceServerStatus(
  token: string
): Promise<WorkspaceServerStatus | null> {
  try {
    const res = await fetch('/api/workspace/status', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    return (await res.json()) as WorkspaceServerStatus;
  } catch {
    return null;
  }
}

export async function sendLineNotification(
  token: string,
  payload: LineNotifyPayload
): Promise<LineSendResult> {
  try {
    const res = await fetch('/api/line/notify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as Partial<LineSendResult> & { error?: string };
    if (!res.ok) {
      return {
        sent: false,
        configured: data.configured ?? true,
        message: data.message || data.error || 'ส่งแจ้งเตือน LINE ไม่สำเร็จ',
      };
    }
    return {
      sent: Boolean(data.sent),
      configured: Boolean(data.configured),
      message: data.message || 'ส่งแจ้งเตือนลง LINE แล้ว',
    };
  } catch {
    return {
      sent: false,
      configured: false,
      message: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์แจ้งเตือน LINE ได้',
    };
  }
}

export async function sendLineTest(token: string): Promise<LineSendResult> {
  try {
    const res = await fetch('/api/line/test', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = (await res.json()) as Partial<LineSendResult> & { error?: string };
    if (!res.ok) {
      return {
        sent: false,
        configured: data.configured ?? true,
        message: data.message || data.error || 'ส่งข้อความทดสอบ LINE ไม่สำเร็จ',
      };
    }
    return {
      sent: Boolean(data.sent),
      configured: Boolean(data.configured),
      message: data.message || 'ส่งข้อความทดสอบลง LINE สำเร็จ',
    };
  } catch {
    return {
      sent: false,
      configured: false,
      message: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์แจ้งเตือน LINE ได้',
    };
  }
}

/**
 * Formats a shareable plain-text LINE message for quick clipboard copy.
 */
export function formatLineMessageText(payload: LineNotifyPayload): string {
  const lines = [`[AuditQ 2027] ${payload.action}`, `รายการ: ${payload.title}`];
  if (payload.entryKind) lines.push(`ประเภทวัน: ${payload.entryKind}`);
  if (payload.date) lines.push(`วันที่: ${payload.date}${payload.week ? ` (${payload.week})` : ''}`);
  if (payload.auditType) lines.push(`ประเภท Audit: ${payload.auditType}`);
  if (payload.productCode) lines.push(`Code สินค้า: ${payload.productCode}`);
  if (payload.auditor) lines.push(`ผู้ตรวจ/ทีม: ${payload.auditor}`);
  if (payload.jobStatus) lines.push(`สถานะใบงาน: ${payload.jobStatus}`);
  if (payload.carStatus) lines.push(`สถานะจองรถ: ${payload.carStatus}`);
  if (payload.systemBookingStatus) lines.push(`สถานะนัดหมายในระบบ: ${payload.systemBookingStatus}`);
  if (payload.notes) lines.push(`หมายเหตุ: ${payload.notes}`);
  return lines.join('\n');
}
