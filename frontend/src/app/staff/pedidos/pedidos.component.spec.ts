import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { PedidosComponent } from './pedidos.component';
import { CuentaStaff, EstadoPedido, PedidoStaff } from '../../core/models/api.models';
import { environment } from '../../../environments/environment';

function pedido(id: number, estado: EstadoPedido): PedidoStaff {
  return {
    id, mesa: id, estado, total: 9, nota: id === 1 ? 'sin azúcar' : null, idioma: 'es',
    creadoEn: new Date().toISOString(), actualizadoEn: new Date().toISOString(),
    items: [{ productoId: 3, nombreEs: 'Capuccino', nombreEn: 'Cappuccino', cantidad: 1, precioUnitario: 9, subtotal: 9 }]
  };
}

describe('PedidosComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PedidosComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    http = TestBed.inject(HttpTestingController);
  });

  let fixtureActual: ReturnType<typeof TestBed.createComponent<PedidosComponent>>;

  async function montar(pedidos: PedidoStaff[], cuentas: CuentaStaff[] = []) {
    const fixture = TestBed.createComponent(PedidosComponent);
    fixtureActual = fixture;
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/staff/cuentas`).flush(cuentas);
    http.expectOne(r => r.url === `${environment.apiUrl}/staff/pedidos`).flush(pedidos);
    http.expectOne(`${environment.apiUrl}/staff/productos`).flush([]);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function botones(el: HTMLElement, id: number): string[] {
    const card = el.querySelector(`[data-pedido="${id}"]`)!;
    return Array.from(card.querySelectorAll('button')).map(b => b.textContent!.trim());
  }

  it('Pendiente muestra Preparar y Cancelar, no Entregado', async () => {
    const el = await montar([pedido(1, 'Pendiente')]);
    const b = botones(el, 1);
    expect(b).toContain('Preparar');
    expect(b).toContain('Cancelar');
    expect(b).not.toContain('Entregado');
    expect(el.textContent).toContain('sin azúcar');
  });

  it('Listo muestra solo Entregado', async () => {
    const el = await montar([pedido(2, 'Listo')]);
    expect(botones(el, 2)).toEqual(['Entregado']);
  });

  it('EnPreparacion muestra Listo y Cancelar', async () => {
    const el = await montar([pedido(3, 'EnPreparacion')]);
    expect(botones(el, 3)).toEqual(['Listo', 'Cancelar']);
  });

  it('al pulsar Preparar envía el nuevo estado', async () => {
    const el = await montar([pedido(1, 'Pendiente')]);
    const preparar = Array.from(el.querySelectorAll('[data-pedido="1"] button')).find(b => b.textContent!.trim() === 'Preparar') as HTMLButtonElement;
    preparar.click();
    const req = http.expectOne(`${environment.apiUrl}/staff/pedidos/1/estado`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ estado: 'EnPreparacion' });
  });

  it('una consulta del polling que salió antes del cambio no lo deshace', async () => {
    const el = await montar([pedido(1, 'Pendiente')]);

    // El polling pide la lista justo antes de que el personal pulse "Preparar".
    (fixtureActual.componentInstance as unknown as { cargar(): void }).cargar();
    const pollViejo = http.expectOne(r => r.url === `${environment.apiUrl}/staff/pedidos`);
    (Array.from(el.querySelectorAll('[data-pedido="1"] button')).find(b => b.textContent!.trim() === 'Preparar') as HTMLButtonElement).click();
    http.expectOne(`${environment.apiUrl}/staff/pedidos/1/estado`).flush(pedido(1, 'EnPreparacion'));
    // La respuesta del polling llega después, con el estado viejo.
    pollViejo.flush([pedido(1, 'Pendiente')]);
    await fixtureActual.whenStable();

    expect(botones(el, 1)).toEqual(['Listo', 'Cancelar']);
  });

  it('muestra quién pide la cuenta, con método y total', async () => {
    const el = await montar([], [{ pedidoId: 7, mesa: 5, metodoPago: 'Transferencia', total: 31.5, solicitadaEn: new Date().toISOString() }]);

    const card = el.querySelector('[data-cuenta="7"]')!;
    expect(card.textContent).toContain('Mesa 5');
    expect(card.textContent).toContain('Transferencia');
    expect(card.textContent).toContain('S/ 31.50');
  });

  it('sin cuentas pedidas no muestra el aviso', async () => {
    const el = await montar([]);
    expect(el.querySelector('[data-testid="cuentas"]')).toBeNull();
  });

  it('Atendida avisa al servidor y quita la cuenta', async () => {
    const el = await montar([], [{ pedidoId: 7, mesa: 5, metodoPago: 'Yape', total: 9, solicitadaEn: new Date().toISOString() }]);

    (el.querySelector('[data-cuenta="7"] button') as HTMLButtonElement).click();
    const req = http.expectOne(`${environment.apiUrl}/staff/pedidos/7/cuenta/atendida`);
    expect(req.request.method).toBe('POST');
    req.flush(null);
    fixtureActual.detectChanges();
    await fixtureActual.whenStable();

    expect(el.querySelector('[data-testid="cuentas"]')).toBeNull();
  });
});
