import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AngieChatComponent } from './angie-chat.component';
import { CartStore } from '../../core/cart/cart.store';
import { TranslationService } from '../../core/i18n/translation.service';
import { environment } from '../../../environments/environment';

const capuccino = { id: 3, nombreEs: 'Capuccino', nombreEn: 'Cappuccino', descripcionEs: null, descripcionEn: null, precio: 9, imagenUrl: null };
const cheesecake = { id: 12, nombreEs: 'Cheesecake de maracuyá', nombreEn: 'Passion fruit cheesecake', descripcionEs: null, descripcionEn: null, precio: 12, imagenUrl: null };

describe('AngieChatComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [AngieChatComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    TestBed.inject(TranslationService).setLang('es');
    http = TestBed.inject(HttpTestingController);
  });

  async function montar(disponible = true) {
    const store = TestBed.inject(CartStore);
    store.init('k7f2q9');
    const fixture = TestBed.createComponent(AngieChatComponent);
    fixture.componentRef.setInput('codigo', 'k7f2q9');
    fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/chat`).flush({ disponible });
    await fixture.whenStable();
    return { fixture, store, el: fixture.nativeElement as HTMLElement };
  }

  function escribir(el: HTMLElement, texto: string) {
    const input = el.querySelector('#chat-texto') as HTMLInputElement;
    input.value = texto;
    input.dispatchEvent(new Event('input'));
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
  }

  it('sin asistente configurado no muestra el botón', async () => {
    const { el } = await montar(false);
    expect(el.querySelector('[data-testid="abrir-chat"]')).toBeNull();
  });

  it('envía la conversación con el carrito, muestra la respuesta y agrega lo sugerido como recomendado', async () => {
    const { fixture, store, el } = await montar();
    store.add(capuccino);
    (el.querySelector('[data-testid="abrir-chat"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.textContent).toContain('Soy Angie');

    escribir(el, 'Algo dulce para 2');
    const req = http.expectOne(r => r.method === 'POST' && r.url === `${environment.apiUrl}/chat`);
    expect(req.request.body).toEqual({
      codigoMesa: 'k7f2q9', idioma: 'es', mensajes: [{ rol: 'cliente', texto: 'Algo dulce para 2' }], carrito: [3]
    });
    req.flush({ respuesta: 'Te va el cheesecake', productos: [{ producto: cheesecake, cantidad: 2 }] });
    await fixture.whenStable();

    const panel = el.querySelector('[data-testid="panel-chat"]') as HTMLElement;
    expect(panel.textContent).toContain('Te va el cheesecake');
    expect(panel.textContent).toContain('2× Cheesecake de maracuyá');
    (Array.from(panel.querySelectorAll('button')).find(b => b.textContent?.includes('Agregar')) as HTMLButtonElement).click();
    await fixture.whenStable();

    const item = store.items().find(i => i.producto.id === 12);
    expect(item?.cantidad).toBe(2);
    expect(item?.recomendado).toBe(true);
    expect(panel.textContent).toContain('Agregado');
  });

  it('si falla, avisa y devuelve el texto al campo para reintentar', async () => {
    const { fixture, el } = await montar();
    (el.querySelector('[data-testid="abrir-chat"]') as HTMLButtonElement).click();
    await fixture.whenStable();

    escribir(el, 'hola');
    http.expectOne(r => r.method === 'POST').flush({ codigo: 'chat_ocupado' }, { status: 429, statusText: 'Too Many' });
    await fixture.whenStable();

    expect(el.textContent).toContain('muchas mesas');
    expect((el.querySelector('#chat-texto') as HTMLInputElement).value).toBe('hola');
  });
});
