// Espejo 1:1 de backend/Contracts (JSON camelCase).

export type EstadoPedido = 'Pendiente' | 'EnPreparacion' | 'Listo' | 'Entregado' | 'Cancelado';
export type Idioma = 'es' | 'en';

export interface MesaPublica { numero: number; }

export interface ProductoMenu {
  id: number;
  nombreEs: string;
  nombreEn: string;
  descripcionEs: string | null;
  descripcionEn: string | null;
  precio: number;
  imagenUrl: string | null;
}

export interface CategoriaMenu {
  id: number;
  nombreEs: string;
  nombreEn: string;
  productos: ProductoMenu[];
}

export interface ItemPedidoRequest { productoId: number; cantidad: number; recomendado?: boolean; }

export type MotivoSugerencia = 'combina' | 'popular' | 'complemento';

export interface Sugerencia { producto: ProductoMenu; motivo: MotivoSugerencia; conProductoId: number | null; }

export type RolChat = 'cliente' | 'angie';

export interface ProductoSugerido { producto: ProductoMenu; cantidad: number; }

export interface ChatRequest { codigoMesa: string; idioma: Idioma; mensajes: { rol: RolChat; texto: string }[]; carrito: number[]; }

export interface ChatRespuesta { respuesta: string; productos: ProductoSugerido[]; }

export interface Recomendaciones { masPedidos: ProductoMenu[]; sugeridos: Sugerencia[]; }

export interface CrearPedidoRequest {
  codigoMesa: string;
  idioma: Idioma;
  nota: string | null;
  items: ItemPedidoRequest[];
}

export interface PedidoCreado {
  id: number;
  mesa: number;
  estado: EstadoPedido;
  total: number;
  tokenSeguimiento: string;
}

export interface LineaPedido {
  productoId: number;
  nombreEs: string;
  nombreEn: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface EstadoPedidoDto {
  id: number;
  mesa: number;
  estado: EstadoPedido;
  total: number;
  nota: string | null;
  creadoEn: string;
  actualizadoEn: string;
  items: LineaPedido[];
  valorado: boolean;
  cuenta: CuentaPedido | null;
}

export type MetodoPago = 'Yape' | 'Plin' | 'Efectivo' | 'Transferencia';
export const METODOS_PAGO: MetodoPago[] = ['Yape', 'Plin', 'Efectivo', 'Transferencia'];

export interface CuentaPedido { metodoPago: MetodoPago; solicitadaEn: string; atendida: boolean; }

export interface CuentaStaff { pedidoId: number; mesa: number; metodoPago: MetodoPago; total: number; solicitadaEn: string; }

export interface ValoracionRequest { token: string; puntaje: number; comentario: string | null; }

export interface LoginResponse { token: string; expiraEn: string; }

export interface PedidoStaff {
  id: number;
  mesa: number;
  estado: EstadoPedido;
  total: number;
  nota: string | null;
  idioma: Idioma;
  creadoEn: string;
  actualizadoEn: string;
  items: LineaPedido[];
}

export interface ProductoStaff { id: number; categoria: string; nombreEs: string; precio: number; disponible: boolean; }

export interface MesaStaff { id: number; numero: number; codigo: string; activa: boolean; }

export interface Metricas {
  totalPedidos: number;
  ventasTotales: number;
  ticketPromedio: number;
  puntajePromedio: number | null;
  totalValoraciones: number;
  topProductos: { nombre: string; cantidad: number }[];
  pedidosPorHora: { hora: number; cantidad: number }[];
  recomendaciones: { pedidosConRecomendacion: number; unidades: number; ventas: number; porcentajeVentas: number };
}

export type TipoIdea = 'oportunidad' | 'alerta' | 'logro' | 'info';

export interface Idea { tipo: TipoIdea; titulo: string; detalle: string; }

/** Cuerpo de error de la API. */
export interface ErrorApi { codigo: string; mensaje: string; productoId?: number; }

export interface ProductoAdmin {
  id: number;
  categoriaId: number;
  nombreEs: string;
  nombreEn: string;
  descripcionEs: string | null;
  descripcionEn: string | null;
  precio: number;
  disponible: boolean;
}

export interface CategoriaAdmin { id: number; nombreEs: string; nombreEn: string; orden: number; productos: ProductoAdmin[]; }

export interface CategoriaGuardar { nombreEs: string; nombreEn: string | null; }

export type ProductoGuardar = Omit<ProductoAdmin, 'id'>;
