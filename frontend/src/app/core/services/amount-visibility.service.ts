import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'showAmounts';

/**
 * Mostrar/ocultar montos (privacidad en lugares públicos).
 * Se recuerda entre visitas en localStorage ('showAmounts' = 'true' | 'false').
 */
@Injectable({
  providedIn: 'root'
})
export class AmountVisibilityService {
  readonly visible = signal(this.read());

  toggle(): void {
    const next = !this.visible();
    this.visible.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Almacenamiento no disponible: la preferencia solo dura esta visita
    }
  }

  private read(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }
}
