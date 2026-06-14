import { useEffect, useState } from 'react';
import { getStaff, createStaff, updateStaff, deleteStaff, StaffMember } from '../api';

export const PERMISSION_GROUPS = [
  {
    label: 'Товары',
    items: [
      { key: 'lots.view', label: 'Просматривать каталог' },
      { key: 'lots.edit', label: 'Добавлять, редактировать, удалять товары' },
    ],
  },
  {
    label: 'Заказы',
    items: [
      { key: 'orders.view', label: 'Просматривать заказы' },
      { key: 'orders.edit', label: 'Изменять статус заказов' },
    ],
  },
  {
    label: 'Клиенты',
    items: [
      { key: 'customers.view', label: 'Просматривать клиентов' },
      { key: 'customers.edit', label: 'Блокировать, менять лояльность, заметки' },
    ],
  },
  {
    label: 'Аналитика',
    items: [
      { key: 'stats.view', label: 'Статистика и отчёты' },
    ],
  },
  {
    label: 'Система',
    items: [
      { key: 'logs.view',    label: 'Просматривать журнал действий' },
      { key: 'staff.manage', label: 'Управлять персоналом' },
    ],
  },
];

const BUILTIN_PRESETS = [
  { label: 'Оператор',  perms: ['orders.view', 'orders.edit'] },
  { label: 'Редактор',  perms: ['lots.view', 'lots.edit'] },
  { label: 'Менеджер',  perms: ['orders.view', 'orders.edit', 'customers.view', 'customers.edit', 'stats.view'] },
  { label: 'Аналитик',  perms: ['stats.view', 'orders.view', 'customers.view', 'lots.view'] },
];

const CUSTOM_KEY = 'staffCustomPresets';

function loadCustomPresets(): { label: string; perms: string[] }[] {
  try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '[]'); } catch { return []; }
}
function saveCustomPresets(list: { label: string; perms: string[] }[]) {
  localStorage.setItem(CUSTOM_KEY, JSON.stringify(list));
}
function permsMatch(a: string[], b: string[]) {
  return [...a].sort().join(',') === [...b].sort().join(',');
}

