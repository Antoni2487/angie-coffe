import { Injectable, computed, signal } from '@angular/core';
import { ProductoMenu } from '../models/api.models';

export const CANTIDAD_MAXIMA = 20;
export const NOTA_MAXIMA = 200;

export interface CartItem {
  producto: ProductoMenu;
  cantidad: number;
  /** El servidor respondió que este producto se agotó. */
  agotado?: boolean;
  /** Lo agregó desde una recomendación (se envía al servidor para medir su efecto). */
  recomendado?: boolean;
}

interface Guardado { items: CartItem[]; nota: string; }

/** Carrito de una mesa, persistido en sessionStorage (clave por código de mesa). */
@Injectable({ providedIn: 'root' })
export class CartStore {
  private codigo = '';

  readonly items = signal<CartItem[]>([]);
  readonly nota = signal('');
  readonly count = computed(() => this.items().reduce((n, i) => n + i.cantidad, 0));
  readonly total = computed(() => Math.round(this.items().reduce((t, i) => t + i.producto.precio * i.cantidad, 0) * 100) / 100);
  readonly hayAgotados = computed(() => this.items().some(i => i.agotado));

  init(codigo: string): void {
    if (codigo === this.codigo) return;
    this.codigo = codigo;
    const guardado = this.leer();
    this.items.set(guardado.items);
    this.nota.set(guardado.nota);
  }

  cantidadDe(productoId: number): number {
    return this.items().find(i => i.producto.id === productoId)?.cantidad ?? 0;
  }

  add(producto: ProductoMenu, recomendado = false): void {
    this.setCantidad(producto.id, this.cantidadDe(producto.id) + 1, producto);
    if (!recomendado || this.cantidadDe(producto.id) === 0) return;
    this.items.update(items => items.map(i => (i.producto.id === producto.id ? { ...i, recomendado: true } : i)));
    this.guardar();
  }

  remove(producto: ProductoMenu): void {
    this.setCantidad(producto.id, this.cantidadDe(producto.id) - 1);
  }

  /** 0 o menos elimina el ítem; el máximo es 20. `producto` es necesario si el ítem aún no existe. */
  setCantidad(productoId: number, cantidad: number, producto?: ProductoMenu): void {
    const n = Math.min(Math.max(Math.trunc(cantidad), 0), CANTIDAD_MAXIMA);
    const actuales = this.items();
    const existe = actuales.some(i => i.producto.id === productoId);
    let siguientes: CartItem[];
    if (n === 0) siguientes = actuales.filter(i => i.producto.id !== productoId);
    else if (existe) siguientes = actuales.map(i => (i.producto.id === productoId ? { ...i, cantidad: n } : i));
    else if (producto) siguientes = [...actuales, { producto, cantidad: n }];
    else return;
    this.items.set(siguientes);
    this.guardar();
  }

  marcarAgotado(productoId: number): void {
    this.items.update(items => items.map(i => (i.producto.id === productoId ? { ...i, agotado: true } : i)));
    this.guardar();
  }

  clear(): void {
    this.items.set([]);
    this.nota.set('');
    this.guardar();
  }

  guardar(): void {
    if (!this.codigo) return;
    const datos: Guardado = { items: this.items(), nota: this.nota() };
    sessionStorage.setItem(this.clave(), JSON.stringify(datos));
  }

  private leer(): Guardado {
    try {
      const raw = sessionStorage.getItem(this.clave());
      const datos = raw ? (JSON.parse(raw) as Guardado) : null;
      if (datos && Array.isArray(datos.items)) return { items: datos.items, nota: datos.nota ?? '' };
    } catch { /* datos corruptos: se empieza vacío */ }
    return { items: [], nota: '' };
  }

  private clave(): string {
    return `ac.cart.${this.codigo}`;
  }
}
