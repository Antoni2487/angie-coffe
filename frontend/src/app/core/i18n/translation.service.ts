import { Injectable, signal } from '@angular/core';
import { Idioma } from '../models/api.models';
import es from './es.json';
import en from './en.json';

const DICCIONARIOS: Record<Idioma, Record<string, string>> = { es, en };
const CLAVE = 'ac.lang';

@Injectable({ providedIn: 'root' })
export class TranslationService {
  readonly lang = signal<Idioma>(this.idiomaInicial());

  setLang(lang: Idioma): void {
    this.lang.set(lang);
    localStorage.setItem(CLAVE, lang);
    document.documentElement.lang = lang;
  }

  toggle(): void {
    this.setLang(this.lang() === 'es' ? 'en' : 'es');
  }

  /** Texto traducido; devuelve la clave si no existe. Reemplaza {param}. */
  t(clave: string, params?: Record<string, string | number>): string {
    let texto = DICCIONARIOS[this.lang()][clave] ?? clave;
    if (params) for (const [k, v] of Object.entries(params)) texto = texto.replaceAll(`{${k}}`, String(v));
    return texto;
  }

  pick<T>(es: T, en: T): T {
    return this.lang() === 'en' ? en : es;
  }

  private idiomaInicial(): Idioma {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado === 'es' || guardado === 'en') return guardado;
    return navigator.language?.toLowerCase().startsWith('es') ? 'es' : navigator.language ? 'en' : 'es';
  }
}
