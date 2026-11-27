import { Component, computed, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, map } from 'rxjs';

type SectionId = 'month' | 'incomes' | 'history' | 'settings';

interface NavItem {
  id: SectionId;
  path: string;
  labelKey: string;
  /** Trazado SVG (24x24, trazo) del ícono */
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'month', path: '/dashboard', labelKey: 'nav.month', icon: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4' },
  { id: 'incomes', path: '/incomes', labelKey: 'nav.incomes', icon: 'M12 19V5M6 11l6-6 6 6' },
  { id: 'history', path: '/history', labelKey: 'nav.history', icon: 'M5 20V10M12 20V4M19 20v-7' },
  { id: 'settings', path: '/settings', labelKey: 'nav.settings', icon: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6' }
];

/** Sección activa según la URL (los formularios de cuentas y el perfil viven dentro de Ajustes). */
export function sectionForUrl(url: string): SectionId | null {
  const path = url.split(/[?#]/)[0];
  if (path.startsWith('/dashboard')) return 'month';
  if (path.startsWith('/incomes')) return 'incomes';
  if (path.startsWith('/history')) return 'history';
  if (path.startsWith('/settings') || path.startsWith('/services') || path.startsWith('/profile')) return 'settings';
  return null;
}

/**
 * Marco de las pantallas autenticadas: barra lateral en computador y
 * barra de pestañas fija abajo en celular (sin animación al cambiar de pestaña).
 */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, TranslocoPipe],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss'
})
export class ShellComponent {
  private router = inject(Router);

  readonly items = NAV_ITEMS;

  private url = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );

  readonly section = computed(() => sectionForUrl(this.url()));
}
