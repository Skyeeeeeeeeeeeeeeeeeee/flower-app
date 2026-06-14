import { useEffect, useState } from 'react';
import { getCustomers, getCustomerOrders, updateCustomer, Customer, Order } from '../api';
import { fmtDate } from '../utils/date';

const TIERS = [
  { key: 'welcome', label: 'Приветственная',         discount: 5,  color: '#6b7280', minSpent: 0 },
  { key: 'loyalty', label: 'Лояльность (7%)',         discount: 7,  color: '#b45309', minSpent: 50000 },
  { key: 'expert',  label: 'Эксперт (10%)',           discount: 10, color: '#7c3aed', minSpent: 100000 },
  { key: 'premier', label: 'Премьер-Привилегия (15%)', discount: 15, color: '#b40000', minSpent: 300000 },
];

const STATUS_LABELS: Record<string, string> = {
  new: 'Новый', processing: 'В работе', delivered: 'Доставлен', cancelled: 'Отменён',
};

function getAutoTier(totalSpent: number) {
  if (totalSpent >= 300000) return TIERS[3];
  if (totalSpent >= 100000) return TIERS[2];
  if (totalSpent >= 50000)  return TIERS[1];
  return TIERS[0];
}

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch]       = useState('');
  const [loading, setLoading]     = useState(true);
  const [selected, setSelected]   = useState<Customer | null>(null);
  const [orders, setOrders]       = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [notes, setNotes]         = useState('');
  const [saving, setSaving]       = useState(false);

  useEffect(() => { load(); }, []);

  async function load(q?: string) {
    setLoading(true);
    try { setCustomers(await getCustomers(q)); } finally { setLoading(false); }
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    load(search.trim() || undefined);
  }

  async function openCustomer(c: Customer) {
    setSelected(c);
    setNotes(c.adminNotes ?? '');
    setOrdersLoading(true);
    try { setOrders(await getCustomerOrders(c.id)); } finally { setOrdersLoading(false); }
  }

  async function patch(id: number, data: Parameters<typeof updateCustomer>[1]) {
    setSaving(true);
    try {
      const updated = await updateCustomer(id, data);
      setCustomers(cs => cs.map(c => c.id === id ? { ...c, ...updated } : c));
      if (selected?.id === id) setSelected(s => s ? { ...s, ...updated } : null);
    } finally { setSaving(false); }
  }

  function getEffectiveTier(c: Customer) {
    const override = TIERS.find(t => t.key === c.loyaltyStatus);
    return override ?? getAutoTier(c.totalSpent);
  }

  return (
    <div style={{ padding: 24, maxWidth: 1100 }}>
      <h1 style={{ marginBottom: 20 }}>Клиенты</h1>

      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Поиск по имени, email, Telegram..."
          style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14 }}
        />
        <button type="submit" style={{ padding: '8px 20px', borderRadius: 8, background: '#1a1a1a', color: '#fff', border: 'none', cursor: 'pointer' }}>
          Найти
        </button>
        {search && (
          <button type="button" onClick={() => { setSearch(''); load(); }}
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', cursor: 'pointer' }}>
            ✕
          </button>
        )}
      </form>

      {loading ? (
        <p>Загрузка...</p>
      ) : customers.length === 0 ? (
        <p style={{ color: '#888' }}>Клиентов нет</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #f0f0f0', textAlign: 'left' }}>
              <th style={th}>Клиент</th>
              <th style={th}>Контакт</th>
              <th style={th}>Заказов</th>
              <th style={th}>Потрачено</th>
              <th style={th}>Последний заказ</th>
              <th style={th}>Статус</th>
              <th style={th}>Действия</th>
            </tr>
          </thead>
          <tbody>
            {customers.map(c => (
              <tr key={c.id} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={td}>
                  <div style={{ fontWeight: 600 }}>{c.name}</div>
                  {c.blocked && <span style={{ fontSize: 11, color: '#b40000', fontWeight: 700 }}>ЗАБЛОКИРОВАН</span>}
                </td>
                <td style={td}>
                  {c.email && <div>{c.email}</div>}
                  {c.telegramUsername && <div style={{ color: '#0088cc' }}>@{c.telegramUsername}</div>}
                </td>
                <td style={{ ...td, textAlign: 'center' }}>{c.orderCount}</td>
                <td style={td}>{c.totalSpent.toLocaleString('ru-RU')} ₽</td>
                <td style={{ ...td, color: '#888', fontSize: 13 }}>
                  {c.lastOrderAt ? fmtDate(c.lastOrderAt) : '—'}
                </td>
                <td style={td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{
                      background: getEffectiveTier(c).color + '22',
                      color: getEffectiveTier(c).color,
                      padding: '3px 10px', borderRadius: 20, fontWeight: 700, fontSize: 12,
                      alignSelf: 'flex-start',
                    }}>
                      {getEffectiveTier(c).label}
                    </span>
                    {c.isResident && (
                      <span style={{
                        background: 'rgba(22,163,74,0.12)', color: '#16a34a',
                        padding: '2px 8px', borderRadius: 20, fontWeight: 700, fontSize: 11,
                        alignSelf: 'flex-start',
                      }}>
                        ★ Резидент{c.residentOverride === 'yes' ? ' ✎' : ''}
                      </span>
                    )}
                  </div>
                </td>
                <td style={td}>
                  <button onClick={() => openCustomer(c)}
                    style={{ padding: '5px 12px', borderRadius: 6, border: '1px solid #ddd', cursor: 'pointer', marginRight: 6, fontSize: 12 }}>
                    Открыть
                  </button>
                  <button
                    onClick={() => patch(c.id, { blocked: !c.blocked })}
                    style={{
                      padding: '5px 12px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12,
                      background: c.blocked ? '#22a06b' : '#b40000', color: '#fff',
                    }}>
                    {c.blocked ? 'Разблок.' : 'Блок.'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Панель клиента */}
      {selected && (
        <div style={{
          position: 'fixed', right: 0, top: 0, bottom: 0, width: Math.min(420, window.innerWidth),
          background: 'var(--surface)', boxShadow: '-4px 0 20px rgba(0,0,0,0.12)',
          overflowY: 'auto', padding: 24, zIndex: 100,
        }}>
          <button onClick={() => setSelected(null)}
            style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>
            ✕
          </button>

          <h2 style={{ marginBottom: 4 }}>{selected.name}</h2>
          {selected.email && <p style={{ color: '#555', marginBottom: 2 }}>{selected.email}</p>}
          {selected.telegramUsername && <p style={{ color: '#0088cc', marginBottom: 8 }}>@{selected.telegramUsername}</p>}
          <p style={{ color: '#888', fontSize: 13 }}>
            Зарегистрирован: {fmtDate(selected.createdAt)}
          </p>

          {/* Блокировка */}
          <div style={{ background: 'var(--bg)', borderRadius: 12, padding: 16, marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600 }}>Статус аккаунта</span>
              <button
                onClick={() => patch(selected.id, { blocked: !selected.blocked })}
                disabled={saving}
                style={{
                  padding: '6px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                  background: selected.blocked ? '#22a06b' : '#b40000', color: '#fff', fontWeight: 600,
                }}>
                {selected.blocked ? 'Разблокировать' : 'Заблокировать'}
              </button>
            </div>
          </div>

          {/* Уровень лояльности */}
          <div style={{ background: 'var(--bg)', borderRadius: 12, padding: 16, marginBottom: 12 }}>
            <p style={{ fontWeight: 600, marginBottom: 4, color: 'var(--text)' }}>Уровень лояльности</p>
            <p style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 12 }}>
              Авто: <strong>{getAutoTier(selected.totalSpent).label}</strong> · {selected.totalSpent.toLocaleString('ru-RU')} ₽
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button disabled={saving} onClick={() => patch(selected.id, { loyaltyStatus: null })}
                style={{
                  padding: '6px 14px', borderRadius: 20, border: '2px solid',
                  borderColor: selected.loyaltyStatus === null ? 'var(--text)' : 'var(--border)',
                  background: selected.loyaltyStatus === null ? 'var(--text)' : 'var(--surface)',
                  color: selected.loyaltyStatus === null ? 'var(--surface)' : 'var(--text)',
                  cursor: 'pointer', fontSize: 12, fontWeight: 600,
                }}>
                Авто
              </button>
              {TIERS.map(t => (
                <button key={t.key} disabled={saving} onClick={() => patch(selected.id, { loyaltyStatus: t.key })}
                  style={{
                    padding: '6px 14px', borderRadius: 20, border: '2px solid',
                    borderColor: selected.loyaltyStatus === t.key ? t.color : 'var(--border)',
                    background: selected.loyaltyStatus === t.key ? t.color : 'var(--surface)',
                    color: selected.loyaltyStatus === t.key ? '#fff' : 'var(--text)',
                    cursor: 'pointer', fontSize: 12, fontWeight: 600,
                  }}>
                  {t.discount}%
                </button>
              ))}
            </div>
          </div>

          {/* Резидент клуба */}
          <div style={{ background: 'var(--bg)', borderRadius: 12, padding: 16, marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <p style={{ fontWeight: 600, color: 'var(--text)' }}>★ Резидент клуба</p>
              <span style={{
                fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 20,
                background: selected.autoResident ? 'rgba(22,163,74,0.12)' : 'var(--border)',
                color: selected.autoResident ? '#16a34a' : 'var(--text-3)',
              }}>
                Авто: {selected.autoResident ? 'соответствует' : 'не соответствует'}
              </span>
            </div>
            <p style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 10 }}>
              2 заказа за 60 дней · сумма от 15 000 ₽
            </p>
            <div style={{ display: 'flex', gap: 6 }}>
              {[
                { val: null,  label: 'Авто',       color: 'var(--text)' },
                { val: 'yes', label: '★ Резидент', color: '#16a34a' },
                { val: 'no',  label: 'Не резидент', color: '#b40000' },
              ].map(opt => {
                const active = selected.residentOverride === opt.val;
                return (
                  <button key={String(opt.val)} disabled={saving}
                    onClick={() => patch(selected.id, { residentOverride: opt.val })}
                    style={{
                      flex: 1, padding: '7px 4px', borderRadius: 10, border: '2px solid',
                      borderColor: active ? opt.color : 'var(--border)',
                      background: active ? opt.color : 'var(--surface)',
                      color: active ? '#fff' : 'var(--text-2)',
                      cursor: 'pointer', fontSize: 12, fontWeight: 600,
                    }}>
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Заметки */}
          <div style={{ background: 'var(--bg)', borderRadius: 12, padding: 16, marginBottom: 16 }}>
            <p style={{ fontWeight: 600, marginBottom: 8 }}>Заметки администратора</p>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Предпочтения клиента, особые пожелания..."
              style={{ width: '100%', minHeight: 80, padding: 10, borderRadius: 8, border: '1px solid #e0e0e0', fontSize: 14, resize: 'vertical', boxSizing: 'border-box' }}
            />
            <button
              onClick={() => patch(selected.id, { adminNotes: notes })}
              disabled={saving}
              style={{ marginTop: 8, padding: '7px 18px', borderRadius: 8, background: '#1a1a1a', color: '#fff', border: 'none', cursor: 'pointer' }}>
              Сохранить
            </button>
          </div>

          {/* Заказы */}
          <p style={{ fontWeight: 600, marginBottom: 10 }}>
            Заказы ({selected.orderCount}) · {selected.totalSpent.toLocaleString('ru-RU')} ₽
          </p>
          {ordersLoading ? (
            <p style={{ color: '#888' }}>Загрузка...</p>
          ) : orders.length === 0 ? (
            <p style={{ color: '#888' }}>Заказов нет</p>
          ) : (
            orders.map(o => (
              <div key={o.id} style={{ background: 'var(--bg)', borderRadius: 12, padding: 14, marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontWeight: 700 }}>Заказ #{o.id}</span>
                  <span style={{ fontSize: 12, background: '#e8f4e8', color: '#22a06b', padding: '2px 8px', borderRadius: 10, fontWeight: 600 }}>
                    {STATUS_LABELS[o.status] ?? o.status}
                  </span>
                </div>
                <p style={{ color: '#888', fontSize: 12, marginBottom: 6 }}>
                  {fmtDate(o.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
                {o.items.map(i => (
                  <div key={i.id} style={{ fontSize: 13, color: '#555' }}>{i.lot?.title} × {i.quantity}</div>
                ))}
                <p style={{ fontWeight: 700, color: '#b40000', marginTop: 6 }}>{o.total.toLocaleString('ru-RU')} ₽</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

const th: React.CSSProperties = { padding: '10px 12px', fontWeight: 700, color: 'var(--text-2)', fontSize: 13 };
const td: React.CSSProperties = { padding: '12px 12px', verticalAlign: 'middle', color: 'var(--text)' };
