import { useEffect, useState } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { getStats } from '../api';

const STATUS_LABELS: Record<string, string> = {
  new: 'Новые', processing: 'В работе', delivered: 'Доставлены', cancelled: 'Отменёны',
};
const STATUS_COLORS: Record<string, string> = {
  new: '#0088cc', processing: '#f0a500', delivered: '#22a06b', cancelled: '#ccc',
};

function StatCard({ label, value, sub, color = 'var(--text)' }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div style={{
      background: 'var(--surface)', border: '1px solid var(--border)',
      borderRadius: 'var(--radius)', padding: '18px 20px', flex: 1, minWidth: 176,
      boxShadow: 'var(--shadow-sm)', position: 'relative', overflow: 'hidden',
      transition: 'box-shadow 0.2s, transform 0.2s',
    }}
    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow)'; (e.currentTarget as HTMLElement).style.transform = 'translateY(-1px)'; }}
    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-sm)'; (e.currentTarget as HTMLElement).style.transform = ''; }}
    >
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2.5, background: color, opacity: 0.7, borderRadius: '13px 13px 0 0' }} />
      <p style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-2)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</p>
      <p style={{ fontSize: 28, fontWeight: 800, color, margin: 0, letterSpacing: '-0.03em' }}>{value}</p>
      {sub && <p style={{ fontSize: 11.5, color: 'var(--text-3)', marginTop: 5 }}>{sub}</p>}
    </div>
  );
}

