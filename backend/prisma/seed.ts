import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('admin123', 10);
  await prisma.admin.upsert({
    where: { username: 'admin' },
    update: {},
    create: { username: 'admin', password },
  });

  const lots = [
    { title: 'Авторский букет №1',    description: 'Элегантный авторский букет из премиальных роз', price: 4900, category: 'authorbouquet', images: '[]' },
    { title: 'Моно из пионов',        description: 'Монобукет из свежих пионов',                   price: 3500, category: 'mono',          images: '[]' },
    { title: 'Интерьерная композиция',description: 'Стильная композиция для дома или офиса',       price: 6800, category: 'interior',      images: '[]' },
    { title: 'Свадебный букет',       description: 'Нежный букет невесты из белых роз',            price: 8500, category: 'weddingday',    images: '[]' },
  ];
  for (const lot of lots) {
    await prisma.lot.create({ data: lot });
  }

  console.log('Seed completed. Admin: admin / admin123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
