import { BrowserRouter, Routes, Route, Navigate, NavLink, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { getOrders, Order } from './api';
import Login     from './pages/Login';
import Dashboard from './pages/Dashboard';
import Lots      from './pages/Lots';
import LotEdit   from './pages/LotEdit';
import Orders        from './pages/Orders';
import OrdersArchive from './pages/OrdersArchive';
import Customers from './pages/Customers';
import Stats     from './pages/Stats';
import Promos    from './pages/Promos';
import Staff     from './pages/Staff';
import Logs      from './pages/Logs';
import Help      from './pages/Help';
import Loyalty    from './pages/Loyalty';
import Inventory  from './pages/Inventory';
import Reports    from './pages/Reports';
import styles    from './App.module.css';

export const ROLE_INFO: Record<string, { label: string; color: string; pages: string[] }> = {
  superadmin: { label: 'Главный администратор', color: '#b40000', pages: ['dashboard', 'lots', 'orders', 'archive', 'customers', 'loyalty', 'stats', 'reports', 'promos', 'inventory', 'staff', 'logs', 'help'] },
  manager:    { label: 'Менеджер',              color: '#0088cc', pages: ['dashboard', 'orders', 'archive', 'customers', 'loyalty', 'stats', 'reports', 'promos', 'help'] },
  editor:     { label: 'Редактор',              color: '#22a06b', pages: ['dashboard', 'lots', 'stats', 'help'] },
  operator:   { label: 'Оператор',              color: '#f0a500', pages: ['dashboard', 'orders', 'archive', 'inventory', 'stats', 'help'] },
};

export function getRole() { return localStorage.getItem('role') ?? 'admin'; }
export function getPermissions(): string[] {
  try { return JSON.parse(localStorage.getItem('permissions') ?? '[]'); } catch { return []; }
}
export function hasPerm(perm: string): boolean {
  const p = getPermissions();
  return p.includes('*') || p.includes(perm);
}

const PAGE_PERMS: Record<string, string> = {
  dashboard: '', lots: 'lots.view', orders: 'orders.view', archive: 'orders.view',
  customers: 'customers.view', loyalty: 'customers.view',
  stats: 'stats.view', reports: 'stats.view', promos: 'orders.edit',
  inventory: 'orders.edit', staff: 'staff.manage', logs: 'logs.view', help: '',
};

function isAuth() { return !!localStorage.getItem('token'); }
function canAccess(page: string) {
  const perm = PAGE_PERMS[page];
  if (!perm) return true;
  return hasPerm(perm);
}
function firstPage() {
  const pages = ['dashboard', 'lots', 'orders', 'customers', 'loyalty', 'stats', 'promos', 'staff', 'logs', 'help'];
  return pages.find(p => canAccess(p)) ?? 'help';
}

// SVG иконки
const Icons: Record<string, JSX.Element> = {
  dashboard: <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  lots:      <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M4 7h16M4 12h16M4 17h10"/></svg>,
  orders:    <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  archive:   <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>,
  inventory: <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M20 7H4a2 2 0 00-2 2v6a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z"/><path d="M16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16"/></svg>,
  reports:   <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  customers: <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>,
  stats:     <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  promos:    <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z"/></svg>,
  staff:     <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>,
  logs:      <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 15.5"/></svg>,
  help:      <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3M12 17h.01"/></svg>,
  loyalty:   <svg className={styles.linkIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>,
};

const NAV_SECTIONS = [
  { label: 'Основное',   items: [
    { to: '/dashboard', label: 'Главная',    page: 'dashboard' },
    { to: '/orders',         label: 'Заказы',   page: 'orders' },
    { to: '/orders/archive', label: 'История',  page: 'archive' },
    { to: '/lots',      label: 'Товары',     page: 'lots' },
    { to: '/customers', label: 'Клиенты',    page: 'customers' },
    { to: '/loyalty',   label: 'Лояльность', page: 'loyalty' },
  ]},
  { label: 'Аналитика',  items: [
    { to: '/stats',     label: 'Статистика', page: 'stats' },
    { to: '/reports',   label: 'Финансы',    page: 'reports' },
    { to: '/promos',    label: 'Промокоды',  page: 'promos' },
  ]},
  { label: 'Операции',   items: [
    { to: '/inventory', label: 'Склад',      page: 'inventory' },
  ]},
  { label: 'Управление', items: [
    { to: '/staff',     label: 'Персонал',   page: 'staff' },
    { to: '/logs',      label: 'Логи',       page: 'logs' },
    { to: '/help',      label: 'Справка',    page: 'help' },
  ]},
];

// ── Уведомления о новых заказах ──────────────────────────────────────

interface OrderNotif {
  uid: string;
  orderId: number;
  name: string;
  total: number;
}

function playNotifSound() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    ([[0, 880], [0.18, 1100]] as [number, number][]).forEach(([delay, freq]) => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.35);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.4);
    });
  } catch {}
}

