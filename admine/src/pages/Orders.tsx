import { useEffect, useState, useMemo, useRef } from 'react';
import { getOrders, updateOrder, updateOrderStatus, createAdminOrder, getLots, getCustomers, getStaff, Order, Lot, Customer, StaffMember } from '../api';
import { dateStrNsk, todayNsk, fmtDate } from '../utils/date';

// ── Tag definitions ──────────────────────────────────────────────────────────
export const ORDER_TAGS: { key: string; label: string; color: string; bg: string }[] = [
  { key: 'urgent',    label: 'Срочно',       color: '#dc2626', bg: '#fef2f2' },
  { key: 'vip',       label: 'VIP',          color: '#7c3aed', bg: '#f5f3ff' },
  { key: 'corporate', label: 'Корпоратив',   color: '#2563eb', bg: '#eff6ff' },
  { key: 'night',     label: 'Ночная дост.', color: '#374151', bg: '#f9fafb' },
  { key: 'repeat',    label: 'Постоянный',   color: '#16a34a', bg: '#f0fdf4' },
];

const PAYMENT_META: Record<string, { label: string; color: string }> = {
  unpaid:  { label: 'Не оплачен', color: '#9ca3af' },
  paid:    { label: 'Оплачен',    color: '#16a34a' },
  partial: { label: 'Частично',   color: '#f59e0b' },
};
const PAYMENT_METHODS = [
  { key: 'cash',   label: 'Наличные' },
  { key: 'card',   label: 'Карта' },
  { key: 'online', label: 'Онлайн' },
];

const TZ = 'Asia/Novosibirsk';

const COLUMNS = [
  { id: 'new',        label: 'Новые',       color: '#2563eb' },
  { id: 'processing', label: 'Собранные',   color: '#16a34a' },
  { id: 'shipping',   label: 'У курьера',   color: '#d97706' },
  { id: 'delivered',  label: 'Завершённые', color: '#111827' },
] as const;

type ColId = 'new' | 'processing' | 'shipping' | 'delivered';

const NEXT_STATUS: Record<string, string> = {
  new:        'processing',
  processing: 'shipping',
  shipping:   'delivered',
};

const DAY_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

// ── Helpers ────────────────────────────────────────────────────────────────

function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('sv-SE');
}

function getWeekWindow(center: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(center, i - 3));
}

function fmtDayLabel(dateStr: string): { dow: string; day: number } {
  const d = new Date(dateStr + 'T12:00:00');
  return { dow: DAY_SHORT[d.getDay()], day: d.getDate() };
}

function maskPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').replace(/^8/, '7');
  if (d.length < 7) return raw;
  return `+${d[0]}-${d.slice(1, 4)}-${d.slice(4, 7)}-**-**`;
}

function shortName(full: string): string {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}

function orderTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ru-RU', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}

// ── Main component ─────────────────────────────────────────────────────────

