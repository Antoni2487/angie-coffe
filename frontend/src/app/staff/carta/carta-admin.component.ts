import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { StaffService } from '../../core/api/staff.service';
import { CategoriaAdmin, ProductoAdmin, ProductoGuardar } from '../../core/models/api.models';
import { SolesPipe } from '../../shared/soles.pipe';

interface FormProducto {
  id: number | null;
  categoriaId: number;
  nombreEs: string;
  nombreEn: string;
  descripcionEs: string;
  descripcionEn: string;
  precio: string;
  disponible: boolean;
}

interface FormCategoria { id: number | null; nombreEs: string; nombreEn: string; }

type Dialogo =
  | { tipo: 'producto'; form: FormProducto }
  | { tipo: 'categoria'; form: FormCategoria }
  | { tipo: 'eliminar-producto'; producto: ProductoAdmin }
  | { tipo: 'eliminar-categoria'; categoria: CategoriaAdmin };

const NOMBRE_PRODUCTO_MAX = 100;
const NOMBRE_CATEGORIA_MAX = 80;
const DESCRIPCION_MAX = 300;

/** Quita tildes y mayúsculas para buscar "cafe" y encontrar "Cafés". */
const normalizar = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const ICONO = {
  editar: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  eliminar: 'M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  subir: 'M12 19V5M6 11l6-6 6 6',
  bajar: 'M12 5v14M6 13l6 6 6-6',
  mas: 'M12 5v14M5 12h14',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  cerrar: 'M6 6l12 12M18 6 6 18'
};

