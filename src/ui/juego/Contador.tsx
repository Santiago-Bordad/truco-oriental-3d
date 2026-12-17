import { puntosDeMalas } from '../../engine';

/**
 * Contador de tantos con fósforos, al estilo tradicional:
 * cuadraditos de 5 palitos (4 lados + la diagonal), divididos en malas y buenas.
 */
function Cuadradito({ puntos }: { puntos: number }) {
  // Orden de los palitos: arriba, derecha, abajo, izquierda, diagonal
  const palitos: [number, number, number, number][] = [
    [3, 3, 21, 3],
    [21, 3, 21, 21],
    [21, 21, 3, 21],
    [3, 21, 3, 3],
    [3, 21, 21, 3],
  ];
  return (
    <svg viewBox="0 0 24 24" className="cuadradito" aria-hidden>
      {palitos.slice(0, puntos).map(([x1, y1, x2, y2], i) => (
        <g key={i} className="fosforo">
          <line x1={x1} y1={y1} x2={x2} y2={y2} />
          <circle cx={x2} cy={y2} r={2.1} />
        </g>
      ))}
    </svg>
  );
}

function Tramo({ puntos, total }: { puntos: number; total: number }) {
  const grupos = Math.ceil(total / 5);
  return (
    <div className="tramo">
      {Array.from({ length: grupos }, (_, g) => (
        <Cuadradito key={g} puntos={Math.max(0, Math.min(5, puntos - g * 5))} />
      ))}
    </div>
  );
}

export default function Contador({
  nombre,
  puntos,
  total,
  propio,
}: {
  nombre: string;
  puntos: number;
  total: number;
  propio: boolean;
}) {
  const malas = puntosDeMalas(total);
  const enMalas = Math.min(puntos, malas);
  const enBuenas = Math.max(0, Math.min(puntos, total) - malas);
  return (
    <div className={propio ? 'contador propio' : 'contador'}>
      <div className="contador-cabeza">
        <span>{nombre}</span>
        <span className="contador-numero">
          <strong>{puntos}</strong>
          <small>{puntos < malas ? 'malas' : 'buenas'}</small>
        </span>
      </div>
      <div className="contador-tramos">
        <Tramo puntos={enMalas} total={malas} />
        <span className="separador" title="Malas | Buenas" />
        <Tramo puntos={enBuenas} total={total - malas} />
      </div>
    </div>
  );
}
