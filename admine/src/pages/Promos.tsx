import { useEffect, useState } from 'react';
import { getPromos, createPromo, togglePromo, deletePromo, PromoCode } from '../api';
import { fmtDate } from '../utils/date';

export default function Promos() {
  const [promos, setPromos]   = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode]       = useState('');
  const [type, setType]       = useState('percent');
  const [discount, setDiscount] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError]     = useState('');

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try { setPromos(await getPromos()); } finally { setLoading(false); }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const p = await createPromo({
        code: code.trim(),
        type,
        discount: Number(discount),
        maxUses: maxUses ? Number(maxUses) : undefined,
        expiresAt: expiresAt || undefined,
      });
      setPromos(prev => [p, ...prev]);
      setCode(''); setDiscount(''); setMaxUses(''); setExpiresAt('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggle(id: number, active: boolean) {
    const updated = await togglePromo(id, !active);
    setPromos(p => p.map(x => x.id === id ? updated : x));
  }

  async function handleDelete(id: number, code: string) {
    if (!confirm(`Удалить промокод «${code}»?`)) return;
    await deletePromo(id);
    setPromos(p => p.filter(x => x.id !== id));
  }

  const totalUsed = promos.reduce((s, p) => s + p.usedCount, 0);

  return (
    <div style={{ padding: 28, maxWidth: 820 }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0 }}>Промокоды</h1>
        <p style={{ color: '#888', marginTop: 6, fontSize: 14 }}>
          {promos.length} кодов · {promos.filter(p => p.active).length} активных · {totalUsed} использований
        </p>
      </div>

      {/* Форма создания */}
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24, marginBottom: 32 }}>
        <h2 style={{ fontSize: 17, marginBottom: 16 }}>Новый промокод</h2>
        {error && <div style={{ background: '#ffeaea', borderLeft: '4px solid #b40000', padding: '10px 14px', borderRadius: 8, marginBottom: 14, fontSize: 14, color: '#b40000' }}>{error}</div>}
        <form onSubmit={handleCreate} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
          <div>
            <label style={labelStyle}>Код</label>
            <input value={code} onChange={e => setCode(e.target.value.toUpperCase())}
              placeholder="ВЕСНА15" required style={{ ...inputStyle, width: 130, textTransform: 'uppercase' }} />
          </div>
          <div>
            <label style={labelStyle}>Тип скидки</label>
            <select value={type} onChange={e => setType(e.target.value)} style={{ ...inputStyle, width: 130 }}>
              <option value="percent">Процент (%)</option>
              <option value="fixed">Фиксированная (₽)</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>Размер скидки</label>
            <input type="number" value={discount} onChange={e => setDiscount(e.target.value)}
              placeholder={type === 'percent' ? '15' : '500'} required min={1} max={type === 'percent' ? 100 : undefined}
              style={{ ...inputStyle, width: 100 }} />
          </div>
          <div>
            <label style={labelStyle}>Макс. использований</label>
            <input type="number" value={maxUses} onChange={e => setMaxUses(e.target.value)}
              placeholder="∞" min={1} style={{ ...inputStyle, width: 120 }} />
          </div>
          <div>
            <label style={labelStyle}>Действует до</label>
            <input type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)}
              style={{ ...inputStyle, width: 140 }} />
          </div>
          <button type="submit" disabled={creating}
            style={{ padding: '9px 22px', borderRadius: 10, background: '#1a1a1a', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 14, height: 38 }}>
            {creating ? '...' : '+ Создать'}
          </button>
        </form>
      </div>

      {/* Список */}
      {loading ? <p style={{ color: '#888' }}>Загрузка...</p> : promos.length === 0 ? (
        <p style={{ color: '#aaa' }}>Промокодов нет</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ borderBottom: '2px solid var(--border)' }}>
              <th style={th}>Код</th>
              <th style={th}>Скидка</th>
              <th style={th}>Использований</th>
              <th style={th}>Истекает</th>
              <th style={th}>Статус</th>
              <th style={th}>Действия</th>
            </tr>
          </thead>
          <tbody>
            {promos.map(p => {
              const expired = p.expiresAt && new Date() > new Date(p.expiresAt);
              const exhausted = p.maxUses !== null && p.usedCount >= p.maxUses;
              const effectivelyActive = p.active && !expired && !exhausted;

              return (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ ...td, fontWeight: 700, fontFamily: 'monospace', fontSize: 15 }}>{p.code}</td>
                  <td style={td}>
                    <span style={{ fontWeight: 700, color: '#b40000' }}>
                      {p.type === 'percent' ? `${p.discount}%` : `${p.discount.toLocaleString('ru')} ₽`}
                    </span>
                  </td>
                  <td style={{ ...td, textAlign: 'center' }}>
                    {p.usedCount}{p.maxUses !== null ? ` / ${p.maxUses}` : ''}
                  </td>
                  <td style={{ ...td, color: expired ? '#b40000' : '#555', fontSize: 13 }}>
                    {p.expiresAt ? fmtDate(p.expiresAt) : '—'}
                    {expired && <span style={{ color: '#b40000', marginLeft: 4, fontSize: 11, fontWeight: 700 }}>истёк</span>}
                  </td>
                  <td style={td}>
                    <span style={{
                      padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 700,
                      background: effectivelyActive ? 'rgba(34,160,107,0.12)' : 'var(--bg)',
                      color: effectivelyActive ? '#22a06b' : 'var(--text-3)',
                    }}>
                      {effectivelyActive ? 'Активен' : exhausted ? 'Исчерпан' : expired ? 'Истёк' : 'Отключён'}
                    </span>
                  </td>
                  <td style={{ ...td, display: 'flex', gap: 8 }}>
                    <button onClick={() => handleToggle(p.id, p.active)}
                      style={{ padding: '5px 12px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                        background: p.active ? 'rgba(245,158,11,0.12)' : 'rgba(34,160,107,0.12)', color: p.active ? '#f59e0b' : '#22a06b' }}>
                      {p.active ? 'Выключить' : 'Включить'}
                    </button>
                    <button onClick={() => handleDelete(p.id, p.code)}
                      style={{ padding: '5px 12px', borderRadius: 8, border: 'none', background: '#ffeaea', color: '#b40000', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
                      Удалить
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

const labelStyle: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text-2)', marginBottom: 5 };
const inputStyle: React.CSSProperties = { padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 13 };
const th: React.CSSProperties = { padding: '8px 12px', textAlign: 'left', fontWeight: 700, color: 'var(--text-2)', fontSize: 12 };
const td: React.CSSProperties = { padding: '11px 12px', verticalAlign: 'middle', color: 'var(--text)' };
