import { useEffect, useRef, useState } from 'react';
import { FallbackUniverse2DController } from '../scene/fallbackUniverse2d';
import { UniverseSceneController } from '../scene/universeScene';
import type {
  AudioAnalysisData,
  CameraViewId,
  CosmicPaletteId,
} from '../types/universe';

interface UniverseSceneHandle {
  setPalette(id: CosmicPaletteId): void;
  setCameraView(view: CameraViewId, immediate?: boolean): void;
  focusPlanet(index: number, immediate?: boolean): void;
  dispose(): void;
}

interface UniverseViewportProps {
  paletteId: CosmicPaletteId;
  cameraView: CameraViewId;
  planetFocusIndex: number;
  sampleAudio: (delta: number) => AudioAnalysisData;
  onDropFiles: (files: FileList) => void;
  onPlanetSelected: (index: number) => void;
}

export function UniverseViewport({
  paletteId,
  cameraView,
  planetFocusIndex,
  sampleAudio,
  onDropFiles,
  onPlanetSelected,
}: UniverseViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<UniverseSceneHandle | null>(null);
  const sampleAudioRef = useRef(sampleAudio);
  sampleAudioRef.current = sampleAudio;
  const onPlanetSelectedRef = useRef(onPlanetSelected);
  onPlanetSelectedRef.current = onPlanetSelected;

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let controller: UniverseSceneHandle | null = null;
    const acquired = UniverseSceneController.acquireWebGLContext();

    if (acquired) {
      try {
        controller = new UniverseSceneController(
          container,
          (delta) => sampleAudioRef.current(delta),
          paletteId,
          cameraView,
          (lost) => setContextLost(lost),
          (idx) => onPlanetSelectedRef.current(idx),
          acquired,
        );
      } catch {
        controller = null;
      }
    }

    if (!controller) {
      controller = new FallbackUniverse2DController(
        container,
        (delta) => sampleAudioRef.current(delta),
        paletteId,
        cameraView,
        (idx) => onPlanetSelectedRef.current(idx),
      );
    }

    controllerRef.current = controller;

    return () => {
      controller?.dispose();
      controllerRef.current = null;
    };
    // Mount cosmic scene once; subsequent updates flow through controller methods
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.setPalette(paletteId);
  }, [paletteId]);

  useEffect(() => {
    if (cameraView === 'planet') {
      controllerRef.current?.focusPlanet(planetFocusIndex, false);
    } else {
      controllerRef.current?.setCameraView(cameraView, false);
    }
  }, [cameraView, planetFocusIndex]);

  return (
    <div
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#04060f]"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingFile) setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDraggingFile(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        if (e.dataTransfer?.files?.length) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interaktiv 3D koinot sahnasi"
      />

      {isDraggingFile && (
        <div className="pointer-events-none fixed inset-6 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-white/45 bg-[#070b17]/80">
          <div className="text-center px-6 py-4">
            <p className="font-display text-2xl font-semibold text-white">
              Qo&apos;shiq faylini shu yerga tashlang
            </p>
            <p className="mt-1 text-sm text-slate-300">
              MP3, WAV, FLAC, OGG yoki M4A audio fayllari qo&apos;llab-quvvatlanadi
            </p>
          </div>
        </div>
      )}

      {contextLost && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-[#05070e]/92 px-6 text-center">
          <div className="max-w-md rounded-2xl border border-white/15 bg-[#0c1020] p-6">
            <h2 className="font-display text-xl font-semibold text-white">
              Grafik sahna vaqtincha to&apos;xtadi
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Brauzer grafik konteksti qayta tiklanmoqda. Sahifani yangilash orqali davom etishingiz mumkin.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex h-9 items-center justify-center rounded-xl bg-white px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200 cursor-pointer"
            >
              Yangilash / Reload
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
