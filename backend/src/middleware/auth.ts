import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient();

export interface AuthRequest extends Request {
  adminId?: number;
  adminRole?: string;
  adminUsername?: string;
  adminPermissions?: string[];
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as { id: number };
    const admin = await prisma.admin.findUnique({ where: { id: payload.id } });
    if (!admin || !admin.active) {
      res.status(401).json({ error: 'Доступ запрещён или аккаунт деактивирован' });
      return;
    }
    req.adminId = admin.id;
    req.adminRole = admin.role;
    req.adminUsername = admin.username;
    req.adminPermissions = JSON.parse(admin.permissions || '[]');
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

export function requireSuperAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  const perms = req.adminPermissions ?? [];
  if (!perms.includes('*') && !perms.includes('staff.manage')) {
    res.status(403).json({ error: 'Недостаточно прав' });
    return;
  }
  next();
}

export function requirePermission(perm: string) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const perms = req.adminPermissions ?? [];
    if (perms.includes('*') || perms.includes(perm)) {
      next();
    } else {
      res.status(403).json({ error: 'Недостаточно прав' });
    }
  };
}
