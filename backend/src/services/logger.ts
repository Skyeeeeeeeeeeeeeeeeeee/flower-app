import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const ACTIONS: Record<string, string> = {
  'lot.created':            'Добавил товар',
  'lot.updated':            'Обновил товар',
  'lot.deleted':            'Удалил товар',
  'order.status_changed':   'Изменил статус заказа',
  'customer.blocked':       'Заблокировал клиента',
  'customer.unblocked':     'Разблокировал клиента',
  'customer.loyalty_changed': 'Изменил уровень лояльности',
  'customer.notes_updated': 'Обновил заметки клиента',
  'staff.created':          'Создал аккаунт сотрудника',
  'staff.updated':          'Изменил аккаунт сотрудника',
  'staff.deleted':          'Удалил аккаунт сотрудника',
};

export async function logAction(
  adminId: number,
  username: string,
  action: string,
  details?: object
) {
  try {
    await prisma.adminLog.create({
      data: {
        adminId,
        username,
        action,
        details: details ? JSON.stringify(details) : null,
      },
    });
  } catch (e) {
    console.error('[Logger]', e);
  }
}
