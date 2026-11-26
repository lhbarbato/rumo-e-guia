import React, { useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { CATEGORY_COLORS, TripStop } from '../types/travel';
import { notifyQuotaExceededIfApplicable } from '../utils/geo';

interface TripDayMapProps {
  stops: TripStop[];
  fallbackCenter: { lat: number; lng: number };
}

const DayRouteOverlay: React.FC<{
  stops: TripStop[];
  fallbackCenter: { lat: number; lng: number };
}> = ({ stops, fallbackCenter }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!map) return;

    if (stops.length === 0) {
      map.panTo(fallbackCenter);
      map.setZoom(12);
      return;
    }

    if (stops.length === 1) {
      map.panTo({ lat: stops[0].lat, lng: stops[0].lng });
      map.setZoom(14);
      return;
    }

    const bounds = new google.maps.LatLngBounds();
    for (const s of stops) {
      bounds.extend({ lat: s.lat, lng: s.lng });
    }
    map.fitBounds(bounds, 52);
  }, [map, stops, fallbackCenter]);

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !routesLib || stops.length < 2) return;

    let cancelled = false;
    const RouteClass = routesLib.Route as unknown as {
      computeRoutes: (req: Record<string, unknown>) => Promise<{ routes?: any[] }>;
    };

    const drawPolyline = async () => {
      try {
        const origin = { lat: stops[0].lat, lng: stops[0].lng };
        const destination = {
          lat: stops[stops.length - 1].lat,
          lng: stops[stops.length - 1].lng,
        };
        const intermediates = stops.slice(1, -1).map((s) => ({
          location: { lat: s.lat, lng: s.lng },
        }));

        const res = await RouteClass.computeRoutes({
          origin,
          destination,
          ...(intermediates.length > 0 ? { intermediates } : {}),
          travelMode: 'DRIVING',
          fields: ['path', 'viewport'],
        });

        if (cancelled) return;
        const primaryRoute = res.routes?.[0];
        if (primaryRoute && typeof primaryRoute.createPolylines === 'function') {
          const created: google.maps.Polyline[] = primaryRoute.createPolylines();
          created.forEach((poly) => {
            poly.setOptions({
              strokeColor: '#0284c7',
              strokeOpacity: 0.85,
              strokeWeight: 5,
            });
            poly.setMap(map);
          });
          polylinesRef.current = created;
        }
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
      }
    };

    void drawPolyline();

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, stops]);

  return null;
};

export const TripDayMap: React.FC<TripDayMapProps> = ({
  stops,
  fallbackCenter,
}) => {
  return (
    <div className="h-[340px] w-full overflow-hidden rounded-xl border border-slate-200">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={fallbackCenter}
        defaultZoom={12}
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <DayRouteOverlay stops={stops} fallbackCenter={fallbackCenter} />
        {stops.map((stop, idx) => {
          const catColor = CATEGORY_COLORS[stop.category];
          return (
            <AdvancedMarker
              key={stop.id}
              position={{ lat: stop.lat, lng: stop.lng }}
              title={`${idx + 1}. ${stop.name}`}
              zIndex={30 + idx}
            >
              <div
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white shadow-md tabular-nums"
                style={{ backgroundColor: catColor.pin }}
              >
                {idx + 1}
              </div>
            </AdvancedMarker>
          );
        })}
      </GoogleMap>
    </div>
  );
};
