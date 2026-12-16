import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CartaComponent } from './carta.component';
import { TranslationService } from '../../core/i18n/translation.service';
import { CartStore } from '../../core/cart/cart.store';
import { environment } from '../../../environments/environment';

describe('CartaComponent', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [CartaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    TestBed.inject(TranslationService).setLang('es');
  });

  const capuccino = { id: 3, nombreEs: 'Capuccino', nombreEn: 'Cappuccino', descripcionEs: null, descripcionEn: null, precio: 9, imagenUrl: null };

  async function montar(masPedidos: unknown[] = []) {
    const fixture = TestBed.createComponent(CartaComponent);
    fixture.componentRef.setInput('codigo', 'k7f2q9');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${environment.apiUrl}/mesas/k7f2q9`).flush({ numero: 4 });
    http.expectOne(`${environment.apiUrl}/menu`).flush([]);
    http.expectOne(`${environment.apiUrl}/recomendaciones`).flush({ masPedidos, sugeridos: [] });
    http.expectOne(`${environment.apiUrl}/chat`).flush({ disponible: false });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('si hay un pedido previo en esta mesa muestra el acceso a su estado', async () => {
    sessionStorage.setItem('ac.ultimo.k7f2q9', JSON.stringify({ id: 128, token: 'tok128' }));

    const el = await montar();

    const link = el.querySelector('[data-testid="ultimo-pedido"]') as HTMLAnchorElement;
    expect(link).not.toBeNull();
    expect(link.getAttribute('href')).toBe('/m/k7f2q9/pedido/128?t=tok128');
  });

  it('sin pedido previo no muestra el acceso', async () => {
    const el = await montar();
    expect(el.querySelector('[data-testid="ultimo-pedido"]')).toBeNull();
  });

  it('muestra "Lo más pedido" y lo agregado desde ahí queda marcado como recomendado', async () => {
    const el = await montar([capuccino]);

    const franja = el.querySelector('[data-testid="mas-pedidos"]') as HTMLElement;
    expect(franja.textContent).toContain('Lo más pedido');
    expect(franja.textContent).toContain('Capuccino');
    (franja.querySelector('button') as HTMLButtonElement).click();

    const item = TestBed.inject(CartStore).items()[0];
    expect(item.producto.id).toBe(3);
    expect(item.recomendado).toBe(true);
  });

  it('sin historial no muestra la franja', async () => {
    const el = await montar([]);
    expect(el.querySelector('[data-testid="mas-pedidos"]')).toBeNull();
  });
});
