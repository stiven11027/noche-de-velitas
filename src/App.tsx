import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CandleColorId,
  CandleData,
  CandleShape,
  ScenePhase,
} from './types/candle';
import { VelitasStage3D } from './components/VelitasStage3D';
import { PersonalizationModal } from './components/PersonalizationModal';
import { soundEngine } from './utils/sound';
import { Flame, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';

const LOCAL_STORAGE_KEY = 'noche_velitas_candles_v1';
const USER_SESSION_KEY = 'noche_velitas_user_session_v1';

function getUserSession(): string {
  const existing = localStorage.getItem(USER_SESSION_KEY);
  if (existing) return existing;
  const created = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  localStorage.setItem(USER_SESSION_KEY, created);
  return created;
}

async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('x-user-id', getUserSession());
  const response = await fetch(input, { ...init, headers });
  const serverSession = response.headers.get('x-user-id');
  if (serverSession) localStorage.setItem(USER_SESSION_KEY, serverSession);
  return response;
}

interface SelectedCandleInfo {
  id: string;
  name: string;
  wish: string;
  shape: CandleShape;
  color: CandleColorId;
  isMine: boolean;
  isLit: boolean;
}

export default function App() {
  const [candles, setCandles] = useState<CandleData[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [scenePhase, setScenePhase] = useState<ScenePhase>('path');
  const [lightingProgress, setLightingProgress] = useState<number>(-1);
  const [isCameraTouring, setIsCameraTouring] = useState(false);
  const [selectedCandleInfo, setSelectedCandleInfo] = useState<SelectedCandleInfo | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [isPersonalizeModalOpen, setIsPersonalizeModalOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const lightingRafRef = useRef<number | null>(null);
  const autoTreeTimerRef = useRef<number | null>(null);
  const elevateTreeRef = useRef<() => void>(() => {});
  const hasOpenedInitialModalRef = useRef(false);

  const clearLightingWave = () => {
    if (lightingRafRef.current !== null) {
      cancelAnimationFrame(lightingRafRef.current);
      lightingRafRef.current = null;
    }
    if (autoTreeTimerRef.current !== null) {
      clearTimeout(autoTreeTimerRef.current);
      autoTreeTimerRef.current = null;
    }
  };

  useEffect(() => {
    let active = true;
    async function loadCandles() {
      try {
        const res = await apiFetch('/api/candles');
        if (!res.ok) throw new Error('Error al cargar velas');
        const data: CandleData[] = await res.json();
        if (active) {
          setCandles(data);
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
        }
      } catch {
        const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (cached && active) {
          try {
            const parsed: CandleData[] = JSON.parse(cached);
            setCandles(parsed);
          } catch {
            setErrorBanner('No se pudo conectar con el servidor de velitas.');
          }
        } else if (active) {
          setErrorBanner('No se pudo conectar con el servidor de velitas.');
        }
      } finally {
        if (active) {
          setLoading(false);
          if (!hasOpenedInitialModalRef.current) {
            hasOpenedInitialModalRef.current = true;
            setIsPersonalizeModalOpen(true);
          }
        }
      }
    }
    loadCandles();
    return () => {
      active = false;
      clearLightingWave();
    };
  }, []);

  useEffect(() => {
    const tryStart = async () => {
      const started = await soundEngine.startBackgroundMusic();
      if (started) {
        window.removeEventListener('pointerdown', onGesture, true);
        window.removeEventListener('keydown', onGesture, true);
      }
    };
    const onGesture = () => {
      void tryStart();
    };
    void tryStart();
    window.addEventListener('pointerdown', onGesture, true);
    window.addEventListener('keydown', onGesture, true);
    return () => {
      window.removeEventListener('pointerdown', onGesture, true);
      window.removeEventListener('keydown', onGesture, true);
    };
  }, []);

  const syncLocal = (next: CandleData[]) => {
    setCandles(next);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    soundEngine.setEnabled(next);
  };

  const startLightingAnimation = useCallback(
    async (overrideCandles?: CandleData[]) => {
      clearLightingWave();
      setIsCameraTouring(false);
      setSelectedCandleInfo(null);
      const source = overrideCandles ?? candles;
      if (source.length === 0) return;

      // Reset lights to begin the 1,000-candle wave cleanly from the horizon
      const resetState = source.map((c) => ({ ...c, isLit: false }));
      syncLocal(resetState);
      setScenePhase('lighting');
      setLightingProgress(0);

      void apiFetch('/api/candles/reset-lights', { method: 'POST' }).catch(() => {});

      const durationMs = 4750;
      const startTime = performance.now();

      const stepWave = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        setLightingProgress(progress);

        if (progress < 1) {
          lightingRafRef.current = requestAnimationFrame(stepWave);
        } else {
          lightingRafRef.current = null;
          setLightingProgress(-1);

          // Ignite the grand center Hero Candle at the climax of the wave
          soundEngine.playSparkIgnite(999, true);

          setScenePhase('path');
          void apiFetch('/api/candles/light-all', { method: 'POST' })
            .then((r) => r.json())
            .then((updated) => {
              if (Array.isArray(updated)) syncLocal(updated);
            })
            .catch(() => {
              setCandles((prev) => prev.map((c) => ({ ...c, isLit: true })));
            });

          // Automatically rise into the 3D Christmas tree immediately after arriving at the center candle
          autoTreeTimerRef.current = window.setTimeout(() => {
            autoTreeTimerRef.current = null;
            elevateTreeRef.current();
          }, 300);
        }
      };

      lightingRafRef.current = requestAnimationFrame(stepWave);
    },
    [candles]
  );

  const handleElevateTree = useCallback(async () => {
    clearLightingWave();
    setIsCameraTouring(false);
    setLightingProgress(-1);
    soundEngine.playTreeRise();

    const litAll = candles.map((c) => ({ ...c, isLit: true }));
    syncLocal(litAll);
    setScenePhase('tree');

    try {
      const res = await apiFetch('/api/candles/light-all', { method: 'POST' });
      if (res.ok) {
        const updated = await res.json();
        syncLocal(updated);
      }
    } catch {
      // Local state already updated
    }
  }, [candles]);

  elevateTreeRef.current = handleElevateTree;

  const handleStopCameraTour = useCallback(() => {
    setIsCameraTouring(false);
  }, []);

  const handleToggleCandleLight = useCallback(
    async (id: string) => {
      const target = candles.find((c) => c.id === id);
      if (!target) return;
      const nextLit = !target.isLit;
      if (nextLit) {
        soundEngine.playSparkIgnite(target.pathOrder, target.isMine);
      }
      const optimistic = candles.map((c) =>
        c.id === id ? { ...c, isLit: nextLit } : c
      );
      syncLocal(optimistic);

      try {
        const res = await apiFetch(`/api/candles/${id}/light`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isLit: nextLit }),
        });
        if (res.ok) {
          const updated = await res.json();
          syncLocal(updated);
        }
      } catch {
        // Optimistic update remains
      }
    },
    [candles]
  );

  const handleToggleHeroLight = useCallback(() => {
    const hero = candles.find((c) => c.isMine) ?? candles[candles.length - 1];
    if (hero) {
      void handleToggleCandleLight(hero.id);
    }
  }, [candles, handleToggleCandleLight]);

  const handleSaveCandle = async (payload: {
    name: string;
    wish: string;
    shape: CandleData['shape'];
    color: CandleData['color'];
    isMine: boolean;
  }) => {
    setIsSaving(true);
    setErrorBanner(null);
    void soundEngine.startBackgroundMusic();
    try {
      const res = await apiFetch('/api/candles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'No se pudo guardar la vela.');
      }
      const updated: CandleData[] = await res.json();
      syncLocal(updated);
      setIsPersonalizeModalOpen(false);
      await startLightingAnimation(updated);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Error al guardar la vela.');
    } finally {
      setIsSaving(false);
    }
  };

  const myCandle = candles.find((c) => c.isMine);

  return (
    <div className="h-[100dvh] flex flex-col bg-[#060A14] text-slate-100 overflow-hidden">
      <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 border-b border-white/[.08] bg-[#090D16] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="grid place-items-center h-8 w-8 rounded-lg bg-amber-400 text-[#17110a] shrink-0">
            <Flame className="w-4 h-4" strokeWidth={1.8} />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="font-display text-base sm:text-lg font-medium text-[#F4E9D0] truncate">Noche de Velitas</p>
            <p className="text-[10px] sm:text-[11px] text-slate-500">Camino de Luz</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundOn ? 'Silenciar canción navideña' : 'Activar canción navideña'}
            className="inline-flex items-center gap-2 justify-center h-9 px-2.5 text-slate-300 bg-[#11141c] border border-white/[.10] rounded-lg hover:text-white hover:bg-[#171c27] transition-colors"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            <span className="hidden sm:inline text-[11px]">{soundOn ? 'Sonido' : 'Silencio'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPersonalizeModalOpen(true)}
            className="inline-flex items-center gap-2 h-9 px-3 text-[11px] sm:text-xs font-medium text-[#17110a] bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            <span>Diseñar mi vela</span>
          </button>
        </div>
      </header>

      {errorBanner && (
        <div className="mx-4 mt-3 px-4 py-2.5 text-xs text-rose-200 bg-rose-950/70 border border-rose-500/30 rounded-lg flex items-center justify-between shrink-0">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-rose-300 hover:text-white font-medium"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Full-Viewport 3D Interactive Stage */}
      <main id="escenario" className="flex-1 min-h-0 flex flex-col">
        {loading ? (
          <div className="flex-1 bg-[#060A14] flex items-center justify-center text-sm text-slate-400">
            Preparando escena 3D con 1,000 velitas...
          </div>
        ) : (
          <VelitasStage3D
            candles={candles}
            scenePhase={scenePhase}
            lightingProgress={lightingProgress}
            isCameraTouring={isCameraTouring}
            selectedCandleInfo={selectedCandleInfo}
            onSelectCandleInfo={setSelectedCandleInfo}
            onToggleHeroLight={handleToggleHeroLight}
            onElevateTree={handleElevateTree}
            onStopCameraTour={handleStopCameraTour}
          />
        )}
      </main>

      {/* Personalization modal */}
      <PersonalizationModal
        isOpen={isPersonalizeModalOpen}
        onClose={() => setIsPersonalizeModalOpen(false)}
        initialName={myCandle?.name ?? 'Stiven'}
        initialWish={myCandle?.wish ?? 'Que tu luz nunca se apague.'}
        initialShape={myCandle?.shape ?? 'classic'}
        initialColor={myCandle?.color ?? 'ivory'}
        isSaving={isSaving}
        onSaveCandle={handleSaveCandle}
      />
    </div>
  );
}
