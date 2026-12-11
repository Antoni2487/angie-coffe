import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { CrearPedidoRequest, EstadoPedidoDto, PedidoCreado, ValoracionRequest } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly http = inject(HttpClient);

  crear(req: CrearPedidoRequest) {
    return this.http.post<PedidoCreado>(`${environment.apiUrl}/pedidos`, req);
  }

  estado(id: number, token: string) {
    return this.http.get<EstadoPedidoDto>(`${environment.apiUrl}/pedidos/${id}/estado`, { params: new HttpParams().set('token', token) });
  }

  valorar(id: number, req: ValoracionRequest) {
    return this.http.post<void>(`${environment.apiUrl}/pedidos/${id}/valoracion`, req);
  }
}
