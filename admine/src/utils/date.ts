export const TZ = 'Asia/Novosibirsk';

/** Сегодня в формате YYYY-MM-DD по НСК */
export function todayNsk(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: TZ });
}

/** Дата произвольного значения в формате YYYY-MM-DD по НСК */
export function dateStrNsk(date: Date | string): string {
  return new Date(date).toLocaleDateString('sv-SE', { timeZone: TZ });
}

/** Текущий час по НСК (0–23) */
export function hourNsk(): number {
  return Number(new Date().toLocaleString('en-US', { timeZone: TZ, hour: 'numeric', hour12: false }));
}

/** Форматирование даты по НСК */
export function fmtDate(date: Date | string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Date(date).toLocaleDateString('ru-RU', { timeZone: TZ, ...opts });
}

/** Форматирование даты + времени по НСК */
export function fmtDateTime(date: Date | string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Date(date).toLocaleString('ru-RU', { timeZone: TZ, ...opts });
}

/** Форматирование времени по НСК */
export function fmtTime(date: Date | string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Date(date).toLocaleTimeString('ru-RU', { timeZone: TZ, ...opts });
}
