"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import type { Lot } from "@/lib/lots";
import type { ModelViewerElement } from "@/types/model-viewer";

interface ArWallViewerProps {
  lot: Lot;
  widthIn: number;
  heightIn: number;
}

const SITE_ORIGIN = "https://ezpz-gallery.vercel.app";

export function ArWallViewer({ lot, widthIn, heightIn }: ArWallViewerProps) {
  const viewerRef = useRef<ModelViewerElement | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [canActivateAR, setCanActivateAR] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrSvg, setQrSvg] = useState<string>("");

  const lotPad = String(lot.lot).padStart(2, "0");
  const glbUrl = `/ar/${lot.id}.glb`;
  const usdzUrl = `/ar/${lot.id}.usdz#allowsContentScaling=0`;
  const deepLinkUrl = `${SITE_ORIGIN}/?lot=${lotPad}&view=ar`;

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

  // Reset loaded state & QR popover when switching lots
  useEffect(() => {
    setModelLoaded(false);
    setQrOpen(false);
  }, [lot.id]);

  // Listen for model-viewer load & AR capability
  useEffect(() => {
    if (!engineReady) return;
    const el = viewerRef.current;
    if (!el) return;

    const syncState = () => {
      if (el.loaded) setModelLoaded(true);
      setCanActivateAR(Boolean(el.canActivateAR));
    };

    const onLoad = () => {
      setModelLoaded(true);
      setCanActivateAR(Boolean(el.canActivateAR));
    };

    syncState();
    el.addEventListener("load", onLoad);
    return () => {
      el.removeEventListener("load", onLoad);
    };
  }, [engineReady, lot.id]);

  // Generate inline pure-SVG QR code for desktop handoff
  useEffect(() => {
    let cancelled = false;
    QRCode.toString(deepLinkUrl, {
      type: "svg",
      margin: 1,
      width: 148,
      color: { dark: "#131312", light: "#f4f1ea" },
    })
      .then((svg) => {
        if (!cancelled) setQrSvg(svg);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [deepLinkUrl]);

  const showIosDirectLink = isIos && !canActivateAR;
  const showDesktopQrTrigger = !isIos && !canActivateAR;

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
            <button
              slot="ar-button"
              type="button"
              className="btn btn-primary vw-ar-launch"
            >
              <svg className="g"><use href="#ezpz-diamond" /></svg>
              PLACE ON YOUR WALL
              <svg className="g"><use href="#ezpz-diamond" /></svg>
            </button>
          </model-viewer>
        )}

        {!modelLoaded && (
          <div className="vw-ar-loading" aria-live="polite">
            LOADING 3D…
          </div>
        )}

        {showIosDirectLink && (
          <a
            rel="ar"
            href={usdzUrl}
            className="btn btn-primary vw-ar-launch vw-ar-ios-link"
          >
            <img src={lot.image} alt="" className="vw-ar-ql-img" />
            <svg className="g"><use href="#ezpz-diamond" /></svg>
            PLACE ON YOUR WALL
            <svg className="g"><use href="#ezpz-diamond" /></svg>
          </a>
        )}

        {showDesktopQrTrigger && (
          <button
            type="button"
            className="btn btn-sm vw-ar-qr-btn"
            onClick={() => setQrOpen((v) => !v)}
            aria-expanded={qrOpen}
          >
            <svg className="g"><use href="#ezpz-diamond" /></svg>
            {qrOpen ? "HIDE QR" : "OPEN ON PHONE FOR AR"}
            <svg className="g"><use href="#ezpz-diamond" /></svg>
          </button>
        )}

        {qrOpen && showDesktopQrTrigger && (
          <div className="vw-ar-qr-card" role="dialog" aria-label="Scan QR code on phone for AR">
            <button
              type="button"
              className="vw-ar-qr-close"
              aria-label="Close QR code"
              onClick={() => setQrOpen(false)}
            >
              ×
            </button>
            <div
              className="vw-ar-qr-svg"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <span className="vw-ar-qr-label">
              SCAN ON PHONE · LOT {lotPad} AR
            </span>
          </div>
        )}
      </div>

      <p className="vw-scale">
        TRUE SCALE · {Math.round(widthIn)}×{Math.round(heightIn)}&quot; · DRAG TO INSPECT
      </p>
    </div>
  );
}
