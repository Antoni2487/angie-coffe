import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PedidosService } from '../../core/api/pedidos.service';
import { CartStore, CANTIDAD_MAXIMA, NOTA_MAXIMA } from '../../core/cart/cart.store';
import { TranslationService } from '../../core/i18n/translation.service';
import { ErrorApi } from '../../core/models/api.models';
import { SolesPipe } from '../../shared/soles.pipe';
import { ClienteHeaderComponent } from '../cliente-header.component';
import { usarMesa } from '../mesa';
import { guardarUltimoPedido } from '../ultimo-pedido';

@Component({
  selector: 'app-carrito',
  imports: [RouterLink, SolesPipe, ClienteHeaderComponent],
  template: `
    <app-cliente-header [codigo]="codigo()" [mesa]="mesa.numero()" />

    <main class="mx-auto max-w-xl px-4 pt-6 pb-16">
      <a [routerLink]="['/m', codigo()]" class="mb-5 inline-flex min-h-11 items-center gap-2 font-semibold text-hoja">
        <span aria-hidden="true">‹</span> {{ i18n.t('carrito.volver') }}
      </a>

      @if (cart.count() === 0) {
        <p class="mb-4 text-lg">{{ i18n.t('carrito.vacio') }}</p>
        <a [routerLink]="['/m', codigo()]" class="btn-primario">{{ i18n.t('carrito.irCarta') }}</a>
      } @else {
        <section class="comanda rounded-t-2xl px-5 pt-5" aria-labelledby="titulo-comanda">
          <h1 id="titulo-comanda" class="text-2xl font-extrabold tracking-tight">{{ i18n.t('carrito.titulo') }}</h1>

          <ul class="mt-3 divide-y divide-dashed divide-linea">
            @for (item of cart.items(); track item.producto.id) {
              @let nombre = i18n.pick(item.producto.nombreEs, item.producto.nombreEn);
              <li class="py-3" [class.opacity-90]="item.agotado">
                <div class="flex items-baseline justify-between gap-3">
                  <span class="font-semibold" [class.line-through]="item.agotado">{{ nombre }}</span>
                  <span class="precio font-semibold">{{ item.producto.precio * item.cantidad | soles }}</span>
                </div>
                @if (item.agotado) {
                  <div class="mt-2 flex items-center justify-between gap-3 rounded-lg bg-cereza/8 px-3 py-2">
                    <p class="text-sm font-semibold text-cereza">{{ i18n.t('carrito.agotado') }}</p>
                    <button type="button" class="btn-peligro min-h-9 px-4 text-sm" (click)="cart.setCantidad(item.producto.id, 0)">
                      {{ i18n.t('carrito.quitar') }}
                    </button>
                  </div>
                } @else {
                  <div class="mt-1 flex items-center justify-between">
                    <span class="precio text-sm text-gris">{{ item.producto.precio | soles }} c/u</span>
                    <div class="flex items-center gap-1">
                      <button type="button" (click)="cart.remove(item.producto)" [attr.aria-label]="i18n.t('carta.quitar', { producto: nombre })"
                        class="grid size-10 place-items-center rounded-full border border-hoja/30 text-lg font-bold text-hoja">−</button>
                      <span class="precio w-7 text-center font-bold">{{ item.cantidad }}</span>
                      <button type="button" (click)="cart.add(item.producto)" [disabled]="item.cantidad >= max"
                        [attr.aria-label]="i18n.t('carta.agregar', { producto: nombre })"
                        class="grid size-10 place-items-center rounded-full bg-hoja text-lg font-bold text-white disabled:opacity-40">+</button>
                    </div>
                  </div>
                }
              </li>
            }
          </ul>

          <div class="comanda-perforada mt-2 pt-4">
            <label for="nota" class="font-semibold">{{ i18n.t('carrito.nota') }}</label>
            <textarea id="nota" rows="2" class="campo mt-1.5 resize-none" [maxLength]="notaMax"
              [placeholder]="i18n.t('carrito.notaAyuda')" [value]="cart.nota()"
              (input)="actualizarNota($event)"></textarea>
            <p class="precio mt-1 text-right text-xs text-gris">{{ cart.nota().length }}/{{ notaMax }}</p>
          </div>

          <div class="comanda-perforada mt-3 flex items-baseline justify-between pt-4">
            <span class="text-lg font-semibold">{{ i18n.t('carrito.total') }}</span>
            <span class="precio text-3xl font-extrabold">{{ cart.total() | soles }}</span>
          </div>
        </section>

        @if (error(); as msg) {
          <p class="mt-6 rounded-xl border border-cereza/30 bg-cereza/8 px-4 py-3 font-semibold text-cereza" role="alert">{{ msg }}</p>
        }

        <button type="button" data-testid="enviar" class="btn-primario mt-6 w-full min-h-14 text-lg"
          [disabled]="enviando() || cart.hayAgotados()" (click)="enviar()">
          {{ enviando() ? i18n.t('carrito.enviando') : i18n.t('carrito.enviar') }}
        </button>
      }
    </main>
  `
})
export class CarritoComponent implements OnInit {
  protected readonly i18n = inject(TranslationService);
  protected readonly cart = inject(CartStore);
  private readonly pedidos = inject(PedidosService);
  private readonly router = inject(Router);
  protected readonly mesa = usarMesa();
  protected readonly max = CANTIDAD_MAXIMA;
  protected readonly notaMax = NOTA_MAXIMA;

  readonly codigo = input.required<string>();
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.cart.init(this.codigo());
    this.mesa.cargar(this.codigo());
  }

  protected actualizarNota(ev: Event): void {
    this.cart.nota.set((ev.target as HTMLTextAreaElement).value.slice(0, NOTA_MAXIMA));
    this.cart.guardar();
  }

  enviar(): void {
    if (this.enviando() || this.cart.hayAgotados()) return;
    this.enviando.set(true);
    this.error.set(null);
    const nota = this.cart.nota().trim();
    this.pedidos.crear({
      codigoMesa: this.codigo(),
      idioma: this.i18n.lang(),
      nota: nota || null,
      items: this.cart.items().map(i => ({ productoId: i.producto.id, cantidad: i.cantidad }))
    }).subscribe({
      next: p => {
        this.cart.clear();
        guardarUltimoPedido(this.codigo(), { id: p.id, token: p.tokenSeguimiento });
        void this.router.navigate(['/m', this.codigo(), 'pedido', p.id], { queryParams: { t: p.tokenSeguimiento } });
      },
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        const cuerpo = e.error as ErrorApi | null;
        if (e.status === 422 && cuerpo?.productoId) {
          this.cart.marcarAgotado(cuerpo.productoId);
          this.error.set(this.i18n.t('carrito.errorAgotado'));
        } else if (e.status === 429) {
          this.error.set(this.i18n.t('carrito.errorLimite'));
        } else if (e.status === 404) {
          this.error.set(this.i18n.t('carrito.errorMesa'));
        } else {
          this.error.set(this.i18n.t('carrito.errorRed'));
        }
      }
    });
  }
}
