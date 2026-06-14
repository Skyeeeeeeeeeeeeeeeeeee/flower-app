import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { requireCustomer, CustomerRequest } from '../middleware/customerAuth';
import { sendVerificationCode, sendPasswordResetCode } from '../services/mailer';

const router = Router();
const prisma = new PrismaClient();

function pickCustomer(c: any) {
  return { id: c.id, name: c.name, email: c.email ?? null, telegramUsername: c.telegramUsername ?? null, phone: c.phone ?? null, loyaltyStatus: c.loyaltyStatus ?? null };
}

// POST /api/customer/register — отправить код подтверждения на email
router.post('/register', async (req: Request, res: Response) => {
  const { name, email, password } = req.body as { name: string; email: string; password: string };
  if (!name?.trim() || !email?.trim() || !password) {
    res.status(400).json({ error: 'Имя, email и пароль обязательны' });
    return;
  }
  const normalEmail = email.toLowerCase().trim();
  const existing = await prisma.customer.findUnique({ where: { email: normalEmail } });
  if (existing) {
    res.status(409).json({ error: 'Email уже зарегистрирован' });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  // Удаляем старые незавершённые попытки для этого email
  await prisma.emailVerification.deleteMany({ where: { email: normalEmail } });
  await prisma.emailVerification.create({
    data: { email: normalEmail, name: name.trim(), passwordHash, code, expiresAt },
  });

  try {
    await sendVerificationCode(normalEmail, name.trim(), code);
  } catch (e) {
    console.error('[Mailer]', e);
    res.status(500).json({ error: 'Не удалось отправить письмо. Проверьте email.' });
    return;
  }

  res.json({ sent: true, email: normalEmail });
});

// POST /api/customer/verify-email — подтвердить код и создать аккаунт
router.post('/verify-email', async (req: Request, res: Response) => {
  const { email, code } = req.body as { email: string; code: string };
  if (!email || !code) {
    res.status(400).json({ error: 'email и code обязательны' });
    return;
  }
  const normalEmail = email.toLowerCase().trim();
  const pending = await prisma.emailVerification.findFirst({
    where: { email: normalEmail },
    orderBy: { createdAt: 'desc' },
  });

  if (!pending) {
    res.status(404).json({ error: 'Запрос на регистрацию не найден' });
    return;
  }
  if (new Date() > pending.expiresAt) {
    await prisma.emailVerification.delete({ where: { id: pending.id } });
    res.status(410).json({ error: 'Код устарел. Зарегистрируйтесь снова.' });
    return;
  }
  if (pending.code !== code.trim()) {
    res.status(400).json({ error: 'Неверный код' });
    return;
  }

  // Проверяем, не зарегистрировался ли кто-то с этим email пока ждали
  const alreadyExists = await prisma.customer.findUnique({ where: { email: normalEmail } });
  if (alreadyExists) {
    await prisma.emailVerification.delete({ where: { id: pending.id } });
    res.status(409).json({ error: 'Email уже зарегистрирован' });
    return;
  }

  const customer = await prisma.customer.create({
    data: { name: pending.name, email: normalEmail, passwordHash: pending.passwordHash },
  });
  await prisma.emailVerification.delete({ where: { id: pending.id } });

  const token = jwt.sign({ customerId: customer.id }, process.env.JWT_SECRET!, { expiresIn: '30d' });
  res.status(201).json({ token, customer: { ...pickCustomer(customer), orderCount: 0 } });
});

// POST /api/customer/login — вход по email
router.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body as { email: string; password: string };
  if (!email || !password) {
    res.status(400).json({ error: 'Email и пароль обязательны' });
    return;
  }
  const customer = await prisma.customer.findUnique({ where: { email: email.toLowerCase() } });
  if (!customer?.passwordHash) {
    res.status(401).json({ error: 'Неверный email или пароль' });
    return;
  }
  if (customer.blocked) {
    res.status(403).json({ error: 'Аккаунт заблокирован. Обратитесь в поддержку.' });
    return;
  }
  const valid = await bcrypt.compare(password, customer.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Неверный email или пароль' });
    return;
  }
  const orderCount = await prisma.order.count({ where: { customerId: customer.id } });
  const token = jwt.sign({ customerId: customer.id }, process.env.JWT_SECRET!, { expiresIn: '30d' });
  res.json({ token, customer: { ...pickCustomer(customer), orderCount } });
});

