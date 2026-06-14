import { useState } from 'react';
import { getRole, ROLE_INFO } from '../App';

const faqTh: React.CSSProperties = { padding: '8px 12px', textAlign: 'left', fontWeight: 600, fontSize: 12, color: 'var(--text-2)' };
const faqTd: React.CSSProperties = { padding: '8px 12px', borderTop: '1px solid var(--border)', fontSize: 13, color: 'var(--text)' };
const statusRow: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10 };
const badge: React.CSSProperties = { padding: '3px 10px', borderRadius: 20, fontWeight: 700, flexShrink: 0, fontSize: 12 };

type Section = {
  id: string;
  title: string;
  roles: string[];
  articles: { q: string; a: string | React.ReactNode }[];
  contact?: boolean;
};

const SECTIONS: Section[] = [
  {
    id: 'start',
    title: 'Начало работы',
    roles: ['superadmin', 'manager', 'editor', 'operator'],
    articles: [
      {
        q: 'Как войти в систему?',
        a: 'Откройте браузер и перейдите по ссылке, которую вам предоставил главный администратор. Введите логин и пароль. Если забыли пароль — обратитесь к главному администратору.',
      },
      {
        q: 'Что я вижу после входа?',
        a: (
          <div>
            <p style={{ marginBottom: 8, color: 'var(--text)' }}>Набор разделов зависит от вашей роли:</p>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: 'var(--bg)' }}>
                    <th style={faqTh}>Роль</th>
                    <th style={faqTh}>Доступные разделы</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td style={faqTd}>Главный администратор</td><td style={faqTd}>Дашборд, Заказы, Товары, Клиенты, Лояльность, Промокоды, Статистика, Персонал, Логи, Справка</td></tr>
                  <tr><td style={faqTd}>Менеджер</td><td style={faqTd}>Дашборд, Заказы, Клиенты, Справка</td></tr>
                  <tr><td style={faqTd}>Редактор</td><td style={faqTd}>Дашборд, Товары, Справка</td></tr>
                  <tr><td style={faqTd}>Оператор</td><td style={faqTd}>Дашборд, Заказы, Справка</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        ),
      },
      {
        q: 'Как выйти из системы?',
        a: 'Нажмите кнопку «Выйти» в нижней части левого меню. Всегда выходите из системы, если работаете на общем компьютере или планшете.',
      },
      {
        q: 'Как работать с мобильного или планшета?',
        a: 'Административная панель адаптирована для смартфонов и планшетов. На мобильных устройствах используйте кнопку ☰ (гамбургер) в верхнем левом углу для открытия меню. Все разделы полностью работают на iOS и Android.',
      },
    ],
  },
  {
    id: 'orders',
    title: 'Заказы',
    roles: ['superadmin', 'manager', 'operator'],
    articles: [
      {
        q: 'Как узнать о новом заказе?',
        a: 'Система автоматически проверяет наличие новых заказов каждые 30 секунд. При поступлении нового заказа вы услышите звуковой сигнал, увидите всплывающее уведомление в правом верхнем углу, а вкладка браузера начнёт мигать. Чтобы не пропускать заказы — держите вкладку открытой.',
      },
      {
        q: 'Как найти нужный заказ?',
        a: 'Перейдите в «Заказы». Заказы отсортированы от новых к старым. Используйте фильтр по статусу слева, чтобы быстро найти нужные заказы. Каждый заказ содержит: имя и телефон клиента, адрес доставки, состав и сумму.',
      },
      {
        q: 'Как изменить статус заказа?',
        a: (
          <div>
            <p style={{ marginBottom: 10, color: 'var(--text)' }}>Откройте карточку заказа и выберите нужный статус:</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
              <div style={statusRow}>
                <span style={{ ...badge, background: 'rgba(59,130,246,0.15)', color: '#60a5fa' }}>Новый</span>
                <span style={{ color: 'var(--text-2)' }}>заказ поступил, ещё не взят в работу</span>
              </div>
              <div style={statusRow}>
                <span style={{ ...badge, background: 'rgba(245,158,11,0.15)', color: '#fbbf24' }}>В работе</span>
                <span style={{ color: 'var(--text-2)' }}>флорист собирает букет или курьер в пути</span>
              </div>
              <div style={statusRow}>
                <span style={{ ...badge, background: 'rgba(34,197,94,0.15)', color: '#4ade80' }}>Доставлен</span>
                <span style={{ color: 'var(--text-2)' }}>клиент получил заказ</span>
              </div>
              <div style={statusRow}>
                <span style={{ ...badge, background: 'rgba(148,163,184,0.15)', color: '#94a3b8' }}>Отменён</span>
                <span style={{ color: 'var(--text-2)' }}>заказ отменён по любой причине</span>
              </div>
            </div>
          </div>
        ),
      },
      {
        q: 'Что делать с новым заказом?',
        a: '1. Позвоните клиенту для подтверждения. 2. Уточните детали доставки (время, адрес, пожелания). 3. Переведите статус в «В работе». 4. После вручения букета — поставьте «Доставлен».',
      },
      {
        q: 'Клиент хочет отменить заказ — что делать?',
        a: 'Переведите статус в «Отменён». Если оплата уже прошла — свяжитесь с главным администратором для оформления возврата.',
      },
    ],
  },
  {
    id: 'lots',
    title: 'Товары',
    roles: ['superadmin', 'editor'],
    articles: [
      {
        q: 'Как добавить новый товар?',
        a: 'Перейдите в «Товары» → нажмите «+ Добавить товар». Заполните название, описание, цену, выберите категорию, загрузите фотографии и нажмите «Сохранить».',
      },
      {
        q: 'Как изменить цену или описание?',
        a: 'В списке товаров найдите нужный и нажмите «Изменить». Измените нужные поля и нажмите «Сохранить».',
      },
      {
        q: 'Что значит «Нет в наличии»?',
        a: 'Товар с выключённым тумблером «В наличии» не будет отображаться в мобильном приложении у клиентов. Используйте это для временно недоступных позиций вместо удаления — так история заказов сохраняется.',
      },
      {
        q: 'Какой размер фотографий лучше использовать?',
        a: 'Рекомендуется квадратный формат 1:1 (например 1080×1080 пикселей). Можно загрузить несколько фото — первое станет главным в каталоге. Используйте реальные фото — клиенты ожидают именно то, что видят.',
      },
      {
        q: 'Как удалить товар?',
        a: 'В списке товаров нажмите кнопку «Удалить» и подтвердите действие. Удалённый товар нельзя восстановить, история заказов с ним сохраняется.',
      },
    ],
  },
  {
    id: 'customers',
    title: 'Клиенты',
    roles: ['superadmin', 'manager'],
    articles: [
      {
        q: 'Как найти клиента?',
        a: 'Перейдите в «Клиенты». Используйте строку поиска — можно искать по имени, email или Telegram-нику. Нажмите на строку клиента, чтобы открыть его карточку с историей заказов.',
      },
      {
        q: 'Как работает программа лояльности?',
        a: (
          <div>
            <p style={{ marginBottom: 10, color: 'var(--text)' }}>
              Скидка рассчитывается автоматически на основе суммарных трат клиента:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
              <div style={statusRow}>
                <span style={{ ...badge, background: 'rgba(107,114,128,0.15)', color: '#9ca3af' }}>Приветственная</span>
                <span style={{ color: 'var(--text-2)' }}>от 0 ₽ · скидка 5%</span>
              </div>
              <div style={statusRow}>
                <span style={{ ...badge, background: 'rgba(180,87,9,0.15)', color: '#d97706' }}>Лояльность</span>
                <span style={{ color: 'var(--text-2)' }}>от 50 000 ₽ · скидка 7%</span>
              </div>
              <div style={statusRow}>
                <span style={{ ...badge, background: 'rgba(124,58,237,0.15)', color: '#8b5cf6' }}>Эксперт</span>
                <span style={{ color: 'var(--text-2)' }}>от 100 000 ₽ · скидка 10%</span>
              </div>
              <div style={statusRow}>
                <span style={{ ...badge, background: 'rgba(180,0,0,0.15)', color: '#f87171' }}>Премьер</span>
                <span style={{ color: 'var(--text-2)' }}>от 300 000 ₽ · скидка 15%</span>
              </div>
              <div style={statusRow}>
                <span style={{ ...badge, background: 'rgba(234,179,8,0.15)', color: '#eab308' }}>★ Резидент</span>
                <span style={{ color: 'var(--text-2)' }}>особый статус, назначается вручную</span>
              </div>
            </div>
            <p style={{ marginTop: 10, fontSize: 12, color: 'var(--text-3)' }}>
              Уровень рассчитывается автоматически. Можно переопределить вручную в карточке клиента.
              Статус «Резидент» — отдельный и не входит в основную программу лояльности.
            </p>
          </div>
        ),
      },
      {
        q: 'Когда блокировать клиента?',
        a: 'Блокировка запрещает вход в приложение. Используйте только в случае мошенничества, систематических отмен или других нарушений. Клиент может обратиться в поддержку для разблокировки.',
      },
      {
        q: 'Для чего нужны заметки администратора?',
        a: 'Заметки видны только персоналу — клиент их не видит. Записывайте предпочтения, особые пожелания, аллергии или любую полезную информацию для следующего заказа.',
      },
    ],
  },
  {
    id: 'staff',
    title: 'Персонал',
    roles: ['superadmin'],
    articles: [
      {
        q: 'Как создать аккаунт для нового сотрудника?',
        a: 'Перейдите в «Персонал» → выберите роль или настройте права вручную → заполните логин и пароль → нажмите «Создать аккаунт». Передайте логин и пароль сотруднику лично или по защищённому каналу.',
      },
      {
        q: 'Что такое конфиги прав доступа?',
        a: 'В разделе «Персонал» можно выбрать готовый конфиг прав (например, «Менеджер» или «Оператор») или создать свой. Активный конфиг подсвечивается. Кастомные конфиги сохраняются в браузере и доступны при следующих входах.',
      },
      {
        q: 'Сотрудник уволился — что делать?',
        a: 'Найдите его аккаунт в разделе «Персонал» и нажмите «Деактивировать» или «Удалить». Деактивация сохраняет историю действий в логах, удаление убирает аккаунт полностью.',
      },
      {
        q: 'Как сменить пароль сотрудника?',
        a: 'Удалите старый аккаунт и создайте новый с тем же логином и новым паролем.',
      },
    ],
  },
  {
    id: 'contact',
    title: 'Связь',
    roles: ['superadmin', 'manager', 'editor', 'operator'],
    contact: true,
    articles: [],
  },
];

