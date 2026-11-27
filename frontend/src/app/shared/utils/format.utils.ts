/**
 * Utilidades de formato compartidas por las pantallas (montos, meses, textos y colores).
 * Las fechas se interpretan en hora LOCAL usando las utilidades de date.utils.
 */
import { parseLocalDate, parseYearMonth } from './date.utils';

/** Monto en pesos chilenos: $1.234.567 (sin decimales, punto como separador de miles). */
export function formatCLP(amount: number | null | undefined, withSymbol = true): string {
  if (amount === null || amount === undefined || isNaN(amount)) return withSymbol ? '$0' : '0';
  const rounded = Math.round(amount);
  const digits = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${rounded < 0 ? '-' : ''}${withSymbol ? '$' : ''}${digits}`;
}

/** Monto abreviado para etiquetas de gráficos: $531k / $1,6M (separador decimal según idioma). */
export function formatCompactCLP(amount: number, locale: string): string {
  if (!amount) return '';
  const sign = amount < 0 ? '-' : '';
  const value = Math.abs(amount);
  if (value >= 1_000_000) {
    const millions = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(
      value / 1_000_000
    );
    return `${sign}$${millions}M`;
  }
  if (value >= 1000) return `${sign}$${Math.round(value / 1000)}k`;
  return `${sign}$${Math.round(value)}`;
}

/** Extrae el número entero de un texto escrito por el usuario ("450.000" → 450000). */
export function parseAmountInput(value: string | null | undefined): number {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

/** Primera letra en mayúscula según el idioma. */
export function capitalizeFirst(text: string, locale: string): string {
  return text ? text.charAt(0).toLocaleUpperCase(locale) + text.slice(1) : text;
}

/** Nombre del mes ('noviembre' / 'November' o 'nov' / 'Nov'). */
export function formatMonthName(yearMonth: string, locale: string, style: 'long' | 'short' = 'long'): string {
  const name = new Intl.DateTimeFormat(locale, { month: style }).format(parseYearMonth(yearMonth));
  return name.replace(/\.$/, '');
}

/** Título de mes: "Noviembre 2026" / "November 2026" (sin el "de" de es-CL). */
export function formatMonthTitle(yearMonth: string, locale: string): string {
  const year = yearMonth.slice(0, 4);
  return `${capitalizeFirst(formatMonthName(yearMonth, locale, 'long'), locale)} ${year}`;
}

/** Fecha corta: "3 nov" / "Nov 3". */
export function formatShortDate(iso: string | null | undefined, locale: string): string {
  const date = parseLocalDate(iso);
  if (!date) return '';
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' })
    .format(date)
    .replace(/\./g, '');
}

/** Normaliza para buscar sin distinguir mayúsculas ni tildes ("Teléfono" → "telefono"). */
export function normalizeText(text: string | null | undefined): string {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** Comparador alfabético (A-Z) según el idioma, sin distinguir mayúsculas ni tildes. */
export function byName<T extends { name: string }>(lang: string): (a: T, b: T) => number {
  return (a, b) => a.name.localeCompare(b.name, lang, { sensitivity: 'base' });
}

/**
 * Fondo suave a partir del color de una cuenta (~12% de opacidad).
 * Acepta #RGB / #RRGGBB; para otros formatos usa color-mix.
 */
export function tintColor(color: string | null | undefined, alpha = 0.12): string {
  const value = (color || '').trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (!value) return 'var(--line)';
  return `color-mix(in srgb, ${value} ${Math.round(alpha * 100)}%, transparent)`;
}

/** Une nombres: "Gas", "Gas y Luz", "Agua, Gas y Luz". */
export function joinNames(names: string[], andWord: string): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${andWord} ${names[names.length - 1]}`;
}
