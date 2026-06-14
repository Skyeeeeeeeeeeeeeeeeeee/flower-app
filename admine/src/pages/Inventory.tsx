import { useEffect, useState } from 'react';
import {
  getInventory, createInventoryItem, updateInventoryItem,
  deleteInventoryItem, addInventoryMovement, InventoryItem,
} from '../api';
import { fmtDate, fmtDateTime } from '../utils/date';

const MOVE_TYPES = [
  { key: 'in',       label: 'Поступление', color: '#16a34a' },
  { key: 'out',      label: 'Расход',       color: '#2563eb' },
  { key: 'writeoff', label: 'Списание',     color: '#dc2626' },
  { key: 'adjust',   label: 'Коррекция',   color: '#7c3aed' },
];

function statusOf(item: InventoryItem): 'ok' | 'low' | 'out' {
  if (item.quantity <= 0)                  return 'out';
  if (item.quantity <= item.minQuantity)   return 'low';
  return 'ok';
}
const STATUS_STYLE = {
  ok:  { color: '#16a34a', bg: '#f0fdf4', label: 'В наличии' },
  low: { color: '#d97706', bg: '#fffbeb', label: 'Мало' },
  out: { color: '#dc2626', bg: '#fef2f2', label: 'Нет' },
};

export default function Inventory() {
  const [items, setItems]       = useState<InventoryItem[]>([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [addOpen, setAddOpen]   = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [moveItem, setMoveItem] = useState<InventoryItem | null>(null);
  const [histItem, setHistItem] = useState<InventoryItem | null>(null);

  async function load() {
    setLoading(true);
    try { setItems(await getInventory()); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const filtered = items.filter(i => i.name.toLowerCase().includes(search.toLowerCase()));
  const outCount = items.filter(i => i.quantity <= 0).length;
  const lowCount = items.filter(i => i.quantity > 0 && i.quantity <= i.minQuantity).length;

  async function handleDelete(item: InventoryItem) {
    if (!confirm(`Удалить «${item.name}» из склада?`)) return;
    await deleteInventoryItem(item.id);
    setItems(p => p.filter(i => i.id !== item.id));
  }

  return (
    <div style={{ padding: 28, maxWidth: 1100 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.03em' }}>Склад</h1>
        <button onClick={() => setAddOpen(true)} style={{
          background: 'linear-gradient(135deg,#c80000,#8f0000)', color: '#fff',
          borderRadius: 10, padding: '9px 20px', fontSize: 13, fontWeight: 700,
          boxShadow: '0 2px 12px rgba(180,0,0,0.3)',
        }}>+ Добавить позицию</button>
      </div>

      {/* Summary chips */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        {[
          { label: 'Позиций всего', value: items.length, color: '#2563eb', bg: '#eff6ff' },
          { label: 'Мало остатков', value: lowCount,     color: '#d97706', bg: '#fffbeb' },
          { label: 'Нет в наличии', value: outCount,     color: '#dc2626', bg: '#fef2f2' },
        ].map(s => (
          <div key={s.label} style={{
            padding: '10px 16px', borderRadius: 10, background: s.bg,
            border: `1px solid ${s.color}20`, display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <span style={{ fontSize: 22, fontWeight: 800, color: s.color }}>{s.value}</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: s.color, opacity: 0.8 }}>{s.label}</span>
          </div>
        ))}
      </div>

      {/* Search */}
      <input
        value={search} onChange={e => setSearch(e.target.value)}
        placeholder="Поиск по названию..."
        style={{ marginBottom: 16, maxWidth: 320 }}
      />

      {/* Items grid */}
      {loading ? (
        <div style={{ color: 'var(--text-2)' }}>Загрузка...</div>
      ) : filtered.length === 0 ? (
        <div style={{ color: 'var(--text-3)', padding: '40px 0', textAlign: 'center' }}>Ничего не найдено</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {filtered.map(item => {
            const st = statusOf(item);
            const sm = STATUS_STYLE[st];
            const pct = item.minQuantity > 0 ? Math.min(100, (item.quantity / (item.minQuantity * 3)) * 100) : 100;
            return (
              <div key={item.id} style={{
                background: 'var(--surface)', border: `1px solid ${st !== 'ok' ? sm.color + '30' : 'var(--border)'}`,
                borderRadius: 14, padding: '16px 18px', boxShadow: 'var(--shadow-sm)',
                display: 'flex', flexDirection: 'column', gap: 10,
                transition: 'box-shadow 0.2s, transform 0.2s',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow)'; (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-1px)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-sm)'; (e.currentTarget as HTMLDivElement).style.transform = ''; }}
              >
                {/* Name + status */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', lineHeight: 1.3 }}>{item.name}</div>
                  <span style={{
                    fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 20,
                    color: sm.color, background: sm.bg, flexShrink: 0,
                  }}>{sm.label}</span>
                </div>

                {/* Quantity + bar */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                    <span style={{ fontSize: 24, fontWeight: 800, color: sm.color, letterSpacing: '-0.03em' }}>
                      {item.quantity}
                      <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-2)', marginLeft: 4 }}>{item.unit}</span>
                    </span>
                    {item.daysLeft !== null && (
                      <span style={{ fontSize: 12, color: 'var(--text-2)', alignSelf: 'flex-end' }}>
                        ~{item.daysLeft} дн.
                      </span>
                    )}
                  </div>
                  <div style={{ height: 5, borderRadius: 3, background: 'var(--border-2)', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', borderRadius: 3, width: `${pct}%`,
                      background: st === 'ok' ? '#16a34a' : st === 'low' ? '#f59e0b' : '#dc2626',
                      transition: 'width 0.4s ease',
                    }} />
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>
                    Мин. {item.minQuantity} {item.unit}
                    {item.cost ? ` · ${item.cost.toLocaleString('ru-RU')} ₽/${item.unit}` : ''}
                    {item.avgPerDay > 0 ? ` · расход ${item.avgPerDay}/день` : ''}
                  </div>
                </div>

                {/* Quick adjust buttons + actions */}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => setMoveItem(item)} style={{
                    flex: 1, background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe',
                    borderRadius: 8, padding: '6px', fontSize: 12, fontWeight: 700, justifyContent: 'center',
                  }}>Движение</button>
                  <button onClick={() => { setHistItem(item); }} style={{
                    background: 'var(--bg)', color: 'var(--text-2)', border: '1px solid var(--border)',
                    borderRadius: 8, padding: '6px 10px', fontSize: 12, justifyContent: 'center',
                  }}>История</button>
                  <button onClick={() => setEditItem(item)} style={{
                    background: 'var(--bg)', color: 'var(--text-2)', border: '1px solid var(--border)',
                    borderRadius: 8, padding: '6px 10px', fontSize: 12, justifyContent: 'center',
                  }}>✎</button>
                  <button onClick={() => handleDelete(item)} style={{
                    background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca',
                    borderRadius: 8, padding: '6px 10px', fontSize: 12, justifyContent: 'center',
                  }}>✕</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit modal */}
      {(addOpen || editItem) && (
        <ItemFormModal
          item={editItem}
          onClose={() => { setAddOpen(false); setEditItem(null); }}
          onSave={async data => {
            if (editItem) {
              const upd = await updateInventoryItem(editItem.id, data);
              setItems(p => p.map(i => i.id === editItem.id ? { ...i, ...upd } : i));
            } else {
              const created = await createInventoryItem(data as any);
              setItems(p => [...p, created]);
            }
            setAddOpen(false); setEditItem(null);
          }}
        />
      )}

      {/* Movement modal */}
      {moveItem && (
        <MovementModal
          item={moveItem}
          onClose={() => setMoveItem(null)}
          onSave={async (type, qty, reason) => {
            const upd = await addInventoryMovement(moveItem.id, { type, quantity: qty, reason });
            setItems(p => p.map(i => i.id === moveItem.id ? { ...i, quantity: upd.quantity } : i));
            setMoveItem(null);
          }}
        />
      )}

      {/* History drawer */}
      {histItem && (
        <HistoryDrawer item={histItem} onClose={() => setHistItem(null)} />
      )}
    </div>
  );
}

// ── Item form modal ──────────────────────────────────────────────────────────
function ItemFormModal({ item, onClose, onSave }: {
  item: InventoryItem | null;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
}) {
  const [name, setName]         = useState(item?.name ?? '');
  const [unit, setUnit]         = useState(item?.unit ?? 'шт');
  const [quantity, setQuantity] = useState(item?.quantity ?? 0);
  const [minQty, setMinQty]     = useState(item?.minQuantity ?? 5);
  const [cost, setCost]         = useState<string>(item?.cost?.toString() ?? '');
  const [saving, setSaving]     = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({ name: name.trim(), unit, quantity: Number(quantity), minQuantity: Number(minQty), cost: cost ? Number(cost) : undefined });
    } finally { setSaving(false); }
  }

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 500, backdropFilter: 'blur(2px)' }} />
      <div style={{
        position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
        width: 420, maxWidth: 'calc(100vw - 32px)',
        background: 'var(--surface)', borderRadius: 18,
        boxShadow: '0 24px 80px rgba(0,0,0,0.2)', zIndex: 501, padding: '24px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>{item ? 'Редактировать' : 'Новая позиция'}</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 18, color: 'var(--text-2)', cursor: 'pointer' }}>✕</button>
        </div>
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={LBL}>Название *</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Роза красная" required />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={LBL}>Единица</label>
              <select value={unit} onChange={e => setUnit(e.target.value)}>
                {['шт', 'кг', 'г', 'м', 'л', 'уп'].map(u => <option key={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label style={LBL}>Стоимость / ед.</label>
              <input value={cost} onChange={e => setCost(e.target.value)} type="number" placeholder="0" min="0" />
            </div>
          </div>
          {!item && (
            <div>
              <label style={LBL}>Начальное количество</label>
              <input value={quantity} onChange={e => setQuantity(Number(e.target.value))} type="number" min="0" step="0.1" />
            </div>
          )}
          <div>
            <label style={LBL}>Минимальный остаток (порог «Мало»)</label>
            <input value={minQty} onChange={e => setMinQty(Number(e.target.value))} type="number" min="0" step="0.1" />
          </div>
          <button type="submit" disabled={saving} style={{
            background: 'linear-gradient(135deg,#c80000,#8f0000)', color: '#fff',
            borderRadius: 10, padding: '11px', fontSize: 13, fontWeight: 700,
            justifyContent: 'center', boxShadow: '0 2px 12px rgba(180,0,0,0.25)',
          }}>{saving ? 'Сохранение...' : 'Сохранить'}</button>
        </form>
      </div>
    </>
  );
}

// ── Movement modal ───────────────────────────────────────────────────────────
function MovementModal({ item, onClose, onSave }: {
  item: InventoryItem;
  onClose: () => void;
  onSave: (type: string, qty: number, reason?: string) => Promise<void>;
}) {
  const [type, setType]     = useState('in');
  const [qty, setQty]       = useState(1);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try { await onSave(type, qty, reason || undefined); } finally { setSaving(false); }
  }

  const typeInfo = MOVE_TYPES.find(t => t.key === type)!;

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 500, backdropFilter: 'blur(2px)' }} />
      <div style={{
        position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
        width: 380, maxWidth: 'calc(100vw - 32px)',
        background: 'var(--surface)', borderRadius: 18,
        boxShadow: '0 24px 80px rgba(0,0,0,0.2)', zIndex: 501, padding: '24px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ fontSize: 17, fontWeight: 800 }}>Движение товара</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 18, color: 'var(--text-2)', cursor: 'pointer' }}>✕</button>
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: 18 }}>
          {item.name} · сейчас: <strong style={{ color: 'var(--text)' }}>{item.quantity} {item.unit}</strong>
        </div>
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={LBL}>Тип операции</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {MOVE_TYPES.map(t => (
                <button key={t.key} type="button" onClick={() => setType(t.key)} style={{
                  padding: '6px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                  border: `1.5px solid ${type === t.key ? t.color : 'var(--border)'}`,
                  background: type === t.key ? t.color + '12' : 'var(--surface)',
                  color: type === t.key ? t.color : 'var(--text-2)',
                }}>{t.label}</button>
              ))}
            </div>
          </div>
          <div>
            <label style={LBL}>
              {type === 'adjust' ? 'Новое количество' : 'Количество'}
            </label>
            <input value={qty} onChange={e => setQty(Number(e.target.value))} type="number" min="0.1" step="0.1" required />
          </div>
          <div>
            <label style={LBL}>Причина / комментарий</label>
            <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Необязательно" />
          </div>
          <button type="submit" disabled={saving} style={{
            background: typeInfo.color, color: '#fff',
            borderRadius: 10, padding: '11px', fontSize: 13, fontWeight: 700,
            justifyContent: 'center',
          }}>{saving ? 'Сохранение...' : typeInfo.label}</button>
        </form>
      </div>
    </>
  );
}

// ── History drawer ───────────────────────────────────────────────────────────
function HistoryDrawer({ item, onClose }: { item: InventoryItem; onClose: () => void }) {
  const MOVE_LABEL: Record<string, string> = { in: '+', out: '−', writeoff: '✕', adjust: '=' };
  const MOVE_COLOR: Record<string, string> = { in: '#16a34a', out: '#2563eb', writeoff: '#dc2626', adjust: '#7c3aed' };

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 500, backdropFilter: 'blur(2px)' }} />
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, width: 380,
        maxWidth: '100vw', background: 'var(--surface)',
        borderLeft: '1px solid var(--border)', zIndex: 501,
        display: 'flex', flexDirection: 'column',
        boxShadow: '-8px 0 40px rgba(0,0,0,0.12)',
      }}>
        <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{item.name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-2)' }}>История движения</div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 20, color: 'var(--text-2)', cursor: 'pointer' }}>✕</button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 20px' }}>
          {item.movements.length === 0 ? (
            <p style={{ color: 'var(--text-3)', textAlign: 'center', paddingTop: 40 }}>Движений нет</p>
          ) : item.movements.map(m => (
            <div key={m.id} style={{
              display: 'flex', alignItems: 'flex-start', gap: 12,
              padding: '10px 0', borderBottom: '1px solid var(--border-2)',
            }}>
              <div style={{
                width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                background: MOVE_COLOR[m.type] + '15',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 14, fontWeight: 800, color: MOVE_COLOR[m.type],
              }}>{MOVE_LABEL[m.type]}</div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: MOVE_COLOR[m.type] }}>
                    {m.type === 'adjust' ? '=' : m.type === 'in' ? '+' : '−'}{m.quantity} {item.unit}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
                    {fmtDate(m.createdAt, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                {m.reason && <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 2 }}>{m.reason}</div>}
                {m.adminName && <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 1 }}>{m.adminName}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

const LBL: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--text-2)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.04em' };
