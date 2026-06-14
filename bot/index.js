require('dotenv').config();
const { Telegraf, Markup } = require('telegraf');
const axios = require('axios');

const bot = new Telegraf(process.env.BOT_TOKEN);
const API = process.env.API_URL;

// Корзина пользователей (в памяти)
const carts = {};
const userState = {};

function getCart(userId) {
  if (!carts[userId]) carts[userId] = [];
  return carts[userId];
}

function cartTotal(userId) {
  return getCart(userId).reduce((sum, i) => sum + i.price * i.qty, 0);
}

// ── /start ──
bot.start(async (ctx) => {
  const name = ctx.from.first_name ?? 'Гость';
  const miniappUrl = process.env.MINIAPP_URL;

  const keyboard = miniappUrl
    ? Markup.keyboard([
        [Markup.button.webApp('🌸 Открыть магазин', miniappUrl)],
        ['🌹 Каталог', '🛒 Корзина'],
        ['📦 Мои заказы', '📞 Контакты'],
      ]).resize()
    : Markup.keyboard([
        ['🌹 Каталог', '🛒 Корзина'],
        ['📦 Мои заказы', '📞 Контакты'],
      ]).resize();

  await ctx.reply(
    `🌸 Добро пожаловать в *Цветочный клуб*, ${name}!\n\n` +
    `Здесь вы можете выбрать букет, оформить заказ и получить доставку.\n\n` +
    `Используйте меню ниже 👇`,
    { parse_mode: 'Markdown', ...keyboard }
  );
});

// ── Каталог ──
bot.hears('🌹 Каталог', async (ctx) => {
  await ctx.reply('Выберите категорию:', Markup.inlineKeyboard([
    [Markup.button.callback('Авторские букеты', 'cat_authorbouquet')],
    [Markup.button.callback('Моно и Дуо',       'cat_mono')],
    [Markup.button.callback('Интерьерные',       'cat_interior')],
    [Markup.button.callback('Композиции',        'cat_flowerbags')],
    [Markup.button.callback('Подписка',          'cat_flowersubscription')],
  ]));
});

// ── Категория → товары ──
bot.action(/^cat_(.+)$/, async (ctx) => {
  const category = ctx.match[1];
  await ctx.answerCbQuery();
  try {
    const { data } = await axios.get(`${API}/api/lots?category=${category}`);
    if (!data.length) return ctx.reply('В этой категории пока нет товаров.');

    for (const lot of data.slice(0, 5)) {
      const imgs = JSON.parse(lot.images ?? '[]');
      const imgUrl = imgs[0] ? `${API}${imgs[0]}` : null;
      const text = `*${lot.title}*\n💰 ${lot.price.toLocaleString('ru-RU')} ₽\n${lot.description ?? ''}`;
      const btn  = Markup.inlineKeyboard([
        Markup.button.callback('➕ В корзину', `add_${lot.id}_${lot.price}`),
      ]);

      await ctx.reply(text, { parse_mode: 'Markdown', ...btn });
    }
  } catch {
    ctx.reply('Не удалось загрузить товары. Попробуйте позже.');
  }
});

// ── Добавить в корзину ──
bot.action(/^add_(\d+)_(\d+)$/, async (ctx) => {
  await ctx.answerCbQuery('✅ Добавлено в корзину!');
  const lotId = Number(ctx.match[1]);
  const price = Number(ctx.match[2]);
  const cart  = getCart(ctx.from.id);
  const exist = cart.find(i => i.lotId === lotId);
  if (exist) exist.qty++;
  else cart.push({ lotId, price, qty: 1 });
});

