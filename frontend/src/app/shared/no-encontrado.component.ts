import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-no-encontrado',
  imports: [RouterLink],
  template: `
    <main class="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <h1 class="text-3xl font-extrabold text-espresso">Esta página no existe</h1>
      <p class="text-gris">Si llegaste aquí desde un QR, vuelve a escanear el código de tu mesa.</p>
      <a routerLink="/staff/login" class="text-espresso underline underline-offset-4">Ingreso del personal</a>
    </main>
  `
})
export class NoEncontradoComponent {}
