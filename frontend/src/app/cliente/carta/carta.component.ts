import { Component, DestroyRef, ElementRef, OnInit, effect, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuService } from '../../core/api/menu.service';
import { CartStore, CANTIDAD_MAXIMA } from '../../core/cart/cart.store';
import { TranslationService } from '../../core/i18n/translation.service';
import { CategoriaMenu, ProductoMenu } from '../../core/models/api.models';
import { SolesPipe } from '../../shared/soles.pipe';
import { ClienteHeaderComponent } from '../cliente-header.component';
import { QrInvalidoComponent } from '../qr-invalido.component';
import { AngieChatComponent } from '../chat/angie-chat.component';
import { usarMesa } from '../mesa';
import { UltimoPedido, leerUltimoPedido } from '../ultimo-pedido';

@Component({
  selector: 'app-carta',
  imports: [RouterLink, SolesPipe, ClienteHeaderComponent, QrInvalidoComponent, AngieChatComponent],
  template: `
    <app-cliente-header [codigo]="codigo()" [mesa]="mesa.numero()" />

    @if (mesa.invalida()) {
      <app-qr-invalido />
    } @else {
      @if (categorias().length > 1) {
        <nav class="sticky top-0 z-20 border-b border-linea bg-crema/95 shadow-[0_6px_16px_-14px_rgb(43_29_21/0.5)] backdrop-blur"
          [attr.aria-label]="i18n.t('carta.categorias')">
          <ul #navCategorias class="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3 [scrollbar-width:none] lg:px-8">
            @for (c of categorias(); track c.id) {
              <li>
                <a [href]="'#cat-' + c.id" (click)="irA($event, c.id)" [attr.data-cat]="c.id"
                  [attr.aria-current]="activa() === c.id ? 'true' : null"
                  class="block min-h-11 rounded-full px-4 py-2.5 text-[0.9375rem] font-bold whitespace-nowrap transition-colors"
                  [class]="activa() === c.id ? 'bg-mostaza text-tinta' : 'bg-papel text-espresso ring-1 ring-linea hover:ring-espresso/40'">
                  {{ i18n.pick(c.nombreEs, c.nombreEn) }}
                </a>
              </li>
            }
          </ul>
        </nav>
      }

      <div class="mx-auto max-w-6xl px-5 pt-5 pb-36 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12 lg:px-8 lg:pb-16">
        <main>
          @if (ultimo(); as u) {
            <a data-testid="ultimo-pedido" [routerLink]="['/m', codigo(), 'pedido', u.id]" [queryParams]="{ t: u.token }"
              class="mb-2 flex min-h-14 items-center gap-3 rounded-2xl bg-papel px-4 py-3 font-semibold text-espresso ring-1 ring-linea hover:ring-espresso/40">
              <span class="grid size-9 shrink-0 place-items-center rounded-full bg-hoja/12 text-hoja" aria-hidden="true">
                <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>
              </span>
              <span class="flex-1">{{ i18n.t('carta.verEstado', { id: u.id }) }}</span>
              <svg aria-hidden="true" viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6" /></svg>
            </a>
          }

          @if (masPedidos().length > 0 && !cargando()) {
            <section data-testid="mas-pedidos" class="mt-3 -mx-5 lg:mx-0" aria-labelledby="h-mas-pedidos">
              <div class="px-5 lg:px-0">
                <h2 id="h-mas-pedidos" class="flex items-center gap-2 text-xl font-extrabold whitespace-nowrap text-espresso">
                  <svg aria-hidden="true" viewBox="0 0 24 24" class="size-5 text-mostaza" fill="currentColor"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5-4.9-4.5 6.6-.8z"/></svg>
                  {{ i18n.t('recomendaciones.masPedidos') }}
                </h2>
                <p class="text-sm text-gris">{{ i18n.t('recomendaciones.masPedidosSub') }}</p>
              </div>
              <ul class="mt-3 flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] lg:grid lg:grid-cols-4 lg:px-0">
                @for (p of masPedidos(); track p.id; let i = $index) {
                  @let nombre = i18n.pick(p.nombreEs, p.nombreEn);
                  <li class="flex w-44 shrink-0 snap-start flex-col justify-between gap-3 rounded-2xl bg-papel p-4 ring-1 ring-linea lg:w-auto">
                    <div>
                      <span class="precio text-xs font-extrabold text-vino">#{{ i + 1 }}</span>
                      <p class="leading-snug font-bold">{{ nombre }}</p>
                    </div>
                    <div class="flex items-center justify-between gap-2">
                      <span class="precio font-bold text-espresso">{{ p.precio | soles }}</span>
                      <button type="button" (click)="agregar(p, true)" [disabled]="cart.cantidadDe(p.id) >= max"
                        [attr.aria-label]="i18n.t('carta.agregar', { producto: nombre })"
                        class="grid size-10 place-items-center rounded-full bg-espresso text-xl font-bold text-white hover:bg-espresso-claro disabled:opacity-40">+</button>
                    </div>
                  </li>
                }
              </ul>
            </section>
          }

          @if (cargando()) {
            <div class="space-y-6 py-6" aria-live="polite">
              <span class="solo-lector">{{ i18n.t('carta.cargando') }}</span>
              @for (i of [1, 2, 3, 4]; track i) {
                <div class="animate-pulse space-y-2" aria-hidden="true">
                  <div class="h-5 w-1/2 rounded bg-linea"></div>
                  <div class="h-4 w-4/5 rounded bg-linea/70"></div>
                </div>
              }
            </div>
          } @else if (error()) {
            <div class="py-10">
              <p class="mb-4 text-lg">{{ i18n.t('carta.errorRed') }}</p>
              <button type="button" class="btn-secundario" (click)="cargar()">{{ i18n.t('carta.reintentar') }}</button>
            </div>
          } @else if (categorias().length === 0) {
            <p class="py-10 text-lg text-gris">{{ i18n.t('carta.vacia') }}</p>
          }

          @for (c of categorias(); track c.id) {
            <section [id]="'cat-' + c.id" [attr.data-seccion]="c.id" class="scroll-mt-24 pt-7 first-of-type:pt-3" [attr.aria-labelledby]="'h-cat-' + c.id">
              <h2 [id]="'h-cat-' + c.id" class="flex items-center gap-3 text-[1.75rem] leading-tight font-extrabold tracking-tight text-espresso">
                {{ i18n.pick(c.nombreEs, c.nombreEn) }}
                <span class="h-0.5 flex-1 rounded bg-linea" aria-hidden="true"></span>
              </h2>
              <ul class="mt-1 grid md:grid-cols-2 md:gap-x-10">
                @for (p of c.productos; track p.id) {
                  @let nombre = i18n.pick(p.nombreEs, p.nombreEn);
                  @let cantidad = cart.cantidadDe(p.id);
                  <li class="flex flex-col gap-2.5 border-b border-linea py-4">
                    <div class="flex items-baseline gap-2">
                      <h3 class="text-[1.125rem] leading-snug font-bold">{{ nombre }}</h3>
                      <span class="guia" aria-hidden="true"></span>
                      <span class="precio text-[1.0625rem] font-bold text-espresso">{{ p.precio | soles }}</span>
                    </div>
                    <div class="flex items-end justify-between gap-4">
                      <p class="text-[0.9375rem] leading-relaxed text-gris">{{ i18n.pick(p.descripcionEs, p.descripcionEn) }}</p>
                      @if (cantidad === 0) {
                        <button type="button" (click)="agregar(p)" [attr.aria-label]="i18n.t('carta.agregar', { producto: nombre })"
                          class="btn-secundario min-h-11 shrink-0 gap-1.5 px-4 text-[0.9375rem]">
                          <span aria-hidden="true" class="text-lg leading-none">+</span>{{ i18n.t('carta.agregarCorto') }}
                        </button>
                      } @else {
                        <div class="flex shrink-0 items-center rounded-full bg-espresso p-1 text-white">
                          <button type="button" (click)="cart.remove(p)" [attr.aria-label]="i18n.t('carta.quitar', { producto: nombre })"
                            class="grid size-10 place-items-center rounded-full text-xl font-bold hover:bg-white/15">−</button>
                          <span class="precio w-7 text-center text-lg font-bold" aria-live="polite">{{ cantidad }}</span>
                          <button type="button" (click)="agregar(p)" [disabled]="cantidad >= max"
                            [attr.aria-label]="i18n.t('carta.agregar', { producto: nombre })"
                            class="grid size-10 place-items-center rounded-full text-xl font-bold hover:bg-white/15 disabled:opacity-40">+</button>
                        </div>
                      }
                    </div>
                  </li>
                }
              </ul>
            </section>
          }
        </main>

        <!-- PC: el pedido siempre visible a la derecha -->
        <aside class="hidden lg:block" [attr.aria-label]="i18n.t('carrito.titulo')">
          <div class="sticky top-24 pt-3">
            <div class="comanda rounded-t-2xl px-5 pt-5 shadow-sm">
              <h2 class="text-xl font-extrabold">{{ i18n.t('carrito.titulo') }}</h2>
              @if (cart.count() === 0) {
                <p class="mt-2 pb-2 text-gris">{{ i18n.t('carta.resumenVacio') }}</p>
              } @else {
                <ul class="mt-3 max-h-[45vh] space-y-2 overflow-y-auto pr-1">
                  @for (item of cart.items(); track item.producto.id) {
                    <li class="flex items-baseline justify-between gap-3">
                      <span><span class="precio font-extrabold">{{ item.cantidad }}×</span> {{ i18n.pick(item.producto.nombreEs, item.producto.nombreEn) }}</span>
                      <span class="precio shrink-0">{{ item.producto.precio * item.cantidad | soles }}</span>
                    </li>
                  }
                </ul>
                <div class="comanda-perforada mt-4 flex items-baseline justify-between pt-3">
                  <span class="font-semibold">{{ i18n.t('carrito.total') }}</span>
                  <span class="precio text-2xl font-extrabold">{{ cart.total() | soles }}</span>
                </div>
              }
            </div>
            @if (cart.count() > 0) {
              <a [routerLink]="['/m', codigo(), 'carrito']" class="btn-primario mt-4 w-full min-h-13 text-[1.0625rem]">{{ i18n.t('carta.revisar') }}</a>
            }
          </div>
        </aside>
      </div>

      <!-- Celular y tablet: barra inferior con el pedido -->
      @if (cart.count() > 0) {
        <div class="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-crema via-crema/90 to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden">
          <a [routerLink]="['/m', codigo(), 'carrito']"
            class="mx-auto flex min-h-15 max-w-xl items-center justify-between gap-3 rounded-full bg-espresso py-2 pr-6 pl-2 text-white shadow-xl shadow-espresso/30">
            <span class="flex items-center gap-3">
              <span class="precio grid size-11 place-items-center rounded-full bg-vino text-lg font-extrabold" [class.animate-rebote]="rebote()">{{ cart.count() }}</span>
              <span class="text-[1.0625rem] font-bold">{{ i18n.t('carta.verPedido') }}</span>
            </span>
            <span class="precio text-lg font-extrabold">{{ cart.total() | soles }}</span>
          </a>
        </div>
      }

      <app-angie-chat [codigo]="codigo()" [conBarra]="cart.count() > 0" />

      <p class="solo-lector" aria-live="polite">{{ anuncio() }}</p>
    }
  `
})
export class CartaComponent implements OnInit {
  protected readonly i18n = inject(TranslationService);
  protected readonly cart = inject(CartStore);
  private readonly menu = inject(MenuService);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly mesa = usarMesa();
  protected readonly max = CANTIDAD_MAXIMA;

