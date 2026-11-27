import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { catchError, forkJoin, map, of } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { PaymentServiceService } from '../core/services/payment-service.service';
import { MonthlyPaymentService } from '../core/services/monthly-payment.service';
import { IndicatorsService } from '../core/services/indicators.service';
import { LocaleService } from '../core/services/locale.service';
import { Language, UserPreferencesService } from '../core/services/user-preferences.service';
import { PaymentService, ServiceAverage } from '../core/models';
import { LoadingComponent } from '../shared/components/loading/loading.component';
import { ErrorMessageComponent } from '../shared/components/error-message/error-message.component';
import { byName, formatCLP, tintColor } from '../shared/utils/format.utils';
import { APP_VERSION } from '../core/version';

interface SettingsService extends PaymentService {
  tint: string;
  average: number | null;
}

/**
 * Ajustes: "Mis cuentas fijas" (A-Z) y "Tu cuenta" (perfil, idioma, contraseña, cerrar sesión).
 * También muestra los indicadores económicos (dólar / UF) que antes estaban en la barra superior.
 */
@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [RouterModule, TranslocoPipe, LoadingComponent, ErrorMessageComponent],
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss']
})
export class SettingsComponent implements OnInit {
  private authService = inject(AuthService);
  private paymentServiceService = inject(PaymentServiceService);
  private paymentService = inject(MonthlyPaymentService);
  private preferences = inject(UserPreferencesService);
  private transloco = inject(TranslocoService);
  private localeService = inject(LocaleService);
  readonly indicators = inject(IndicatorsService);

  readonly appVersion = APP_VERSION;
  readonly user = this.authService.currentUser;

  loading = signal(true);
  savingLanguage = signal(false);
  errorMessage = signal<string | null>(null);
  private rawServices = signal<PaymentService[]>([]);
  private averages = signal<ServiceAverage[]>([]);

  /** Cuentas fijas en orden alfabético con su monto esperado o promedio */
  services = computed<SettingsService[]>(() => {
    const avg = new Map(this.averages().map((a) => [a.service_id, a]));
    return this.rawServices()
      .map((s) => {
        const a = avg.get(s.id);
        return {
          ...s,
          tint: tintColor(s.color),
          average: a && a.months_with_data > 0 ? a.average_amount : null
        };
      })
      .sort(byName<SettingsService>(this.localeService.lang()));
  });

  languageLabelKey = computed(() => (this.localeService.lang() === 'en' ? 'profile.english' : 'profile.spanish'));

  dollar = computed(() => this.formatIndicator(this.indicators.dolar()));
  uf = computed(() => this.formatIndicator(this.indicators.uf()));

  ngOnInit(): void {
    forkJoin({
      services: this.paymentServiceService.getServices().pipe(map((data) => data.services)),
      averages: this.paymentService.getAverages(3).pipe(
        map((data) => data.averages),
        catchError(() => of([] as ServiceAverage[]))
      )
    }).subscribe({
      next: ({ services, averages }) => {
        this.rawServices.set(services);
        this.averages.set(averages);
        this.loading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(error?.message || this.localeService.t('messages.loadError'));
        this.loading.set(false);
      }
    });
  }

  amountLabel(service: SettingsService): string {
    if (service.expected_amount !== null && service.expected_amount !== undefined) {
      return formatCLP(service.expected_amount);
    }
    if (service.average !== null) {
      return this.localeService.t('settings.averageAmount', { amount: formatCLP(service.average) });
    }
    return this.localeService.t('settings.noAmount');
  }

  /** Cambia el idioma (es ⇄ en) y lo guarda en las preferencias del usuario */
  async toggleLanguage(): Promise<void> {
    if (this.savingLanguage()) return;
    const next: Language = this.localeService.lang() === 'en' ? 'es' : 'en';
    this.savingLanguage.set(true);
    this.errorMessage.set(null);
    try {
      await this.preferences.setLanguage(next);
      this.transloco.setActiveLang(next);
    } catch (err: any) {
      this.errorMessage.set(err?.message || this.localeService.t('messages.updateError'));
    } finally {
      this.savingLanguage.set(false);
    }
  }

  logout(): void {
    this.authService.logout();
  }

  private formatIndicator(value: number | null): string | null {
    if (value === null || value === undefined) return null;
    return new Intl.NumberFormat(this.localeService.locale(), {
      style: 'currency',
      currency: 'CLP',
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  }
}
