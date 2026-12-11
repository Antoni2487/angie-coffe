import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuService } from '../../core/api/menu.service';
import { CartStore, CANTIDAD_MAXIMA } from '../../core/cart/cart.store';
import { TranslationService } from '../../core/i18n/translation.service';
import { CategoriaMenu } from '../../core/models/api.models';
import { SolesPipe } from '../../shared/soles.pipe';
import { ClienteHeaderComponent } from '../cliente-header.component';
import { QrInvalidoComponent } from '../qr-invalido.component';
import { usarMesa } from '../mesa';
import { UltimoPedido, leerUltimoPedido } from '../ultimo-pedido';

@Component({
  selector: 'app-carta',
  imports: [RouterLink, SolesPipe, ClienteHeaderComponent, QrInvalidoComponent],
  template: `
    <app-cliente-header [codigo]="codigo()" [mesa]="mesa.numero()" />

    @if (mesa.invalida()) {
      <app-qr-invalido />
    } @else {
      @if (categorias().length > 1) {
        <nav class="sticky top-0 z-10 border-b border-linea bg-leche/95 backdrop-blur">
          <ul class="mx-auto flex max-w-2xl gap-2 overflow-x-auto px-5 py-3 [scrollbar-width:none]">
            @for (c of categorias(); track c.id) {
              <li>
                <a [href]="'#cat-' + c.id" (click)="irA($event, c.id)"
                  class="block min-h-10 rounded-full border border-hoja/25 bg-white px-4 py-2 text-sm font-semibold whitespace-nowrap text-hoja hover:border-hoja">
                  {{ i18n.pick(c.nombreEs, c.nombreEn) }}
                </a>
              </li>
            }
          </ul>
        </nav>
      }

      <main class="mx-auto max-w-2xl px-5 pt-4 pb-32">
        @if (ultimo(); as u) {
          <a data-testid="ultimo-pedido" [routerLink]="['/m', codigo(), 'pedido', u.id]" [queryParams]="{ t: u.token }"
            class="mt-2 flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 font-semibold text-hoja ring-1 ring-hoja/20">
            <span>{{ i18n.t('carta.verEstado', { id: u.id }) }}</span>
            <span aria-hidden="true">›</span>
          </a>
        }
        @if (cargando()) {
          <p class="py-10 text-gris" aria-live="polite">{{ i18n.t('carta.cargando') }}</p>
        } @else if (error()) {
          <div class="py-10">
            <p class="mb-4">{{ i18n.t('carta.errorRed') }}</p>
            <button type="button" class="btn-secundario" (click)="cargar()">{{ i18n.t('carta.reintentar') }}</button>
          </div>
        } @else if (categorias().length === 0) {
          <p class="py-10 text-gris">{{ i18n.t('carta.vacia') }}</p>
        }

        @for (c of categorias(); track c.id) {
          <section [id]="'cat-' + c.id" class="scroll-mt-20 pt-6">
            <h2 class="mb-1 text-2xl font-extrabold tracking-tight text-hoja">{{ i18n.pick(c.nombreEs, c.nombreEn) }}</h2>
            <ul class="divide-y divide-linea">
              @for (p of c.productos; track p.id) {
                @let nombre = i18n.pick(p.nombreEs, p.nombreEn);
                @let cantidad = cart.cantidadDe(p.id);
                <li class="flex items-start gap-4 py-4">
                  <div class="min-w-0 flex-1">
                    <h3 class="text-lg leading-snug font-semibold">{{ nombre }}</h3>
                    @if (i18n.pick(p.descripcionEs, p.descripcionEn); as desc) {
                      <p class="mt-0.5 text-[0.9375rem] leading-relaxed text-gris">{{ desc }}</p>
                    }
                    <p class="precio mt-1.5 font-semibold">{{ p.precio | soles }}</p>
                  </div>
                  <div class="flex shrink-0 items-center gap-1 pt-1">
                    @if (cantidad > 0) {
                      <button type="button" (click)="cart.remove(p)" [attr.aria-label]="i18n.t('carta.quitar', { producto: nombre })"
                        class="grid size-11 place-items-center rounded-full border border-hoja/30 text-xl font-bold text-hoja">−</button>
                      <span class="precio w-7 text-center text-lg font-bold" aria-live="polite">{{ cantidad }}</span>
                    }
                    <button type="button" (click)="cart.add(p)" [disabled]="cantidad >= max"
                      [attr.aria-label]="i18n.t('carta.agregar', { producto: nombre })"
                      class="grid size-11 place-items-center rounded-full bg-hoja text-2xl font-bold text-white disabled:opacity-40">+</button>
                  </div>
                </li>
              }
            </ul>
          </section>
        }
      </main>

      @if (cart.count() > 0) {
        <div class="fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <a [routerLink]="['/m', codigo(), 'carrito']"
            class="mx-auto flex min-h-14 max-w-2xl items-center justify-between gap-3 rounded-full bg-hoja py-2 pr-6 pl-2 text-white shadow-lg shadow-hoja/30">
            <span class="flex items-center gap-3">
              <span class="precio grid size-10 place-items-center rounded-full bg-cereza text-lg font-bold">{{ cart.count() }}</span>
              <span class="font-semibold">{{ i18n.t('carta.verPedido') }}</span>
            </span>
            <span class="precio text-lg font-bold">{{ cart.total() | soles }}</span>
          </a>
        </div>
      }
    }
  `
})
export class CartaComponent implements OnInit {
  protected readonly i18n = inject(TranslationService);
  protected readonly cart = inject(CartStore);
  private readonly menu = inject(MenuService);
  protected readonly mesa = usarMesa();
  protected readonly max = CANTIDAD_MAXIMA;

  readonly codigo = input.required<string>();
  protected readonly categorias = signal<CategoriaMenu[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal(false);
  protected readonly ultimo = signal<UltimoPedido | null>(null);

  ngOnInit(): void {
    this.ultimo.set(leerUltimoPedido(this.codigo()));
    this.cart.init(this.codigo());
    this.mesa.cargar(this.codigo());
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(false);
    this.menu.menu().subscribe({
      next: c => {
        this.categorias.set(c);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      }
    });
  }

  protected irA(ev: Event, id: number): void {
    ev.preventDefault();
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
