import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Search,
  Star,
  Ticket,
} from 'lucide-react';
import { PlaceCategory } from '../types/travel';
import { formatPlaceMoney, notifyQuotaExceededIfApplicable } from '../utils/geo';

export interface SelectedGooglePlace {
  googlePlaceId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number;
  userRatingCount?: number;
  googleMapsURI?: string;
  websiteURI?: string;
  ticketUrl?: string;
  isFree?: boolean;
  priceLevel?: string;
  priceSummary?: string;
  openingHours?: string[];
  suggestedCategory: PlaceCategory;
}

interface GooglePlaceSearchProps {
  city: string;
  regionLabel: string;
  country: string;
  countryCode?: string;
  biasCenter: { lat: number; lng: number };
  selectedPlace: SelectedGooglePlace | null;
  onSelectPlace: (place: SelectedGooglePlace | null) => void;
  onEnrichPlace?: (patch: Partial<SelectedGooglePlace>) => void;
}

function inferCategoryFromTypes(types?: string[] | null): PlaceCategory {
  if (!types || types.length === 0) return 'attraction';
  const joined = types.join(' ').toLowerCase();
  if (joined.includes('restaurant') || joined.includes('food')) return 'restaurant';
  if (joined.includes('museum') || joined.includes('art_gallery')) return 'museum';
  if (joined.includes('cafe') || joined.includes('bakery')) return 'cafe';
  if (joined.includes('park') || joined.includes('natural_feature')) return 'park';
  if (joined.includes('shopping') || joined.includes('store') || joined.includes('market'))
    return 'shopping';
  if (joined.includes('bar') || joined.includes('night_club')) return 'nightlife';
  if (joined.includes('tourist_attraction') || joined.includes('landmark'))
    return 'attraction';
  return 'other';
}

function buildInitialPriceSummary(place: google.maps.places.Place): {
  isFree?: boolean;
  priceLevel?: string;
  priceSummary?: string;
} {
  const priceLevel = place.priceLevel ? String(place.priceLevel) : undefined;
  const start = formatPlaceMoney(place.priceRange?.startPrice);
  const end = formatPlaceMoney(place.priceRange?.endPrice);

  if (priceLevel === 'FREE') {
    return {
      isFree: true,
      priceLevel,
      priceSummary: 'Entrada gratuita',
    };
  }

  if (start && end) {
    return {
      isFree: false,
      priceLevel,
      priceSummary: `Faixa média: ${start} – ${end}`,
    };
  }

  if (start) {
    return {
      isFree: false,
      priceLevel,
      priceSummary: `A partir de ${start}`,
    };
  }

  const levelMap: Record<string, string> = {
    INEXPENSIVE: 'Custo acessível ($)',
    MODERATE: 'Custo moderado ($$)',
    EXPENSIVE: 'Custo elevado ($$$)',
    VERY_EXPENSIVE: 'Custo alto ($$$$)',
  };

  return {
    isFree: undefined,
    priceLevel,
    priceSummary: priceLevel ? levelMap[priceLevel] : undefined,
  };
}

const QUICK_DISCOVERY_QUERIES = [
  { label: 'Restaurantes', query: 'melhores restaurantes' },
  { label: 'Museus e galerias', query: 'museus e galerias' },
  { label: 'Pontos turísticos', query: 'pontos turísticos' },
  { label: 'Cafés', query: 'cafés especiais' },
  { label: 'Parques', query: 'parques e mirantes' },
];

const PLACE_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'rating',
  'userRatingCount',
  'googleMapsURI',
  'websiteURI',
  'priceLevel',
  'priceRange',
  'regularOpeningHours',
  'types',
];

