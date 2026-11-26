import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { LegRouteInfo, TripStop } from '../types/travel';
import { haversineMeters, notifyQuotaExceededIfApplicable } from '../utils/geo';

function buildCacheKey(from: TripStop, to: TripStop): string {
  return `${from.id}_${to.id}_${from.lat.toFixed(5)}_${from.lng.toFixed(5)}_${to.lat.toFixed(5)}_${to.lng.toFixed(5)}`;
}

export function useDayRoutes(stops: TripStop[]) {
  const routesLib = useMapsLibrary('routes');
  const [legsByPair, setLegsByPair] = useState<Record<string, LegRouteInfo>>({});
  const cacheRef = useRef<Record<string, LegRouteInfo>>({});

  useEffect(() => {
    if (stops.length < 2) {
      return;
    }

    let cancelled = false;

    const pairs: Array<{ from: TripStop; to: TripStop; key: string }> = [];
    for (let i = 0; i < stops.length - 1; i += 1) {
      const from = stops[i];
      const to = stops[i + 1];
      const key = buildCacheKey(from, to);
      pairs.push({ from, to, key });
    }

    // Initialize loading / cached entries immediately
    setLegsByPair((prev) => {
      const next: Record<string, LegRouteInfo> = { ...prev };
      for (const { from, to, key } of pairs) {
        if (cacheRef.current[key]) {
          next[key] = cacheRef.current[key];
        } else {
          const approxDist = haversineMeters(
            { lat: from.lat, lng: from.lng },
            { lat: to.lat, lng: to.lng }
          );
          next[key] = {
            fromStopId: from.id,
            toStopId: to.id,
            walking: {
              distanceMeters: approxDist,
              durationMinutes: Math.max(1, Math.round(approxDist / 78)),
            },
            driving: {
              distanceMeters: Math.round(approxDist * 1.25),
              durationMinutes: Math.max(2, Math.round(approxDist / 450)),
            },
            loading: Boolean(routesLib),
          };
        }
      }
      return next;
    });

    if (!routesLib) return;

    const RouteClass = routesLib.Route as unknown as {
      computeRoutes: (req: Record<string, unknown>) => Promise<{ routes?: any[] }>;
    };

    const computePair = async (from: TripStop, to: TripStop, key: string) => {
      if (cacheRef.current[key]) return;

      const origin = { lat: from.lat, lng: from.lng };
      const destination = { lat: to.lat, lng: to.lng };

      const legInfo: LegRouteInfo = {
        fromStopId: from.id,
        toStopId: to.id,
        loading: false,
      };

      const straightDist = haversineMeters(origin, destination);

      try {
        // 1. Walking route (Skip API call if > 25km to conserve quota)
        if (straightDist <= 25000) {
          try {
            const walkRes = await RouteClass.computeRoutes({
              origin,
              destination,
              travelMode: 'WALKING',
              fields: ['distanceMeters', 'durationMillis', 'path'],
            });
            const walkRoute = walkRes.routes?.[0];
            if (walkRoute) {
              legInfo.walking = {
                distanceMeters: walkRoute.distanceMeters ?? straightDist,
                durationMinutes: Math.max(
                  1,
                  Math.round((walkRoute.durationMillis ?? 60000) / 60000)
                ),
              };
            }
          } catch (err) {
            notifyQuotaExceededIfApplicable(err);
          }
        }

        // 2. Driving / Uber route
        try {
          const driveRes = await RouteClass.computeRoutes({
            origin,
            destination,
            travelMode: 'DRIVING',
            fields: ['distanceMeters', 'durationMillis'],
          });
          const driveRoute = driveRes.routes?.[0];
          if (driveRoute) {
            legInfo.driving = {
              distanceMeters: driveRoute.distanceMeters ?? straightDist,
              durationMinutes: Math.max(
                1,
                Math.round((driveRoute.durationMillis ?? 60000) / 60000)
              ),
            };
          }
        } catch (err) {
          notifyQuotaExceededIfApplicable(err);
        }

        // 3. Public Transit route (for trips >= 350m)
        if (straightDist >= 350) {
          try {
            const tomorrow = new Date(Date.now() + 86400000);
            const [hh, mm] = (from.departureTime || '10:00').split(':').map(Number);
            tomorrow.setHours(Number.isFinite(hh) ? hh : 10, Number.isFinite(mm) ? mm : 0, 0, 0);

            const transitRes = await RouteClass.computeRoutes({
              origin,
              destination,
              travelMode: 'TRANSIT',
              departureTime: tomorrow,
              fields: ['distanceMeters', 'durationMillis', 'legs'],
            });
            const transitRoute = transitRes.routes?.[0];
            if (transitRoute) {
              const steps: any[] = transitRoute.legs?.[0]?.steps || [];
              const transitLines: NonNullable<LegRouteInfo['transit']>['lines'] = [];

              for (const step of steps) {
                const td = step?.transitDetails;
                const line = td?.transitLine;
                if (line) {
                  transitLines.push({
                    shortName: line.shortName || line.name || 'Linha',
                    name: line.name || line.shortName || 'Transporte Público',
                    vehicleType:
                      line.vehicle?.name || line.vehicle?.vehicleType || 'Transporte',
                    color: line.color || undefined,
                    departureStop: td?.stopDetails?.departureStop?.name || undefined,
                    arrivalStop: td?.stopDetails?.arrivalStop?.name || undefined,
                  });
                }
              }

              legInfo.transit = {
                available: true,
                distanceMeters: transitRoute.distanceMeters ?? straightDist,
                durationMinutes: Math.max(
                  1,
                  Math.round((transitRoute.durationMillis ?? 60000) / 60000)
                ),
                lines: transitLines,
              };
            } else {
              legInfo.transit = { available: false, lines: [] };
            }
          } catch (err) {
            notifyQuotaExceededIfApplicable(err);
            legInfo.transit = { available: false, lines: [] };
          }
        } else {
          legInfo.transit = { available: false, lines: [] };
        }
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
      }

      if (!legInfo.walking) {
        legInfo.walking = {
          distanceMeters: straightDist,
          durationMinutes: Math.max(1, Math.round(straightDist / 78)),
        };
      }
      if (!legInfo.driving) {
        legInfo.driving = {
          distanceMeters: Math.round(straightDist * 1.25),
          durationMinutes: Math.max(2, Math.round(straightDist / 450)),
        };
      }

      if (!cancelled) {
        cacheRef.current[key] = legInfo;
        setLegsByPair((prev) => ({
          ...prev,
          [key]: legInfo,
        }));
      }
    };

    for (const { from, to, key } of pairs) {
      void computePair(from, to, key);
    }

    return () => {
      cancelled = true;
    };
  }, [routesLib, stops]);

  return { legsByPair, buildCacheKey };
}
