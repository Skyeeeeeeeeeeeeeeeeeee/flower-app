import { useEffect, useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { getOrders, updateOrderStatus, Order } from '../api';
import styles from './Orders.module.css';
import { dateStrNsk, fmtDate, fmtTime, fmtDateTime } from '../utils/date';

const STATUSES: Record<string, { label: string; color: string }> = {
  new:        { label: 'Новый',      color: '#2563eb' },
  processing: { label: 'Собран',     color: '#16a34a' },
  shipping:   { label: 'У курьера',  color: '#f59e0b' },
  delivered:  { label: 'Доставлен',  color: '#16a34a' },
  cancelled:  { label: 'Отменён',    color: '#dc2626' },
};

function playBeep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = 830;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.start(); osc.stop(ctx.currentTime + 0.6);
  } catch {}
}

function formatPhone(raw: string): string {
  return raw.replace(/\D/g, '').replace(/^8/, '7');
}

function exportXLSX(orders: Order[], from: string, to: string) {
  const filtered = orders.filter(o => {
    const d = dateStrNsk(o.createdAt);
    return (!from || d >= from) && (!to || d <= to);
  });
  const rows = filtered.map(o => ({
    '№': o.id,
    'Дата': fmtDate(o.createdAt, { day: '2-digit', month: '2-digit', year: 'numeric' }),
    'Время': fmtTime(o.createdAt, { hour: '2-digit', minute: '2-digit' }),
    'Клиент': o.name,
    'Телефон': o.phone,
    'Адрес': o.address ?? '',
    'Состав заказа': o.items.map(i => `${i.lot.title} × ${i.quantity}`).join('; '),
    'Комментарий': o.comment ?? '',
    'Промокод': o.promoCode ?? '',
    'Скидка, ₽': o.discount,
    'Статус': STATUSES[o.status]?.label ?? o.status,
    'Сумма, ₽': o.total,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 }, { wch: 12 }, { wch: 8 }, { wch: 22 }, { wch: 16 },
    { wch: 32 }, { wch: 40 }, { wch: 28 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Заказы');
  const dateStr = from && to ? `${from}_${to}` : from ? `с_${from}` : to ? `по_${to}` : 'все';
  XLSX.writeFile(wb, `заказы_${dateStr}.xlsx`);
}

export default function OrdersArchive() {
  const [orders, setOrders]             = useState<Order[]>([]);
  const [loading, setLoading]           = useState(true);
  const [from, setFrom]                 = useState('');
  const [to, setTo]                     = useState('');
  const [search, setSearch]             = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [notifPerm, setNotifPerm]       = useState<NotificationPermission>('default');
  const lastMaxId  = useRef(0);
  const firstPoll  = useRef(true);

  const load = async () => {
    try {
      const data = await getOrders();
      setOrders(data);
      if (data.length > 0) {
        const maxId = Math.max(...data.map(o => o.id));
        if (!firstPoll.current && maxId > lastMaxId.current) {
          const newOrders = data.filter(o => o.id > lastMaxId.current && o.status === 'new');
          if (newOrders.length > 0) {
            playBeep();
            if (Notification.permission === 'granted') {
              newOrders.forEach(o => new Notification(`Новый заказ #${o.id}`, {
                body: `${o.name} · ${o.total.toLocaleString('ru-RU')} ₽`,
              }));
            }
          }
        }
        lastMaxId.current = maxId;
        firstPoll.current = false;
      }
    } catch {}
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
    if ('Notification' in window) Notification.requestPermission().then(setNotifPerm);
    const interval = setInterval(load, 30_000);
    return () => clearInterval(interval);
  }, []);

  async function changeStatus(id: number, status: string) {
    const updated = await updateOrderStatus(id, status);
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: updated.status } : o));
  }

  const filtered = orders.filter(o => {
    const d = dateStrNsk(o.createdAt);
    const q = search.toLowerCase();
    return (
      (!from || d >= from) && (!to || d <= to) &&
      (!statusFilter || o.status === statusFilter) &&
      (!q || o.name.toLowerCase().includes(q) || o.phone.includes(q) || String(o.id).includes(q))
    );
  });

  const newCount = orders.filter(o => o.status === 'new').length;

  if (loading) return <p style={{ padding: 24, color: '#999' }}>Загрузка...</p>;

  return (
    <div className={styles.twoCol}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <h1 style={{ margin: 0, fontSize: 26 }}>История заказов</h1>
          {newCount > 0 && (
            <span style={{ background: '#b40000', color: '#fff', borderRadius: 20, padding: '3px 12px', fontSize: 13, fontWeight: 700 }}>
              {newCount} новых
            </span>
          )}
          {notifPerm === 'denied' && (
            <span style={{ fontSize: 12, color: '#aaa' }}>Уведомления заблокированы</span>
          )}
        </div>

        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Поиск по имени, телефону, № заказа..."
          style={{ marginBottom: 12, padding: '9px 14px', borderRadius: 10, border: '1.5px solid var(--border)', fontSize: 14, width: '100%', background: 'var(--surface)', color: 'var(--text)' }}
        />

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20 }}>
          {[['', 'Все'], ['new', 'Новые'], ['processing', 'Собранные'], ['shipping', 'У курьера'], ['delivered', 'Доставлены'], ['cancelled', 'Отменены']].map(([val, label]) => (
            <button key={val} onClick={() => setStatusFilter(val)} style={{
              padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
              background: statusFilter === val ? '#1a1a1a' : 'var(--bg)',
              color: statusFilter === val ? '#fff' : 'var(--text-2)',
            }}>
              {label}
              {val === 'new' && newCount > 0 && (
                <span style={{ marginLeft: 5, background: '#b40000', color: '#fff', borderRadius: 10, padding: '1px 6px', fontSize: 11 }}>{newCount}</span>
              )}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p style={{ color: '#999' }}>Заказов не найдено</p>
        ) : (
          <div className={styles.list}>
            {filtered.map(order => {
              const phone = formatPhone(order.phone);
              return (
                <div key={order.id} className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div>
                      <span className={styles.orderId}>Заказ #{order.id}</span>
                      <span className={styles.date}>
                        {fmtDateTime(order.createdAt, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <select
                      className={styles.statusSelect}
                      value={order.status}
                      onChange={e => changeStatus(order.id, e.target.value)}
                      style={{ borderColor: STATUSES[order.status]?.color ?? '#ddd', color: STATUSES[order.status]?.color }}
                    >
                      {Object.entries(STATUSES).map(([val, { label }]) => (
                        <option key={val} value={val}>{label}</option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                    <div className={styles.customer}>
                      <span className={styles.name}>{order.name}</span>
                      <a href={`tel:${order.phone}`} className={styles.phone}>{order.phone}</a>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer"
                        style={{ ...contactBtn, background: '#25d366' }} title="WhatsApp">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                        </svg>
                      </a>
                      <a href={`https://t.me/+${phone}`} target="_blank" rel="noreferrer"
                        style={{ ...contactBtn, background: '#0088cc' }} title="Telegram">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                          <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                        </svg>
                      </a>
                    </div>
                  </div>

                  {order.address && <p className={styles.address}>{order.address}</p>}
                  {order.comment && <p className={styles.comment}>{order.comment}</p>}

                  <div className={styles.items}>
                    {order.items.map(item => (
                      <div key={item.id} className={styles.item}>
                        <span className={styles.itemTitle}>{item.lot.title}</span>
                        <span className={styles.itemMeta}>× {item.quantity} — {item.price.toLocaleString('ru')} ₽</span>
                      </div>
                    ))}
                  </div>

                  <div className={styles.total} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      {order.promoCode && (
                        <span style={{ fontSize: 12, background: '#e8f4e8', color: '#22a06b', padding: '2px 8px', borderRadius: 10, fontWeight: 600 }}>
                          Промо: {order.promoCode} −{order.discount.toLocaleString('ru')} ₽
                        </span>
                      )}
                    </div>
                    <span>Итого: <strong>{order.total.toLocaleString('ru')} ₽</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Правая панель: фильтр + экспорт */}
      <div className={styles.filterPanel}>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#aaa', letterSpacing: 0.5, margin: 0 }}>ФИЛЬТР ПО ДАТЕ</p>
          <input type="date" value={from} onChange={e => setFrom(e.target.value)} style={filterInput} title="С даты" />
          <input type="date" value={to}   onChange={e => setTo(e.target.value)}   style={filterInput} title="По дату" />
          {(from || to) && (
            <button onClick={() => { setFrom(''); setTo(''); }} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', cursor: 'pointer', fontSize: 12, background: 'var(--surface)', color: 'var(--text)' }}>
              Сбросить
            </button>
          )}
          <button onClick={() => exportXLSX(orders, from, to)} style={{ padding: '9px 12px', borderRadius: 10, background: '#1a1a1a', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
            ↓ Скачать Excel {(from || to) ? `(${filtered.length})` : `(${orders.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}

const filterInput: React.CSSProperties = { padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 13, width: '100%', boxSizing: 'border-box', background: 'var(--surface)', color: 'var(--text)' };
const contactBtn: React.CSSProperties  = { width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', flexShrink: 0 };
