import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { getFinancialReport } from '../api';

type Period = 'week' | 'month';

function fmt(dateStr: string, period: Period): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (period === 'month') {
    return new Date(y, m - 1).toLocaleDateString('ru-RU', { month: 'short', year: '2-digit' });
  }
  return new Date(y, m - 1, d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

const PAYMENT_LABELS: Record<string, string>  = { unpaid: 'Не оплачен', paid: 'Оплачен', partial: 'Частично', '': 'Не указан' };
const PAYMENT_COLORS: Record<string, string>  = { unpaid: '#9ca3af', paid: '#16a34a', partial: '#f59e0b' };
const METHOD_LABELS: Record<string, string>   = { cash: 'Наличные', card: 'Карта', online: 'Онлайн' };
const METHOD_COLORS: Record<string, string>   = { cash: '#16a34a', card: '#2563eb', online: '#7c3aed' };

export default function Reports() {
  const [period, setPeriod]   = useState<Period>('week');
  const [count, setCount]     = useState(12);
  const [data, setData]       = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getFinancialReport(period, count).then(setData).finally(() => setLoading(false));
  }, [period, count]);

  const maxRevenue = data ? Math.max(...data.periods.map((p: any) => p.revenue), 1) : 1;

  return (
    <div style={{ padding: 28, maxWidth: 1100 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.03em' }}>Финансовый отчёт</h1>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div style={{ display: 'flex', background: 'var(--bg)', borderRadius: 10, padding: 3, gap: 2, border: '1px solid var(--border)' }}>
            {(['week', 'month'] as Period[]).map(p => (
              <button key={p} onClick={() => setPeriod(p)} style={{
                padding: '6px 16px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                background: period === p ? 'var(--surface)' : 'transparent',
                color: period === p ? 'var(--text)' : 'var(--text-2)',
                border: period === p ? '1px solid var(--border)' : 'none',
                boxShadow: period === p ? 'var(--shadow-xs)' : 'none',
              }}>{p === 'week' ? 'Недели' : 'Месяцы'}</button>
            ))}
          </div>
          <select value={count} onChange={e => setCount(Number(e.target.value))}
            style={{ padding: '7px 10px', borderRadius: 9, fontSize: 12, width: 'auto' }}>
            <option value={8}>8 {period === 'week' ? 'недель' : 'месяцев'}</option>
            <option value={12}>12</option>
            <option value={16}>16</option>
            <option value={24}>24</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div style={{ color: 'var(--text-2)', padding: '40px 0', textAlign: 'center' }}>Загрузка...</div>
      ) : !data ? (
        <div style={{ color: '#b40000' }}>Ошибка загрузки</div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginBottom: 24 }}>
            {[
              { label: 'Выручка всего', value: `${data.totalRevenue.toLocaleString('ru-RU')} ₽`, color: '#16a34a' },
              { label: 'Заказов всего', value: String(data.totalOrders), color: '#2563eb' },
              { label: 'Средний чек',   value: data.totalOrders ? `${Math.round(data.totalRevenue / data.totalOrders).toLocaleString('ru-RU')} ₽` : '—', color: '#7c3aed' },
              { label: data.growth !== null ? (data.growth >= 0 ? '↑ Рост vs прошлый период' : '↓ Падение vs прошлый') : 'Изменение',
                value: data.growth !== null ? `${data.growth > 0 ? '+' : ''}${data.growth}%` : '—',
                color: data.growth === null ? 'var(--text)' : data.growth >= 0 ? '#16a34a' : '#dc2626' },
            ].map(k => (
              <div key={k.label} style={{
                background: 'var(--surface)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius)', padding: '16px 18px',
                boxShadow: 'var(--shadow-sm)', position: 'relative', overflow: 'hidden',
              }}>
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: k.color, opacity: 0.7, borderRadius: '13px 13px 0 0' }} />
                <p style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>{k.label}</p>
                <p style={{ fontSize: 26, fontWeight: 800, color: k.color, letterSpacing: '-0.03em' }}>{k.value}</p>
              </div>
            ))}
          </div>

          {/* Revenue chart */}
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '20px 20px 12px', boxShadow: 'var(--shadow-sm)', marginBottom: 20 }}>
            <h3 style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text)', marginBottom: 18, letterSpacing: '-0.02em' }}>
              Выручка по {period === 'week' ? 'неделям' : 'месяцам'}
            </h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.periods} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barSize={period === 'week' ? 28 : 36}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="period" tickFormatter={d => fmt(d, period)} tick={{ fontSize: 11, fill: 'var(--text-2)' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={v => v >= 1000 ? `${Math.round(v/1000)}k` : String(v)} tick={{ fontSize: 11, fill: 'var(--text-2)' }} axisLine={false} tickLine={false} width={48} />
                <Tooltip
                  formatter={(v: any) => [`${Number(v).toLocaleString('ru-RU')} ₽`, 'Выручка']}
                  labelFormatter={l => fmt(String(l), period)}
                  contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12 }}
                />
                <Bar dataKey="revenue" radius={[6,6,0,0]}>
                  {data.periods.map((p: any, i: number) => (
                    <Cell key={i} fill={p.revenue === maxRevenue ? '#b40000' : '#e5e7eb'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>

            {/* Orders count mini bar */}
            <div style={{ marginTop: 8, borderTop: '1px solid var(--border-2)', paddingTop: 12 }}>
              <p style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Количество заказов</p>
              <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 40 }}>
                {data.periods.map((p: any, i: number) => {
                  const maxO = Math.max(...data.periods.map((x: any) => x.orders), 1);
                  const h = Math.max(4, (p.orders / maxO) * 36);
                  return (
                    <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                      <span style={{ fontSize: 10, color: 'var(--text-2)', fontWeight: 600 }}>{p.orders || ''}</span>
                      <div style={{ width: '100%', height: h, background: '#2563eb20', borderRadius: '3px 3px 0 0', minHeight: 4 }} />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Payment stats */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

            {/* Payment status */}
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '18px 20px', boxShadow: 'var(--shadow-sm)' }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, letterSpacing: '-0.02em' }}>Статусы оплаты</h3>
              {data.paymentStats.length === 0 ? (
                <p style={{ color: 'var(--text-3)', fontSize: 13 }}>Нет данных</p>
              ) : data.paymentStats.map((s: any) => {
                const key = s.paymentStatus ?? '';
                const total = data.paymentStats.reduce((a: number, x: any) => a + (x._sum?.total ?? 0), 0);
                const pct = total > 0 ? Math.round(((s._sum?.total ?? 0) / total) * 100) : 0;
                return (
                  <div key={key} style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: PAYMENT_COLORS[key] ?? 'var(--text-2)' }}>
                        {PAYMENT_LABELS[key] ?? key} · {s._count} зак.
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 700 }}>{(s._sum?.total ?? 0).toLocaleString('ru-RU')} ₽</span>
                    </div>
                    <div style={{ height: 6, background: 'var(--bg)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: PAYMENT_COLORS[key] ?? '#ccc', borderRadius: 3, transition: 'width 0.5s ease' }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Payment method */}
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '18px 20px', boxShadow: 'var(--shadow-sm)' }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 16, letterSpacing: '-0.02em' }}>Способы оплаты</h3>
              {data.methodStats.length === 0 ? (
                <p style={{ color: 'var(--text-3)', fontSize: 13 }}>Данных пока нет. Отмечайте способ оплаты в заказах.</p>
              ) : data.methodStats.map((s: any) => {
                const key = s.paymentMethod ?? '';
                const total = data.methodStats.reduce((a: number, x: any) => a + (x._sum?.total ?? 0), 0);
                const pct = total > 0 ? Math.round(((s._sum?.total ?? 0) / total) * 100) : 0;
                return (
                  <div key={key} style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: METHOD_COLORS[key] ?? 'var(--text-2)' }}>
                        {METHOD_LABELS[key] ?? key} · {pct}%
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 700 }}>{(s._sum?.total ?? 0).toLocaleString('ru-RU')} ₽</span>
                    </div>
                    <div style={{ height: 6, background: 'var(--bg)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: METHOD_COLORS[key] ?? '#ccc', borderRadius: 3, transition: 'width 0.5s ease' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