export default function Orders() {
  const today = todayNsk();
  const [orders, setOrders]               = useState<Order[]>([]);
  const [loading, setLoading]             = useState(true);
  const [selectedDate, setSelectedDate]   = useState(today);
  const [weekAnchor, setWeekAnchor]       = useState(today);
  const [search, setSearch]               = useState('');
  const [filterOpen, setFilterOpen]       = useState(false);
  const [typeFilter, setTypeFilter]       = useState<'all' | 'delivery' | 'pickup'>('all');
  const [createOpen, setCreateOpen]       = useState(false);
  const [dragging, setDragging]           = useState<{ id: number; fromCol: ColId } | null>(null);
  const [dragOver, setDragOver]           = useState<ColId | null>(null);
  const [detailOrder, setDetailOrder]     = useState<Order | null>(null);
  const [staff, setStaff]                 = useState<StaffMember[]>([]);

  useEffect(() => {
    getOrders().then(setOrders).finally(() => setLoading(false));
    getStaff().then(setStaff);
    const iv = setInterval(() => getOrders().then(setOrders), 30_000);
    return () => clearInterval(iv);
  }, []);

  async function patchOrder(id: number, data: Parameters<typeof updateOrder>[1]) {
    const updated = await updateOrder(id, data);
    setOrders(prev => prev.map(o => o.id === id ? { ...o, ...updated } : o));
    return updated;
  }

  async function moveStatus(id: number, status: string) {
    return patchOrder(id, { status });
  }

  const weekDays = useMemo(() => getWeekWindow(weekAnchor), [weekAnchor]);

  const daysWithOrders = useMemo(() => {
    const s = new Set<string>();
    orders.forEach(o => s.add(dateStrNsk(o.createdAt)));
    return s;
  }, [orders]);

  const dayOrders = useMemo(() => {
    const q = search.toLowerCase();
    const DONE = new Set(['delivered', 'cancelled']);
    return orders.filter(o => {
      const createdDate   = dateStrNsk(o.createdAt);
      const completedDate = DONE.has(o.status) && o.updatedAt ? dateStrNsk(o.updatedAt) : null;

      // Создан сегодня
      const isThisDay       = createdDate === selectedDate;
      // Незавершённый из прошлых дней — перенос
      const isCarryOver     = createdDate < selectedDate && !DONE.has(o.status);
      // Завершён сегодня (даже если создан раньше)
      const isDoneToday     = completedDate === selectedDate;

      if (!isThisDay && !isCarryOver && !isDoneToday) return false;
      if (q && !o.name.toLowerCase().includes(q) && !o.phone.includes(q) && !String(o.id).includes(q) && !(o.address ?? '').toLowerCase().includes(q)) return false;
      if (typeFilter === 'delivery' && !o.address) return false;
      if (typeFilter === 'pickup'   &&  o.address) return false;
      return true;
    });
  }, [orders, selectedDate, search, typeFilter]);

  const columns = useMemo(() => {
    const g: Record<ColId, Order[]> = { new: [], processing: [], shipping: [], delivered: [] };
    dayOrders.forEach(o => {
      const key: ColId =
        o.status === 'cancelled' ? 'delivered'
        : (o.status as ColId) in g ? (o.status as ColId)
        : 'new';
      g[key].push(o);
    });
    Object.values(g).forEach(arr =>
      arr.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    );
    return g;
  }, [dayOrders]);

  if (loading) return <p style={{ padding: 24, color: 'var(--text-2)' }}>Загрузка…</p>;

  const newCount = orders.filter(o => o.status === 'new').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', padding: '20px 20px 0' }}>

      {/* ── HEADER ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap' }}>
          Календарь заказов
        </h1>
        {newCount > 0 && (
          <span style={{ background: '#b40000', color: '#fff', borderRadius: 20, padding: '3px 12px', fontSize: 12, fontWeight: 700 }}>
            {newCount} новых
          </span>
        )}

        {/* Search */}
        <div style={{ position: 'relative', flex: 1, minWidth: 160 }}>
          <svg style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', opacity: 0.4 }}
            width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Телефон, имя, № заказа, адрес..."
            style={{
              width: '100%', boxSizing: 'border-box', paddingLeft: 32, paddingRight: 12,
              paddingTop: 8, paddingBottom: 8, border: '1.5px solid var(--border)',
              borderRadius: 10, fontSize: 13, background: 'var(--surface)', color: 'var(--text)',
            }}
          />
        </div>

        {/* Week navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button onClick={() => setWeekAnchor(a => addDays(a, -7))} style={NAV_BTN}>‹</button>
          <span style={{ fontSize: 13, fontWeight: 600, minWidth: 110, textAlign: 'center', color: 'var(--text)' }}>
            {new Date(selectedDate + 'T12:00:00').toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
          </span>
          <button onClick={() => setWeekAnchor(a => addDays(a, 7))} style={NAV_BTN}>›</button>
        </div>

        {/* New order button */}
        <button onClick={() => setCreateOpen(true)} style={{
          ...NAV_BTN, padding: '7px 16px',
          background: '#b40000', border: '1.5px solid #b40000',
          color: '#fff', fontSize: 13, fontWeight: 700,
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
            <path d="M12 5v14M5 12h14"/>
          </svg>
          Новый заказ
        </button>

        {/* Filter toggle */}
        <button onClick={() => setFilterOpen(o => !o)} style={{
          ...NAV_BTN, padding: '7px 14px',
          border: `1.5px solid ${filterOpen ? '#2563eb' : 'var(--border)'}`,
          color: filterOpen ? '#2563eb' : 'var(--text)',
          display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600,
        }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M22 3H2l8 9.46V19l4 2v-8.54z"/>
          </svg>
          Фильтр
        </button>
      </div>

      {/* ── FILTER PANEL ── */}
      {filterOpen && (
        <div style={{
          padding: '14px 18px', background: 'var(--surface)', border: '1.5px solid var(--border)',
          borderRadius: 12, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap',
        }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-3)', letterSpacing: 0.5, marginBottom: 8 }}>
              ТИП ЗАКАЗА
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['all', 'delivery', 'pickup'] as const).map(v => (
                <button key={v} onClick={() => setTypeFilter(v)} style={{
                  padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                  border: 'none', cursor: 'pointer',
                  background: typeFilter === v ? '#2563eb' : 'var(--bg)',
                  color: typeFilter === v ? '#fff' : 'var(--text-2)',
                }}>
                  {v === 'all' ? 'Все' : v === 'delivery' ? 'Доставка' : 'Самовывоз'}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={() => { setTypeFilter('all'); setFilterOpen(false); }}
            style={{ marginLeft: 'auto', fontSize: 13, color: '#2563eb', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
            Сбросить
          </button>
        </div>
      )}

      {/* ── WEEK STRIP ── */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 14 }}>
        {weekDays.map(d => {
          const { dow, day } = fmtDayLabel(d);
          const sel     = d === selectedDate;
          const isToday = d === today;
          const hasDot  = daysWithOrders.has(d);
          return (
            <button key={d} onClick={() => setSelectedDate(d)} style={{
              flex: 1, padding: '8px 4px', borderRadius: 10, border: 'none', cursor: 'pointer',
              background: sel ? 'var(--border)' : 'transparent',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
            }}>
              <span style={{ fontSize: 12, fontWeight: sel ? 700 : 500, color: sel ? 'var(--text)' : 'var(--text-2)' }}>
                {dow}, {day}
              </span>
              <div style={{
                width: 6, height: 6, borderRadius: '50%',
                background: hasDot ? (isToday ? '#b40000' : '#94a3b8') : 'transparent',
              }} />
            </button>
          );
        })}
      </div>

      {/* ── CREATE ORDER DRAWER ── */}
      {createOpen && (
        <CreateOrderDrawer
          onClose={() => setCreateOpen(false)}
          onCreated={order => {
            setOrders(prev => [order, ...prev]);
            setCreateOpen(false);
            setSelectedDate(dateStrNsk(order.createdAt));
          }}
        />
      )}

      {/* ── ORDER DETAIL MODAL ── */}
      {detailOrder && (
        <OrderDetailModal
          order={orders.find(o => o.id === detailOrder.id) ?? detailOrder}
          staff={staff}
          onClose={() => setDetailOrder(null)}
          onPatch={async (id, data) => {
            const updated = await patchOrder(id, data);
            setDetailOrder(updated);
          }}
        />
      )}

      {/* ── KANBAN BOARD ── */}
      <div style={{
        display: 'flex', gap: 12, overflowX: 'auto',
        paddingBottom: 24, alignItems: 'flex-start',
      }}>
        {COLUMNS.map(col => {
          const colOrders = columns[col.id];
          const isOver    = dragOver === col.id && dragging?.fromCol !== col.id;
          return (
            <div
              key={col.id}
              style={{ flex: '1 0 230px', minWidth: 210, display: 'flex', flexDirection: 'column', gap: 8 }}
              onDragOver={e => { e.preventDefault(); setDragOver(col.id); }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(null); }}
              onDrop={e => {
                e.preventDefault();
                if (dragging && dragging.fromCol !== col.id) moveStatus(dragging.id, col.id);
                setDragging(null);
                setDragOver(null);
              }}
            >
              {/* Column header */}
              <div style={{
                background: col.color, borderRadius: 10, padding: '10px 14px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0,
                boxShadow: isOver ? `0 0 0 3px ${col.color}55` : undefined,
                transition: 'box-shadow 0.15s',
              }}>
                <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>{col.label}</span>
                <span style={{
                  background: 'rgba(255,255,255,0.22)', color: '#fff', fontWeight: 700,
                  fontSize: 12, borderRadius: 20, padding: '2px 10px', minWidth: 24, textAlign: 'center',
                }}>{colOrders.length}</span>
              </div>

              {/* Drop zone hint when dragging over */}
              {isOver && (
                <div style={{
                  border: `2px dashed ${col.color}`, borderRadius: 10,
                  height: 60, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: col.color, fontSize: 12, fontWeight: 600, opacity: 0.8,
                }}>
                  Переместить сюда
                </div>
              )}

              {/* Cards */}
              {colOrders.length === 0 && !isOver ? (
                <div style={{ padding: '16px 8px', textAlign: 'center', color: 'var(--text-2)', fontSize: 12, opacity: 0.5 }}>
                  Нет заказов
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {colOrders.map(order => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      colId={col.id}
                      onMove={moveStatus}
                      onDragStart={() => setDragging({ id: order.id, fromCol: col.id })}
                      onDragEnd={() => { setDragging(null); setDragOver(null); }}
                      isDragging={dragging?.id === order.id}
                      onSelect={() => setDetailOrder(order)}
                      isCarryOver={
                        dateStrNsk(order.createdAt) !== selectedDate &&
                        !['delivered', 'cancelled'].includes(order.status)
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Order Card ─────────────────────────────────────────────────────────────

function OrderCard({ order, colId, onMove, onDragStart, onDragEnd, isDragging, onSelect, isCarryOver }: {
  order: Order;
  colId: string;
  onMove: (id: number, status: string) => Promise<any>;
  onDragStart: () => void;
  onDragEnd: () => void;
  isDragging: boolean;
  onSelect: () => void;
  isCarryOver: boolean;
}) {
  const [moving, setMoving]   = useState(false);
  const didDragRef            = useRef(false);
  const nextStatus            = NEXT_STATUS[colId];
  const isReturn              = order.status === 'cancelled';

  async function handleNext() {
    if (!nextStatus || moving) return;
    setMoving(true);
    try { await onMove(order.id, nextStatus); } finally { setMoving(false); }
  }

  async function handleReturn() {
    if (moving) return;
    setMoving(true);
    try { await onMove(order.id, 'cancelled'); } finally { setMoving(false); }
  }

  return (
    <div
      draggable
      onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; didDragRef.current = true; onDragStart(); }}
      onDragEnd={() => { onDragEnd(); setTimeout(() => { didDragRef.current = false; }, 50); }}
      onClick={() => { if (!didDragRef.current) onSelect(); }}
      style={{
        background: 'var(--surface)', border: '1px solid var(--border)',
        borderRadius: 12, padding: '10px 12px',
        opacity: isDragging ? 0.4 : moving ? 0.6 : 1,
        transition: 'opacity 0.15s, box-shadow 0.15s',
        cursor: 'grab',
        boxShadow: isDragging ? '0 8px 24px rgba(0,0,0,0.18)' : undefined,
      }}
    >
      {/* Row 1: time + delivery icon + action button */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>
            {orderTime(order.createdAt)}
          </span>
          {/* Truck / bag icon */}
          {order.address ? (
            <svg width="17" height="13" viewBox="0 0 34 24" fill="none" stroke="#d97706" strokeWidth={2}>
              <rect x="1" y="4" width="20" height="14" rx="2"/>
              <path d="M21 9h6l5 5v6h-11V9z"/>
              <circle cx="7"  cy="21" r="3"/><circle cx="27" cy="21" r="3"/>
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth={1.8}>
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/>
              <path d="M16 10a4 4 0 01-8 0"/>
            </svg>
          )}
        </div>

        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          {isReturn && (
            <span style={{ fontSize: 10, fontWeight: 800, color: '#dc2626', letterSpacing: 0.3 }}>ВОЗВРАТ</span>
          )}
          {colId === 'delivered' ? (
            !isReturn && (
              <button
                onClick={e => { e.stopPropagation(); handleReturn(); }}
                disabled={moving}
                title="Оформить возврат"
                style={{
                  width: 26, height: 26, borderRadius: 6, border: '1.5px solid #fca5a5',
                  background: '#fef2f2', color: '#dc2626', cursor: 'pointer',
                  fontSize: 13, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >↩</button>
            )
          ) : nextStatus ? (
            <button
              onClick={e => { e.stopPropagation(); handleNext(); }}
              disabled={moving}
              title="Следующий этап"
              style={{
                width: 26, height: 26, borderRadius: 6, border: '1.5px solid #93c5fd',
                background: '#eff6ff', color: '#2563eb', cursor: 'pointer',
                fontSize: 14, fontWeight: 700, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >›</button>
          ) : null}
        </div>
      </div>

      {/* Customer name */}
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 2 }}>
        {shortName(order.name)}
      </div>

      {/* Phone masked */}
      <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 4 }}>
        {maskPhone(order.phone)}
      </div>

      {/* Amount */}
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 2 }}>
        {order.total.toLocaleString('ru-RU')} ₽
        {order.promoCode && (
          <span style={{ fontSize: 11, color: '#16a34a', fontWeight: 500, marginLeft: 6 }}>
            −{order.discount.toLocaleString('ru')} ₽
          </span>
        )}
      </div>

      {/* Order number + carry-over badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 11, color: '#94a3b8' }}>№{order.id}</span>
        {isCarryOver && (
          <span style={{
            fontSize: 10, fontWeight: 700, color: '#d97706',
            background: '#fffbeb', border: '1px solid #fde68a',
            borderRadius: 6, padding: '1px 6px', lineHeight: 1.5,
          }}>↩ {fmtDate(order.createdAt, { day: '2-digit', month: 'short' })}</span>
        )}
        {/* Payment badge */}
        {order.paymentStatus && order.paymentStatus !== 'unpaid' && (
          <span style={{
            fontSize: 10, fontWeight: 700,
            color: PAYMENT_META[order.paymentStatus]?.color,
            background: order.paymentStatus === 'paid' ? '#f0fdf4' : '#fffbeb',
            border: `1px solid ${PAYMENT_META[order.paymentStatus]?.color}30`,
            borderRadius: 6, padding: '1px 6px', lineHeight: 1.5,
          }}>{PAYMENT_META[order.paymentStatus]?.label}</span>
        )}
      </div>

      {/* Tags */}
      {order.tags?.length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
          {order.tags.map(tag => {
            const t = ORDER_TAGS.find(t => t.key === tag);
            return t ? (
              <span key={tag} style={{
                fontSize: 10, fontWeight: 700, color: t.color, background: t.bg,
                border: `1px solid ${t.color}30`, borderRadius: 5, padding: '1px 6px',
                letterSpacing: '0.02em',
              }}>{t.label}</span>
            ) : null;
          })}
        </div>
      )}

      {/* Assigned staff */}
      {(order.floristName || order.courierName) && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 3 }}>
          {order.floristName && (
            <span style={{ fontSize: 10, color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: 3 }}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 2a10 10 0 0 1 0 20"/><path d="M12 2a10 10 0 0 0 0 20"/><path d="M12 2v20M2 12h20"/></svg>
              {order.floristName}
            </span>
          )}
          {order.courierName && (
            <span style={{ fontSize: 10, color: 'var(--text-2)', display: 'flex', alignItems: 'center', gap: 3 }}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
              {order.courierName}
            </span>
          )}
        </div>
      )}

      {/* Address snippet */}
      {order.address && (
        <div style={{
          fontSize: 11, color: 'var(--text-2)', marginTop: 6,
          borderTop: '1px solid var(--border)', paddingTop: 5,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>
          📍 {order.address}
        </div>
      )}

      {/* Comment snippet */}
      {order.comment && (
        <div style={{
          fontSize: 11, color: 'var(--text-2)', marginTop: 4, fontStyle: 'italic',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>
          {order.comment}
        </div>
      )}
    </div>
  );
}

// ── Order Detail Modal ─────────────────────────────────────────────────────

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  new:        { label: 'Новый',       color: '#2563eb', bg: '#eff6ff' },
  processing: { label: 'Собранный',   color: '#16a34a', bg: '#f0fdf4' },
  shipping:   { label: 'У курьера',   color: '#d97706', bg: '#fffbeb' },
  delivered:  { label: 'Завершён',    color: '#374151', bg: '#f9fafb' },
  cancelled:  { label: 'Возврат',     color: '#dc2626', bg: '#fef2f2' },
};

const TZ_FULL = 'Asia/Novosibirsk';

function fmtFull(iso: string) {
  return new Date(iso).toLocaleString('ru-RU', {
    timeZone: TZ_FULL, day: '2-digit', month: 'long',
    year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function OrderDetailModal({ order, staff, onClose, onPatch }: {
  order: Order;
  staff: StaffMember[];
  onClose: () => void;
  onPatch: (id: number, data: Parameters<typeof updateOrder>[1]) => Promise<void>;
}) {
  const [saving, setSaving]   = useState(false);
  const meta                  = STATUS_META[order.status] ?? STATUS_META.new;
  const today                 = todayNsk();
  const orderDate             = dateStrNsk(order.createdAt);
  const isCarryOver           = orderDate < today && order.status !== 'delivered' && order.status !== 'cancelled';

  async function patch(data: Parameters<typeof updateOrder>[1]) {
    if (saving) return;
    setSaving(true);
    try { await onPatch(order.id, data); } finally { setSaving(false); }
  }

  function toggleTag(key: string) {
    const cur = order.tags ?? [];
    patch({ tags: cur.includes(key) ? cur.filter(t => t !== key) : [...cur, key] });
  }

  return (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)',
        zIndex: 500, backdropFilter: 'blur(2px)',
      }} />

      {/* Modal card */}
      <div style={{
        position: 'fixed', top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        width: 520, maxWidth: 'calc(100vw - 32px)',
        maxHeight: 'calc(100vh - 48px)',
        background: 'var(--surface)', borderRadius: 18,
        boxShadow: '0 24px 80px rgba(0,0,0,0.22)',
        zIndex: 501, display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 20px', borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 17, fontWeight: 800, color: 'var(--text)' }}>
                Заказ #{order.id}
              </span>
              <span style={{
                fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 20,
                color: meta.color, background: meta.bg,
              }}>{meta.label}</span>
              {isCarryOver && (
                <span style={{
                  fontSize: 11, fontWeight: 700, color: '#d97706',
                  background: '#fffbeb', border: '1px solid #fde68a',
                  borderRadius: 8, padding: '3px 8px',
                }}>
                  ↩ перенос с {fmtDate(order.createdAt, { day: '2-digit', month: 'long' })}
                </span>
              )}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 3 }}>
              {fmtFull(order.createdAt)}
            </div>
          </div>
          <button onClick={onClose} style={{
            background: 'var(--bg)', border: '1px solid var(--border)',
            borderRadius: 8, width: 32, height: 32, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 16, color: 'var(--text-2)', flexShrink: 0,
          }}>✕</button>
        </div>

        {/* Scrollable body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 18 }}>

          {/* Customer */}
          <section>
            <div style={DM_SECTION}>Клиент</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{order.name}</div>
              <a href={`tel:${order.phone}`} style={{ fontSize: 13, color: '#2563eb', textDecoration: 'none', fontWeight: 500 }}>
                {order.phone}
              </a>
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <a href={`https://wa.me/${order.phone.replace(/\D/g, '').replace(/^8/, '7')}`}
                  target="_blank" rel="noreferrer"
                  style={{ ...CONTACT_LINK, background: '#25d366' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="white">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  WhatsApp
                </a>
                <a href={`https://t.me/+${order.phone.replace(/\D/g, '').replace(/^8/, '7')}`}
                  target="_blank" rel="noreferrer"
                  style={{ ...CONTACT_LINK, background: '#0088cc' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="white">
                    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                  </svg>
                  Telegram
                </a>
              </div>
            </div>
          </section>

          {/* Delivery */}
          <section>
            <div style={DM_SECTION}>Доставка</div>
            {order.address ? (
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <span style={{ fontSize: 16, flexShrink: 0, marginTop: 1 }}>🚚</span>
                <span style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.5 }}>{order.address}</span>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ fontSize: 16 }}>🏪</span>
                <span style={{ fontSize: 13, color: 'var(--text-2)' }}>Самовывоз</span>
              </div>
            )}
            {order.comment && (
              <div style={{
                marginTop: 10, padding: '8px 12px', background: 'var(--bg)',
                borderRadius: 8, fontSize: 13, color: 'var(--text-2)',
                fontStyle: 'italic', borderLeft: '3px solid var(--border)',
              }}>
                {order.comment}
              </div>
            )}
          </section>

          {/* Items */}
          <section>
            <div style={DM_SECTION}>Состав заказа</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {order.items.map(item => (
                <div key={item.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '9px 12px', background: 'var(--bg)',
                  border: '1px solid var(--border)', borderRadius: 8, gap: 10,
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
                      {item.lot.title}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 2 }}>
                      {item.price.toLocaleString('ru-RU')} ₽ × {item.quantity}
                    </div>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', flexShrink: 0 }}>
                    {(item.price * item.quantity).toLocaleString('ru-RU')} ₽
                  </div>
                </div>
              ))}
            </div>

            {/* Promo + total */}
            <div style={{ marginTop: 10, padding: '10px 12px', background: 'var(--bg)', borderRadius: 8 }}>
              {order.promoCode && (
                <div style={{
                  display: 'flex', justifyContent: 'space-between', fontSize: 13,
                  color: '#16a34a', marginBottom: 6,
                }}>
                  <span>Промокод «{order.promoCode}»</span>
                  <span>−{order.discount.toLocaleString('ru-RU')} ₽</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, color: 'var(--text-2)' }}>
                  {order.items.reduce((s, i) => s + i.quantity, 0)} шт.
                </span>
                <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>
                  {order.total.toLocaleString('ru-RU')} ₽
                </span>
              </div>
            </div>
          </section>

          {/* Status change */}
          <section>
            <div style={DM_SECTION}>Статус заказа</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {Object.entries(STATUS_META).map(([id, s]) => (
                <button key={id} onClick={() => patch({ status: id })} disabled={saving} style={{
                  padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700,
                  border: `1.5px solid ${order.status === id ? s.color : 'var(--border)'}`,
                  background: order.status === id ? s.bg : 'var(--surface)',
                  color: order.status === id ? s.color : 'var(--text-2)',
                  opacity: saving && order.status !== id ? 0.5 : 1,
                }}>{s.label}</button>
              ))}
            </div>
          </section>

          {/* Tags */}
          <section>
            <div style={DM_SECTION}>Метки</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {ORDER_TAGS.map(t => {
                const active = order.tags?.includes(t.key);
                return (
                  <button key={t.key} onClick={() => toggleTag(t.key)} disabled={saving} style={{
                    padding: '5px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                    border: `1.5px solid ${active ? t.color : 'var(--border)'}`,
                    background: active ? t.bg : 'var(--surface)',
                    color: active ? t.color : 'var(--text-2)',
                    letterSpacing: '0.02em',
                  }}>{t.label}</button>
                );
              })}
            </div>
          </section>

          {/* Payment */}
          <section>
            <div style={DM_SECTION}>Оплата</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              {Object.entries(PAYMENT_META).map(([id, p]) => (
                <button key={id} onClick={() => patch({ paymentStatus: id })} disabled={saving} style={{
                  padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700,
                  border: `1.5px solid ${order.paymentStatus === id ? p.color : 'var(--border)'}`,
                  background: order.paymentStatus === id
                    ? id === 'paid' ? '#f0fdf4' : id === 'partial' ? '#fffbeb' : '#f9fafb'
                    : 'var(--surface)',
                  color: order.paymentStatus === id ? p.color : 'var(--text-2)',
                }}>{p.label}</button>
              ))}
            </div>
            {order.paymentStatus !== 'unpaid' && (
              <div style={{ display: 'flex', gap: 6 }}>
                {PAYMENT_METHODS.map(m => (
                  <button key={m.key} onClick={() => patch({ paymentMethod: m.key })} disabled={saving} style={{
                    padding: '4px 12px', borderRadius: 8, fontSize: 11, fontWeight: 600,
                    border: `1px solid ${order.paymentMethod === m.key ? '#2563eb' : 'var(--border)'}`,
                    background: order.paymentMethod === m.key ? '#eff6ff' : 'var(--surface)',
                    color: order.paymentMethod === m.key ? '#2563eb' : 'var(--text-2)',
                  }}>{m.label}</button>
                ))}
              </div>
            )}
          </section>

          {/* Staff assignment */}
          <section>
            <div style={DM_SECTION}>Назначение</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {[
                { label: 'Флорист', field: 'floristId' as const, currentId: order.floristId, currentName: order.floristName },
                { label: 'Курьер',  field: 'courierId' as const, currentId: order.courierId,  currentName: order.courierName },
              ].map(({ label, field, currentId, currentName }) => (
                <div key={field}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5 }}>{label}</div>
                  <select
                    value={currentId ?? ''}
                    disabled={saving}
                    onChange={e => patch({ [field]: e.target.value ? Number(e.target.value) : null })}
                    style={{ fontSize: 12, padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', width: '100%' }}
                  >
                    <option value="">— не назначен</option>
                    {staff.filter(s => s.active).map(s => (
                      <option key={s.id} value={s.id}>{s.username}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

const DM_SECTION: React.CSSProperties = {
  fontSize: 10, fontWeight: 800, color: 'var(--text-3)', letterSpacing: 0.8,
  textTransform: 'uppercase', marginBottom: 10,
};

const CONTACT_LINK: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 6,
  padding: '5px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600,
  color: '#fff', textDecoration: 'none',
};

// ── Create Order Drawer ────────────────────────────────────────────────────

const STATUSES_CREATE = [
  { id: 'new',        label: 'Новый' },
  { id: 'processing', label: 'Собран' },
  { id: 'shipping',   label: 'У курьера' },
  { id: 'delivered',  label: 'Завершён' },
];

type CartItem = { lot: Lot; quantity: number };

function CreateOrderDrawer({ onClose, onCreated }: {
  onClose: () => void;
  onCreated: (order: Order) => void;
}) {
  const [lots, setLots]                     = useState<Lot[]>([]);
  const [lotSearch, setLotSearch]           = useState('');
  const [cart, setCart]                     = useState<CartItem[]>([]);
  const [name, setName]                     = useState('');
  const [phone, setPhone]                   = useState('');
  const [type, setType]                     = useState<'delivery' | 'pickup'>('delivery');
  const [address, setAddress]               = useState('');
  const [comment, setComment]               = useState('');
  const [promoCode, setPromoCode]           = useState('');
  const [status, setStatus]                 = useState('new');
  const [saving, setSaving]                 = useState(false);
  const [error, setError]                   = useState('');

  // Customer search
  const [custQuery, setCustQuery]           = useState('');
  const [custResults, setCustResults]       = useState<Customer[]>([]);
  const [custLoading, setCustLoading]       = useState(false);
  const [selectedCust, setSelectedCust]     = useState<Customer | null>(null);
  const [customerId, setCustomerId]         = useState<number | undefined>(undefined);
  const custDebounce                        = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { getLots().then(setLots); }, []);

  // Debounced customer search
  useEffect(() => {
    if (custDebounce.current) clearTimeout(custDebounce.current);
    if (!custQuery.trim() || custQuery.length < 2) { setCustResults([]); return; }
    custDebounce.current = setTimeout(async () => {
      setCustLoading(true);
      try {
        const res = await getCustomers(custQuery);
        setCustResults(res.slice(0, 6));
      } catch {}
      finally { setCustLoading(false); }
    }, 300);
  }, [custQuery]);

  function selectCustomer(c: Customer) {
    setSelectedCust(c);
    setCustomerId(c.id);
    setName(c.name);
    setPhone(c.phone ?? '');
    setCustQuery('');
    setCustResults([]);
  }

  function clearCustomer() {
    setSelectedCust(null);
    setCustomerId(undefined);
    setName('');
    setPhone('');
  }

  const filteredLots = lots.filter(l =>
    l.inStock && (!lotSearch || l.title.toLowerCase().includes(lotSearch.toLowerCase()))
  );

  function addToCart(lot: Lot) {
    setCart(prev => {
      const ex = prev.find(i => i.lot.id === lot.id);
      if (ex) return prev.map(i => i.lot.id === lot.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { lot, quantity: 1 }];
    });
  }

  function setQty(lotId: number, qty: number) {
    if (qty < 1) setCart(prev => prev.filter(i => i.lot.id !== lotId));
    else setCart(prev => prev.map(i => i.lot.id === lotId ? { ...i, quantity: qty } : i));
  }

  const subtotal = cart.reduce((s, i) => s + i.lot.price * i.quantity, 0);

  async function handleSubmit() {
    if (!name.trim())                              { setError('Укажите имя клиента'); return; }
    if (!phone.trim())                             { setError('Укажите телефон'); return; }
    if (type === 'delivery' && !address.trim())    { setError('Укажите адрес доставки'); return; }
    if (cart.length === 0)                         { setError('Добавьте хотя бы один товар'); return; }
    setError('');
    setSaving(true);
    try {
      const order = await createAdminOrder({
        name:       name.trim(),
        phone:      phone.trim(),
        address:    type === 'delivery' ? address.trim() : undefined,
        comment:    comment.trim() || undefined,
        items:      cart.map(i => ({ lotId: i.lot.id, quantity: i.quantity })),
        promoCode:  promoCode.trim() || undefined,
        status,
        customerId,
      });
      onCreated(order);
    } catch (e: any) {
      setError(e.message ?? 'Ошибка при создании заказа');
      setSaving(false);
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 400,
      }} />

      {/* Drawer */}
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, width: 460,
        maxWidth: '100vw', background: 'var(--surface)',
        borderLeft: '1px solid var(--border)', zIndex: 401,
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        boxShadow: '-8px 0 40px rgba(0,0,0,0.15)',
      }}>
        {/* Header */}
        <div style={{
          padding: '18px 20px', borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          position: 'sticky', top: 0, background: 'var(--surface)', zIndex: 10,
        }}>
          <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Новый заказ</span>
          <button onClick={onClose} style={{
            background: 'none', border: 'none', fontSize: 20, cursor: 'pointer',
            color: 'var(--text-2)', lineHeight: 1, padding: '0 4px',
          }}>✕</button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: 18 }}>

          {/* ─ Поиск клиента ─ */}
          <div>
            <div style={SECTION_TITLE}>Клиент</div>

            {/* Selected customer chip */}
            {selectedCust ? (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
                background: '#eff6ff', border: '1.5px solid #2563eb', borderRadius: 10, marginBottom: 10,
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#1e40af' }}>{selectedCust.name}</div>
                  <div style={{ fontSize: 12, color: '#3b82f6' }}>
                    {selectedCust.phone ?? selectedCust.email ?? ''}
                    {selectedCust.totalSpent > 0 && ` · ${selectedCust.totalSpent.toLocaleString('ru-RU')} ₽`}
                  </div>
                </div>
                <button onClick={clearCustomer} style={{
                  background: 'none', border: 'none', color: '#2563eb', fontSize: 18,
                  cursor: 'pointer', lineHeight: 1, padding: '0 2px',
                }}>✕</button>
              </div>
            ) : (
              <div style={{ position: 'relative', marginBottom: 10 }}>
                <input
                  value={custQuery}
                  onChange={e => setCustQuery(e.target.value)}
                  placeholder="Поиск по телефону, email, имени..."
                  style={{ ...INPUT, paddingLeft: 34 }}
                />
                <svg style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', opacity: 0.4 }}
                  width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
                </svg>
                {/* Dropdown results */}
                {(custResults.length > 0 || custLoading) && (
                  <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20,
                    background: 'var(--surface)', border: '1px solid var(--border)',
                    borderRadius: 10, marginTop: 4, boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                    overflow: 'hidden',
                  }}>
                    {custLoading ? (
                      <div style={{ padding: '10px 14px', fontSize: 12, color: 'var(--text-2)' }}>Поиск...</div>
                    ) : custResults.map(c => (
                      <button key={c.id} onClick={() => selectCustomer(c)} style={{
                        width: '100%', textAlign: 'left', background: 'none', border: 'none',
                        padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border)',
                        display: 'block',
                      }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg)')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                      >
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{c.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2 }}>
                          {c.phone ?? ''}{c.email ? ` · ${c.email}` : ''}
                          {c.totalSpent > 0 && ` · ${c.totalSpent.toLocaleString('ru-RU')} ₽`}
                          {c.isResident && <span style={{ color: '#d97706', marginLeft: 6 }}>★ Резидент</span>}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label style={LABEL}>Имя *</label>
                <input value={name} onChange={e => setName(e.target.value)}
                  placeholder="Иван Иванов" style={INPUT} />
              </div>
              <div>
                <label style={LABEL}>Телефон *</label>
                <input value={phone} onChange={e => setPhone(e.target.value)}
                  placeholder="+7 900 000 00 00" type="tel" style={INPUT} />
              </div>
            </div>
          </div>

          {/* ─ Доставка ─ */}
          <div>
            <div style={SECTION_TITLE}>Тип заказа</div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              {(['delivery', 'pickup'] as const).map(v => (
                <button key={v} onClick={() => setType(v)} style={{
                  flex: 1, padding: '8px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                  border: `1.5px solid ${type === v ? '#2563eb' : 'var(--border)'}`,
                  background: type === v ? '#eff6ff' : 'var(--bg)',
                  color: type === v ? '#2563eb' : 'var(--text-2)', cursor: 'pointer',
                }}>
                  {v === 'delivery' ? '🚚 Доставка' : '🏪 Самовывоз'}
                </button>
              ))}
            </div>
            {type === 'delivery' && (
              <input value={address} onChange={e => setAddress(e.target.value)}
                placeholder="Адрес доставки *" style={INPUT} />
            )}
          </div>

          {/* ─ Комментарий ─ */}
          <div>
            <label style={LABEL}>Комментарий</label>
            <textarea value={comment} onChange={e => setComment(e.target.value)}
              placeholder="Особые пожелания..." rows={2}
              style={{ ...INPUT, resize: 'vertical' as const, minHeight: 60 }} />
          </div>

          {/* ─ Статус ─ */}
          <div>
            <label style={LABEL}>Начальный статус</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {STATUSES_CREATE.map(s => (
                <button key={s.id} onClick={() => setStatus(s.id)} style={{
                  padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                  border: `1.5px solid ${status === s.id ? '#2563eb' : 'var(--border)'}`,
                  background: status === s.id ? '#eff6ff' : 'var(--bg)',
                  color: status === s.id ? '#2563eb' : 'var(--text-2)', cursor: 'pointer',
                }}>{s.label}</button>
              ))}
            </div>
          </div>

          {/* ─ Товары ─ */}
          <div>
            <div style={SECTION_TITLE}>Товары</div>
            <input value={lotSearch} onChange={e => setLotSearch(e.target.value)}
              placeholder="Поиск по названию..." style={{ ...INPUT, marginBottom: 8 }} />
            <div style={{
              maxHeight: 200, overflowY: 'auto', border: '1px solid var(--border)',
              borderRadius: 10, background: 'var(--bg)',
            }}>
              {filteredLots.length === 0 ? (
                <div style={{ padding: 14, textAlign: 'center', color: 'var(--text-2)', fontSize: 13 }}>
                  {lots.length === 0 ? 'Загрузка...' : 'Не найдено'}
                </div>
              ) : filteredLots.map(lot => {
                const inCart = cart.find(i => i.lot.id === lot.id);
                return (
                  <div key={lot.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '9px 12px', borderBottom: '1px solid var(--border)',
                    gap: 8,
                  }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {lot.title}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
                        {lot.price.toLocaleString('ru-RU')} ₽
                      </div>
                    </div>
                    <button onClick={() => addToCart(lot)} style={{
                      width: 28, height: 28, borderRadius: 8, border: 'none',
                      background: inCart ? '#16a34a' : '#2563eb', color: '#fff',
                      fontSize: 16, cursor: 'pointer', flexShrink: 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {inCart ? '✓' : '+'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ─ Корзина ─ */}
          {cart.length > 0 && (
            <div>
              <div style={SECTION_TITLE}>Состав заказа</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {cart.map(item => (
                  <div key={item.lot.id} style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '8px 12px', background: 'var(--bg)',
                    border: '1px solid var(--border)', borderRadius: 8,
                  }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.lot.title}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
                        {(item.lot.price * item.quantity).toLocaleString('ru-RU')} ₽
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <button onClick={() => setQty(item.lot.id, item.quantity - 1)} style={QTY_BTN}>−</button>
                      <span style={{ fontSize: 14, fontWeight: 700, minWidth: 20, textAlign: 'center', color: 'var(--text)' }}>
                        {item.quantity}
                      </span>
                      <button onClick={() => setQty(item.lot.id, item.quantity + 1)} style={QTY_BTN}>+</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─ Промокод ─ */}
          <div>
            <label style={LABEL}>Промокод</label>
            <input value={promoCode} onChange={e => setPromoCode(e.target.value)}
              placeholder="PROMO2024" style={INPUT} />
          </div>

          {/* ─ Итого ─ */}
          {cart.length > 0 && (
            <div style={{
              padding: '12px 16px', background: 'var(--bg)', border: '1px solid var(--border)',
              borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }}>
              <span style={{ fontSize: 13, color: 'var(--text-2)' }}>
                {cart.reduce((s, i) => s + i.quantity, 0)} поз. · {cart.length} лота
              </span>
              <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                {subtotal.toLocaleString('ru-RU')} ₽
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '14px 20px', borderTop: '1px solid var(--border)',
          background: 'var(--surface)', position: 'sticky', bottom: 0,
        }}>
          {error && (
            <div style={{ fontSize: 13, color: '#dc2626', marginBottom: 10, padding: '8px 12px', background: '#fef2f2', borderRadius: 8 }}>
              {error}
            </div>
          )}
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={onClose} style={{
              flex: 1, padding: '10px', borderRadius: 10, border: '1.5px solid var(--border)',
              background: 'var(--bg)', color: 'var(--text-2)', fontSize: 14, fontWeight: 600, cursor: 'pointer',
            }}>Отмена</button>
            <button onClick={handleSubmit} disabled={saving} style={{
              flex: 2, padding: '10px', borderRadius: 10, border: 'none',
              background: saving ? '#aaa' : '#b40000', color: '#fff',
              fontSize: 14, fontWeight: 700, cursor: saving ? 'default' : 'pointer',
            }}>
              {saving ? 'Создание...' : 'Создать заказ'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

// ── Style constants ────────────────────────────────────────────────────────

const NAV_BTN: React.CSSProperties = {
  background: 'var(--surface)', border: '1.5px solid var(--border)',
  borderRadius: 8, padding: '7px 11px', cursor: 'pointer',
  fontSize: 16, color: 'var(--text)', fontWeight: 600,
};

function actionBtn(color: string, bg: string): React.CSSProperties {
  return {
    width: 26, height: 26, borderRadius: 6, background: bg,
    border: `1px solid ${color}40`, cursor: 'pointer', color,
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  };
}

const SECTION_TITLE: React.CSSProperties = {
  fontSize: 11, fontWeight: 700, color: 'var(--text-3)', letterSpacing: 0.5,
  textTransform: 'uppercase', marginBottom: 10,
};

const LABEL: React.CSSProperties = {
  display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 5,
};

const INPUT: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '9px 12px',
  border: '1.5px solid var(--border)', borderRadius: 8, fontSize: 13,
  background: 'var(--surface)', color: 'var(--text)', outline: 'none',
};

const QTY_BTN: React.CSSProperties = {
  width: 26, height: 26, borderRadius: 6, border: '1px solid var(--border)',
  background: 'var(--surface)', color: 'var(--text)', fontSize: 16,
  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
};
