import React, { useId } from 'react';
import { CandleColorId, CandleShape, getColorOption } from '../types/candle';

interface CandleSvgProps {
  shape: CandleShape;
  color: CandleColorId;
  isLit?: boolean;
  isMine?: boolean;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  showNameplate?: boolean;
  showNameInside?: boolean;
}

export const CandleSvg: React.FC<CandleSvgProps> = ({
  shape,
  color,
  isLit = true,
  isMine = false,
  name = '',
  size = 'lg',
  showNameplate = false,
  showNameInside = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const palette = getColorOption(color);
  const displayName = (name || 'Tu Nombre').trim();
  const nameFontSize = displayName.length > 16 ? 8.5 : displayName.length > 11 ? 10 : 12;

  // Signature Cream + Crimson Ribbon + Engraved Name Candle (when isMine is true)
  if (isMine) {
    const displayName = (name || 'Tu Nombre').trim();
    const fontSize =
      displayName.length > 16 ? 15 : displayName.length > 11 ? 19 : displayName.length > 7 ? 23 : 26;

    return (
      <div className="inline-flex flex-col items-center select-none">
        <svg
          width={size === 'sm' ? 90 : size === 'md' ? 168 : 200}
          height={size === 'sm' ? 120 : size === 'md' ? 215 : 256}
          viewBox="0 0 180 230"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="overflow-visible"
          aria-label={`Vela personalizada de ${displayName}`}
        >
          <defs>
            <radialGradient id={`sig-halo-${uid}`} cx="50%" cy="22%" r="44%">
              <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.6" />
              <stop offset="35%" stopColor="#F59E0B" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`sig-wax-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#C9A263" />
              <stop offset="22%" stopColor="#EED6A5" />
              <stop offset="50%" stopColor="#FFF0CA" />
              <stop offset="78%" stopColor="#EBD09B" />
              <stop offset="100%" stopColor="#C29A5B" />
            </linearGradient>
            <linearGradient id={`sig-wax-vert-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
              <stop offset="55%" stopColor="#000000" stopOpacity="0" />
              <stop offset="100%" stopColor="#3B2108" stopOpacity="0.24" />
            </linearGradient>
            <linearGradient id={`sig-ribbon-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#580C1F" />
              <stop offset="35%" stopColor="#881337" />
              <stop offset="52%" stopColor="#A61B44" />
              <stop offset="75%" stopColor="#7F102F" />
              <stop offset="100%" stopColor="#4C091A" />
            </linearGradient>
            <radialGradient id={`sig-floor-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#B45309" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Soft Ground Reflection */}
          <ellipse cx="90" cy="212" rx="64" ry="12" fill={`url(#sig-floor-${uid})`} />

          {/* Ambient Glow Halo when Lit */}
          {isLit && (
            <circle
              cx="90"
              cy="52"
              r="72"
              fill={`url(#sig-halo-${uid})`}
              className="animate-halo"
            />
          )}

          {/* Cream/Ivory Pillar Wax Cylinder */}
          <rect
            x="44"
            y="84"
            width="92"
            height="122"
            rx="10"
            fill={`url(#sig-wax-${uid})`}
          />
          <rect
            x="44"
            y="84"
            width="92"
            height="122"
            rx="10"
            fill={`url(#sig-wax-vert-${uid})`}
          />

          {/* Top Molten Rim & Recessed Pool */}
          <ellipse cx="90" cy="85" rx="46" ry="8.5" fill="#FAEBCD" />
          <ellipse
            cx="90"
            cy="85.5"
            rx="38"
            ry="5.5"
            fill={isLit ? '#EBC783' : '#CFA868'}
          />
          <ellipse
            cx="90"
            cy="86"
            rx="20"
            ry="3.2"
            fill={isLit ? '#F5D89B' : '#BA9352'}
            opacity="0.7"
          />

          {/* Crimson Satin Ribbon near Base */}
          <rect
            x="44"
            y="181"
            width="92"
            height="11.5"
            fill={`url(#sig-ribbon-${uid})`}
          />
          <line
            x1="44"
            y1="181.5"
            x2="136"
            y2="181.5"
            stroke="#FDA4AF"
            strokeOpacity="0.28"
            strokeWidth="0.8"
          />
          <line
            x1="44"
            y1="192.5"
            x2="136"
            y2="192.5"
            stroke="#2D040E"
            strokeOpacity="0.6"
            strokeWidth="1"
          />

          {/* Engraved Italic Serif Name Directly on the Candle Wax */}
          {showNameplate !== false && (
            <>
              <text
                x="90"
                y="141"
                textAnchor="middle"
                fontFamily='"Fraunces", Georgia, serif'
                fontStyle="italic"
                fontWeight="700"
                fontSize={fontSize}
                fill="#7D4912"
                stroke="#FFF7E2"
                strokeOpacity="0.45"
                strokeWidth="0.6"
              >
                {displayName}
              </text>

              {/* Delicate Heart Icon Under Name */}
              <path
                d="M90 165 C87 161.5, 83 159.5, 83 156.2 C83 154, 84.8 152.4, 86.9 152.4 C88.3 152.4, 89.4 153.2, 90 154.3 C90.6 153.2, 91.7 152.4, 93.1 152.4 C95.2 152.4, 97 154, 97 156.2 C97 159.5, 93 161.5, 90 165 Z"
                fill="none"
                stroke="#8B5418"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </>
          )}

          {/* Wick */}
          <line
            x1="90"
            y1="84"
            x2="90"
            y2="71"
            stroke="#271A0C"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Realistic Multi-Layer Teardrop Flame */}
          {isLit && (
            <g className="animate-flame">
              <path
                d="M90 28 C102 44, 102.5 64, 90 71 C77.5 64, 78 44, 90 28 Z"
                fill="#F59E0B"
              />
              <path
                d="M90 36 C97.5 47, 98 63, 90 69.5 C82 63, 82.5 47, 90 36 Z"
                fill="#FDE68A"
              />
              <ellipse cx="90" cy="58" rx="4.2" ry="8.5" fill="#FFFBEB" />
            </g>
          )}
        </svg>
      </div>
    );
  }

  const dims =
    size === 'sm'
      ? { w: 48, h: 68 }
      : size === 'md'
        ? { w: 120, h: 170 }
        : { w: 170, h: 230 };

  return (
    <div className="inline-flex flex-col items-center select-none">
      <svg
        width={dims.w}
        height={dims.h}
        viewBox="0 0 140 190"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible"
        aria-label={`Vela ${shape} color ${palette.label}`}
      >
        <defs>
          <radialGradient id={`halo-${uid}`} cx="50%" cy="32%" r="48%">
            <stop offset="0%" stopColor={palette.glowHex} stopOpacity="0.55" />
            <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`wax-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={palette.waxShadeHex} />
            <stop offset="35%" stopColor={palette.waxHex} />
            <stop offset="70%" stopColor={palette.waxHex} />
            <stop offset="100%" stopColor={palette.waxShadeHex} />
          </linearGradient>
          <linearGradient id={`gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="50%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#78350F" />
          </linearGradient>
        </defs>

        {isLit && (
          <circle
            cx="70"
            cy="52"
            r={54}
            fill={`url(#halo-${uid})`}
            className="animate-halo"
          />
        )}

        <ellipse
          cx="70"
          cy="170"
          rx={36}
          ry="8"
          fill="#1E293B"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1.5"
        />

        {shape === 'classic' && (
          <g>
            <rect
              x="44"
              y="72"
              width="52"
              height="96"
              rx="6"
              fill={`url(#wax-${uid})`}
            />
            <ellipse cx="70" cy="72" rx="26" ry="6" fill={palette.glowHex} opacity="0.55" />
          </g>
        )}

        {showNameInside && shape === 'classic' && (
          <text x="70" y="126" textAnchor="middle" fontFamily="'Fraunces', Georgia, serif" fontStyle="italic" fontWeight="600" fontSize={nameFontSize} fill="#3F260D">
            {displayName}
          </text>
        )}

        {shape === 'square' && (
          <g>
            <path d="M42 72 Q42 68 46 68 H94 Q98 68 98 72 V168 Q98 172 94 172 H46 Q42 172 42 168 Z" fill={`url(#wax-${uid})`} />
            <path d="M48 78 V160" stroke="rgba(255,255,255,0.22)" strokeWidth="3" strokeLinecap="round" />
          </g>
        )}

        {showNameInside && shape === 'square' && (
          <text x="70" y="126" textAnchor="middle" fontFamily="'Fraunces', Georgia, serif" fontStyle="italic" fontWeight="600" fontSize={nameFontSize} fill="#3F260D">
            {displayName}
          </text>
        )}

        {shape === 'star' && (
          <g>
            <polygon
              points="70,68 96,76 92,168 70,173 48,168 44,76"
              fill={`url(#wax-${uid})`}
            />
            <polygon
              points="70,104 74,114 85,114 76,121 79,131 70,125 61,131 64,121 55,114 66,114"
              fill="#FDE68A"
              opacity="0.88"
            />
          </g>
        )}

        {showNameInside && shape === 'star' && (
          <text x="70" y="145" textAnchor="middle" fontFamily="'Fraunces', Georgia, serif" fontStyle="italic" fontWeight="600" fontSize={nameFontSize} fill="#3F260D">
            {displayName}
          </text>
        )}

        {shape === 'heart' && (
          <g>
            <path
              d="M70 166 C58 154, 43 143, 43 122 C43 106, 62 99, 70 113 C78 99, 97 106, 97 122 C97 143, 82 154, 70 166 Z"
              fill={`url(#wax-${uid})`}
            />
            <path
              d="M70 129 C66 123, 58 119, 58 113 C58 109, 63 107, 70 114 C77 107, 82 109, 82 113 C82 119, 74 123, 70 129 Z"
              fill="#FDE68A"
              opacity="0.9"
            />
          </g>
        )}

        {showNameInside && shape === 'heart' && (
          <text x="70" y="143" textAnchor="middle" fontFamily="'Fraunces', Georgia, serif" fontStyle="italic" fontWeight="600" fontSize={nameFontSize} fill="#3F260D">
            {displayName}
          </text>
        )}

        {shape === 'lantern' && (
          <g>
            <polygon
              points="36,68 104,68 96,168 44,168"
              fill={palette.waxHex}
              fillOpacity="0.28"
              stroke={palette.glowHex}
              strokeWidth="2"
            />
            <rect
              x="54"
              y="88"
              width="32"
              height="78"
              rx="4"
              fill={`url(#wax-${uid})`}
            />
          </g>
        )}

        {shape === 'spiral' && (
          <g>
            <rect
              x="48"
              y="70"
              width="44"
              height="98"
              rx="10"
              fill={`url(#wax-${uid})`}
            />
            <path
              d="M48 86 Q70 76 92 94 M48 108 Q70 98 92 116 M48 130 Q70 120 92 138 M48 152 Q70 142 92 160"
              stroke="#FFFFFF"
              strokeOpacity="0.35"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        )}

        {shape === 'chalice' && (
          <g>
            <path
              d="M42 74 C40 108, 56 122, 62 138 L62 158 L46 168 L94 168 L78 158 L78 138 C84 122, 100 108, 98 74 Z"
              fill={`url(#wax-${uid})`}
            />
            <ellipse cx="70" cy="74" rx="28" ry="6" fill={palette.glowHex} opacity="0.55" />
          </g>
        )}

        <line
          x1="70"
          y1={shape === 'lantern' ? 88 : 72}
          x2="70"
          y2={shape === 'lantern' ? 76 : 58}
          stroke="#1F2937"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {isLit && (
          <g className="animate-flame" transform={shape === 'lantern' ? 'translate(0, 16)' : undefined}>
            <path d="M70 18 C82 34, 83 52, 70 59 C57 52, 58 34, 70 18 Z" fill="#F59E0B" />
            <path d="M70 28 C77 39, 77 51, 70 57 C63 51, 63 39, 70 28 Z" fill="#FDE68A" />
            <ellipse cx="70" cy="49" rx="3.2" ry="6" fill="#FFFFFF" />
          </g>
        )}
      </svg>

      {showNameplate && name.trim() && (
        <div className="mt-1 px-3 py-1 rounded text-center bg-slate-900/80 border border-white/10 text-slate-200">
          <span className="text-xs font-semibold tracking-wide whitespace-nowrap">
            {name}
          </span>
        </div>
      )}
    </div>
  );
};
