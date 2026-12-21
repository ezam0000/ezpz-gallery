"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import QRCode from "qrcode";
import type { Lot } from "@/lib/lots";
import type { ModelViewerElement } from "@/types/model-viewer";

export type ArLaunchMode = "quicklook" | "modelviewer" | "desktop";

export interface ArWallViewerHandle {
  /** Android / WebXR / Scene Viewer: hand off to the native AR session. */
  activateAR: () => void;
}

interface ArWallViewerProps {
  lot: Lot;
  /** Reports which launch path the single dock button should use. */
  onLaunchMode?: (mode: ArLaunchMode) => void;
  /** Desktop only: show the clean inline QR handoff instead of the 3D model. */
  qrOpen?: boolean;
}

const SITE_ORIGIN = "https://ezpz-gallery.vercel.app";

/**
 * Pure 3D stage: the exact-scale framed model (or, on desktop, the QR handoff).
 * No captions, no floating buttons — the single action lives in the viewer dock.
 */
export const ArWallViewer = forwardRef<ArWallViewerHandle, ArWallViewerProps>(
  function ArWallViewer({ lot, onLaunchMode, qrOpen = false }, ref) {
    const viewerRef = useRef<ModelViewerElement | null>(null);
    const [engineReady, setEngineReady] = useState(false);
    const [modelLoaded, setModelLoaded] = useState(false);
    const [canActivateAR, setCanActivateAR] = useState(false);
    const [isIos, setIsIos] = useState(false);
    const [qrSvg, setQrSvg] = useState<string>("");

    const lotPad = String(lot.lot).padStart(2, "0");
    const glbUrl = `/ar/${lot.id}.glb`;
    const usdzUrl = `/ar/${lot.id}.usdz#allowsContentScaling=0`;
    const deepLinkUrl = `${SITE_ORIGIN}/?lot=${lotPad}&view=ar`;

    useImperativeHandle(ref, () => ({
      activateAR: () => {
        void viewerRef.current?.activateAR?.();
      },
    }));

    // Load @google/model-viewer strictly on the client
    useEffect(() => {
      let cancelled = false;
      import("@google/model-viewer").then(() => {
        if (!cancelled) setEngineReady(true);
      });
      const ua = navigator.userAgent || "";
      const ios =
        /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      setIsIos(ios);
      return () => {
        cancelled = true;
      };
    }, []);

    useEffect(() => {
      setModelLoaded(false);
    }, [lot.id]);

    // Listen for model load & AR capability
    useEffect(() => {
      if (!engineReady) return;
      const el = viewerRef.current;
      if (!el) return;
      const syncState = () => {
        if (el.loaded) setModelLoaded(true);
        setCanActivateAR(Boolean(el.canActivateAR));
      };
      syncState();
      el.addEventListener("load", syncState);
      return () => {
        el.removeEventListener("load", syncState);
      };
    }, [engineReady, lot.id]);

    // Report launch path to the dock
    useEffect(() => {
      if (!onLaunchMode) return;
      const mode: ArLaunchMode = canActivateAR
        ? "modelviewer"
        : isIos
          ? "quicklook"
          : "desktop";
      onLaunchMode(mode);
    }, [canActivateAR, isIos, onLaunchMode]);

    // Inline pure-SVG QR code for desktop handoff
    useEffect(() => {
      let cancelled = false;
      QRCode.toString(deepLinkUrl, {
        type: "svg",
        margin: 1,
        width: 220,
        color: { dark: "#131312", light: "#0000" },
      })
        .then((svg) => {
          if (!cancelled) setQrSvg(svg);
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, [deepLinkUrl]);

    return (
      <div className="vw-ar-wrap" onClick={(e) => e.stopPropagation()}>
        <div className="vw-ar-stage">
          {engineReady && (
            <model-viewer
              ref={viewerRef}
              className="vw-ar-model"
              src={glbUrl}
              ios-src={usdzUrl}
              alt={`${lot.title} framed print in 3D`}
              ar=""
              ar-modes="webxr scene-viewer quick-look"
              ar-placement="wall"
              ar-scale="fixed"
              camera-controls=""
              touch-action="pan-y"
              shadow-intensity="0.8"
              exposure="1.05"
              camera-orbit="0deg 90deg auto"
              interaction-prompt="none"
            >
              {/* Suppress model-viewer's own AR button; the dock owns the single action. */}
              <span slot="ar-button" hidden aria-hidden="true" />
            </model-viewer>
          )}

          {!modelLoaded && !qrOpen && (
            <div className="vw-ar-loading" aria-hidden="true" />
          )}

          {qrOpen && (
            <div
              className="vw-ar-qr"
              role="img"
              aria-label={`QR code for ${lot.title} AR`}
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          )}
        </div>
      </div>
    );
  },
);
