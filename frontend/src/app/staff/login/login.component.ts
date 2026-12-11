import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  template: `
    <main class="grid min-h-dvh place-items-center bg-hoja px-5">
      <form class="comanda w-full max-w-sm rounded-t-2xl px-6 pt-7" (submit)="entrar($event)">
        <p class="font-semibold text-gris">Angie Coffe</p>
        <h1 class="mb-6 text-3xl font-extrabold tracking-tight">Panel del personal</h1>

        <label for="usuario" class="font-semibold">Usuario</label>
        <input id="usuario" name="usuario" autocomplete="username" class="campo mt-1.5 mb-4" required
          [value]="usuario()" (input)="usuario.set($any($event.target).value)" />

        <label for="password" class="font-semibold">Contraseña</label>
        <input id="password" name="password" type="password" autocomplete="current-password" class="campo mt-1.5" required
          [value]="password()" (input)="password.set($any($event.target).value)" />

        @if (error(); as e) {
          <p class="mt-4 font-semibold text-cereza" role="alert">{{ e }}</p>
        }

        <button type="submit" class="btn-primario mt-6 mb-2 w-full" [disabled]="cargando()">
          {{ cargando() ? 'Ingresando…' : 'Ingresar' }}
        </button>
      </form>
    </main>
  `
})
export class LoginComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly usuario = signal('');
  protected readonly password = signal('');
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) void this.router.navigate(['/staff/pedidos']);
  }

  protected entrar(ev: Event): void {
    ev.preventDefault();
    if (!this.usuario() || !this.password()) {
      this.error.set('Escribe tu usuario y contraseña.');
      return;
    }
    this.cargando.set(true);
    this.error.set(null);
    this.auth.login(this.usuario(), this.password()).subscribe({
      next: () => void this.router.navigate(['/staff/pedidos']),
      error: (e: HttpErrorResponse) => {
        this.cargando.set(false);
        this.error.set(
          e.status === 401 ? 'Usuario o contraseña incorrectos.'
          : e.status === 429 ? 'Demasiados intentos. Espera un minuto.'
          : 'No hay conexión con el servidor. Si es la primera visita del día, espera un minuto y reintenta.'
        );
      }
    });
  }
}