@Component({
  selector: 'app-carta-admin',
  imports: [SolesPipe],
  styles: `
    dialog::backdrop { background: rgb(35 36 31 / 0.6); backdrop-filter: blur(2px); }
  `,
  template: `
    <main class="mx-auto max-w-5xl px-4 py-5 sm:px-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-[1.75rem] font-extrabold tracking-tight text-espresso sm:text-3xl">Carta</h1>
          <p class="mt-1 text-gris">Lo que guardes aquí se ve al instante en la carta de las mesas.</p>
        </div>
        <div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <button type="button" class="btn-secundario px-3" (click)="nuevaCategoria()">
            ${svg(ICONO.mas)} Nueva categoría
          </button>
          <button type="button" class="btn-primario px-3" (click)="nuevoProducto()" [disabled]="categorias().length === 0">
            ${svg(ICONO.mas)} Nuevo producto
          </button>
        </div>
      </div>

      <div class="relative mt-5">
        <label for="buscar-producto" class="solo-lector">Buscar producto</label>
        <span class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-gris">${svg(ICONO.buscar)}</span>
        <input id="buscar-producto" type="search" class="campo pl-11" placeholder="Buscar producto…" autocomplete="off"
          [value]="busqueda()" (input)="busqueda.set($any($event.target).value)" />
      </div>

      <p class="solo-lector" aria-live="polite">{{ anuncio() }}</p>

      @if (cargando()) {
        <div class="mt-6 space-y-4" aria-busy="true" aria-label="Cargando carta">
          @for (i of [1, 2]; track i) {
            <div class="h-48 animate-pulse rounded-2xl bg-linea/50"></div>
          }
        </div>
      } @else if (errorCarga()) {
        <div class="mt-6 rounded-2xl border border-vino/30 bg-papel p-6 text-center" role="alert">
          <p class="font-semibold text-vino">No se pudo cargar la carta.</p>
          <button type="button" class="btn-secundario mt-4" (click)="cargar()">Reintentar</button>
        </div>
      } @else if (categorias().length === 0) {
        <div class="mt-6 rounded-2xl border-2 border-dashed border-linea p-8 text-center">
          <p class="text-lg font-bold text-espresso">Tu carta está vacía</p>
          <p class="mt-1 text-gris">Empieza creando una categoría, por ejemplo "Parrilladas".</p>
          <button type="button" class="btn-primario mt-4" (click)="nuevaCategoria()">Crear categoría</button>
        </div>
      } @else if (visibles().length === 0) {
        <p class="mt-8 text-center text-gris">Ningún producto coincide con "{{ busqueda() }}".</p>
      } @else {
        <div class="mt-6 space-y-5">
          @for (c of visibles(); track c.id; let primero = $first, ultimo = $last) {
            <section class="overflow-hidden rounded-2xl border border-linea bg-papel" [attr.aria-labelledby]="'cat-' + c.id" [attr.data-categoria]="c.id">
              <header class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-linea bg-crema/60 px-4 py-3">
                <div class="min-w-0 flex-1">
                  <h2 [id]="'cat-' + c.id" class="text-lg font-extrabold text-espresso">
                    {{ c.nombreEs }}
                    <span class="ml-1 text-sm font-semibold text-gris">({{ c.productos.length }})</span>
                  </h2>
                  @if (c.nombreEn !== c.nombreEs) {
                    <p class="text-sm text-gris" lang="en">{{ c.nombreEn }}</p>
                  }
                </div>
                <div class="flex items-center gap-1">
                  @if (!buscando()) {
                    <button type="button" class="icono" [disabled]="primero" (click)="mover(c, -1)" [attr.aria-label]="'Subir ' + c.nombreEs">${svg(ICONO.subir)}</button>
                    <button type="button" class="icono" [disabled]="ultimo" (click)="mover(c, 1)" [attr.aria-label]="'Bajar ' + c.nombreEs">${svg(ICONO.bajar)}</button>
                  }
                  <button type="button" class="icono" (click)="editarCategoria(c)" [attr.aria-label]="'Editar categoría ' + c.nombreEs">${svg(ICONO.editar)}</button>
                  <button type="button" class="icono text-vino" (click)="confirmar({ tipo: 'eliminar-categoria', categoria: c })"
                    [attr.aria-label]="'Eliminar categoría ' + c.nombreEs">${svg(ICONO.eliminar)}</button>
                </div>
              </header>

              @if (c.productos.length === 0) {
                <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
                  <p class="text-gris">Sin productos todavía.</p>
                  <button type="button" class="btn-secundario" (click)="nuevoProducto(c.id)">${svg(ICONO.mas)} Agregar producto</button>
                </div>
              } @else {
                <ul class="divide-y divide-linea">
                  @for (p of c.productos; track p.id) {
                    <li class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap" [attr.data-producto]="p.id">
                      <div class="min-w-0 flex-1 basis-full sm:basis-auto">
                        <div class="flex items-baseline gap-2">
                          <span class="font-bold" [class.text-gris]="!p.disponible">{{ p.nombreEs }}</span>
                          @if (!p.disponible) {
                            <span class="rounded-full bg-vino/10 px-2 py-0.5 text-xs font-bold text-vino">Agotado</span>
                          }
                        </div>
                        @if (p.descripcionEs) {
                          <p class="truncate text-sm text-gris">{{ p.descripcionEs }}</p>
                        }
                      </div>
                      <span class="precio font-bold text-espresso">{{ p.precio | soles }}</span>
                      <button type="button" role="switch" [attr.aria-checked]="p.disponible"
                        [attr.aria-label]="'Disponible: ' + p.nombreEs" (click)="alternar(p)"
                        class="relative ml-auto h-7 w-12 shrink-0 rounded-full transition-colors sm:ml-0"
                        [class.bg-hoja]="p.disponible" [class.bg-linea]="!p.disponible">
                        <span class="absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform" [class.translate-x-5]="p.disponible"></span>
                      </button>
                      <div class="flex items-center gap-1">
                        <button type="button" class="icono" (click)="editarProducto(p)" [attr.aria-label]="'Editar ' + p.nombreEs">${svg(ICONO.editar)}</button>
                        <button type="button" class="icono text-vino" (click)="confirmar({ tipo: 'eliminar-producto', producto: p })"
                          [attr.aria-label]="'Eliminar ' + p.nombreEs">${svg(ICONO.eliminar)}</button>
                      </div>
                    </li>
                  }
                </ul>
                <div class="border-t border-linea px-4 py-2">
                  <button type="button" class="flex min-h-11 items-center gap-2 rounded-full px-2 font-semibold text-espresso hover:bg-espresso/5"
                    (click)="nuevoProducto(c.id)">${svg(ICONO.mas)} Agregar a {{ c.nombreEs }}</button>
                </div>
              }
            </section>
          }
        </div>
      }
    </main>

    <dialog #dlg class="m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100%-2rem))] overflow-y-auto overscroll-contain rounded-2xl bg-papel p-0 text-tinta shadow-2xl"
      (close)="dialogoCerrado()" (click)="clicFuera($event)" aria-labelledby="dialogo-titulo">
      @if (dialogo(); as d) {
        @switch (d.tipo) {
          @case ('producto') {
            <form class="p-5 sm:p-6" (submit)="$event.preventDefault(); guardarProducto(d.form)" novalidate>
              <div class="flex items-start justify-between gap-3">
                <h2 id="dialogo-titulo" class="text-xl font-extrabold text-espresso">{{ d.form.id ? 'Editar producto' : 'Nuevo producto' }}</h2>
                <button type="button" class="icono -mt-1 -mr-2" (click)="cerrar()" aria-label="Cerrar">${svg(ICONO.cerrar)}</button>
              </div>

              <div class="mt-4 grid gap-4 sm:grid-cols-2">
                <label class="etiqueta-campo sm:col-span-2">Nombre <span class="font-normal text-gris">(obligatorio)</span>
                  <input class="campo mt-1" [value]="d.form.nombreEs" (input)="d.form.nombreEs = valor($event)" [maxLength]="max.producto"
                    required autocomplete="off" [attr.aria-invalid]="intentado() && !d.form.nombreEs.trim()"
                    [attr.aria-describedby]="intentado() && !d.form.nombreEs.trim() ? 'err-nombre' : null" />
                  @if (intentado() && !d.form.nombreEs.trim()) {
                    <span id="err-nombre" class="mt-1 block text-sm font-semibold text-vino">Escribe el nombre del producto.</span>
                  }
                </label>

                <label class="etiqueta-campo">Precio (S/)
                  <input class="campo precio mt-1" inputmode="decimal" placeholder="12.50" [value]="d.form.precio"
                    (input)="d.form.precio = valor($event)" required autocomplete="off"
                    [attr.aria-invalid]="intentado() && !precioValido(d.form.precio)"
                    [attr.aria-describedby]="intentado() && !precioValido(d.form.precio) ? 'err-precio' : null" />
                  @if (intentado() && !precioValido(d.form.precio)) {
                    <span id="err-precio" class="mt-1 block text-sm font-semibold text-vino">Usa un monto mayor que 0, por ejemplo 12.50.</span>
                  }
                </label>

                <label class="etiqueta-campo">Categoría
                  <select class="campo mt-1" (change)="d.form.categoriaId = +valor($event)">
                    @for (c of categorias(); track c.id) {
                      <option [value]="c.id" [selected]="c.id === d.form.categoriaId">{{ c.nombreEs }}</option>
                    }
                  </select>
                </label>

                <label class="etiqueta-campo sm:col-span-2">Descripción
                  <textarea class="campo mt-1 min-h-20" rows="2" [maxLength]="max.descripcion" [value]="d.form.descripcionEs"
                    (input)="d.form.descripcionEs = valor($event)"></textarea>
                </label>

                <fieldset class="rounded-xl border border-linea p-3 sm:col-span-2">
                  <legend class="px-1 text-sm font-bold">En inglés <span class="font-normal text-gris">(opcional)</span></legend>
                  <p class="text-sm text-gris">Si lo dejas vacío, los clientes en inglés verán el nombre en español.</p>
                  <label class="etiqueta-campo mt-3">Nombre en inglés
                    <input class="campo mt-1" lang="en" [value]="d.form.nombreEn" (input)="d.form.nombreEn = valor($event)" [maxLength]="max.producto" autocomplete="off" />
                  </label>
                  <label class="etiqueta-campo mt-3">Descripción en inglés
                    <textarea class="campo mt-1 min-h-16" lang="en" rows="2" [maxLength]="max.descripcion" [value]="d.form.descripcionEn"
                      (input)="d.form.descripcionEn = valor($event)"></textarea>
                  </label>
                </fieldset>

                <label class="flex min-h-11 cursor-pointer items-center gap-3 font-semibold sm:col-span-2">
                  <input type="checkbox" class="size-5 accent-hoja" [checked]="d.form.disponible" (change)="d.form.disponible = $any($event.target).checked" />
                  Disponible para pedir
                </label>
              </div>

              @if (errorGuardar()) {
                <p class="mt-4 rounded-xl bg-vino/10 px-3 py-2 font-semibold text-vino" role="alert">{{ errorGuardar() }}</p>
              }
              <div class="sticky -bottom-5 -mx-5 -mb-5 mt-6 grid grid-cols-2 gap-2 border-t border-linea bg-papel px-5 py-4 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:flex sm:justify-end sm:px-6">
                <button type="button" class="btn-secundario" (click)="cerrar()">Cancelar</button>
                <button type="submit" class="btn-primario" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar' }}</button>
              </div>
            </form>
          }

          @case ('categoria') {
            <form class="p-5 sm:p-6" (submit)="$event.preventDefault(); guardarCategoria(d.form)" novalidate>
              <div class="flex items-start justify-between gap-3">
                <h2 id="dialogo-titulo" class="text-xl font-extrabold text-espresso">{{ d.form.id ? 'Editar categoría' : 'Nueva categoría' }}</h2>
                <button type="button" class="icono -mt-1 -mr-2" (click)="cerrar()" aria-label="Cerrar">${svg(ICONO.cerrar)}</button>
              </div>
              <label class="etiqueta-campo mt-4">Nombre <span class="font-normal text-gris">(obligatorio)</span>
                <input class="campo mt-1" [value]="d.form.nombreEs" (input)="d.form.nombreEs = valor($event)" [maxLength]="max.categoria"
                  placeholder="Parrilladas" required autocomplete="off" [attr.aria-invalid]="intentado() && !d.form.nombreEs.trim()"
                  [attr.aria-describedby]="intentado() && !d.form.nombreEs.trim() ? 'err-cat' : null" />
                @if (intentado() && !d.form.nombreEs.trim()) {
                  <span id="err-cat" class="mt-1 block text-sm font-semibold text-vino">Escribe el nombre de la categoría.</span>
                }
              </label>
              <label class="etiqueta-campo mt-4">Nombre en inglés <span class="font-normal text-gris">(opcional)</span>
                <input class="campo mt-1" lang="en" [value]="d.form.nombreEn" (input)="d.form.nombreEn = valor($event)" [maxLength]="max.categoria"
                  placeholder="Grills" autocomplete="off" />
              </label>
              @if (errorGuardar()) {
                <p class="mt-4 rounded-xl bg-vino/10 px-3 py-2 font-semibold text-vino" role="alert">{{ errorGuardar() }}</p>
              }
              <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" class="btn-secundario" (click)="cerrar()">Cancelar</button>
                <button type="submit" class="btn-primario" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar' }}</button>
              </div>
            </form>
          }

          @case ('eliminar-producto') {
            <div class="p-5 sm:p-6">
              <h2 id="dialogo-titulo" class="text-xl font-extrabold text-espresso">¿Eliminar «{{ d.producto.nombreEs }}»?</h2>
              <p class="mt-2 text-gris">Dejará de aparecer en la carta. Los pedidos anteriores y las métricas se conservan.</p>
              <p class="mt-2 text-gris">Si solo se acabó por hoy, mejor márcalo como agotado.</p>
              @if (errorGuardar()) {
                <p class="mt-4 rounded-xl bg-vino/10 px-3 py-2 font-semibold text-vino" role="alert">{{ errorGuardar() }}</p>
              }
              <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" class="btn-secundario" (click)="cerrar()">Cancelar</button>
                <button type="button" class="btn bg-vino text-white hover:brightness-110" [disabled]="guardando()" (click)="eliminarProducto(d.producto)">
                  Eliminar producto
                </button>
              </div>
            </div>
          }

          @case ('eliminar-categoria') {
            <div class="p-5 sm:p-6">
              @if (d.categoria.productos.length > 0) {
                <h2 id="dialogo-titulo" class="text-xl font-extrabold text-espresso">«{{ d.categoria.nombreEs }}» todavía tiene productos</h2>
                <p class="mt-2 text-gris">
                  Tiene {{ d.categoria.productos.length }} {{ d.categoria.productos.length === 1 ? 'producto' : 'productos' }}.
                  Muévelos a otra categoría (desde "Editar") o elimínalos, y luego podrás eliminarla.
                </p>
                <div class="mt-6 flex justify-end">
                  <button type="button" class="btn-primario" (click)="cerrar()">Entendido</button>
                </div>
              } @else {
                <h2 id="dialogo-titulo" class="text-xl font-extrabold text-espresso">¿Eliminar la categoría «{{ d.categoria.nombreEs }}»?</h2>
                <p class="mt-2 text-gris">Está vacía, así que no afecta a ningún producto.</p>
                @if (errorGuardar()) {
                  <p class="mt-4 rounded-xl bg-vino/10 px-3 py-2 font-semibold text-vino" role="alert">{{ errorGuardar() }}</p>
                }
                <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button type="button" class="btn-secundario" (click)="cerrar()">Cancelar</button>
                  <button type="button" class="btn bg-vino text-white hover:brightness-110" [disabled]="guardando()" (click)="eliminarCategoria(d.categoria)">
                    Eliminar categoría
                  </button>
                </div>
              }
            </div>
          }
        }
      }
    </dialog>
  `,
  host: { class: 'block' }
})
export class CartaAdminComponent implements OnInit {
  private readonly api = inject(StaffService);
  private readonly dialogoRef = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  protected readonly max = { producto: NOMBRE_PRODUCTO_MAX, categoria: NOMBRE_CATEGORIA_MAX, descripcion: DESCRIPCION_MAX };
  protected readonly categorias = signal<CategoriaAdmin[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal(false);
  protected readonly busqueda = signal('');
  protected readonly dialogo = signal<Dialogo | null>(null);
  protected readonly intentado = signal(false);
  protected readonly guardando = signal(false);
  protected readonly errorGuardar = signal<string | null>(null);
  protected readonly anuncio = signal('');

  protected readonly buscando = computed(() => this.busqueda().trim().length > 0);

  /** Mientras se busca: la categoría entera si su nombre coincide; si no, solo los productos que coinciden. */
  protected readonly visibles = computed(() => {
    const q = normalizar(this.busqueda().trim());
    if (!q) return this.categorias();
    const coincide = (...textos: string[]) => normalizar(textos.join(' ')).includes(q);
    return this.categorias()
      .map(c => coincide(c.nombreEs, c.nombreEn) ? c : { ...c, productos: c.productos.filter(p => coincide(p.nombreEs, p.nombreEn)) })
      .filter(c => c.productos.length > 0);
  });

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.errorCarga.set(false);
    this.api.carta().subscribe({
      next: c => { this.categorias.set(c); this.cargando.set(false); },
      error: () => { this.errorCarga.set(true); this.cargando.set(false); }
    });
  }