function PermissionEditor({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [custom, setCustom]     = useState<{ label: string; perms: string[] }[]>(loadCustomPresets);
  const [showSave, setShowSave] = useState(false);
  const [saveName, setSaveName] = useState('');

  const allPresets = [...BUILTIN_PRESETS, ...custom];
  const activeLabel = allPresets.find(p => permsMatch(p.perms, value))?.label ?? null;
  const isBuiltin   = (label: string) => BUILTIN_PRESETS.some(p => p.label === label);

  function applyPreset(perms: string[]) {
    onChange(perms);
  }

  function addCustom() {
    const name = saveName.trim();
    if (!name || value.length === 0) return;
    const updated = [...custom, { label: name, perms: [...value] }];
    setCustom(updated);
    saveCustomPresets(updated);
    setSaveName('');
    setShowSave(false);
  }

  function deleteCustom(label: string) {
    const updated = custom.filter(p => p.label !== label);
    setCustom(updated);
    saveCustomPresets(updated);
  }

  const toggle = (key: string) => {
    const next = value.includes(key) ? value.filter(p => p !== key) : [...value, key];
    if (key.endsWith('.view') && value.includes(key)) {
      const editKey = key.replace('.view', '.edit');
      return onChange(next.filter(p => p !== editKey));
    }
    if (key.endsWith('.edit') && !value.includes(key)) {
      const viewKey = key.replace('.edit', '.view');
      return onChange([...next.filter(p => p !== viewKey), viewKey, key]);
    }
    onChange(next);
  };

  return (
    <div>
      {/* Быстрый выбор */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 8, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
          Быстрый выбор
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {allPresets.map(p => {
            const isActive  = activeLabel === p.label;
            const canDelete = !isBuiltin(p.label);
            return (
              <div key={p.label} style={{ display: 'inline-flex', alignItems: 'stretch' }}>
                <button type="button" onClick={() => applyPreset(p.perms)} style={{
                  padding: '5px 12px',
                  borderRadius: canDelete ? '20px 0 0 20px' : 20,
                  border: isActive ? 'none' : '1.5px solid var(--border)',
                  fontSize: 12, fontWeight: isActive ? 700 : 500, cursor: 'pointer',
                  background: isActive ? '#1a1a1a' : 'var(--surface)',
                  color: isActive ? '#fff' : 'var(--text)',
                  transition: 'all 0.15s',
                }}>
                  {isActive && <span style={{ marginRight: 4 }}>✓</span>}
                  {p.label}
                </button>
                {canDelete && (
                  <button type="button" onClick={() => deleteCustom(p.label)} title="Удалить конфиг" style={{
                    padding: '5px 8px',
                    borderRadius: '0 20px 20px 0',
                    border: isActive ? 'none' : '1.5px solid var(--border)',
                    borderLeft: 'none',
                    fontSize: 11, cursor: 'pointer',
                    background: isActive ? '#333' : 'var(--surface)',
                    color: isActive ? 'rgba(255,255,255,0.6)' : '#b40000',
                    transition: 'all 0.15s',
                  }}>✕</button>
                )}
              </div>
            );
          })}

          {/* Сохранить конфиг */}
          {!showSave && value.length > 0 && !activeLabel && (
            <button type="button" onClick={() => { setShowSave(true); setSaveName(''); }} style={{
              padding: '5px 12px', borderRadius: 20, fontSize: 12, cursor: 'pointer',
              border: '1.5px dashed var(--border)', background: 'transparent', color: 'var(--text-2)',
            }}>
              + Сохранить конфиг
            </button>
          )}

          {showSave && (
            <div style={{ display: 'inline-flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                autoFocus
                value={saveName}
                onChange={e => setSaveName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') addCustom(); if (e.key === 'Escape') setShowSave(false); }}
                placeholder="Название конфига"
                style={{ padding: '4px 10px', borderRadius: 20, border: '1.5px solid var(--border)', fontSize: 12, width: 150, background: 'var(--surface)', color: 'var(--text)' }}
              />
              <button type="button" onClick={addCustom} style={{
                padding: '4px 12px', borderRadius: 20, background: '#1a1a1a', color: '#fff', border: 'none', fontSize: 12, cursor: 'pointer', fontWeight: 600,
              }}>Сохранить</button>
              <button type="button" onClick={() => setShowSave(false)} style={{
                padding: '4px 8px', borderRadius: 20, background: 'none', border: '1px solid var(--border)', fontSize: 12, cursor: 'pointer', color: 'var(--text-2)',
              }}>✕</button>
            </div>
          )}

          <button type="button" onClick={() => onChange([])} style={{
            padding: '5px 12px', borderRadius: 20, fontSize: 12, cursor: 'pointer',
            border: '1.5px solid #ffd0d0', background: 'transparent', color: '#b40000',
          }}>Очистить</button>
        </div>

        {/* Активный конфиг — напоминалка */}
        {activeLabel && (
          <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-2)' }}>
            <span style={{ background: '#1a1a1a', color: '#fff', padding: '2px 10px', borderRadius: 10, fontWeight: 700, fontSize: 11 }}>
              {activeLabel}
            </span>
            применён
          </div>
        )}
      </div>

      {/* Чекбоксы по группам */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        {PERMISSION_GROUPS.map(group => (
          <div key={group.label} style={{ background: 'var(--bg)', borderRadius: 12, padding: 14 }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 }}>
              {group.label}
            </p>
            {group.items.map(item => (
              <label key={item.key} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', marginBottom: 8 }}>
                <input
                  type="checkbox"
                  checked={value.includes(item.key)}
                  onChange={() => toggle(item.key)}
                  style={{ marginTop: 2, accentColor: '#b40000', width: 16, height: 16, flexShrink: 0 }}
                />
                <span style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.4 }}>{item.label}</span>
              </label>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function PermTags({ perms }: { perms: string[] }) {
  if (perms.includes('*')) return <span style={{ ...tagStyle, background: '#b4000018', color: '#b40000' }}>Все права</span>;
  if (perms.length === 0)  return <span style={{ ...tagStyle, color: 'var(--text-3)' }}>Нет прав</span>;
  const groups = PERMISSION_GROUPS
    .filter(g => g.items.some(i => perms.includes(i.key)))
    .map(g => g.label);
  return (
    <>{groups.map(g => <span key={g} style={tagStyle}>{g}</span>)}</>
  );
}

export default function Staff() {
  const [staff, setStaff]       = useState<StaffMember[]>([]);
  const [loading, setLoading]   = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [newPerms, setNewPerms] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError]       = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editPerms, setEditPerms] = useState<string[]>([]);

  const currentUsername = localStorage.getItem('username');

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try { setStaff(await getStaff()); } finally { setLoading(false); }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 6) { setError('Пароль должен быть не менее 6 символов'); return; }
    if (newPerms.length === 0) { setError('Выберите хотя бы одно право'); return; }
    setCreating(true);
    try {
      const member = await createStaff(username.trim(), password, newPerms);
      setStaff(s => [...s, member]);
      setUsername(''); setPassword(''); setNewPerms([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка');
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(id: number, active: boolean) {
    const updated = await updateStaff(id, { active: !active });
    setStaff(s => s.map(m => m.id === id ? updated : m));
  }

  async function savePerms(id: number) {
    const updated = await updateStaff(id, { permissions: editPerms });
    setStaff(s => s.map(m => m.id === id ? updated : m));
    setEditingId(null);
  }

  async function handleDelete(id: number, name: string) {
    if (!confirm(`Удалить аккаунт "${name}"?`)) return;
    await deleteStaff(id);
    setStaff(s => s.filter(m => m.id !== id));
  }

  const activeCount = staff.filter(m => m.active).length;

  return (
    <div style={{ padding: 28, maxWidth: 900 }}>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ margin: 0, fontSize: 28 }}>Персонал</h1>
        <p style={{ color: '#888', marginTop: 6 }}>{staff.length} сотрудников · {activeCount} активных</p>
      </div>

      {/* ── Создание ── */}
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24, marginBottom: 32 }}>
        <h2 style={{ fontSize: 18, marginBottom: 4 }}>Новый сотрудник</h2>
        <p style={{ color: '#888', fontSize: 13, marginBottom: 20 }}>
          Выберите только те права, которые нужны для работы. Лишний доступ — лишний риск.
        </p>

        {error && (
          <div style={{ background: '#ffeaea', borderLeft: '4px solid #b40000', padding: '10px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14, color: '#b40000' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleCreate}>
          <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 180 }}>
              <label style={labelStyle}>Логин</label>
              <input value={username} onChange={e => setUsername(e.target.value)}
                placeholder="например: ivan_manager" required style={inputStyle} />
              <p style={hintStyle}>Латинские буквы и цифры, без пробелов</p>
            </div>
            <div style={{ flex: 1, minWidth: 180 }}>
              <label style={labelStyle}>Пароль</label>
              <div style={{ position: 'relative' }}>
                <input type={showPass ? 'text' : 'password'} value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Не менее 6 символов" required
                  style={{ ...inputStyle, paddingRight: 40 }} />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#aaa' }}>
                  {showPass
                    ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22"/></svg>
                    : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  }
                </button>
              </div>
              <p style={hintStyle}>Передайте пароль сотруднику лично или в зашифрованном сообщении</p>
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={{ ...labelStyle, marginBottom: 12 }}>Права доступа</label>
            <PermissionEditor value={newPerms} onChange={setNewPerms} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button type="submit" disabled={creating}
              style={{ padding: '11px 28px', borderRadius: 10, background: '#1a1a1a', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
              {creating ? 'Создание...' : '+ Создать сотрудника'}
            </button>
            {newPerms.length > 0 && (
              <span style={{ fontSize: 13, color: '#888' }}>Выбрано прав: {newPerms.length}</span>
            )}
          </div>
        </form>
      </div>

      {/* ── Список ── */}
      <h2 style={{ fontSize: 18, marginBottom: 16 }}>Сотрудники</h2>
      {loading ? <p style={{ color: '#888' }}>Загрузка...</p> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 40 }}>
          {staff.map(m => {
            const isSelf = m.username === currentUsername;
            const isSuperAdmin = m.permissions.includes('*');
            const isEditing = editingId === m.id;

            return (
              <div key={m.id} style={{
                background: isSelf ? 'rgba(0,136,204,0.06)' : 'var(--surface)',
                border: `1px solid ${isSelf ? 'rgba(0,136,204,0.25)' : 'var(--border)'}`,
                borderRadius: 14, padding: '16px 20px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 160 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15 }}>{m.username}</strong>
                      {isSelf && <span style={{ fontSize: 11, background: '#0088cc22', color: '#0088cc', padding: '2px 8px', borderRadius: 10, fontWeight: 700 }}>Вы</span>}
                      {!m.active && <span style={{ fontSize: 11, background: 'rgba(180,0,0,0.1)', color: '#b40000', padding: '2px 8px', borderRadius: 10, fontWeight: 700 }}>Деактивирован</span>}
                      {isSuperAdmin && <span style={{ fontSize: 11, background: '#b4000018', color: '#b40000', padding: '2px 8px', borderRadius: 10, fontWeight: 700 }}>Главный</span>}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <PermTags perms={m.permissions} />
                    </div>
                  </div>

                  {!isSelf && !isSuperAdmin && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button onClick={() => { setEditingId(isEditing ? null : m.id); setEditPerms([...m.permissions]); }}
                        style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid #e0e0e0', cursor: 'pointer', fontSize: 12, fontWeight: 600, background: isEditing ? '#1a1a1a' : '#fff', color: isEditing ? '#fff' : '#333' }}>
                        {isEditing ? 'Отмена' : 'Изменить права'}
                      </button>
                      <button onClick={() => toggleActive(m.id, m.active)}
                        style={{ padding: '6px 14px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600,
                          background: m.active ? '#fff3cd' : '#e8f4e8', color: m.active ? '#856404' : '#22a06b' }}>
                        {m.active ? 'Деактивировать' : 'Активировать'}
                      </button>
                      <button onClick={() => handleDelete(m.id, m.username)}
                        style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: 'rgba(180,0,0,0.1)', color: '#b40000', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
                        Удалить
                      </button>
                    </div>
                  )}
                </div>

                {/* Редактор прав */}
                {isEditing && (
                  <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
                    <PermissionEditor value={editPerms} onChange={setEditPerms} />
                    <button onClick={() => savePerms(m.id)}
                      style={{ marginTop: 14, padding: '9px 24px', borderRadius: 10, background: '#1a1a1a', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700 }}>
                      Сохранить права
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const tagStyle: React.CSSProperties = {
  fontSize: 11, padding: '2px 9px', borderRadius: 10, fontWeight: 600,
  background: 'var(--bg)', color: 'var(--text-2)', display: 'inline-block', marginRight: 4,
};
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text-2)', marginBottom: 6 };
const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border)', fontSize: 14, boxSizing: 'border-box' };
const hintStyle: React.CSSProperties = { fontSize: 11, color: 'var(--text-3)', marginTop: 5 };