export default function Stats() {
  const [data, setData]   = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getStats().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ padding: 28 }}>Загрузка...</div>;
  if (!data)   return <div style={{ padding: 28, color: '#b40000' }}>Ошибка загрузки</div>;

  const { totals, byStatus, byDay, topLots } = data;

  return (
    <div style={{ padding: 28, maxWidth: 1100 }}>
      <h1 style={{ marginBottom: 24, fontSize: 22, fontWeight: 800, letterSpacing: '-0.03em' }}>Статистика</h1>

      {/* ── Карточки ── */}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 32 }}>
        <StatCard label="Всего заказов"     value={String(totals.orders)}                            sub="за всё время" />
        <StatCard label="Выручка"           value={`${totals.revenue.toLocaleString('ru-RU')} ₽`}   sub="без отменённых" color="#b40000" />
        <StatCard label="Средний чек"       value={`${totals.avgOrder.toLocaleString('ru-RU')} ₽`}  sub="на заказ" />
        <StatCard label="Просмотры товаров" value={totals.totalViews.toLocaleString('ru-RU')}        sub={`+${totals.weekViews} за 7 дней`} color="#7c3aed" />
        <StatCard label="Клиентов"          value={String(totals.customers)}                         sub={`+${totals.newCustomers} за 7 дней`} color="#22a06b" />
        <StatCard label="Заказов за неделю" value={String(totals.weekOrders)}                        sub="последние 7 дней" color="#0088cc" />
      </div>

      {/* ── Графики верхний ряд ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, marginBottom: 24 }}>

        {/* Выручка + просмотры по дням */}
        <div style={chartCard}>
          <h3 style={chartTitle}>Выручка и просмотры — 30 дней</h3>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={byDay} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#b40000" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#b40000" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="viewGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#7c3aed" stopOpacity={0.12} />
                  <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={4} />
              <YAxis yAxisId="rev" tick={{ fontSize: 11 }} tickFormatter={v => `${(v/1000).toFixed(0)}к`} />
              <YAxis yAxisId="views" orientation="right" tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(v: any, name: any) =>
                  name === 'revenue' ? [`${Number(v).toLocaleString('ru-RU')} ₽`, 'Выручка'] : [v, 'Просмотры']
                }
              />
              <Legend formatter={(v) => v === 'revenue' ? 'Выручка' : 'Просмотры'} />
              <Area yAxisId="rev"   type="monotone" dataKey="revenue" stroke="#b40000" strokeWidth={2} fill="url(#revGrad)" />
              <Area yAxisId="views" type="monotone" dataKey="views"   stroke="#7c3aed" strokeWidth={2} fill="url(#viewGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Статусы */}
        <div style={chartCard}>
          <h3 style={chartTitle}>Заказы по статусам</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
              <Pie
                data={byStatus.map((s: any) => ({ name: STATUS_LABELS[s.status] ?? s.status, value: s.count }))}
                cx="50%" cy="50%" innerRadius={55} outerRadius={85}
                dataKey="value"
              >
                {byStatus.map((s: any) => (
                  <Cell key={s.status} fill={STATUS_COLORS[s.status] ?? '#ccc'} />
                ))}
              </Pie>
              <Tooltip formatter={(v: any, name: any) => [v, name]} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', marginTop: 8 }}>
            {byStatus.map((s: any) => (
              <span key={s.status} style={{ fontSize: 12, color: 'var(--text-2)' }}>
                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: STATUS_COLORS[s.status] ?? '#ccc', marginRight: 4, verticalAlign: 'middle' }} />
                {STATUS_LABELS[s.status] ?? s.status}: {s.count}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── Нижний ряд ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>

        {/* Кол-во заказов по дням */}
        <div style={chartCard}>
          <h3 style={chartTitle}>Количество заказов — 30 дней</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byDay} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={4} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip formatter={(v: any) => [v, 'Заказов']} />
              <Bar dataKey="count" fill="#475569" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Топ товаров */}
        <div style={chartCard}>
          <h3 style={chartTitle}>Топ-5 товаров по заказам</h3>
          {topLots.length === 0 ? (
            <p style={{ color: 'var(--text-3)', fontSize: 14 }}>Данных пока нет</p>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <BarChart
                  data={topLots.map((l: any) => ({ name: l.title.length > 20 ? l.title.slice(0, 20) + '…' : l.title, count: l.count }))}
                  layout="vertical" margin={{ left: 0, right: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={140} />
                  <Tooltip formatter={(v: any) => [v, 'Заказов']} />
                  <Bar dataKey="count" fill="#b40000" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <div style={{ marginTop: 12 }}>
                {topLots.map((l: any, i: number) => (
                  <div key={l.lotId} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                    <span style={{ color: 'var(--text-2)' }}>{i + 1}. {l.title}</span>
                    <span style={{ fontWeight: 700, color: '#b40000' }}>{l.count} {l.count === 1 ? 'заказ' : l.count < 5 ? 'заказа' : 'заказов'}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {/* ── Просмотры vs Заказы ── */}
      <div style={{ ...chartCard, marginTop: 20 }}>
        <h3 style={chartTitle}>Просмотры vs Заказы — топ товаров</h3>
        {data.topViewed.length === 0 ? (
          <p style={{ color: 'var(--text-3)', fontSize: 14 }}>Просмотров пока нет — они появятся после открытия карточек в приложении</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border)' }}>
                <th style={thStyle}>Товар</th>
                <th style={{ ...thStyle, textAlign: 'right', color: '#7c3aed' }}>Просмотры</th>
                <th style={{ ...thStyle, textAlign: 'right', color: '#b40000' }}>Заказов</th>
                <th style={{ ...thStyle, textAlign: 'right', color: '#22a06b' }}>Конверсия</th>
              </tr>
            </thead>
            <tbody>
              {data.topViewed.map((item: any) => {
                const conv = item.views > 0 ? ((item.orders / item.views) * 100).toFixed(1) : '0.0';
                return (
                  <tr key={item.lotId} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)' }}>{item.title}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: '#7c3aed' }}>{item.views.toLocaleString('ru-RU')}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: '#b40000' }}>{item.orders}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                      <span style={{
                        background: Number(conv) >= 5 ? 'rgba(34,160,107,0.12)' : Number(conv) >= 1 ? 'rgba(245,158,11,0.12)' : 'var(--bg)',
                        color:      Number(conv) >= 5 ? '#22a06b' : Number(conv) >= 1 ? '#f59e0b' : 'var(--text-3)',
                        padding: '3px 10px', borderRadius: 20, fontWeight: 700, fontSize: 12,
                      }}>{conv}%</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const thStyle: React.CSSProperties = { padding: '9px 14px', textAlign: 'left', fontWeight: 700, color: 'var(--text-2)', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.06em' };
const chartCard: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '20px 22px 18px', boxShadow: 'var(--shadow-sm)' };
const chartTitle: React.CSSProperties = { fontSize: 14.5, fontWeight: 700, color: 'var(--text)', marginBottom: 18, letterSpacing: '-0.02em' };
