import {
  byName,
  formatCLP,
  formatCompactCLP,
  formatMonthTitle,
  formatShortDate,
  joinNames,
  normalizeText,
  parseAmountInput,
  tintColor
} from './format.utils';
import { sectionForUrl } from '../../layout/shell/shell.component';
import { rangeMonths } from '../../history/history.component';

describe('format.utils', () => {
  it('formatea montos en CLP con separador de miles', () => {
    expect(formatCLP(1630000)).toBe('$1.630.000');
    expect(formatCLP(-2500.4)).toBe('-$2.500');
    expect(formatCLP(450000, false)).toBe('450.000');
    expect(formatCLP(null)).toBe('$0');
  });

  it('abrevia montos para las etiquetas del gráfico', () => {
    expect(formatCompactCLP(531420, 'es-CL')).toBe('$531k');
    expect(formatCompactCLP(1630000, 'es-CL')).toBe('$1,6M');
    expect(formatCompactCLP(1630000, 'en-US')).toBe('$1.6M');
    expect(formatCompactCLP(0, 'es-CL')).toBe('');
  });

  it('lee montos escritos por el usuario', () => {
    expect(parseAmountInput('450.000')).toBe(450000);
    expect(parseAmountInput('$ 12a3')).toBe(123);
    expect(parseAmountInput('')).toBe(0);
  });

  it('arma el título del mes sin "de" y con mayúscula inicial', () => {
    expect(formatMonthTitle('2026-11', 'es-CL')).toBe('Noviembre 2026');
    expect(formatMonthTitle('2026-11', 'en-US')).toBe('November 2026');
  });

  it('formatea fechas cortas en hora local', () => {
    expect(formatShortDate('2026-11-03', 'es-CL')).toBe('3 nov');
    expect(formatShortDate(null, 'es-CL')).toBe('');
  });

  it('busca sin distinguir mayúsculas ni tildes', () => {
    expect(normalizeText('  Teléfono ')).toBe('telefono');
    expect(normalizeText('TELEFONO')).toBe(normalizeText('teléfono'));
  });

  it('ordena alfabéticamente según el idioma', () => {
    const list = [{ name: 'Teléfono' }, { name: 'agua' }, { name: 'Arriendo' }, { name: 'Luz' }];
    expect(list.sort(byName('es')).map((s) => s.name)).toEqual(['agua', 'Arriendo', 'Luz', 'Teléfono']);
  });

  it('deriva el fondo suave del color de la cuenta', () => {
    expect(tintColor('#1D4ED8')).toBe('rgba(29, 78, 216, 0.12)');
    expect(tintColor('#fff')).toBe('rgba(255, 255, 255, 0.12)');
    expect(tintColor('rebeccapurple')).toContain('color-mix');
  });

  it('une nombres con "y"', () => {
    expect(joinNames(['Gas'], 'y')).toBe('Gas');
    expect(joinNames(['Agua', 'Gas', 'Luz'], 'y')).toBe('Agua, Gas y Luz');
  });
});

describe('sectionForUrl', () => {
  it('marca Ajustes también en formularios de cuentas y perfil', () => {
    expect(sectionForUrl('/dashboard')).toBe('month');
    expect(sectionForUrl('/incomes/new?month=2026-11')).toBe('incomes');
    expect(sectionForUrl('/history?tab=ingresos')).toBe('history');
    expect(sectionForUrl('/services/edit/3')).toBe('settings');
    expect(sectionForUrl('/profile?tab=password')).toBe('settings');
    expect(sectionForUrl('/auth/login')).toBeNull();
  });
});

describe('rangeMonths', () => {
  it('calcula los rangos rápidos del historial', () => {
    expect(rangeMonths('6m', '2026-11')).toEqual({ start: '2026-06', end: '2026-11' });
    expect(rangeMonths('12m', '2026-11')).toEqual({ start: '2025-12', end: '2026-11' });
    expect(rangeMonths('year', '2026-11')).toEqual({ start: '2026-01', end: '2026-11' });
  });
});
