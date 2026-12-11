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
    <app-cliente-header [codigo]="codigo()" [mesa]="pedido()?.mesa ?? null" />

    <main class="mx-auto max-w-xl px-4 pt-6 pb-16">
      @if (noEncontrado()) {
        <p class="py-8 text-lg">{{ i18n.t('seguimiento.noEncontrado') }}</p>
      } @else if (pedido(); as p) {
        <section class="comanda rounded-t-2xl px-5 pt-5" aria-live="polite">
          <p class="font-semibold text-gris">{{ i18n.t('seguimiento.titulo', { id: p.id }) }}</p>
          <h1 class="mt-1 text-3xl leading-tight font-extrabold tracking-tight"
            [class.text-hoja]="p.estado !== 'Cancelado'" [class.text-cereza]="p.estado === 'Cancelado'">
            {{ i18n.t('estado.' + p.estado) }}
          </h1>
          <p class="mt-1 text-gris">{{ i18n.t('seguimiento.detalle.' + p.estado) }}</p>

          @if (p.estado !== 'Cancelado') {
            <ol class="mt-5 grid grid-cols-4 gap-1.5" [attr.aria-label]="i18n.t('seguimiento.recibido')">
              @for (paso of pasos; track paso; let i = $index) {
                <li class="flex flex-col gap-1.5">
                  <span class="h-2 rounded-full transition-colors duration-500"
                    [class.bg-hoja]="i <= indice()" [class.bg-linea]="i > indice()"></span>
                  <span class="text-xs leading-tight font-semibold" [class.text-tinta]="i <= indice()" [class.text-gris]="i > indice()">
                    {{ i18n.t('estado.' + paso) }}
                  </span>
                </li>
              }
            </ol>
          }

          <ul class="comanda-perforada mt-5 space-y-1.5 pt-4">
            @for (l of p.items; track l.productoId) {
              <li class="flex justify-between gap-3">
                <span><span class="precio font-bold">{{ l.cantidad }}×</span> {{ i18n.pick(l.nombreEs, l.nombreEn) }}</span>
                <span class="precio">{{ l.subtotal | soles }}</span>
              </li>
            }
          </ul>
          @if (p.nota) {
            <p class="mt-3 rounded-lg bg-leche px-3 py-2 text-sm italic">{{ p.nota }}</p>
          }
          <div class="comanda-perforada mt-4 flex items-baseline justify-between pt-3">
            <span class="font-semibold">{{ i18n.t('carrito.total') }}</span>
            <span class="precio text-2xl font-extrabold">{{ p.total | soles }}</span>
          </div>
        </section>

        @if (!terminado()) {
          <p class="mt-4 text-center text-sm text-gris">{{ i18n.t('seguimiento.actualiza') }}</p>
        }

        @if (puedeValorar()) {
          <section data-testid="valoracion" class="mt-8 rounded-2xl bg-white p-5 ring-1 ring-linea">
            <h2 class="text-xl font-extrabold">{{ i18n.t('valoracion.titulo') }}</h2>
            <app-estrellas class="mt-3 block" [(valor)]="puntaje" />
            <label for="comentario" class="mt-4 block font-semibold">{{ i18n.t('valoracion.comentario') }}</label>
            <textarea id="comentario" rows="3" maxlength="500" class="campo mt-1.5 resize-none"
              [value]="comentario()" (input)="comentario.set($any($event.target).value)"></textarea>
            @if (errorValoracion()) {
              <p class="mt-2 font-semibold text-cereza" role="alert">{{ i18n.t('valoracion.error') }}</p>
            }
            <button type="button" class="btn-primario mt-4 w-full" [disabled]="puntaje() === 0 || enviandoValoracion()" (click)="valorar()">
              {{ i18n.t('valoracion.enviar') }}
            </button>
          </section>
        } @else if (p.valorado) {
          <p class="mt-8 text-center text-lg font-semibold text-hoja">{{ i18n.t('valoracion.gracias') }}</p>
        }

        @if (terminado() || p.estado === 'Listo') {
          <div class="mt-8 text-center">
            <a [routerLink]="['/m', codigo()]" class="btn-secundario">{{ i18n.t('seguimiento.otroPedido') }}</a>
          </div>
        }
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

  private cargar(): void {
    this.pedidos.estado(Number(this.id()), this.t()).subscribe({
      next: p => this.pedido.set(p),
      error: (e: HttpErrorResponse) => {
        if (e.status === 404 || e.status === 400) this.noEncontrado.set(true);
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
