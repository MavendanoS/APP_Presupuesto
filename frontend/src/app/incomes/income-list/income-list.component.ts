import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { Subject, catchError, of, switchMap } from 'rxjs';
import { MonthlyIncomeService } from '../../core/services/monthly-income.service';
import { LocaleService } from '../../core/services/locale.service';
import { AmountVisibilityService } from '../../core/services/amount-visibility.service';
import { MonthlyIncome, IncomeMonthlySummary } from '../../core/models';
import { LoadingComponent } from '../../shared/components/loading/loading.component';
import { ErrorMessageComponent } from '../../shared/components/error-message/error-message.component';
import { MonthSwitcherComponent } from '../../shared/components/month-switcher/month-switcher.component';
import { addMonths, currentYearMonth, isValidYearMonth } from '../../shared/utils/date.utils';
import { formatCLP, formatMonthTitle, formatShortDate } from '../../shared/utils/format.utils';

@Component({
  selector: 'app-income-list',
  standalone: true,
  imports: [RouterModule, TranslocoPipe, LoadingComponent, ErrorMessageComponent, MonthSwitcherComponent],
  templateUrl: './income-list.component.html',
  styleUrls: ['./income-list.component.scss']
})
export class IncomeListComponent implements OnInit {
  private localeService = inject(LocaleService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private incomeService = inject(MonthlyIncomeService);
  private amounts = inject(AmountVisibilityService);

  loading = signal(true);
  errorMessage = signal<string | null>(null);
  summary = signal<IncomeMonthlySummary | null>(null);
  currentMonth = signal(currentYearMonth());
  readonly showAmounts = this.amounts.visible;

  /** Menú de opciones abierto (id del ingreso) */
  menuFor = signal<number | null>(null);

  /** Spinner de página completa solo en la carga inicial (sin datos previos) */
  initialLoading = computed(() => this.loading() && this.summary() === null);

  incomes = computed<MonthlyIncome[]>(() => this.summary()?.incomes ?? []);
  total = computed<number>(() => this.summary()?.total ?? 0);
  count = computed<number>(() => this.summary()?.count ?? 0);

  monthTitle = computed(() => formatMonthTitle(this.currentMonth(), this.localeService.locale()));

  /** Disparador de recargas: switchMap cancela respuestas obsoletas */
  private reload$ = new Subject<void>();

  constructor() {
    this.reload$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          this.errorMessage.set(null);
          return this.incomeService.getMonthlySummary(this.currentMonth()).pipe(
            catchError((error) => {
              this.errorMessage.set(error?.message || this.localeService.t('incomes.loadError'));
              return of(null);
            })
          );
        }),
        takeUntilDestroyed()
      )
      .subscribe((data) => {
        if (data) {
          this.summary.set(data);
        }
        this.loading.set(false);
      });
  }

  ngOnInit(): void {
    const monthParam = this.route.snapshot.queryParamMap.get('month');
    if (isValidYearMonth(monthParam)) {
      this.currentMonth.set(monthParam);
    }
    this.loadData();
  }

  loadData(): void {
    this.menuFor.set(null);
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

  formatDate(dateStr: string | null): string {
    return formatShortDate(dateStr, this.localeService.locale());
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

  isCurrentMonth(): boolean {
    return this.currentMonth() === currentYearMonth();
  }

  /**
   * Cambia de mes, recarga y mantiene el mes en la URL (?month=YYYY-MM)
   */
  private changeMonth(yearMonth: string): void {
    this.currentMonth.set(yearMonth);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { month: yearMonth },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
    this.loadData();
  }

  newIncome(): void {
    this.router.navigate(['/incomes/new'], {
      queryParams: { month: this.currentMonth() }
    });
  }

  toggleMenu(income: MonthlyIncome, event: Event): void {
    event.stopPropagation();
    this.menuFor.set(this.menuFor() === income.id ? null : income.id);
  }

  /** Cerrar el menú al tocar fuera o con Esc */
  @HostListener('document:click')
  closeMenu(): void {
    if (this.menuFor() !== null) this.menuFor.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeMenu();
  }

  editIncome(income: MonthlyIncome): void {
    this.menuFor.set(null);
    this.router.navigate(['/incomes/edit', income.id]);
  }

  deleteIncome(income: MonthlyIncome): void {
    this.menuFor.set(null);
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
}
