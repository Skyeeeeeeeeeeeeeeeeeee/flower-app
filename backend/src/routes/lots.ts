import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { logAction } from '../services/logger';

const router = Router();
const prisma = new PrismaClient();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, path.join(__dirname, '../../uploads')),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// GET /api/lots — публичный
router.get('/', async (req: Request, res: Response) => {
  const { category } = req.query;
  const lots = await prisma.lot.findMany({
    where: {
      inStock: true,
      ...(category ? { category: String(category) } : {}),
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(lots.map(parseLot));
});

// GET /api/lots/all — только для админки (все, включая скрытые)
router.get('/all', requireAuth, async (_req, res) => {
  const lots = await prisma.lot.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(lots.map(parseLot));
});

// GET /api/lots/:id
router.get('/:id', async (req: Request, res: Response) => {
  const lot = await prisma.lot.findUnique({ where: { id: Number(req.params.id) } });
  if (!lot) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(parseLot(lot));
});

// POST /api/lots/:id/view — зафиксировать просмотр (публичный)
router.post('/:id/view', async (req: Request, res: Response) => {
  const lotId = Number(req.params.id);
  await prisma.lotView.create({ data: { lotId } }).catch(() => {});
  res.status(204).end();
});

// POST /api/lots — создать товар (админ)
router.post('/', requireAuth, upload.array('images', 10), async (req: AuthRequest, res: Response) => {
  const { title, description, price, category } = req.body as Record<string, string>;
  const files = (req.files as Express.Multer.File[]) ?? [];
  const images = files.map((f) => `/uploads/${f.filename}`);

  const lot = await prisma.lot.create({
    data: {
      title,
      description: description ?? null,
      price: Number(price),
      category,
      images: JSON.stringify(images),
    },
  });
  logAction(req.adminId!, req.adminUsername!, 'lot.created', { lotId: lot.id, title: lot.title });
  res.status(201).json(parseLot(lot));
});

// PUT /api/lots/:id — обновить товар (админ)
router.put('/:id', requireAuth, upload.array('images', 10), async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  const existing = await prisma.lot.findUnique({ where: { id } });
  if (!existing) { res.status(404).json({ error: 'Not found' }); return; }

  const { title, description, price, category, inStock, keepImages } = req.body as Record<string, string>;
  const newFiles = (req.files as Express.Multer.File[]) ?? [];
  const newImages = newFiles.map((f) => `/uploads/${f.filename}`);

  let images: string[];
  if (keepImages) {
    const kept: string[] = JSON.parse(keepImages);
    images = [...kept, ...newImages];
  } else {
    images = newImages;
  }

  const lot = await prisma.lot.update({
    where: { id },
    data: {
      title,
      description: description ?? null,
      price: Number(price),
      category,
      inStock: inStock === 'true',
      images: JSON.stringify(images),
    },
  });
  logAction(req.adminId!, req.adminUsername!, 'lot.updated', { lotId: lot.id, title: lot.title });
  res.json(parseLot(lot));
});

// DELETE /api/lots/:id — удалить товар (админ)
router.delete('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  const lot = await prisma.lot.findUnique({ where: { id } });
  if (!lot) { res.status(404).json({ error: 'Not found' }); return; }

  const images: string[] = JSON.parse(lot.images);
  for (const img of images) {
    const filePath = path.join(__dirname, '../../', img);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  await prisma.lot.delete({ where: { id } });
  logAction(req.adminId!, req.adminUsername!, 'lot.deleted', { lotId: id });
  res.status(204).send();
});

function parseLot(lot: { images: string; [key: string]: unknown }) {
  return { ...lot, images: JSON.parse(lot.images) as string[] };
}

export default router;
