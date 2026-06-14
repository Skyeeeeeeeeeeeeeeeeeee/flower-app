import { useEffect, useState, useCallback } from 'react';
import { getLogs } from '../api';
import { fmtDateTime } from '../utils/date';

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
  'lot.created':             { label: 'Добавил товар',            color: '#22a06b' },
  'lot.updated':             { label: 'Обновил товар',            color: '#0088cc' },
  'lot.deleted':             { label: 'Удалил товар',             color: '#b40000' },
  'order.status_changed':    { label: 'Статус заказа',            color: '#f0a500' },
  'customer.blocked':        { label: 'Заблокировал клиента',     color: '#b40000' },
  'customer.unblocked':      { label: 'Разблокировал клиента',    color: '#22a06b' },
  'customer.loyalty_changed':{ label: 'Изменил лояльность',       color: '#c0a040' },
  'customer.notes_updated':  { label: 'Обновил заметки',          color: '#888'    },
  'staff.created':           { label: 'Создал сотрудника',        color: '#22a06b' },
  'staff.updated':           { label: 'Изменил сотрудника',       color: '#0088cc' },
  'staff.deleted':           { label: 'Удалил сотрудника',        color: '#b40000' },
};

function formatDetails(action: string, details: any): string {
  if (!details) return '';
  switch (action) {
    case 'lot.created':
    case 'lot.updated':   return `«${details.title}»`;
    case 'lot.deleted':   return `Товар #${details.lotId}`;
    case 'order.status_changed': {
      const labels: Record<string, string> = { new: 'Новый', processing: 'В работе', delivered: 'Доставлен', cancelled: 'Отменён' };
      return `Заказ #${details.orderId} → ${labels[details.status] ?? details.status}`;
    }
    case 'customer.blocked':
    case 'customer.unblocked':
    case 'customer.loyalty_changed':
    case 'customer.notes_updated': return `${details.name ?? ''}`;
    case 'staff.created': return `@${details.username} (${details.role})`;
    case 'staff.deleted': return `@${details.username}`;
    case 'staff.updated': {
      const parts = [];
      if (details.active !== undefined) parts.push(details.active ? 'активирован' : 'деактивирован');
      if (details.role) parts.push(`роль: ${details.role}`);
      return parts.join(', ');
    }
    default: return JSON.stringify(details);
  }
}

export default function Logs() {
  const [logs, setLogs]           = useState<any[]>([]);
  const [users, setUsers]         = useState<string[]>([]);
  const [total, setTotal]         = useState(0);
  const [pages, setPages]         = useState(1);
  const [page, setPage]           = useState(1);
  const [filterUser, setFilterUser] = useState('');
  const [filterAction, setFilterAction] = useState('');
  const [loading, setLoading]     = useState(true);
  const [expanded, setExpanded]   = useState<number | null>(null);

  const load = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const data = await getLogs(p, filterUser || undefined, filterAction || undefined);
      setLogs(data.logs);
      setUsers(data.users);
      setTotal(data.total);
      setPages(data.pages);
      setPage(p);
    } finally {
      setLoading(false);
    }
  }, [filterUser, filterAction]);

  useEffect(() => { load(1); }, []);

  function handleFilter(e: React.FormEvent) {
    e.preventDefault();
    load(1);
  }

  const uniqueActions = Object.keys(ACTION_LABELS);

  return (
    <div style={{ padding: 28, maxWidth: 900 }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0 }}>Логи действий</h1>
        <p style={{ color: '#888', marginTop: 6, fontSize: 14 }}>Всего записей: {total}</p>
      </div>

      {/* Фильтры */}
      <form onSubmit={handleFilter} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
        <select value={filterUser} onChange={e => setFilterUser(e.target.value)}
          style={selectStyle}>
          <option value="">Все сотрудники</option>
          {users.map(u => <option key={u} value={u}>{u}</option>)}
        </select>

        <select value={filterAction} onChange={e => setFilterAction(e.target.value)}
          style={selectStyle}>
          <option value="">Все действия</option>
          {uniqueActions.map(a => (
            <option key={a} value={a}>{ACTION_LABELS[a].label}</option>
          ))}
        </select>

        <button type="submit"
          style={{ padding: '8px 20px', borderRadius: 8, background: '#1a1a1a', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
          Применить
        </button>
        {(filterUser || filterAction) && (
          <button type="button"
            onClick={() => { setFilterUser(''); setFilterAction(''); setTimeout(() => load(1), 0); }}
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', cursor: 'pointer' }}>
            ✕ Сбросить
          </button>
        )}
      </form>

      {/* Список */}
      {loading ? (
        <p style={{ color: '#888' }}>Загрузка...</p>
      ) : logs.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 48, color: '#aaa' }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth={1.2} style={{ marginBottom: 12 }}><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
          <p>Действий пока нет</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {logs.map((log, i) => {
            const meta = ACTION_LABELS[log.action] ?? { label: log.action, color: '#888' };
            const detail = formatDetails(log.action, log.details);
            const isExpanded = expanded === i;

            return (
              <div key={log.id}
                style={{ background: '#fff', border: '1px solid #f0f0f0', borderRadius: 12, padding: '12px 16px', cursor: log.details ? 'pointer' : 'default' }}
                onClick={() => log.details && setExpanded(isExpanded ? null : i)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                    background: meta.color,
                  }} />

                  {/* Инфо */}
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{log.username}</span>
                      <span style={{
                        fontSize: 12, padding: '2px 8px', borderRadius: 10,
                        background: meta.color + '18', color: meta.color, fontWeight: 600,
                      }}>
                        {meta.label}
                      </span>
                      {detail && <span style={{ fontSize: 13, color: '#555' }}>{detail}</span>}
                    </div>
                  </div>

                  {/* Время */}
                  <span style={{ fontSize: 12, color: '#aaa', flexShrink: 0 }}>
                    {fmtDateTime(log.createdAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>

                  {log.details && (
                    <span style={{ color: '#ccc', fontSize: 14 }}>{isExpanded ? '▲' : '▼'}</span>
                  )}
                </div>

                {/* Детали */}
                {isExpanded && log.details && (
                  <div style={{ marginTop: 10, background: '#f9f9f9', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#555' }}>
                    <pre style={{ margin: 0, fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Пагинация */}
      {pages > 1 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 24 }}>
          {Array.from({ length: pages }, (_, i) => i + 1).map(p => (
            <button key={p} onClick={() => load(p)}
              style={{
                width: 36, height: 36, borderRadius: 8, border: '1px solid #e0e0e0', cursor: 'pointer',
                background: p === page ? '#1a1a1a' : '#fff',
                color: p === page ? '#fff' : '#333',
                fontWeight: p === page ? 700 : 400,
              }}>
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const selectStyle: React.CSSProperties = {
  padding: '8px 12px', borderRadius: 8, border: '1px solid #e0e0e0',
  fontSize: 14, cursor: 'pointer', background: '#fff',
};
