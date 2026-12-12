import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { MarcaComponent } from '../../shared/marca.component';
import { TizaComponent } from '../../shared/tiza.component';

@Component({
  selector: 'app-login',
  imports: [MarcaComponent, TizaComponent],
  template: `
    <main class="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-pizarra px-5 py-10">
      <app-tiza class="text-tiza" />
      <div class="relative w-full max-w-sm">
        <div class="mb-8 text-center">
          <app-marca tamano="clamp(3rem, 14vw, 4.25rem)" />
        </div>
        <form class="comanda rounded-t-2xl px-6 pt-7 shadow-2xl sm:px-8" (submit)="entrar($event)" novalidate>
          <h1 class="text-2xl font-extrabold tracking-tight text-espresso">Panel del personal</h1>
          <p class="mt-1 mb-6 text-gris">Ingresa para ver y atender los pedidos.</p>

          <label for="usuario" class="font-bold">Usuario</label>
          <input id="usuario" name="usuario" autocomplete="username" class="campo mt-1.5 mb-4" required autocapitalize="none" spellcheck="false"
            [attr.aria-invalid]="!!error()" [value]="usuario()" (input)="usuario.set($any($event.target).value)" />

          <label for="password" class="font-bold">Contraseña</label>
          <div class="relative mt-1.5">
            <input id="password" name="password" [type]="ver() ? 'text' : 'password'" autocomplete="current-password" class="campo pr-24" required
              [attr.aria-invalid]="!!error()" [value]="password()" (input)="password.set($any($event.target).value)" />
            <button type="button" (click)="ver.set(!ver())" [attr.aria-pressed]="ver()"
              class="absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-semibold text-espresso hover:bg-crema">
              {{ ver() ? 'Ocultar' : 'Mostrar' }}
            </button>
          </div>

          @if (error(); as e) {
            <p class="mt-4 rounded-xl bg-vino/8 px-3 py-2 font-semibold text-vino ring-1 ring-vino/20" role="alert">{{ e }}</p>
          }

          <button type="submit" class="btn-primario mt-6 mb-2 w-full min-h-12 text-[1.0625rem]" [disabled]="cargando()">
            {{ cargando() ? 'Ingresando…' : 'Ingresar' }}
          </button>
        </form>
      </div>
    </main>
  `
})
export class LoginComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly usuario = signal('');
  protected readonly password = signal('');
  protected readonly cargando = signal(false);
  protected readonly ver = signal(false);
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
