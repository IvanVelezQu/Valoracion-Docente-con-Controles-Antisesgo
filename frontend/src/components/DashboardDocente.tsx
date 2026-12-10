import React, { useMemo } from 'react';

interface DimensionStats {
  mediana_ponderada: number | null;
  media_cruda_secundaria: number | null;
  n_respuestas_dim: number;
  frecuencias_1_a_5: Record<string, number>;
  valores_boxplot: number[];
}

export interface DatosDashboardCurso {
  curso_codigo: string;
  semestre: string;
  publicable: boolean;
  n_total: number;
  n_validas: number;
  minimo_requerido?: number;
  porcentaje_aislados?: number;
  mensaje?: string;
  dimensiones?: Record<string, DimensionStats>;
}

const NOMBRES_DIMENSIONES: Record<string, string> = {
  DIM_01: 'Claridad explicativa',
  DIM_02: 'Secuencia articulada',
  DIM_03: 'Materiales y actividades',
  DIM_04: 'Coherencia evaluativa',
  DIM_05: 'Retroalimentación oportuna',
  DIM_06: 'Disposición en asesorías',
  DIM_07: 'Trato respetuoso',
  DIM_08: 'Aporte formativo global',
};

const ESCALA_LIKERT = [1, 2, 3, 4, 5] as const;

interface Cuartiles {
  min: number;
  q1: number;
  med: number;
  q3: number;
  max: number;
}

