import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { logAction } from '../services/logger';

const router = Router();
const prisma = new PrismaClient();

// 2 доставленных заказа за 60 дней суммарно от 15 000 ₽
function calcAutoResident(orders: { total: number; createdAt: Date; status: string }[]): boolean {
  const cutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
  const recent = orders.filter(o => o.status !== 'cancelled' && new Date(o.createdAt) >= cutoff);
  if (recent.length < 2) return false;
  return recent.reduce((s, o) => s + o.total, 0) >= 15000;
}

// residentOverride: null=auto, 'yes'=force on, 'no'=force off
function effectiveResident(override: string | null, auto: boolean): boolean {
  if (override === 'yes') return true;
  if (override === 'no')  return false;
  return auto;
}

// GET /api/admin/customers
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const { search } = req.query as { search?: string };

  const customers = await prisma.customer.findMany({
    where: search
      ? {
          OR: [
            { name: { contains: search } },
            { email: { contains: search } },
            { telegramUsername: { contains: search } },
          ],
        }
      : undefined,
    include: {
      _count: { select: { orders: true } },
      orders: {
        select: { total: true, createdAt: true, status: true },
        orderBy: { createdAt: 'desc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const overrideMap = await prisma.$queryRaw<{ id: number; residentOverride: string | null }[]>
    `SELECT "id", "residentOverride" FROM "Customer"`;
  const overrideById = new Map(overrideMap.map(r => [r.id, r.residentOverride]));

  const result = customers.map((c) => {
    const totalSpent = c.orders.reduce((sum, o) => sum + o.total, 0);
    const lastOrder  = c.orders[0] ?? null;
    const auto       = calcAutoResident(c.orders);
    const override   = overrideById.get(c.id) ?? null;
    return {
      id: c.id,
      name: c.name,
      email: c.email,
      telegramUsername: c.telegramUsername,
      phone: c.phone,
      blocked: c.blocked,
      loyaltyStatus: c.loyaltyStatus,
      isResident:       effectiveResident(override, auto),
      residentOverride: override,
      autoResident:     auto,
      adminNotes: c.adminNotes,
      createdAt: c.createdAt,
      orderCount: c._count.orders,
      totalSpent,
      lastOrderAt:     lastOrder?.createdAt ?? null,
      lastOrderStatus: lastOrder?.status ?? null,
    };
  });

  res.json(result);
});

// GET /api/admin/customers/:id/orders
router.get('/:id/orders', requireAuth, async (req: Request, res: Response) => {
  const orders = await prisma.order.findMany({
    where: { customerId: Number(req.params.id) },
    include: { items: { include: { lot: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(orders);
});

// PATCH /api/admin/customers/:id
router.patch('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const { blocked, loyaltyStatus, residentOverride, adminNotes } = req.body as {
    blocked?: boolean;
    loyaltyStatus?: string | null;
    residentOverride?: string | null;  // null | 'yes' | 'no'
    adminNotes?: string;
  };

  const allowedTiers = ['welcome', 'loyalty', 'expert', 'premier', null, undefined];
  if (loyaltyStatus !== undefined && !allowedTiers.includes(loyaltyStatus as any)) {
    res.status(400).json({ error: 'Недопустимый уровень лояльности' });
    return;
  }
  const allowedOverrides = [null, undefined, 'yes', 'no'];
  if (residentOverride !== undefined && !allowedOverrides.includes(residentOverride as any)) {
    res.status(400).json({ error: 'Недопустимое значение residentOverride' });
    return;
  }

  const data: any = {};
  if (blocked !== undefined)      data.blocked = blocked;
  if (loyaltyStatus !== undefined) data.loyaltyStatus = loyaltyStatus ?? null;
  if (adminNotes !== undefined)    data.adminNotes = adminNotes;

  const customer = await prisma.customer.update({
    where: { id: Number(req.params.id) },
    data,
  });

  if (residentOverride !== undefined) {
    const val = residentOverride ?? null;
    await prisma.$executeRaw`UPDATE "Customer" SET "residentOverride" = ${val} WHERE "id" = ${Number(req.params.id)}`;
  }

  // Получаем актуальные данные для ответа
  const overrideRow = await prisma.$queryRaw<{ residentOverride: string | null }[]>
    `SELECT "residentOverride" FROM "Customer" WHERE "id" = ${Number(req.params.id)}`;
  const override = overrideRow[0]?.residentOverride ?? null;

  const ordersForCalc = await prisma.order.findMany({
    where: { customerId: Number(req.params.id) },
    select: { total: true, createdAt: true, status: true },
  });
  const auto = calcAutoResident(ordersForCalc);

  if (blocked !== undefined) {
    logAction(req.adminId!, req.adminUsername!, blocked ? 'customer.blocked' : 'customer.unblocked', { customerId: customer.id, name: customer.name });
  }
  if (loyaltyStatus !== undefined) {
    logAction(req.adminId!, req.adminUsername!, 'customer.loyalty_changed', { customerId: customer.id, name: customer.name, loyaltyStatus });
  }
  if (residentOverride !== undefined) {
    logAction(req.adminId!, req.adminUsername!, 'customer.resident_changed', { customerId: customer.id, name: customer.name, residentOverride });
  }
  if (adminNotes !== undefined) {
    logAction(req.adminId!, req.adminUsername!, 'customer.notes_updated', { customerId: customer.id, name: customer.name });
  }

  res.json({
    ...customer,
    isResident:       effectiveResident(override, auto),
    residentOverride: override,
    autoResident:     auto,
  });
});

export default router;