// GET /api/customer/me — профиль
router.get('/me', requireCustomer, async (req: CustomerRequest, res: Response) => {
  const customer = await prisma.customer.findUnique({
    where: { id: req.customerId },
    include: { _count: { select: { orders: true } } },
  });
  if (!customer) { res.status(404).json({ error: 'Not found' }); return; }
  res.json({ ...pickCustomer(customer), orderCount: customer._count.orders });
});

// GET /api/customer/orders — история заказов
router.get('/orders', requireCustomer, async (req: CustomerRequest, res: Response) => {
  const orders = await prisma.order.findMany({
    where: { customerId: req.customerId },
    include: { items: { include: { lot: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(orders);
});

// POST /api/customer/telegram/init — инициализировать вход через Telegram
router.post('/telegram/init', async (_req: Request, res: Response) => {
  const rnd = () => Math.random().toString(36).slice(2).toUpperCase();
  const token = rnd() + rnd();
  await prisma.telegramPending.create({ data: { token } });
  const botName = process.env.TELEGRAM_BOT_NAME ?? 'cvetochniyclub_bot';
  res.json({ token, botUrl: `https://t.me/${botName}?start=${token}` });
});

// GET /api/customer/telegram/status?token=... — статус ожидания
router.get('/telegram/status', async (req: Request, res: Response) => {
  const { token } = req.query as { token: string };
  if (!token) { res.status(400).json({ error: 'token required' }); return; }

  const pending = await prisma.telegramPending.findUnique({ where: { token } });
  if (!pending) { res.status(404).json({ error: 'Not found' }); return; }

  const ageMs = Date.now() - new Date(pending.createdAt).getTime();
  if (ageMs > 10 * 60 * 1000 && !pending.confirmedAt) {
    res.json({ confirmed: false, expired: true });
    return;
  }

  if (pending.confirmedAt && pending.jwt && pending.customerId) {
    const customer = await prisma.customer.findUnique({
      where: { id: pending.customerId },
      include: { _count: { select: { orders: true } } },
    });
    res.json({
      confirmed: true,
      token: pending.jwt,
      customer: { ...pickCustomer(customer!), orderCount: customer!._count.orders },
    });
    return;
  }

  res.json({ confirmed: false });
});

// POST /api/customer/forgot-password
router.post('/forgot-password', async (req: Request, res: Response) => {
  const { email } = req.body as { email: string };
  if (!email) { res.status(400).json({ error: 'Email обязателен' }); return; }
  const normalEmail = email.toLowerCase().trim();
  const customer = await prisma.customer.findUnique({ where: { email: normalEmail } });
  if (!customer?.passwordHash) { res.json({ sent: true }); return; }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await prisma.passwordReset.deleteMany({ where: { email: normalEmail } });
  await prisma.passwordReset.create({ data: { email: normalEmail, code, expiresAt } });
  try {
    await sendPasswordResetCode(normalEmail, customer.name, code);
  } catch (e) {
    console.error('[Mailer]', e);
    res.status(500).json({ error: 'Не удалось отправить письмо' });
    return;
  }
  res.json({ sent: true });
});

// POST /api/customer/reset-password
router.post('/reset-password', async (req: Request, res: Response) => {
  const { email, code, newPassword } = req.body as { email: string; code: string; newPassword: string };
  if (!email || !code || !newPassword) {
    res.status(400).json({ error: 'email, code и newPassword обязательны' });
    return;
  }
  if (newPassword.length < 6) { res.status(400).json({ error: 'Пароль не менее 6 символов' }); return; }
  const normalEmail = email.toLowerCase().trim();
  const reset = await prisma.passwordReset.findFirst({ where: { email: normalEmail }, orderBy: { createdAt: 'desc' } });
  if (!reset) { res.status(404).json({ error: 'Запрос на сброс не найден' }); return; }
  if (new Date() > reset.expiresAt) {
    await prisma.passwordReset.delete({ where: { id: reset.id } });
    res.status(410).json({ error: 'Код устарел. Запросите новый.' });
    return;
  }
  if (reset.code !== code.trim()) { res.status(400).json({ error: 'Неверный код' }); return; }
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.customer.update({ where: { email: normalEmail }, data: { passwordHash } });
  await prisma.passwordReset.delete({ where: { id: reset.id } });
  res.json({ ok: true });
});

export default router;
