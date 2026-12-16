import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MetricasComponent } from './metricas.component';
import { environment } from '../../../environments/environment';

const metricas = {
  totalPedidos: 12, ventasTotales: 300, ticketPromedio: 25, puntajePromedio: null, totalValoraciones: 0,
  topProductos: [], pedidosPorHora: [], recomendaciones: { pedidosConRecomendacion: 3, unidades: 4, ventas: 45, porcentajeVentas: 0.15 }
};

describe('MetricasComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [MetricasComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
  });

  it('muestra las ventas por recomendaciones y las ideas para el negocio', async () => {
    const fixture = TestBed.createComponent(MetricasComponent);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.url === `${environment.apiUrl}/staff/ideas`)
      .flush([{ tipo: 'oportunidad', titulo: 'Arma un combo: Capuccino + Brownie', detalle: 'Se pidieron juntos en 5 pedidos.' }]);
    http.expectOne(r => r.url === `${environment.apiUrl}/staff/metricas`).flush(metricas);
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const rec = el.querySelector('[data-testid="metrica-recomendaciones"]') as HTMLElement;
    expect(rec.textContent).toContain('45.00');
    expect(rec.textContent).toContain('15%');
    const ideas = el.querySelector('[data-testid="ideas"]') as HTMLElement;
    expect(ideas.textContent).toContain('Oportunidad');
    expect(ideas.textContent).toContain('Arma un combo: Capuccino + Brownie');
  });
});
