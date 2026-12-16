import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import {
  CategoriaAdmin, CategoriaGuardar, CuentaStaff, EstadoPedido, MesaStaff, Metricas, PedidoStaff, ProductoAdmin, ProductoGuardar, ProductoStaff, Idea } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class StaffService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/staff`;

  pedidosActivos() {
    return this.http.get<PedidoStaff[]>(`${this.base}/pedidos`, { params: { estado: 'activos' } });
  }

  cambiarEstado(id: number, estado: EstadoPedido) {
    return this.http.patch<PedidoStaff>(`${this.base}/pedidos/${id}/estado`, { estado });
  }

  cuentas() {
    return this.http.get<CuentaStaff[]>(`${this.base}/cuentas`);
  }

  atenderCuenta(pedidoId: number) {
    return this.http.post<void>(`${this.base}/pedidos/${pedidoId}/cuenta/atendida`, null);
  }

  productos() {
    return this.http.get<ProductoStaff[]>(`${this.base}/productos`);
  }

  disponibilidad(id: number, disponible: boolean) {
    return this.http.patch<void>(`${this.base}/productos/${id}/disponibilidad`, { disponible });
  }

  mesas() {
    return this.http.get<MesaStaff[]>(`${this.base}/mesas`);
  }

  ideas(desde: string, hasta: string) {
    return this.http.get<Idea[]>(`${this.base}/ideas`, { params: new HttpParams().set('desde', desde).set('hasta', hasta) });
  }

  metricas(desde: string, hasta: string) {
    return this.http.get<Metricas>(`${this.base}/metricas`, { params: new HttpParams().set('desde', desde).set('hasta', hasta) });
  }

  exportarCsv(desde: string, hasta: string) {
    return this.http.get(`${this.base}/export/pedidos.csv`, {
      params: new HttpParams().set('desde', desde).set('hasta', hasta),
      responseType: 'blob'
    });
  }

  carta() {
    return this.http.get<CategoriaAdmin[]>(`${this.base}/carta`);
  }

  crearCategoria(datos: CategoriaGuardar) {
    return this.http.post<CategoriaAdmin>(`${this.base}/categorias`, datos);
  }

  editarCategoria(id: number, datos: CategoriaGuardar) {
    return this.http.put<CategoriaAdmin>(`${this.base}/categorias/${id}`, datos);
  }

  eliminarCategoria(id: number) {
    return this.http.delete<void>(`${this.base}/categorias/${id}`);
  }

  ordenarCategorias(ids: number[]) {
    return this.http.put<void>(`${this.base}/categorias/orden`, { ids });
  }

  crearProducto(datos: ProductoGuardar) {
    return this.http.post<ProductoAdmin>(`${this.base}/productos`, datos);
  }

  editarProducto(id: number, datos: ProductoGuardar) {
    return this.http.put<ProductoAdmin>(`${this.base}/productos/${id}`, datos);
  }

  eliminarProducto(id: number) {
    return this.http.delete<void>(`${this.base}/productos/${id}`);
  }
}
