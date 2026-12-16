import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { CategoriaMenu, MesaPublica, Recomendaciones } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class MenuService {
  private readonly http = inject(HttpClient);

  mesa(codigo: string) {
    return this.http.get<MesaPublica>(`${environment.apiUrl}/mesas/${encodeURIComponent(codigo)}`);
  }

  menu() {
    return this.http.get<CategoriaMenu[]>(`${environment.apiUrl}/menu`);
  }

  /** Sin productos: solo "lo más pedido". Con productos: sugerencias para ese carrito. */
  recomendaciones(productos: number[] = []) {
    const q = productos.length ? `?productos=${productos.join(',')}` : '';
    return this.http.get<Recomendaciones>(`${environment.apiUrl}/recomendaciones${q}`);
  }
}
