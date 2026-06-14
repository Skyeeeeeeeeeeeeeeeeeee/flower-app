import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

import { PrismaClient } from '@prisma/client';
import authRouter from './routes/auth';
import lotsRouter from './routes/lots';
import ordersRouter from './routes/orders';
import customerRouter from './routes/customer';
import adminCustomersRouter from './routes/adminCustomers';
import adminStaffRouter from './routes/adminStaff';
import statsRouter from './routes/stats';
import promoRouter from './routes/promo';
import adminLogsRouter   from './routes/adminLogs';
import adminOrdersRouter    from './routes/adminOrders';
import adminInventoryRouter from './routes/adminInventory';
import adminReportsRouter   from './routes/adminReports';
import { startBot } from './bot';

const app = express();
const PORT = Number(process.env.PORT ?? 3000);
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/miniapp', express.static(path.join(__dirname, '../public/miniapp')));

app.use('/api/auth',     authRouter);
app.use('/api/lots',     lotsRouter);
app.use('/api/orders',   ordersRouter);
app.use('/api/customer',        customerRouter);
app.use('/api/admin/customers', adminCustomersRouter);
app.use('/api/admin/staff',     adminStaffRouter);
app.use('/api/admin/stats',     statsRouter);
app.use('/api/promo',           promoRouter);
app.use('/api/admin/logs',      adminLogsRouter);
app.use('/api/admin/orders',    adminOrdersRouter);
app.use('/api/admin/inventory', adminInventoryRouter);
app.use('/api/admin/reports',   adminReportsRouter);

app.get('/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
  startBot(prisma);
});
