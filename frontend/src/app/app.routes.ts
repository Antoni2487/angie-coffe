import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'staff/login' },
  { path: '**', loadComponent: () => import('./shared/no-encontrado.component').then(m => m.NoEncontradoComponent) }
];
