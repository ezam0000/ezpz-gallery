export function GothicSymbols() {
  return (
    <svg
      width="0"
      height="0"
      style={{ position: "absolute", visibility: "hidden", pointerEvents: "none" }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sterlingGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F6F8FB" />
          <stop offset="38%" stopColor="#C2C8D2" />
          <stop offset="72%" stopColor="#69707B" />
          <stop offset="100%" stopColor="#D7DCE5" />
        </linearGradient>

        {/* 1. Spiked Heraldic Star */}
        <symbol id="ezpz-star" viewBox="0 0 120 120">
          <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="miter">
            <polygon
              points="60,4 66,46 116,60 66,74 60,116 54,74 4,60 54,46"
              fill="currentColor"
              fillOpacity="0.14"
            />
            <polygon
              points="21,21 56,50 99,21 70,56 99,99 64,70 21,99 50,64"
              fill="currentColor"
              fillOpacity="0.06"
            />
            <polygon points="60,26 68,52 94,60 68,68 60,94 52,68 26,60 52,52" />
            <polygon
              points="60,48 72,60 60,72 48,60"
              fill="currentColor"
              fillOpacity="0.28"
            />
            <circle cx="60" cy="60" r="3" fill="currentColor" />
          </g>
        </symbol>

        {/* 2. Gothic Dagger Divider */}
        <symbol id="ezpz-dagger" viewBox="0 0 240 36">
          <g fill="none" stroke="currentColor" strokeWidth="1.2">
            <polygon points="4,18 96,13 106,18 96,23" fill="currentColor" fillOpacity="0.14" />
            <polygon points="236,18 144,13 134,18 144,23" fill="currentColor" fillOpacity="0.14" />
            <line x1="8" y1="18" x2="232" y2="18" strokeOpacity="0.65" />
            <polygon points="104,18 112,6 115,18 112,30" fill="currentColor" fillOpacity="0.2" />
            <polygon points="136,18 128,6 125,18 128,30" fill="currentColor" fillOpacity="0.2" />
            <polygon
              points="120,4 132,18 120,32 108,18"
              fill="var(--concrete)"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <polygon points="120,10 126,18 120,26 114,18" fill="currentColor" fillOpacity="0.4" />
          </g>
        </symbol>

        {/* 3. Barbed Halftone Rosette */}
        <symbol id="ezpz-rosette" viewBox="0 0 160 160">
          <g fill="none" stroke="currentColor" strokeWidth="1.15">
            <circle cx="80" cy="80" r="64" strokeDasharray="3 4" />
            <circle cx="80" cy="80" r="52" />
            <circle cx="80" cy="80" r="34" strokeOpacity="0.6" />
            <path
              d="M80 4 L84 26 L80 20 L76 26 Z M80 156 L84 134 L80 140 L76 134 Z M4 80 L26 76 L20 80 L26 84 Z M156 80 L134 76 L140 80 L134 84 Z"
              fill="currentColor"
              fillOpacity="0.25"
            />
            <path
              d="M26 26 L44 38 L38 40 L38 44 Z M134 26 L116 38 L122 40 L122 44 Z M26 134 L44 122 L38 120 L38 116 Z M134 134 L116 122 L122 120 L122 116 Z"
              fill="currentColor"
              fillOpacity="0.2"
            />
            <g fill="currentColor" stroke="none">
              <circle cx="80" cy="80" r="4" />
              <circle cx="68" cy="80" r="2.8" />
              <circle cx="92" cy="80" r="2.8" />
              <circle cx="80" cy="68" r="2.8" />
              <circle cx="80" cy="92" r="2.8" />
              <circle cx="71" cy="71" r="2.1" />
              <circle cx="89" cy="71" r="2.1" />
              <circle cx="71" cy="89" r="2.1" />
              <circle cx="89" cy="89" r="2.1" />
              <circle cx="58" cy="80" r="1.6" />
              <circle cx="102" cy="80" r="1.6" />
              <circle cx="80" cy="58" r="1.6" />
              <circle cx="80" cy="102" r="1.6" />
            </g>
          </g>
        </symbol>

        {/* 4. Pewter Corner Bracket */}
        <symbol id="ezpz-bracket" viewBox="0 0 36 36">
          <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="miter">
            <path d="M2 34 L2 7 L7 2 L34 2" />
            <path d="M6 26 L6 10 L10 6 L26 6" strokeOpacity="0.45" strokeWidth="1" />
            <polygon points="7,7 10,4 13,7 10,10" fill="currentColor" fillOpacity="0.5" />
            <polygon points="34,2 29,0 31,4" fill="currentColor" />
            <polygon points="2,34 0,29 4,31" fill="currentColor" />
          </g>
        </symbol>

        {/* 5. Button Flank Diamond */}
        <symbol id="ezpz-diamond" viewBox="0 0 14 14">
          <polygon points="7,1 13,7 7,13 1,7" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <polygon points="7,4.2 9.8,7 7,9.8 4.2,7" fill="currentColor" />
        </symbol>

        {/* 6. Custom Gothic Play Triangle */}
        <symbol id="ezpz-play" viewBox="0 0 28 28">
          <polygon points="7,4 24,14 7,24 10,14" fill="currentColor" />
        </symbol>

        {/* 7. Custom Gothic Pause Bars */}
        <symbol id="ezpz-pause" viewBox="0 0 28 28">
          <polygon points="7,5 12,5 11,23 6,23" fill="currentColor" />
          <polygon points="17,5 22,5 21,23 16,23" fill="currentColor" />
        </symbol>

        {/* 8. Custom Gothic Fullscreen Icon */}
        <symbol id="ezpz-fullscreen" viewBox="0 0 24 24">
          <g fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M3 9 L3 3 L9 3 M15 3 L21 3 L21 9 M21 15 L21 21 L15 21 M9 21 L3 21 L3 15" />
            <polygon points="12,9 15,12 12,15 9,12" fill="currentColor" />
          </g>
        </symbol>

        {/* 9. Custom Gothic Close [X] Icon */}
        <symbol id="ezpz-close" viewBox="0 0 24 24">
          <g fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M5 5 L19 19 M19 5 L5 19" />
            <polygon
              points="12,9.5 14.5,12 12,14.5 9.5,12"
              fill="var(--concrete)"
              stroke="currentColor"
              strokeWidth="1.2"
            />
          </g>
        </symbol>

        {/* 10. Custom Gothic Zoom Loupe Icon */}
        <symbol id="ezpz-loupe" viewBox="0 0 24 24">
          <g fill="none" stroke="currentColor" strokeWidth="1.4">
            <polygon points="10.5,3 16,5.5 18,10.5 16,15.5 10.5,18 5,15.5 3,10.5 5,5.5" />
            <line x1="15.8" y1="15.8" x2="21.5" y2="21.5" strokeWidth="1.8" />
            <line x1="8" y1="10.5" x2="13" y2="10.5" />
            <line x1="10.5" y1="8" x2="10.5" y2="13" />
          </g>
        </symbol>

        {/* 11. Custom Gothic Left/Right Arrows */}
        <symbol id="ezpz-prev" viewBox="0 0 24 24">
          <g fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M15 5 L8 12 L15 19" />
            <polygon points="16,10 18,12 16,14 14,12" fill="currentColor" stroke="none" />
          </g>
        </symbol>
        <symbol id="ezpz-next" viewBox="0 0 24 24">
          <g fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M9 5 L16 12 L9 19" />
            <polygon points="8,10 10,12 8,14 6,12" fill="currentColor" stroke="none" />
          </g>
        </symbol>
      </defs>
    </svg>
  );
}
