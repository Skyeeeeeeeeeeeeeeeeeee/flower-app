import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

const TZ_OFFSET = 7; // NSK UTC+7

function toNsk(d: Date) {
  return new Date(d.getTime() + TZ_OFFSET * 3600 * 1000);
}
function weekKey(d: Date) {
  const nd = toNsk(d);
  const day = nd.getUTCDay() || 7;
  const mon = new Date(nd);
  mon.setUTCDate(nd.getUTCDate() - day + 1);
  return mon.toISOString().slice(0, 10);
}
function monthKey(d: Date) {
  const nd = toNsk(d);
  return `${nd.getUTCFullYear()}-${String(nd.getUTCMonth() + 1).padStart(2, '0')}`;
}

// GET /api/admin/reports/financial?period=week|month&count=12
router.get('/financial', requireAuth, async (req, res) => {
  const period = (req.query.period as string) || 'week';
  const count  = Math.min(24, Number(req.query.count) || 12);

  const orders = await prisma.order.findMany({
    where: { status: { not: 'cancelled' } },
    select: { createdAt: true, total: true, status: true },
    orderBy: { createdAt: 'asc' },
  });

  const getKey = period === 'week' ? weekKey : monthKey;

  // Build map: key → { revenue, count }
  const map = new Map<string, { revenue: number; count: number }>();
  for (const o of orders) {
    const k = getKey(new Date(o.createdAt));
    const cur = map.get(k) ?? { revenue: 0, count: 0 };
    map.set(k, { revenue: cur.revenue + o.total, count: cur.count + 1 });
  }

  // Generate last N period keys
  const keys: string[] = [];
  const now = toNsk(new Date());
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now);
    if (period === 'week') d.setUTCDate(now.getUTCDate() - i * 7);
    else                   d.setUTCMonth(now.getUTCMonth() - i);
    keys.push(getKey(d));
  }
  const uniqueKeys = [...new Set(keys)];

  const result = uniqueKeys.map(k => ({
    period: k,
    revenue: map.get(k)?.revenue ?? 0,
    orders: map.get(k)?.count ?? 0,
  }));

  // Payment stats
  const paymentStats = await prisma.order.groupBy({
    by: ['paymentStatus'],
    _count: true,
    _sum: { total: true },
  });

  // Method stats
  const methodStats = await prisma.order.groupBy({
    by: ['paymentMethod'],
    _count: true,
    _sum: { total: true },
    where: { paymentMethod: { not: null } },
  });

  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
  const totalOrders  = orders.length;

  // Growth: compare last 2 periods
  const last  = result[result.length - 1]?.revenue ?? 0;
  const prev  = result[result.length - 2]?.revenue ?? 0;
  const growth = prev > 0 ? Math.round(((last - prev) / prev) * 100) : null;

  res.json({ periods: result, paymentStats, methodStats, totalRevenue, totalOrders, growth });
});

export default router;
