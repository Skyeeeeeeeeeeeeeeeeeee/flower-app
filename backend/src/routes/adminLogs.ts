import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth, requireSuperAdmin } from '../middleware/auth';
import { ACTIONS } from '../services/logger';

const router = Router();
const prisma = new PrismaClient();

router.use(requireAuth, requireSuperAdmin);

// GET /api/admin/logs
router.get('/', async (req, res) => {
  const { page = '1', username, action } = req.query as Record<string, string>;
  const limit = 50;
  const skip = (parseInt(page) - 1) * limit;

  const where: any = {};
  if (username) where.username = username;
  if (action)   where.action = { contains: action };

  const [logs, total, users] = await Promise.all([
    prisma.adminLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
    prisma.adminLog.count({ where }),
    prisma.adminLog.findMany({ distinct: ['username'], select: { username: true }, orderBy: { username: 'asc' } }),
  ]);

  res.json({
    logs: logs.map(l => ({
      ...l,
      details: l.details ? JSON.parse(l.details) : null,
      actionLabel: ACTIONS[l.action] ?? l.action,
    })),
    total,
    pages: Math.ceil(total / limit),
    users: users.map(u => u.username),
  });
});

export default router;
