import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { StaffService } from '../../core/api/staff.service';
import { Idea, Metricas, TipoIdea } from '../../core/models/api.models';
import { SolesPipe } from '../../shared/soles.pipe';

/** Fecha local en formato AAAA-MM-DD. */
function hoyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-metricas',
  imports: [SolesPipe, DecimalPipe, PercentPipe],
  template: `
    <main class="mx-auto max-w-[90rem] px-4 py-5 sm:px-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <h1 class="text-[1.75rem] font-extrabold tracking-tight text-espresso sm:text-3xl">Métricas</h1>
        <form class="grid w-full grid-cols-2 items-end gap-3 sm:flex sm:w-auto sm:flex-wrap" (submit)="$event.preventDefault(); cargar()">
          <label class="text-sm font-semibold">Desde
            <input type="date" class="campo mt-1 block w-full sm:w-auto" [value]="desde()" (change)="desde.set($any($event.target).value)" required />
          </label>
          <label class="text-sm font-semibold">Hasta
            <input type="date" class="campo mt-1 block w-full sm:w-auto" [value]="hasta()" (change)="hasta.set($any($event.target).value)" required />
          </label>
          <button type="submit" class="btn-primario">Ver resultados</button>
          <button type="button" class="btn-secundario" (click)="ultimos30()">Últimos 30 días</button>
          <button type="button" class="btn-secundario" (click)="exportar()" [disabled]="exportando()">
            {{ exportando() ? 'Exportando…' : 'Exportar CSV' }}
          </button>
        </form>
      </div>

      @if (error(); as e) {
        <p class="mt-6 rounded-xl border border-vino/30 bg-vino/8 px-4 py-3 font-semibold text-vino" role="alert">{{ e }}</p>
      }

      @if (m(); as m) {
        <dl class="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-linea ring-1 ring-linea lg:grid-cols-4">
          <div class="bg-papel p-4 sm:p-5">
            <dt class="text-sm font-semibold text-gris">Pedidos</dt>
            <dd class="precio mt-1 text-[clamp(1.75rem,5vw,2.5rem)] font-extrabold text-espresso">{{ m.totalPedidos }}</dd>
          </div>
          <div class="bg-papel p-4 sm:p-5">
            <dt class="text-sm font-semibold text-gris">Ventas</dt>
            <dd class="precio mt-1 text-[clamp(1.75rem,5vw,2.5rem)] font-extrabold text-espresso">{{ m.ventasTotales | soles }}</dd>
          </div>
          <div class="bg-papel p-4 sm:p-5">
            <dt class="text-sm font-semibold text-gris">Ticket promedio</dt>
            <dd class="precio mt-1 text-[clamp(1.75rem,5vw,2.5rem)] font-extrabold text-espresso">{{ m.ticketPromedio | soles }}</dd>
          </div>
          <div class="bg-papel p-4 sm:p-5">
            <dt class="text-sm font-semibold text-gris">Satisfacción</dt>
            <dd class="mt-1">
              @if (m.puntajePromedio !== null) {
                <span class="precio text-[clamp(1.75rem,5vw,2.5rem)] font-extrabold text-espresso">{{ m.puntajePromedio | number: '1.1-1' }}</span>
                <span class="text-gris"> de 5</span>
                <span class="block text-sm text-gris">{{ m.totalValoraciones }} {{ m.totalValoraciones === 1 ? 'valoración' : 'valoraciones' }}</span>
              } @else {
                <span class="text-lg text-gris">Sin valoraciones</span>
              }
            </dd>
          </div>
        </dl>

        <section data-testid="metrica-recomendaciones" class="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl bg-espresso px-5 py-4 text-white">
          <h2 class="flex items-center gap-2 font-extrabold">
            <svg aria-hidden="true" viewBox="0 0 24 24" class="size-5 text-mostaza" fill="currentColor"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z"/></svg>
            Ventas por recomendaciones
          </h2>
          <p><span class="precio text-2xl font-extrabold text-mostaza">{{ m.recomendaciones.ventas | soles }}</span>
            <span class="text-white/75"> · {{ m.recomendaciones.porcentajeVentas | percent: '1.0-1' }} de las ventas</span></p>
          <p class="text-white/75">{{ m.recomendaciones.unidades }} {{ m.recomendaciones.unidades === 1 ? 'producto sugerido' : 'productos sugeridos' }} en
            {{ m.recomendaciones.pedidosConRecomendacion }} {{ m.recomendaciones.pedidosConRecomendacion === 1 ? 'pedido' : 'pedidos' }}</p>
        </section>

        @if (ideas().length > 0) {
          <section class="mt-6" aria-labelledby="t-ideas" data-testid="ideas">
            <h2 id="t-ideas" class="flex items-center gap-2 text-lg font-extrabold text-espresso">
              <svg aria-hidden="true" viewBox="0 0 24 24" class="size-5 text-dato" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/></svg>
              Ideas para el negocio
            </h2>
            <p class="text-sm text-gris">Calculadas con los pedidos de las fechas elegidas</p>
            <ul class="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              @for (i of ideas(); track i.titulo) {
                <li class="rounded-2xl bg-papel p-4 ring-1 ring-linea border-l-4" [class]="borde(i.tipo)">
                  <p class="text-xs font-extrabold tracking-wide uppercase" [class]="color(i.tipo)">{{ etiqueta(i.tipo) }}</p>
                  <p class="mt-1 font-extrabold leading-snug">{{ i.titulo }}</p>
                  <p class="mt-1 text-sm text-gris">{{ i.detalle }}</p>
                </li>
              }
            </ul>
          </section>
        }

        @if (m.totalPedidos === 0) {
          <p class="mt-10 text-lg text-gris">No hay pedidos en estas fechas. Prueba con otro rango.</p>
        } @else {
          <div class="mt-8 grid gap-8 lg:grid-cols-2">
            <section class="rounded-2xl bg-papel p-5 ring-1 ring-linea" aria-labelledby="t-top">
              <h2 id="t-top" class="text-lg font-extrabold">Productos más pedidos</h2>
              <p class="mb-4 text-sm text-gris">Unidades vendidas</p>
              <ul class="space-y-3">
                @for (t of m.topProductos; track t.nombre) {
                  <li [title]="t.nombre + ': ' + t.cantidad + ' unidades'">
                    <div class="mb-1 flex justify-between gap-3 text-sm">
                      <span class="font-semibold">{{ t.nombre }}</span>
                      <span class="precio font-semibold">{{ t.cantidad }}</span>
                    </div>
                    <div class="h-3 rounded-r bg-crema">
                      <div class="h-3 rounded-r-[4px] bg-dato" [style.width.%]="(t.cantidad / maxTop()) * 100"></div>
                    </div>
                  </li>
                }
              </ul>
            </section>

            <section class="rounded-2xl bg-papel p-5 ring-1 ring-linea" aria-labelledby="t-hora">
              <h2 id="t-hora" class="text-lg font-extrabold">Pedidos por hora</h2>
              <p class="mb-4 text-sm text-gris">
                @if (horaActiva(); as h) {
                  <span class="font-semibold text-tinta">{{ h.hora }}:00 – {{ h.hora + 1 }}:00</span>: {{ h.cantidad }} {{ h.cantidad === 1 ? 'pedido' : 'pedidos' }}
                } @else {
                  Pasa el cursor o toca una barra para ver el detalle
                }
              </p>
              <div class="relative">
                <div class="flex h-44 items-end gap-[2px] border-b border-linea" role="img"
                  [attr.aria-label]="'Pedidos por hora, máximo ' + maxHora() + ' en una hora'">
                  @for (h of horas(); track h.hora) {
                    <button type="button" class="group flex h-full flex-1 items-end focus-visible:outline-offset-0"
                      [attr.aria-label]="h.hora + ':00, ' + h.cantidad + ' pedidos'"
                      (mouseenter)="horaActiva.set(h)" (focus)="horaActiva.set(h)" (click)="horaActiva.set(h)"
                      (mouseleave)="horaActiva.set(null)" (blur)="horaActiva.set(null)">
                      <span class="block w-full rounded-t-[4px] bg-dato transition-opacity"
                        [class.opacity-60]="horaActiva() && horaActiva()!.hora !== h.hora"
                        [style.height.%]="(h.cantidad / maxHora()) * 100"></span>
                    </button>
                  }
                </div>
                <div class="mt-1 flex gap-[2px] text-[0.6875rem] text-gris" aria-hidden="true">
                  @for (h of horas(); track h.hora) {
                    <span class="precio flex-1 text-center">{{ h.hora % 3 === 0 ? h.hora : '' }}</span>
                  }
                </div>
              </div>
              <details class="mt-4 text-sm">
                <summary class="cursor-pointer font-semibold text-espresso">Ver como tabla</summary>
                <table class="mt-2 w-full">
                  <thead><tr class="text-left text-gris"><th class="py-1 font-semibold">Hora</th><th class="py-1 text-right font-semibold">Pedidos</th></tr></thead>
                  <tbody>
                    @for (h of m.pedidosPorHora; track h.hora) {
                      <tr class="border-t border-linea"><td class="py-1">{{ h.hora }}:00</td><td class="precio py-1 text-right">{{ h.cantidad }}</td></tr>
                    }
                  </tbody>
                </table>
              </details>
            </section>
          </div>
        }
      } @else if (!error()) {
        <p class="mt-10 text-gris">Cargando…</p>
      }
    </main>
  `
})
export class MetricasComponent implements OnInit {
  private readonly staff = inject(StaffService);

