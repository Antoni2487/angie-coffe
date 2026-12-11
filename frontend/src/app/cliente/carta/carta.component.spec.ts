import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CartaComponent } from './carta.component';
import { TranslationService } from '../../core/i18n/translation.service';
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

  async function montar() {
    const fixture = TestBed.createComponent(CartaComponent);
    fixture.componentRef.setInput('codigo', 'k7f2q9');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${environment.apiUrl}/mesas/k7f2q9`).flush({ numero: 4 });
    http.expectOne(`${environment.apiUrl}/menu`).flush([]);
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
});
