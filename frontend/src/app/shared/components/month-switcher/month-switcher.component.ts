import { Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/**
 * Selector de mes: ‹ Noviembre 2026 › con botones de 44 px.
 * En celular el título va centrado; en computador, alineado a la izquierda como h1.
 */
@Component({
  selector: 'app-month-switcher',
  standalone: true,
  imports: [TranslocoPipe],
  template: `
    <div class="switcher">
      <button type="button" class="icon-btn" (click)="previous.emit()" [attr.aria-label]="'month.previous' | transloco">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"></path></svg>
      </button>
      <h1 class="switcher__title" aria-live="polite">{{ title() }}</h1>
      <button type="button" class="icon-btn" (click)="next.emit()" [attr.aria-label]="'month.next' | transloco">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg>
      </button>
      @if (!isCurrent()) {
        <button type="button" class="ui-btn ui-btn--link switcher__today" (click)="today.emit()">
          {{ 'month.backToCurrent' | transloco }}
        </button>
      }
    </div>
  `,
  styles: [`
    .switcher {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      padding: 0 12px;
    }
    .switcher__title {
      flex: 1;
      margin: 0;
      text-align: center;
      font-size: 17px;
      font-weight: 600;
    }
    .switcher__today {
      flex-basis: 100%;
      min-height: 36px;
      font-size: 14px;
    }
    @media (min-width: 768px) {
      .switcher {
        justify-content: flex-start;
        gap: 4px;
        padding: 0;
        margin-left: -10px;
      }
      .switcher__title {
        flex: 0 1 auto;
        text-align: left;
        font-size: 22px;
      }
      .switcher__today {
        flex-basis: auto;
        min-height: 44px;
        margin-left: 8px;
      }
    }
  `]
})
export class MonthSwitcherComponent {
  readonly title = input.required<string>();
  readonly isCurrent = input(true);
  readonly previous = output<void>();
  readonly next = output<void>();
  readonly today = output<void>();
}