function calcularCuartiles(valores: number[]): Cuartiles {
  if (!valores || valores.length === 0) {
    return { min: 1, q1: 3, med: 4, q3: 5, max: 5 };
  }
  const ordenados = [...valores].sort((a, b) => a - b);
  const pos = (p: number) => {
    const idx = p * (ordenados.length - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    return ordenados[lo] + (ordenados[hi] - ordenados[lo]) * (idx - lo);
  };
  return {
    min: ordenados[0],
    q1: pos(0.25),
    med: pos(0.5),
    q3: pos(0.75),
    max: ordenados[ordenados.length - 1],
  };
}

function aPorcentajeEscala(val: number): number {
  const acotado = Math.min(5, Math.max(1, val));
  return ((acotado - 1) / 4) * 100;
}

export const DashboardDocente: React.FC<{
  datos: DatosDashboardCurso;
  onSembrarDatos?: () => void;
  sembrando?: boolean;
}> = React.memo(({ datos, onSembrarDatos, sembrando }) => {
  const resumenDimensiones = useMemo(() => {
    if (!datos.dimensiones) return [];
    return Object.entries(datos.dimensiones).map(([dim, info]) => ({
      dim,
      nombre: NOMBRES_DIMENSIONES[dim] || dim,
      info,
      cuartiles: calcularCuartiles(info.valores_boxplot),
    }));
  }, [datos.dimensiones]);

  const medianaGlobal = useMemo(() => {
    const medianas = resumenDimensiones
      .map((item) => item.info.mediana_ponderada)
      .filter((v): v is number => v !== null);
    if (medianas.length === 0) return null;
    const suma = medianas.reduce((acc, v) => acc + v, 0);
    return (suma / medianas.length).toFixed(2);
  }, [resumenDimensiones]);

  if (!datos.publicable || !datos.dimensiones) {
    const minimo = datos.minimo_requerido ?? 5;
    const porcentajeAvance = Math.min(100, Math.round((datos.n_validas / Math.max(1, minimo)) * 100));

    return (
      <section
        aria-label="Estado de publicación del curso"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-8"
      >
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex items-start gap-4">
              <div
                aria-hidden="true"
                className="shrink-0 w-12 h-12 rounded-xl bg-udea-gold/15 border border-udea-gold/40 text-udea-dark flex items-center justify-center"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-udea-primary/10 text-udea-primary">
                    {datos.curso_codigo}
                  </span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                    Semestre {datos.semestre}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-udea-dark tracking-tight">
                  Resultados protegidos por umbral de anonimato
                </h2>
                <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
                  {datos.mensaje ||
                    `Se requieren al menos ${minimo} respuestas válidas (N ≥ ${minimo}) para publicar los resultados agregados del curso.`}
                </p>
              </div>
            </div>

            {onSembrarDatos && (
              <button
                type="button"
                onClick={onSembrarDatos}
                disabled={sembrando}
                className="shrink-0 inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-udea-primary hover:bg-udea-dark disabled:bg-slate-300 text-white font-semibold text-sm shadow-sm transition cursor-pointer"
              >
                {sembrando ? 'Cargando encuestas...' : 'Simular 6 encuestas demo'}
              </button>
            )}
          </div>

          <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4">
              <span className="text-xs font-medium text-slate-500">Encuestas recibidas</span>
              <p className="text-2xl font-bold text-slate-900 mt-1">{datos.n_total}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4">
              <span className="text-xs font-medium text-slate-500">Respuestas válidas (w &gt; 0)</span>
              <p className="text-2xl font-bold text-udea-primary mt-1">
                {datos.n_validas} <span className="text-sm font-normal text-slate-500">/ {minimo}</span>
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Progreso hacia publicación</span>
                <span className="font-semibold text-udea-primary">{porcentajeAvance}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={porcentajeAvance}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progreso hacia el umbral mínimo de respuestas válidas"
                className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden mt-3"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-udea-primary to-udea-lime transition-all duration-300"
                  style={{ width: `${porcentajeAvance}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Reporte consolidado de valoración docente"
      className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6"
    >
      {/* Encabezado y KPIs principales */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-udea-primary/10 text-udea-primary">
                {datos.curso_codigo}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                Semestre {datos.semestre}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-udea-lime/15 text-udea-dark">
                <span className="w-1.5 h-1.5 rounded-full bg-udea-lime" aria-hidden="true" />
                Umbral N ≥ 5 cumplido
              </span>
            </div>
            <h2 className="text-2xl font-bold text-udea-dark tracking-tight">
              Reporte Consolidado de Valoración Docente
            </h2>
            <p className="text-sm text-slate-500">
              Agregación robusta por mediana ponderada según calidad de respuesta (Instrumento v0.2). Sin rankings punitivos.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4 shrink-0">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                Válidas
              </span>
              <div className="mt-1 flex items-baseline gap-1">
                <strong className="text-2xl font-bold text-udea-primary">{datos.n_validas}</strong>
                <span className="text-xs text-slate-500">/ {datos.n_total}</span>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
                Aislado (w=0)
              </span>
              <div className="mt-1">
                <strong className="text-2xl font-bold text-udea-dark">
                  {datos.porcentaje_aislados ?? 0}%
                </strong>
              </div>
            </div>

            <div className="rounded-xl bg-udea-primary/5 border border-udea-primary/20 px-4 py-3">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-udea-primary block">
                Mediana prom.
              </span>
              <div className="mt-1 flex items-baseline gap-1">
                <strong className="text-2xl font-bold text-udea-dark">{medianaGlobal ?? 'N/A'}</strong>
                <span className="text-xs text-slate-500">/ 5</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tarjetas de las 8 dimensiones */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {resumenDimensiones.map(({ dim, nombre, info }) => {
          const score = info.mediana_ponderada;
          const porcentajeBarra = score !== null ? Math.round((score / 5) * 100) : 0;

          return (
            <article
              key={dim}
              className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md hover:border-udea-lime/60 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold tracking-wide text-udea-primary bg-udea-primary/10 px-2.5 py-0.5 rounded-lg">
                    {dim}
                  </span>
                  <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    N = {info.n_respuestas_dim}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-slate-800 mt-3 leading-snug">
                  {nombre}
                </h3>

                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold text-udea-dark tracking-tight">
                    {score !== null ? score.toFixed(1) : 'N/A'}
                  </span>
                  <span className="text-xs font-medium text-slate-500">/ 5 · Mediana pond.</span>
                </div>

                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-3">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-udea-primary to-udea-lime transition-all duration-300"
                    style={{ width: `${porcentajeBarra}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Media cruda (ref.)</span>
                <strong className="font-semibold text-slate-700">
                  {info.media_cruda_secundaria !== null ? info.media_cruda_secundaria.toFixed(2) : 'N/A'}
                </strong>
              </div>
            </article>
          );
        })}
      </div>

      {/* Boxplots nativos y distribución de frecuencias */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-bold text-udea-dark tracking-tight">
              Distribución por Dimensión — Boxplots y Frecuencias
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Escala de frecuencia de 1 a 5 excluyendo envíos aislados (w = 0).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3 rounded-sm bg-udea-primary/85 border border-udea-dark inline-block" aria-hidden="true" />
              Rango Q1–Q3
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-3.5 rounded-full bg-udea-gold inline-block" aria-hidden="true" />
              Mediana ponderada (w)
            </span>
          </div>
        </div>

        <div className="divide-y divide-slate-100 mt-2">
          {resumenDimensiones.map(({ dim, nombre, info, cuartiles }) => {
            const mediana = info.mediana_ponderada ?? cuartiles.med;

            return (
              <div
                key={dim}
                className="grid grid-cols-1 md:grid-cols-12 items-center gap-4 py-4"
              >
                <div className="md:col-span-3">
                  <span className="text-xs font-bold text-udea-primary block">{dim}</span>
                  <span className="text-sm font-medium text-slate-700">{nombre}</span>
                </div>

                {/* Boxplot horizontal accesible */}
                <div
                  role="img"
                  aria-label={`${dim} ${nombre}: mínimo ${cuartiles.min}, Q1 ${cuartiles.q1.toFixed(1)}, mediana ponderada ${mediana.toFixed(1)}, Q3 ${cuartiles.q3.toFixed(1)}, máximo ${cuartiles.max}`}
                  className="md:col-span-6 relative h-10 bg-slate-50 rounded-xl border border-slate-200/80 px-3 flex items-center"
                >
                  <div className="relative w-full h-full flex items-center">
                    {ESCALA_LIKERT.map((esc) => (
                      <div
                        key={esc}
                        style={{ left: `${aPorcentajeEscala(esc)}%` }}
                        className="absolute top-1 bottom-1 border-l border-dashed border-slate-300/90 text-[10px] text-slate-400 pl-1 select-none"
                      >
                        {esc}
                      </div>
                    ))}

                    {/* Bigote min a max */}
                    <div
                      style={{
                        left: `${aPorcentajeEscala(cuartiles.min)}%`,
                        width: `${Math.max(2, aPorcentajeEscala(cuartiles.max) - aPorcentajeEscala(cuartiles.min))}%`,
                      }}
                      className="absolute h-0.5 bg-udea-dark/70 rounded-full"
                    />

                    {/* Caja Q1 a Q3 */}
                    <div
                      style={{
                        left: `${aPorcentajeEscala(cuartiles.q1)}%`,
                        width: `${Math.max(4, aPorcentajeEscala(cuartiles.q3) - aPorcentajeEscala(cuartiles.q1))}%`,
                      }}
                      className="absolute h-5 bg-udea-primary/85 border border-udea-dark/80 rounded-md shadow-xs"
                    />

                    {/* Marcador de mediana ponderada */}
                    <div
                      style={{ left: `${aPorcentajeEscala(mediana)}%` }}
                      className="absolute h-7 w-1.5 bg-udea-gold rounded-full -ml-0.5 shadow-sm ring-1 ring-udea-dark/20"
                      title={`Mediana ponderada: ${mediana.toFixed(2)}`}
                    />
                  </div>
                </div>

                {/* Frecuencias 1 a 5 */}
                <div className="md:col-span-3 flex flex-wrap md:justify-end gap-1.5 text-xs">
                  {ESCALA_LIKERT.map((esc) => {
                    const count = info.frecuencias_1_a_5[String(esc)] || 0;
                    return (
                      <span
                        key={esc}
                        className={`px-2 py-0.5 rounded-lg border font-medium transition ${
                          count > 0
                            ? 'bg-udea-primary text-white border-udea-primary'
                            : 'bg-slate-50 text-slate-400 border-slate-200'
                        }`}
                        title={`Calificación ${esc}: ${count} ${count === 1 ? 'respuesta' : 'respuestas'}`}
                      >
                        {esc}:{count}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
});

DashboardDocente.displayName = 'DashboardDocente';
