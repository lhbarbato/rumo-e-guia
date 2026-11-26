import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
} from '../lib/firebase';
import {
  SavedPlace,
  Trip,
  TripHotel,
  TripStop,
  TripTransport,
} from '../types/travel';

export const SHARED_WORKSPACE_ID = 'casal_rumo_guia';

const LOCAL_PLACES_KEY = 'rumoguia_places_v1';
const LOCAL_TRIPS_KEY = 'rumoguia_trips_v1';
const LOCAL_STOPS_KEY = 'rumoguia_stops_v1';
const LOCAL_HOTELS_KEY = 'rumoguia_hotels_v1';
const LOCAL_TRANSPORTS_KEY = 'rumoguia_transports_v1';

function generateId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 20; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function loadLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== '') {
      clean[k] = v;
    }
  }
  return clean;
}

export function useTravelStore() {
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [stopsByTrip, setStopsByTrip] = useState<Record<string, TripStop[]>>({});
  const [hotelsByTrip, setHotelsByTrip] = useState<Record<string, TripHotel[]>>({});
  const [transportsByTrip, setTransportsByTrip] = useState<Record<string, TripTransport[]>>({});
  const migratedLocalRef = useRef(false);

  // Migrate any legacy browser-only items once to the shared Firestore workspace
  useEffect(() => {
    if (migratedLocalRef.current) return;
    migratedLocalRef.current = true;

    const localPlaces = loadLocal<SavedPlace>(LOCAL_PLACES_KEY);
    const localTrips = loadLocal<Trip>(LOCAL_TRIPS_KEY);
    const localStops = loadLocal<TripStop>(LOCAL_STOPS_KEY);
    const localHotels = loadLocal<TripHotel>(LOCAL_HOTELS_KEY);
    const localTransports = loadLocal<TripTransport>(LOCAL_TRANSPORTS_KEY);

    if (
      localPlaces.length === 0 &&
      localTrips.length === 0 &&
      localStops.length === 0 &&
      localHotels.length === 0 &&
      localTransports.length === 0
    ) {
      return;
    }

    const migrate = async () => {
      const placeIdMap: Record<string, string> = {};
      let placesMigrated = true;
      for (const lp of localPlaces) {
        const docId = generateId();
        const path = `workspaces/${SHARED_WORKSPACE_ID}/places`;
        try {
          await setDoc(doc(db, path, docId), {
            ...stripUndefined({
              workspaceId: SHARED_WORKSPACE_ID,
              scope: lp.scope,
              continent: lp.continent,
              country: lp.country,
              countryCode: lp.countryCode,
              brazilRegion: lp.brazilRegion,
              stateCode: lp.stateCode,
              stateName: lp.stateName,
              city: lp.city,
              name: lp.name.slice(0, 200),
              address: lp.address.slice(0, 400),
              googlePlaceId: lp.googlePlaceId.slice(0, 256),
              lat: lp.lat,
              lng: lp.lng,
              category: lp.category,
              priority: lp.priority,
              rating: lp.rating,
              userRatingCount: lp.userRatingCount,
              googleMapsURI: lp.googleMapsURI?.slice(0, 500),
              websiteURI: lp.websiteURI?.slice(0, 500),
              ticketUrl: lp.ticketUrl?.slice(0, 500),
              isFree: lp.isFree,
              priceLevel: lp.priceLevel?.slice(0, 40),
              priceSummary: lp.priceSummary?.slice(0, 200),
              openingHours: lp.openingHours?.slice(0, 7),
            }),
            reason: (lp.reason || '').slice(0, 1200),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          placeIdMap[lp.id] = docId;
        } catch {
          placesMigrated = false;
        }
      }

      const tripIdMap: Record<string, string> = {};
      let tripsMigrated = true;
      for (const lt of localTrips) {
        const newTripId = generateId();
        const path = `workspaces/${SHARED_WORKSPACE_ID}/trips`;
        try {
          await setDoc(doc(db, path, newTripId), {
            ...stripUndefined({
              workspaceId: SHARED_WORKSPACE_ID,
              title: lt.title.slice(0, 160),
              scope: lt.scope,
              continent: lt.continent,
              country: lt.country,
              countryCode: lt.countryCode,
              stateCode: lt.stateCode,
              city: lt.city,
              startDate: lt.startDate,
              endDate: lt.endDate,
              notes: lt.notes?.slice(0, 1000),
            }),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          tripIdMap[lt.id] = newTripId;
        } catch {
          tripsMigrated = false;
        }
      }

      let stopsMigrated = true;
      for (const ls of localStops) {
        const mappedTripId = tripIdMap[ls.tripId];
        if (!mappedTripId) continue;
        const stopId = generateId();
        const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${mappedTripId}/stops`;
        try {
          await setDoc(doc(db, path, stopId), {
            ...stripUndefined({
              workspaceId: SHARED_WORKSPACE_ID,
              tripId: mappedTripId,
              date: ls.date,
              period: ls.period,
              arrivalTime: ls.arrivalTime,
              departureTime: ls.departureTime,
              savedPlaceId: ls.savedPlaceId
                ? placeIdMap[ls.savedPlaceId] || ls.savedPlaceId
                : undefined,
              googlePlaceId: ls.googlePlaceId.slice(0, 256),
              name: ls.name.slice(0, 200),
              address: ls.address.slice(0, 400),
              lat: ls.lat,
              lng: ls.lng,
              category: ls.category,
              notes: ls.notes?.slice(0, 600),
              openingHours: ls.openingHours?.slice(0, 7),
              websiteURI: ls.websiteURI?.slice(0, 500),
              ticketUrl: ls.ticketUrl?.slice(0, 500),
              isFree: ls.isFree,
              priceSummary: ls.priceSummary?.slice(0, 200),
              order: ls.order,
            }),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          stopsMigrated = false;
        }
      }

      let hotelsMigrated = true;
      for (const lh of localHotels) {
        const mappedTripId = tripIdMap[lh.tripId];
        if (!mappedTripId) continue;
        const hotelId = generateId();
        const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${mappedTripId}/hotels`;
        try {
          await setDoc(doc(db, path, hotelId), {
            ...stripUndefined({
              workspaceId: SHARED_WORKSPACE_ID,
              tripId: mappedTripId,
              name: lh.name.slice(0, 200),
              address: lh.address.slice(0, 400),
              googlePlaceId: lh.googlePlaceId?.slice(0, 256),
              lat: lh.lat,
              lng: lh.lng,
              checkInDate: lh.checkInDate,
              checkInTime: lh.checkInTime,
              checkOutDate: lh.checkOutDate,
              checkOutTime: lh.checkOutTime,
              notes: lh.notes?.slice(0, 600),
            }),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          hotelsMigrated = false;
        }
      }

      let transportsMigrated = true;
      for (const ltr of localTransports) {
        const mappedTripId = tripIdMap[ltr.tripId];
        if (!mappedTripId) continue;
        const transportId = generateId();
        const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${mappedTripId}/transports`;
        try {
          await setDoc(doc(db, path, transportId), {
            ...stripUndefined({
              workspaceId: SHARED_WORKSPACE_ID,
              tripId: mappedTripId,
              mode: ltr.mode,
              carrier: ltr.carrier.slice(0, 140),
              code: ltr.code?.slice(0, 60),
              origin: ltr.origin.slice(0, 160),
              destination: ltr.destination.slice(0, 160),
              departureDate: ltr.departureDate,
              departureTime: ltr.departureTime,
              arrivalDate: ltr.arrivalDate,
              arrivalTime: ltr.arrivalTime,
              notes: ltr.notes?.slice(0, 600),
            }),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          transportsMigrated = false;
        }
      }

      if (placesMigrated && localPlaces.length > 0) localStorage.removeItem(LOCAL_PLACES_KEY);
      if (tripsMigrated && localTrips.length > 0) localStorage.removeItem(LOCAL_TRIPS_KEY);
      if (stopsMigrated && localStops.length > 0) localStorage.removeItem(LOCAL_STOPS_KEY);
      if (hotelsMigrated && localHotels.length > 0) localStorage.removeItem(LOCAL_HOTELS_KEY);
      if (transportsMigrated && localTransports.length > 0) {
        localStorage.removeItem(LOCAL_TRANSPORTS_KEY);
      }
    };

    void migrate();
  }, []);

  // Real-time Firestore listeners for shared places & trips across all devices
  useEffect(() => {
    const placesPath = `workspaces/${SHARED_WORKSPACE_ID}/places`;
    const tripsPath = `workspaces/${SHARED_WORKSPACE_ID}/trips`;

    const unsubPlaces = onSnapshot(
      collection(db, placesPath),
      (snapshot) => {
        const next: SavedPlace[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              ...(data as Omit<SavedPlace, 'id' | 'createdAt' | 'updatedAt'>),
              id: d.id,
              createdAt: toMillis(data.createdAt),
              updatedAt: toMillis(data.updatedAt),
            };
          })
          .sort((a, b) => b.createdAt - a.createdAt);
        setPlaces(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, placesPath);
      }
    );

    const unsubTrips = onSnapshot(
      collection(db, tripsPath),
      (snapshot) => {
        const next: Trip[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              ...(data as Omit<Trip, 'id' | 'createdAt' | 'updatedAt'>),
              id: d.id,
              createdAt: toMillis(data.createdAt),
              updatedAt: toMillis(data.updatedAt),
            };
          })
          .sort((a, b) => a.startDate.localeCompare(b.startDate));
        setTrips(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, tripsPath);
      }
    );

    return () => {
      unsubPlaces();
      unsubTrips();
    };
  }, []);

  // Real-time Firestore listeners for stops, hotels, and transports of each trip
  useEffect(() => {
    if (trips.length === 0) {
      setStopsByTrip({});
      setHotelsByTrip({});
      setTransportsByTrip({});
      return;
    }

    const activeTripIds = new Set(trips.map((t) => t.id));
    setStopsByTrip((prev) => {
      const next: Record<string, TripStop[]> = {};
      for (const id of Object.keys(prev)) {
        if (activeTripIds.has(id)) next[id] = prev[id];
      }
      return next;
    });
    setHotelsByTrip((prev) => {
      const next: Record<string, TripHotel[]> = {};
      for (const id of Object.keys(prev)) {
        if (activeTripIds.has(id)) next[id] = prev[id];
      }
      return next;
    });
    setTransportsByTrip((prev) => {
      const next: Record<string, TripTransport[]> = {};
      for (const id of Object.keys(prev)) {
        if (activeTripIds.has(id)) next[id] = prev[id];
      }
      return next;
    });

    const unsubs: Array<() => void> = [];

    for (const trip of trips) {
      const stopsPath = `workspaces/${SHARED_WORKSPACE_ID}/trips/${trip.id}/stops`;
      unsubs.push(
        onSnapshot(
          collection(db, stopsPath),
          (snapshot) => {
            const tripStops: TripStop[] = snapshot.docs
              .map((d) => {
                const data = d.data();
                return {
                  ...(data as Omit<TripStop, 'id' | 'createdAt' | 'updatedAt'>),
                  id: d.id,
                  createdAt: toMillis(data.createdAt),
                  updatedAt: toMillis(data.updatedAt),
                };
              })
              .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
            setStopsByTrip((prev) => ({
              ...prev,
              [trip.id]: tripStops,
            }));
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, stopsPath);
          }
        )
      );

      const hotelsPath = `workspaces/${SHARED_WORKSPACE_ID}/trips/${trip.id}/hotels`;
      unsubs.push(
        onSnapshot(
          collection(db, hotelsPath),
          (snapshot) => {
            const tripHotels: TripHotel[] = snapshot.docs
              .map((d) => {
                const data = d.data();
                return {
                  ...(data as Omit<TripHotel, 'id' | 'createdAt' | 'updatedAt'>),
                  id: d.id,
                  createdAt: toMillis(data.createdAt),
                  updatedAt: toMillis(data.updatedAt),
                };
              })
              .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));
            setHotelsByTrip((prev) => ({
              ...prev,
              [trip.id]: tripHotels,
            }));
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, hotelsPath);
          }
        )
      );

      const transportsPath = `workspaces/${SHARED_WORKSPACE_ID}/trips/${trip.id}/transports`;
      unsubs.push(
        onSnapshot(
          collection(db, transportsPath),
          (snapshot) => {
            const tripTransports: TripTransport[] = snapshot.docs
              .map((d) => {
                const data = d.data();
                return {
                  ...(data as Omit<TripTransport, 'id' | 'createdAt' | 'updatedAt'>),
                  id: d.id,
                  createdAt: toMillis(data.createdAt),
                  updatedAt: toMillis(data.updatedAt),
                };
              })
              .sort(
                (a, b) =>
                  a.departureDate.localeCompare(b.departureDate) ||
                  a.departureTime.localeCompare(b.departureTime)
              );
            setTransportsByTrip((prev) => ({
              ...prev,
              [trip.id]: tripTransports,
            }));
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, transportsPath);
          }
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [trips]);

  const addPlace = useCallback(
    async (
      input: Omit<SavedPlace, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt'>
    ): Promise<SavedPlace> => {
      const id = generateId();
      const now = Date.now();
      const path = `workspaces/${SHARED_WORKSPACE_ID}/places`;
      const payload = {
        ...stripUndefined({
          workspaceId: SHARED_WORKSPACE_ID,
          scope: input.scope,
          continent: input.continent.slice(0, 80),
          country: input.country.slice(0, 100),
          countryCode: input.countryCode.slice(0, 10),
          brazilRegion: input.brazilRegion?.slice(0, 60),
          stateCode: input.stateCode?.slice(0, 10),
          stateName: input.stateName?.slice(0, 80),
          city: input.city.slice(0, 120),
          name: input.name.slice(0, 200),
          address: input.address.slice(0, 400),
          googlePlaceId: input.googlePlaceId.slice(0, 256),
          lat: input.lat,
          lng: input.lng,
          category: input.category,
          priority: input.priority,
          rating: input.rating,
          userRatingCount: input.userRatingCount,
          googleMapsURI: input.googleMapsURI?.slice(0, 500),
          websiteURI: input.websiteURI?.slice(0, 500),
          ticketUrl: input.ticketUrl?.slice(0, 500),
          isFree: input.isFree,
          priceLevel: input.priceLevel?.slice(0, 40),
          priceSummary: input.priceSummary?.slice(0, 200),
          openingHours: input.openingHours?.slice(0, 7),
        }),
        reason: (input.reason || '').slice(0, 1200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, path, id), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
      }

      return {
        ...input,
        id,
        workspaceId: SHARED_WORKSPACE_ID,
        createdAt: now,
        updatedAt: now,
      };
    },
    []
  );

  const updatePlace = useCallback(
    async (
      id: string,
      patch: Partial<Pick<SavedPlace, 'category' | 'priority' | 'reason'>>
    ) => {
      const path = `workspaces/${SHARED_WORKSPACE_ID}/places/${id}`;
      try {
        await updateDoc(doc(db, path), {
          ...stripUndefined({
            category: patch.category,
            priority: patch.priority,
          }),
          ...(patch.reason !== undefined
            ? { reason: patch.reason.slice(0, 1200) }
            : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    []
  );

  const deletePlace = useCallback(
    async (id: string) => {
      const targetPlace = places.find((p) => p.id === id);
      const path = `workspaces/${SHARED_WORKSPACE_ID}/places/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }

      // Cascade delete any stops in planned trips that came from this saved place
      const tripsPath = `workspaces/${SHARED_WORKSPACE_ID}/trips`;
      let tripIds = trips.map((t) => t.id);
      try {
        const tripsSnap = await getDocs(collection(db, tripsPath));
        tripIds = tripsSnap.docs.map((d) => d.id);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, tripsPath);
      }

      await Promise.all(
        tripIds.map(async (tripId) => {
          const stopsPath = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/stops`;
          try {
            const stopsSnap = await getDocs(collection(db, stopsPath));
            const deletions = stopsSnap.docs
              .filter((stopDoc) => {
                const stopData = stopDoc.data();
                const matchesSavedId = stopData.savedPlaceId === id;
                const matchesGooglePlaceId =
                  Boolean(targetPlace?.googlePlaceId) &&
                  stopData.googlePlaceId === targetPlace?.googlePlaceId;
                return matchesSavedId || matchesGooglePlaceId;
              })
              .map(async (stopDoc) => {
                const stopPath = `${stopsPath}/${stopDoc.id}`;
                try {
                  await deleteDoc(doc(db, stopPath));
                } catch (error) {
                  handleFirestoreError(error, OperationType.DELETE, stopPath);
                }
              });
            await Promise.all(deletions);
          } catch (error) {
            handleFirestoreError(error, OperationType.LIST, stopsPath);
          }
        })
      );
    },
    [places, trips]
  );

  const createTrip = useCallback(
    async (
      input: Omit<Trip, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt'>
    ): Promise<Trip> => {
      const id = generateId();
      const now = Date.now();
      const path = `workspaces/${SHARED_WORKSPACE_ID}/trips`;

      try {
        await setDoc(doc(db, path, id), {
          ...stripUndefined({
            workspaceId: SHARED_WORKSPACE_ID,
            title: input.title.slice(0, 160),
            scope: input.scope,
            continent: input.continent.slice(0, 80),
            country: input.country.slice(0, 100),
            countryCode: input.countryCode.slice(0, 10),
            stateCode: input.stateCode?.slice(0, 10),
            city: input.city.slice(0, 120),
            startDate: input.startDate,
            endDate: input.endDate,
            notes: input.notes?.slice(0, 1000),
          }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
      }

      return {
        ...input,
        id,
        workspaceId: SHARED_WORKSPACE_ID,
        createdAt: now,
        updatedAt: now,
      };
    },
    []
  );

  const deleteTrip = useCallback(
    async (tripId: string) => {
      for (const s of stopsByTrip[tripId] || []) {
        const stopPath = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/stops/${s.id}`;
        try {
          await deleteDoc(doc(db, stopPath));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, stopPath);
        }
      }

      for (const h of hotelsByTrip[tripId] || []) {
        const hotelPath = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/hotels/${h.id}`;
        try {
          await deleteDoc(doc(db, hotelPath));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, hotelPath);
        }
      }

      for (const tr of transportsByTrip[tripId] || []) {
        const trPath = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/transports/${tr.id}`;
        try {
          await deleteDoc(doc(db, trPath));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, trPath);
        }
      }

      const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [stopsByTrip, hotelsByTrip, transportsByTrip]
  );

  const addStop = useCallback(
    async (
      tripId: string,
      input: Omit<TripStop, 'id' | 'workspaceId' | 'tripId' | 'createdAt' | 'updatedAt'>
    ): Promise<TripStop> => {
      const id = generateId();
      const now = Date.now();
      const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/stops`;

      try {
        await setDoc(doc(db, path, id), {
          ...stripUndefined({
            workspaceId: SHARED_WORKSPACE_ID,
            tripId,
            date: input.date,
            period: input.period,
            arrivalTime: input.arrivalTime,
            departureTime: input.departureTime,
            savedPlaceId: input.savedPlaceId?.slice(0, 128),
            googlePlaceId: input.googlePlaceId.slice(0, 256),
            name: input.name.slice(0, 200),
            address: input.address.slice(0, 400),
            lat: input.lat,
            lng: input.lng,
            category: input.category,
            notes: input.notes?.slice(0, 600),
            openingHours: input.openingHours?.slice(0, 7),
            websiteURI: input.websiteURI?.slice(0, 500),
            ticketUrl: input.ticketUrl?.slice(0, 500),
            isFree: input.isFree,
            priceSummary: input.priceSummary?.slice(0, 200),
            order: input.order,
          }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
      }

      return {
        ...input,
        id,
        tripId,
        workspaceId: SHARED_WORKSPACE_ID,
        createdAt: now,
        updatedAt: now,
      };
    },
    []
  );

  const updateStop = useCallback(
    async (
      tripId: string,
      stopId: string,
      patch: Partial<
        Pick<
          TripStop,
          | 'date'
          | 'period'
          | 'arrivalTime'
          | 'departureTime'
          | 'notes'
          | 'order'
          | 'openingHours'
          | 'websiteURI'
          | 'ticketUrl'
          | 'isFree'
          | 'priceSummary'
        >
      >
    ) => {
      const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/stops/${stopId}`;
      try {
        await updateDoc(doc(db, path), {
          ...stripUndefined({
            date: patch.date,
            period: patch.period,
            arrivalTime: patch.arrivalTime,
            departureTime: patch.departureTime,
            order: patch.order,
            openingHours: patch.openingHours?.slice(0, 7),
            websiteURI: patch.websiteURI?.slice(0, 500),
            ticketUrl: patch.ticketUrl?.slice(0, 500),
            isFree: patch.isFree,
            priceSummary: patch.priceSummary?.slice(0, 200),
          }),
          ...(patch.notes !== undefined
            ? { notes: patch.notes.slice(0, 600) }
            : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    []
  );

  const deleteStop = useCallback(async (tripId: string, stopId: string) => {
    const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/stops/${stopId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, []);

  const addHotel = useCallback(
    async (
      tripId: string,
      input: Omit<TripHotel, 'id' | 'workspaceId' | 'tripId' | 'createdAt' | 'updatedAt'>
    ): Promise<TripHotel> => {
      const id = generateId();
      const now = Date.now();
      const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/hotels`;

      try {
        await setDoc(doc(db, path, id), {
          ...stripUndefined({
            workspaceId: SHARED_WORKSPACE_ID,
            tripId,
            name: input.name.slice(0, 200),
            address: input.address.slice(0, 400),
            googlePlaceId: input.googlePlaceId?.slice(0, 256),
            lat: input.lat,
            lng: input.lng,
            checkInDate: input.checkInDate,
            checkInTime: input.checkInTime,
            checkOutDate: input.checkOutDate,
            checkOutTime: input.checkOutTime,
            notes: input.notes?.slice(0, 600),
          }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
      }

      return {
        ...input,
        id,
        tripId,
        workspaceId: SHARED_WORKSPACE_ID,
        createdAt: now,
        updatedAt: now,
      };
    },
    []
  );

  const deleteHotel = useCallback(async (tripId: string, hotelId: string) => {
    const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/hotels/${hotelId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, []);

  const addTransport = useCallback(
    async (
      tripId: string,
      input: Omit<TripTransport, 'id' | 'workspaceId' | 'tripId' | 'createdAt' | 'updatedAt'>
    ): Promise<TripTransport> => {
      const id = generateId();
      const now = Date.now();
      const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/transports`;

      try {
        await setDoc(doc(db, path, id), {
          ...stripUndefined({
            workspaceId: SHARED_WORKSPACE_ID,
            tripId,
            mode: input.mode,
            carrier: input.carrier.slice(0, 140),
            code: input.code?.slice(0, 60),
            origin: input.origin.slice(0, 160),
            destination: input.destination.slice(0, 160),
            departureDate: input.departureDate,
            departureTime: input.departureTime,
            arrivalDate: input.arrivalDate,
            arrivalTime: input.arrivalTime,
            notes: input.notes?.slice(0, 600),
          }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `${path}/${id}`);
      }

      return {
        ...input,
        id,
        tripId,
        workspaceId: SHARED_WORKSPACE_ID,
        createdAt: now,
        updatedAt: now,
      };
    },
    []
  );

  const deleteTransport = useCallback(async (tripId: string, transportId: string) => {
    const path = `workspaces/${SHARED_WORKSPACE_ID}/trips/${tripId}/transports/${transportId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, []);

  return {
    places,
    trips,
    stopsByTrip,
    hotelsByTrip,
    transportsByTrip,
    addPlace,
    updatePlace,
    deletePlace,
    createTrip,
    deleteTrip,
    addStop,
    updateStop,
    deleteStop,
    addHotel,
    deleteHotel,
    addTransport,
    deleteTransport,
  };
}
