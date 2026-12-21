"use client";

import { useEffect, useRef, useState } from "react";
import type { Lot } from "@/lib/lots";
import type { ModelViewerElement } from "@/types/model-viewer";

interface ArWallViewerProps {
  lot: Lot;
}

/**
 * Pure 3D stage: the exact-scale framed .glb model, rotatable with camera-controls.
 * No AR handoff, no Quick Look, no .usdz — the live camera session lives in CameraArViewer.
 * No captions, no floating buttons — the single action lives in the viewer dock.
 */
export function ArWallViewer({ lot }: ArWallViewerProps) {
  const viewerRef = useRef<ModelViewerElement | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);

  const glbUrl = `/ar/${lot.id}.glb`;

  // Load @google/model-viewer strictly on the client
  useEffect(() => {
    let cancelled = false;
    import("@google/model-viewer").then(() => {
      if (!cancelled) setEngineReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setModelLoaded(false);
  }, [lot.id]);

  useEffect(() => {
    if (!engineReady) return;
    const el = viewerRef.current;
    if (!el) return;
    const syncState = () => {
      if (el.loaded) setModelLoaded(true);
    };
    syncState();
    el.addEventListener("load", syncState);
    return () => {
      el.removeEventListener("load", syncState);
    };
  }, [engineReady, lot.id]);

  return (
    <div className="vw-ar-wrap" onClick={(e) => e.stopPropagation()}>
      <div className="vw-ar-stage">
        {engineReady && (
          <model-viewer
            ref={viewerRef}
            className="vw-ar-model"
            src={glbUrl}
            alt={`${lot.title} framed print in 3D`}
            camera-controls=""
            touch-action="pan-y"
            shadow-intensity="0.8"
            exposure="1.05"
            camera-orbit="0deg 90deg auto"
            interaction-prompt="none"
          />
        )}

        {!modelLoaded && <div className="vw-ar-loading" aria-hidden="true" />}
      </div>
    </div>
  );
}
