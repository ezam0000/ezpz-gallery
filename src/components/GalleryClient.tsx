"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import type { Lot } from "@/lib/lots";
import { GothicSymbols } from "./GothicSymbols";
import { LotTitle } from "./LotTitle";
import { TimelapsePlayer } from "./TimelapsePlayer";
import { LightboxModal, type ViewerTab } from "./LightboxModal";
import { InquireModal } from "./InquireModal";
import { ShowcaseModal } from "./ShowcaseModal";

export function GalleryClient({ lots }: { lots: Lot[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [initialView, setInitialView] = useState<ViewerTab>("art");
  const [inquireOpen, setInquireOpen] = useState(false);
  const [showcaseOpen, setShowcaseOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lotParam = params.get("lot");
    if (!lotParam) return;
    const num = Number.parseInt(lotParam, 10);
    const idx = Number.isFinite(num)
      ? lots.findIndex((l) => l.lot === num)
      : lots.findIndex((l) => l.id === lotParam);
    if (idx >= 0) {
      const viewParam = params.get("view");
      setInitialView(viewParam === "ar" || viewParam === "wall" ? viewParam : "art");
      setActiveIndex(idx);
    }
  }, [lots]);

  const openLot = (idx: number) => {
    const open = () => {
      setInitialView("art");
      setActiveIndex(idx);
    };
    const poster = document.querySelectorAll<HTMLElement>(".frame-in img")[idx];
    if (!poster || !document.startViewTransition ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      open();
      return;
    }
    poster.style.viewTransitionName = "selected-print";
    document.startViewTransition(() => {
      poster.style.removeProperty("view-transition-name");
      flushSync(open);
    });
  };
  const closeLot = () => setActiveIndex(null);
  const prevLot = () =>
    setActiveIndex((i) => (i === null ? null : (i - 1 + lots.length) % lots.length));
  const nextLot = () =>
    setActiveIndex((i) => (i === null ? null : (i + 1) % lots.length));

  return (
    <>
      <GothicSymbols />

      <div className="page">
        {/* Engraved graphite icons etched into the poured concrete */}
        <div className="bg" aria-hidden="true">
          <svg className="wm wm2" style={{ width: 520, height: 520, top: "0.6%", right: -170 }}>
            <use href="#ezpz-rosette" />
          </svg>
          <svg className="wm" style={{ width: 400, height: 400, top: "2.2%", left: -150 }}>
            <use href="#ezpz-star" />
          </svg>
          <svg className="wm" style={{ width: 540, height: 540, top: "16%", right: -210 }}>
            <use href="#ezpz-star" />
          </svg>
          <svg className="wm" style={{ width: 460, height: 460, top: "30%", left: -180 }}>
            <use href="#ezpz-rosette" />
          </svg>
          <svg className="wm wm2" style={{ width: 520, height: 520, top: "45%", right: -200 }}>
            <use href="#ezpz-star" />
          </svg>
          <svg className="wm" style={{ width: 480, height: 480, top: "60%", left: -170 }}>
            <use href="#ezpz-rosette" />
          </svg>
          <svg className="wm wm2" style={{ width: 500, height: 500, top: "75%", right: -190 }}>
            <use href="#ezpz-star" />
          </svg>
          <svg className="wm" style={{ width: 440, height: 440, top: "89%", left: -160 }}>
            <use href="#ezpz-rosette" />
          </svg>
          <svg className="wm" style={{ width: 440, height: 440, bottom: 20, right: -140 }}>
            <use href="#ezpz-star" />
          </svg>
        </div>

        {/* Masthead: ONLY the 4-square carbon-ink EZPZ chop + 3 nav buttons */}
        <header className="mast">
          <h1 className="sr-only">EZPZ</h1>
          <img
            className="chop mast-chop"
            src="/assets/ezpz-chop-ink.png"
            alt="EZPZ"
            width={2625}
            height={600}
          />
          <nav className="mast-nav" aria-label="Primary">
            <a className="btn btn-nav current" href="#work">
              WORK
            </a>
            <a className="btn btn-nav" href="#process">
              PROCESS
            </a>
            <a
              className="btn btn-nav"
              href="#inquire"
              onClick={(e) => {
                e.preventDefault();
                setInquireOpen(true);
              }}
            >
              INQUIRE
            </a>
            <button
              type="button"
              className="btn btn-nav btn-showcase"
              onClick={() => setShowcaseOpen(true)}
            >
              SHOWCASE
            </button>
          </nav>
        </header>

        {/* Sotheby's 25-Lot Catalog Grid */}
        <main id="work" className="gallery">
          <div className="lots">
            {lots.map((lot, idx) => {
              const isPanoramic = lot.aspectRatio >= 1.9;
              const isLongTitle = lot.title.length >= 16;
              return (
                <article
                  key={lot.id}
                  className={`lot ${isPanoramic ? "lot-panoramic" : ""}`}
                >
                  <button
                    type="button"
                    className="frame frame-btn"
                    onClick={() => openLot(idx)}
                    aria-label={`Inspect ${lot.lotCode} ${lot.title}`}
                  >
                    <svg className="bracket b-tl"><use href="#ezpz-bracket" /></svg>
                    <svg className="bracket b-tr"><use href="#ezpz-bracket" /></svg>
                    <svg className="bracket b-bl"><use href="#ezpz-bracket" /></svg>
                    <svg className="bracket b-br"><use href="#ezpz-bracket" /></svg>
                    <div className="frame-in">
                      <img
                        src={lot.image}
                        alt={lot.title}
                        width={lot.width}
                        height={lot.height}
                        loading={idx < 4 ? "eager" : "lazy"}
                        decoding="async"
                        draggable={false}
                        onContextMenu={(e) => e.preventDefault()}
                        className="art-protect"
                        style={{ WebkitTouchCallout: "none" }}
                      />
                    </div>
                  </button>

                  <div className="lot-foot">
                    <div className="lot-meta">
                      <span className="lot-no">{lot.lotCode}</span>
                      <h2 className={`title ${isLongTitle ? "small" : ""}`}>
                        <LotTitle lot={lot} />
                      </h2>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label={`View ${lot.title}`}
                      onClick={() => openLot(idx)}
                    >
                      VIEW
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </main>

        {/* Gothic Dagger Divider */}
        <div id="process" className="divider">
          <div className="dline" />
          <svg width="220" height="34" aria-hidden="true">
            <use href="#ezpz-dagger" />
          </svg>
          <div className="dline r" />
        </div>

        {/* Process / Timelapse Cinema Stage */}
        <section className="process" aria-label="Process">
          <h2 className="silver-text">Process</h2>
          <TimelapsePlayer />
        </section>

        {/* Minimal Footer */}
        <footer id="inquire" className="foot">
          <img
            className="chop"
            src="/assets/ezpz-chop-ink.png"
            alt="EZPZ"
            width={2625}
            height={600}
          />
          <button
            type="button"
            className="btn"
            onClick={() => setInquireOpen(true)}
          >
            INQUIRE
          </button>
        </footer>
      </div>

      {activeIndex !== null && (
        <LightboxModal
          lots={lots}
          activeIndex={activeIndex}
          initialView={initialView}
          onClose={closeLot}
          onPrev={prevLot}
          onNext={nextLot}
        />
      )}

      {inquireOpen && <InquireModal onClose={() => setInquireOpen(false)} />}

      {showcaseOpen && (
        <ShowcaseModal lots={lots} onClose={() => setShowcaseOpen(false)} />
      )}
    </>
  );
}
