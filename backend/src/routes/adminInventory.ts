import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { logAction } from '../services/logger';

const router = Router();
const prisma = new PrismaClient();

// GET /api/admin/inventory
router.get('/', requireAuth, async (_req, res) => {
  const items = await prisma.inventoryItem.findMany({
    orderBy: { name: 'asc' },
    include: {
      movements: {
        orderBy: { createdAt: 'desc' },
        take: 30,
      },
    },
  });

  // Compute avg daily consumption from last 30 days
  const cutoff = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const enriched = items.map(item => {
    const outs = item.movements.filter(
      m => (m.type === 'out' || m.type === 'writeoff') && new Date(m.createdAt) >= cutoff
    );
    const totalOut = outs.reduce((s, m) => s + m.quantity, 0);
    const avgPerDay = totalOut / 30;
    const daysLeft = avgPerDay > 0 ? Math.floor(item.quantity / avgPerDay) : null;
    return { ...item, avgPerDay: Math.round(avgPerDay * 10) / 10, daysLeft };
  });

  res.json(enriched);
});

// POST /api/admin/inventory
router.post('/', requireAuth, async (req: AuthRequest, res: Response) => {
  const { name, unit = 'шт', quantity = 0, minQuantity = 5, cost } = req.body;
  if (!name) { res.status(400).json({ error: 'name required' }); return; }

  const item = await prisma.inventoryItem.create({
    data: { name, unit, quantity, minQuantity, cost: cost ?? null, updatedAt: new Date().toISOString() },
  });
  logAction(req.adminId!, req.adminUsername!, 'inventory.created', { itemId: item.id, name });
  res.status(201).json({ ...item, avgPerDay: 0, daysLeft: null, movements: [] });
});

// PATCH /api/admin/inventory/:id
router.patch('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  const { name, unit, minQuantity, cost } = req.body;
  const data: any = { updatedAt: new Date().toISOString() };
  if (name        !== undefined) data.name        = name;
  if (unit        !== undefined) data.unit        = unit;
  if (minQuantity !== undefined) data.minQuantity = minQuantity;
  if (cost        !== undefined) data.cost        = cost;

  const item = await prisma.inventoryItem.update({ where: { id }, data });
  res.json(item);
});

// DELETE /api/admin/inventory/:id
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  await prisma.inventoryItem.delete({ where: { id } });
  logAction(req.adminId!, req.adminUsername!, 'inventory.deleted', { itemId: id });
  res.status(204).end();
});

// POST /api/admin/inventory/:id/movement
router.post('/:id/movement', requireAuth, async (req: AuthRequest, res: Response) => {
  const itemId = Number(req.params.id);
  const { type, quantity, reason, orderId } = req.body as {
    type: 'in' | 'out' | 'writeoff' | 'adjust'; quantity: number; reason?: string; orderId?: number;
  };

  if (!['in', 'out', 'writeoff', 'adjust'].includes(type)) {
    res.status(400).json({ error: 'Invalid type' }); return;
  }
  if (!quantity || quantity <= 0) {
    res.status(400).json({ error: 'quantity must be > 0' }); return;
  }

  const item = await prisma.inventoryItem.findUnique({ where: { id: itemId } });
  if (!item) { res.status(404).json({ error: 'Not found' }); return; }

  const delta = type === 'in' ? quantity : type === 'adjust' ? quantity - item.quantity : -quantity;
  const newQty = Math.max(0, item.quantity + delta);

  await prisma.inventoryMovement.create({
    data: {
      itemId, type, quantity, reason: reason ?? null,
      orderId: orderId ?? null,
      adminId: req.adminId!, adminName: req.adminUsername!,
    },
  });

  const updated = await prisma.inventoryItem.update({
    where: { id: itemId },
    data: { quantity: newQty, updatedAt: new Date().toISOString() },
  });

  logAction(req.adminId!, req.adminUsername!, 'inventory.movement', { itemId, type, quantity, newQty });
  res.json(updated);
});

// GET /api/admin/inventory/:id/movements
router.get('/:id/movements', requireAuth, async (req, res) => {
  const itemId = Number(req.params.id);
  const movements = await prisma.inventoryMovement.findMany({
    where: { itemId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json(movements);
});

export default router;
