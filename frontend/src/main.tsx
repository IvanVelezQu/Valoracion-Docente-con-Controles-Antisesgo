import React, { useCallback, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import type { Session } from '@supabase/supabase-js';
import './index.css';
import {
  supabase,
  supabaseConfigurado,
  iniciarSesionGoogleUdea,
  cerrarSesion,
} from './lib/supabase';
import { DashboardDocente, DatosDashboardCurso } from './components/DashboardDocente';
import { FormularioEncuesta } from './components/FormularioEncuesta';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const CURSO_DEFAULT = 'ING-SIS-2026';
const SEMESTRE_DEFAULT = '2026-2';

function generarTokenCegado(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `token_anonimo_udea_v02_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  const sufijo = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  return `token_anonimo_udea_v02_${sufijo}`;
}

const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [cargandoSesion, setCargandoSesion] = useState<boolean>(true);
  const [vista, setVista] = useState<'dashboard' | 'encuesta'>('dashboard');
  const [datos, setDatos] = useState<DatosDashboardCurso | null>(null);
  const [cargandoDashboard, setCargandoDashboard] = useState<boolean>(true);
  const [solicitandoToken, setSolicitandoToken] = useState<boolean>(false);
  const [iniciandoSesion, setIniciandoSesion] = useState<boolean>(false);
  const [errorApi, setErrorApi] = useState<string>('');
  const [credencial, setCredencial] = useState<{ token: string; firma: string } | null>(null);

  useEffect(() => {
    let activo = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (activo) {
          setSession(data.session);
          setCargandoSesion(false);
        }
      })
      .catch(() => {
        if (activo) setCargandoSesion(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nuevaSesion) => {
      setSession(nuevaSesion);
      if (!nuevaSesion) {
        setCredencial(null);
      }
    });

    return () => {
      activo = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const cargarDashboard = useCallback(async () => {
    setCargandoDashboard(true);
    try {
      setErrorApi('');
      const res = await fetch(`${API_BASE}/api/v1/dashboard/curso/${CURSO_DEFAULT}`);
      if (!res.ok) {
        throw new Error('Error al consultar el dashboard del curso.');
      }
      const payload: DatosDashboardCurso = await res.json();
      setDatos(payload);
    } catch {
      setErrorApi(`No se pudo conectar con la API en ${API_BASE}. Verifica que el backend esté en ejecución.`);
    } finally {
      setCargandoDashboard(false);
    }
  }, []);

  useEffect(() => {
    if (vista === 'dashboard') {
      cargarDashboard();
    }
  }, [vista, cargarDashboard]);

  const solicitarTokenYabrirEncuesta = useCallback(async () => {
    if (!session?.access_token) {
      setErrorApi('Debes iniciar sesión con tu correo @udea.edu.co antes de diligenciar la encuesta.');
      return;
    }

    if (credencial) {
      setErrorApi('');
      setVista('encuesta');
      return;
    }

    setSolicitandoToken(true);
    try {
      setErrorApi('');
      const tok = generarTokenCegado();

      const res = await fetch(`${API_BASE}/api/v1/auth/solicitar-token-ciego`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          correo_institucional: session.user.email,
          curso_codigo: CURSO_DEFAULT,
          semestre: SEMESTRE_DEFAULT,
          token_cegado: tok,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'No se pudo emitir el token anónimo.');
      }

      setCredencial({ token: tok, firma: data.firma_ciega });
      setVista('encuesta');
    } catch (err: unknown) {
      setErrorApi(err instanceof Error ? err.message : 'Error al solicitar el token ciego al servidor.');
    } finally {
      setSolicitandoToken(false);
    }
  }, [credencial, session]);

  const manejarLogin = useCallback(async () => {
    setIniciandoSesion(true);
    try {
      setErrorApi('');
      await iniciarSesionGoogleUdea();
    } catch (err: unknown) {
      setErrorApi(
        'Error al iniciar sesión con Google: ' +
          (err instanceof Error ? err.message : String(err))
      );
      setIniciandoSesion(false);
    }
  }, []);

  const manejarLogout = useCallback(async () => {
    try {
      await cerrarSesion();
      setCredencial(null);
      setVista('dashboard');
    } catch (err: unknown) {
      setErrorApi(err instanceof Error ? err.message : 'No se pudo cerrar la sesión.');
    }
  }, []);

  const manejarVolverDashboard = useCallback(() => {
    setVista('dashboard');
  }, []);

  const manejarEncuestaEnviada = useCallback(() => {
    setCredencial(null);
  }, []);

  const correoUsuario = session?.user?.email ?? null;
  const inicialUsuario = correoUsuario ? correoUsuario.charAt(0).toUpperCase() : '?';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* Barra superior fija */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Identidad sobria del sistema */}
          <div className="flex items-center gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="w-9 h-9 rounded-xl bg-udea-primary text-white flex items-center justify-center shadow-sm shrink-0"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-udea-dark tracking-tight text-sm sm:text-base truncate">
                Valoración Docente
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-udea-primary/10 text-udea-primary shrink-0">
                v0.2
              </span>
            </div>
          </div>

          {/* Navegación por pestañas tipo píldora (desktop) */}
          <nav
            role="tablist"
            aria-label="Secciones principales"
            className="hidden md:flex items-center bg-slate-100 p-1 rounded-full border border-slate-200/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={vista === 'dashboard'}
              onClick={manejarVolverDashboard}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                vista === 'dashboard'
                  ? 'bg-white text-udea-primary shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dashboard Docente
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={vista === 'encuesta'}
              disabled={solicitandoToken}
              onClick={solicitarTokenYabrirEncuesta}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer disabled:opacity-60 ${
                vista === 'encuesta'
                  ? 'bg-white text-udea-primary shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {solicitandoToken ? 'Emitiendo token...' : 'Encuesta (21 ítems)'}
            </button>
          </nav>

          {/* Estado de sesión */}
          <div className="flex items-center gap-2 shrink-0">
            {cargandoSesion ? (
              <div className="h-9 w-32 rounded-full bg-slate-100 animate-pulse" aria-hidden="true" />
            ) : session ? (
              <div className="flex items-center gap-2">
                <div
                  className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-slate-100 border border-slate-200/80 text-xs font-medium text-slate-700 max-w-[180px] sm:max-w-[240px]"
                  title={correoUsuario ?? undefined}
                >
                  <span className="w-6 h-6 rounded-full bg-udea-primary text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                    {inicialUsuario}
                  </span>
                  <span className="truncate">{correoUsuario}</span>
                </div>
                <button
                  type="button"
                  onClick={manejarLogout}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition cursor-pointer"
                >
                  Salir
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={manejarLogin}
                disabled={iniciandoSesion || !supabaseConfigurado}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-udea-primary hover:bg-udea-dark disabled:bg-slate-300 text-white font-semibold text-xs shadow-sm transition cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                  />
                </svg>
                <span>{iniciandoSesion ? 'Redirigiendo...' : 'Ingresar @udea.edu.co'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Pestañas en móvil */}
        <div className="md:hidden px-4 pb-3">
          <div
            role="tablist"
            aria-label="Secciones principales móvil"
            className="grid grid-cols-2 bg-slate-100 p-1 rounded-full border border-slate-200/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={vista === 'dashboard'}
              onClick={manejarVolverDashboard}
              className={`py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                vista === 'dashboard'
                  ? 'bg-white text-udea-primary shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              Dashboard Docente
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={vista === 'encuesta'}
              disabled={solicitandoToken}
              onClick={solicitarTokenYabrirEncuesta}
              className={`py-1.5 rounded-full text-xs font-semibold transition cursor-pointer disabled:opacity-60 ${
                vista === 'encuesta'
                  ? 'bg-white text-udea-primary shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              {solicitandoToken ? 'Emitiendo...' : 'Encuesta (21 ítems)'}
            </button>
          </div>
        </div>
      </header>

      {/* Banner hero compacto */}
      <section className="bg-gradient-to-br from-udea-dark via-udea-primary to-udea-nav text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-udea-lightlime">
              <span className="w-1.5 h-1.5 rounded-full bg-udea-gold" aria-hidden="true" />
              <span>Instrumento v0.2 · Controles Antisesgo · {SEMESTRE_DEFAULT}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Valoración Docente con Controles Antisesgo
            </h1>
            <p className="text-sm text-white/80 leading-relaxed">
              Firma ciega criptográfica, separación física entre identidad y respuestas, y ponderación psicométrica robusta.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={solicitarTokenYabrirEncuesta}
              disabled={solicitandoToken}
              className="px-5 py-2.5 rounded-xl bg-udea-gold hover:brightness-95 disabled:opacity-60 text-udea-dark font-bold text-sm shadow-sm transition cursor-pointer"
            >
              {solicitandoToken ? 'Preparando encuesta...' : 'Diligenciar encuesta'}
            </button>
            <button
              type="button"
              onClick={vista === 'dashboard' ? cargarDashboard : manejarVolverDashboard}
              className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm transition cursor-pointer"
            >
              {vista === 'dashboard' ? 'Actualizar reporte' : 'Consultar dashboard'}
            </button>
          </div>
        </div>
      </section>

      {/* Alerta global */}
      {errorApi && (
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-6">
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3.5 text-sm text-red-900 flex items-center justify-between gap-4 shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <svg className="w-5 h-5 text-red-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>{errorApi}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorApi('')}
              aria-label="Cerrar mensaje de error"
              className="shrink-0 px-3 py-1 rounded-lg bg-red-100 hover:bg-red-200 text-red-800 text-xs font-semibold transition cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Contenido principal */}
      <main className="flex-1 pb-12">
        {vista === 'dashboard' && cargandoDashboard && !datos && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6" aria-busy="true">
            <div className="h-32 bg-white rounded-2xl border border-slate-200/80 animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-40 bg-white rounded-2xl border border-slate-200/80 animate-pulse" />
              ))}
            </div>
          </div>
        )}

        {vista === 'dashboard' && datos && <DashboardDocente datos={datos} />}

        {vista === 'dashboard' && !cargandoDashboard && !datos && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-8 text-center space-y-4">
              <p className="text-sm text-slate-600">
                No hay datos disponibles del reporte en este momento.
              </p>
              <button
                type="button"
                onClick={cargarDashboard}
                className="px-5 py-2.5 rounded-xl bg-udea-primary hover:bg-udea-dark text-white text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                Reintentar conexión
              </button>
            </div>
          </section>
        )}

        {vista === 'encuesta' && credencial && (
          <FormularioEncuesta
            apiUrl={API_BASE}
            cursoCodigo={CURSO_DEFAULT}
            firmaToken={credencial.firma}
            tokenAnonimo={credencial.token}
            onEncuestaEnviada={manejarEncuestaEnviada}
            onVolverDashboard={manejarVolverDashboard}
          />
        )}
      </main>

      {/* Pie de página sobrio */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Valoración Docente v0.2 · Controles Antisesgo</span>
          <span>Anonimato criptográfico (RFC 9474) · Publicación condicionada a N ≥ 5</span>
        </div>
      </footer>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
