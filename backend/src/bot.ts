import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

export function startBot(prisma: PrismaClient) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    console.log('[Bot] TELEGRAM_BOT_TOKEN не задан — вход через Telegram отключён');
    return;
  }

  // Динамический импорт, чтобы не падало если пакет не установлен
  let TelegramBot: any;
  try {
    TelegramBot = require('node-telegram-bot-api');
  } catch {
    console.log('[Bot] node-telegram-bot-api не установлен');
    return;
  }

  const bot = new TelegramBot(botToken, { polling: true });
  console.log('[Bot] Telegram-бот запущен');

  bot.onText(/\/start (.+)/, async (msg: any, match: any) => {
    const pendingToken: string = match[1].trim();
    const chatId = msg.chat.id;

    const pending = await prisma.telegramPending.findUnique({ where: { token: pendingToken } });
    if (!pending || pending.confirmedAt) {
      bot.sendMessage(chatId, '❌ Код не найден или уже использован. Попробуйте снова в приложении.');
      return;
    }

    const ageMs = Date.now() - new Date(pending.createdAt).getTime();
    if (ageMs > 10 * 60 * 1000) {
      bot.sendMessage(chatId, '⏱ Код устарел (действует 10 минут). Запросите новый в приложении.');
      return;
    }

    const telegramId = String(msg.from.id);
    const name = [msg.from.first_name, msg.from.last_name].filter(Boolean).join(' ') || 'Пользователь';
    const username = msg.from.username ?? null;

    let customer = await prisma.customer.findUnique({ where: { telegramId } });
    if (!customer) {
      customer = await prisma.customer.create({ data: { name, telegramId, telegramUsername: username } });
    } else {
      customer = await prisma.customer.update({
        where: { id: customer.id },
        data: { telegramUsername: username },
      });
    }

    const jwtToken = jwt.sign({ customerId: customer.id }, process.env.JWT_SECRET!, { expiresIn: '30d' });
    await prisma.telegramPending.update({
      where: { token: pendingToken },
      data: { confirmedAt: new Date(), customerId: customer.id, jwt: jwtToken },
    });

    bot.sendMessage(
      chatId,
      `✅ Добро пожаловать в Цветочный клуб, *${name}*!\n\nВернитесь в приложение — оно обновится автоматически.`,
      { parse_mode: 'Markdown' }
    );
  });

  bot.on('message', async (msg: any) => {
    if (!msg.text?.startsWith('/')) {
      bot.sendMessage(msg.chat.id, 'Для входа в приложение нажмите кнопку «Войти через Telegram» в приложении Цветочного клуба.');
    }
  });
}
