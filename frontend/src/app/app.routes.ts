import { Routes } from '@angular/router';
import { authGuard, publicGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/dashboard',
    pathMatch: 'full'
  },
  {
    // Páginas de autenticación: sin navegación
    path: 'auth',
    canActivate: [publicGuard],
    children: [
      {
        path: 'login',
        loadComponent: () => import('./auth/login/login.component').then(m => m.LoginComponent)
      },
      {
        path: 'register',
        loadComponent: () => import('./auth/register/register.component').then(m => m.RegisterComponent)
      },
      {
        path: 'forgot-password',
        loadComponent: () => import('./auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent)
      },
      {
        path: 'reset-password',
        loadComponent: () => import('./auth/reset-password/reset-password.component').then(m => m.ResetPasswordComponent)
      },
      {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full'
      }
    ]
  },
  {
    // Pantallas autenticadas: comparten el marco con barra lateral / barra de pestañas
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell.component').then(m => m.ShellComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'history',
        children: [
          {
            path: '',
            loadComponent: () => import('./history/history.component').then(m => m.HistoryComponent)
          },
          {
            // Ruta antigua: el historial de ingresos ahora es una pestaña de Historial
            path: 'incomes',
            redirectTo: '/history?tab=ingresos'
          }
        ]
      },
      {
        path: 'incomes',
        children: [
          {
            // Los ingresos del mes ahora se ven y registran en Mes
            path: '',
            pathMatch: 'full',
            redirectTo: '/dashboard'
          },
          {
            path: 'new',
            loadComponent: () => import('./incomes/income-form/income-form.component').then(m => m.IncomeFormComponent)
          },
          {
            path: 'edit/:id',
            loadComponent: () => import('./incomes/income-form/income-form.component').then(m => m.IncomeFormComponent)
          }
        ]
      },
      {
        path: 'settings',
        loadComponent: () => import('./settings/settings.component').then(m => m.SettingsComponent)
      },
      {
        path: 'services',
        children: [
          {
            // La lista de cuentas fijas ahora vive en Ajustes
            path: '',
            pathMatch: 'full',
            redirectTo: '/settings'
          },
          {
            path: 'new',
            loadComponent: () => import('./services/service-form/service-form.component').then(m => m.ServiceFormComponent)
          },
          {
            path: 'edit/:id',
            loadComponent: () => import('./services/service-form/service-form.component').then(m => m.ServiceFormComponent)
          }
        ]
      },
      {
        path: 'profile',
        loadComponent: () => import('./user/user-profile.component').then(m => m.UserProfileComponent)
      }
    ]
  },
  {
    path: '**',
    redirectTo: '/dashboard'
  }
];
