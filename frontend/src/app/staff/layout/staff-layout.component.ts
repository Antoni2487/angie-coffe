import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { MarcaComponent } from '../../shared/marca.component';

@Component({
  selector: 'app-staff-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MarcaComponent],
  template: `
    <header class="no-print sticky top-0 z-30 bg-pizarra text-crema shadow-[0_8px_20px_-16px_rgb(0_0_0/0.8)]">
      <div class="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
        <a routerLink="/staff/pedidos" class="rounded-lg py-1" aria-label="Angie Coffee, panel del personal">
          <app-marca tamano="2.1rem" [lema]="false" />
        </a>
        <nav class="order-3 -mx-4 flex w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:order-none sm:mx-0 sm:w-auto sm:flex-1 sm:p-0"
          aria-label="Secciones del panel">
          @for (l of links; track l.ruta) {
            <a [routerLink]="l.ruta" routerLinkActive="!bg-crema !text-espresso" ariaCurrentWhenActive="page"
              class="flex min-h-11 items-center gap-2 rounded-full px-4 font-bold whitespace-nowrap text-crema/80 hover:bg-white/10 hover:text-crema">
              <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path [attr.d]="l.icono" />
              </svg>
              {{ l.texto }}
            </a>
          }
        </nav>
        <button type="button" (click)="auth.logout(true)"
          class="ml-auto flex min-h-11 items-center gap-2 rounded-full px-3 font-semibold text-crema/80 hover:bg-white/10 hover:text-crema sm:ml-0">
          <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4" />
          </svg>
          <span>Cerrar sesión</span>
        </button>
      </div>
    </header>
    <router-outlet />
  `
})
export class StaffLayoutComponent {
  protected readonly auth = inject(AuthService);
  protected readonly links = [
    { ruta: '/staff/pedidos', texto: 'Pedidos', icono: 'M9 4h6l1 2h3v14H5V6h3zM9 11h6M9 15h4' },
    { ruta: '/staff/carta', texto: 'Carta', icono: 'M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM4 17a2 2 0 0 1 2-2h12M8 7h6M8 10h4' },
    { ruta: '/staff/metricas', texto: 'Métricas', icono: 'M4 20h16M7 16v-5M12 16V7M17 16v-8' },
    { ruta: '/staff/qr', texto: 'Códigos QR', icono: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2' }
  ];
}
