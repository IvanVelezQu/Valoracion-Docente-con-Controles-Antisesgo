import React, { useCallback, useRef, useState } from 'react';
import { FamiliaItem, ITEMS_INSTRUMENTO_V02 } from '../types/instrumento';

const ESCALA_FRECUENCIA = [
  { valor: 1, etiqueta: '1 - Nunca / Muy en desacuerdo' },
  { valor: 2, etiqueta: '2 - Rara vez' },
  { valor: 3, etiqueta: '3 - A veces' },
  { valor: 4, etiqueta: '4 - Frecuentemente' },
  { valor: 5, etiqueta: '5 - Siempre / Muy de acuerdo' },
  { valor: 0, etiqueta: '0 - No aplica' },
];

const ETIQUETA_FAMILIA: Record<FamiliaItem, string> = {
  AR: 'Autorreflexión del Estudiante',
  SEP: 'Contexto de la Asignatura',
  DIM: 'Valoración del Desempeño Docente',
  REF: 'Verificación de Criterios del Curso',
  INV: 'Control de Consistencia',
};

const ESTILO_FAMILIA: Record<FamiliaItem, string> = {
  AR: 'bg-udea-primary/10 text-udea-primary',
  SEP: 'bg-udea-nav/10 text-udea-nav',
  DIM: 'bg-udea-lime/15 text-udea-dark',
  REF: 'bg-udea-gold/20 text-udea-dark',
  INV: 'bg-slate-100 text-slate-700',
};

const TOTAL_ITEMS = ITEMS_INSTRUMENTO_V02.length;

