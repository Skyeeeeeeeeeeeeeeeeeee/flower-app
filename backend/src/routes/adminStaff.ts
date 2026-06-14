import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { requireAuth, requireSuperAdmin, AuthRequest } from '../middleware/auth';
import { logAction } from '../services/logger';

const router = Router();
const prisma = new PrismaClient();

router.use(requireAuth, requireSuperAdmin);

const ALL_PERMISSIONS = [
  'lots.view', 'lots.edit',
  'orders.view', 'orders.edit',
  'customers.view', 'customers.edit',
  'stats.view', 'logs.view', 'staff.manage',
];

function pickAdmin(a: any) {
  return {
    id: a.id,
    username: a.username,
    role: a.role,
    permissions: JSON.parse(a.permissions || '[]') as string[],
    active: a.active,
  };
}

// GET /api/admin/staff
router.get('/', async (_req, res: Response) => {
  const staff = await prisma.admin.findMany({ orderBy: { id: 'asc' } });
  res.json(staff.map(pickAdmin));
});

// POST /api/admin/staff — создать аккаунт с правами
router.post('/', async (req: AuthRequest, res: Response) => {
  const { username, password, permissions } = req.body as {
    username: string; password: string; permissions?: string[];
  };
  if (!username?.trim() || !password) {
    res.status(400).json({ error: 'username и password обязательны' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Пароль не менее 6 символов' });
    return;
  }
  const existing = await prisma.admin.findUnique({ where: { username: username.trim() } });
  if (existing) {
    res.status(409).json({ error: 'Такой логин уже существует' });
    return;
  }
  const safePerms = (permissions ?? []).filter(p => ALL_PERMISSIONS.includes(p));
  const hashedPassword = await bcrypt.hash(password, 10);
  const admin = await prisma.admin.create({
    data: {
      username: username.trim(),
      password: hashedPassword,
      role: 'admin',
      permissions: JSON.stringify(safePerms),
    },
  });
  logAction(req.adminId!, req.adminUsername!, 'staff.created', { username: admin.username, permissions: safePerms });
  res.status(201).json(pickAdmin(admin));
});

// PATCH /api/admin/staff/:id — изменить права или активность
router.patch('/:id', async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (id === req.adminId) {
    res.status(400).json({ error: 'Нельзя изменить свой собственный аккаунт' });
    return;
  }
  const { active, permissions } = req.body as { active?: boolean; permissions?: string[] };
  const data: any = {};
  if (active !== undefined) data.active = active;
  if (permissions !== undefined) {
    const safePerms = permissions.filter(p => ALL_PERMISSIONS.includes(p));
    data.permissions = JSON.stringify(safePerms);
  }
  const admin = await prisma.admin.update({ where: { id }, data });
  logAction(req.adminId!, req.adminUsername!, 'staff.updated', { targetId: id, active, permissions });
  res.json(pickAdmin(admin));
});

// DELETE /api/admin/staff/:id
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (id === req.adminId) {
    res.status(400).json({ error: 'Нельзя удалить свой аккаунт' });
    return;
  }
  const deleted = await prisma.admin.findUnique({ where: { id } });
  await prisma.admin.delete({ where: { id } });
  logAction(req.adminId!, req.adminUsername!, 'staff.deleted', { username: deleted?.username });
  res.status(204).end();
});

export default router;
