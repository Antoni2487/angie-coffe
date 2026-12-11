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
    valorado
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
    return el;
  }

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
});
