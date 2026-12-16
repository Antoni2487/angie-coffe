import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, effect, inject, input, signal, viewChild } from '@angular/core';
import { ChatService } from '../../core/api/chat.service';
import { CartStore } from '../../core/cart/cart.store';
import { TranslationService } from '../../core/i18n/translation.service';
import { ProductoSugerido, RolChat } from '../../core/models/api.models';
import { SolesPipe } from '../../shared/soles.pipe';

export interface MensajeChat { rol: RolChat; texto: string; productos?: ProductoSugerido[]; }

const TEXTO_MAXIMO = 500;
const MENSAJES_ENVIADOS = 20;

/** "Angie", la mesera virtual: botón flotante y panel de chat en la carta. */
@Component({
  selector: 'app-angie-chat',
  imports: [SolesPipe],
  host: { '(document:keydown.escape)': 'cerrar()' },
  template: `
    @if (disponible()) {
      @if (!abierto()) {
        <button type="button" data-testid="abrir-chat" (click)="abrir()"
          class="fixed right-4 z-40 flex min-h-13 items-center gap-2 rounded-full bg-mostaza py-2 pr-5 pl-2 font-extrabold text-tinta shadow-xl shadow-espresso/25 ring-2 ring-white/60 transition-transform hover:scale-[1.03] lg:right-8 lg:bottom-8"
          [class]="conBarra() ? 'bottom-28' : 'bottom-6'">
          <span class="grid size-9 place-items-center rounded-full bg-espresso text-mostaza" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="size-5" fill="currentColor"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z"/></svg>
          </span>
          {{ i18n.t('chat.abrir') }}
        </button>
      } @else {
        <div class="fixed inset-0 z-40 bg-tinta/40 lg:hidden" (click)="cerrar()" aria-hidden="true"></div>
        <section role="dialog" aria-modal="true" aria-labelledby="chat-titulo" data-testid="panel-chat"
          class="fixed inset-x-0 bottom-0 z-50 flex h-[88dvh] flex-col overflow-hidden rounded-t-3xl bg-crema shadow-2xl lg:inset-x-auto lg:right-8 lg:bottom-8 lg:h-[38rem] lg:w-[25rem] lg:rounded-3xl lg:ring-1 lg:ring-linea">
          <header class="flex items-center gap-3 bg-pizarra px-5 py-4 text-white">
            <span class="grid size-11 shrink-0 place-items-center rounded-full bg-mostaza text-espresso" aria-hidden="true">
              <svg viewBox="0 0 24 24" class="size-6" fill="currentColor"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z"/></svg>
            </span>
            <div class="min-w-0 flex-1">
              <h2 id="chat-titulo" class="text-lg leading-tight font-extrabold">Angie</h2>
              <p class="text-sm text-tiza">{{ i18n.t('chat.subtitulo') }}</p>
            </div>
            <button type="button" (click)="cerrar()" [attr.aria-label]="i18n.t('chat.cerrar')"
              class="grid size-11 place-items-center rounded-full text-2xl hover:bg-white/10">×</button>
          </header>

          <div #lista class="flex-1 space-y-3 overflow-y-auto scroll-smooth px-4 py-4" aria-live="polite">
            @for (m of conversacion(); track $index) {
              @if (m.rol === 'cliente') {
                <p class="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-espresso px-4 py-2.5 text-white">{{ m.texto }}</p>
              } @else {
                <div class="max-w-[92%]">
                  <p class="w-fit rounded-2xl rounded-bl-md bg-papel px-4 py-2.5 ring-1 ring-linea">{{ m.texto }}</p>
                  @if (m.productos?.length) {
                    <ul class="mt-2 space-y-2">
                      @for (s of m.productos; track s.producto.id) {
                        @let nombre = i18n.pick(s.producto.nombreEs, s.producto.nombreEn);
                        <li class="flex items-center gap-3 rounded-2xl bg-papel px-3 py-2.5 ring-1 ring-mostaza/60">
                          <div class="min-w-0 flex-1">
                            <p class="leading-snug font-bold">{{ s.cantidad > 1 ? s.cantidad + '× ' : '' }}{{ nombre }}</p>
                            <p class="precio text-sm font-semibold text-espresso">{{ s.producto.precio | soles }}</p>
                          </div>
                          @if (agregados().has(s.producto.id)) {
                            <span class="flex min-h-10 items-center gap-1 px-2 text-sm font-bold text-hoja">✓ {{ i18n.t('chat.agregado') }}</span>
                          } @else {
                            <button type="button" (click)="agregar(s)" [attr.aria-label]="i18n.t('carta.agregar', { producto: nombre })"
                              class="btn-secundario min-h-10 shrink-0 gap-1 px-3 text-sm">
                              <span aria-hidden="true" class="text-base leading-none">+</span>{{ i18n.t('carta.agregarCorto') }}
                            </button>
                          }
                        </li>
                      }
                    </ul>
                  }
                </div>
              }
            }
            @if (enviando()) {
              <p class="flex w-fit gap-1 rounded-2xl rounded-bl-md bg-papel px-4 py-3.5 ring-1 ring-linea" [attr.aria-label]="i18n.t('chat.escribiendo')">
                <span class="size-2 animate-bounce rounded-full bg-gris"></span>
                <span class="size-2 animate-bounce rounded-full bg-gris [animation-delay:150ms]"></span>
                <span class="size-2 animate-bounce rounded-full bg-gris [animation-delay:300ms]"></span>
              </p>
            }
            @if (error(); as e) {
              <p role="alert" class="rounded-xl bg-vino/8 px-4 py-2.5 text-sm font-semibold text-vino ring-1 ring-vino/20">{{ e }}</p>
            }
          </div>

          @if (mensajes().length === 0) {
            <div class="flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
              @for (k of atajos; track k) {
                <button type="button" (click)="enviar(i18n.t(k))" [disabled]="enviando()"
                  class="min-h-10 shrink-0 rounded-full bg-papel px-4 text-sm font-bold text-espresso ring-1 ring-linea hover:ring-espresso/40">{{ i18n.t(k) }}</button>
              }
            </div>
          }

          <form class="flex items-end gap-2 border-t border-linea bg-papel px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            (submit)="$event.preventDefault(); enviar(texto())">
            <label for="chat-texto" class="solo-lector">{{ i18n.t('chat.placeholder') }}</label>
            <input #campo id="chat-texto" type="text" autocomplete="off" class="campo min-h-12 flex-1" [maxLength]="max"
              [placeholder]="i18n.t('chat.placeholder')" [value]="texto()" (input)="texto.set($any($event.target).value)" />
            <button type="submit" [disabled]="enviando() || !texto().trim()" [attr.aria-label]="i18n.t('chat.enviar')"
              class="grid size-12 shrink-0 place-items-center rounded-full bg-espresso text-white hover:bg-espresso-claro disabled:opacity-40">
              <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            </button>
          </form>
          <p class="bg-papel px-4 pb-2 text-center text-xs text-gris">{{ i18n.t('chat.aviso') }}</p>
        </section>
      }
    }
  `
})
export class AngieChatComponent implements OnInit {
  protected readonly i18n = inject(TranslationService);
  private readonly cart = inject(CartStore);
  private readonly api = inject(ChatService);

