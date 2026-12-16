import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CarritoComponent } from './carrito.component';
import { CartStore } from '../../core/cart/cart.store';
import { TranslationService } from '../../core/i18n/translation.service';
import { environment } from '../../../environments/environment';

const capuccino = { id: 3, nombreEs: 'Capuccino', nombreEn: 'Cappuccino', descripcionEs: null, descripcionEn: null, precio: 9, imagenUrl: null };
const brownie = { id: 9, nombreEs: 'Brownie', nombreEn: 'Brownie', descripcionEs: null, descripcionEn: null, precio: 7.5, imagenUrl: null };

describe('CarritoComponent', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [CarritoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '**', children: [] }])]
    });
    TestBed.inject(TranslationService).setLang('es');
  });

  async function montar() {
    const store = TestBed.inject(CartStore);
    store.init('k7f2q9');
    store.add(capuccino);
    store.add(brownie);
    const fixture = TestBed.createComponent(CarritoComponent);
    fixture.componentRef.setInput('codigo', 'k7f2q9');
    await fixture.whenStable();
    return { fixture, store, el: fixture.nativeElement as HTMLElement };
  }

  it('envía productoId y cantidad, nunca precios', async () => {
    const { el } = await montar();
    (el.querySelector('[data-testid="enviar"]') as HTMLButtonElement).click();

    const req = TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/pedidos`);
    expect(req.request.body).toEqual({
      codigoMesa: 'k7f2q9', idioma: 'es', nota: null,
      items: [{ productoId: 3, cantidad: 1 }, { productoId: 9, cantidad: 1 }]
    });
  });

  it('con 422 marca el producto agotado y conserva el resto', async () => {
    const { fixture, store, el } = await montar();
    (el.querySelector('[data-testid="enviar"]') as HTMLButtonElement).click();

    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/pedidos`)
      .flush({ codigo: 'producto_no_disponible', mensaje: 'x', productoId: 9 }, { status: 422, statusText: 'Unprocessable' });
    await fixture.whenStable();

    expect(store.items().length).toBe(2);
    expect(store.items().find(i => i.producto.id === 9)?.agotado).toBe(true);
    expect(el.textContent).toContain('Se agotó');
    expect((el.querySelector('[data-testid="enviar"]') as HTMLButtonElement).disabled).toBe(true);
  });

  it('con 429 muestra el aviso de esperar', async () => {
    const { fixture, el } = await montar();
    (el.querySelector('[data-testid="enviar"]') as HTMLButtonElement).click();

    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/pedidos`)
      .flush(null, { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();

    expect(el.textContent).toContain('Espera un minuto');
  });

  it('al crear el pedido recuerda id y token para volver al seguimiento', async () => {
    const { fixture, el } = await montar();
    (el.querySelector('[data-testid="enviar"]') as HTMLButtonElement).click();

    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/pedidos`)
      .flush({ id: 128, mesa: 4, estado: 'Pendiente', total: 16.5, tokenSeguimiento: 'tok128' }, { status: 201, statusText: 'Created' });
    await fixture.whenStable();

    expect(JSON.parse(sessionStorage.getItem('ac.ultimo.k7f2q9')!)).toEqual({ id: 128, token: 'tok128' });
  });

  it('muestra sugerencias para el carrito y envía como recomendado lo agregado desde ahí', async () => {
    const { fixture, store, el } = await montar();
    const http = TestBed.inject(HttpTestingController);
    const cheesecake = { id: 12, nombreEs: 'Cheesecake de maracuyá', nombreEn: 'Passion fruit cheesecake', descripcionEs: null, descripcionEn: null, precio: 12, imagenUrl: null };
    http.expectOne(`${environment.apiUrl}/recomendaciones?productos=3,9`)
      .flush({ masPedidos: [], sugeridos: [{ producto: cheesecake, motivo: 'combina', conProductoId: 3 }] });
    await fixture.whenStable();

    const seccion = el.querySelector('[data-testid="sugerencias"]') as HTMLElement;
    expect(seccion.textContent).toContain('Combina bien con tu pedido');
    expect(seccion.textContent).toContain('Otros clientes lo piden con Capuccino');
    (seccion.querySelector('button') as HTMLButtonElement).click();
    expect(store.cantidadDe(12)).toBe(1);

    // Cambió el contenido del carrito: se piden sugerencias nuevas.
    await fixture.whenStable();
    http.expectOne(`${environment.apiUrl}/recomendaciones?productos=3,9,12`).flush({ masPedidos: [], sugeridos: [] });
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="sugerencias"]')).toBeNull();

    (el.querySelector('[data-testid="enviar"]') as HTMLButtonElement).click();
    expect(http.expectOne(`${environment.apiUrl}/pedidos`).request.body.items).toEqual([
      { productoId: 3, cantidad: 1 }, { productoId: 9, cantidad: 1 }, { productoId: 12, cantidad: 1, recomendado: true }
    ]);
  });

  it('si las sugerencias fallan, el carrito sigue funcionando', async () => {
    const { fixture, el } = await montar();
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/recomendaciones?productos=3,9`)
      .flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="sugerencias"]')).toBeNull();
    expect((el.querySelector('[data-testid="enviar"]') as HTMLButtonElement).disabled).toBe(false);
  });
});