  protected valor(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  protected precioValido(texto: string): boolean {
    const t = texto.trim().replace(',', '.');
    return /^\d{1,4}(\.\d{1,2})?$/.test(t) && Number(t) > 0;
  }

  // --- diálogos ---

  private abrir(d: Dialogo) {
    this.intentado.set(false);
    this.errorGuardar.set(null);
    this.guardando.set(false);
    this.dialogo.set(d);
    const el = this.dialogoRef().nativeElement;
    if (!el.open) {
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
    }
  }

  protected cerrar() {
    const el = this.dialogoRef().nativeElement;
    if (typeof el.close === 'function') el.close();
    else el.removeAttribute('open');
    this.dialogo.set(null);
  }

  protected dialogoCerrado() {
    this.dialogo.set(null);
  }

  /** Clic en el fondo oscuro (fuera del contenido) cierra, salvo mientras se guarda. */
  protected clicFuera(e: MouseEvent) {
    if (e.target === this.dialogoRef().nativeElement && !this.guardando()) this.cerrar();
  }

  protected nuevaCategoria() {
    this.abrir({ tipo: 'categoria', form: { id: null, nombreEs: '', nombreEn: '' } });
  }

  protected editarCategoria(c: CategoriaAdmin) {
    this.abrir({ tipo: 'categoria', form: { id: c.id, nombreEs: c.nombreEs, nombreEn: c.nombreEn === c.nombreEs ? '' : c.nombreEn } });
  }

  protected nuevoProducto(categoriaId?: number) {
    this.abrir({
      tipo: 'producto',
      form: {
        id: null, categoriaId: categoriaId ?? this.categorias()[0].id, nombreEs: '', nombreEn: '',
        descripcionEs: '', descripcionEn: '', precio: '', disponible: true
      }
    });
  }

  protected editarProducto(p: ProductoAdmin) {
    this.abrir({
      tipo: 'producto',
      form: {
        id: p.id, categoriaId: p.categoriaId, nombreEs: p.nombreEs, nombreEn: p.nombreEn === p.nombreEs ? '' : p.nombreEn,
        descripcionEs: p.descripcionEs ?? '', descripcionEn: p.descripcionEn ?? '', precio: p.precio.toFixed(2), disponible: p.disponible
      }
    });
  }

  protected confirmar(d: Dialogo) {
    this.abrir(d);
  }

  // --- guardar ---

  private ejecutar<T>(op: Observable<T>, exito: string) {
    this.guardando.set(true);
    this.errorGuardar.set(null);
    op.subscribe({
      next: () => {
        this.guardando.set(false);
        this.cerrar();
        this.anuncio.set(exito);
        this.cargar();
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        this.errorGuardar.set(e.error?.mensaje ?? 'No se pudo guardar. Revisa tu conexión e inténtalo otra vez.');
      }
    });
  }

  protected guardarProducto(f: FormProducto) {
    this.intentado.set(true);
    if (!f.nombreEs.trim() || !this.precioValido(f.precio)) return;
    const datos: ProductoGuardar = {
      categoriaId: f.categoriaId,
      nombreEs: f.nombreEs.trim(),
      nombreEn: f.nombreEn.trim() || f.nombreEs.trim(),
      descripcionEs: f.descripcionEs.trim() || null,
      descripcionEn: f.descripcionEn.trim() || null,
      precio: Number(f.precio.trim().replace(',', '.')),
      disponible: f.disponible
    };
    this.ejecutar(
      f.id ? this.api.editarProducto(f.id, datos) : this.api.crearProducto(datos),
      `Producto «${datos.nombreEs}» guardado.`
    );
  }

  protected guardarCategoria(f: FormCategoria) {
    this.intentado.set(true);
    if (!f.nombreEs.trim()) return;
    const datos = { nombreEs: f.nombreEs.trim(), nombreEn: f.nombreEn.trim() || null };
    this.ejecutar(
      f.id ? this.api.editarCategoria(f.id, datos) : this.api.crearCategoria(datos),
      `Categoría «${datos.nombreEs}» guardada.`
    );
  }

  protected eliminarProducto(p: ProductoAdmin) {
    this.ejecutar(this.api.eliminarProducto(p.id), `Producto «${p.nombreEs}» eliminado.`);
  }

  protected eliminarCategoria(c: CategoriaAdmin) {
    this.ejecutar(this.api.eliminarCategoria(c.id), `Categoría «${c.nombreEs}» eliminada.`);
  }

  // --- acciones directas ---

  protected alternar(p: ProductoAdmin) {
    const nuevo = !p.disponible;
    this.actualizarProducto(p.id, { disponible: nuevo });
    this.api.disponibilidad(p.id, nuevo).subscribe({
      next: () => this.anuncio.set(`${p.nombreEs}: ${nuevo ? 'disponible' : 'agotado'}.`),
      error: () => {
        this.actualizarProducto(p.id, { disponible: !nuevo });
        this.anuncio.set(`No se pudo cambiar ${p.nombreEs}.`);
      }
    });
  }

  protected mover(c: CategoriaAdmin, delta: -1 | 1) {
    const lista = [...this.categorias()];
    const i = lista.findIndex(x => x.id === c.id);
    const j = i + delta;
    if (j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    const anterior = this.categorias();
    this.categorias.set(lista);
    this.api.ordenarCategorias(lista.map(x => x.id)).subscribe({
      next: () => this.anuncio.set(`${c.nombreEs} ahora está en la posición ${j + 1} de ${lista.length}.`),
      error: () => {
        this.categorias.set(anterior);
        this.anuncio.set('No se pudo cambiar el orden.');
      }
    });
  }

  private actualizarProducto(id: number, cambio: Partial<ProductoAdmin>) {
    this.categorias.update(cs => cs.map(c => ({
      ...c,
      productos: c.productos.map(p => (p.id === id ? { ...p, ...cambio } : p))
    })));
  }
}

/** Icono SVG decorativo de 20px (trazo). */
function svg(d: string): string {
  return `<svg viewBox="0 0 24 24" class="size-5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}" /></svg>`;
}
