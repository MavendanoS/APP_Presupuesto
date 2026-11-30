import { Component, HostListener, OnInit, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { Subject, catchError, forkJoin, of, switchMap } from 'rxjs';
import { MonthlyPaymentService } from '../core/services/monthly-payment.service';
import { MonthlyIncomeService } from '../core/services/monthly-income.service';
import { LocaleService } from '../core/services/locale.service';
import { AmountVisibilityService } from '../core/services/amount-visibility.service';
import { ViewportService } from '../core/services/viewport.service';
import { BudgetSummary, ChecklistItem, MonthlyIncome } from '../core/models';
import { LoadingComponent } from '../shared/components/loading/loading.component';
import { ErrorMessageComponent } from '../shared/components/error-message/error-message.component';
import { BottomSheetComponent } from '../shared/components/bottom-sheet/bottom-sheet.component';
import { MonthSwitcherComponent } from '../shared/components/month-switcher/month-switcher.component';
import { AutofocusDirective } from '../shared/directives/autofocus.directive';
import {
  addMonths,
  currentYearMonth,
  isValidYearMonth,
  lastDayOfMonthISO,
  todayLocalISO
} from '../shared/utils/date.utils';
import {
  byName,
  formatCLP,
  formatMonthName,
  formatMonthTitle,
  formatShortDate,
  normalizeText,
  parseAmountInput,
  tintColor
} from '../shared/utils/format.utils';

/** Cuenta del mes lista para mostrar (con su fondo suave) */
interface MonthItem extends ChecklistItem {
  tint: string;
}

/** Qué se está editando: pagar una cuenta pendiente o cambiar una ya pagada */
type EditMode = 'pay' | 'edit';

const EMPTY_SUMMARY: BudgetSummary['summary'] = {
  total_expected: 0,
  total_paid: 0,
  remaining: 0,
  paid_count: 0,
  total_count: 0,
  total_incomes: 0,
  balance: 0,
  projected_balance: 0
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    RouterModule,
    TranslocoPipe,
    LoadingComponent,
    ErrorMessageComponent,
    BottomSheetComponent,
    MonthSwitcherComponent,
    AutofocusDirective
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  private localeService = inject(LocaleService);
  private paymentService = inject(MonthlyPaymentService);
  private incomeService = inject(MonthlyIncomeService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private amounts = inject(AmountVisibilityService);
  readonly isDesktop = inject(ViewportService).isDesktop;

  loading = signal(true);
  errorMessage = signal<string | null>(null);
  budgetData = signal<BudgetSummary | null>(null);
  /** Ingresos registrados en el mes que se está viendo */
  incomes = signal<MonthlyIncome[]>([]);
  /** Menú de opciones de un ingreso abierto (id del ingreso) */
  incomeMenuFor = signal<number | null>(null);
  currentMonth = signal(currentYearMonth());
  readonly showAmounts = this.amounts.visible;

  /** Meses usados para calcular el monto sugerido (fijo en 3) */
  private readonly avgMonths = 3;

  /** Spinner de página completa solo en la carga inicial (sin datos previos) */
  initialLoading = computed(() => this.loading() && this.budgetData() === null);

  /** Buscador "Buscar cuenta" */
  query = signal('');

  // --- Edición de un pago (hoja inferior en celular, en la fila en computador) ---
  editingId = signal<number | null>(null);
  editMode = signal<EditMode>('pay');
  draft = signal('');
  saving = signal(false);

  /** Disparador de recargas: switchMap cancela respuestas obsoletas */
  private reload$ = new Subject<void>();

  // --- Datos derivados ---
  monthTitle = computed(() => formatMonthTitle(this.currentMonth(), this.localeService.locale()));

  summary = computed(() => this.budgetData()?.summary ?? EMPTY_SUMMARY);

  /** Todas las cuentas del mes en orden alfabético (A-Z) según el idioma */
  items = computed<MonthItem[]>(() => {
    const lang = this.localeService.lang();
    return (this.budgetData()?.checklist ?? [])
      .map((item) => ({ ...item, tint: tintColor(item.color) }))
      .sort(byName<MonthItem>(lang));
  });

  pendingItems = computed(() => this.items().filter((item) => !item.is_paid));
  paidItems = computed(() => this.items().filter((item) => item.is_paid));

  /** Te falta pagar: suma de lo esperado de las cuentas sin pagar */
  pendingTotal = computed(() =>
    this.pendingItems().reduce((sum, item) => sum + (item.effective_expected || 0), 0)
  );
  paidTotal = computed(() => this.summary().total_paid ?? 0);
  totalIncomes = computed(() => this.summary().total_incomes ?? 0);
  projectedBalance = computed(() => this.summary().projected_balance ?? 0);

  hasItems = computed(() => this.items().length > 0);
  allPaid = computed(() => this.hasItems() && this.pendingItems().length === 0);

  private normalizedQuery = computed(() => normalizeText(this.query()));
  private matches = (item: MonthItem) => {
    const q = this.normalizedQuery();
    return !q || normalizeText(item.name).includes(q);
  };
  pendingShown = computed(() => this.pendingItems().filter(this.matches));
  paidShown = computed(() => this.paidItems().filter(this.matches));
  noResults = computed(
    () => !!this.normalizedQuery() && this.pendingShown().length === 0 && this.paidShown().length === 0
  );

  heroLabelKey = computed(() => (this.allPaid() ? 'dashboard.monthUpToDate' : 'dashboard.leftToPay'));

  monthNameLower = computed(() =>
    formatMonthName(this.currentMonth(), this.localeService.locale(), 'long').toLocaleLowerCase(
      this.localeService.locale()
    )
  );

  /** Barras "Flujo del mes": relativas a los ingresos (o al mayor valor si no hay ingresos) */
  flow = computed(() => {
    const income = this.totalIncomes();
    const paid = this.paidTotal();
    const pending = this.pendingTotal();
    const base = income > 0 ? income : Math.max(paid, pending, 1);
    const width = (value: number) => `${Math.min(100, Math.max(2, Math.round((value / base) * 100)))}%`;
    return [
      { key: 'dashboard.incomes', value: income, width: width(income), color: 'var(--paid)' },
      { key: 'dashboard.paid', value: paid, width: width(paid), color: 'var(--ink)' },
      { key: 'dashboard.toPay', value: pending, width: width(pending), color: 'var(--pending)' }
    ];
  });

  /** Última cuenta abierta en la hoja: se conserva mientras la hoja se cierra (animación) */
  sheetItem = signal<MonthItem | null>(null);

  /** Cuenta que se está editando */
  editingItem = computed(() => this.items().find((item) => item.service_id === this.editingId()) ?? null);
  draftAmount = computed(() => parseAmountInput(this.draft()));

  /** La hoja inferior solo se usa en celular */
  sheetOpen = computed(() => !this.isDesktop() && this.editingItem() !== null);

  /** Fecha que se registrará al pagar (misma regla de siempre) */
  payDateLabel = computed(() => {
    const item = this.editingItem();
    const iso = this.editMode() === 'edit' && item?.paid_date ? item.paid_date : this.getPaidDateForViewedMonth();
    const label = formatShortDate(iso, this.localeService.locale());
    return iso === todayLocalISO() ? this.localeService.t('dashboard.todayDate', { date: label }) : label;
  });

  constructor() {
    this.reload$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          this.errorMessage.set(null);
          const month = this.currentMonth();
          const onError = (error: { message?: string }) => {
            this.errorMessage.set(error?.message || this.localeService.t('messages.loadError'));
            return of(null);
          };
          return forkJoin({
            budget: this.paymentService.getBudgetSummary(month, this.avgMonths).pipe(catchError(onError)),
            incomes: this.incomeService.getMonthlySummary(month).pipe(catchError(onError))
          });
        }),
        takeUntilDestroyed()
      )
      .subscribe(({ budget, incomes }) => {
        if (budget) {
          this.budgetData.set(budget);
        }
        if (incomes) {
          this.incomes.set(incomes.incomes ?? []);
        }
        this.loading.set(false);
      });

    // Si se cambia de celular a computador (o al revés) con una edición abierta, se cierra
    effect(() => {
      this.isDesktop();
      this.cancelEdit();
    });
  }

  ngOnInit(): void {
    // Al volver del formulario de ingresos se mantiene el mes (?month=YYYY-MM)
    const monthParam = this.route.snapshot.queryParamMap.get('month');
    if (isValidYearMonth(monthParam)) {
      this.currentMonth.set(monthParam);
    }
    this.loadData();
  }

  loadData(): void {
    this.cancelEdit();
    this.incomeMenuFor.set(null);
    this.reload$.next();
  }

  toggleAmounts(): void {
    this.amounts.toggle();
  }

  formatAmount(amount: number | null | undefined): string {
    if (amount === null || amount === undefined) return '-';
    if (!this.showAmounts()) return '****';
    return formatCLP(amount);
  }

  formatDate(iso: string | null): string {
    return formatShortDate(iso, this.localeService.locale());
  }

  previousMonth(): void {
    this.changeMonth(addMonths(this.currentMonth(), -1));
  }

  nextMonth(): void {
    this.changeMonth(addMonths(this.currentMonth(), 1));
  }

  goToCurrentMonth(): void {
    this.changeMonth(currentYearMonth());
  }

  /** Cambia de mes, recarga y deja el mes en la URL solo si no es el actual */
  private changeMonth(yearMonth: string): void {
    this.currentMonth.set(yearMonth);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { month: yearMonth === currentYearMonth() ? null : yearMonth },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
    this.loadData();
  }

  // --- Ingresos del mes ---

  scrollToIncomes(): void {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById('ingresos-del-mes')
      ?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  toggleIncomeMenu(income: MonthlyIncome, event: Event): void {
    event.stopPropagation();
    this.incomeMenuFor.set(this.incomeMenuFor() === income.id ? null : income.id);
  }

  /** Cierra el menú de un ingreso al tocar fuera o con Esc */
  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  closeIncomeMenu(): void {
    if (this.incomeMenuFor() !== null) this.incomeMenuFor.set(null);
  }

  editIncome(income: MonthlyIncome): void {
    this.incomeMenuFor.set(null);
    this.router.navigate(['/incomes/edit', income.id]);
  }

  deleteIncome(income: MonthlyIncome): void {
    this.incomeMenuFor.set(null);
    const confirmed = confirm(
      this.localeService.t('incomes.confirmDelete', { description: income.description })
    );
    if (!confirmed) return;

    this.incomeService.delete(income.id).subscribe({
      next: () => this.loadData(),
      error: (error) => {
        this.errorMessage.set(error?.message || this.localeService.t('messages.deleteError'));
      }
    });
  }

  isCurrentMonth(): boolean {
    return this.currentMonth() === currentYearMonth();
  }

  onQueryInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  // --- Pagar / editar ---

  /** Abre el pago de una cuenta pendiente con el monto sugerido ya escrito */
  startPayment(item: ChecklistItem): void {
    this.editMode.set('pay');
    this.setDraft(Math.round(item.effective_expected || 0));
    this.editingId.set(item.service_id);
    this.sheetItem.set({ ...item, tint: tintColor(item.color) });
  }

  /** Abre la edición de una cuenta pagada (cambiar monto o desmarcar) */
  startEdit(item: ChecklistItem): void {
    this.editMode.set('edit');
    this.setDraft(Math.round(item.amount || 0));
    this.editingId.set(item.service_id);
    this.sheetItem.set({ ...item, tint: tintColor(item.color) });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.saving.set(false);
  }

  /** Mantiene el monto con separador de miles mientras se escribe */
  onDraftInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const amount = parseAmountInput(input.value);
    const formatted = amount > 0 ? formatCLP(amount, false) : '';
    input.value = formatted;
    this.draft.set(formatted);
  }

  onInlineKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelEdit();
    }
  }

  private setDraft(amount: number): void {
    this.draft.set(amount > 0 ? formatCLP(amount, false) : '');
  }

  /**
   * Fecha de pago a registrar: hoy si se está viendo el mes actual (o uno futuro);
   * para meses pasados, el último día de ese mes.
   */
  private getPaidDateForViewedMonth(): string {
    const today = todayLocalISO();
    const lastDay = lastDayOfMonthISO(this.currentMonth());
    return lastDay < today ? lastDay : today;
  }

  savePayment(): void {
    const item = this.editingItem();
    const amount = this.draftAmount();
    if (!item || amount <= 0 || this.saving()) return;

    const paidDate =
      this.editMode() === 'edit' && item.paid_date ? item.paid_date : this.getPaidDateForViewedMonth();

    this.saving.set(true);
    this.paymentService
      .upsertPayment({
        service_id: item.service_id,
        amount,
        year_month: this.currentMonth(),
        paid_date: paidDate,
        notes: item.notes || undefined
      })
      .subscribe({
        next: () => this.loadData(),
        error: (error) => {
          this.saving.set(false);
          this.errorMessage.set(error?.message || this.localeService.t('dashboard.paymentError'));
        }
      });
  }

  unmarkPayment(): void {
    const item = this.editingItem();
    if (!item?.payment_id || this.saving()) return;

    this.saving.set(true);
    this.paymentService.deletePayment(item.payment_id).subscribe({
      next: () => this.loadData(),
      error: (error) => {
        this.saving.set(false);
        this.errorMessage.set(error?.message || this.localeService.t('dashboard.unmarkError'));
      }
    });
  }
}
