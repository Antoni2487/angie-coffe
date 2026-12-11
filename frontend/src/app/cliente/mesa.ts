import { HttpErrorResponse } from '@angular/common/http';
import { inject, signal } from '@angular/core';
import { MenuService } from '../core/api/menu.service';

/** Número de mesa por código QR, cacheado en sessionStorage. */
export function usarMesa() {
  const menu = inject(MenuService);
  const numero = signal<number | null>(null);
  const invalida = signal(false);

  function cargar(codigo: string): void {
    const cache = sessionStorage.getItem(`ac.mesa.${codigo}`);
    if (cache) numero.set(Number(cache));
    menu.mesa(codigo).subscribe({
      next: m => {
        numero.set(m.numero);
        sessionStorage.setItem(`ac.mesa.${codigo}`, String(m.numero));
      },
      error: (e: HttpErrorResponse) => {
        if (e.status === 404) {
          invalida.set(true);
          sessionStorage.removeItem(`ac.mesa.${codigo}`);
        }
      }
    });
  }

  return { numero, invalida, cargar };
}
