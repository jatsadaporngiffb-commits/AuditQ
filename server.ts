import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const LINE_PUSH_ENDPOINT = 'https://api.line.me/v2/bot/message/push';
const GOOGLE_USERINFO_ENDPOINT = 'https://www.googleapis.com/oauth2/v3/userinfo';
const DEFAULT_ADMIN_EMAIL = 'jatsadaporngiff.b@gmail.com';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

interface VerifiedUser {
  email: string;
  name: string;
  isAdmin: boolean;
}

interface CacheEntry {
  user: VerifiedUser;
  expiresAt: number;
}

const tokenCache = new Map<string, CacheEntry>();

function getAdminEmailSet(): Set<string> {
  const configured = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (configured.length > 0) {
    return new Set(configured);
  }
  return new Set([DEFAULT_ADMIN_EMAIL.toLowerCase()]);
}

function isLineConfigured(): boolean {
  return Boolean(
    process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim() && process.env.LINE_TARGET_ID?.trim()
  );
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

async function verifyGoogleBearer(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบด้วย Google ก่อนดำเนินการ' });
      return;
    }

    const token = authHeader.slice(7).trim();
    if (!token || token.length < 20 || token.length > 4096) {
      res.status(401).json({ error: 'โทเค็นยืนยันตัวตนไม่ถูกต้อง' });
      return;
    }

    const cached = tokenCache.get(token);
    if (cached && cached.expiresAt > Date.now()) {
      (req as Request & { verifiedUser?: VerifiedUser }).verifiedUser = cached.user;
      next();
      return;
    }

    const googleRes = await fetch(GOOGLE_USERINFO_ENDPOINT, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!googleRes.ok) {
      tokenCache.delete(token);
      res.status(401).json({ error: 'เซสชัน Google หมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่' });
      return;
    }

    const profile = (await googleRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    if (!profile.email) {
      res.status(401).json({ error: 'ไม่พบอีเมลจากบัญชี Google' });
      return;
    }

    const email = profile.email.trim().toLowerCase();
    const adminEmails = getAdminEmailSet();
    const verifiedUser: VerifiedUser = {
      email,
      name: sanitizeText(profile.name, 80) || email,
      isAdmin: adminEmails.has(email),
    };

    // Short 60s cache to minimize external userinfo calls
    if (tokenCache.size > 500) {
      tokenCache.clear();
    }
    tokenCache.set(token, { user: verifiedUser, expiresAt: Date.now() + 60_000 });

    (req as Request & { verifiedUser?: VerifiedUser }).verifiedUser = verifiedUser;
    next();
  } catch {
    res.status(502).json({ error: 'ไม่สามารถตรวจสอบสิทธิ์กับ Google ได้ในขณะนี้' });
  }
}

app.get('/api/workspace/status', verifyGoogleBearer, (req: Request, res: Response) => {
  const verifiedUser = (req as Request & { verifiedUser?: VerifiedUser }).verifiedUser!;
  res.json({
    lineConfigured: isLineConfigured(),
    isAdmin: verifiedUser.isAdmin,
    userEmail: verifiedUser.email,
    userName: verifiedUser.name,
  });
});

async function sendLineTextMessage(text: string): Promise<{ ok: boolean; status: number; detail?: string }> {
  const channelToken = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
  const targetId = process.env.LINE_TARGET_ID?.trim();
  if (!channelToken || !targetId) {
    return { ok: false, status: 503, detail: 'LINE ยังไม่ได้ตั้งค่าใน Secrets' };
  }

  const lineRes = await fetch(LINE_PUSH_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${channelToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: targetId,
      messages: [
        {
          type: 'text',
          text: text.slice(0, 4500),
        },
      ],
    }),
  });

  if (!lineRes.ok) {
    let detail = `LINE API ตอบกลับรหัส ${lineRes.status}`;
    try {
      const errJson = (await lineRes.json()) as { message?: string };
      if (errJson?.message) detail = sanitizeText(errJson.message, 200);
    } catch {
      // keep generic error
    }
    return { ok: false, status: 502, detail };
  }

  return { ok: true, status: 200 };
}