export default function Help() {
  const role = getRole();
  const [activeSection, setActiveSection] = useState('start');
  const [openArticle, setOpenArticle]     = useState<number | null>(null);

  const visibleSections = SECTIONS.filter(s => s.roles.includes(role));
  const current = visibleSections.find(s => s.id === activeSection) ?? visibleSections[0];

  return (
    <div style={{ padding: 28, maxWidth: 900 }}>
      <div style={{ display: 'flex', gap: 28 }}>

        {/* Боковое меню */}
        <div style={{ width: 200, flexShrink: 0 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-3)', letterSpacing: 1, marginBottom: 10 }}>РАЗДЕЛЫ</p>
          {visibleSections.map(s => (
            <button key={s.id} onClick={() => { setActiveSection(s.id); setOpenArticle(null); }}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                width: '100%', textAlign: 'left', padding: '10px 14px', borderRadius: 10,
                border: 'none', cursor: 'pointer', marginBottom: 4,
                background: current?.id === s.id ? 'var(--text)' : 'transparent',
                color: current?.id === s.id ? 'var(--surface)' : 'var(--text-2)',
                fontWeight: current?.id === s.id ? 700 : 400, fontSize: 14,
              }}>
              {s.title}
            </button>
          ))}

          {/* Роль пользователя */}
          <div style={{ marginTop: 24, padding: 14, background: 'var(--bg)', borderRadius: 12, border: '1px solid var(--border)' }}>
            <p style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 6 }}>ВАША РОЛЬ</p>
            <span style={{
              fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 20,
              background: (ROLE_INFO[role]?.color ?? '#999') + '22',
              color: ROLE_INFO[role]?.color ?? '#999',
            }}>
              {ROLE_INFO[role]?.label ?? role}
            </span>
          </div>
        </div>

        {/* Контент */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {current && (
            current.contact ? (
              /* ── Раздел «Связь» ── */
              <>
                <div style={{ marginBottom: 24 }}>
                  <h1 style={{ fontSize: 26, margin: 0, color: 'var(--text)' }}>Связь</h1>
                  <p style={{ color: 'var(--text-3)', marginTop: 6, fontSize: 14 }}>Вопросы и сообщения о багах</p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '20px 24px', display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                    <div style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0, background: 'rgba(0,136,204,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0088cc" strokeWidth={1.8}>
                        <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
                      </svg>
                    </div>
                    <div>
                      <p style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)', marginBottom: 6 }}>Telegram — разработчик</p>
                      <p style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.7, marginBottom: 12 }}>
                        Пишите напрямую разработчику системы — по вопросам работы, доработкам или если нашли баг.
                      </p>
                      <a href="https://t.me/animebit77" target="_blank" rel="noreferrer" style={{
                        display: 'inline-flex', alignItems: 'center', gap: 8,
                        background: '#0088cc', color: '#fff', fontWeight: 700, fontSize: 13,
                        padding: '8px 16px', borderRadius: 10, textDecoration: 'none',
                      }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.12L7.19 13.636l-2.96-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.958.923z"/>
                        </svg>
                        @animebit77
                      </a>
                    </div>
                  </div>

                  <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '20px 24px' }}>
                    <p style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)', marginBottom: 12 }}>Как описать баг?</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {[
                        'Напишите, в каком разделе и что произошло',
                        'Приложите скриншот или запись экрана, если возможно',
                        'Укажите устройство и браузер (например: iPad, Safari)',
                        'Опишите шаги — что делали перед тем, как появилась ошибка',
                      ].map((tip, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: 'var(--text-2)' }}>
                          <span style={{
                            width: 22, height: 22, borderRadius: '50%',
                            background: 'var(--accent-bg)', color: 'var(--accent)',
                            fontWeight: 700, fontSize: 12, flexShrink: 0, marginTop: 1,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                          }}>{i + 1}</span>
                          {tip}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              /* ── Обычный раздел с аккордеоном ── */
              <>
                <div style={{ marginBottom: 24 }}>
                  <h1 style={{ fontSize: 26, margin: 0, color: 'var(--text)' }}>{current.title}</h1>
                  <p style={{ color: 'var(--text-3)', marginTop: 6, fontSize: 14 }}>{current.articles.length} статей</p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {current.articles.map((a, i) => (
                    <div key={i} style={{ border: '1px solid var(--border)', borderRadius: 14, overflow: 'hidden' }}>
                      <button
                        onClick={() => setOpenArticle(openArticle === i ? null : i)}
                        style={{
                          width: '100%', textAlign: 'left', padding: '14px 20px',
                          background: openArticle === i ? 'var(--bg)' : 'var(--surface)',
                          border: 'none', cursor: 'pointer',
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          fontWeight: 600, fontSize: 14, color: 'var(--text)',
                        }}>
                        {a.q}
                        <span style={{ fontSize: 20, color: 'var(--text-3)', marginLeft: 16, flexShrink: 0, fontWeight: 400 }}>
                          {openArticle === i ? '−' : '+'}
                        </span>
                      </button>
                      {openArticle === i && (
                        <div style={{ padding: '4px 20px 18px', background: 'var(--bg)', fontSize: 14, color: 'var(--text-2)', lineHeight: 1.8 }}>
                          {a.a}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
