import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'staff/login' },

  // Cliente (pública, sin login)
  { path: 'm/:codigo', loadComponent: () => import('./cliente/carta/carta.component').then(m => m.CartaComponent) },
  { path: 'm/:codigo/carrito', loadComponent: () => import('./cliente/carrito/carrito.component').then(m => m.CarritoComponent) },
  { path: 'm/:codigo/pedido/:id', loadComponent: () => import('./cliente/seguimiento/seguimiento.component').then(m => m.SeguimientoComponent) },

  { path: '**', loadComponent: () => import('./shared/no-encontrado.component').then(m => m.NoEncontradoComponent) }
];