// ── Корзина ──
bot.hears('🛒 Корзина', async (ctx) => {
  const cart = getCart(ctx.from.id);
  if (!cart.length) return ctx.reply('Корзина пуста. Выберите товары в каталоге 🌹');

  let text = '🛒 *Ваша корзина:*\n\n';
  for (const item of cart) {
    text += `• Товар #${item.lotId} × ${item.qty} = ${(item.price * item.qty).toLocaleString('ru-RU')} ₽\n`;
  }
  text += `\n💰 *Итого: ${cartTotal(ctx.from.id).toLocaleString('ru-RU')} ₽*`;

  await ctx.reply(text, {
    parse_mode: 'Markdown',
    ...Markup.inlineKeyboard([
      [Markup.button.callback('✅ Оформить заказ', 'checkout')],
      [Markup.button.callback('🗑 Очистить корзину', 'clear_cart')],
    ]),
  });
});

// ── Очистить корзину ──
bot.action('clear_cart', async (ctx) => {
  carts[ctx.from.id] = [];
  await ctx.answerCbQuery('Корзина очищена');
  await ctx.editMessageText('Корзина очищена 🗑');
});

// ── Оформить заказ ──
bot.action('checkout', async (ctx) => {
  await ctx.answerCbQuery();
  userState[ctx.from.id] = { step: 'name' };
  await ctx.reply('Введите ваше имя:');
});

// ── Сбор данных для заказа ──
bot.on('text', async (ctx) => {
  const userId = ctx.from.id;
  const state  = userState[userId];
  if (!state) return;

  if (state.step === 'name') {
    state.name = ctx.message.text;
    state.step = 'phone';
    return ctx.reply('Введите номер телефона:');
  }

  if (state.step === 'phone') {
    state.phone = ctx.message.text;
    state.step  = 'address';
    return ctx.reply('Введите адрес доставки:');
  }

  if (state.step === 'address') {
    state.address = ctx.message.text;
    delete userState[userId];

    const cart = getCart(userId);
    try {
      const { data } = await axios.post(`${API}/api/orders`, {
        name:    state.name,
        phone:   state.phone,
        address: state.address,
        items:   cart.map(i => ({ lotId: i.lotId, quantity: i.qty })),
      });

      carts[userId] = [];
      await ctx.reply(
        `✅ *Заказ #${data.id} оформлен!*\n\n` +
        `Имя: ${state.name}\nТелефон: ${state.phone}\nАдрес: ${state.address}\n\n` +
        `Мы свяжемся с вами в ближайшее время 🌸`,
        { parse_mode: 'Markdown' }
      );

      // Уведомление администратору
      if (process.env.ADMIN_CHAT_ID) {
        await bot.telegram.sendMessage(
          process.env.ADMIN_CHAT_ID,
          `🔔 *Новый заказ #${data.id}*\n\nИмя: ${state.name}\nТелефон: ${state.phone}\nАдрес: ${state.address}\nСумма: ${cartTotal(userId).toLocaleString('ru-RU')} ₽`,
          { parse_mode: 'Markdown' }
        );
      }
    } catch {
      ctx.reply('Ошибка при оформлении заказа. Попробуйте ещё раз или свяжитесь с нами.');
    }
  }
});

// ── Контакты ──
bot.hears('📞 Контакты', async (ctx) => {
  await ctx.reply(
    `📍 *Цветочный клуб*\n\n` +
    `Адрес: Новосибирск, Красный проспект, 104\n` +
    `Режим работы: 9:00 – 24:00\n` +
    `Телефон: +7 (913) 373-52-33\n` +
    `Email: cvetochniyclub@yandex.com`,
    { parse_mode: 'Markdown' }
  );
});

// ── Мои заказы ──
bot.hears('📦 Мои заказы', async (ctx) => {
  await ctx.reply('Для просмотра заказов войдите в личный кабинет в приложении 📱');
});

bot.catch((err, ctx) => {
  console.error('Ошибка:', err.message);
  ctx?.reply('Что-то пошло не так. Попробуйте ещё раз /start').catch(() => {});
});

bot.launch();
console.log('🤖 Бот запущен');

process.once('SIGINT',  () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
