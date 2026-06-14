import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const router = Router();
const prisma = new PrismaClient();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { username, password } = req.body as { username: string; password: string };

  if (!username || !password) {
    res.status(400).json({ error: 'username and password required' });
    return;
  }

  const admin = await prisma.admin.findUnique({ where: { username } });
  if (!admin) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  if (!admin.active) {
    res.status(403).json({ error: 'Аккаунт деактивирован' });
    return;
  }

  const valid = await bcrypt.compare(password, admin.password);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = jwt.sign({ id: admin.id }, process.env.JWT_SECRET!, { expiresIn: '7d' });
  const permissions: string[] = JSON.parse(admin.permissions || '[]');
  res.json({ token, role: admin.role, permissions });
});

export default router;
