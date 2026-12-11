import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { StaffService } from '../../core/api/staff.service';
import { EstadoPedido, PedidoStaff, ProductoStaff } from '../../core/models/api.models';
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

const CLASE_ESTADO: Record<EstadoPedido, string> = {
  Pendiente: 'bg-cereza text-white',
  EnPreparacion: 'bg-dorado/25 text-tinta',
  Listo: 'bg-dato/15 text-hoja',
  Entregado: '',
  Cancelado: ''
};

const ETIQUETA: Record<EstadoPedido, string> = {
  Pendiente: 'Nuevo',
  EnPreparacion: 'En preparación',
  Listo: 'Listo para llevar',
  Entregado: 'Entregado',
  Cancelado: 'Cancelado'
};

@Component({
  selector: 'app-pedidos',
  imports: [SolesPipe],
  template: `
    <div class="mx-auto grid max-w-7xl gap-8 px-5 py-6 lg:grid-cols-[1fr_20rem]">
      <section aria-labelledby="titulo-pedidos">
        <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h1 id="titulo-pedidos" class="text-3xl font-extrabold tracking-tight">
            Pedidos activos <span class="precio text-gris">({{ pedidos().length }})</span>
          </h1>
          <p class="text-sm text-gris" aria-live="polite">
            @if (sinConexion()) {
              <span class="font-semibold text-cereza">Sin conexión con el servidor. Reintentando…</span>
            } @else {
              Se actualiza cada 10 segundos
            }
          </p>
        </div>

        @if (aviso(); as a) {
          <p class="mb-4 rounded-xl border border-cereza/30 bg-cereza/8 px-4 py-3 font-semibold text-cereza" role="alert">{{ a }}</p>
        }

        <!-- El riel: las comandas cuelgan de una barra, de la más antigua a la más nueva. -->
        <div class="rounded-t-xl border-t-[10px] border-hoja/90 pt-1">
          @if (cargado() && pedidos().length === 0) {
            <p class="px-1 py-12 text-lg text-gris">No hay pedidos pendientes. Los nuevos aparecen aquí solos.</p>
          }
          <ul class="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] items-start gap-x-4 gap-y-6">
            @for (p of pedidos(); track p.id) {
              <li [attr.data-pedido]="p.id" class="comanda rounded-b-none px-4 pt-3"
                [class.ring-2]="p.estado === 'Pendiente'" [class.ring-cereza]="p.estado === 'Pendiente'">
                <div class="flex items-start justify-between gap-2">
                  <p class="text-4xl leading-none font-extrabold tracking-tight">Mesa {{ p.mesa }}</p>
                  <span class="precio text-right text-sm font-semibold"
                    [class.text-cereza]="minutos(p) >= 15" [class.text-gris]="minutos(p) < 15">
                    {{ minutos(p) }} min
                  </span>
                </div>
                <p class="mt-1 flex flex-wrap items-center gap-2 text-sm">
                  <span class="rounded-full px-2.5 py-0.5 font-semibold" [class]="claseEstado[p.estado]">
                    {{ etiqueta[p.estado] }}
                  </span>
                  <span class="text-gris">#{{ p.id }}</span>
                  @if (p.idioma === 'en') {
                    <span class="rounded-full border border-linea px-2 py-0.5 font-semibold" title="El cliente pidió en inglés">EN</span>
                  }
                </p>

                <ul class="comanda-perforada mt-3 space-y-1 pt-3 text-[1.0625rem]">
                  @for (l of p.items; track l.productoId) {
                    <li><span class="precio inline-block min-w-7 font-extrabold">{{ l.cantidad }}×</span> {{ l.nombreEs }}</li>
                  }
                </ul>
                @if (p.nota) {
                  <p class="mt-3 rounded-lg bg-dorado/20 px-3 py-2 font-semibold">“{{ p.nota }}”</p>
                }
                <p class="precio mt-3 text-right text-sm text-gris">{{ p.total | soles }}</p>

                <div class="mt-3 flex gap-2">
                  @for (a of acciones[p.estado]; track a.estado) {
                    <button type="button" class="flex-1" [class.btn-primario]="a.tipo === 'primario'" [class.btn-peligro]="a.tipo === 'peligro'"
                      [disabled]="ocupado() === p.id" (click)="cambiar(p, a)">{{ a.texto }}</button>
                  }
                </div>
              </li>
            }
          </ul>
        </div>
      </section>

      <aside aria-labelledby="titulo-productos">
        <h2 id="titulo-productos" class="text-xl font-extrabold">Productos</h2>
        <p class="mb-3 text-sm text-gris">Desactiva lo que se agotó: deja de aparecer en la carta al instante.</p>
        @for (g of grupos(); track g.categoria) {
          <h3 class="mt-4 mb-1 font-semibold text-gris">{{ g.categoria }}</h3>
          <ul class="divide-y divide-linea rounded-xl bg-white ring-1 ring-linea">
            @for (pr of g.productos; track pr.id) {
              <li class="flex items-center justify-between gap-3 px-3 py-2">
                <span [class.text-gris]="!pr.disponible" [class.line-through]="!pr.disponible">{{ pr.nombreEs }}</span>
                <button type="button" role="switch" [attr.aria-checked]="pr.disponible"
                  [attr.aria-label]="(pr.disponible ? 'Marcar agotado: ' : 'Marcar disponible: ') + pr.nombreEs"
                  (click)="alternar(pr)"
                  class="relative h-7 w-12 shrink-0 rounded-full transition-colors"
                  [class.bg-dato]="pr.disponible" [class.bg-linea]="!pr.disponible">
                  <span class="absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform"
                    [class.translate-x-5]="pr.disponible"></span>
                </button>
              </li>
            }
          </ul>
        }
      </aside>
    </div>
  `
})
export class PedidosComponent implements OnInit {
  private readonly staff = inject(StaffService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly acciones = ACCIONES;
  protected readonly etiqueta = ETIQUETA;
  protected readonly claseEstado = CLASE_ESTADO;
  protected readonly pedidos = signal<PedidoStaff[]>([]);
  protected readonly productos = signal<ProductoStaff[]>([]);
  protected readonly cargado = signal(false);
  protected readonly sinConexion = signal(false);
  protected readonly aviso = signal<string | null>(null);
  protected readonly ocupado = signal<number | null>(null);
  private readonly ahora = signal(Date.now());
  private vistos: Set<number> | null = null;
  /** Se incrementa con cada cambio de estado; una lista pedida antes de un cambio llega desactualizada. */
  private cambios = 0;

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
    return Math.max(0, Math.floor((this.ahora() - new Date(p.creadoEn).getTime()) / 60_000));
  }

  private cargar(): void {
    const cambiosAlPedir = this.cambios;
    this.staff.pedidosActivos().subscribe({
      next: lista => {
        if (cambiosAlPedir !== this.cambios) return; // salió antes de un cambio: la siguiente consulta trae lo correcto
        this.sinConexion.set(false);
        this.cargado.set(true);
        this.avisarNuevos(lista);
        this.pedidos.set(lista);
        const nuevos = lista.filter(p => p.estado === 'Pendiente').length;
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

function sonarAviso(): void {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
    osc.onended = () => void ctx.close();
  } catch { /* sin audio disponible */ }
}