app.post('/api/line/notify', verifyGoogleBearer, async (req: Request, res: Response) => {
  const verifiedUser = (req as Request & { verifiedUser?: VerifiedUser }).verifiedUser!;

  if (!isLineConfigured()) {
    res.json({
      sent: false,
      configured: false,
      message: 'ยังไม่ได้ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN และ LINE_TARGET_ID ใน Settings → Secrets',
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const action = sanitizeText(body.action, 80);
  const title = sanitizeText(body.title, 160);
  const date = sanitizeText(body.date, 40);
  const week = sanitizeText(body.week, 30);
  const entryKind = sanitizeText(body.entryKind, 40);
  const auditType = sanitizeText(body.auditType, 40);
  const productCode = sanitizeText(body.productCode, 60);
  const auditor = sanitizeText(body.auditor, 80);
  const carStatus = sanitizeText(body.carStatus, 50);
  const systemBookingStatus = sanitizeText(body.systemBookingStatus, 50);
  const jobStatus = sanitizeText(body.jobStatus, 60);
  const notes = sanitizeText(body.notes, 300);

  if (!action || !title) {
    res.status(400).json({ error: 'ข้อมูลสำหรับส่งแจ้งเตือน LINE ไม่ครบถ้วน' });
    return;
  }

  const lines: string[] = [
    `[AuditQ 2027] ${action}`,
    `รายการ: ${title}`,
  ];
  if (entryKind) lines.push(`ประเภทวัน: ${entryKind}`);
  if (date) lines.push(`วันที่: ${date}${week ? ` (${week})` : ''}`);
  if (auditType) lines.push(`ประเภท Audit: ${auditType}`);
  if (productCode) lines.push(`Code สินค้า: ${productCode}`);
  if (auditor) lines.push(`ผู้ตรวจ/ทีม: ${auditor}`);
  if (jobStatus) lines.push(`สถานะใบงาน: ${jobStatus}`);
  if (carStatus) lines.push(`สถานะจองรถ: ${carStatus}`);
  if (systemBookingStatus) lines.push(`สถานะนัดหมายในระบบ: ${systemBookingStatus}`);
  if (notes) lines.push(`หมายเหตุ: ${notes}`);
  lines.push(`ดำเนินการโดย: ${verifiedUser.name} (${verifiedUser.email})`);

  const result = await sendLineTextMessage(lines.join('\n'));
  if (!result.ok) {
    res.status(result.status).json({
      sent: false,
      configured: true,
      message: result.detail || 'ส่งแจ้งเตือน LINE ไม่สำเร็จ',
    });
    return;
  }

  res.json({ sent: true, configured: true, message: 'ส่งแจ้งเตือนลง LINE เรียบร้อยแล้ว' });
});

app.post('/api/line/test', verifyGoogleBearer, async (req: Request, res: Response) => {
  const verifiedUser = (req as Request & { verifiedUser?: VerifiedUser }).verifiedUser!;
  if (!isLineConfigured()) {
    res.json({
      sent: false,
      configured: false,
      message: 'ยังไม่ได้ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN และ LINE_TARGET_ID ใน Settings → Secrets',
    });
    return;
  }

  const result = await sendLineTextMessage(
    `[AuditQ 2027] ทดสอบการเชื่อมต่อแจ้งเตือน LINE สำเร็จ\nทดสอบโดย: ${verifiedUser.name} (${verifiedUser.email})`
  );

  if (!result.ok) {
    res.status(result.status).json({
      sent: false,
      configured: true,
      message: result.detail || 'ไม่สามารถส่งข้อความทดสอบลง LINE ได้',
    });
    return;
  }

  res.json({ sent: true, configured: true, message: 'ส่งข้อความทดสอบลง LINE เรียบร้อยแล้ว' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AuditQ 2027 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
