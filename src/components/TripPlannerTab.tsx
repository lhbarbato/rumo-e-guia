import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BedDouble,
  Bus,
  Calendar,
  Car,
  Clock,
  ExternalLink,
  Footprints,
  MapPin,
  Moon,
  Plane,
  Plus,
  Route as RouteIcon,
  Search,
  Ship,
  Sun,
  Sunrise,
  Ticket,
  TrainFront,
  Trash2,
  X,
} from 'lucide-react';
import {
  BRAZIL_STATES,
  COUNTRIES,
  countryCodeToFlag,
  getCountryCoverImage,
  getCountryFlag,
} from '../data/destinations';
import { useDayRoutes } from '../hooks/useDayRoutes';
import {
  CATEGORY_LABELS,
  DayPeriod,
  PERIOD_LABELS,
  PlaceCategory,
  SavedPlace,
  ScopeType,
  TRANSPORT_MODE_LABELS,
  TransportMode,
  Trip,
  TripHotel,
  TripStop,
  TripTransport,
} from '../types/travel';
import {
  formatDistance,
  formatDuration,
  formatPlaceMoney,
  generateTripDays,
  getOpeningHoursForDate,
  notifyQuotaExceededIfApplicable,
} from '../utils/geo';
import { TripDayMap } from './TripDayMap';

interface TripPlannerTabProps {
  places: SavedPlace[];
  trips: Trip[];
  stopsByTrip: Record<string, TripStop[]>;
  hotelsByTrip: Record<string, TripHotel[]>;
  transportsByTrip: Record<string, TripTransport[]>;
  initialCreateFromPlace: SavedPlace | null;
  selectedTripIdFromOutside: string | null;
  onClearExternalTripRequest: () => void;
  onCreateTrip: (
    trip: Omit<Trip, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt'>
  ) => Promise<Trip>;
  onDeleteTrip: (tripId: string) => Promise<void>;
  onAddStop: (
    tripId: string,
    stop: Omit<TripStop, 'id' | 'workspaceId' | 'tripId' | 'createdAt' | 'updatedAt'>
  ) => Promise<TripStop>;
  onUpdateStop: (
    tripId: string,
    stopId: string,
    patch: Partial<
      Pick<
        TripStop,
        | 'date'
        | 'period'
        | 'notes'
        | 'order'
        | 'openingHours'
        | 'websiteURI'
        | 'ticketUrl'
        | 'isFree'
        | 'priceSummary'
      >
    >
  ) => Promise<void>;
  onDeleteStop: (tripId: string, stopId: string) => Promise<void>;
  onAddHotel: (
    tripId: string,
    hotel: Omit<TripHotel, 'id' | 'workspaceId' | 'tripId' | 'createdAt' | 'updatedAt'>
  ) => Promise<TripHotel>;
  onDeleteHotel: (tripId: string, hotelId: string) => Promise<void>;
  onAddTransport: (
    tripId: string,
    transport: Omit<TripTransport, 'id' | 'workspaceId' | 'tripId' | 'createdAt' | 'updatedAt'>
  ) => Promise<TripTransport>;
  onDeleteTransport: (tripId: string, transportId: string) => Promise<void>;
}

const TRANSPORT_MODES: TransportMode[] = [
  'flight',
  'bus',
  'train',
  'car',
  'ferry',
  'other',
];

function inferCategory(types?: string[] | null): PlaceCategory {
  const typesStr = (types || []).join(' ').toLowerCase();
  if (typesStr.includes('restaurant') || typesStr.includes('food')) return 'restaurant';
  if (typesStr.includes('museum') || typesStr.includes('art_gallery')) return 'museum';
  if (typesStr.includes('cafe') || typesStr.includes('bakery')) return 'cafe';
  if (typesStr.includes('park')) return 'park';
  if (typesStr.includes('shopping') || typesStr.includes('store')) return 'shopping';
  if (typesStr.includes('bar') || typesStr.includes('night_club')) return 'nightlife';
  return 'attraction';
}

function summarizeGooglePrice(gp: google.maps.places.Place): {
  isFree?: boolean;
  priceSummary?: string;
} {
  const level = gp.priceLevel ? String(gp.priceLevel) : '';
  if (level === 'FREE') {
    return { isFree: true, priceSummary: 'Entrada gratuita' };
  }
  const start = formatPlaceMoney(gp.priceRange?.startPrice);
  const end = formatPlaceMoney(gp.priceRange?.endPrice);
  if (start && end) {
    return { isFree: false, priceSummary: `Faixa média: ${start} – ${end}` };
  }
  if (start) {
    return { isFree: false, priceSummary: `A partir de ${start}` };
  }
  return {};
}

