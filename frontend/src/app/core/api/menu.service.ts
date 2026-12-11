import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { CategoriaMenu, MesaPublica } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class MenuService {
  private readonly http = inject(HttpClient);

  mesa(codigo: string) {
    return this.http.get<MesaPublica>(`${environment.apiUrl}/mesas/${encodeURIComponent(codigo)}`);
  }

  menu() {
    return this.http.get<CategoriaMenu[]>(`${environment.apiUrl}/menu`);
  }
}
