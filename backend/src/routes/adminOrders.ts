import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { logAction } from '../services/logger';

const router = Router();
const prisma = new PrismaClient();

router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  const { name, phone, address, comment, items, promoCode, status, customerId,
          courierId, floristId, paymentStatus, paymentMethod, tags } = req.body as {
    name: string; phone: string; address?: string; comment?: string;
    items: { lotId: number; quantity: number }[];
    promoCode?: string; status?: string; customerId?: number;
    courierId?: number; floristId?: number;
    paymentStatus?: string; paymentMethod?: string;
    tags?: string[];
  };

  if (!name || !phone || !items?.length) {
    res.status(400).json({ error: 'name, phone и items обязательны' });
    return;
  }

  const allowed = ['new', 'processing', 'shipping', 'delivered', 'cancelled'];
  const orderStatus = status && allowed.includes(status) ? status : 'new';

  const lots = await prisma.lot.findMany({ where: { id: { in: items.map(i => i.lotId) } } });

  const subtotal = items.reduce((s, item) => {
    const lot = lots.find(l => l.id === item.lotId);
    return s + (lot ? lot.price * item.quantity : 0);
  }, 0);

  let discount = 0;
  let validPromo: string | null = null;
  if (promoCode) {
    const promo = await prisma.promoCode.findUnique({ where: { code: promoCode.toUpperCase() } });
    if (promo && promo.active
        && (!promo.expiresAt || new Date() <= promo.expiresAt)
        && (promo.maxUses === null || promo.usedCount < promo.maxUses)) {
      discount = promo.type === 'percent'
        ? Math.round((subtotal * promo.discount) / 100)
        : promo.discount;
      discount = Math.min(discount, subtotal);
      validPromo = promo.code;
      await prisma.promoCode.update({ where: { id: promo.id }, data: { usedCount: { increment: 1 } } });
    }
  }

  const order = await prisma.order.create({
    data: {
      name, phone,
      address: address || null,
      comment: comment || null,
      status: orderStatus,
      promoCode: validPromo,
      discount,
      total: subtotal - discount,
      updatedAt: new Date().toISOString(),
      customerId: customerId ?? null,
      courierId: courierId ?? null,
      floristId: floristId ?? null,
      paymentStatus: paymentStatus ?? 'unpaid',
      paymentMethod: paymentMethod ?? null,
      tags: JSON.stringify(tags ?? []),
      items: {
        create: items.map(item => {
          const lot = lots.find(l => l.id === item.lotId)!;
          return { lotId: item.lotId, quantity: item.quantity, price: lot.price };
        }),
      },
    },
    include: { items: { include: { lot: true } } },
  });

  logAction(req.adminId!, req.adminUsername!, 'order.created_manually', { orderId: order.id, total: order.total });
  res.status(201).json(order);
});

export default router;