export const TripPlannerTab: React.FC<TripPlannerTabProps> = ({
  places,
  trips,
  stopsByTrip,
  hotelsByTrip,
  transportsByTrip,
  initialCreateFromPlace,
  selectedTripIdFromOutside,
  onClearExternalTripRequest,
  onCreateTrip,
  onDeleteTrip,
  onAddStop,
  onUpdateStop,
  onDeleteStop,
  onAddHotel,
  onDeleteHotel,
  onAddTransport,
  onDeleteTransport,
}) => {
  const placesLib = useMapsLibrary('places');

  const [activeTripId, setActiveTripId] = useState<string | null>(
    trips[0]?.id || null
  );
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  // Create Trip Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newScope, setNewScope] = useState<ScopeType>('national');
  const [newCountry, setNewCountry] = useState('Brasil');
  const [newCountryCode, setNewCountryCode] = useState('BR');
  const [newContinent, setNewContinent] = useState('América do Sul');
  const [newStateCode, setNewStateCode] = useState('RJ');
  const [newCity, setNewCity] = useState('Rio de Janeiro');
  const [newStartDate, setNewStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [newEndDate, setNewEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 10);
    return d.toISOString().slice(0, 10);
  });
  const [creatingTrip, setCreatingTrip] = useState(false);

  // Optional initial Hotel & Transport during trip creation
  const [includeInitialHotel, setIncludeInitialHotel] = useState(false);
  const [initHotelName, setInitHotelName] = useState('');
  const [initHotelAddress, setInitHotelAddress] = useState('');
  const [initHotelCheckInTime, setInitHotelCheckInTime] = useState('14:00');
  const [initHotelCheckOutTime, setInitHotelCheckOutTime] = useState('12:00');

  const [includeInitialTransport, setIncludeInitialTransport] = useState(false);
  const [initTransportMode, setInitTransportMode] = useState<TransportMode>('flight');
  const [initTransportCarrier, setInitTransportCarrier] = useState('');
  const [initTransportCode, setInitTransportCode] = useState('');
  const [initTransportOrigin, setInitTransportOrigin] = useState('');
  const [initTransportDepTime, setInitTransportDepTime] = useState('08:00');
  const [initTransportArrTime, setInitTransportArrTime] = useState('11:00');

  // Add Hotel Modal inside active trip
  const [showHotelModal, setShowHotelModal] = useState(false);
  const [hotelQuery, setHotelQuery] = useState('');
  const [hotelResults, setHotelResults] = useState<google.maps.places.Place[]>([]);
  const [searchingHotel, setSearchingHotel] = useState(false);
  const [hotelName, setHotelName] = useState('');
  const [hotelAddress, setHotelAddress] = useState('');
  const [hotelGooglePlaceId, setHotelGooglePlaceId] = useState<string | undefined>();
  const [hotelLat, setHotelLat] = useState<number | undefined>();
  const [hotelLng, setHotelLng] = useState<number | undefined>();
  const [hotelCheckInDate, setHotelCheckInDate] = useState('');
  const [hotelCheckInTime, setHotelCheckInTime] = useState('14:00');
  const [hotelCheckOutDate, setHotelCheckOutDate] = useState('');
  const [hotelCheckOutTime, setHotelCheckOutTime] = useState('12:00');
  const [hotelNotes, setHotelNotes] = useState('');
  const [savingHotel, setSavingHotel] = useState(false);

  // Add Transport Modal inside active trip
  const [showTransportModal, setShowTransportModal] = useState(false);
  const [trMode, setTrMode] = useState<TransportMode>('flight');
  const [trCarrier, setTrCarrier] = useState('');
  const [trCode, setTrCode] = useState('');
  const [trOrigin, setTrOrigin] = useState('');
  const [trDestination, setTrDestination] = useState('');
  const [trDepDate, setTrDepDate] = useState('');
  const [trDepTime, setTrDepTime] = useState('08:00');
  const [trArrDate, setTrArrDate] = useState('');
  const [trArrTime, setTrArrTime] = useState('11:00');
  const [trNotes, setTrNotes] = useState('');
  const [savingTransport, setSavingTransport] = useState(false);

  // Add Stop Picker (Period only — no manual arrival/departure time!)
  const [addStopPeriod, setAddStopPeriod] = useState<DayPeriod>('morning');
  const [mapsQuery, setMapsQuery] = useState('');
  const [mapsResults, setMapsResults] = useState<google.maps.places.Place[]>([]);
  const [searchingMaps, setSearchingMaps] = useState(false);

  const hydratedStopIdsRef = useRef<Set<string>>(new Set());

  // Sync external selection from PlacesExplorerTab
  useEffect(() => {
    if (selectedTripIdFromOutside && selectedTripIdFromOutside !== '__new__') {
      setActiveTripId(selectedTripIdFromOutside);
      setSelectedDayIndex(0);
      onClearExternalTripRequest();
    } else if (initialCreateFromPlace && selectedTripIdFromOutside === '__new__') {
      setNewScope(initialCreateFromPlace.scope);
      setNewCountry(initialCreateFromPlace.country);
      setNewCountryCode(initialCreateFromPlace.countryCode);
      setNewContinent(initialCreateFromPlace.continent);
      setNewStateCode(initialCreateFromPlace.stateCode || 'SP');
      setNewCity(initialCreateFromPlace.city);
      setNewTitle(`Viagem para ${initialCreateFromPlace.city}`);
      setShowCreateModal(true);
      onClearExternalTripRequest();
    }
  }, [
    selectedTripIdFromOutside,
    initialCreateFromPlace,
    onClearExternalTripRequest,
  ]);

  useEffect(() => {
    if (!activeTripId && trips.length > 0) {
      setActiveTripId(trips[0].id);
    } else if (activeTripId && !trips.some((t) => t.id === activeTripId)) {
      setActiveTripId(trips[0]?.id || null);
    }
  }, [trips, activeTripId]);

  const activeTrip = useMemo(
    () => trips.find((t) => t.id === activeTripId) || null,
    [trips, activeTripId]
  );

  const tripDays = useMemo(() => {
    if (!activeTrip) return [];
    return generateTripDays(activeTrip.startDate, activeTrip.endDate);
  }, [activeTrip]);

  useEffect(() => {
    if (selectedDayIndex >= tripDays.length) {
      setSelectedDayIndex(0);
    }
  }, [tripDays.length, selectedDayIndex]);

  const currentDay = tripDays[selectedDayIndex] || null;

  const activeTripStops = useMemo(() => {
    if (!activeTrip) return [];
    return stopsByTrip[activeTrip.id] || [];
  }, [activeTrip, stopsByTrip]);

  const activeTripHotels = useMemo(() => {
    if (!activeTrip) return [];
    return hotelsByTrip[activeTrip.id] || [];
  }, [activeTrip, hotelsByTrip]);

  const activeTripTransports = useMemo(() => {
    if (!activeTrip) return [];
    return transportsByTrip[activeTrip.id] || [];
  }, [activeTrip, transportsByTrip]);

  const currentDayStops = useMemo(() => {
    if (!currentDay) return [];
    const periodOrder: Record<DayPeriod, number> = {
      morning: 0,
      afternoon: 1,
      night: 2,
    };
    return activeTripStops
      .filter((s) => s.date === currentDay.date)
      .sort((a, b) => {
        if (periodOrder[a.period] !== periodOrder[b.period]) {
          return periodOrder[a.period] - periodOrder[b.period];
        }
        return (a.order ?? 0) - (b.order ?? 0);
      });
  }, [activeTripStops, currentDay]);

  // Backfill openingHours / pricing for stops that don't have it yet
  useEffect(() => {
    if (!placesLib || !activeTrip || currentDayStops.length === 0) return;

    for (const stop of currentDayStops) {
      if (
        (stop.openingHours && stop.openingHours.length > 0) ||
        hydratedStopIdsRef.current.has(stop.id) ||
        !stop.googlePlaceId ||
        stop.googlePlaceId.startsWith('gmp_')
      ) {
        continue;
      }

      hydratedStopIdsRef.current.add(stop.id);
      const savedMatch = places.find(
        (p) =>
          p.id === stop.savedPlaceId || p.googlePlaceId === stop.googlePlaceId
      );
      if (savedMatch?.openingHours && savedMatch.openingHours.length > 0) {
        void onUpdateStop(activeTrip.id, stop.id, {
          openingHours: savedMatch.openingHours,
          websiteURI: savedMatch.websiteURI,
          ticketUrl: savedMatch.ticketUrl,
          isFree: savedMatch.isFree,
          priceSummary: savedMatch.priceSummary,
        });
        continue;
      }

      const gp = new placesLib.Place({ id: stop.googlePlaceId });
      gp.fetchFields({
        fields: ['regularOpeningHours', 'websiteURI', 'priceLevel', 'priceRange'],
      })
        .then(() => {
          const hours = gp.regularOpeningHours?.weekdayDescriptions
            ? [...gp.regularOpeningHours.weekdayDescriptions]
            : undefined;
          const price = summarizeGooglePrice(gp);
          if (hours || gp.websiteURI || price.priceSummary) {
            void onUpdateStop(activeTrip.id, stop.id, {
              ...(hours ? { openingHours: hours } : {}),
              ...(gp.websiteURI ? { websiteURI: gp.websiteURI } : {}),
              ...(price.isFree !== undefined ? { isFree: price.isFree } : {}),
              ...(price.priceSummary ? { priceSummary: price.priceSummary } : {}),
            });
          }
        })
        .catch(() => {
          // Ignore silent backfill errors
        });
    }
  }, [placesLib, activeTrip, currentDayStops, places, onUpdateStop]);

  const { legsByPair, buildCacheKey } = useDayRoutes(currentDayStops);

  // Auto-pull saved places matching the trip's city
  const citySavedPlaces = useMemo(() => {
    if (!activeTrip) return [];
    const targetCity = activeTrip.city.trim().toLowerCase();
    const targetCountry = activeTrip.country.trim().toLowerCase();

    const exactCity = places.filter(
      (p) =>
        p.city.trim().toLowerCase() === targetCity ||
        p.city.trim().toLowerCase().includes(targetCity) ||
        targetCity.includes(p.city.trim().toLowerCase())
    );
    if (exactCity.length > 0) return exactCity;

    return places.filter((p) => p.country.trim().toLowerCase() === targetCountry);
  }, [places, activeTrip]);

  const fallbackCenter = useMemo(() => {
    if (citySavedPlaces[0]) {
      return { lat: citySavedPlaces[0].lat, lng: citySavedPlaces[0].lng };
    }
    if (activeTrip) {
      for (const st of BRAZIL_STATES) {
        const c = st.cities.find(
          (city) => city.name.toLowerCase() === activeTrip.city.toLowerCase()
        );
        if (c) return { lat: c.lat, lng: c.lng };
      }
      for (const country of COUNTRIES) {
        const c = country.cities.find(
          (city) => city.name.toLowerCase() === activeTrip.city.toLowerCase()
        );
        if (c) return { lat: c.lat, lng: c.lng };
      }
    }
    return { lat: -22.9068, lng: -43.1729 };
  }, [citySavedPlaces, activeTrip]);

  // Logistics matching the currently selected Day
  const currentDayHotelEvents = useMemo(() => {
    if (!currentDay) return [];
    const events: Array<{ hotel: TripHotel; type: 'checkin' | 'checkout' | 'staying' }> = [];
    for (const h of activeTripHotels) {
      if (h.checkInDate === currentDay.date) {
        events.push({ hotel: h, type: 'checkin' });
      } else if (h.checkOutDate === currentDay.date) {
        events.push({ hotel: h, type: 'checkout' });
      }
    }
    return events;
  }, [activeTripHotels, currentDay]);

  const currentDayTransports = useMemo(() => {
    if (!currentDay) return [];
    return activeTripTransports.filter(
      (tr) =>
        tr.departureDate === currentDay.date || tr.arrivalDate === currentDay.date
    );
  }, [activeTripTransports, currentDay]);

  const handleCreateTripSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newCity.trim() || !newStartDate || !newEndDate) return;

    setCreatingTrip(true);
    try {
      const stateObj = BRAZIL_STATES.find((s) => s.code === newStateCode);
      let resolvedCountryName = newScope === 'national' ? 'Brasil' : newCountry.trim();
      let resolvedCountryCode = newScope === 'national' ? 'BR' : newCountryCode;
      let resolvedContinent = newScope === 'national' ? 'América do Sul' : newContinent;

      if (newScope === 'international' && placesLib && resolvedCountryName) {
        const staticMatch = COUNTRIES.find(
          (c) => c.name.toLowerCase() === resolvedCountryName.toLowerCase()
        );
        if (staticMatch) {
          resolvedCountryCode = staticMatch.code;
          resolvedContinent = staticMatch.continent;
        } else {
          try {
            const { places: found } = await placesLib.Place.searchByText({
              textQuery: resolvedCountryName,
              fields: ['addressComponents', 'displayName'],
              maxResultCount: 1,
              language: 'pt-BR',
            });
            const comp = found?.[0]?.addressComponents?.find((c) =>
              c.types.includes('country')
            );
            if (comp?.shortText) resolvedCountryCode = comp.shortText.toUpperCase();
            if (comp?.longText) resolvedCountryName = comp.longText;
          } catch {
            // keep user input
          }
        }
      }

      const finalEndDate = newEndDate < newStartDate ? newStartDate : newEndDate;

      const created = await onCreateTrip({
        title: newTitle.trim(),
        scope: newScope,
        continent: resolvedContinent,
        country: resolvedCountryName || 'Internacional',
        countryCode: resolvedCountryCode || 'INT',
        stateCode: newScope === 'national' ? stateObj?.code : undefined,
        city: newCity.trim(),
        startDate: newStartDate,
        endDate: finalEndDate,
      });

      if (includeInitialHotel && initHotelName.trim()) {
        await onAddHotel(created.id, {
          name: initHotelName.trim(),
          address: initHotelAddress.trim() || `${newCity.trim()}, ${resolvedCountryName}`,
          checkInDate: newStartDate,
          checkInTime: initHotelCheckInTime || '14:00',
          checkOutDate: finalEndDate,
          checkOutTime: initHotelCheckOutTime || '12:00',
        });
      }

      if (includeInitialTransport && initTransportCarrier.trim()) {
        await onAddTransport(created.id, {
          mode: initTransportMode,
          carrier: initTransportCarrier.trim(),
          code: initTransportCode.trim() || undefined,
          origin: initTransportOrigin.trim() || 'Origem',
          destination: newCity.trim(),
          departureDate: newStartDate,
          departureTime: initTransportDepTime || '08:00',
          arrivalDate: newStartDate,
          arrivalTime: initTransportArrTime || '11:00',
        });
      }

      setActiveTripId(created.id);
      setSelectedDayIndex(0);
      setShowCreateModal(false);
      setNewTitle('');
      setIncludeInitialHotel(false);
      setInitHotelName('');
      setInitHotelAddress('');
      setIncludeInitialTransport(false);
      setInitTransportCarrier('');
      setInitTransportCode('');
      setInitTransportOrigin('');
    } finally {
      setCreatingTrip(false);
    }
  };

  const handleAddSavedPlaceToDay = async (place: SavedPlace) => {
    if (!activeTrip || !currentDay) return;
    await onAddStop(activeTrip.id, {
      date: currentDay.date,
      period: addStopPeriod,
      savedPlaceId: place.id,
      googlePlaceId: place.googlePlaceId,
      name: place.name,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
      category: place.category,
      notes: place.reason,
      openingHours: place.openingHours,
      websiteURI: place.websiteURI,
      ticketUrl: place.ticketUrl,
      isFree: place.isFree,
      priceSummary: place.priceSummary,
      order: currentDayStops.length,
    });
  };

  const handleSearchGoogleMapsForDay = async () => {
    if (!placesLib || !activeTrip || !mapsQuery.trim()) return;
    setSearchingMaps(true);
    try {
      const { places: res } = await placesLib.Place.searchByText({
        textQuery: `${mapsQuery.trim()} em ${activeTrip.city}, ${activeTrip.country}`,
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'types',
          'regularOpeningHours',
          'websiteURI',
          'priceLevel',
          'priceRange',
        ],
        locationBias: {
          center: fallbackCenter,
          radius: 30000,
        },
        maxResultCount: 5,
        language: 'pt-BR',
      });
      setMapsResults(res || []);
    } catch (err) {
      notifyQuotaExceededIfApplicable(err);
    } finally {
      setSearchingMaps(false);
    }
  };

  const handleAddGooglePlaceToDay = async (gp: google.maps.places.Place) => {
    if (!activeTrip || !currentDay || !gp.location) return;
    const price = summarizeGooglePrice(gp);
    const openingHours = gp.regularOpeningHours?.weekdayDescriptions
      ? [...gp.regularOpeningHours.weekdayDescriptions]
      : undefined;

    await onAddStop(activeTrip.id, {
      date: currentDay.date,
      period: addStopPeriod,
      googlePlaceId: gp.id || `gmp_${Date.now()}`,
      name: gp.displayName || 'Lugar no Google Maps',
      address: gp.formattedAddress || activeTrip.city,
      lat: gp.location.lat(),
      lng: gp.location.lng(),
      category: inferCategory(gp.types),
      openingHours,
      websiteURI: gp.websiteURI || undefined,
      ticketUrl: gp.websiteURI || undefined,
      isFree: price.isFree,
      priceSummary: price.priceSummary,
      order: currentDayStops.length,
    });
    setMapsResults([]);
    setMapsQuery('');
  };

  const handleMoveStopInPeriod = async (
    periodStops: TripStop[],
    indexInPeriod: number,
    direction: -1 | 1
  ) => {
    if (!activeTrip) return;
    const targetIdx = indexInPeriod + direction;
    if (targetIdx < 0 || targetIdx >= periodStops.length) return;

    const current = periodStops[indexInPeriod];
    const swapWith = periodStops[targetIdx];

    const currentOrder = current.order ?? indexInPeriod;
    const swapOrder =
      swapWith.order === currentOrder
        ? targetIdx
        : (swapWith.order ?? targetIdx);

    await Promise.all([
      onUpdateStop(activeTrip.id, current.id, { order: swapOrder }),
      onUpdateStop(activeTrip.id, swapWith.id, {
        order: swapOrder === currentOrder ? indexInPeriod : currentOrder,
      }),
    ]);
  };

  const handleSearchHotelInMaps = async () => {
    if (!placesLib || !activeTrip || !hotelQuery.trim()) return;
    setSearchingHotel(true);
    try {
      const { places: res } = await placesLib.Place.searchByText({
        textQuery: `${hotelQuery.trim()} hotel em ${activeTrip.city}, ${activeTrip.country}`,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        locationBias: {
          center: fallbackCenter,
          radius: 30000,
        },
        maxResultCount: 5,
        language: 'pt-BR',
      });
      setHotelResults(res || []);
    } catch (err) {
      notifyQuotaExceededIfApplicable(err);
    } finally {
      setSearchingHotel(false);
    }
  };

  const openHotelModalForTrip = () => {
    if (!activeTrip) return;
    setHotelQuery('');
    setHotelResults([]);
    setHotelName('');
    setHotelAddress('');
    setHotelGooglePlaceId(undefined);
    setHotelLat(undefined);
    setHotelLng(undefined);
    setHotelCheckInDate(activeTrip.startDate);
    setHotelCheckInTime('14:00');
    setHotelCheckOutDate(activeTrip.endDate);
    setHotelCheckOutTime('12:00');
    setHotelNotes('');
    setShowHotelModal(true);
  };

  const handleSaveHotel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !hotelName.trim()) return;
    setSavingHotel(true);
    try {
      await onAddHotel(activeTrip.id, {
        name: hotelName.trim(),
        address: hotelAddress.trim() || `${activeTrip.city}, ${activeTrip.country}`,
        googlePlaceId: hotelGooglePlaceId,
        lat: hotelLat,
        lng: hotelLng,
        checkInDate: hotelCheckInDate || activeTrip.startDate,
        checkInTime: hotelCheckInTime || '14:00',
        checkOutDate: hotelCheckOutDate || activeTrip.endDate,
        checkOutTime: hotelCheckOutTime || '12:00',
        notes: hotelNotes.trim() || undefined,
      });
      setShowHotelModal(false);
    } finally {
      setSavingHotel(false);
    }
  };

  const openTransportModalForTrip = () => {
    if (!activeTrip) return;
    setTrMode('flight');
    setTrCarrier('');
    setTrCode('');
    setTrOrigin('');
    setTrDestination(activeTrip.city);
    setTrDepDate(activeTrip.startDate);
    setTrDepTime('08:00');
    setTrArrDate(activeTrip.startDate);
    setTrArrTime('11:00');
    setTrNotes('');
    setShowTransportModal(true);
  };

  const handleSaveTransport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !trCarrier.trim() || !trOrigin.trim() || !trDestination.trim()) {
      return;
    }
    setSavingTransport(true);
    try {
      await onAddTransport(activeTrip.id, {
        mode: trMode,
        carrier: trCarrier.trim(),
        code: trCode.trim() || undefined,
        origin: trOrigin.trim(),
        destination: trDestination.trim(),
        departureDate: trDepDate || activeTrip.startDate,
        departureTime: trDepTime || '08:00',
        arrivalDate: trArrDate || trDepDate || activeTrip.startDate,
        arrivalTime: trArrTime || '11:00',
        notes: trNotes.trim() || undefined,
      });
      setShowTransportModal(false);
    } finally {
      setSavingTransport(false);
    }
  };

  const renderPeriodIcon = (period: DayPeriod) => {
    if (period === 'morning') return <Sunrise className="h-4 w-4 text-amber-500" />;
    if (period === 'afternoon') return <Sun className="h-4 w-4 text-orange-500" />;
    return <Moon className="h-4 w-4 text-indigo-500" />;
  };

  const renderTransportIcon = (mode: TransportMode) => {
    if (mode === 'flight') return <Plane className="h-4 w-4 text-sky-600 shrink-0" />;
    if (mode === 'bus') return <Bus className="h-4 w-4 text-emerald-600 shrink-0" />;
    if (mode === 'train') return <TrainFront className="h-4 w-4 text-indigo-600 shrink-0" />;
    if (mode === 'ferry') return <Ship className="h-4 w-4 text-cyan-600 shrink-0" />;
    return <Car className="h-4 w-4 text-amber-600 shrink-0" />;
  };

  return (
    <div className="space-y-6">
      {/* Header & Trips Strip */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Planejar Viagem &amp; Guias por Dia
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Organize hospedagem, voos e ônibus, puxe seus lugares favoritos com o
              horário de funcionamento do dia exato e calcule rotas automaticamente.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nova Viagem
          </button>
        </div>

        {trips.length > 0 && (
          <div className="flex flex-wrap gap-2.5 pt-1">
            {trips.map((trip) => {
              const active = trip.id === activeTrip?.id;
              const flag = getCountryFlag(trip.country, trip.countryCode);
              const stopCount = (stopsByTrip[trip.id] || []).length;
              return (
                <div
                  key={trip.id}
                  className={`group flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-all ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTripId(trip.id);
                      setSelectedDayIndex(0);
                    }}
                    className="text-left cursor-pointer"
                  >
                    <p className="text-sm font-bold leading-snug">
                      {flag} {trip.title}
                    </p>
                    <p
                      className={`text-[11px] tabular-nums mt-0.5 ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {trip.city} · {trip.startDate} → {trip.endDate} · {stopCount} paradas
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteTrip(trip.id)}
                    title="Excluir viagem"
                    className={`p-1 rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'text-slate-400 hover:text-rose-300 hover:bg-slate-800'
                        : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Empty State if no trips */}
      {!activeTrip ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center max-w-2xl mx-auto">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Calendar className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">
            Comece seu primeiro guia de viagem
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Escolha a cidade, as datas de ida e volta, adicione seu hotel, voo ou ônibus, e
            monte cada dia dividido em Manhã, Tarde e Noite com horários de funcionamento
            automáticos.
          </p>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Criar primeira viagem
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Selected Trip Cover Header + Day Tabs */}
          <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="relative h-40 w-full bg-slate-900">
              <img
                src={getCountryCoverImage(activeTrip.country, activeTrip.continent)}
                alt={`${activeTrip.city}, ${activeTrip.country}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />
              <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
                <div>
                  <p className="text-xs font-medium text-sky-200">
                    {getCountryFlag(activeTrip.country, activeTrip.countryCode)}{' '}
                    {activeTrip.city}, {activeTrip.country} · {tripDays.length} dias de
                    roteiro
                  </p>
                  <h2 className="text-2xl font-extrabold tracking-tight mt-0.5">
                    {activeTrip.title}
                  </h2>
                </div>
                <p className="text-xs font-mono text-slate-200 tabular-nums">
                  {activeTrip.startDate} até {activeTrip.endDate}
                </p>
              </div>
            </div>

            {/* Horizontal Day Selector */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2 overflow-x-auto">
              {tripDays.map((day, idx) => {
                const isActive = idx === selectedDayIndex;
                const count = activeTripStops.filter((s) => s.date === day.date).length;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setSelectedDayIndex(idx)}
                    className={`rounded-xl px-3.5 py-2 text-left transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                      isActive
                        ? 'bg-white border-sky-600 text-slate-900 shadow-sm ring-1 ring-sky-600/20'
                        : 'bg-white/60 border-slate-200 text-slate-600 hover:bg-white'
                    }`}
                  >
                    <p className="text-xs font-bold">
                      Dia {day.dayNumber} · {day.shortWeekday}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {day.formattedDate} · {count} locais
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Trip Logistics: Hotels & Flights / Buses / Transport */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Hotels Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BedDouble className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Hospedagem &amp; Hotel
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={openHotelModalForTrip}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar hotel
                </button>
              </div>

              {activeTripHotels.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
                  Nenhum hotel cadastrado ainda. Registre o nome, horário de check-in e
                  horário de saída.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeTripHotels.map((hotel) => (
                    <div
                      key={hotel.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {hotel.name}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{hotel.address}</p>
                        <p className="text-xs font-medium text-indigo-800 tabular-nums">
                          Check-in: {hotel.checkInDate} às {hotel.checkInTime} · Saída:{' '}
                          {hotel.checkOutDate} às {hotel.checkOutTime}
                        </p>
                        {hotel.notes && (
                          <p className="text-[11px] text-slate-600">{hotel.notes}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteHotel(activeTrip.id, hotel.id)}
                        title="Remover hotel"
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Transports Card (Flights / Bus / Train / etc.) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Plane className="h-4 w-4 text-sky-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Voos, Ônibus &amp; Deslocamentos
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={openTransportModalForTrip}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar transporte
                </button>
              </div>

              {activeTripTransports.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
                  Adicione voos, passagens de ônibus, trem ou deslocamentos de ida e volta
                  com horários.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeTripTransports.map((tr) => (
                    <div
                      key={tr.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="mt-0.5">{renderTransportIcon(tr.mode)}</div>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {TRANSPORT_MODE_LABELS[tr.mode]} · {tr.carrier}
                            {tr.code ? ` (${tr.code})` : ''}
                          </p>
                          <p className="text-xs text-slate-700 truncate">
                            {tr.origin} → {tr.destination}
                          </p>
                          <p className="text-xs font-medium text-sky-800 tabular-nums">
                            Ida: {tr.departureDate} às {tr.departureTime} · Chegada:{' '}
                            {tr.arrivalDate} às {tr.arrivalTime}
                          </p>
                          {tr.notes && (
                            <p className="text-[11px] text-slate-600">{tr.notes}</p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteTransport(activeTrip.id, tr.id)}
                        title="Remover transporte"
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Main Split Workspace */}
          {currentDay && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Day Schedule (Morning, Afternoon, Night + Weekday Opening Hours + Distances) */}
              <div className="lg:col-span-7 space-y-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        Dia {currentDay.dayNumber} · {currentDay.weekday}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {currentDay.formattedDate} · Os horários de abertura abaixo são
                        puxados automaticamente para {currentDay.weekday}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-slate-600 tabular-nums">
                      {currentDayStops.length} paradas planejadas
                    </span>
                  </div>

                  {/* Logistics events happening on this exact date */}
                  {(currentDayHotelEvents.length > 0 || currentDayTransports.length > 0) && (
                    <div className="py-3 border-b border-slate-100 space-y-2">
                      {currentDayTransports.map((tr) => (
                        <div
                          key={tr.id}
                          className="flex items-center gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs text-sky-950"
                        >
                          {renderTransportIcon(tr.mode)}
                          <span className="font-bold">
                            {TRANSPORT_MODE_LABELS[tr.mode]} {tr.carrier}
                            {tr.code ? ` (${tr.code})` : ''}:
                          </span>
                          <span className="truncate">
                            {tr.origin} → {tr.destination}
                          </span>
                          <span className="ml-auto font-mono font-semibold tabular-nums shrink-0">
                            {tr.departureDate === currentDay.date
                              ? `Partida ${tr.departureTime}`
                              : `Chegada ${tr.arrivalTime}`}
                          </span>
                        </div>
                      ))}
                      {currentDayHotelEvents.map((ev) => (
                        <div
                          key={`${ev.hotel.id}_${ev.type}`}
                          className="flex items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs text-indigo-950"
                        >
                          <BedDouble className="h-4 w-4 text-indigo-600 shrink-0" />
                          <span className="font-bold">
                            {ev.type === 'checkin' ? 'Check-in no hotel:' : 'Saída do hotel:'}
                          </span>
                          <span className="truncate">{ev.hotel.name}</span>
                          <span className="ml-auto font-mono font-semibold tabular-nums shrink-0">
                            {ev.type === 'checkin'
                              ? ev.hotel.checkInTime
                              : ev.hotel.checkOutTime}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Morning, Afternoon, Night Sections (NO manual arrival/departure inputs!) */}
                  <div className="divide-y divide-slate-100">
                    {(['morning', 'afternoon', 'night'] as DayPeriod[]).map((period) => {
                      const periodStops = currentDayStops.filter(
                        (s) => s.period === period
                      );

                      return (
                        <div key={period} className="py-5 first:pt-4 last:pb-2 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {renderPeriodIcon(period)}
                              <h4 className="text-sm font-bold text-slate-900">
                                {PERIOD_LABELS[period].label}
                              </h4>
                              <span className="text-xs text-slate-400 tabular-nums">
                                {PERIOD_LABELS[period].range}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setAddStopPeriod(period)}
                              className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                                addStopPeriod === period
                                  ? 'bg-sky-50 text-sky-700'
                                  : 'text-slate-500 hover:bg-slate-100'
                              }`}
                            >
                              {addStopPeriod === period
                                ? 'Selecionado para adicionar'
                                : '+ Adicionar neste período'}
                            </button>
                          </div>

                          {periodStops.length === 0 ? (
                            <p className="text-xs text-slate-400 py-2">
                              Nenhum lugar agendado para a {PERIOD_LABELS[period].label.toLowerCase()}.
                            </p>
                          ) : (
                            <div className="space-y-3">
                              {periodStops.map((stop, idxInPeriod) => {
                                const globalIdx = currentDayStops.findIndex(
                                  (s) => s.id === stop.id
                                );
                                const prevStop =
                                  globalIdx > 0 ? currentDayStops[globalIdx - 1] : null;
                                const legKey = prevStop
                                  ? buildCacheKey(prevStop, stop)
                                  : null;
                                const legInfo = legKey ? legsByPair[legKey] : null;
                                const dayHours = getOpeningHoursForDate(
                                  stop.openingHours,
                                  currentDay.date
                                );

                                return (
                                  <div key={stop.id} className="space-y-2.5">
                                    {/* Distance & Transport Card from Previous Stop */}
                                    {prevStop && legInfo && (
                                      <div className="rounded-xl border border-sky-200/80 bg-sky-50/60 p-3 space-y-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                          <span className="font-semibold text-sky-900 inline-flex items-center gap-1.5">
                                            <RouteIcon className="h-3.5 w-3.5 text-sky-600" />
                                            De {prevStop.name} até {stop.name}
                                          </span>
                                          {legInfo.walking && (
                                            <span className="font-bold text-slate-900 tabular-nums">
                                              {formatDistance(
                                                legInfo.walking.distanceMeters <= 1500
                                                  ? legInfo.walking.distanceMeters
                                                  : legInfo.driving?.distanceMeters ??
                                                      legInfo.walking.distanceMeters
                                              )}
                                              {legInfo.walking.distanceMeters <= 1200 && (
                                                <span className="ml-1.5 text-emerald-700 font-semibold">
                                                  · Dá para ir a pé!
                                                </span>
                                              )}
                                            </span>
                                          )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                                          {legInfo.walking && (
                                            <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2 flex items-center gap-2">
                                              <Footprints className="h-4 w-4 text-emerald-600 shrink-0" />
                                              <div className="min-w-0">
                                                <p className="font-semibold text-slate-800">
                                                  A pé
                                                </p>
                                                <p className="text-[11px] text-slate-500 tabular-nums truncate">
                                                  {formatDistance(legInfo.walking.distanceMeters)} ·{' '}
                                                  {formatDuration(legInfo.walking.durationMinutes)}
                                                </p>
                                              </div>
                                            </div>
                                          )}

                                          {legInfo.driving && (
                                            <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2 flex items-center gap-2">
                                              <Car className="h-4 w-4 text-sky-600 shrink-0" />
                                              <div className="min-w-0">
                                                <p className="font-semibold text-slate-800">
                                                  Carro / Uber
                                                </p>
                                                <p className="text-[11px] text-slate-500 tabular-nums truncate">
                                                  {formatDistance(legInfo.driving.distanceMeters)} ·{' '}
                                                  {formatDuration(legInfo.driving.durationMinutes)}
                                                </p>
                                              </div>
                                            </div>
                                          )}

                                          <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2 flex items-center gap-2">
                                            <Bus className="h-4 w-4 text-indigo-600 shrink-0" />
                                            <div className="min-w-0">
                                              <p className="font-semibold text-slate-800">
                                                Transporte público
                                              </p>
                                              <p className="text-[11px] text-slate-500 tabular-nums truncate">
                                                {legInfo.loading
                                                  ? 'Calculando...'
                                                  : legInfo.transit?.available &&
                                                      legInfo.transit.durationMinutes
                                                    ? `${formatDuration(legInfo.transit.durationMinutes)} (${legInfo.transit.lines.length || 1} linha)`
                                                    : legInfo.walking &&
                                                        legInfo.walking.distanceMeters < 400
                                                      ? 'Melhor ir a pé'
                                                      : 'Sem linha direta'}
                                              </p>
                                            </div>
                                          </div>
                                        </div>

                                        {legInfo.transit?.available &&
                                          legInfo.transit.lines.length > 0 && (
                                            <div className="text-[11px] text-slate-700 bg-white/80 rounded-lg px-2.5 py-1.5 border border-slate-200/70 space-y-1">
                                              {legInfo.transit.lines.map((line, lIdx) => (
                                                <div
                                                  key={lIdx}
                                                  className="flex flex-wrap items-center gap-1.5"
                                                >
                                                  <span className="font-bold text-indigo-700">
                                                    {line.vehicleType} {line.shortName}
                                                  </span>
                                                  {line.name !== line.shortName && (
                                                    <span className="text-slate-500">
                                                      ({line.name})
                                                    </span>
                                                  )}
                                                  {line.departureStop && line.arrivalStop && (
                                                    <span className="text-slate-600">
                                                      · {line.departureStop} → {line.arrivalStop}
                                                    </span>
                                                  )}
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                      </div>
                                    )}

                                    {/* Stop Card */}
                                    <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-start gap-2.5 min-w-0">
                                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white shrink-0 tabular-nums mt-0.5">
                                            {globalIdx + 1}
                                          </span>
                                          <div className="min-w-0">
                                            <h5 className="text-sm font-bold text-slate-900 truncate">
                                              {stop.name}
                                            </h5>
                                            <p className="text-xs text-slate-500 truncate">
                                              {CATEGORY_LABELS[stop.category]} · {stop.address}
                                            </p>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          {periodStops.length > 1 && (
                                            <>
                                              <button
                                                type="button"
                                                disabled={idxInPeriod === 0}
                                                onClick={() =>
                                                  void handleMoveStopInPeriod(
                                                    periodStops,
                                                    idxInPeriod,
                                                    -1
                                                  )
                                                }
                                                title="Subir na ordem"
                                                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                                              >
                                                <ArrowUp className="h-3.5 w-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                disabled={idxInPeriod === periodStops.length - 1}
                                                onClick={() =>
                                                  void handleMoveStopInPeriod(
                                                    periodStops,
                                                    idxInPeriod,
                                                    1
                                                  )
                                                }
                                                title="Descer na ordem"
                                                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                                              >
                                                <ArrowDown className="h-3.5 w-3.5" />
                                              </button>
                                            </>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void onDeleteStop(activeTrip.id, stop.id)
                                            }
                                            title="Remover parada"
                                            className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Automatic Weekday Opening Hours + Ticket/Price + Period Switcher */}
                                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                                        <div className="flex flex-wrap items-center gap-3">
                                          {dayHours ? (
                                            <span
                                              className={`inline-flex items-center gap-1.5 font-semibold ${
                                                dayHours.isClosed
                                                  ? 'text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-0.5'
                                                  : 'text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-0.5'
                                              }`}
                                            >
                                              {dayHours.isClosed ? (
                                                <AlertTriangle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                                              ) : (
                                                <Clock className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                              )}
                                              {dayHours.weekdayLabel}: {dayHours.hoursText}
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 text-slate-400">
                                              <Clock className="h-3.5 w-3.5" />
                                              Horário de {currentDay.weekday} não informado no Maps
                                            </span>
                                          )}

                                          {(stop.isFree !== undefined || stop.priceSummary) && (
                                            <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                                              <Ticket className="h-3.5 w-3.5 shrink-0" />
                                              {stop.isFree === true
                                                ? stop.priceSummary || 'Entrada gratuita'
                                                : stop.priceSummary}
                                            </span>
                                          )}

                                          {(stop.ticketUrl || stop.websiteURI) && (
                                            <a
                                              href={stop.ticketUrl || stop.websiteURI}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
                                            >
                                              Site / Ingressos
                                              <ExternalLink className="h-3 w-3" />
                                            </a>
                                          )}
                                        </div>

                                        <select
                                          aria-label="Período do dia"
                                          value={stop.period}
                                          onChange={(e) =>
                                            void onUpdateStop(activeTrip.id, stop.id, {
                                              period: e.target.value as DayPeriod,
                                            })
                                          }
                                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700"
                                        >
                                          <option value="morning">Manhã</option>
                                          <option value="afternoon">Tarde</option>
                                          <option value="night">Noite</option>
                                        </select>
                                      </div>

                                      {stop.notes && (
                                        <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5">
                                          {stop.notes}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Day Map + Auto-Pulled Places + Direct Maps Search */}
              <div className="lg:col-span-5 space-y-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      Mapa do Dia {currentDay.dayNumber}
                    </h3>
                    <span className="text-xs text-slate-500">
                      Rota sequencial das paradas
                    </span>
                  </div>
                  <TripDayMap
                    stops={currentDayStops}
                    fallbackCenter={fallbackCenter}
                  />
                </div>

                {/* Add Stops Controls (Period selector ONLY — no manual arrival/departure!) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Adicionar ao Dia {currentDay.dayNumber} ({currentDay.weekday} ·{' '}
                      {PERIOD_LABELS[addStopPeriod].label})
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Escolha o período e clique no local para incluir com o horário de
                      funcionamento automático de {currentDay.weekday}.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(['morning', 'afternoon', 'night'] as DayPeriod[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setAddStopPeriod(p)}
                        className={`rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          addStopPeriod === p
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {PERIOD_LABELS[p].label}
                      </button>
                    ))}
                  </div>

                  {/* Auto-Pulled Saved Places in City */}
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-emerald-700">
                        Seus lugares salvos em {activeTrip.city} ({citySavedPlaces.length})
                      </p>
                    </div>

                    {citySavedPlaces.length === 0 ? (
                      <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
                        Você ainda não salvou lugares em {activeTrip.city} na Aba 1. Use a
                        busca do Google Maps abaixo para adicionar paradas agora mesmo.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {citySavedPlaces.map((place) => {
                          const alreadyInTrip = activeTripStops.some(
                            (s) =>
                              s.savedPlaceId === place.id ||
                              s.googlePlaceId === place.googlePlaceId
                          );
                          const weekdayHours = getOpeningHoursForDate(
                            place.openingHours,
                            currentDay.date
                          );

                          return (
                            <div
                              key={place.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {place.name}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {CATEGORY_LABELS[place.category]}
                                  {place.priceSummary ? ` · ${place.priceSummary}` : ''}
                                </p>
                                {weekdayHours && (
                                  <p
                                    className={`text-[11px] font-medium truncate mt-0.5 ${
                                      weekdayHours.isClosed
                                        ? 'text-rose-600'
                                        : 'text-emerald-700'
                                    }`}
                                  >
                                    {weekdayHours.weekdayLabel}: {weekdayHours.hoursText}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleAddSavedPlaceToDay(place)}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {alreadyInTrip ? '+ Repetir' : '+ Adicionar'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Direct Google Maps Search inside Trip */}
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <p className="text-xs font-bold text-slate-800">
                      Ou buscar outro lugar em {activeTrip.city} no Google Maps
                    </p>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={mapsQuery}
                          onChange={(e) => setMapsQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSearchGoogleMapsForDay();
                            }
                          }}
                          placeholder={`Buscar restaurante, museu em ${activeTrip.city}...`}
                          className="w-full rounded-lg border border-slate-200 pl-8 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleSearchGoogleMapsForDay()}
                        disabled={searchingMaps || !mapsQuery.trim()}
                        className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {searchingMaps ? 'Buscando...' : 'Buscar'}
                      </button>
                    </div>

                    {mapsResults.length > 0 && (
                      <div className="space-y-1.5 max-h-56 overflow-y-auto">
                        {mapsResults.map((gp, i) => {
                          const gpHours = getOpeningHoursForDate(
                            gp.regularOpeningHours?.weekdayDescriptions,
                            currentDay.date
                          );
                          return (
                            <div
                              key={gp.id || i}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {gp.displayName}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {gp.formattedAddress}
                                </p>
                                {gpHours && (
                                  <p
                                    className={`text-[11px] font-medium truncate mt-0.5 ${
                                      gpHours.isClosed ? 'text-rose-600' : 'text-emerald-700'
                                    }`}
                                  >
                                    {gpHours.weekdayLabel}: {gpHours.hoursText}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleAddGooglePlaceToDay(gp)}
                                className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-700 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                + Incluir
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Trip Modal (with optional quick Hotel & Transport setup) */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4 my-8">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-sky-700">Novo Guia de Viagem</p>
                <h3 className="text-lg font-bold text-slate-900">
                  Iniciar nova viagem
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTripSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome da viagem
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex.: Feriado no Rio de Janeiro, Roteiro Roma & Vaticano"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNewScope('national');
                    setNewCountry('Brasil');
                    setNewCountryCode('BR');
                    setNewContinent('América do Sul');
                    setNewCity('Rio de Janeiro');
                  }}
                  className={`rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                    newScope === 'national'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  Nacional (Brasil)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewScope('international');
                    setNewCountry('');
                    setNewCountryCode('INT');
                    setNewContinent('Europa');
                    setNewCity('');
                  }}
                  className={`rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                    newScope === 'international'
                      ? 'border-sky-600 bg-sky-50 text-sky-800'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  Internacional
                </button>
              </div>

              {newScope === 'national' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Estado
                    </label>
                    <select
                      value={newStateCode}
                      onChange={(e) => {
                        setNewStateCode(e.target.value);
                        const st = BRAZIL_STATES.find((s) => s.code === e.target.value);
                        if (st && st.cities[0]) setNewCity(st.cities[0].name);
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    >
                      {BRAZIL_STATES.map((st) => (
                        <option key={st.code} value={st.code}>
                          {st.name} ({st.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Cidade principal
                    </label>
                    <input
                      type="text"
                      required
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder="Ex.: Rio de Janeiro"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      País (digite qualquer país)
                    </label>
                    <input
                      type="text"
                      required
                      value={newCountry}
                      onChange={(e) => setNewCountry(e.target.value)}
                      placeholder="Ex.: Vaticano, Itália, Japão..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Cidade principal
                    </label>
                    <input
                      type="text"
                      required
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder="Ex.: Cidade do Vaticano, Roma..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data de início
                  </label>
                  <input
                    type="date"
                    required
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data de volta
                  </label>
                  <input
                    type="date"
                    required
                    min={newStartDate}
                    value={newEndDate}
                    onChange={(e) => setNewEndDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900"
                  />
                </div>
              </div>

              {/* Quick Toggle for Hotel & Transport during trip creation */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeInitialHotel}
                      onChange={(e) => setIncludeInitialHotel(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Já incluir hotel
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeInitialTransport}
                      onChange={(e) => setIncludeInitialTransport(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Já incluir voo / ônibus
                  </label>
                </div>

                {includeInitialHotel && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200 text-xs">
                    <input
                      type="text"
                      value={initHotelName}
                      onChange={(e) => setInitHotelName(e.target.value)}
                      placeholder="Nome do hotel / hospedagem"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900"
                    />
                    <input
                      type="text"
                      value={initHotelAddress}
                      onChange={(e) => setInitHotelAddress(e.target.value)}
                      placeholder="Endereço (opcional)"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900"
                    />
                    <label className="flex items-center justify-between gap-2 bg-white rounded-lg border border-slate-200 px-3 py-1.5">
                      <span className="text-slate-600">Check-in:</span>
                      <input
                        type="time"
                        value={initHotelCheckInTime}
                        onChange={(e) => setInitHotelCheckInTime(e.target.value)}
                        className="font-mono text-slate-900"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 bg-white rounded-lg border border-slate-200 px-3 py-1.5">
                      <span className="text-slate-600">Saída:</span>
                      <input
                        type="time"
                        value={initHotelCheckOutTime}
                        onChange={(e) => setInitHotelCheckOutTime(e.target.value)}
                        className="font-mono text-slate-900"
                      />
                    </label>
                  </div>
                )}

                {includeInitialTransport && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200 text-xs">
                    <select
                      value={initTransportMode}
                      onChange={(e) =>
                        setInitTransportMode(e.target.value as TransportMode)
                      }
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 font-medium"
                    >
                      {TRANSPORT_MODES.map((m) => (
                        <option key={m} value={m}>
                          {TRANSPORT_MODE_LABELS[m]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={initTransportCarrier}
                      onChange={(e) => setInitTransportCarrier(e.target.value)}
                      placeholder="Companhia aérea / Viação"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900"
                    />
                    <input
                      type="text"
                      value={initTransportOrigin}
                      onChange={(e) => setInitTransportOrigin(e.target.value)}
                      placeholder="Origem (ex.: GRU / São Paulo)"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900"
                    />
                    <input
                      type="text"
                      value={initTransportCode}
                      onChange={(e) => setInitTransportCode(e.target.value)}
                      placeholder="Nº voo / linha (opcional)"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900"
                    />
                    <label className="flex items-center justify-between gap-2 bg-white rounded-lg border border-slate-200 px-3 py-1.5">
                      <span className="text-slate-600">Saída (ida):</span>
                      <input
                        type="time"
                        value={initTransportDepTime}
                        onChange={(e) => setInitTransportDepTime(e.target.value)}
                        className="font-mono text-slate-900"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 bg-white rounded-lg border border-slate-200 px-3 py-1.5">
                      <span className="text-slate-600">Chegada:</span>
                      <input
                        type="time"
                        value={initTransportArrTime}
                        onChange={(e) => setInitTransportArrTime(e.target.value)}
                        className="font-mono text-slate-900"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingTrip}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  {creatingTrip ? 'Criando roteiro...' : 'Gerar dias da viagem'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Hotel Modal */}
      {showHotelModal && activeTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4 my-8">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-indigo-700">
                  Hospedagem em {activeTrip.city}
                </p>
                <h3 className="text-lg font-bold text-slate-900">
                  Adicionar hotel &amp; horários
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHotelModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Optional Google Maps search for the hotel */}
            <div className="space-y-2 rounded-xl bg-slate-50 border border-slate-200 p-3">
              <p className="text-xs font-semibold text-slate-700">
                Buscar hotel no Google Maps (opcional)
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={hotelQuery}
                  onChange={(e) => setHotelQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSearchHotelInMaps();
                    }
                  }}
                  placeholder={`Ex.: Copacabana Palace, Hotel Artemide...`}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => void handleSearchHotelInMaps()}
                  disabled={searchingHotel || !hotelQuery.trim()}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  {searchingHotel ? 'Buscando...' : 'Buscar'}
                </button>
              </div>
              {hotelResults.length > 0 && (
                <div className="space-y-1 max-h-40 overflow-y-auto pt-1">
                  {hotelResults.map((hr, idx) => (
                    <button
                      key={hr.id || idx}
                      type="button"
                      onClick={() => {
                        setHotelName(hr.displayName || '');
                        setHotelAddress(hr.formattedAddress || '');
                        setHotelGooglePlaceId(hr.id || undefined);
                        if (hr.location) {
                          setHotelLat(hr.location.lat());
                          setHotelLng(hr.location.lng());
                        }
                        setHotelResults([]);
                      }}
                      className="w-full text-left rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs hover:border-indigo-400 cursor-pointer"
                    >
                      <p className="font-bold text-slate-900 truncate">{hr.displayName}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {hr.formattedAddress}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleSaveHotel} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome do hotel / hospedagem
                </label>
                <input
                  type="text"
                  required
                  value={hotelName}
                  onChange={(e) => setHotelName(e.target.value)}
                  placeholder="Ex.: Hotel Atlântico"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Endereço
                </label>
                <input
                  type="text"
                  value={hotelAddress}
                  onChange={(e) => setHotelAddress(e.target.value)}
                  placeholder={`Endereço em ${activeTrip.city}`}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data de check-in (ida)
                  </label>
                  <input
                    type="date"
                    required
                    value={hotelCheckInDate}
                    onChange={(e) => setHotelCheckInDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Horário de check-in
                  </label>
                  <input
                    type="time"
                    required
                    value={hotelCheckInTime}
                    onChange={(e) => setHotelCheckInTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data de saída (check-out)
                  </label>
                  <input
                    type="date"
                    required
                    value={hotelCheckOutDate}
                    onChange={(e) => setHotelCheckOutDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Horário de saída
                  </label>
                  <input
                    type="time"
                    required
                    value={hotelCheckOutTime}
                    onChange={(e) => setHotelCheckOutTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações / nº da reserva (opcional)
                </label>
                <input
                  type="text"
                  value={hotelNotes}
                  onChange={(e) => setHotelNotes(e.target.value)}
                  placeholder="Ex.: Café da manhã incluso, reserva #1234"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowHotelModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingHotel}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  {savingHotel ? 'Salvando...' : 'Salvar hospedagem'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Transport Modal (Voo, Ônibus, Trem, Carro...) */}
      {showTransportModal && activeTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4 my-8">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-sky-700">
                  Deslocamento · {activeTrip.title}
                </p>
                <h3 className="text-lg font-bold text-slate-900">
                  Adicionar voo, ônibus ou transporte
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTransportModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTransport} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tipo de transporte
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {TRANSPORT_MODES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTrMode(m)}
                      className={`rounded-lg py-2 px-2 text-xs font-semibold transition-colors cursor-pointer ${
                        trMode === m
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {TRANSPORT_MODE_LABELS[m]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {trMode === 'flight'
                      ? 'Companhia aérea'
                      : trMode === 'bus'
                        ? 'Viação'
                        : 'Operadora / Detalhe'}
                  </label>
                  <input
                    type="text"
                    required
                    value={trCarrier}
                    onChange={(e) => setTrCarrier(e.target.value)}
                    placeholder={
                      trMode === 'flight'
                        ? 'Ex.: LATAM, Azul, ITA Airways'
                        : trMode === 'bus'
                          ? 'Ex.: Cometa, FlixBus'
                          : 'Ex.: Trenitalia, Carro próprio'
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {trMode === 'flight' ? 'Número do voo' : 'Linha / Código (opcional)'}
                  </label>
                  <input
                    type="text"
                    value={trCode}
                    onChange={(e) => setTrCode(e.target.value)}
                    placeholder={trMode === 'flight' ? 'Ex.: LA8072' : 'Ex.: Leito 12'}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Origem
                  </label>
                  <input
                    type="text"
                    required
                    value={trOrigin}
                    onChange={(e) => setTrOrigin(e.target.value)}
                    placeholder="Ex.: Guarulhos (GRU)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Destino
                  </label>
                  <input
                    type="text"
                    required
                    value={trDestination}
                    onChange={(e) => setTrDestination(e.target.value)}
                    placeholder="Ex.: Roma (FCO)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data de partida (ida)
                  </label>
                  <input
                    type="date"
                    required
                    value={trDepDate}
                    onChange={(e) => setTrDepDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Horário de partida
                  </label>
                  <input
                    type="time"
                    required
                    value={trDepTime}
                    onChange={(e) => setTrDepTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data de chegada
                  </label>
                  <input
                    type="date"
                    required
                    value={trArrDate}
                    onChange={(e) => setTrArrDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Horário de chegada
                  </label>
                  <input
                    type="time"
                    required
                    value={trArrTime}
                    onChange={(e) => setTrArrTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações (opcional)
                </label>
                <input
                  type="text"
                  value={trNotes}
                  onChange={(e) => setTrNotes(e.target.value)}
                  placeholder="Ex.: Terminal 3, bagagem despachada, assento 14A"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTransportModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingTransport}
                  className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 cursor-pointer"
                >
                  {savingTransport ? 'Salvando...' : 'Salvar transporte'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
