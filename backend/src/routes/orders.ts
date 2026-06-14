import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { extractCustomer, CustomerRequest } from '../middleware/customerAuth';
import { logAction } from '../services/logger';

const router = Router();
const prisma = new PrismaClient();

// POST /api/orders — создать заказ (публичный, из мобилки)
router.post('/', extractCustomer, async (req: CustomerRequest, res: Response) => {
  const { name, phone, address, comment, items, promoCode } = req.body as {
    name: string;
    phone: string;
    address?: string;
    comment?: string;
    promoCode?: string;
    items: Array<{ lotId: number; quantity: number }>;
  };

  if (!name || !phone || !items?.length) {
    res.status(400).json({ error: 'name, phone and items are required' });
    return;
  }

  const lots = await prisma.lot.findMany({
    where: { id: { in: items.map((i) => i.lotId) } },
  });

  const subtotal = items.reduce((sum, item) => {
    const lot = lots.find((l) => l.id === item.lotId);
    return sum + (lot ? lot.price * item.quantity : 0);
  }, 0);

  let discount = 0;
  let validPromo: string | null = null;
  if (promoCode) {
    const promo = await prisma.promoCode.findUnique({ where: { code: promoCode.toUpperCase() } });
    if (promo && promo.active && (!promo.expiresAt || new Date() <= promo.expiresAt)
        && (promo.maxUses === null || promo.usedCount < promo.maxUses)) {
      discount = promo.type === 'percent'
        ? Math.round((subtotal * promo.discount) / 100)
        : promo.discount;
      discount = Math.min(discount, subtotal);
      validPromo = promo.code;
      await prisma.promoCode.update({ where: { id: promo.id }, data: { usedCount: { increment: 1 } } });
    }
  }
  const total = subtotal - discount;

  const order = await prisma.order.create({
    data: {
      customerId: req.customerId ?? null,
      name,
      phone,
      address: address ?? null,
      comment: comment ?? null,
      promoCode: validPromo,
      discount,
      total,
      items: {
        create: items.map((item) => {
          const lot = lots.find((l) => l.id === item.lotId)!;
          return { lotId: item.lotId, quantity: item.quantity, price: lot.price };
        }),
      },
    },
    include: { items: true },
  });

  res.status(201).json(order);
});

// Enrich orders with courier/florist names
async function enrichOrders(orders: any[]) {
  const staffIds = [...new Set([
    ...orders.map(o => o.courierId).filter(Boolean),
    ...orders.map(o => o.floristId).filter(Boolean),
  ])];
  let staffMap: Record<number, string> = {};
  if (staffIds.length > 0) {
    const staff = await prisma.admin.findMany({ where: { id: { in: staffIds } } });
    staff.forEach(s => { staffMap[s.id] = s.username; });
  }
  return orders.map(o => ({
    ...o,
    tags: JSON.parse(o.tags ?? '[]'),
    courierName: o.courierId ? staffMap[o.courierId] ?? null : null,
    floristName: o.floristId ? staffMap[o.floristId] ?? null : null,
  }));
}

// GET /api/orders — список заказов (только админ)
router.get('/', requireAuth, async (_req, res) => {
  const orders = await prisma.order.findMany({
    include: { items: { include: { lot: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(await enrichOrders(orders));
});

// PATCH /api/orders/:id/status — сменить статус и доп. поля
router.patch('/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
  const { status, courierId, floristId, paymentStatus, paymentMethod, tags } = req.body as {
    status?: string; courierId?: number | null; floristId?: number | null;
    paymentStatus?: string; paymentMethod?: string | null; tags?: string[];
  };

  const allowedStatus = ['new', 'processing', 'shipping', 'delivered', 'cancelled'];
  if (status && !allowedStatus.includes(status)) {
    res.status(400).json({ error: 'Invalid status' }); return;
  }

  const data: any = { updatedAt: new Date().toISOString() };
  if (status        !== undefined) data.status        = status;
  if (courierId     !== undefined) data.courierId     = courierId;
  if (floristId     !== undefined) data.floristId     = floristId;
  if (paymentStatus !== undefined) data.paymentStatus = paymentStatus;
  if (paymentMethod !== undefined) data.paymentMethod = paymentMethod;
  if (tags          !== undefined) data.tags          = JSON.stringify(tags);

  const order = await prisma.order.update({
    where: { id: Number(req.params.id) },
    data,
    include: { items: { include: { lot: true } } },
  });

  if (status) logAction(req.adminId!, req.adminUsername!, 'order.status_changed', { orderId: order.id, status });
  const [enriched] = await enrichOrders([order]);
  res.json(enriched);
});

export default router;
