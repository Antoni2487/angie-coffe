import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-staff-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="no-print bg-hoja text-white">
      <div class="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
        <span class="text-xl font-extrabold tracking-tight">Angie Coffe</span>
        <nav class="flex flex-1 gap-1" aria-label="Secciones del panel">
          @for (l of links; track l.ruta) {
            <a [routerLink]="l.ruta" routerLinkActive="bg-white/15 text-white" ariaCurrentWhenActive="page"
              class="rounded-full px-4 py-2 font-semibold text-white/80 hover:text-white">{{ l.texto }}</a>
          }
        </nav>
        <button type="button" (click)="auth.logout(true)" class="rounded-full px-4 py-2 font-semibold text-white/80 hover:text-white">Cerrar sesión</button>
      </div>
    </header>
    <router-outlet />
  `
})
export class StaffLayoutComponent {
  protected readonly auth = inject(AuthService);
  protected readonly links = [
    { ruta: '/staff/pedidos', texto: 'Pedidos' },
    { ruta: '/staff/metricas', texto: 'Métricas' },
    { ruta: '/staff/qr', texto: 'Códigos QR' }
  ];
}
