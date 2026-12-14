import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { CrearPedidoRequest, EstadoPedidoDto, MetodoPago, PedidoCreado, ValoracionRequest } from '../models/api.models';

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

  cancelar(id: number, token: string) {
    return this.http.post<EstadoPedidoDto>(`${environment.apiUrl}/pedidos/${id}/cancelar`, { token });
  }

  pedirCuenta(id: number, token: string, metodoPago: MetodoPago) {
    return this.http.post<EstadoPedidoDto>(`${environment.apiUrl}/pedidos/${id}/cuenta`, { token, metodoPago });
  }
}
