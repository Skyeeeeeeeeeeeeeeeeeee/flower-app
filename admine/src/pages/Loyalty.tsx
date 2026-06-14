import { useEffect, useState } from 'react';
import { getCustomers, Customer } from '../api';

const TIERS = [
  {
    key: 'welcome', label: 'Приветственная привилегия', discount: 5,
    color: '#6b7280', condition: 'Регистрация в программе лояльности', minSpent: 0,
  },
  {
    key: 'loyalty', label: 'Привилегия «Лояльность»', discount: 7,
    color: '#b45309', condition: 'Общая сумма заказов от 50 000 ₽', minSpent: 50000,
  },
  {
    key: 'expert', label: 'Привилегия «Эксперт»', discount: 10,
    color: '#7c3aed', condition: 'Общая сумма заказов от 100 000 ₽', minSpent: 100000,
  },
  {
    key: 'premier', label: '«Премьер-Привилегия»', discount: 15,
    color: '#b40000', condition: 'Общая сумма заказов от 300 000 ₽', minSpent: 300000,
  },
];

function getAutoTier(totalSpent: number) {
  if (totalSpent >= 300000) return TIERS[3];
  if (totalSpent >= 100000) return TIERS[2];
  if (totalSpent >= 50000)  return TIERS[1];
  return TIERS[0];
}

function getEffectiveTier(c: Customer) {
  const override = TIERS.find(t => t.key === c.loyaltyStatus);
  return override ?? getAutoTier(c.totalSpent);
}

