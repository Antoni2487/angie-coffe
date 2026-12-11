import { TestBed } from '@angular/core/testing';
import { TranslationService } from './translation.service';

describe('TranslationService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('traduce según el idioma activo', () => {
    const t = TestBed.inject(TranslationService);
    t.setLang('es');
    expect(t.t('carrito.enviar')).toBe('Enviar pedido');
    t.setLang('en');
    expect(t.t('carrito.enviar')).toBe('Place order');
  });

  it('interpola parámetros', () => {
    const t = TestBed.inject(TranslationService);
    t.setLang('es');
    expect(t.t('carta.mesa', { n: 4 })).toBe('Mesa 4');
  });

  it('devuelve la clave si no existe', () => {
    const t = TestBed.inject(TranslationService);
    expect(t.t('no.existe')).toBe('no.existe');
  });

  it('persiste el idioma elegido', () => {
    TestBed.inject(TranslationService).setLang('en');
    TestBed.resetTestingModule();
    expect(TestBed.inject(TranslationService).lang()).toBe('en');
  });

  it('pick elige el texto del idioma activo', () => {
    const t = TestBed.inject(TranslationService);
    t.setLang('en');
    expect(t.pick('Postres', 'Desserts')).toBe('Desserts');
  });
});