export const FormularioEncuesta: React.FC<{
  cursoCodigo: string;
  tokenAnonimo: string;
  firmaToken: string;
  apiUrl?: string;
  onEncuestaEnviada?: () => void;
  onVolverDashboard?: () => void;
}> = ({
  cursoCodigo,
  tokenAnonimo,
  firmaToken,
  apiUrl = 'http://127.0.0.1:8000',
  onEncuestaEnviada,
  onVolverDashboard,
}) => {
  const inicioRef = useRef<number>(Date.now());
  const [respuestas, setRespuestas] = useState<Record<string, number>>({});
  const [estadoEnvio, setEstadoEnvio] = useState<'idle' | 'enviando' | 'exito' | 'error'>('idle');
  const [mensaje, setMensaje] = useState<string>('');
  const [intentoEnvio, setIntentoEnvio] = useState<boolean>(false);

  const respondidas = Object.keys(respuestas).length;
  const progreso = Math.round((respondidas / TOTAL_ITEMS) * 100);

  const seleccionarValor = useCallback((codigo: string, valor: number) => {
    setRespuestas((prev) => ({ ...prev, [codigo]: valor }));
    setEstadoEnvio((prev) => (prev === 'error' ? 'idle' : prev));
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setIntentoEnvio(true);

      if (respondidas < TOTAL_ITEMS) {
        const faltantes = TOTAL_ITEMS - respondidas;
        setEstadoEnvio('error');
        setMensaje(
          `Completa los ${TOTAL_ITEMS} ítems antes de enviar (${faltantes} ${faltantes === 1 ? 'pendiente' : 'pendientes'}).`
        );
        return;
      }

      const duracionSeg = Math.max(1, Math.round((Date.now() - inicioRef.current) / 1000));
      setEstadoEnvio('enviando');
      setMensaje('');

      try {
        const res = await fetch(`${apiUrl}/api/v1/encuestas/enviar`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            curso_codigo: cursoCodigo,
            semestre: '2026-2',
            token_anonimo: tokenAnonimo,
            firma_token: firmaToken,
            duracion_seg: duracionSeg,
            ...respuestas,
          }),
        });

        if (!res.ok) {
          let detalle = 'Error al registrar la encuesta.';
          try {
            const err = await res.json();
            detalle = err.detail || detalle;
          } catch {
            // Respuesta sin JSON válido
          }
          throw new Error(detalle);
        }

        setEstadoEnvio('exito');
        setMensaje('Tu valoración anónima fue procesada y registrada correctamente.');
        onEncuestaEnviada?.();
      } catch (error: unknown) {
        setEstadoEnvio('error');
        setMensaje(error instanceof Error ? error.message : 'Error inesperado al enviar la encuesta.');
      }
    },
    [apiUrl, cursoCodigo, firmaToken, onEncuestaEnviada, respondidas, respuestas, tokenAnonimo]
  );

  return (
    <section
      aria-label="Formulario de valoración docente v0.2"
      className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6"
    >
      {/* Tarjeta de encabezado y barra de progreso */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-udea-primary/10 text-udea-primary">
                {cursoCodigo}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                Semestre 2026-2
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-udea-lime/15 text-udea-dark">
                <span className="w-1.5 h-1.5 rounded-full bg-udea-lime" aria-hidden="true" />
                Token ciego activo
              </span>
            </div>
            <h2 className="text-2xl font-bold text-udea-dark tracking-tight">
              Instrumento de Valoración Docente v0.2
            </h2>
            <p className="text-sm text-slate-500 max-w-2xl leading-relaxed">
              Protección criptográfica mediante firma ciega (RFC 9474). Tu identidad institucional nunca comparte base de datos con tus respuestas.
            </p>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-slate-700">
            Avance del cuestionario:{' '}
            <strong className="text-udea-primary font-semibold">
              {respondidas} de {TOTAL_ITEMS}
            </strong>{' '}
            preguntas ({progreso}%)
          </div>
          <div
            role="progressbar"
            aria-valuenow={progreso}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Porcentaje de preguntas respondidas"
            className="w-full sm:w-72 h-2.5 bg-slate-100 rounded-full overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-udea-primary to-udea-lime transition-all duration-300"
              style={{ width: `${progreso}%` }}
            />
          </div>
        </div>
      </div>

      {/* Listado de 21 ítems */}
      <form onSubmit={handleSubmit} className="space-y-4" aria-label="Encuesta anónima de 21 ítems">
        {ITEMS_INSTRUMENTO_V02.map((item, idx) => {
          const opciones = item.opciones || ESCALA_FRECUENCIA;
          const estaRespondida = respuestas[item.codigo] !== undefined;
          const faltaResponder = intentoEnvio && !estaRespondida;

          return (
            <fieldset
              key={item.codigo}
              className={`bg-white rounded-2xl border p-5 sm:p-6 shadow-sm transition-all ${
                faltaResponder
                  ? 'border-amber-400 ring-1 ring-amber-200'
                  : estaRespondida
                    ? 'border-udea-lime/50'
                    : 'border-slate-200/90 hover:border-slate-300'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span
                  className={`text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${ESTILO_FAMILIA[item.familia]}`}
                >
                  {ETIQUETA_FAMILIA[item.familia]}
                </span>
                <div className="flex items-center gap-2">
                  {estaRespondida && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-udea-primary">
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      Respondida
                    </span>
                  )}
                  <span className="text-xs text-slate-400 font-mono">{item.codigo}</span>
                </div>
              </div>

              <legend className="flex items-start gap-3 font-medium text-slate-900 text-base mb-4 leading-snug">
                <span className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-lg bg-udea-primary/10 text-udea-primary font-bold text-xs mt-0.5">
                  {idx + 1}
                </span>
                <span>{item.enunciado}</span>
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {opciones.map((op) => {
                  const seleccionado = respuestas[item.codigo] === op.valor;
                  return (
                    <label
                      key={op.valor}
                      className={`flex items-center gap-2.5 px-3.5 py-3 rounded-xl border cursor-pointer text-sm transition-all focus-within:ring-2 focus-within:ring-udea-primary/40 ${
                        seleccionado
                          ? 'bg-udea-primary border-udea-primary text-white font-medium shadow-sm'
                          : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:border-udea-lime hover:bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name={item.codigo}
                        value={op.valor}
                        checked={seleccionado}
                        onChange={() => seleccionarValor(item.codigo, op.valor)}
                        disabled={estadoEnvio === 'exito'}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`shrink-0 w-4 h-4 rounded-full border flex items-center justify-center transition ${
                          seleccionado
                            ? 'border-udea-gold bg-udea-gold'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {seleccionado && <span className="w-1.5 h-1.5 rounded-full bg-udea-dark" />}
                      </span>
                      <span className="leading-snug">{op.etiqueta}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}

        {mensaje && (
          <div
            role={estadoEnvio === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`rounded-2xl p-4 text-sm font-medium border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              estadoEnvio === 'error'
                ? 'bg-red-50 text-red-900 border-red-200'
                : 'bg-emerald-50 text-udea-dark border-udea-primary/30'
            }`}
          >
            <span>{mensaje}</span>
            {estadoEnvio === 'exito' && onVolverDashboard && (
              <button
                type="button"
                onClick={onVolverDashboard}
                className="shrink-0 px-4 py-2 rounded-xl bg-udea-primary hover:bg-udea-dark text-white text-xs font-semibold transition cursor-pointer"
              >
                Ver Dashboard actualizado
              </button>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Al enviar, tu token anónimo se consume una sola vez para evitar duplicados sin revelar tu identidad.
          </p>
          <div className="flex items-center gap-3">
            {onVolverDashboard && (
              <button
                type="button"
                onClick={onVolverDashboard}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-sm transition cursor-pointer"
              >
                Volver
              </button>
            )}
            <button
              type="submit"
              disabled={estadoEnvio === 'enviando' || estadoEnvio === 'exito'}
              className="px-6 py-2.5 rounded-xl bg-udea-primary hover:bg-udea-dark disabled:bg-slate-300 disabled:text-slate-500 text-white font-semibold text-sm shadow-sm transition cursor-pointer"
            >
              {estadoEnvio === 'enviando'
                ? 'Procesando envío anónimo...'
                : estadoEnvio === 'exito'
                  ? 'Valoración enviada'
                  : 'Enviar valoración anónima'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};
