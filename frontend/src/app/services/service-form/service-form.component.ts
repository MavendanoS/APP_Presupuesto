import { Component, OnInit, computed, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PaymentServiceService } from '../../core/services/payment-service.service';
import { ErrorMessageComponent } from '../../shared/components/error-message/error-message.component';
import { tintColor } from '../../shared/utils/format.utils';

@Component({
  selector: 'app-service-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, TranslocoPipe, ErrorMessageComponent],
  templateUrl: './service-form.component.html',
  styleUrls: ['./service-form.component.scss']
})
export class ServiceFormComponent implements OnInit {
  private transloco = inject(TranslocoService);

  isEditMode = signal(false);
  serviceId = signal<number | null>(null);
  loading = signal(false);
  errorMessage = signal<string | null>(null);

  name = signal('');
  icon = signal('bi-receipt');
  color = signal('#3B82F6');
  expectedAmount = signal<number | null>(null);
  isActive = signal(true);
  confirmingDelete = signal(false);

  /** Fondo suave del ícono en la vista previa */
  tint = computed(() => tintColor(this.color()));

  availableIcons = [
    'bi-house', 'bi-lightbulb', 'bi-droplet', 'bi-fire', 'bi-wifi',
    'bi-phone', 'bi-bus-front', 'bi-receipt', 'bi-credit-card', 'bi-heart-pulse',
    'bi-mortarboard', 'bi-shield-check', 'bi-tv', 'bi-music-note', 'bi-cart',
    'bi-building', 'bi-car-front', 'bi-bicycle', 'bi-cup-hot', 'bi-basket'
  ];

  constructor(
    private paymentServiceService: PaymentServiceService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEditMode.set(true);
      this.serviceId.set(parseInt(id));
      this.loadService(parseInt(id));
    }
  }

  loadService(id: number): void {
    this.loading.set(true);
    this.paymentServiceService.getServiceById(id).subscribe({
      next: (data) => {
        this.name.set(data.service.name);
        this.icon.set(data.service.icon);
        this.color.set(data.service.color);
        this.expectedAmount.set(data.service.expected_amount);
        this.isActive.set(data.service.is_active === 1);
        this.loading.set(false);
      },
      error: (error) => {
        this.errorMessage.set(error?.message || this.transloco.translate('messages.loadError'));
        this.loading.set(false);
      }
    });
  }

  onSubmit(): void {
    if (!this.name() || this.name().trim().length < 2) {
      this.errorMessage.set(this.transloco.translate('services.nameRequired'));
      return;
    }

    this.loading.set(true);
    const data: any = { name: this.name().trim(), icon: this.icon(), color: this.color() };
    if (this.expectedAmount() !== null && this.expectedAmount()! > 0) {
      data.expected_amount = this.expectedAmount();
    } else {
      data.expected_amount = null;
    }
    if (this.isEditMode()) {
      data.is_active = this.isActive() ? 1 : 0;
    }

    const request$ = this.isEditMode()
      ? this.paymentServiceService.updateService(this.serviceId()!, data)
      : this.paymentServiceService.createService(data);

    request$.subscribe({
      next: () => this.router.navigate(['/settings']),
      error: (error) => {
        this.errorMessage.set(error?.message || this.transloco.translate('messages.saveError'));
        this.loading.set(false);
      }
    });
  }

  deleteService(): void {
    const id = this.serviceId();
    if (id === null) return;
    this.loading.set(true);
    this.paymentServiceService.deleteService(id).subscribe({
      next: () => this.router.navigate(['/settings']),
      error: (error) => {
        this.errorMessage.set(error?.message || this.transloco.translate('messages.deleteError'));
        this.loading.set(false);
        this.confirmingDelete.set(false);
      }
    });
  }
}
