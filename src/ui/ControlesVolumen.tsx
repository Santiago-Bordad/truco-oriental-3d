import { useOpciones, VOLUMEN_MUSICA_MAX } from '../store/useOpciones';
import { sonidoCarta } from '../audio/efectos';

export function Interruptor({
  activo,
  onCambiar,
  etiqueta,
}: {
  activo: boolean;
  onCambiar: (v: boolean) => void;
  etiqueta: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      className={activo ? 'interruptor prendido' : 'interruptor'}
      onClick={() => onCambiar(!activo)}
    >
      <span />
    </button>
  );
}

export function Deslizador({
  valor,
  onCambiar,
  etiqueta,
  min = 0,
  max = 1,
  paso = 0.05,
  deshabilitado = false,
  onSoltar,
}: {
  valor: number;
  onCambiar: (v: number) => void;
  etiqueta: string;
  min?: number;
  max?: number;
  paso?: number;
  deshabilitado?: boolean;
  onSoltar?: () => void;
}) {
  return (
    <input
      type="range"
      className="deslizador"
      aria-label={etiqueta}
      min={min}
      max={max}
      step={paso}
      value={valor}
      disabled={deshabilitado}
      onChange={(e) => onCambiar(Number(e.target.value))}
      onPointerUp={onSoltar}
    />
  );
}

/**
 * El deslizador de la música es cuadrático: la mitad del recorrido es 50 % y el final 200 %,
 * así en la parte baja los pasos son finos (se puede dejar bien suave).
 */
const aPosicion = (v: number) => Math.sqrt(v / VOLUMEN_MUSICA_MAX);
const aVolumen = (pos: number) => Math.round(pos * pos * VOLUMEN_MUSICA_MAX * 1000) / 1000;
const porcentaje = (v: number) => `${Math.round(v * 100)} %`;

/** Volumen de música, voz y efectos (en Opciones y en el menú de pausa). */
export default function ControlesVolumen() {
  const o = useOpciones();
  return (
    <>
      <div className="fila-opcion">
        <span>Música (milonga)</span>
        <Deslizador
          etiqueta="Volumen de la música"
          valor={aPosicion(o.volumenMusica)}
          paso={0.005}
          deshabilitado={!o.musica}
          onCambiar={(pos) => o.cambiar({ volumenMusica: aVolumen(pos) })}
        />
        <span className="valor">{porcentaje(o.volumenMusica)}</span>
        <Interruptor
          etiqueta="Música"
          activo={o.musica}
          onCambiar={(v) => o.cambiar({ musica: v })}
        />
      </div>
      <div className="fila-opcion">
        <span>Voz de los cantos</span>
        <Deslizador
          etiqueta="Volumen de la voz"
          valor={o.volumenVoz}
          deshabilitado={!o.voz}
          onCambiar={(v) => o.cambiar({ volumenVoz: v })}
        />
        <span className="valor">{porcentaje(o.volumenVoz)}</span>
        <Interruptor etiqueta="Voz" activo={o.voz} onCambiar={(v) => o.cambiar({ voz: v })} />
      </div>
      <div className="fila-opcion">
        <span>Efectos</span>
        <Deslizador
          etiqueta="Volumen de los efectos"
          valor={o.volumenEfectos}
          onCambiar={(v) => o.cambiar({ volumenEfectos: v })}
          onSoltar={sonidoCarta}
        />
        <span className="valor">{porcentaje(o.volumenEfectos)}</span>
        <span className="interruptor-hueco" />
      </div>
    </>
  );
}
