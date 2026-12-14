import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { SeguimientoComponent } from './seguimiento.component';
import { TranslationService } from '../../core/i18n/translation.service';
import { EstadoPedido, EstadoPedidoDto } from '../../core/models/api.models';
import { environment } from '../../../environments/environment';

function estado(e: EstadoPedido, valorado = false): EstadoPedidoDto {
  return {
    id: 128, mesa: 4, estado: e, total: 24, nota: null, creadoEn: '2026-12-11T15:00:00Z', actualizadoEn: '2026-12-11T15:05:00Z',
    items: [{ productoId: 3, nombreEs: 'Capuccino', nombreEn: 'Cappuccino', cantidad: 2, precioUnitario: 9, subtotal: 18 }],
    valorado,
    cuenta: null
  };
}

describe('SeguimientoComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [SeguimientoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    TestBed.inject(TranslationService).setLang('es');
  });

  async function montarCon(dto: EstadoPedidoDto) {
    const fixture = TestBed.createComponent(SeguimientoComponent);
    fixture.componentRef.setInput('codigo', 'k7f2q9');
    fixture.componentRef.setInput('id', '128');
    fixture.componentRef.setInput('t', 'tok');
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/pedidos/128/estado?token=tok`).flush(dto);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    fixtureActual = fixture;
    return el;
  }

  let fixtureActual: ReturnType<typeof TestBed.createComponent<SeguimientoComponent>>;

  async function estable() {
    fixtureActual.detectChanges();
    await fixtureActual.whenStable();
  }

  function boton(el: HTMLElement, texto: string): HTMLButtonElement {
    const b = Array.from(el.querySelectorAll('button')).find(x => x.textContent!.trim() === texto);
    if (!b) throw new Error(`No hay botón "${texto}"`);
    return b;
  }

  const http = () => TestBed.inject(HttpTestingController);

  it('con Listo y sin valorar muestra las estrellas', async () => {
    const el = await montarCon(estado('Listo'));
    expect(el.querySelector('[data-testid="valoracion"]')).not.toBeNull();
    expect(el.textContent).toContain('Capuccino');
  });

  it('con Pendiente no muestra la valoración', async () => {
    const el = await montarCon(estado('Pendiente'));
    expect(el.querySelector('[data-testid="valoracion"]')).toBeNull();
    expect(el.textContent).toContain('Recibido');
  });

  it('si ya valoró muestra el agradecimiento', async () => {
    const el = await montarCon(estado('Entregado', true));
    expect(el.querySelector('[data-testid="valoracion"]')).toBeNull();
    expect(el.textContent).toContain('Gracias por tu valoración');
  });

  it('en Recibido se puede cancelar tras confirmar', async () => {
    const el = await montarCon(estado('Pendiente'));

    boton(el, 'Cancelar pedido').click();
    await estable();
    expect(el.textContent).toContain('¿Cancelar tu pedido?');
    boton(el, 'Sí, cancelar').click();

    const req = http().expectOne(`${environment.apiUrl}/pedidos/128/cancelar`);
    expect(req.request.body).toEqual({ token: 'tok' });
    req.flush(estado('Cancelado'));
    await estable();
    expect(el.querySelector('h1')!.textContent).toContain('Cancelado');
    expect(el.querySelector('[data-testid="cancelar"]')).toBeNull();
    expect(el.querySelector('[data-testid="cuenta"]')).toBeNull();
  });

  it('si ya se empezó a preparar, explica que hable con el personal', async () => {
    const el = await montarCon(estado('Pendiente'));
    boton(el, 'Cancelar pedido').click();
    await estable();
    boton(el, 'Sí, cancelar').click();

    http().expectOne(`${environment.apiUrl}/pedidos/128/cancelar`)
      .flush({ codigo: 'no_cancelable', mensaje: 'x' }, { status: 409, statusText: 'Conflict' });
    http().expectOne(`${environment.apiUrl}/pedidos/128/estado?token=tok`).flush(estado('EnPreparacion'));
    await estable();

    expect(el.querySelector('[role="alert"]')!.textContent).toContain('habla con el personal');
    expect(el.querySelector('[data-testid="cancelar"]')).toBeNull();
  });

  it('en preparación no ofrece cancelar', async () => {
    const el = await montarCon(estado('EnPreparacion'));
    expect(el.querySelector('[data-testid="cancelar"]')).toBeNull();
  });

  it('pedir la cuenta exige elegir método y avisa con el elegido', async () => {
    const el = await montarCon(estado('Entregado'));

    boton(el, 'Pedir la cuenta').click();
    await estable();
    boton(el, 'Avisar al personal').click();
    await estable();
    expect(el.textContent).toContain('Elige cómo vas a pagar.');
    http().expectNone(`${environment.apiUrl}/pedidos/128/cuenta`);

    const radios = Array.from(el.querySelectorAll<HTMLInputElement>('input[name="metodo-pago"]'));
    expect(radios.map(r => r.value)).toEqual(['Yape', 'Plin', 'Efectivo', 'Transferencia']);
    radios[0].click();
    await estable();
    boton(el, 'Avisar al personal').click();

    const req = http().expectOne(`${environment.apiUrl}/pedidos/128/cuenta`);
    expect(req.request.body).toEqual({ token: 'tok', metodoPago: 'Yape' });
    req.flush({ ...estado('Entregado'), cuenta: { metodoPago: 'Yape', solicitadaEn: '2026-12-11T15:30:00Z', atendida: false } });
    await estable();
    expect(el.querySelector('[data-testid="cuenta"]')!.textContent).toContain('Pagarás con Yape');
  });

  it('cuenta atendida muestra el agradecimiento', async () => {
    const el = await montarCon({ ...estado('Entregado'), cuenta: { metodoPago: 'Efectivo', solicitadaEn: '2026-12-11T15:30:00Z', atendida: true } });

    expect(el.querySelector('[data-testid="cuenta"]')!.textContent).toContain('Cuenta atendida');
    expect(() => boton(el, 'Pedir la cuenta')).toThrow();
  });

  it('en inglés el método se traduce', async () => {
    TestBed.inject(TranslationService).setLang('en');
    const el = await montarCon({ ...estado('Listo'), cuenta: { metodoPago: 'Efectivo', solicitadaEn: '2026-12-11T15:30:00Z', atendida: false } });

    expect(el.querySelector('[data-testid="cuenta"]')!.textContent).toContain('You\'ll pay with Cash');
  });
});
