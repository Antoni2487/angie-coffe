import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MenuService } from '../../core/api/menu.service';
import { PedidosService } from '../../core/api/pedidos.service';
import { CartStore, CANTIDAD_MAXIMA, NOTA_MAXIMA } from '../../core/cart/cart.store';
import { TranslationService } from '../../core/i18n/translation.service';
import { ErrorApi, Sugerencia } from '../../core/models/api.models';
import { SolesPipe } from '../../shared/soles.pipe';
import { ClienteHeaderComponent } from '../cliente-header.component';
import { usarMesa } from '../mesa';
import { guardarUltimoPedido } from '../ultimo-pedido';

@Component({
  selector: 'app-carrito',
  imports: [RouterLink, SolesPipe, ClienteHeaderComponent],
  template: `
    <app-cliente-header [codigo]="codigo()" [mesa]="mesa.numero()" [compacto]="true" />

    <main class="mx-auto max-w-xl px-4 pt-5 pb-16 sm:px-6">
      <a [routerLink]="['/m', codigo()]" class="mb-4 inline-flex min-h-11 items-center gap-2 rounded-full pr-3 font-semibold text-espresso hover:underline">
        <svg aria-hidden="true" viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6" /></svg> {{ i18n.t('carrito.volver') }}
      </a>

      @if (cart.count() === 0) {
        <div class="rounded-2xl bg-papel px-6 py-10 text-center ring-1 ring-linea">
          <p class="mb-5 text-lg">{{ i18n.t('carrito.vacio') }}</p>
          <a [routerLink]="['/m', codigo()]" class="btn-primario">{{ i18n.t('carrito.irCarta') }}</a>
        </div>
      } @else {
        <section class="comanda rounded-t-2xl px-5 pt-5 shadow-sm sm:px-7 sm:pt-6" aria-labelledby="titulo-comanda">
          <div class="flex items-baseline justify-between gap-3">
            <h1 id="titulo-comanda" class="text-[1.75rem] font-extrabold tracking-tight text-espresso">{{ i18n.t('carrito.titulo') }}</h1>
            <span class="text-sm font-semibold text-gris">{{ i18n.t('carta.unidades', { n: cart.count() }) }}</span>
          </div>

          <ul class="mt-2 divide-y divide-dashed divide-linea">
            @for (item of cart.items(); track item.producto.id) {
              @let nombre = i18n.pick(item.producto.nombreEs, item.producto.nombreEn);
              <li class="py-4">
                <div class="flex items-baseline gap-2">
                  <span class="font-bold" [class.line-through]="item.agotado" [class.text-gris]="item.agotado">{{ nombre }}</span>
                  <span class="guia" aria-hidden="true"></span>
                  <span class="precio font-bold">{{ item.producto.precio * item.cantidad | soles }}</span>
                </div>
                @if (item.agotado) {
                  <div class="mt-2 flex items-center justify-between gap-3 rounded-xl bg-vino/8 px-3 py-2.5 ring-1 ring-vino/20">
                    <p class="text-sm font-bold text-vino">{{ i18n.t('carrito.agotado') }}</p>
                    <button type="button" class="btn-peligro min-h-10 px-4 text-sm" (click)="cart.setCantidad(item.producto.id, 0)">
                      {{ i18n.t('carrito.quitar') }}
                    </button>
                  </div>
                } @else {
                  <div class="mt-2 flex items-center justify-between">
                    <span class="precio text-sm text-gris">{{ item.producto.precio | soles }} {{ i18n.t('carrito.cu') }}</span>
                    <div class="flex items-center rounded-full bg-crema p-1 ring-1 ring-linea">
                      <button type="button" (click)="cart.remove(item.producto)" [attr.aria-label]="i18n.t('carta.quitar', { producto: nombre })"
                        class="grid size-10 place-items-center rounded-full text-xl font-bold text-espresso hover:bg-white">−</button>
                      <span class="precio w-8 text-center text-lg font-bold">{{ item.cantidad }}</span>
                      <button type="button" (click)="cart.add(item.producto)" [disabled]="item.cantidad >= max"
                        [attr.aria-label]="i18n.t('carta.agregar', { producto: nombre })"
                        class="grid size-10 place-items-center rounded-full bg-espresso text-xl font-bold text-white hover:bg-espresso-claro disabled:opacity-40">+</button>
                    </div>
                  </div>
                }
              </li>
            }
          </ul>

          <div class="comanda-perforada mt-1 pt-4">
            <label for="nota" class="font-bold">{{ i18n.t('carrito.nota') }}</label>
            <textarea id="nota" rows="2" class="campo mt-2 resize-none" [maxLength]="notaMax" aria-describedby="nota-contador"
              [placeholder]="i18n.t('carrito.notaAyuda')" [value]="cart.nota()"
              (input)="actualizarNota($event)"></textarea>
            <p id="nota-contador" class="precio mt-1 text-right text-xs text-gris">{{ cart.nota().length }}/{{ notaMax }}</p>
          </div>

          <div class="comanda-perforada mt-3 flex items-baseline justify-between pt-4">
            <span class="text-lg font-bold">{{ i18n.t('carrito.total') }}</span>
            <span class="precio text-[2.25rem] leading-none font-extrabold text-espresso">{{ cart.total() | soles }}</span>
          </div>
        </section>

        @if (sugerencias().length > 0) {
          <section data-testid="sugerencias" class="mt-6 rounded-2xl bg-papel p-4 ring-1 ring-linea sm:p-5" aria-labelledby="titulo-sugerencias">
            <h2 id="titulo-sugerencias" class="flex items-center gap-2 text-lg font-extrabold text-espresso">
              <svg aria-hidden="true" viewBox="0 0 24 24" class="size-5 text-mostaza" fill="currentColor"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z"/></svg>
              {{ i18n.t('recomendaciones.titulo') }}
            </h2>
            <ul class="mt-2 divide-y divide-linea">
              @for (s of sugerencias(); track s.producto.id) {
                @let nombre = i18n.pick(s.producto.nombreEs, s.producto.nombreEn);
                <li class="flex items-center gap-3 py-3">
                  <div class="min-w-0 flex-1">
                    <p class="leading-snug font-bold">{{ nombre }} <span class="precio font-bold whitespace-nowrap text-espresso">· {{ s.producto.precio | soles }}</span></p>
                    <p class="mt-0.5 text-sm leading-snug text-gris">{{ motivo(s) }}</p>
                  </div>
                  <button type="button" class="btn-secundario min-h-11 shrink-0 gap-1.5 px-4 text-[0.9375rem]"
                    [attr.aria-label]="i18n.t('carta.agregar', { producto: nombre })" (click)="agregarSugerencia(s)">
                    <span aria-hidden="true" class="text-lg leading-none">+</span>{{ i18n.t('carta.agregarCorto') }}
                  </button>
                </li>
              }
            </ul>
          </section>
        }

        @if (error(); as msg) {
          <p class="mt-6 flex gap-3 rounded-xl bg-vino/8 px-4 py-3 font-semibold text-vino ring-1 ring-vino/25" role="alert">
            <svg viewBox="0 0 24 24" class="mt-0.5 size-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>
            {{ msg }}
          </p>
        }

        <div class="sticky bottom-0 -mx-4 mt-6 bg-gradient-to-t from-crema via-crema to-crema/0 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:bg-none sm:p-0">
          <button type="button" data-testid="enviar" class="btn-primario w-full min-h-14 justify-between px-6 text-lg shadow-lg shadow-espresso/25"
            [class.justify-center]="enviando()" [disabled]="enviando() || cart.hayAgotados()" (click)="enviar()">
            @if (enviando()) {
              <span class="flex items-center gap-2">
                <svg viewBox="0 0 24 24" class="size-5 animate-spin" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.2-8.6" stroke-linecap="round"/></svg>
                {{ i18n.t('carrito.enviando') }}
              </span>
            } @else {
              <span>{{ i18n.t('carrito.enviar') }}</span>
              <span class="precio">{{ cart.total() | soles }}</span>
            }
          </button>
        </div>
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
  protected readonly sugerencias = signal<Sugerencia[]>([]);
  private readonly menu = inject(MenuService);
  /** Ids del carrito (ordenados): las sugerencias se piden de nuevo solo si cambia qué hay, no cuánto. */
  private readonly idsCarrito = computed(() => this.cart.items().map(i => i.producto.id).sort((a, b) => a - b).join(','));
  private consulta = 0;

  constructor() {
    effect(() => {
      const ids = this.idsCarrito();
      untracked(() => this.cargarSugerencias(ids));
    });
  }

  private cargarSugerencias(ids: string): void {
    const n = ++this.consulta;
    if (!ids) {
      this.sugerencias.set([]);
      return;
    }
    this.menu.recomendaciones(ids.split(',').map(Number)).subscribe({
      next: r => { if (n === this.consulta) this.sugerencias.set(r.sugeridos); },
      // Las sugerencias son un extra: si fallan, el carrito sigue funcionando sin ellas.
      error: () => { if (n === this.consulta) this.sugerencias.set([]); }
    });
  }

  protected motivo(s: Sugerencia): string {
    const con = this.cart.items().find(i => i.producto.id === s.conProductoId)?.producto;
    if (s.motivo === 'combina' && con)
      return this.i18n.t('recomendaciones.motivo.combina', { producto: this.i18n.pick(con.nombreEs, con.nombreEn) });
    return this.i18n.t(s.motivo === 'complemento' ? 'recomendaciones.motivo.complemento' : 'recomendaciones.motivo.popular');
  }

  protected agregarSugerencia(s: Sugerencia): void {
    this.cart.add(s.producto, true);
  }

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
      items: this.cart.items().map(i => ({ productoId: i.producto.id, cantidad: i.cantidad, ...(i.recomendado ? { recomendado: true } : {}) }))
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
