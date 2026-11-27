import {
  Component,
  DestroyRef,
  ElementRef,
  ViewChild,
  effect,
  inject,
  input,
  output
} from '@angular/core';
import { DOCUMENT } from '@angular/common';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Hoja inferior (celular): entra desde abajo en 300 ms con --ease-drawer.
 * - role="dialog" + aria-modal, foco dentro mientras está abierta (Tab no sale de ella)
 * - Esc o tocar el fondo la cierran (emite `closed`)
 * - Al cerrar, el foco vuelve al elemento que la abrió
 * - Con "reducir movimiento" solo se funde (sin desplazamiento)
 */
@Component({
  selector: 'app-bottom-sheet',
  standalone: true,
  template: `
    <div class="veil" [class.is-open]="open()" (click)="closed.emit()" aria-hidden="true"></div>
    <div
      #panel
      class="sheet"
      [class.is-open]="open()"
      role="dialog"
      aria-modal="true"
      [attr.aria-labelledby]="labelledBy() || null"
      [attr.aria-hidden]="open() ? null : 'true'"
      [attr.inert]="open() ? null : ''"
      tabindex="-1"
      (keydown)="onKeydown($event)"
    >
      <div class="sheet__handle" aria-hidden="true"></div>
      <ng-content />
    </div>
  `,
  styleUrl: './bottom-sheet.component.scss'
})
export class BottomSheetComponent {
  readonly open = input(false);
  readonly labelledBy = input<string | null>(null);
  readonly closed = output<void>();

  @ViewChild('panel', { static: true }) private panel!: ElementRef<HTMLElement>;

  private document = inject(DOCUMENT);
  private returnFocusTo: HTMLElement | null = null;
  private frame = 0;

  constructor() {
    effect(() => {
      if (this.open()) {
        this.onOpen();
      } else {
        this.onClose();
      }
    });

    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.frame);
      this.document.body.style.removeProperty('overflow');
    });
  }

  private onOpen(): void {
    const active = this.document.activeElement;
    this.returnFocusTo = active instanceof HTMLElement ? active : null;
    this.document.body.style.overflow = 'hidden';
    cancelAnimationFrame(this.frame);
    // Esperar a que el contenido proyectado se renderice antes de mover el foco
    this.frame = requestAnimationFrame(() => {
      const panel = this.panel.nativeElement;
      const target =
        panel.querySelector<HTMLElement>('[data-autofocus]') ??
        panel.querySelector<HTMLElement>(FOCUSABLE) ??
        panel;
      target.focus({ preventScroll: true });
      if (target instanceof HTMLInputElement) target.select();
    });
  }

  private onClose(): void {
    this.document.body.style.removeProperty('overflow');
    cancelAnimationFrame(this.frame);
    const target = this.returnFocusTo;
    this.returnFocusTo = null;
    if (target && this.document.contains(target)) {
      target.focus({ preventScroll: true });
    }
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closed.emit();
      return;
    }
    if (event.key !== 'Tab') return;

    const items = Array.from(this.panel.nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const current = this.document.activeElement;
    if (event.shiftKey && (current === first || current === this.panel.nativeElement)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
