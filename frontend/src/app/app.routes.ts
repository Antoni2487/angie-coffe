import { authGuard } from './core/auth/auth.guard';
import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'staff/login' },

  // Cliente (pública, sin login)
  { path: 'm/:codigo', loadComponent: () => import('./cliente/carta/carta.component').then(m => m.CartaComponent) },
  { path: 'm/:codigo/carrito', loadComponent: () => import('./cliente/carrito/carrito.component').then(m => m.CarritoComponent) },
  { path: 'm/:codigo/pedido/:id', loadComponent: () => import('./cliente/seguimiento/seguimiento.component').then(m => m.SeguimientoComponent) },

  // Personal (JWT)
  { path: 'staff/login', loadComponent: () => import('./staff/login/login.component').then(m => m.LoginComponent) },
  {
    path: 'staff',
    canActivate: [authGuard],
    loadComponent: () => import('./staff/layout/staff-layout.component').then(m => m.StaffLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'pedidos' },
      { path: 'pedidos', title: 'Pedidos · Angie Coffe', loadComponent: () => import('./staff/pedidos/pedidos.component').then(m => m.PedidosComponent) },
      { path: 'carta', title: 'Carta · Angie Coffe', loadComponent: () => import('./staff/carta/carta-admin.component').then(m => m.CartaAdminComponent) },
      { path: 'metricas', title: 'Métricas · Angie Coffe', loadComponent: () => import('./staff/metricas/metricas.component').then(m => m.MetricasComponent) },
      { path: 'qr', title: 'Códigos QR · Angie Coffe', loadComponent: () => import('./staff/qr/qr.component').then(m => m.QrComponent) }
    ]
  },

  { path: '**', loadComponent: () => import('./shared/no-encontrado.component').then(m => m.NoEncontradoComponent) }
];
