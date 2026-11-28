import { Component, ElementRef, HostListener, OnInit, afterNextRender, computed, inject, Injector, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { Subject, catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { MonthlyPaymentService } from '../core/services/monthly-payment.service';
import { MonthlyIncomeService } from '../core/services/monthly-income.service';
import { PaymentServiceService } from '../core/services/payment-service.service';
import { LocaleService } from '../core/services/locale.service';
import { IncomeTotalByMonth, PaymentHistoryEntry, PaymentService } from '../core/models';
import { LoadingComponent } from '../shared/components/loading/loading.component';
import { ErrorMessageComponent } from '../shared/components/error-message/error-message.component';
import { addMonths, currentYearMonth, monthsAgo, monthsBetweenInclusive } from '../shared/utils/date.utils';
import {
  byName,
  formatCLP,
  formatCompactCLP,
  formatMonthName,
  formatMonthTitle,
  formatShortDate,
  joinNames,
  normalizeText,
  tintColor
} from '../shared/utils/format.utils';

export type HistoryTab = 'pagos' | 'ingresos';
export type HistoryRange = '6m' | '12m' | 'year';

interface ChipService {
  id: number;
  name: string;
  color: string;
  tint: string;
}

/** Meses (YYYY-MM) del rango elegido, terminando en el mes actual */
export function rangeMonths(range: HistoryRange, today: string = currentYearMonth()): { start: string; end: string } {
  switch (range) {
    case '12m':
      return { start: monthsAgo(today, 11), end: today };
    case 'year':
      return { start: `${today.slice(0, 4)}-01`, end: today };
    default:
      return { start: monthsAgo(today, 5), end: today };
  }
}

interface BarSeg {
  id: number;
  name: string;
  color: string;
  value: number;
}

/** Ordena de mayor a menor y separa las primeras `max` del resto (que se muestra sumado) */
export function splitBreakdown(segs: BarSeg[], max: number) {
  const sorted = [...segs].sort((a, b) => b.value - a.value);
  // Si sobra una sola cuenta se muestra con su nombre en vez de "Otras 1 cuentas"
  if (sorted.length === max + 1) max += 1;
  const rest = sorted.slice(max);
  return {
    breakdown: sorted.slice(0, max),
    restIds: rest.map((s) => s.id),
    restCount: rest.length,
    restTotal: rest.reduce((sum, s) => sum + s.value, 0)
  };
}

/**
 * Historial unificado: Pagos | Ingresos, rangos rápidos y filtro de una o varias cuentas.
 */
@Component({
  selector: 'app-history',
  standalone: true,
  imports: [TranslocoPipe, LoadingComponent, ErrorMessageComponent],
  templateUrl: './history.component.html',
  styleUrls: ['./history.component.scss']
})
export class HistoryComponent implements OnInit {
  private localeService = inject(LocaleService);
  private paymentService = inject(MonthlyPaymentService);
  private incomeService = inject(MonthlyIncomeService);
  private paymentServiceService = inject(PaymentServiceService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  tab = signal<HistoryTab>('pagos');
  range = signal<HistoryRange>('6m');
  selectedIds = signal<number[]>([]);

  services = signal<PaymentService[]>([]);
  history = signal<PaymentHistoryEntry[]>([]);
  incomeTotals = signal<IncomeTotalByMonth[]>([]);
  loading = signal(true);
  loaded = signal(false);
  errorMessage = signal<string | null>(null);

  readonly ranges: { id: HistoryRange; key: string }[] = [
    { id: '6m', key: 'history.range6' },
    { id: '12m', key: 'history.range12' },
    { id: 'year', key: 'history.rangeYear' }
  ];

  /** Disparador de recargas: switchMap cancela respuestas obsoletas */
  private reload$ = new Subject<void>();

  isPayments = computed(() => this.tab() === 'pagos');

  /** Meses del rango en orden cronológico */
  months = computed(() => {
    const { start, end } = rangeMonths(this.range());
    const count = monthsBetweenInclusive(start, end);
    return Array.from({ length: count }, (_, i) => addMonths(start, i));
  });

  /** Cuentas para filtrar (A-Z): activas y las inactivas con pagos en el rango */
  chipServices = computed<ChipService[]>(() => {
    const withHistory = new Set(this.history().map((h) => h.service_id));
    const fromServices = this.services()
      .filter((s) => s.is_active === 1 || withHistory.has(s.id))
      .map((s) => ({ id: s.id, name: s.name, color: s.color, tint: tintColor(s.color) }));
    // Pagos de cuentas que no vinieron en la lista de servicios (por si acaso)
    const known = new Set(fromServices.map((s) => s.id));
    const extra = new Map<number, ChipService>();
    for (const h of this.history()) {
      if (!known.has(h.service_id) && !extra.has(h.service_id)) {
        extra.set(h.service_id, {
          id: h.service_id,
          name: h.service_name,
          color: h.service_color,
          tint: tintColor(h.service_color)
        });
      }
    }
    return [...fromServices, ...extra.values()].sort(byName<ChipService>(this.localeService.lang()));
  });

  hasSelection = computed(() => this.selectedIds().length > 0);

  // --- Selector de cuentas (panel con buscador y casillas) ---
  private host = inject(ElementRef<HTMLElement>);
  private injector = inject(Injector);
  private pickerTrigger = viewChild<ElementRef<HTMLButtonElement>>('pickerTrigger');
  private pickerSearch = viewChild<ElementRef<HTMLInputElement>>('pickerSearch');
  pickerOpen = signal(false);
  pickerQuery = signal('');

  /** Cuentas que coinciden con lo escrito (sin distinguir tildes ni mayúsculas), A-Z */
  matchingServices = computed(() => {
    const q = normalizeText(this.pickerQuery());
    const all = this.chipServices();
    return q ? all.filter((s) => normalizeText(s.name).includes(q)) : all;
  });

  /** Cuentas elegidas, en orden A-Z */
  selectedServices = computed(() => {
    const ids = new Set(this.selectedIds());
    return this.chipServices().filter((s) => ids.has(s.id));
  });

  /** Cuentas consideradas: las elegidas o todas */
  activeServices = computed(() => {
    const ids = this.selectedIds();
    const all = this.chipServices();
    return ids.length ? all.filter((s) => ids.includes(s.id)) : all;
  });

  /** Pago por cuenta y mes */
  private paymentIndex = computed(() => {
    const index = new Map<string, PaymentHistoryEntry>();
    for (const entry of this.history()) index.set(`${entry.service_id}|${entry.year_month}`, entry);
    return index;
  });

  private incomeIndex = computed(() => {
    const index = new Map<string, number>();
    for (const t of this.incomeTotals()) index.set(t.year_month, t.total);
    return index;
  });

  /** Total por mes de lo que se está viendo (pagos filtrados o ingresos) */
  totals = computed(() => {
    const index = this.paymentIndex();
    const incomes = this.incomeIndex();
    const active = this.activeServices();
    return this.months().map((month) => {
      if (!this.isPayments()) return incomes.get(month) ?? 0;
      return active.reduce((sum, s) => sum + (index.get(`${s.id}|${month}`)?.amount ?? 0), 0);
    });
  });

  /**
   * Promedio mensual: meses con datos, sin contar el mes en curso (aún incompleto)
   * salvo que sea el único con datos.
   */
  average = computed(() => {
    const current = currentYearMonth();
    const values = this.months()
      .map((month, i) => ({ month, value: this.totals()[i] }))
      .filter((m) => m.value > 0);
    const closed = values.filter((m) => m.month !== current);
    const base = closed.length ? closed : values;
    return base.length ? base.reduce((sum, m) => sum + m.value, 0) / base.length : 0;
  });

  selectedNames = computed(() => joinNames(this.activeServices().map((s) => s.name), this.localeService.t('common.and')));

  averageLabel = computed(() => {
    if (!this.isPayments()) return this.localeService.t('history.avgIncomes');
    return this.hasSelection()
      ? this.localeService.t('history.avgOf', { names: this.selectedNames() })
      : this.localeService.t('history.avgPayments');
  });

  filterLabel = computed(() =>
    this.hasSelection()
      ? this.localeService.t('history.filterCount', {
          count: this.selectedIds().length,
          total: this.chipServices().length
        })
      : this.localeService.t('history.filterByAccount')
  );

  chartLabel = computed(() => {
    const months = this.months();
    const locale = this.localeService.locale();
    const from = formatMonthName(months[0], locale, 'long');
    const to = formatMonthName(months[months.length - 1], locale, 'long');
    if (!this.isPayments()) return this.localeService.t('history.chartIncomes', { from, to });
    const names = this.hasSelection() ? this.selectedNames() : this.localeService.t('history.allAccounts');
    return this.localeService.t('history.chartPayments', { names, from, to });
  });

  /** Barras apiladas por mes con el color de cada cuenta */
  bars = computed(() => {
    const months = this.months();
    const totals = this.totals();
    const max = Math.max(...totals, 1);
    const index = this.paymentIndex();
    const active = this.activeServices();
    const locale = this.localeService.locale();
    const current = currentYearMonth();
    const showEvery = months.length > 8 ? 2 : 1;

    const incomeName = this.localeService.t('history.tabIncomes');
    const lastIndex = months.length - 1;

    return months.map((month, i) => {
      const segs = this.isPayments()
        ? active
            .map((s) => ({ id: s.id, name: s.name, color: s.color, value: index.get(`${s.id}|${month}`)?.amount ?? 0 }))
            .filter((seg) => seg.value > 0)
        : totals[i] > 0
          ? [{ id: 0, name: incomeName, color: 'var(--paid)', value: totals[i] }]
          : [];
      const title = formatMonthTitle(month, locale);
      return {
        month,
        title,
        total: totals[i],
        /** Tooltip: las 6 cuentas de mayor monto; el resto se suma en una fila */
        ...splitBreakdown(segs, 6),
        /** Dónde se ancla el tooltip para no salirse por los bordes */
        align: i <= 1 ? 'start' : i >= lastIndex - 1 ? 'end' : 'center',
        ariaLabel: `${title}: ${formatCLP(totals[i])}`,
        label: formatMonthName(month, locale, 'short'),
        showLabel: (months.length - 1 - i) % showEvery === 0,
        value: formatCompactCLP(totals[i], locale),
        /** Alto relativo al mes más alto (el alto máximo lo define el CSS) */
        ratio: totals[i] > 0 ? totals[i] / max : 0,
        empty: totals[i] === 0,
        current: month === current,
        segs
      };
    });
  });

  /** "Por mes": más reciente primero; con filtro, detalle por cuenta */
  rows = computed(() => {
    const months = this.months();
    const totals = this.totals();
    const index = this.paymentIndex();
    const locale = this.localeService.locale();
    const withDetail = this.isPayments() && this.hasSelection();
    const active = this.activeServices();

    return months
      .map((month, i) => ({
        month,
        title: formatMonthTitle(month, locale),
        total: totals[i],
        detail: withDetail
          ? active.map((s) => {
              const entry = index.get(`${s.id}|${month}`);
              return {
                id: s.id,
                name: s.name,
                color: s.color,
                paid: !!entry,
                amount: entry?.amount ?? 0,
                date: entry?.paid_date ? formatShortDate(entry.paid_date, locale) : ''
              };
            })
          : []
      }))
      .reverse();
  });

  constructor() {
    this.reload$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          this.errorMessage.set(null);
          const { start, end } = rangeMonths(this.range());
          const filters = { start_month: start, end_month: end };
          return forkJoin({
            history: this.paymentService.getHistory(filters).pipe(map((data) => data.history)),
            totals: this.incomeService.getTotalsByMonth(filters).pipe(
              map((data) => data.totals),
              catchError(() => of([] as IncomeTotalByMonth[]))
            )
          }).pipe(
            catchError((error) => {
              this.errorMessage.set(error?.message || this.localeService.t('messages.loadError'));
              return of(null);
            })
          );
        }),
        takeUntilDestroyed()
      )
      .subscribe((result) => {
        if (result) {
          this.history.set(result.history);
          this.incomeTotals.set(result.totals);
        }
        this.loading.set(false);
        this.loaded.set(true);
      });

    // La pestaña vive en la URL (?tab=ingresos) para que /history/incomes redirija aquí
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.tab.set(params.get('tab') === 'ingresos' ? 'ingresos' : 'pagos');
    });
  }

  ngOnInit(): void {
    this.paymentServiceService.getServices().subscribe({
      next: (data) => this.services.set(data.services),
      error: () => {}
    });
    this.reload$.next();
  }

  setTab(tab: HistoryTab): void {
    if (tab === this.tab()) return;
    this.tab.set(tab);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tab === 'ingresos' ? 'ingresos' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  /** Flechas izquierda/derecha entre pestañas (patrón tablist) */
  onTabKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next: HistoryTab = this.tab() === 'pagos' ? 'ingresos' : 'pagos';
    this.setTab(next);
    const target = (event.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-tab="${next}"]`);
    target?.focus();
  }

  setRange(range: HistoryRange): void {
    if (range === this.range()) return;
    this.range.set(range);
    this.reload$.next();
  }

  toggleService(id: number): void {
    const current = this.selectedIds();
    this.selectedIds.set(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  }

  clearSelection(): void {
    this.selectedIds.set([]);
  }

  togglePicker(): void {
    if (this.pickerOpen()) {
      this.closePicker(false);
      return;
    }
    this.pickerOpen.set(true);
    // En computador el foco va directo al buscador; en celular no, para no abrir el teclado
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      afterNextRender(() => this.pickerSearch()?.nativeElement.focus(), { injector: this.injector });
    }
  }

  closePicker(returnFocus: boolean): void {
    if (!this.pickerOpen()) return;
    this.pickerOpen.set(false);
    this.pickerQuery.set('');
    if (returnFocus) this.pickerTrigger()?.nativeElement.focus();
  }

  onPickerQuery(event: Event): void {
    this.pickerQuery.set((event.target as HTMLInputElement).value);
  }

  /** Agrega a la selección todas las cuentas que coinciden con la búsqueda */
  selectMatches(): void {
    const ids = new Set(this.selectedIds());
    for (const s of this.matchingServices()) ids.add(s.id);
    this.selectedIds.set([...ids]);
  }

  // --- Tooltip de las barras ---
  /** Mes de la barra con el tooltip abierto */
  activeBar = signal<string | null>(null);
  /** Cuenta bajo el mouse dentro de la barra (se destaca en el tooltip) */
  activeSeg = signal<number | null>(null);

  onBarEnter(month: string, event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.activeBar.set(month);
  }

  onBarLeave(event: PointerEvent): void {
    if (event.pointerType === 'mouse') {
      this.activeBar.set(null);
      this.activeSeg.set(null);
    }
  }

  /** Toque o clic: abre o cierra el tooltip de esa barra */
  onBarClick(month: string, event: MouseEvent): void {
    // Con mouse ya se abrió al pasar por encima: el clic no lo cierra
    if ((event as PointerEvent).pointerType === 'mouse') {
      this.activeBar.set(month);
      return;
    }
    this.activeSeg.set(null);
    this.activeBar.set(this.activeBar() === month ? null : month);
  }

  onSegEnter(id: number, event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.activeSeg.set(id);
  }

  closeBarTooltip(): void {
    this.activeBar.set(null);
    this.activeSeg.set(null);
  }

  /** Cierra el panel del selector o el tooltip al tocar fuera */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.activeBar()) {
      const insideBar = event
        .composedPath()
        .some((el) => el instanceof HTMLElement && el.classList.contains('bars__col'));
      if (!insideBar) this.closeBarTooltip();
    }
    if (!this.pickerOpen()) return;
    const picker = (this.host.nativeElement as HTMLElement).querySelector('.picker');
    // composedPath: el botón "Limpiar" desaparece al tocarlo y contains() ya no lo encontraría
    if (picker && !event.composedPath().includes(picker)) this.closePicker(false);
  }

  isSelected(id: number): boolean {
    return this.selectedIds().includes(id);
  }

  formatAmount(amount: number): string {
    return formatCLP(amount);
  }
}
