import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/** Punto de corte entre celular (barra inferior) y computador (barra lateral). */
export const DESKTOP_QUERY = '(min-width: 768px)';

/**
 * Expone si el viewport es de computador como signal (se actualiza al redimensionar).
 */
@Injectable({
  providedIn: 'root'
})
export class ViewportService {
  readonly isDesktop = signal(false);

  constructor() {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia(DESKTOP_QUERY);
    this.isDesktop.set(query.matches);
    const listener = (event: MediaQueryListEvent) => this.isDesktop.set(event.matches);
    query.addEventListener('change', listener);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', listener));
  }
}
