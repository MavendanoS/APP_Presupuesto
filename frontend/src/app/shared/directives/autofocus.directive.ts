import { AfterViewInit, Directive, ElementRef, inject, input } from '@angular/core';

/**
 * Mueve el foco al elemento cuando aparece (por ejemplo, el campo de monto
 * que se abre en la fila). Si es un input, selecciona su contenido.
 */
@Directive({
  selector: '[appAutofocus]',
  standalone: true
})
export class AutofocusDirective implements AfterViewInit {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly appAutofocus = input<boolean | ''>(true);

  ngAfterViewInit(): void {
    if (this.appAutofocus() === false) return;
    const element = this.el.nativeElement;
    requestAnimationFrame(() => {
      element.focus({ preventScroll: true });
      if (element instanceof HTMLInputElement) element.select();
    });
  }
}
