import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { interval } from 'rxjs';
import { PedidosService } from '../../core/api/pedidos.service';
import { TranslationService } from '../../core/i18n/translation.service';
import { EstadoPedido, EstadoPedidoDto } from '../../core/models/api.models';
import { EstrellasComponent } from '../../shared/estrellas.component';
import { SolesPipe } from '../../shared/soles.pipe';
import { ClienteHeaderComponent } from '../cliente-header.component';

const PASOS: EstadoPedido[] = ['Pendiente', 'EnPreparacion', 'Listo', 'Entregado'];
const POLLING_MS = 15_000;

@Component({
  selector: 'app-seguimiento',
  imports: [RouterLink, SolesPipe, ClienteHeaderComponent, EstrellasComponent],
  template: `
    <app-cliente-header [codigo]="codigo()" [mesa]="pedido()?.mesa ?? null" [compacto]="true" />

    <main class="mx-auto max-w-xl px-4 pt-6 pb-16 sm:px-6">
      @if (noEncontrado()) {
        <div class="rounded-2xl bg-papel px-6 py-10 ring-1 ring-linea">
          <p class="text-lg">{{ i18n.t('seguimiento.noEncontrado') }}</p>
        </div>
      } @else if (pedido(); as p) {
        <section class="comanda rounded-t-2xl px-5 pt-5 shadow-sm sm:px-7 sm:pt-6" aria-live="polite">
          <p class="font-semibold text-gris">{{ i18n.t('seguimiento.titulo', { id: p.id }) }}</p>
          <h1 class="mt-1 flex items-center gap-3 text-[2.25rem] leading-tight font-extrabold tracking-tight"
            [class.text-espresso]="p.estado !== 'Cancelado'" [class.text-vino]="p.estado === 'Cancelado'">
            @if (!terminado()) {
              <span class="relative flex size-3.5" aria-hidden="true">
                <span class="absolute inset-0 rounded-full bg-mostaza motion-safe:animate-ping"></span>
                <span class="relative size-3.5 rounded-full bg-mostaza"></span>
              </span>
            }
            {{ i18n.t('estado.' + p.estado) }}
          </h1>
          <p class="mt-1 text-lg text-gris">{{ i18n.t('seguimiento.detalle.' + p.estado) }}</p>

          @if (p.estado !== 'Cancelado') {
            <ol class="mt-6 grid grid-cols-4 gap-2" [attr.aria-label]="i18n.t('seguimiento.recibido')">
              @for (paso of pasos; track paso; let i = $index) {
                <li class="flex flex-col gap-2" [attr.aria-current]="i === indice() ? 'step' : null">
                  <span class="h-2 rounded-full transition-colors duration-700"
                    [class]="i < indice() ? 'bg-espresso' : i === indice() ? 'bg-mostaza' : 'bg-linea'"></span>
                  <span class="text-xs leading-tight font-bold sm:text-sm" [class.text-tinta]="i <= indice()" [class.text-gris]="i > indice()">
                    {{ i18n.t('estado.' + paso) }}
                  </span>
                </li>
              }
            </ol>
          }

          <ul class="comanda-perforada mt-6 space-y-2 pt-4">
            @for (l of p.items; track l.productoId) {
              <li class="flex items-baseline gap-2">
                <span><span class="precio font-extrabold">{{ l.cantidad }}×</span> {{ i18n.pick(l.nombreEs, l.nombreEn) }}</span>
                <span class="guia" aria-hidden="true"></span>
                <span class="precio">{{ l.subtotal | soles }}</span>
              </li>
            }
          </ul>
          @if (p.nota) {
            <p class="mt-3 rounded-xl bg-mostaza/15 px-3 py-2 text-[0.9375rem] font-medium">“{{ p.nota }}”</p>
          }
          <div class="comanda-perforada mt-4 flex items-baseline justify-between pt-3">
            <span class="font-bold">{{ i18n.t('carrito.total') }}</span>
            <span class="precio text-[1.75rem] leading-none font-extrabold text-espresso">{{ p.total | soles }}</span>
          </div>
        </section>

        @if (!terminado()) {
          <p class="mt-4 text-center text-sm text-gris">
            @if (sinConexion()) {
              <span class="font-semibold text-vino">{{ i18n.t('seguimiento.sinConexion') }}</span>
            } @else {
              {{ i18n.t('seguimiento.actualiza') }}
            }
          </p>
        }

        @if (puedeValorar()) {
          <section data-testid="valoracion" class="mt-8 rounded-2xl bg-pizarra px-5 py-6 text-crema sm:px-7" aria-labelledby="t-valoracion">
            <h2 id="t-valoracion" class="text-2xl font-extrabold">{{ i18n.t('valoracion.titulo') }}</h2>
            <app-estrellas class="mt-3 block" [(valor)]="puntaje" />
            <label for="comentario" class="mt-5 block font-semibold">{{ i18n.t('valoracion.comentario') }}</label>
            <textarea id="comentario" rows="3" maxlength="500" class="campo mt-2 resize-none"
              [value]="comentario()" (input)="comentario.set($any($event.target).value)"></textarea>
            @if (errorValoracion()) {
              <p class="mt-2 font-semibold text-mostaza" role="alert">{{ i18n.t('valoracion.error') }}</p>
            }
            <button type="button" class="btn mt-5 w-full bg-mostaza text-tinta hover:brightness-105" [disabled]="puntaje() === 0 || enviandoValoracion()" (click)="valorar()">
              {{ i18n.t('valoracion.enviar') }}
            </button>
          </section>
        } @else if (p.valorado) {
          <p class="mt-8 flex items-center justify-center gap-2 text-lg font-bold text-hoja">
            <svg viewBox="0 0 24 24" class="size-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
            {{ i18n.t('valoracion.gracias') }}
          </p>
        }

        <div class="mt-8 text-center">
          <a [routerLink]="['/m', codigo()]" class="btn-secundario">{{ i18n.t('seguimiento.otroPedido') }}</a>
        </div>
      } @else if (sinConexion()) {
        <div class="rounded-2xl bg-papel px-6 py-10 ring-1 ring-linea" role="alert">
          <p class="mb-4 text-lg">{{ i18n.t('seguimiento.errorCarga') }}</p>
          <button type="button" class="btn-secundario" (click)="cargar()">{{ i18n.t('carta.reintentar') }}</button>
        </div>
      } @else {
        <div class="comanda animate-pulse rounded-t-2xl px-6 pt-6" aria-hidden="true">
          <div class="h-4 w-24 rounded bg-linea"></div>
          <div class="mt-3 h-9 w-48 rounded bg-linea"></div>
          <div class="mt-6 h-2 rounded bg-linea"></div>
          <div class="mt-6 h-4 w-3/4 rounded bg-linea/70"></div>
          <div class="mt-2 mb-4 h-4 w-2/3 rounded bg-linea/70"></div>
        </div>
        <p class="solo-lector" aria-live="polite">{{ i18n.t('seguimiento.cargando') }}</p>
      }
    </main>
  `
})
export class SeguimientoComponent implements OnInit {
  protected readonly i18n = inject(TranslationService);
  private readonly pedidos = inject(PedidosService);
  private readonly destroyRef = inject(DestroyRef);