export const GooglePlaceSearch: React.FC<GooglePlaceSearchProps> = ({
  city,
  regionLabel,
  country,
  countryCode,
  biasCenter,
  selectedPlace,
  onSelectPlace,
  onEnrichPlace,
}) => {
  const placesLib = useMapsLibrary('places');

  const [inputValue, setInputValue] = useState('');
  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [textResults, setTextResults] = useState<google.maps.places.Place[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [loadingTicketInfo, setLoadingTicketInfo] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showAllHours, setShowAllHours] = useState(false);

  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lookupSeqRef = useRef(0);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    setSuggestions([]);
  }, []);

  useEffect(() => {
    setInputValue('');
    setSuggestions([]);
    setTextResults([]);
    setSearchError(null);
    setLoadingTicketInfo(false);
    setShowAllHours(false);
    sessionTokenRef.current = null;
  }, [city, country]);

  // Debounced AutocompleteSuggestion fetch inside selected city
  useEffect(() => {
    if (!placesLib || !city) return;
    const trimmed = inputValue.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }

        const request: google.maps.places.AutocompleteRequest = {
          input: `${trimmed}, ${city}`,
          sessionToken: sessionTokenRef.current,
          locationBias: {
            center: biasCenter,
            radius: 30000,
          },
          ...(countryCode && countryCode.length === 2
            ? { includedRegionCodes: [countryCode.toLowerCase()] }
            : {}),
          language: 'pt-BR',
        };

        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
        setSuggestions(res.suggestions || []);
        setSearchError(null);
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
        setSuggestions([]);
      }
    }, 260);

    return () => clearTimeout(timer);
  }, [placesLib, inputValue, city, countryCode, biasCenter]);

  const enrichPlaceTicketDetails = useCallback(
    async (base: SelectedGooglePlace) => {
      const seq = ++lookupSeqRef.current;
      setLoadingTicketInfo(true);
      try {
        const resp = await fetch('/api/place-ticket-info', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: base.name,
            address: base.address,
            city,
            country,
            category: base.suggestedCategory,
            websiteURI: base.websiteURI,
            googlePriceLevel: base.priceLevel,
          }),
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as {
          isFree?: boolean | null;
          priceSummary?: string | null;
          ticketUrl?: string | null;
        };

        if (lookupSeqRef.current !== seq) return;

        const patch: Partial<SelectedGooglePlace> = {};
        if (typeof data.isFree === 'boolean') {
          patch.isFree = data.isFree;
        }
        if (data.priceSummary) {
          patch.priceSummary = data.priceSummary;
        }
        if (data.ticketUrl) {
          patch.ticketUrl = data.ticketUrl;
        }
        if (Object.keys(patch).length > 0 && onEnrichPlace) {
          onEnrichPlace(patch);
        }
      } catch {
        // Keep base Google Places details if server lookup fails
      } finally {
        if (lookupSeqRef.current === seq) {
          setLoadingTicketInfo(false);
        }
      }
    },
    [city, country, onEnrichPlace]
  );

  const finalizeSelectedPlace = useCallback(
    (place: google.maps.places.Place, fallbackName?: string) => {
      const loc = place.location;
      if (!loc) {
        setSearchError('Não foi possível obter as coordenadas deste local.');
        return;
      }

      const initialPrice = buildInitialPriceSummary(place);
      const openingHours = place.regularOpeningHours?.weekdayDescriptions
        ? [...place.regularOpeningHours.weekdayDescriptions]
        : undefined;
      const websiteURI = place.websiteURI ?? undefined;

      const selected: SelectedGooglePlace = {
        googlePlaceId: place.id || `gmp_${Date.now()}`,
        name: place.displayName || fallbackName || 'Lugar no Google Maps',
        address: place.formattedAddress || `${city}, ${country}`,
        lat: loc.lat(),
        lng: loc.lng(),
        rating: place.rating ?? undefined,
        userRatingCount: place.userRatingCount ?? undefined,
        googleMapsURI: place.googleMapsURI ?? undefined,
        websiteURI,
        ticketUrl: websiteURI,
        isFree: initialPrice.isFree,
        priceLevel: initialPrice.priceLevel,
        priceSummary: initialPrice.priceSummary,
        openingHours,
        suggestedCategory: inferCategoryFromTypes(place.types),
      };

      onSelectPlace(selected);
      setShowAllHours(false);
      void enrichPlaceTicketDetails(selected);
    },
    [city, country, onSelectPlace, enrichPlaceTicketDetails]
  );

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      setIsSearching(true);
      setSearchError(null);

      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({ fields: PLACE_FIELDS });
        finalizeSelectedPlace(place, suggestion.placePrediction.text.text);
        setInputValue(place.displayName || '');
        setTextResults([]);
        resetSession();
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
        setSearchError('Não foi possível carregar os detalhes deste lugar no Google Maps.');
      } finally {
        setIsSearching(false);
      }
    },
    [placesLib, finalizeSelectedPlace, resetSession]
  );

  const runTextSearch = useCallback(
    async (rawQuery: string) => {
      if (!placesLib) return;
      const trimmed = rawQuery.trim();
      if (!trimmed) return;

      setIsSearching(true);
      setSearchError(null);
      setSuggestions([]);

      try {
        const { Place } = placesLib;
        const { places } = await Place.searchByText({
          textQuery: `${trimmed} em ${city}, ${regionLabel}, ${country}`,
          fields: PLACE_FIELDS,
          locationBias: {
            center: biasCenter,
            radius: 30000,
          },
          maxResultCount: 8,
          language: 'pt-BR',
        });

        setTextResults(places || []);
        if (!places || places.length === 0) {
          setSearchError(`Nenhum resultado encontrado para "${trimmed}" em ${city}.`);
        }
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
        setSearchError('Erro ao buscar lugares no Google Maps. Tente outro termo.');
      } finally {
        setIsSearching(false);
      }
    },
    [placesLib, city, regionLabel, country, biasCenter]
  );

  const handleSelectTextResult = useCallback(
    (place: google.maps.places.Place) => {
      finalizeSelectedPlace(place);
      setTextResults([]);
    },
    [finalizeSelectedPlace]
  );

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor="gmp-place-search"
          className="block text-sm font-semibold text-slate-800 mb-1.5"
        >
          Buscar lugar em {city} pelo Google Maps
        </label>

        <div className="relative">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="gmp-place-search"
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void runTextSearch(inputValue);
                  }
                }}
                placeholder={`Ex.: Museus do Vaticano, restaurante típico, parque em ${city}...`}
                className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              {isSearching && (
                <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-sky-600" />
              )}
            </div>
            <button
              type="button"
              onClick={() => void runTextSearch(inputValue)}
              disabled={!placesLib || isSearching || inputValue.trim().length < 2}
              className="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buscar no Maps
            </button>
          </div>

          {suggestions.length > 0 && (
            <ul className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {suggestions.map((suggestion, idx) => (
                <li key={suggestion.placePrediction?.placeId || idx}>
                  <button
                    type="button"
                    onClick={() => void handleSelectSuggestion(suggestion)}
                    className="w-full px-4 py-2.5 text-left hover:bg-sky-50 transition-colors flex items-start gap-2.5 cursor-pointer"
                  >
                    <MapPin className="h-4 w-4 text-sky-600 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {suggestion.placePrediction?.mainText?.text ||
                          suggestion.placePrediction?.text.text}
                      </p>
                      {suggestion.placePrediction?.secondaryText?.text && (
                        <p className="text-xs text-slate-500 truncate">
                          {suggestion.placePrediction.secondaryText.text}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Quick discovery shortcuts */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-slate-500 mr-1">Sugestões rápidas:</span>
          {QUICK_DISCOVERY_QUERIES.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setInputValue(item.query);
                void runTextSearch(item.query);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-sky-50 hover:border-sky-200 hover:text-sky-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {searchError && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
          {searchError}
        </p>
      )}

      {/* Search results grid from Text Search */}
      {textResults.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
          <p className="text-xs font-semibold text-slate-600 px-1">
            Resultados do Google Maps em {city} — selecione um local:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {textResults.map((place, idx) => (
              <button
                key={place.id || idx}
                type="button"
                onClick={() => handleSelectTextResult(place)}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-3 text-left hover:border-sky-400 hover:shadow-sm transition-all cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 line-clamp-1">
                    {place.displayName}
                  </p>
                  <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                    {place.formattedAddress}
                  </p>
                </div>
                {place.rating && (
                  <div className="mt-2 flex items-center gap-1 text-xs text-amber-600 font-medium tabular-nums">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span>{place.rating.toFixed(1)}</span>
                    {place.userRatingCount && (
                      <span className="text-slate-400 font-normal">
                        ({place.userRatingCount.toLocaleString('pt-BR')})
                      </span>
                    )}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selected Place Preview + Pricing/Ticket + Opening Hours + Mini Map */}
      {selectedPlace && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-700">
                Lugar selecionado no Google Maps
              </p>
              <h4 className="text-base font-bold text-slate-900 mt-0.5">
                {selectedPlace.name}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">{selectedPlace.address}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
                {selectedPlace.rating && (
                  <>
                    <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {selectedPlace.rating.toFixed(1)}
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="font-mono text-[11px] text-slate-500">
                  {selectedPlace.lat.toFixed(4)}, {selectedPlace.lng.toFixed(4)}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedPlace.googleMapsURI && (
                <a
                  href={selectedPlace.googleMapsURI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Google Maps
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>

          {/* Automatic Ticket / Free vs Paid & Official Website */}
          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <Ticket className="h-4 w-4 text-indigo-600 shrink-0" />
                <span className="font-semibold text-slate-900">
                  Entrada &amp; Ingressos:
                </span>
                {loadingTicketInfo ? (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Consultando valor e site...
                  </span>
                ) : selectedPlace.isFree === true ? (
                  <span className="font-bold text-emerald-700">
                    {selectedPlace.priceSummary || 'Entrada gratuita'}
                  </span>
                ) : selectedPlace.priceSummary ? (
                  <span className="font-semibold text-amber-800">
                    {selectedPlace.isFree === false ? 'Pago · ' : ''}
                    {selectedPlace.priceSummary}
                  </span>
                ) : (
                  <span className="text-slate-500">
                    Consulte no site oficial abaixo
                  </span>
                )}
              </div>

              {(selectedPlace.ticketUrl || selectedPlace.websiteURI) && (
                <a
                  href={selectedPlace.ticketUrl || selectedPlace.websiteURI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <Globe className="h-3.5 w-3.5" />
                  {selectedPlace.isFree === false
                    ? 'Site / Comprar ingresso'
                    : 'Site oficial'}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {/* Opening Hours Summary */}
            {selectedPlace.openingHours && selectedPlace.openingHours.length > 0 && (
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-sky-600" />
                    Horário de funcionamento puxado do Google Maps
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllHours((v) => !v)}
                    className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                  >
                    {showAllHours ? 'Ocultar horários' : 'Ver semana completa'}
                  </button>
                </div>
                {showAllHours && (
                  <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-slate-600">
                    {selectedPlace.openingHours.map((line, i) => (
                      <li key={i} className="truncate">
                        {line}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="h-44 w-full overflow-hidden rounded-lg border border-slate-200">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              center={{ lat: selectedPlace.lat, lng: selectedPlace.lng }}
              zoom={15}
              gestureHandling="cooperative"
              disableDefaultUI={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <AdvancedMarker
                position={{ lat: selectedPlace.lat, lng: selectedPlace.lng }}
                title={selectedPlace.name}
              >
                <Pin background="#0284c7" borderColor="#0369a1" glyphColor="#ffffff" />
              </AdvancedMarker>
            </GoogleMap>
          </div>
        </div>
      )}
    </div>
  );
};
