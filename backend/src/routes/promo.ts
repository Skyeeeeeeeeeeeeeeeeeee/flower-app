import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

// POST /api/promo/check — проверить промокод (публичный)
router.post('/check', async (req: Request, res: Response) => {
  const { code, subtotal } = req.body as { code: string; subtotal: number };
  if (!code?.trim()) { res.status(400).json({ error: 'Введите код' }); return; }

  const promo = await prisma.promoCode.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!promo || !promo.active) {
    res.status(404).json({ error: 'Промокод не найден или недействителен' });
    return;
  }
  if (promo.expiresAt && new Date() > promo.expiresAt) {
    res.status(410).json({ error: 'Срок действия промокода истёк' });
    return;
  }
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
    res.status(410).json({ error: 'Промокод исчерпан' });
    return;
  }

  const discountAmt = promo.type === 'percent'
    ? Math.round((subtotal * promo.discount) / 100)
    : promo.discount;

  res.json({
    code: promo.code,
    type: promo.type,
    discount: promo.discount,
    discountAmount: Math.min(discountAmt, subtotal),
    label: promo.type === 'percent' ? `${promo.discount}%` : `${promo.discount} ₽`,
  });
});

// GET /api/promo — список (только админ)
router.get('/', requireAuth, async (_req, res: Response) => {
  const codes = await prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(codes);
});

// POST /api/promo — создать
router.post('/', requireAuth, async (req: Request, res: Response) => {
  const { code, type, discount, maxUses, expiresAt } = req.body as {
    code: string; type: string; discount: number; maxUses?: number; expiresAt?: string;
  };
  if (!code?.trim() || !discount || discount <= 0) {
    res.status(400).json({ error: 'Код и скидка обязательны' });
    return;
  }
  if (type === 'percent' && discount > 100) {
    res.status(400).json({ error: 'Процент не может быть больше 100' });
    return;
  }
  const existing = await prisma.promoCode.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (existing) { res.status(409).json({ error: 'Такой код уже существует' }); return; }

  const promo = await prisma.promoCode.create({
    data: {
      code: code.trim().toUpperCase(),
      type: type === 'fixed' ? 'fixed' : 'percent',
      discount: Math.round(discount),
      maxUses: maxUses ? Number(maxUses) : null,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    },
  });
  res.status(201).json(promo);
});

// PATCH /api/promo/:id — изменить
router.patch('/:id', requireAuth, async (req: Request, res: Response) => {
  const { active } = req.body as { active: boolean };
  const promo = await prisma.promoCode.update({
    where: { id: Number(req.params.id) },
    data: { active },
  });
  res.json(promo);
});

// DELETE /api/promo/:id
router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  await prisma.promoCode.delete({ where: { id: Number(req.params.id) } });
  res.status(204).end();
});

export { prisma as promoPrisma };
export default router;