  readonly codigo = input.required<string>();
  readonly id = input.required<string>();
  /** Token de seguimiento (query ?t=). */
  readonly t = input<string>('');

  protected readonly pasos = PASOS;
  protected readonly pedido = signal<EstadoPedidoDto | null>(null);
  protected readonly noEncontrado = signal(false);
  protected readonly puntaje = signal(0);
  protected readonly comentario = signal('');
  protected readonly enviandoValoracion = signal(false);
  protected readonly errorValoracion = signal(false);
  protected readonly sinConexion = signal(false);

  protected readonly indice = computed(() => PASOS.indexOf(this.pedido()?.estado ?? 'Pendiente'));
  protected readonly terminado = computed(() => ['Entregado', 'Cancelado'].includes(this.pedido()?.estado ?? ''));
  protected readonly puedeValorar = computed(() => {
    const p = this.pedido();
    return !!p && !p.valorado && (p.estado === 'Listo' || p.estado === 'Entregado');
  });

  ngOnInit(): void {
    this.cargar();
    interval(POLLING_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (!this.terminado() && !this.noEncontrado() && document.visibilityState !== 'hidden') this.cargar();
      });
  }

  protected cargar(): void {
    this.pedidos.estado(Number(this.id()), this.t()).subscribe({
      next: p => {
        this.sinConexion.set(false);
        this.pedido.set(p);
      },
      error: (e: HttpErrorResponse) => {
        if (e.status === 404 || e.status === 400) this.noEncontrado.set(true);
        else this.sinConexion.set(true);
      }
    });
  }

  protected valorar(): void {
    const p = this.pedido();
    if (!p || this.puntaje() === 0) return;
    this.enviandoValoracion.set(true);
    this.errorValoracion.set(false);
    const comentario = this.comentario().trim();
    this.pedidos.valorar(p.id, { token: this.t(), puntaje: this.puntaje(), comentario: comentario || null }).subscribe({
      next: () => this.pedido.set({ ...p, valorado: true }),
      error: (e: HttpErrorResponse) => {
        this.enviandoValoracion.set(false);
        if (e.status === 409 && e.error?.codigo === 'ya_valorado') this.pedido.set({ ...p, valorado: true });
        else this.errorValoracion.set(true);
      }
    });
  }
}