function OrderToasts({ items, onClose, onOpen }: {
  items: OrderNotif[];
  onClose: (uid: string) => void;
  onOpen: () => void;
}) {
  if (items.length === 0) return null;
  return (
    <div style={{ position: 'fixed', bottom: 84, right: 28, zIndex: 200, display: 'flex', flexDirection: 'column-reverse', gap: 8 }}>
      {items.map(n => (
        <div
          key={n.uid}
          onClick={() => { onOpen(); onClose(n.uid); }}
          style={{
            background: '#111827', color: '#fff', borderRadius: 14,
            padding: '14px 16px', boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
            display: 'flex', alignItems: 'center', gap: 12,
            minWidth: 280, cursor: 'pointer',
            animation: 'notifIn 0.35s cubic-bezier(0.34,1.56,0.64,1)',
          }}
        >
          <div style={{
            width: 38, height: 38, borderRadius: 10, background: '#b40000', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
          }}>🔔</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>Новый заказ #{n.orderId}</div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)' }}>
              {n.name} · {n.total.toLocaleString('ru-RU')} ₽
            </div>
          </div>
          <button
            onClick={e => { e.stopPropagation(); onClose(n.uid); }}
            style={{
              background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)',
              fontSize: 16, cursor: 'pointer', padding: '2px 6px', flexShrink: 0,
            }}
          >✕</button>
        </div>
      ))}
    </div>
  );
}

function ScrollToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main) return;
    const onScroll = () => setVisible(main.scrollTop > 300);
    main.addEventListener('scroll', onScroll);
    return () => main.removeEventListener('scroll', onScroll);
  }, []);
  if (!visible) return null;
  return (
    <button
      onClick={() => document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })}
      style={{
        position: 'fixed', bottom: 28, right: 28, zIndex: 100,
        width: 44, height: 44, borderRadius: '50%',
        background: '#1a1a1a', color: '#fff', border: 'none',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 4px 16px rgba(0,0,0,0.18)', cursor: 'pointer', fontSize: 18,
      }}>
      ↑
    </button>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const role     = getRole();
  const info     = ROLE_INFO[role];
  const username = localStorage.getItem('username') ?? 'admin';
  const [dark, setDark]           = useState(() => localStorage.getItem('theme') === 'dark');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifs, setNotifs]       = useState<OrderNotif[]>([]);
  const knownIds              = useRef<Set<number> | null>(null);
  const blinkRef              = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  // Мигание вкладки
  useEffect(() => {
    if (notifs.length > 0) {
      let show = true;
      blinkRef.current = setInterval(() => {
        document.title = show ? `(${notifs.length}) 🔔 Новый заказ!` : 'Цветочный клуб';
        show = !show;
      }, 900);
    } else {
      if (blinkRef.current) { clearInterval(blinkRef.current); blinkRef.current = null; }
      document.title = 'Цветочный клуб';
    }
    return () => { if (blinkRef.current) clearInterval(blinkRef.current); };
  }, [notifs.length]);

  // Поллинг новых заказов каждые 30 сек
  useEffect(() => {
    async function check() {
      try {
        const orders = await getOrders();
        if (knownIds.current === null) {
          knownIds.current = new Set(orders.map((o: Order) => o.id));
          return;
        }
        const fresh = orders.filter((o: Order) => o.status === 'new' && !knownIds.current!.has(o.id));
        if (fresh.length > 0) {
          fresh.forEach((o: Order) => knownIds.current!.add(o.id));
          playNotifSound();
          setNotifs(prev => [
            ...prev,
            ...fresh.map((o: Order) => ({ uid: `${o.id}-${Date.now()}`, orderId: o.id, name: o.name, total: o.total })),
          ]);
        }
      } catch {}
    }
    check();
    const iv = setInterval(check, 30_000);
    return () => clearInterval(iv);
  }, []);

  function logout() {
    ['token', 'role', 'username', 'permissions'].forEach(k => localStorage.removeItem(k));
    navigate('/login');
  }

  return (
    <div className={styles.layout}>
      {/* Мобильный хедер */}
      <div className={styles.mobileHeader}>
        <button className={styles.hamburger} onClick={() => setSidebarOpen(o => !o)} aria-label="Меню">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            {sidebarOpen
              ? <><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>
              : <><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></>
            }
          </svg>
        </button>
        <img src="/logo.png" alt="Цветочный клуб" className={styles.mobileLogo} />
      </div>

      {/* Overlay */}
      {sidebarOpen && <div className={styles.overlay} onClick={() => setSidebarOpen(false)} />}

      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''}`}>
        {/* Лого */}
        <div className={styles.brand}>
          <img src="/logo.png" alt="Цветочный клуб" className={styles.brandLogo} />
          <div className={styles.brandSub}>Панель управления</div>
        </div>

        {/* Навигация по секциям */}
        {NAV_SECTIONS.map(section => {
          const visible = section.items.filter(i => canAccess(i.page));
          if (visible.length === 0) return null;
          return (
            <div key={section.label} className={styles.navSection}>
              <div className={styles.navLabel}>{section.label}</div>
              <nav className={styles.nav}>
                {visible.map(item => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => isActive ? styles.activeLink : styles.link}
                    onClick={() => setSidebarOpen(false)}
                  >
                    {Icons[item.page]}
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </div>
          );
        })}

        {/* Пользователь */}
        <div className={styles.sidebarBottom}>
          <div className={styles.userRow}>
            <div className={styles.userAvatar}>{username[0]?.toUpperCase()}</div>
            <div>
              <div className={styles.userName}>{username}</div>
              <div className={styles.userRole}>{info?.label ?? role}</div>
            </div>
          </div>
          {/* Тёмная тема */}
          <button
            onClick={() => setDark(d => !d)}
            style={{
              width: '100%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)',
              color: 'rgba(255,255,255,0.4)', borderRadius: 9, padding: '8px 12px',
              fontSize: 12.5, justifyContent: 'flex-start', gap: 8, letterSpacing: '-0.01em',
            }}>
            {dark
              ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
              : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>
            }
            {dark ? 'Светлая тема' : 'Тёмная тема'}
          </button>

          <button className={styles.logout} onClick={logout}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>
            </svg>
            Выйти
          </button>
        </div>
      </aside>

      <main className={styles.main} style={{ marginLeft: 240 }}>
        {children}
      </main>
      <ScrollToTop />
      <OrderToasts
        items={notifs}
        onClose={uid => setNotifs(prev => prev.filter(n => n.uid !== uid))}
        onOpen={() => navigate('/orders')}
      />
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  return isAuth() ? <>{children}</> : <Navigate to="/login" replace />;
}
function GuardedPage({ page, children }: { page: string; children: React.ReactNode }) {
  if (!canAccess(page)) return <Navigate to={`/${firstPage()}`} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/*" element={
          <ProtectedRoute>
            <Layout>
              <Routes>
                <Route path="/dashboard"  element={<GuardedPage page="dashboard"><Dashboard /></GuardedPage>} />
                <Route path="/lots"       element={<GuardedPage page="lots"><Lots /></GuardedPage>} />
                <Route path="/lots/new"   element={<GuardedPage page="lots"><LotEdit /></GuardedPage>} />
                <Route path="/lots/:id"   element={<GuardedPage page="lots"><LotEdit /></GuardedPage>} />
                <Route path="/orders"         element={<GuardedPage page="orders"><Orders /></GuardedPage>} />
                <Route path="/orders/archive" element={<GuardedPage page="archive"><OrdersArchive /></GuardedPage>} />
                <Route path="/customers"  element={<GuardedPage page="customers"><Customers /></GuardedPage>} />
                <Route path="/loyalty"    element={<GuardedPage page="loyalty"><Loyalty /></GuardedPage>} />
                <Route path="/inventory" element={<GuardedPage page="inventory"><Inventory /></GuardedPage>} />
                <Route path="/reports"   element={<GuardedPage page="reports"><Reports /></GuardedPage>} />
                <Route path="/stats"      element={<GuardedPage page="stats"><Stats /></GuardedPage>} />
                <Route path="/promos"     element={<GuardedPage page="promos"><Promos /></GuardedPage>} />
                <Route path="/staff"      element={<GuardedPage page="staff"><Staff /></GuardedPage>} />
                <Route path="/logs"       element={<GuardedPage page="logs"><Logs /></GuardedPage>} />
                <Route path="/help"       element={<GuardedPage page="help"><Help /></GuardedPage>} />
                <Route path="*"           element={<Navigate to={`/${firstPage()}`} replace />} />
              </Routes>
            </Layout>
          </ProtectedRoute>
        } />
      </Routes>
    </BrowserRouter>
  );
}