export default function Loyalty() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading]     = useState(true);
  const [filter, setFilter]       = useState<string | null>(null);

  useEffect(() => {
    getCustomers().then(d => { setCustomers(d); setLoading(false); });
  }, []);

  const tierStats = TIERS.map(t => ({
    ...t,
    count: customers.filter(c => getEffectiveTier(c).key === t.key).length,
  }));

  const residentCount = customers.filter(c => c.isResident).length;

  const displayed = filter === 'resident'
    ? customers.filter(c => c.isResident)
    : filter
      ? customers.filter(c => getEffectiveTier(c).key === filter)
      : customers;

  return (
    <div style={{ padding: '28px 32px', maxWidth: 1100 }}>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text)', marginBottom: 6 }}>
          Программа лояльности
        </h1>
        <p style={{ fontSize: 14, color: 'var(--text-2)' }}>
          Скидки начисляются автоматически в зависимости от общей суммы заказов клиента
        </p>
      </div>

      {/* Уровни программы */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginBottom: 24 }}>
        {tierStats.map(t => {
          const active = filter === t.key;
          const isPremier = t.key === 'premier';
          return (
            <div
              key={t.key}
              onClick={() => setFilter(f => f === t.key ? null : t.key)}
              style={{
                background: isPremier ? t.color : 'var(--surface)',
                border: `2px solid ${active ? t.color : isPremier ? t.color : 'var(--border)'}`,
                borderRadius: 'var(--radius)',
                padding: '20px 18px',
                cursor: 'pointer',
                transition: 'box-shadow 0.15s, border-color 0.15s',
                boxShadow: active ? `0 0 0 3px ${t.color}30` : 'var(--shadow-sm)',
              }}
            >
              <div style={{ fontSize: 34, fontWeight: 900, lineHeight: 1, marginBottom: 6, color: isPremier ? '#fff' : t.color }}>
                {t.discount}%
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: isPremier ? '#fff' : 'var(--text)', marginBottom: 6 }}>
                {t.label}
              </div>
              <div style={{ fontSize: 12, color: isPremier ? 'rgba(255,255,255,0.65)' : 'var(--text-2)', marginBottom: 14, lineHeight: 1.4 }}>
                {t.condition}
              </div>
              <div style={{
                display: 'inline-flex', alignItems: 'center',
                background: isPremier ? 'rgba(255,255,255,0.2)' : t.color + '18',
                color: isPremier ? '#fff' : t.color,
                borderRadius: 20, padding: '3px 10px', fontSize: 12, fontWeight: 700,
              }}>
                {t.count} {t.count === 1 ? 'клиент' : t.count < 5 ? 'клиента' : 'клиентов'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Резидентский статус */}
      <div style={{
        background: 'var(--surface)', border: `2px solid ${filter === 'resident' ? '#16a34a' : 'var(--border)'}`,
        borderRadius: 'var(--radius)', padding: '18px 20px', marginBottom: 32,
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        cursor: 'pointer', boxShadow: filter === 'resident' ? '0 0 0 3px #16a34a30' : 'var(--shadow-sm)',
      }}
        onClick={() => setFilter(f => f === 'resident' ? null : 'resident')}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <div style={{ width: 32, height: 32, borderRadius: 10, background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth={2}>
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
              </svg>
            </div>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>Резидентский статус</h2>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-2)', maxWidth: 600 }}>
            Статус присваивается <strong>автоматически</strong> при выполнении условия: <strong>2 заказа за последние 60 дней</strong> на общую сумму от <strong>15 000 ₽</strong>.
            Администратор может назначить или снять статус вручную в карточке клиента.
          </p>
        </div>
        <div style={{
          background: '#f0fdf4', border: '1.5px solid #bbf7d0',
          borderRadius: 12, padding: '12px 20px', textAlign: 'center', flexShrink: 0, marginLeft: 20,
        }}>
          <div style={{ fontSize: 30, fontWeight: 900, color: '#16a34a', lineHeight: 1 }}>{residentCount}</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#16a34a', marginTop: 2 }}>резидентов</div>
        </div>
      </div>

      {/* Таблица клиентов */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
          {filter === 'resident' ? 'Резиденты клуба'
            : filter ? (TIERS.find(t => t.key === filter)?.label ?? 'Клиенты')
            : 'Все клиенты'}
          <span style={{ marginLeft: 8, fontWeight: 400, color: 'var(--text-3)', fontSize: 14 }}>
            ({displayed.length})
          </span>
        </h2>
        {filter && (
          <button
            onClick={() => setFilter(null)}
            style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-2)', fontSize: 12, padding: '5px 14px' }}
          >
            Показать всех
          </button>
        )}
      </div>

      {loading ? (
        <p style={{ color: 'var(--text-3)', padding: 20 }}>Загрузка...</p>
      ) : displayed.length === 0 ? (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '40px 24px', textAlign: 'center', color: 'var(--text-3)' }}>
          Нет клиентов в этом уровне
        </div>
      ) : (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: 'var(--bg)', borderBottom: '1px solid var(--border)' }}>
                <th style={th}>Клиент</th>
                <th style={th}>Заказов</th>
                <th style={{ ...th, textAlign: 'right' }}>Потрачено</th>
                <th style={th}>Уровень лояльности</th>
                <th style={th}>Резидент</th>
                <th style={th}>Скидка</th>
                <th style={{ ...th, textAlign: 'right' }}>До следующего уровня</th>
              </tr>
            </thead>
            <tbody>
              {displayed.map((c, i) => {
                const tier     = getEffectiveTier(c);
                const nextTier = TIERS.find(t => t.minSpent > c.totalSpent);
                const toNext   = nextTier ? nextTier.minSpent - c.totalSpent : null;
                return (
                  <tr key={c.id} style={{ borderBottom: i < displayed.length - 1 ? '1px solid var(--border)' : 'none' }}>
                    <td style={td}>
                      <div style={{ fontWeight: 600 }}>{c.name}</div>
                      {c.telegramUsername && (
                        <div style={{ color: '#0088cc', fontSize: 11 }}>@{c.telegramUsername}</div>
                      )}
                      {c.email && <div style={{ color: 'var(--text-3)', fontSize: 11 }}>{c.email}</div>}
                    </td>
                    <td style={{ ...td, textAlign: 'center', fontWeight: 600 }}>{c.orderCount}</td>
                    <td style={{ ...td, textAlign: 'right', fontWeight: 600 }}>
                      {c.totalSpent.toLocaleString('ru-RU')} ₽
                    </td>
                    <td style={td}>
                      <span style={{
                        background: tier.color + '18', color: tier.color,
                        padding: '3px 10px', borderRadius: 20, fontWeight: 700, fontSize: 11,
                      }}>
                        {tier.label}
                      </span>
                    </td>
                    <td style={td}>
                      {c.isResident ? (
                        <span style={{
                          background: 'rgba(22,163,74,0.12)', color: '#16a34a',
                          padding: '3px 10px', borderRadius: 20, fontWeight: 700, fontSize: 11,
                        }}>
                          ★ Да
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-3)', fontSize: 12 }}>—</span>
                      )}
                    </td>
                    <td style={{ ...td, fontWeight: 800, fontSize: 14, color: tier.color }}>
                      {tier.discount}%
                    </td>
                    <td style={{ ...td, textAlign: 'right' }}>
                      {!toNext ? (
                        <span style={{ color: '#16a34a', fontWeight: 600, fontSize: 12 }}>✓ Максимум</span>
                      ) : (
                        <span style={{ color: 'var(--text-3)', fontSize: 12 }}>
                          ещё {toNext.toLocaleString('ru-RU')} ₽
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const th: React.CSSProperties = {
  padding: '10px 16px', textAlign: 'left', fontWeight: 600,
  fontSize: 11, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.5px',
};
const td: React.CSSProperties = { padding: '13px 16px', verticalAlign: 'middle' };
