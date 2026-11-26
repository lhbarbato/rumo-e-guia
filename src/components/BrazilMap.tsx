import React, { useState } from 'react';
import {
  BRAZIL_REGION_COLORS,
  BRAZIL_STATES,
  BrazilRegion,
  BrazilStateInfo,
} from '../data/destinations';

interface BrazilMapProps {
  selectedRegion: BrazilRegion | 'Todas';
  selectedStateCode: string | null;
  onSelectState: (state: BrazilStateInfo) => void;
  placeCountsByState?: Record<string, number>;
}

// Project geographic coordinates [lng, lat] into a 500x520 SVG viewBox
function projectPoint(lng: number, lat: number): [number, number] {
  const x = (lng + 74.5) * (460 / 40.5) + 20;
  const y = (5.5 - lat) * (470 / 39.5) + 20;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function toPath(coords: Array<[number, number]>): string {
  return (
    coords
      .map(([lng, lat], idx) => {
        const [x, y] = projectPoint(lng, lat);
        return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
      })
      .join(' ') + ' Z'
  );
}

// Accurate simplified geographic polygons for all 27 Brazilian states
const STATE_SHAPES: Record<
  string,
  { path: string; labelLng: number; labelLat: number }
> = {
  RR: {
    path: toPath([
      [-64.5, 2.2], [-63.2, 4.3], [-60.7, 5.2], [-59.5, 4.2], [-58.9, 1.8],
      [-60.2, 0.2], [-62.2, -0.5], [-64.2, 0.9],
    ]),
    labelLng: -61.4,
    labelLat: 2.3,
  },
  AP: {
    path: toPath([
      [-54.5, 2.4], [-51.8, 4.3], [-50.1, 2.1], [-49.9, 0.1], [-51.5, -1.2],
      [-53.2, -0.4],
    ]),
    labelLng: -51.8,
    labelLat: 1.5,
  },
  AM: {
    path: toPath([
      [-73.8, -7.2], [-70.1, -4.2], [-69.5, 0.8], [-67.1, 2.1], [-64.5, 2.2],
      [-62.2, -0.5], [-59.0, 0.4], [-56.2, -2.1], [-56.8, -5.2], [-58.1, -8.5],
      [-61.5, -8.8], [-64.2, -9.2], [-67.5, -9.5], [-71.2, -9.4],
    ]),
    labelLng: -64.7,
    labelLat: -3.8,
  },
  PA: {
    path: toPath([
      [-59.0, 0.4], [-56.2, 2.3], [-53.2, 1.9], [-51.5, -1.2], [-48.2, -0.7],
      [-46.1, -1.2], [-47.8, -5.2], [-48.5, -8.8], [-50.4, -9.8], [-54.8, -9.8],
      [-58.1, -8.5], [-56.8, -5.2], [-56.2, -2.1],
    ]),
    labelLng: -52.5,
    labelLat: -4.2,
  },
  AC: {
    path: toPath([
      [-73.9, -7.4], [-71.2, -9.4], [-67.5, -9.5], [-66.8, -10.8], [-69.5, -11.1],
      [-71.8, -9.9], [-73.5, -9.4],
    ]),
    labelLng: -70.4,
    labelLat: -9.2,
  },
  RO: {
    path: toPath([
      [-66.8, -9.7], [-64.2, -9.2], [-61.5, -8.8], [-60.2, -10.4], [-60.3, -13.5],
      [-63.1, -13.3], [-65.3, -12.0],
    ]),
    labelLng: -63.0,
    labelLat: -11.0,
  },
  TO: {
    path: toPath([
      [-48.5, -5.3], [-47.4, -7.0], [-46.4, -10.2], [-46.1, -12.8], [-48.2, -13.3],
      [-49.8, -12.6], [-50.6, -9.8], [-48.5, -8.8],
    ]),
    labelLng: -48.2,
    labelLat: -9.7,
  },
  MA: {
    path: toPath([
      [-46.1, -1.2], [-43.5, -2.4], [-41.8, -2.8], [-42.9, -5.8], [-44.5, -8.2],
      [-46.2, -9.8], [-47.4, -7.0], [-47.8, -5.2],
    ]),
    labelLng: -45.2,
    labelLat: -5.1,
  },
  PI: {
    path: toPath([
      [-41.8, -2.8], [-41.1, -3.5], [-40.5, -7.0], [-42.2, -9.8], [-44.9, -10.9],
      [-46.2, -9.8], [-44.5, -8.2], [-42.9, -5.8],
    ]),
    labelLng: -42.8,
    labelLat: -7.1,
  },
  CE: {
    path: toPath([
      [-41.1, -3.0], [-38.5, -3.7], [-37.3, -4.8], [-38.3, -7.4], [-40.5, -7.6],
      [-41.2, -5.4],
    ]),
    labelLng: -39.4,
    labelLat: -5.3,
  },
  RN: {
    path: toPath([
      [-37.3, -4.8], [-35.5, -5.1], [-35.0, -6.4], [-36.9, -6.8], [-38.3, -6.2],
    ]),
    labelLng: -36.6,
    labelLat: -5.8,
  },
  PB: {
    path: toPath([
      [-38.3, -6.2], [-36.9, -6.8], [-35.0, -6.4], [-34.8, -7.6], [-37.5, -7.9],
      [-38.6, -7.3],
    ]),
    labelLng: -36.5,
    labelLat: -7.1,
  },
  PE: {
    path: toPath([
      [-40.7, -7.4], [-38.6, -7.3], [-37.5, -7.9], [-34.8, -7.6], [-35.1, -8.9],
      [-38.1, -9.1], [-40.8, -9.4],
    ]),
    labelLng: -37.8,
    labelLat: -8.3,
  },
  AL: {
    path: toPath([
      [-38.1, -9.1], [-35.1, -8.9], [-35.9, -10.5], [-37.8, -9.9],
    ]),
    labelLng: -36.7,
    labelLat: -9.6,
  },
  SE: {
    path: toPath([
      [-37.8, -9.9], [-35.9, -10.5], [-37.3, -11.5], [-38.2, -10.9],
    ]),
    labelLng: -37.3,
    labelLat: -10.6,
  },
  BA: {
    path: toPath([
      [-46.2, -9.8], [-44.9, -10.9], [-42.2, -9.8], [-38.3, -9.1], [-37.3, -11.5],
      [-38.5, -13.0], [-39.0, -16.4], [-39.6, -18.3], [-41.8, -17.5], [-43.8, -15.2],
      [-46.1, -14.7], [-46.1, -12.8],
    ]),
    labelLng: -41.7,
    labelLat: -12.9,
  },
  MT: {
    path: toPath([
      [-60.2, -10.4], [-58.1, -8.5], [-54.8, -9.8], [-50.6, -9.8], [-50.9, -14.2],
      [-52.6, -17.8], [-56.2, -17.8], [-58.4, -17.2], [-60.3, -13.5],
    ]),
    labelLng: -55.7,
    labelLat: -13.1,
  },
  GO: {
    path: toPath([
      [-50.6, -12.9], [-48.2, -13.3], [-46.1, -12.8], [-46.1, -14.7], [-47.4, -17.2],
      [-49.5, -18.6], [-51.8, -19.2], [-52.6, -17.8], [-50.9, -14.2],
    ]),
    labelLng: -49.4,
    labelLat: -15.9,
  },
  DF: {
    path: toPath([
      [-48.2, -15.5], [-47.4, -15.5], [-47.4, -16.1], [-48.2, -16.1],
    ]),
    labelLng: -47.8,
    labelLat: -15.8,
  },
  MS: {
    path: toPath([
      [-58.4, -17.2], [-56.2, -17.8], [-52.6, -17.8], [-51.0, -20.2], [-52.2, -22.5],
      [-54.3, -24.1], [-57.8, -22.1], [-58.0, -19.6],
    ]),
    labelLng: -54.7,
    labelLat: -20.5,
  },
  MG: {
    path: toPath([
      [-46.1, -14.7], [-43.8, -15.2], [-41.8, -17.5], [-39.9, -18.2], [-41.4, -20.8],
      [-43.2, -22.1], [-46.5, -22.8], [-49.8, -20.1], [-51.0, -19.6], [-49.5, -18.6],
      [-47.4, -17.2],
    ]),
    labelLng: -44.6,
    labelLat: -18.6,
  },
  ES: {
    path: toPath([
      [-41.1, -17.9], [-39.6, -18.3], [-40.3, -20.6], [-41.0, -21.3], [-41.7, -20.4],
    ]),
    labelLng: -40.6,
    labelLat: -19.6,
  },
  RJ: {
    path: toPath([
      [-44.7, -22.3], [-42.8, -21.5], [-41.0, -21.3], [-41.9, -22.9], [-43.6, -23.0],
      [-44.7, -23.3],
    ]),
    labelLng: -42.7,
    labelLat: -22.3,
  },
  SP: {
    path: toPath([
      [-51.0, -19.8], [-49.8, -20.1], [-46.5, -22.8], [-44.7, -23.3], [-46.4, -24.0],
      [-48.0, -25.2], [-50.5, -23.8], [-53.0, -22.6], [-52.2, -21.2],
    ]),
    labelLng: -48.8,
    labelLat: -22.1,
  },
  PR: {
    path: toPath([
      [-53.0, -22.6], [-50.5, -23.8], [-48.2, -25.1], [-48.5, -26.0], [-51.5, -26.4],
      [-54.6, -25.6], [-54.2, -24.1],
    ]),
    labelLng: -51.5,
    labelLat: -24.7,
  },
  SC: {
    path: toPath([
      [-53.6, -26.2], [-51.5, -26.4], [-48.5, -26.0], [-48.5, -28.5], [-49.9, -29.3],
      [-53.6, -27.2],
    ]),
    labelLng: -50.8,
    labelLat: -27.2,
  },
  RS: {
    path: toPath([
      [-53.6, -27.2], [-49.9, -29.3], [-50.5, -31.2], [-53.4, -33.7], [-57.6, -30.2],
      [-55.8, -28.1],
    ]),
    labelLng: -53.2,
    labelLat: -30.2,
  },
};

export const BrazilMap: React.FC<BrazilMapProps> = ({
  selectedRegion,
  selectedStateCode,
  onSelectState,
  placeCountsByState = {},
}) => {
  const [hoveredState, setHoveredState] = useState<BrazilStateInfo | null>(null);

  return (
    <div className="relative flex flex-col items-center">
      <div className="w-full max-w-[440px] relative">
        <svg
          viewBox="0 0 500 510"
          className="w-full h-auto select-none drop-shadow-sm"
          role="img"
          aria-label="Mapa interativo dos estados do Brasil"
        >
          {BRAZIL_STATES.map((st) => {
            const shape = STATE_SHAPES[st.code];
            if (!shape) return null;

            const isSelected = selectedStateCode === st.code;
            const isHovered = hoveredState?.code === st.code;
            const inRegion =
              selectedRegion === 'Todas' || st.region === selectedRegion;
            const colors = BRAZIL_REGION_COLORS[st.region];

            let fill = colors.fill;
            if (isSelected) fill = colors.active;
            else if (isHovered) fill = colors.hover;

            const [lx, ly] = projectPoint(shape.labelLng, shape.labelLat);

            return (
              <g
                key={st.code}
                onClick={() => onSelectState(st)}
                onMouseEnter={() => setHoveredState(st)}
                onMouseLeave={() => setHoveredState(null)}
                className="cursor-pointer transition-opacity duration-150"
                style={{ opacity: inRegion || isSelected ? 1 : 0.28 }}
              >
                <path
                  d={shape.path}
                  fill={fill}
                  stroke={isSelected ? '#0f172a' : '#ffffff'}
                  strokeWidth={isSelected ? 2.4 : 1.4}
                  strokeLinejoin="round"
                  className="transition-colors duration-150"
                />
                <text
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="pointer-events-none font-display font-bold"
                  fontSize={st.code === 'DF' || st.code === 'SE' || st.code === 'AL' ? 8.5 : 10}
                  fill={isSelected ? '#ffffff' : '#0f172a'}
                >
                  {st.code}
                </text>
                {(placeCountsByState[st.code] || 0) > 0 && (
                  <circle
                    cx={lx + 11}
                    cy={ly - 7}
                    r={5}
                    fill="#0f172a"
                    stroke="#ffffff"
                    strokeWidth={1}
                    className="pointer-events-none"
                  />
                )}
              </g>
            );
          })}
        </svg>

        {hoveredState && (
          <div className="pointer-events-none absolute top-2 left-2 rounded-lg bg-slate-900/95 px-3 py-1.5 text-xs text-white shadow-md">
            <span className="font-semibold">{hoveredState.name}</span>
            <span className="mx-1.5 text-slate-400">·</span>
            <span className="text-slate-300">{hoveredState.region}</span>
          </div>
        )}
      </div>

      {/* Region legend */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        {(Object.keys(BRAZIL_REGION_COLORS) as BrazilRegion[]).map((reg) => (
          <div key={reg} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: BRAZIL_REGION_COLORS[reg].active }}
            />
            <span>{reg}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
