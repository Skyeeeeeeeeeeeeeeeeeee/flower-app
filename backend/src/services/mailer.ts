import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST ?? 'smtp.yandex.ru',
  port: parseInt(process.env.SMTP_PORT ?? '465'),
  secure: (process.env.SMTP_SECURE ?? 'true') !== 'false',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendPasswordResetCode(email: string, name: string, code: string) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log(`\n🔑 [DEV] Код сброса пароля для ${email}: ${code}\n`);
    return;
  }
  await transporter.sendMail({
    from: `"Цветочный клуб" <${process.env.SMTP_USER}>`,
    to: email,
    subject: 'Сброс пароля — Цветочный клуб',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #1a1a1a;">Цветочный клуб</h2>
        <p style="color: #555;">Здравствуйте, ${name}!</p>
        <p style="color: #555;">Вы запросили сброс пароля. Введите код:</p>
        <div style="background: #f9f9f9; border-left: 4px solid #b40000; padding: 20px 28px; margin: 24px 0; border-radius: 4px;">
          <span style="font-size: 36px; font-weight: 700; letter-spacing: 10px; color: #b40000;">${code}</span>
        </div>
        <p style="color: #aaa; font-size: 13px;">Код действителен 10 минут. Если вы не запрашивали сброс — проигнорируйте письмо.</p>
      </div>
    `,
  });
}

export async function sendVerificationCode(email: string, name: string, code: string) {
  // В режиме разработки без настроенной почты — просто выводим в консоль
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log(`\n📧 [DEV] Код подтверждения для ${email}: ${code}\n`);
    return;
  }

  await transporter.sendMail({
    from: `"Цветочный клуб" <${process.env.SMTP_USER}>`,
    to: email,
    subject: 'Код подтверждения — Цветочный клуб',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #1a1a1a; margin-bottom: 8px;">Цветочный клуб</h2>
        <p style="color: #555;">Здравствуйте, ${name}!</p>
        <p style="color: #555;">Для завершения регистрации введите код подтверждения:</p>
        <div style="background: #f9f9f9; border-left: 4px solid #b40000; padding: 20px 28px; margin: 24px 0; border-radius: 4px;">
          <span style="font-size: 36px; font-weight: 700; letter-spacing: 10px; color: #b40000;">${code}</span>
        </div>
        <p style="color: #aaa; font-size: 13px;">Код действителен 10 минут. Если вы не регистрировались — просто проигнорируйте это письмо.</p>
      </div>
    `,
  });
}
