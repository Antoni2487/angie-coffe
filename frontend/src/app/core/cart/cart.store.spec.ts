import { TestBed } from '@angular/core/testing';
import { CartStore } from './cart.store';
import { ProductoMenu } from '../models/api.models';

const capuccino: ProductoMenu = { id: 3, nombreEs: 'Capuccino', nombreEn: 'Cappuccino', descripcionEs: null, descripcionEn: null, precio: 9, imagenUrl: null };
const brownie: ProductoMenu = { id: 9, nombreEs: 'Brownie', nombreEn: 'Brownie', descripcionEs: null, descripcionEn: null, precio: 7.5, imagenUrl: null };

function nuevaStore(codigo: string): CartStore {
  TestBed.resetTestingModule();
  const store = TestBed.inject(CartStore);
  store.init(codigo);
  return store;
}

describe('CartStore', () => {
  beforeEach(() => sessionStorage.clear());

  it('add suma de a uno y calcula total y count', () => {
    const s = nuevaStore('mesa1');
    s.add(capuccino);
    s.add(capuccino);
    s.add(brownie);
    expect(s.cantidadDe(3)).toBe(2);
    expect(s.count()).toBe(3);
    expect(s.total()).toBe(25.5);
  });

  it('setCantidad(id, 0) elimina el ítem', () => {
    const s = nuevaStore('mesa1');
    s.add(capuccino);
    s.setCantidad(3, 0);
    expect(s.items()).toEqual([]);
  });

  it('no pasa de 20 unidades por producto', () => {
    const s = nuevaStore('mesa1');
    s.setCantidad(3, 25, capuccino);
    expect(s.cantidadDe(3)).toBe(20);
    s.add(capuccino);
    expect(s.cantidadDe(3)).toBe(20);
  });

  it('persiste por mesa en sessionStorage, incluida la nota', () => {
    const a = nuevaStore('mesaA');
    a.add(capuccino);
    a.nota.set('sin azúcar');
    a.guardar();

    const a2 = nuevaStore('mesaA');
    expect(a2.cantidadDe(3)).toBe(1);
    expect(a2.nota()).toBe('sin azúcar');

    const b = nuevaStore('mesaB');
    expect(b.items()).toEqual([]);
  });

  it('clear vacía ítems y nota', () => {
    const s = nuevaStore('mesa1');
    s.add(capuccino);
    s.nota.set('x');
    s.clear();
    expect(s.count()).toBe(0);
    expect(s.nota()).toBe('');
    expect(nuevaStore('mesa1').count()).toBe(0);
  });

  it('marcarAgotado marca el ítem sin quitar los demás', () => {
    const s = nuevaStore('mesa1');
    s.add(capuccino);
    s.add(brownie);
    s.marcarAgotado(9);
    expect(s.items().find(i => i.producto.id === 9)?.agotado).toBe(true);
    expect(s.items().find(i => i.producto.id === 3)?.agotado).toBeFalsy();
    expect(s.hayAgotados()).toBe(true);
  });

  it('add con recomendado marca el ítem y lo conserva al guardar', () => {
    const s = nuevaStore('mesa1');
    s.add(capuccino);
    s.add(brownie, true);
    expect(s.items().find(i => i.producto.id === 9)?.recomendado).toBe(true);
    expect(s.items().find(i => i.producto.id === 3)?.recomendado).toBeFalsy();
    expect(nuevaStore('mesa1').items().find(i => i.producto.id === 9)?.recomendado).toBe(true);
  });
});