  protected readonly desde = signal(hoyLocal());
  protected readonly hasta = signal(hoyLocal());
  protected readonly m = signal<Metricas | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly exportando = signal(false);
  protected readonly ideas = signal<Idea[]>([]);
  protected readonly horaActiva = signal<{ hora: number; cantidad: number } | null>(null);

  protected readonly maxTop = computed(() => Math.max(1, ...(this.m()?.topProductos.map(t => t.cantidad) ?? [])));

  /** Horas de 7 a 22 (o más si hubo pedidos fuera), con ceros donde no hubo pedidos. */
  protected readonly horas = computed(() => {
    const datos = this.m()?.pedidosPorHora ?? [];
    const desde = Math.min(7, ...datos.map(d => d.hora));
    const hasta = Math.max(22, ...datos.map(d => d.hora));
    return Array.from({ length: hasta - desde + 1 }, (_, i) => {
      const hora = desde + i;
      return { hora, cantidad: datos.find(d => d.hora === hora)?.cantidad ?? 0 };
    });
  });
  protected readonly maxHora = computed(() => Math.max(1, ...this.horas().map(h => h.cantidad)));

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    if (this.desde() > this.hasta()) {
      this.error.set('La fecha "Desde" debe ser anterior o igual a "Hasta".');
      return;
    }
    this.error.set(null);
    // Las ideas son un extra: si fallan, las métricas se muestran igual.
    this.staff.ideas(this.desde(), this.hasta()).subscribe({ next: i => this.ideas.set(i), error: () => this.ideas.set([]) });
    this.staff.metricas(this.desde(), this.hasta()).subscribe({
      next: m => this.m.set(m),
      error: () => this.error.set('No se pudieron cargar las métricas. Revisa la conexión e inténtalo otra vez.')
    });
  }

  ultimos30(): void {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    this.desde.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    this.hasta.set(hoyLocal());
    this.cargar();
  }

  protected etiqueta(t: TipoIdea): string {
    return { oportunidad: 'Oportunidad', alerta: 'Atención', logro: 'Buen trabajo', info: 'Dato' }[t] ?? 'Dato';
  }

  protected color(t: TipoIdea): string {
    return { oportunidad: 'text-dato', alerta: 'text-vino', logro: 'text-hoja', info: 'text-gris' }[t] ?? 'text-gris';
  }

  protected borde(t: TipoIdea): string {
    return { oportunidad: 'border-dato', alerta: 'border-vino', logro: 'border-hoja', info: 'border-linea' }[t] ?? 'border-linea';
  }

  exportar(): void {
    this.exportando.set(true);
    this.staff.exportarCsv(this.desde(), this.hasta()).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pedidos-${this.desde()}-${this.hasta()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.exportando.set(false);
      },
      error: () => {
        this.exportando.set(false);
        this.error.set('No se pudo exportar el CSV. Inténtalo otra vez.');
      }
    });
  }
}
