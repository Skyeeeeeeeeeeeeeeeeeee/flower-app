import { useEffect, useRef, useState, FormEvent, ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getLot, createLot, updateLot, Lot } from '../api';
import styles from './LotEdit.module.css';

const CATEGORIES = [
  { value: 'authorbouquet',      label: 'Авторские лоты' },
  { value: 'mono',               label: 'Моно и Дуо' },
  { value: 'interior',           label: 'Интерьерные лоты' },
  { value: 'flowerbags',         label: 'Композиции' },
  { value: 'weddingday',         label: 'Свадебная коллекция' },
  { value: 'accessories',        label: 'Открытки / Подарки' },
  { value: 'balloons',           label: 'Шары' },
  { value: 'flowersubscription', label: 'Цветочная подписка' },
];

export default function LotEdit() {
  const { id } = useParams<{ id?: string }>();
  const isNew = !id;
  const navigate = useNavigate();

  const [title, setTitle]       = useState('');
  const [description, setDesc]  = useState('');
  const [price, setPrice]       = useState('');
  const [category, setCategory] = useState('authorbouquet');
  const [inStock, setInStock]   = useState(true);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isNew) {
      getLot(Number(id)).then((lot: Lot) => {
        setTitle(lot.title);
        setDesc(lot.description ?? '');
        setPrice(String(lot.price));
        setCategory(lot.category);
        setInStock(lot.inStock);
        setExistingImages(lot.images);
      });
    }
  }, [id, isNew]);

  function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setNewFiles((prev) => [...prev, ...files]);
    setPreviews((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
  }

  function removeExisting(img: string) {
    setExistingImages((prev) => prev.filter((i) => i !== img));
  }

  function removeNew(index: number) {
    setNewFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('description', description);
      fd.append('price', price);
      fd.append('category', category);
      fd.append('inStock', String(inStock));
      fd.append('keepImages', JSON.stringify(existingImages));
      newFiles.forEach((f) => fd.append('images', f));

      if (isNew) {
        await createLot(fd);
      } else {
        await updateLot(Number(id), fd);
      }
      navigate('/lots');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <button className={styles.back} onClick={() => navigate('/lots')}>← Назад</button>
        <h1 className={styles.title}>{isNew ? 'Новый товар' : 'Редактировать товар'}</h1>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        {error && <div className={styles.error}>{error}</div>}

        <div className={styles.row}>
          <div className={styles.field}>
            <label>Название *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Авторский букет №1" />
          </div>
          <div className={styles.field}>
            <label>Цена (₽) *</label>
            <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} required min="0" placeholder="4900" />
          </div>
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <label>Категория *</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div className={styles.field}>
            <label>Наличие</label>
            <div className={styles.toggle}>
              <input
                type="checkbox"
                id="inStock"
                checked={inStock}
                onChange={(e) => setInStock(e.target.checked)}
              />
              <label htmlFor="inStock" className={styles.toggleLabel}>
                {inStock ? 'В наличии' : 'Нет в наличии'}
              </label>
            </div>
          </div>
        </div>

        <div className={styles.field}>
          <label>Описание</label>
          <textarea
            value={description}
            onChange={(e) => setDesc(e.target.value)}
            rows={4}
            placeholder="Описание букета..."
          />
        </div>

        <div className={styles.field}>
          <label>Фотографии</label>
          <div className={styles.imageGrid}>
            {existingImages.map((img) => (
              <div key={img} className={styles.imgThumb}>
                <img src={img} alt="" />
                <button type="button" className={styles.removeImg} onClick={() => removeExisting(img)}>×</button>
              </div>
            ))}
            {previews.map((src, i) => (
              <div key={`new-${i}`} className={styles.imgThumb}>
                <img src={src} alt="" />
                <button type="button" className={styles.removeImg} onClick={() => removeNew(i)}>×</button>
                <span className={styles.newBadge}>Новое</span>
              </div>
            ))}
            <button type="button" className={styles.addPhoto} onClick={() => fileRef.current?.click()}>
              + Добавить фото
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={handleFiles} />
        </div>

        <div className={styles.footer}>
          <button type="button" className={styles.cancelBtn} onClick={() => navigate('/lots')}>Отмена</button>
          <button type="submit" className={styles.saveBtn} disabled={loading}>
            {loading ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </form>
    </div>
  );
}