  readonly codigo = input.required<string>();
  protected readonly categorias = signal<CategoriaMenu[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal(false);
  protected readonly ultimo = signal<UltimoPedido | null>(null);
  protected readonly activa = signal<number | null>(null);
  protected readonly rebote = signal(false);
  protected readonly anuncio = signal('');
  protected readonly masPedidos = signal<ProductoMenu[]>([]);
  private readonly navCategorias = viewChild<ElementRef<HTMLUListElement>>('navCategorias');
  private observador?: IntersectionObserver;

  constructor() {
    // Mantiene visible la pastilla de la categoría activa en la barra.
    effect(() => {
      const id = this.activa();
      const nav = this.navCategorias()?.nativeElement;
      const pill = nav?.querySelector<HTMLElement>(`[data-cat="${id}"]`);
      if (nav && pill) nav.scrollTo({ left: pill.offsetLeft - nav.clientWidth / 2 + pill.clientWidth / 2, behavior: 'smooth' });
    });
    this.destroyRef.onDestroy(() => this.observador?.disconnect());
  }

  ngOnInit(): void {
    this.ultimo.set(leerUltimoPedido(this.codigo()));
    this.cart.init(this.codigo());
    this.mesa.cargar(this.codigo());
    this.cargar();
    // Extra: si falla, la carta se muestra igual sin la franja.
    this.menu.recomendaciones().subscribe({ next: r => this.masPedidos.set(r.masPedidos), error: () => this.masPedidos.set([]) });
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(false);
    this.menu.menu().subscribe({
      next: c => {
        this.categorias.set(c);
        this.activa.set(c[0]?.id ?? null);
        this.cargando.set(false);
        setTimeout(() => this.observarSecciones());
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      }
    });
  }

  protected agregar(p: ProductoMenu, recomendado = false): void {
    this.cart.add(p, recomendado);
    this.anuncio.set(this.i18n.t('carta.agregado', { producto: this.i18n.pick(p.nombreEs, p.nombreEn) }));
    this.rebote.set(false);
    requestAnimationFrame(() => this.rebote.set(true));
  }

  protected irA(ev: Event, id: number): void {
    ev.preventDefault();
    this.activa.set(id);
    document.getElementById(`cat-${id}`)?.scrollIntoView({ block: 'start' });
  }

  /** Marca la categoría que se está leyendo (scroll-spy). */
  private observarSecciones(): void {
    if (typeof IntersectionObserver === 'undefined') return;
    this.observador?.disconnect();
    this.observador = new IntersectionObserver(
      entradas => {
        const visible = entradas.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) this.activa.set(Number((visible.target as HTMLElement).dataset['seccion']));
      },
      { rootMargin: '-90px 0px -65% 0px' }
    );
    this.host.nativeElement.querySelectorAll('[data-seccion]').forEach((s: Element) => this.observador!.observe(s));
  }
}