  readonly codigo = input.required<string>();
  /** En celular, la barra "Ver pedido" ocupa el borde inferior: el botón se coloca encima. */
  readonly conBarra = input(false);

  protected readonly max = TEXTO_MAXIMO;
  protected readonly atajos = ['chat.atajo.recomienda', 'chat.atajo.dulce', 'chat.atajo.compartir', 'chat.atajo.presupuesto'];
  protected readonly disponible = signal(false);
  protected readonly abierto = signal(false);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly texto = signal('');
  protected readonly mensajes = signal<MensajeChat[]>([]);
  protected readonly agregados = signal(new Set<number>());
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');
  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('campo');

  constructor() {
    // Al llegar un mensaje, baja hasta el final de la conversación.
    effect(() => {
      this.mensajes();
      this.enviando();
      const el = this.lista()?.nativeElement;
      if (el) setTimeout(() => (el.scrollTop = el.scrollHeight));
    });
  }

  ngOnInit(): void {
    const guardado = sessionStorage.getItem(this.clave());
    if (guardado) this.mensajes.set(JSON.parse(guardado) as MensajeChat[]);
    this.api.estado().subscribe({ next: e => this.disponible.set(e.disponible), error: () => this.disponible.set(false) });
  }

  /** El saludo es solo de la interfaz: no se envía al servidor. */
  protected conversacion(): MensajeChat[] {
    return [{ rol: 'angie', texto: this.i18n.t('chat.saludo') }, ...this.mensajes()];
  }

  protected abrir(): void {
    this.abierto.set(true);
    setTimeout(() => this.campo()?.nativeElement.focus());
  }

  cerrar(): void {
    this.abierto.set(false);
  }

  enviar(texto: string): void {
    const limpio = texto.trim().slice(0, TEXTO_MAXIMO);
    if (!limpio || this.enviando()) return;
    this.error.set(null);
    this.texto.set('');
    this.actualizar([...this.mensajes(), { rol: 'cliente', texto: limpio }]);
    this.enviando.set(true);
    this.api.enviar({
      codigoMesa: this.codigo(),
      idioma: this.i18n.lang(),
      mensajes: this.mensajes().slice(-MENSAJES_ENVIADOS).map(m => ({ rol: m.rol, texto: m.texto })),
      carrito: this.cart.items().map(i => i.producto.id)
    }).subscribe({
      next: r => {
        this.enviando.set(false);
        this.actualizar([...this.mensajes(), { rol: 'angie', texto: r.respuesta, productos: r.productos }]);
      },
      error: (e: HttpErrorResponse) => {
        this.enviando.set(false);
        // Se quita el mensaje que no obtuvo respuesta y se devuelve al campo para reintentar.
        this.actualizar(this.mensajes().slice(0, -1));
        this.texto.set(limpio);
        this.error.set(this.i18n.t(e.status === 429 ? 'chat.errorOcupado' : 'chat.error'));
      }
    });
  }

  protected agregar(s: ProductoSugerido): void {
    for (let i = 0; i < s.cantidad; i++) this.cart.add(s.producto, true);
    this.agregados.update(a => new Set(a).add(s.producto.id));
  }

  private actualizar(mensajes: MensajeChat[]): void {
    this.mensajes.set(mensajes);
    sessionStorage.setItem(this.clave(), JSON.stringify(mensajes));
  }

  private clave(): string {
    return `ac.chat.${this.codigo()}`;
  }
}
