import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CartaAdminComponent } from './carta-admin.component';
import { CategoriaAdmin } from '../../core/models/api.models';
import { environment } from '../../../environments/environment';

const base = `${environment.apiUrl}/staff`;

function carta(): CategoriaAdmin[] {
  return [
    {
      id: 1, nombreEs: 'Cafés', nombreEn: 'Coffee', orden: 1, productos: [
        { id: 10, categoriaId: 1, nombreEs: 'Capuccino', nombreEn: 'Cappuccino', descripcionEs: 'Con espuma', descripcionEn: null, precio: 9, disponible: true },
        { id: 11, categoriaId: 1, nombreEs: 'Espresso', nombreEn: 'Espresso', descripcionEs: null, descripcionEn: null, precio: 6, disponible: false }
      ]
    },
    { id: 2, nombreEs: 'Parrilladas', nombreEn: 'Grills', orden: 2, productos: [] }
  ];
}

describe('CartaAdminComponent', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<CartaAdminComponent>>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CartaAdminComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function montar() {
    fixture = TestBed.createComponent(CartaAdminComponent);
    fixture.detectChanges();
    http.expectOne(`${base}/carta`).flush(carta());
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  async function estable() {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function boton(el: HTMLElement, texto: string): HTMLButtonElement {
    const b = Array.from(el.querySelectorAll('button')).find(x => x.textContent!.trim() === texto || x.getAttribute('aria-label') === texto);
    if (!b) throw new Error(`No hay botón "${texto}"`);
    return b;
  }

  function escribir(input: Element, valor: string) {
    (input as HTMLInputElement).value = valor;
    input.dispatchEvent(new Event('input'));
  }

  it('lista categorías con sus productos, precios y estado agotado', async () => {
    const el = await montar();

    expect(el.querySelector('[data-categoria="1"]')!.textContent).toContain('Capuccino');
    expect(el.textContent).toContain('S/ 9.00');
    expect(el.querySelector('[data-producto="11"]')!.textContent).toContain('Agotado');
    expect(el.querySelector('[data-categoria="2"]')!.textContent).toContain('Sin productos todavía');
  });

  it('la búsqueda ignora tildes y oculta categorías sin coincidencias', async () => {
    const el = await montar();

    escribir(el.querySelector('#buscar-producto')!, 'CAPU');
    await estable();

    expect(el.querySelector('[data-producto="10"]')).not.toBeNull();
    expect(el.querySelector('[data-producto="11"]')).toBeNull();
    expect(el.querySelector('[data-categoria="2"]')).toBeNull();
  });

  it('buscar por categoría muestra todos sus productos', async () => {
    const el = await montar();

    escribir(el.querySelector('#buscar-producto')!, 'cafe');
    await estable();

    expect(el.querySelector('[data-producto="10"]')).not.toBeNull();
    expect(el.querySelector('[data-producto="11"]')).not.toBeNull();
    expect(el.querySelector('[data-categoria="2"]')).toBeNull();
  });

  it('crear producto: valida antes de enviar y luego hace POST y recarga', async () => {
    const el = await montar();
    boton(el, 'Agregar producto').click();
    await estable();

    boton(el, 'Guardar').click();
    await estable();
    expect(el.textContent).toContain('Escribe el nombre del producto.');
    http.expectNone(`${base}/productos`);

    const dialogo = el.querySelector('dialog')!;
    const [nombre, precio] = Array.from(dialogo.querySelectorAll('input'));
    escribir(nombre, '  Salchipapa ');
    escribir(precio, '12,5');
    boton(el, 'Guardar').click();

    const req = http.expectOne(`${base}/productos`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      categoriaId: 2, nombreEs: 'Salchipapa', nombreEn: 'Salchipapa',
      descripcionEs: null, descripcionEn: null, precio: 12.5, disponible: true
    });
    req.flush({ id: 99 });
    http.expectOne(`${base}/carta`).flush(carta());
    await estable();
    expect(el.textContent).toContain('Producto «Salchipapa» guardado.');
  });

  it('muestra el mensaje del servidor si no se puede guardar', async () => {
    const el = await montar();
    boton(el, 'Editar Capuccino').click();
    await estable();

    boton(el, 'Guardar').click();
    http.expectOne(`${base}/productos/10`).flush(
      { codigo: 'categoria_no_encontrada', mensaje: 'La categoría elegida no existe.' }, { status: 400, statusText: 'Bad Request' });
    await estable();

    expect(el.querySelector('dialog [role="alert"]')!.textContent).toContain('La categoría elegida no existe.');
  });

  it('una categoría con productos no se puede eliminar y se explica por qué', async () => {
    const el = await montar();

    boton(el, 'Eliminar categoría Cafés').click();
    await estable();

    expect(el.querySelector('dialog')!.textContent).toContain('todavía tiene productos');
    expect(() => boton(el, 'Eliminar categoría')).toThrow();
  });

  it('eliminar producto pide confirmación y hace DELETE', async () => {
    const el = await montar();

    boton(el, 'Eliminar Espresso').click();
    await estable();
    boton(el, 'Eliminar producto').click();

    expect(http.expectOne(`${base}/productos/11`).request.method).toBe('DELETE');
  });

  it('bajar una categoría envía el nuevo orden', async () => {
    const el = await montar();

    boton(el, 'Bajar Cafés').click();
    await estable();

    const req = http.expectOne(`${base}/categorias/orden`);
    expect(req.request.body).toEqual({ ids: [2, 1] });
    expect(el.querySelector('section')!.getAttribute('data-categoria')).toBe('2');
  });
});
