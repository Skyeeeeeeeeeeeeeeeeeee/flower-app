import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getLots, deleteLot, Lot } from '../api';
import styles from './Lots.module.css';

const CATEGORY_LABELS: Record<string, string> = {
  authorbouquet: 'Авторские лоты',
  mono:          'Моно и Дуо',
  interior:      'Интерьерные',
  flowerbags:    'Композиции',
  weddingday:    'Свадебная коллекция',
  accessories:   'Открытки / Подарки',
  balloons:      'Шары',
  flowersubscription: 'Подписка',
};

export default function Lots() {
  const navigate = useNavigate();
  const [lots, setLots] = useState<Lot[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [outOfStockOnly, setOutOfStockOnly] = useState(false);

  async function load() {
    setLoading(true);
    try { setLots(await getLots()); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function handleDelete(id: number, title: string) {
    if (!confirm(`Удалить «${title}»?`)) return;
    await deleteLot(id);
    setLots((prev) => prev.filter((l) => l.id !== id));
  }

  const filtered = lots.filter((l) => {
    const matchSearch   = l.title.toLowerCase().includes(search.toLowerCase());
    const matchCategory = !categoryFilter || l.category === categoryFilter;
    const matchStock    = !outOfStockOnly || !l.inStock;
    return matchSearch && matchCategory && matchStock;
  });

  return (
    <div style={{ padding: 28, maxWidth: 1100 }}>
      <div className={styles.header}>
        <h1 className={styles.title}>Товары</h1>
        <button className={styles.addBtn} onClick={() => navigate('/lots/new')}>
          + Добавить товар
        </button>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20, alignItems: 'center' }}>
        <input
          className={styles.search}
          placeholder="Поиск по названию..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ margin: 0, width: 260 }}
        />
        <select
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          style={{ width: 200, padding: '8px 10px', borderRadius: 8, border: '1.5px solid var(--border)', fontSize: 13 }}
        >
          <option value="">Все категории</option>
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
        <button
          onClick={() => setOutOfStockOnly(v => !v)}
          style={{
            padding: '8px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600, border: 'none', cursor: 'pointer',
            background: outOfStockOnly ? 'var(--text)' : 'var(--bg)',
            color: outOfStockOnly ? 'var(--surface)' : 'var(--text-2)',
          }}>
          Нет в наличии
        </button>
        {(search || categoryFilter || outOfStockOnly) && (
          <button onClick={() => { setSearch(''); setCategoryFilter(''); setOutOfStockOnly(false); }}
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 12, background: 'var(--surface)', color: 'var(--text-3)' }}>
            Сбросить
          </button>
        )}
        <span style={{ fontSize: 13, color: 'var(--text-3)', marginLeft: 'auto' }}>{filtered.length} товаров</span>
      </div>

      {loading ? (
        <p className={styles.empty}>Загрузка...</p>
      ) : filtered.length === 0 ? (
        <p className={styles.empty}>Товаров не найдено</p>
      ) : (
        <div className={styles.grid}>
          {filtered.map((lot) => (
            <div key={lot.id} className={styles.card}>
              <div className={styles.imgWrap}>
                {lot.images[0] ? (
                  <img src={lot.images[0]} alt={lot.title} className={styles.img} />
                ) : (
                  <div className={styles.noImg}>Нет фото</div>
                )}
                {!lot.inStock && <span className={styles.outBadge}>Нет в наличии</span>}
              </div>
              <div className={styles.info}>
                <div className={styles.category}>
                  {CATEGORY_LABELS[lot.category] ?? lot.category}
                </div>
                <div className={styles.lotTitle}>{lot.title}</div>
                <div className={styles.price}>{lot.price.toLocaleString('ru')} ₽</div>
              </div>
              <div className={styles.actions}>
                <button className={styles.editBtn} onClick={() => navigate(`/lots/${lot.id}`)}>
                  Изменить
                </button>
                <button className={styles.delBtn} onClick={() => handleDelete(lot.id, lot.title)}>
                  Удалить
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
