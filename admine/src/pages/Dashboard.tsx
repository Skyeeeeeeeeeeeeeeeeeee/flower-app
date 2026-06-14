import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getStats, getOrders, Order } from '../api';
import { hourNsk, todayNsk, dateStrNsk, fmtDate, fmtTime } from '../utils/date';

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  new:        { label: 'Новый',     color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
  processing: { label: 'Собранный', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
  shipping:   { label: 'У курьера', color: '#d97706', bg: 'rgba(217,119,6,0.1)'  },
  delivered:  { label: 'Доставлен', color: '#16a34a', bg: 'rgba(22,163,74,0.1)'  },
  cancelled:  { label: 'Отменён',   color: '#9ca3af', bg: 'rgba(156,163,175,0.1)'},
};

function KpiCard({ label, value, sub, icon, color = 'var(--accent)', trend }: {
  label: string; value: string; sub?: string; icon: React.ReactNode; color?: string; trend?: string;
}) {
  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius)',
      padding: '18px 20px',
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      boxShadow: 'var(--shadow-sm)',
      transition: 'box-shadow 0.2s, transform 0.2s',
      position: 'relative',
      overflow: 'hidden',
    }}
    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow)'; (e.currentTarget as HTMLElement).style.transform = 'translateY(-1px)'; }}
    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-sm)'; (e.currentTarget as HTMLElement).style.transform = ''; }}
    >
      {/* Accent bar */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: color, borderRadius: '14px 14px 0 0' }} />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</p>
        <div style={{
          width: 36, height: 36, borderRadius: 10, flexShrink: 0,
          background: color + '15', display: 'flex', alignItems: 'center', justifyContent: 'center', color,
        }}>{icon}</div>
      </div>

      <div>
        <p style={{ fontSize: 28, fontWeight: 800, color: 'var(--text)', lineHeight: 1, letterSpacing: '-0.03em' }}>{value}</p>
        {sub && (
          <p style={{ fontSize: 12, color: trend === 'up' ? '#16a34a' : 'var(--text-3)', marginTop: 5, display: 'flex', alignItems: 'center', gap: 3 }}>
            {trend === 'up' && '↑ '}{sub}
          </p>
        )}
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '18px 20px', height: 116, overflow: 'hidden', position: 'relative' }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: 'var(--border)', borderRadius: '14px 14px 0 0' }} />
      <div style={{ background: 'var(--bg)', borderRadius: 6, height: 10, width: '55%', marginBottom: 16, marginTop: 12 }} />
      <div style={{ background: 'var(--bg)', borderRadius: 6, height: 28, width: '40%' }} />
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats]         = useState<any>(null);
  const [orders, setOrders]       = useState<Order[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const username = localStorage.getItem('username') ?? 'Администратор';

  const hour = hourNsk();
  const greeting = hour < 6 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';
  const greetIcon = hour < 6 ? '🌙' : hour < 12 ? '☀️' : hour < 18 ? '👋' : '🌆';
  const dateStr = fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' });

  useEffect(() => {
    getStats().then(setStats);
    getOrders().then(d => { setAllOrders(d); setOrders(d.slice(0, 8)); });
  }, []);

  const today        = todayNsk();
  const todayOrders  = allOrders.filter(o => dateStrNsk(o.createdAt) === today);
  const todayRevenue = todayOrders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
  const newCount     = allOrders.filter(o => o.status === 'new').length;

  return (
    <div style={{ padding: '28px 32px', maxWidth: 1080 }}>

      {/* ── Greeting ── */}
      <div style={{ marginBottom: 28, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text)', marginBottom: 4, letterSpacing: '-0.03em' }}>
            {greetIcon} {greeting}, {username}!
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-2)', textTransform: 'capitalize', fontWeight: 500 }}>{dateStr}</p>
        </div>
        <button onClick={() => navigate('/orders')} style={{
          background: 'var(--accent)', color: '#fff', borderRadius: 10,
          padding: '9px 18px', fontSize: 13, fontWeight: 700,
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          Календарь заказов
        </button>
      </div>

      {/* ── New orders alert ── */}
      {newCount > 0 && (
        <div onClick={() => navigate('/orders')} style={{
          background: 'linear-gradient(135deg, rgba(37,99,235,0.08) 0%, rgba(37,99,235,0.04) 100%)',
          border: '1px solid rgba(37,99,235,0.18)',
          borderRadius: 'var(--radius)', padding: '13px 18px', marginBottom: 22,
          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          transition: 'background 0.2s',
        }}>
          <span style={{ fontWeight: 600, color: '#2563eb', fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 9 }}>
            <span style={{ width: 28, height: 28, background: '#2563eb', borderRadius: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2}><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/></svg>
            </span>
            {newCount} {newCount === 1 ? 'новый заказ ожидает обработки' : 'новых заказа ожидают обработки'}
          </span>
          <span style={{ color: '#2563eb', fontSize: 12, fontWeight: 700, opacity: 0.8 }}>Открыть →</span>
        </div>
      )}

      {/* ── Today strip ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 18 }}>
        {[
          { label: 'Заказов сегодня', value: String(todayOrders.length), sub: `${todayOrders.filter(o => o.status === 'new').length} ожидают`, color: '#2563eb' },
          { label: 'Выручка сегодня', value: `${todayRevenue.toLocaleString('ru-RU')} ₽`, sub: 'без отменённых', color: '#16a34a' },
        ].map(item => (
          <div key={item.label} style={{
            background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius)', padding: '16px 20px',
            boxShadow: 'var(--shadow-sm)', position: 'relative', overflow: 'hidden',
          }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: item.color, borderRadius: '14px 14px 0 0' }} />
            <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>{item.label}</p>
            <p style={{ fontSize: 30, fontWeight: 800, color: item.color, lineHeight: 1, letterSpacing: '-0.03em' }}>{item.value}</p>
            {todayOrders.length > 0 && <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 5 }}>{item.sub}</p>}
          </div>
        ))}
      </div>

      {/* ── KPI grid ── */}
      {stats ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginBottom: 32 }}>
          <KpiCard label="Всего заказов"     value={String(stats.totals.orders)}                        sub="за всё время"              color="#6366f1"
            icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18M16 10a4 4 0 01-8 0"/></svg>} />
          <KpiCard label="Выручка всего"     value={`${stats.totals.revenue.toLocaleString('ru')} ₽`}  sub="без отменённых"            color="#16a34a"
            icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><circle cx="12" cy="12" r="9"/><path d="M14.31 8l-4.62 8M9.69 8h5.38M8.31 12h7.38"/></svg>} />
          <KpiCard label="Средний чек"       value={`${stats.totals.avgOrder.toLocaleString('ru')} ₽`} sub="на один заказ"             color="#7c3aed"
            icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>} />
          <KpiCard label="Клиентов"          value={String(stats.totals.customers)}                     sub={`+${stats.totals.newCustomers} за 7 дней`} color="#0ea5e9" trend="up"
            icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>} />
          <KpiCard label="Просмотров"        value={stats.totals.totalViews.toLocaleString('ru')}       sub={`+${stats.totals.weekViews} за неделю`}   color="#f59e0b" trend="up"
            icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>} />
          <KpiCard label="Заказов за неделю" value={String(stats.totals.weekOrders)}                    sub="последние 7 дней"          color="#b40000"
            icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>} />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginBottom: 32 }}>
          {[1,2,3,4,5,6].map(i => <SkeletonCard key={i} />)}
        </div>
      )}

      {/* ── Recent orders ── */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>Последние заказы</h2>
          <button onClick={() => navigate('/orders/archive')} style={{
            background: 'transparent', color: 'var(--text-2)', border: '1px solid var(--border)',
            padding: '6px 14px', fontSize: 12, borderRadius: 8,
          }}>
            История →
          </button>
        </div>

        {orders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-3)' }}>
            <svg style={{ marginBottom: 10, opacity: 0.4 }} width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4zM3 6h18"/></svg>
            <p style={{ fontSize: 14 }}>Заказов пока нет</p>
          </div>
        ) : (
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--bg)' }}>
                  <th style={TH}>Заказ</th>
                  <th style={TH}>Клиент</th>
                  <th style={TH}>Состав</th>
                  <th style={TH}>Статус</th>
                  <th style={{ ...TH, textAlign: 'right' }}>Сумма</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o, i) => {
                  const meta = STATUS_META[o.status] ?? STATUS_META.cancelled;
                  return (
                    <tr key={o.id}
                      style={{ borderTop: '1px solid var(--border)', cursor: 'pointer', transition: 'background 0.15s' }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg)')}
                      onMouseLeave={e => (e.currentTarget.style.background = '')}
                      onClick={() => navigate('/orders')}
                    >
                      <td style={TD}>
                        <span style={{ fontWeight: 700, color: 'var(--text)' }}>#{o.id}</span>
                        <div style={{ color: 'var(--text-3)', fontSize: 11, marginTop: 2 }}>
                          {fmtDate(o.createdAt, { day: 'numeric', month: 'short' })}
                          {' · '}{fmtTime(o.createdAt, { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td style={TD}>
                        <span style={{ fontWeight: 600 }}>{o.name}</span>
                        <div style={{ color: 'var(--text-3)', fontSize: 11, marginTop: 2 }}>{o.phone}</div>
                      </td>
                      <td style={{ ...TD, color: 'var(--text-2)', maxWidth: 200 }}>
                        <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {o.items.map(i => i.lot.title).join(', ')}
                        </span>
                      </td>
                      <td style={TD}>
                        <span style={{
                          padding: '3px 10px', borderRadius: 20, fontWeight: 700, fontSize: 11,
                          background: meta.bg, color: meta.color, whiteSpace: 'nowrap',
                        }}>{meta.label}</span>
                      </td>
                      <td style={{ ...TD, textAlign: 'right' }}>
                        <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>
                          {o.total.toLocaleString('ru')} ₽
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const TH: React.CSSProperties = {
  padding: '10px 16px', textAlign: 'left', fontWeight: 700, fontSize: 10.5,
  color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em',
  borderBottom: '1px solid var(--border)',
};
const TD: React.CSSProperties = { padding: '13px 16px', verticalAlign: 'middle' };
