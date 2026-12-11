/** Último pedido hecho desde una mesa en esta pestaña, para poder volver a su seguimiento. */
export interface UltimoPedido { id: number; token: string; }

const clave = (codigo: string) => `ac.ultimo.${codigo}`;

export function guardarUltimoPedido(codigo: string, pedido: UltimoPedido): void {
  sessionStorage.setItem(clave(codigo), JSON.stringify(pedido));
}

export function leerUltimoPedido(codigo: string): UltimoPedido | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(clave(codigo)) ?? 'null') as UltimoPedido | null;
    return p && typeof p.id === 'number' && typeof p.token === 'string' ? p : null;
  } catch {
    return null;
  }
}
