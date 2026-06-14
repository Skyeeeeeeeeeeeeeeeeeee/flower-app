import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

router.get('/', requireAuth, async (_req, res) => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo  = new Date(Date.now() -  7 * 24 * 60 * 60 * 1000);

  const [
    totals, byStatus, recentOrders,
    customerCount, newCustomers, topLotItems,
    totalViews, weekViews, recentViews, topViewedRaw,
  ] = await Promise.all([
    prisma.order.aggregate({ _count: { id: true }, _sum: { total: true }, _avg: { total: true } }),
    prisma.order.groupBy({ by: ['status'], _count: { id: true } }),
    prisma.order.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: { total: true, createdAt: true, status: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.customer.count(),
    prisma.customer.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.orderItem.groupBy({
      by: ['lotId'], _sum: { quantity: true }, _count: { lotId: true },
      orderBy: { _count: { lotId: 'desc' } }, take: 5,
    }),
    prisma.lotView.count(),
    prisma.lotView.count({ where: { viewedAt: { gte: sevenDaysAgo } } }),
    prisma.lotView.findMany({
      where: { viewedAt: { gte: thirtyDaysAgo } },
      select: { viewedAt: true },
      orderBy: { viewedAt: 'asc' },
    }),
    prisma.lotView.groupBy({
      by: ['lotId'], _count: { lotId: true },
      orderBy: { _count: { lotId: 'desc' } }, take: 8,
    }),
  ]);

  // Заказы и просмотры по дням
  const byDayMap: Record<string, { revenue: number; count: number; views: number }> = {};
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    byDayMap[d.toISOString().slice(0, 10)] = { revenue: 0, count: 0, views: 0 };
  }
  for (const o of recentOrders) {
    const key = new Date(o.createdAt).toISOString().slice(0, 10);
    if (byDayMap[key] && o.status !== 'cancelled') {
      byDayMap[key].revenue += o.total;
      byDayMap[key].count++;
    }
  }
  for (const v of recentViews) {
    const key = new Date(v.viewedAt).toISOString().slice(0, 10);
    if (byDayMap[key]) byDayMap[key].views++;
  }
  const byDay = Object.entries(byDayMap).map(([date, d]) => ({
    date,
    label: new Date(date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
    ...d,
  }));

  // Топ по заказам
  const orderLotIds = topLotItems.map(t => t.lotId);
  const viewLotIds  = topViewedRaw.map(t => t.lotId);
  const allLotIds   = [...new Set([...orderLotIds, ...viewLotIds])];
  const allLots = await prisma.lot.findMany({
    where: { id: { in: allLotIds } },
    select: { id: true, title: true },
  });

  const topLots = topLotItems.map(t => ({
    lotId: t.lotId,
    title: allLots.find(l => l.id === t.lotId)?.title ?? `Товар #${t.lotId}`,
    orders: t._count.lotId,
    views: topViewedRaw.find(v => v.lotId === t.lotId)?._count.lotId ?? 0,
  }));

  const topViewed = topViewedRaw.map(v => ({
    lotId: v.lotId,
    title: allLots.find(l => l.id === v.lotId)?.title ?? `Товар #${v.lotId}`,
    views: v._count.lotId,
    orders: topLotItems.find(t => t.lotId === v.lotId)?._count.lotId ?? 0,
  }));

  const weekOrders = recentOrders.filter(o => new Date(o.createdAt) >= sevenDaysAgo).length;

  res.json({
    totals: {
      orders: totals._count.id,
      revenue: totals._sum.total ?? 0,
      avgOrder: Math.round(totals._avg.total ?? 0),
      customers: customerCount,
      newCustomers,
      weekOrders,
      totalViews,
      weekViews,
    },
    byStatus: byStatus.map(s => ({ status: s.status, count: s._count.id })),
    byDay,
    topLots,
    topViewed,
  });
});

export default router;
