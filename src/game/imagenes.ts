/** Imagen de una carta (baraja Fournier 1878, dominio público). Sin dependencias de 3D. */
export function urlCarta(id: string): string {
  return `${import.meta.env.BASE_URL}cards/${id}.webp`;
}
