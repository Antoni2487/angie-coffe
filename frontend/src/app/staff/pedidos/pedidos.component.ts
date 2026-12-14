import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { StaffService } from '../../core/api/staff.service';
import { CuentaStaff, EstadoPedido, MetodoPago, PedidoStaff, ProductoStaff } from '../../core/models/api.models';
import { SolesPipe } from '../../shared/soles.pipe';

const POLLING_MS = 10_000;

interface Accion { estado: EstadoPedido; texto: string; tipo: 'primario' | 'peligro'; }

/** Botones según la máquina de estados del pedido (ver docs/ARQUITECTURA.md). */
const ACCIONES: Record<EstadoPedido, Accion[]> = {
  Pendiente: [
    { estado: 'EnPreparacion', texto: 'Preparar', tipo: 'primario' },
    { estado: 'Cancelado', texto: 'Cancelar', tipo: 'peligro' }
  ],
  EnPreparacion: [
    { estado: 'Listo', texto: 'Listo', tipo: 'primario' },
    { estado: 'Cancelado', texto: 'Cancelar', tipo: 'peligro' }
  ],
  Listo: [{ estado: 'Entregado', texto: 'Entregado', tipo: 'primario' }],
  Entregado: [],
  Cancelado: []
};

@Component({
  selector: 'app-pedidos',
  imports: [SolesPipe],
  template: `
    <div class="mx-auto max-w-[90rem] px-4 py-5 sm:px-6">
      <div class="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h1 class="text-[1.75rem] font-extrabold tracking-tight text-espresso sm:text-3xl">
          Pedidos activos <span class="precio font-bold text-gris">({{ pedidos().length }})</span>
        </h1>
        <p class="flex items-center gap-2 text-sm text-gris" aria-live="polite">
          @if (sinConexion()) {
            <span class="size-2.5 rounded-full bg-vino" aria-hidden="true"></span>
            <span class="font-semibold text-vino">Sin conexión con el servidor. Reintentando…</span>
          } @else {
            <span class="size-2.5 rounded-full bg-hoja motion-safe:animate-latido" aria-hidden="true"></span>
            En vivo, se actualiza cada 10 segundos
          }
        </p>
      </div>

      @if (aviso(); as a) {
        <p class="mb-4 rounded-xl bg-vino/8 px-4 py-3 font-semibold text-vino ring-1 ring-vino/25" role="alert">{{ a }}</p>
      }

      @if (cuentas().length > 0) {
        <section class="mb-5 rounded-2xl bg-pizarra p-4 text-crema sm:p-5" aria-labelledby="t-cuentas" data-testid="cuentas">
          <h2 id="t-cuentas" class="flex items-center gap-2 text-lg font-extrabold">
            <svg viewBox="0 0 24 24" class="size-6 text-mostaza" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3"/></svg>
            Piden la cuenta
            <span class="rounded-full bg-mostaza px-2 py-0.5 text-sm text-tinta">{{ cuentas().length }}</span>
          </h2>
          <ul class="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            @for (c of cuentas(); track c.pedidoId) {
              <li class="flex items-center gap-3 rounded-xl bg-papel p-3 text-tinta" [attr.data-cuenta]="c.pedidoId">
                <div class="min-w-0 flex-1">
                  <p class="text-xl font-extrabold">Mesa {{ c.mesa }}</p>
                  <p class="text-sm text-gris">Pedido #{{ c.pedidoId }} · hace {{ minutosDesde(c.solicitadaEn) }} min</p>
                  <p class="mt-1 flex flex-wrap items-center gap-2">
                    <span class="etiqueta">{{ nombreMetodo[c.metodoPago] }}</span>
                    <span class="precio font-bold">{{ c.total | soles }}</span>
                  </p>
                </div>
                <button type="button" class="btn-exito shrink-0 px-4" [disabled]="atendiendo() === c.pedidoId" (click)="atender(c)"
                  [attr.aria-label]="'Marcar atendida la cuenta de la mesa ' + c.mesa">Atendida</button>
              </li>
            }
          </ul>
        </section>
      }

      <details class="group mb-5 rounded-2xl bg-papel ring-1 ring-linea open:pb-4">
        <summary class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 font-bold text-espresso [&::-webkit-details-marker]:hidden">
          <span class="flex items-center gap-2">
            Disponibilidad de productos
            @if (agotados() > 0) {
              <span class="rounded-full bg-vino px-2 py-0.5 text-sm text-white">{{ agotados() }} {{ agotados() === 1 ? 'agotado' : 'agotados' }}</span>
            }
          </span>
          <svg aria-hidden="true" viewBox="0 0 24 24" class="size-5 transition-transform group-open:rotate-90" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        </summary>
        <p class="px-4 pb-3 text-sm text-gris">Desactiva lo que se agotó: deja de aparecer en la carta al instante.</p>
        <div class="grid gap-x-6 gap-y-4 px-4 sm:grid-cols-2 xl:grid-cols-4">
          @for (g of grupos(); track g.categoria) {
            <div>
              <h2 class="mb-1.5 text-sm font-bold text-gris">{{ g.categoria }}</h2>
              <ul class="divide-y divide-linea rounded-xl bg-white ring-1 ring-linea">
                @for (pr of g.productos; track pr.id) {
                  <li class="flex min-h-12 items-center justify-between gap-3 px-3">
                    <span [class.text-gris]="!pr.disponible" [class.line-through]="!pr.disponible">{{ pr.nombreEs }}</span>
                    <button type="button" role="switch" [attr.aria-checked]="pr.disponible"
                      [attr.aria-label]="(pr.disponible ? 'Marcar agotado: ' : 'Marcar disponible: ') + pr.nombreEs"
                      (click)="alternar(pr)"
                      class="relative h-7 w-12 shrink-0 rounded-full transition-colors"
                      [class.bg-hoja]="pr.disponible" [class.bg-linea]="!pr.disponible">
                      <span class="absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform"
                        [class.translate-x-5]="pr.disponible"></span>
                    </button>
                  </li>
                }
              </ul>
            </div>
          }
        </div>
      </details>

      @if (cargado() && pedidos().length === 0) {
        <div class="rounded-2xl border-2 border-dashed border-linea px-6 py-14 text-center">
          <p class="text-xl font-bold text-espresso">No hay pedidos por atender</p>
          <p class="mt-1 text-gris">Los nuevos aparecen aquí solos y suena un aviso.</p>
        </div>
      } @else {
        <!-- Tablero de cocina: una columna por estado, de la más antigua a la más nueva. -->
        <div class="grid items-start gap-5 md:grid-cols-3">
          @for (col of columnas(); track col.estado) {
            <section class="rounded-2xl bg-pizarra/[0.04] p-2.5 ring-1 ring-linea" [attr.aria-labelledby]="'col-' + col.estado">
              <h2 [id]="'col-' + col.estado" class="flex items-center justify-between px-2 pt-1 pb-3 font-extrabold">
                <span class="flex items-center gap-2">
                  <span class="size-3 rounded-full" [class]="col.punto" aria-hidden="true"></span>
                  {{ col.titulo }}
                </span>
                <span class="precio rounded-full bg-white px-2.5 py-0.5 text-sm ring-1 ring-linea">{{ col.pedidos.length }}</span>
              </h2>
              @if (col.pedidos.length === 0) {
                <p class="px-2 pb-3 text-sm text-gris">Sin pedidos</p>
              }
              <ul class="space-y-4">
                @for (p of col.pedidos; track p.id) {
                  <li [attr.data-pedido]="p.id" class="comanda rounded-t-xl px-4 pt-3 shadow-sm"
                    [class.ring-2]="p.estado === 'Pendiente'" [class.ring-mostaza]="p.estado === 'Pendiente'">
                    <div class="flex items-start justify-between gap-2">
                      <p class="text-[2.25rem] leading-none font-extrabold tracking-tight">Mesa {{ p.mesa }}</p>
                      <span class="precio mt-1 flex items-center gap-1 rounded-full px-2 py-0.5 text-sm font-bold"
                        [class]="minutos(p) >= 15 ? 'bg-vino text-white' : 'text-gris'" [attr.title]="'Hace ' + minutos(p) + ' minutos'">
                        <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>
                        {{ minutos(p) }} min
                      </span>
                    </div>
                    <p class="mt-1 flex flex-wrap items-center gap-2 text-sm text-gris">
                      <span>Pedido #{{ p.id }}</span>
                      @if (p.idioma === 'en') {
                        <span class="rounded-full bg-espresso px-2 py-0.5 text-xs font-bold text-white" title="El cliente pidió en inglés">EN</span>
                      }
                    </p>

                    <ul class="comanda-perforada mt-3 space-y-1 pt-3 text-[1.0625rem]">
                      @for (l of p.items; track l.productoId) {
                        <li><span class="precio inline-block min-w-8 font-extrabold">{{ l.cantidad }}×</span>{{ l.nombreEs }}</li>
                      }
                    </ul>
                    @if (p.nota) {
                      <p class="mt-3 rounded-lg bg-mostaza/25 px-3 py-2 font-semibold">“{{ p.nota }}”</p>
                    }
                    <p class="precio mt-2 text-right text-sm text-gris">{{ p.total | soles }}</p>

                    <div class="mt-2 flex gap-2">
                      @for (a of acciones[p.estado]; track a.estado) {
                        <button type="button" [class]="a.tipo === 'primario' ? (a.estado === 'Entregado' ? 'btn-exito flex-[2]' : 'btn-primario flex-[2]') : 'btn-peligro flex-1'"
                          [disabled]="ocupado() === p.id" (click)="cambiar(p, a)">{{ a.texto }}</button>
                      }
                    </div>
                  </li>
                }
              </ul>
            </section>
          }
        </div>
      }
    </div>
  `
})
export class PedidosComponent implements OnInit {
  private readonly staff = inject(StaffService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly acciones = ACCIONES;
  protected readonly pedidos = signal<PedidoStaff[]>([]);
  protected readonly productos = signal<ProductoStaff[]>([]);
  protected readonly cargado = signal(false);
  protected readonly sinConexion = signal(false);
  protected readonly aviso = signal<string | null>(null);
  protected readonly ocupado = signal<number | null>(null);
  protected readonly cuentas = signal<CuentaStaff[]>([]);
  protected readonly atendiendo = signal<number | null>(null);
  protected readonly nombreMetodo: Record<MetodoPago, string> = { Yape: 'Yape', Plin: 'Plin', Efectivo: 'Efectivo', Transferencia: 'Transferencia' };
  private cuentasVistas: Set<number> | null = null;
  private readonly ahora = signal(Date.now());
  private vistos: Set<number> | null = null;
  /** Se incrementa con cada cambio de estado; una lista pedida antes de un cambio llega desactualizada. */
  private cambios = 0;

  protected readonly agotados = computed(() => this.productos().filter(p => !p.disponible).length);

  protected readonly columnas = computed(() => {
    const de = (e: EstadoPedido) => this.pedidos().filter(p => p.estado === e);
    return [
      { estado: 'Pendiente', titulo: 'Nuevos', punto: 'bg-mostaza', pedidos: de('Pendiente') },
      { estado: 'EnPreparacion', titulo: 'En preparación', punto: 'bg-espresso', pedidos: de('EnPreparacion') },
      { estado: 'Listo', titulo: 'Listos para llevar', punto: 'bg-hoja', pedidos: de('Listo') }
    ];
  });

  protected readonly grupos = computed(() => {
    const mapa = new Map<string, ProductoStaff[]>();
    for (const p of this.productos()) mapa.set(p.categoria, [...(mapa.get(p.categoria) ?? []), p]);
    return [...mapa].map(([categoria, productos]) => ({ categoria, productos }));
  });

  ngOnInit(): void {
    this.cargar();
    this.staff.productos().subscribe(p => this.productos.set(p));
    interval(POLLING_MS).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.ahora.set(Date.now());
      this.cargar();
    });
    this.destroyRef.onDestroy(() => (document.title = 'Angie Coffe'));
  }

  protected minutos(p: PedidoStaff): number {
    return this.minutosDesde(p.creadoEn);
  }

  protected minutosDesde(fecha: string): number {
    return Math.max(0, Math.floor((this.ahora() - new Date(fecha).getTime()) / 60_000));
  }

  private cargarCuentas(): void {
    this.staff.cuentas().subscribe({
      next: lista => {
        if (this.cuentasVistas && lista.some(c => !this.cuentasVistas!.has(c.pedidoId))) sonarAviso(660);
        this.cuentasVistas = new Set(lista.map(c => c.pedidoId));
        this.cuentas.set(lista);
      },
      error: () => { /* el aviso de conexión ya lo muestra la lista de pedidos */ }
    });
  }

  protected atender(c: CuentaStaff): void {
    this.atendiendo.set(c.pedidoId);
    this.staff.atenderCuenta(c.pedidoId).subscribe({
      next: () => {
        this.atendiendo.set(null);
        this.cuentas.update(l => l.filter(x => x.pedidoId !== c.pedidoId));
      },
      error: (e: HttpErrorResponse) => {
        this.atendiendo.set(null);
        if (e.status !== 404) this.aviso.set(`No se pudo marcar la cuenta de la mesa ${c.mesa}. Inténtalo otra vez.`);
        this.cargarCuentas();
      }
    });
  }

  private cargar(): void {
    this.cargarCuentas();
    const cambiosAlPedir = this.cambios;
    this.staff.pedidosActivos().subscribe({
      next: lista => {
        if (cambiosAlPedir !== this.cambios) return; // salió antes de un cambio: la siguiente consulta trae lo correcto
        this.sinConexion.set(false);
        this.cargado.set(true);
        this.avisarNuevos(lista);
        this.pedidos.set(lista);
        const nuevos = lista.filter(p => p.estado === 'Pendiente').length + this.cuentas().length;
        document.title = nuevos > 0 ? `(${nuevos}) Pedidos · Angie Coffe` : 'Pedidos · Angie Coffe';
      },
      error: (e: HttpErrorResponse) => {
        if (e.status !== 401) this.sinConexion.set(true);
      }
    });
  }

  /** Suena un aviso cuando llega un pedido que no estaba en la carga anterior. */
  private avisarNuevos(lista: PedidoStaff[]): void {
    const ids = new Set(lista.map(p => p.id));
    if (this.vistos && lista.some(p => !this.vistos!.has(p.id))) sonarAviso();
    this.vistos = ids;
  }

  protected cambiar(p: PedidoStaff, a: Accion): void {
    if (a.estado === 'Cancelado' && !confirm(`¿Cancelar el pedido #${p.id} de la mesa ${p.mesa}?`)) return;
    this.ocupado.set(p.id);
    this.aviso.set(null);
    this.cambios++;
    this.staff.cambiarEstado(p.id, a.estado).subscribe({
      next: actualizado => {
        this.ocupado.set(null);
        this.pedidos.update(lista =>
          actualizado.estado === 'Entregado' || actualizado.estado === 'Cancelado'
            ? lista.filter(x => x.id !== p.id)
            : lista.map(x => (x.id === p.id ? actualizado : x)));
      },
      error: (e: HttpErrorResponse) => {
        this.ocupado.set(null);
        this.aviso.set(e.status === 409
          ? `El pedido #${p.id} ya fue actualizado desde otro dispositivo. La lista se recargó.`
          : `No se pudo actualizar el pedido #${p.id}. Revisa la conexión e inténtalo otra vez.`);
        this.cargar();
      }
    });
  }

  protected alternar(pr: ProductoStaff): void {
    const nuevo = !pr.disponible;
    this.productos.update(l => l.map(x => (x.id === pr.id ? { ...x, disponible: nuevo } : x)));
    this.staff.disponibilidad(pr.id, nuevo).subscribe({
      error: () => {
        this.productos.update(l => l.map(x => (x.id === pr.id ? { ...x, disponible: !nuevo } : x)));
        this.aviso.set(`No se pudo cambiar "${pr.nombreEs}". Inténtalo otra vez.`);
      }
    });
  }
}

/** Pitido corto; las cuentas usan un tono más grave que los pedidos nuevos. */
function sonarAviso(frecuencia = 880): void {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = frecuencia;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
    osc.onended = () => void ctx.close();
  } catch { /* sin audio disponible */ }
}
