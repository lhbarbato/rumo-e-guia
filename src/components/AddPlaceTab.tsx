import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  Check,
  ChevronRight,
  Compass,
  Globe,
  Heart,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BRAZIL_REGION_COLORS,
  BRAZIL_STATES,
  BrazilRegion,
  BrazilStateInfo,
  CONTINENTS,
  DESTINATION_IMAGES,
  countryCodeToFlag,
  getCountryCoverImage,
} from '../data/destinations';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  PlaceCategory,
  PlacePriority,
  SavedPlace,
  ScopeType,
} from '../types/travel';
import { notifyQuotaExceededIfApplicable } from '../utils/geo';
import { BrazilMap } from './BrazilMap';
import { GooglePlaceSearch, SelectedGooglePlace } from './GooglePlaceSearch';

interface AddPlaceTabProps {
  places: SavedPlace[];
  onAddPlace: (
    place: Omit<SavedPlace, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt'>
  ) => Promise<SavedPlace>;
  onGoToPlaces: () => void;
}

interface ResolvedCountry {
  name: string;
  code: string;
  flag: string;
  lat: number;
  lng: number;
}

interface DiscoveredCity {
  name: string;
  lat: number;
  lng: number;
}

const REGIONS: Array<BrazilRegion | 'Todas'> = [
  'Todas',
  'Norte',
  'Nordeste',
  'Centro-Oeste',
  'Sudeste',
  'Sul',
];

function extractCountryFromComponents(
  components?: google.maps.places.AddressComponent[] | null
): { name?: string; code?: string } {
  if (!components) return {};
  const countryComp = components.find((c) => c.types.includes('country'));
  if (!countryComp) return {};
  return {
    name: countryComp.longText || undefined,
    code: countryComp.shortText || undefined,
  };
}

function extractCityFromPlace(place: google.maps.places.Place): string | null {
  const comps = place.addressComponents || [];
  const locality =
    comps.find((c) => c.types.includes('locality')) ||
    comps.find((c) => c.types.includes('postal_town')) ||
    comps.find((c) => c.types.includes('administrative_area_level_2')) ||
    comps.find((c) => c.types.includes('administrative_area_level_1'));
  return locality?.longText || place.displayName || null;
}

export const AddPlaceTab: React.FC<AddPlaceTabProps> = ({
  places,
  onAddPlace,
  onGoToPlaces,
}) => {
  const placesLib = useMapsLibrary('places');

  const [scope, setScope] = useState<ScopeType>('national');

  // National state (strictly isolated from International)
  const [selectedRegion, setSelectedRegion] = useState<BrazilRegion | 'Todas'>('Todas');
  const [selectedState, setSelectedState] = useState<BrazilStateInfo | null>(
    BRAZIL_STATES.find((s) => s.code === 'RJ') || null
  );
  const [nationalCity, setNationalCity] = useState<string>('Rio de Janeiro');
  const [nationalCityCenter, setNationalCityCenter] = useState<{
    lat: number;
    lng: number;
  }>({ lat: -22.9068, lng: -43.1729 });
  const [nationalCityInput, setNationalCityInput] = useState('');
  const [nationalCitySuggestions, setNationalCitySuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [resolvingNationalCity, setResolvingNationalCity] = useState(false);

  // International state (no static countries, clean slate until user searches)
  const [selectedContinent, setSelectedContinent] = useState<string>('Europa');
  const [countryQuery, setCountryQuery] = useState('');
  const [countrySuggestions, setCountrySuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [searchingCountry, setSearchingCountry] = useState(false);
  const [countryError, setCountryError] = useState<string | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<ResolvedCountry | null>(
    null
  );

  const [intlCities, setIntlCities] = useState<DiscoveredCity[]>([]);
  const [loadingIntlCities, setLoadingIntlCities] = useState(false);
  const [intlCityInput, setIntlCityInput] = useState('');
  const [intlCitySuggestions, setIntlCitySuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [intlCity, setIntlCity] = useState<string>('');
  const [intlCityCenter, setIntlCityCenter] = useState<{
    lat: number;
    lng: number;
  }>({ lat: 48.8566, lng: 2.3522 });
  const [resolvingIntlCity, setResolvingIntlCity] = useState(false);

  // Place & Reason form state
  const [selectedGooglePlace, setSelectedGooglePlace] =
    useState<SelectedGooglePlace | null>(null);
  const [category, setCategory] = useState<PlaceCategory>('attraction');
  const [priority, setPriority] = useState<PlacePriority>('dream');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [justSavedName, setJustSavedName] = useState<string | null>(null);

  const placeCountsByState = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of places) {
      if (p.scope === 'national' && p.stateCode) {
        counts[p.stateCode] = (counts[p.stateCode] || 0) + 1;
      }
    }
    return counts;
  }, [places]);

  const filteredBrazilStates = useMemo(() => {
    if (selectedRegion === 'Todas') return BRAZIL_STATES;
    return BRAZIL_STATES.filter((s) => s.region === selectedRegion);
  }, [selectedRegion]);

  // Automatic Country Autocomplete (International)
  useEffect(() => {
    if (scope !== 'international' || !placesLib) return;
    const trimmed = countryQuery.trim();
    if (trimmed.length < 2) {
      setCountrySuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            includedPrimaryTypes: ['country'],
            language: 'pt-BR',
          });
        setCountrySuggestions(res.suggestions || []);
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
        setCountrySuggestions([]);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [scope, placesLib, countryQuery]);

  // Automatic National City Autocomplete
  useEffect(() => {
    if (scope !== 'national' || !placesLib || !selectedState) return;
    const trimmed = nationalCityInput.trim();
    if (trimmed.length < 2) {
      setNationalCitySuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: `${trimmed}, ${selectedState.name}`,
            includedPrimaryTypes: ['(cities)'],
            includedRegionCodes: ['br'],
            locationBias: {
              center: { lat: selectedState.lat, lng: selectedState.lng },
              radius: 250000,
            },
            language: 'pt-BR',
          });
        setNationalCitySuggestions(res.suggestions || []);
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
        setNationalCitySuggestions([]);
      }
    }, 240);

    return () => clearTimeout(timer);
  }, [scope, placesLib, nationalCityInput, selectedState]);

  // Automatic International City Autocomplete inside selectedCountry
  useEffect(() => {
    if (scope !== 'international' || !placesLib || !selectedCountry) return;
    const trimmed = intlCityInput.trim();
    if (trimmed.length < 2) {
      setIntlCitySuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const regionFilter =
          selectedCountry.code.length === 2
            ? [selectedCountry.code.toLowerCase()]
            : undefined;

        let res =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            includedPrimaryTypes: ['(cities)'],
            ...(regionFilter ? { includedRegionCodes: regionFilter } : {}),
            locationBias: {
              center: { lat: selectedCountry.lat, lng: selectedCountry.lng },
              radius: 150000,
            },
            language: 'pt-BR',
          });

        // Microstate fallback (e.g. Vatican City, Monaco) if (cities) yields empty
        if (!res.suggestions || res.suggestions.length === 0) {
          res =
            await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
              input: `${trimmed}, ${selectedCountry.name}`,
              ...(regionFilter ? { includedRegionCodes: regionFilter } : {}),
              locationBias: {
                center: { lat: selectedCountry.lat, lng: selectedCountry.lng },
                radius: 30000,
              },
              language: 'pt-BR',
            });
        }

        setIntlCitySuggestions(res.suggestions || []);
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
        setIntlCitySuggestions([]);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [scope, placesLib, intlCityInput, selectedCountry]);

  // Auto-discover cities in selectedCountry whenever a country is chosen
  const loadCitiesForCountry = useCallback(
    async (countryObj: ResolvedCountry) => {
      if (!placesLib) return;
      setLoadingIntlCities(true);
      setIntlCities([]);

      try {
        const { Place } = placesLib;
        const { places: found } = await Place.searchByText({
          textQuery: `cidades e localidades em ${countryObj.name}`,
          fields: ['id', 'displayName', 'location', 'addressComponents'],
          locationBias: {
            center: { lat: countryObj.lat, lng: countryObj.lng },
            radius: 150000,
          },
          maxResultCount: 10,
          language: 'pt-BR',
        });

        const seen = new Set<string>();
        const discovered: DiscoveredCity[] = [];

        for (const p of found || []) {
          const compInfo = extractCountryFromComponents(p.addressComponents);
          if (
            compInfo.code &&
            countryObj.code.length === 2 &&
            compInfo.code.toUpperCase() !== countryObj.code.toUpperCase()
          ) {
            continue;
          }
          const cityName = extractCityFromPlace(p);
          const loc = p.location;
          if (!cityName || !loc) continue;
          const key = cityName.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          discovered.push({
            name: cityName,
            lat: loc.lat(),
            lng: loc.lng(),
          });
        }

        // For city-states (e.g., Vaticano, Mônaco, Singapura), ensure the city-state itself is selectable
        if (discovered.length === 0) {
          discovered.push({
            name: countryObj.name,
            lat: countryObj.lat,
            lng: countryObj.lng,
          });
        }

        setIntlCities(discovered);
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
        setIntlCities([
          {
            name: countryObj.name,
            lat: countryObj.lat,
            lng: countryObj.lng,
          },
        ]);
      } finally {
        setLoadingIntlCities(false);
      }
    },
    [placesLib]
  );

  const applyResolvedCountry = useCallback(
    (countryObj: ResolvedCountry) => {
      setSelectedCountry(countryObj);
      setCountryQuery(countryObj.name);
      setCountrySuggestions([]);
      setCountryError(null);
      setIntlCity('');
      setIntlCityInput('');
      setIntlCitySuggestions([]);
      setIntlCityCenter({ lat: countryObj.lat, lng: countryObj.lng });
      setSelectedGooglePlace(null);
      setJustSavedName(null);
      void loadCitiesForCountry(countryObj);
    },
    [loadCitiesForCountry]
  );

  const handleSelectCountrySuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!placesLib || !suggestion.placePrediction) return;
    setSearchingCountry(true);
    setCountryError(null);
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['id', 'displayName', 'location', 'addressComponents'],
      });

      const comp = extractCountryFromComponents(place.addressComponents);
      const code = (comp.code || '').toUpperCase() || 'INT';
      const name =
        place.displayName ||
        comp.name ||
        suggestion.placePrediction.mainText?.text ||
        suggestion.placePrediction.text.text;
      const lat = place.location?.lat() ?? 20;
      const lng = place.location?.lng() ?? 0;

      applyResolvedCountry({
        name,
        code,
        flag: countryCodeToFlag(code) || '🌍',
        lat,
        lng,
      });
    } catch (err) {
      notifyQuotaExceededIfApplicable(err);
      setCountryError('Não foi possível localizar esse país no Google Maps.');
    } finally {
      setSearchingCountry(false);
    }
  };

  const handleSearchCountryText = async () => {
    const trimmed = countryQuery.trim();
    if (!trimmed || !placesLib) return;
    setSearchingCountry(true);
    setCountryError(null);
    setCountrySuggestions([]);

    try {
      const { Place } = placesLib;
      const { places: found } = await Place.searchByText({
        textQuery: trimmed,
        fields: ['id', 'displayName', 'location', 'addressComponents'],
        maxResultCount: 1,
        language: 'pt-BR',
      });

      const first = found?.[0];
      if (!first || !first.location) {
        setCountryError(`Nenhum país encontrado para "${trimmed}".`);
        return;
      }

      const comp = extractCountryFromComponents(first.addressComponents);
      const code = (comp.code || '').toUpperCase() || 'INT';
      const name = comp.name || first.displayName || trimmed;

      applyResolvedCountry({
        name,
        code,
        flag: countryCodeToFlag(code) || '🌍',
        lat: first.location.lat(),
        lng: first.location.lng(),
      });
    } catch (err) {
      notifyQuotaExceededIfApplicable(err);
      setCountryError('Erro ao buscar país no Google Maps.');
    } finally {
      setSearchingCountry(false);
    }
  };

  const handleSelectBrazilState = (state: BrazilStateInfo) => {
    setSelectedState(state);
    setSelectedRegion(state.region);
    const firstCity = state.cities[0];
    setNationalCity(firstCity ? firstCity.name : state.capital);
    setNationalCityCenter(
      firstCity ? { lat: firstCity.lat, lng: firstCity.lng } : { lat: state.lat, lng: state.lng }
    );
    setNationalCityInput('');
    setNationalCitySuggestions([]);
    setSelectedGooglePlace(null);
    setJustSavedName(null);
  };

  const handleSelectNationalCitySuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!placesLib || !suggestion.placePrediction) return;
    setResolvingNationalCity(true);
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'location', 'addressComponents'],
      });
      const name =
        suggestion.placePrediction.mainText?.text ||
        place.displayName ||
        nationalCityInput.trim();
      setNationalCity(name);
      if (place.location) {
        setNationalCityCenter({
          lat: place.location.lat(),
          lng: place.location.lng(),
        });
      }
      setNationalCityInput('');
      setNationalCitySuggestions([]);
      setSelectedGooglePlace(null);
    } catch (err) {
      notifyQuotaExceededIfApplicable(err);
    } finally {
      setResolvingNationalCity(false);
    }
  };

  const handleApplyCustomNationalCity = async () => {
    const trimmed = nationalCityInput.trim();
    if (!trimmed) return;
    setNationalCity(trimmed);
    setNationalCityInput('');
    setNationalCitySuggestions([]);
    setSelectedGooglePlace(null);

    if (placesLib) {
      setResolvingNationalCity(true);
      try {
        const { places: found } = await placesLib.Place.searchByText({
          textQuery: `${trimmed}, ${selectedState?.name || ''}, Brasil`,
          fields: ['location', 'displayName'],
          maxResultCount: 1,
          language: 'pt-BR',
        });
        const loc = found?.[0]?.location;
        if (loc) {
          setNationalCityCenter({ lat: loc.lat(), lng: loc.lng() });
        }
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
      } finally {
        setResolvingNationalCity(false);
      }
    }
  };

  const handleSelectIntlCitySuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!placesLib || !suggestion.placePrediction) return;
    setResolvingIntlCity(true);
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({ fields: ['displayName', 'location'] });
      const name =
        suggestion.placePrediction.mainText?.text ||
        place.displayName ||
        intlCityInput.trim();
      setIntlCity(name);
      if (place.location) {
        setIntlCityCenter({
          lat: place.location.lat(),
          lng: place.location.lng(),
        });
      }
      setIntlCityInput('');
      setIntlCitySuggestions([]);
      setSelectedGooglePlace(null);
    } catch (err) {
      notifyQuotaExceededIfApplicable(err);
    } finally {
      setResolvingIntlCity(false);
    }
  };

  const handleApplyIntlCityText = async () => {
    const trimmed = intlCityInput.trim();
    if (!trimmed || !selectedCountry) return;
    setIntlCity(trimmed);
    setIntlCityInput('');
    setIntlCitySuggestions([]);
    setSelectedGooglePlace(null);

    if (placesLib) {
      setResolvingIntlCity(true);
      try {
        const { places: found } = await placesLib.Place.searchByText({
          textQuery: `${trimmed}, ${selectedCountry.name}`,
          fields: ['location', 'displayName'],
          maxResultCount: 1,
          language: 'pt-BR',
        });
        const loc = found?.[0]?.location;
        if (loc) {
          setIntlCityCenter({ lat: loc.lat(), lng: loc.lng() });
        }
      } catch (err) {
        notifyQuotaExceededIfApplicable(err);
      } finally {
        setResolvingIntlCity(false);
      }
    }
  };

  const activeCity = scope === 'national' ? nationalCity : intlCity;
  const activeCountryName =
    scope === 'national' ? 'Brasil' : selectedCountry?.name || '';
  const activeCountryCode =
    scope === 'national' ? 'BR' : selectedCountry?.code || '';
  const activeRegionLabel =
    scope === 'national' ? selectedState?.name || 'Brasil' : selectedContinent;
  const activeBiasCenter =
    scope === 'national' ? nationalCityCenter : intlCityCenter;

  const handleSavePlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGooglePlace || !activeCity || !activeCountryName) return;

    setSaving(true);
    try {
      await onAddPlace({
        scope,
        continent: scope === 'national' ? 'América do Sul' : selectedContinent,
        country: activeCountryName,
        countryCode: activeCountryCode || 'INT',
        brazilRegion: scope === 'national' ? selectedState?.region : undefined,
        stateCode: scope === 'national' ? selectedState?.code : undefined,
        stateName: scope === 'national' ? selectedState?.name : undefined,
        city: activeCity,
        name: selectedGooglePlace.name,
        address: selectedGooglePlace.address,
        googlePlaceId: selectedGooglePlace.googlePlaceId,
        lat: selectedGooglePlace.lat,
        lng: selectedGooglePlace.lng,
        category,
        priority,
        reason: reason.trim() || 'Lugar especial para conhecer um dia.',
        rating: selectedGooglePlace.rating,
        userRatingCount: selectedGooglePlace.userRatingCount,
        googleMapsURI: selectedGooglePlace.googleMapsURI,
        websiteURI: selectedGooglePlace.websiteURI,
        ticketUrl: selectedGooglePlace.ticketUrl,
        isFree: selectedGooglePlace.isFree,
        priceLevel: selectedGooglePlace.priceLevel,
        priceSummary: selectedGooglePlace.priceSummary,
        openingHours: selectedGooglePlace.openingHours,
      });

      setJustSavedName(selectedGooglePlace.name);
      setSelectedGooglePlace(null);
      setReason('');
    } finally {
      setSaving(false);
    }
  };

  const heroImage =
    scope === 'national'
      ? DESTINATION_IMAGES.brasil
      : getCountryCoverImage(selectedCountry?.name || '', selectedContinent);

  return (
    <div className="space-y-8">
      {/* Top Hero & Scope Switcher */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 md:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-sky-700 tracking-wide">
              Passo 1 · Escolha o destino
            </p>
            <h1 className="mt-2 text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight text-balance">
              Adicione lugares para conhecer algum dia na vida
            </h1>
            <p className="mt-2 text-sm md:text-base text-slate-600 max-w-xl">
              Explore o mapa do Brasil por região e estado ou pesquise qualquer país e
              cidade do mundo. Veja horários de funcionamento, se a entrada é gratuita ou
              paga e salve o motivo de querer ir lá.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div
              className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200"
              role="tablist"
              aria-label="Tipo de destino"
            >
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'national'}
                onClick={() => {
                  setScope('national');
                  setSelectedGooglePlace(null);
                  setJustSavedName(null);
                }}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  scope === 'national'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Compass className="h-4 w-4" />
                Nacional (Brasil)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === 'international'}
                onClick={() => {
                  setScope('international');
                  setSelectedGooglePlace(null);
                  setJustSavedName(null);
                }}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  scope === 'international'
                    ? 'bg-white text-sky-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Globe className="h-4 w-4" />
                Internacional
              </button>
            </div>
          </div>
        </div>

        {/* Colorful Destination Showcase Image (strictly scoped to National or International) */}
        <div className="lg:col-span-5 relative overflow-hidden rounded-2xl border border-slate-200 min-h-[220px] bg-slate-900">
          <img
            src={heroImage}
            alt={
              scope === 'national'
                ? 'Paisagem colorida do litoral brasileiro'
                : `Paisagem de ${selectedCountry?.name || selectedContinent}`
            }
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
            {scope === 'national' ? (
              <>
                <p className="text-xs font-medium text-emerald-200">
                  🇧🇷 Brasil · {selectedState?.region || 'Todas as regiões'}
                </p>
                <p className="mt-0.5 text-lg font-bold leading-snug">
                  {nationalCity
                    ? `Explorando ${nationalCity} (${selectedState?.code || ''})`
                    : 'Selecione um estado e cidade no Brasil'}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-medium text-sky-200">
                  {selectedCountry
                    ? `${selectedCountry.flag} ${selectedCountry.name} · ${selectedContinent}`
                    : `Destino Internacional · ${selectedContinent}`}
                </p>
                <p className="mt-0.5 text-lg font-bold leading-snug">
                  {intlCity
                    ? `Explorando ${intlCity}`
                    : selectedCountry
                      ? `Selecione ou digite uma cidade em ${selectedCountry.name}`
                      : 'Busque qualquer país e cidade no mundo'}
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Step 2: National (Brazil Interactive Map + Regions + States + Auto City Search) */}
      {scope === 'national' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Passo 2 · Escolha a região, estado e cidade no Brasil
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Clique diretamente em qualquer estado no mapa do Brasil ou filtre por região.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {REGIONS.map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => setSelectedRegion(region)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedRegion === region
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {region}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 rounded-xl bg-slate-50 border border-slate-200/80 p-4">
              <BrazilMap
                selectedRegion={selectedRegion}
                selectedStateCode={selectedState?.code || null}
                onSelectState={handleSelectBrazilState}
                placeCountsByState={placeCountsByState}
              />
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2">
                  Estados ({filteredBrazilStates.length})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                  {filteredBrazilStates.map((st) => {
                    const active = selectedState?.code === st.code;
                    const regColor = BRAZIL_REGION_COLORS[st.region];
                    return (
                      <button
                        key={st.code}
                        type="button"
                        onClick={() => handleSelectBrazilState(st)}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-all cursor-pointer ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                            : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate font-medium">
                          <span
                            className={`inline-block w-2 h-2 rounded-full mr-1.5 ${
                              active ? 'bg-white' : ''
                            }`}
                            style={!active ? { backgroundColor: regColor.active } : undefined}
                          />
                          {st.name}
                        </span>
                        <span
                          className={`ml-1.5 font-mono text-[11px] shrink-0 ${
                            active ? 'text-slate-300' : 'text-slate-400'
                          }`}
                        >
                          {st.code}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedState && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-800">
                        {selectedState.name} ({selectedState.code})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Região {selectedState.region}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{selectedState.highlight}</p>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700 mb-2">
                      Selecione a cidade em {selectedState.name}:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {selectedState.cities.map((c) => {
                        const isCityActive = nationalCity === c.name;
                        return (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() => {
                              setNationalCity(c.name);
                              setNationalCityCenter({ lat: c.lat, lng: c.lng });
                              setSelectedGooglePlace(null);
                            }}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isCityActive
                                ? 'bg-sky-600 text-white'
                                : 'bg-white border border-slate-200 text-slate-700 hover:border-sky-300'
                            }`}
                          >
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="relative pt-1">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={nationalCityInput}
                        onChange={(e) => setNationalCityInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleApplyCustomNationalCity();
                          }
                        }}
                        placeholder={`Buscar outra cidade em ${selectedState.name}...`}
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleApplyCustomNationalCity()}
                        disabled={!nationalCityInput.trim() || resolvingNationalCity}
                        className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {resolvingNationalCity ? 'Localizando...' : 'Usar cidade'}
                      </button>
                    </div>

                    {nationalCitySuggestions.length > 0 && (
                      <ul className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100 max-h-52 overflow-y-auto">
                        {nationalCitySuggestions.map((s, idx) => (
                          <li key={s.placePrediction?.placeId || idx}>
                            <button
                              type="button"
                              onClick={() => void handleSelectNationalCitySuggestion(s)}
                              className="w-full px-3 py-2 text-left text-xs hover:bg-sky-50 flex items-center gap-2 cursor-pointer"
                            >
                              <MapPin className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                              <span className="font-medium text-slate-900 truncate">
                                {s.placePrediction?.text.text}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Step 2: International (Continent -> Live Country Search with Flag -> Auto City Discovery & Search) */}
      {scope === 'international' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Passo 2 · Escolha o continente, busque qualquer país e selecione a cidade
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Digite o nome de qualquer país do mundo (ex.: Vaticano, França, Japão,
              Suíça) para puxar a bandeira e as cidades automaticamente pelo Google Maps.
            </p>
          </div>

          {/* Continents Colorful Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {CONTINENTS.map((cont) => {
              const active = selectedContinent === cont.name;
              return (
                <button
                  key={cont.id}
                  type="button"
                  onClick={() => {
                    setSelectedContinent(cont.name);
                    setSelectedCountry(null);
                    setCountryQuery('');
                    setCountrySuggestions([]);
                    setIntlCities([]);
                    setIntlCity('');
                    setIntlCityInput('');
                    setIntlCitySuggestions([]);
                    setSelectedGooglePlace(null);
                    setJustSavedName(null);
                  }}
                  className={`group relative overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-slate-900 ring-2 ring-slate-900/15 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="h-20 w-full relative overflow-hidden bg-slate-800">
                    <img
                      src={cont.image}
                      alt={cont.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <div
                      className={`absolute inset-0 bg-gradient-to-t ${cont.cardBg} opacity-55 mix-blend-multiply`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                    <span className="absolute bottom-2 left-2.5 right-2 text-xs font-bold text-white leading-tight">
                      {cont.name}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Country Search + Auto City Discovery/Autocomplete */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Country Live Search */}
            <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div>
                <label
                  htmlFor="intl-country-search"
                  className="block text-xs font-bold text-slate-800"
                >
                  1. Buscar país ({selectedContinent})
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  A bandeira e o código do país são identificados automaticamente.
                </p>
              </div>

              <div className="relative">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      id="intl-country-search"
                      type="text"
                      value={countryQuery}
                      onChange={(e) => setCountryQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSearchCountryText();
                        }
                      }}
                      placeholder="Ex.: Vaticano, Itália, Japão, Marrocos..."
                      className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-8 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                    />
                    {countryQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setCountryQuery('');
                          setCountrySuggestions([]);
                          setSelectedCountry(null);
                          setIntlCities([]);
                          setIntlCity('');
                          setSelectedGooglePlace(null);
                        }}
                        aria-label="Limpar busca de país"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSearchCountryText()}
                    disabled={!placesLib || searchingCountry || countryQuery.trim().length < 2}
                    className="rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {searchingCountry ? 'Buscando...' : 'Selecionar'}
                  </button>
                </div>

                {countrySuggestions.length > 0 && (
                  <ul className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100 max-h-60 overflow-y-auto">
                    {countrySuggestions.map((s, idx) => (
                      <li key={s.placePrediction?.placeId || idx}>
                        <button
                          type="button"
                          onClick={() => void handleSelectCountrySuggestion(s)}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-sky-50 transition-colors flex items-center gap-2.5 cursor-pointer"
                        >
                          <Globe className="h-4 w-4 text-sky-600 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {s.placePrediction?.mainText?.text ||
                                s.placePrediction?.text.text}
                            </p>
                            {s.placePrediction?.secondaryText?.text && (
                              <p className="text-xs text-slate-500 truncate">
                                {s.placePrediction.secondaryText.text}
                              </p>
                            )}
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {countryError && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  {countryError}
                </p>
              )}

              {selectedCountry && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-white px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {selectedCountry.flag}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {selectedCountry.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {selectedContinent} · Código {selectedCountry.code}
                      </p>
                    </div>
                  </div>
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                </div>
              )}
            </div>

            {/* Automatic City Discovery + City Autocomplete */}
            <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div>
                <label
                  htmlFor="intl-city-search"
                  className="block text-xs font-bold text-slate-800"
                >
                  2. Escolher ou digitar a cidade
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {selectedCountry
                    ? `Selecione uma cidade encontrada em ${selectedCountry.name} ou digite qualquer outra.`
                    : 'Primeiro busque e selecione o país ao lado.'}
                </p>
              </div>

              {selectedCountry && (
                <>
                  <div className="relative">
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                          id="intl-city-search"
                          type="text"
                          value={intlCityInput}
                          onChange={(e) => setIntlCityInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleApplyIntlCityText();
                            }
                          }}
                          placeholder={`Digite qualquer cidade em ${selectedCountry.name}...`}
                          className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleApplyIntlCityText()}
                        disabled={!intlCityInput.trim() || resolvingIntlCity}
                        className="rounded-xl bg-sky-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {resolvingIntlCity ? 'Buscando...' : 'Usar cidade'}
                      </button>
                    </div>

                    {intlCitySuggestions.length > 0 && (
                      <ul className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100 max-h-60 overflow-y-auto">
                        {intlCitySuggestions.map((s, idx) => (
                          <li key={s.placePrediction?.placeId || idx}>
                            <button
                              type="button"
                              onClick={() => void handleSelectIntlCitySuggestion(s)}
                              className="w-full px-3.5 py-2.5 text-left hover:bg-sky-50 transition-colors flex items-center gap-2.5 cursor-pointer"
                            >
                              <MapPin className="h-4 w-4 text-sky-600 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 truncate">
                                  {s.placePrediction?.mainText?.text ||
                                    s.placePrediction?.text.text}
                                </p>
                                {s.placePrediction?.secondaryText?.text && (
                                  <p className="text-xs text-slate-500 truncate">
                                    {s.placePrediction.secondaryText.text}
                                  </p>
                                )}
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {loadingIntlCities ? (
                    <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
                      <span>Buscando cidades de {selectedCountry.name}...</span>
                    </div>
                  ) : (
                    intlCities.length > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold text-slate-600 mb-2">
                          Cidades encontradas em {selectedCountry.flag}{' '}
                          {selectedCountry.name}:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {intlCities.map((c) => {
                            const isCityActive = intlCity === c.name;
                            return (
                              <button
                                key={c.name}
                                type="button"
                                onClick={() => {
                                  setIntlCity(c.name);
                                  setIntlCityCenter({ lat: c.lat, lng: c.lng });
                                  setSelectedGooglePlace(null);
                                }}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                  isCityActive
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-white border border-slate-200 text-slate-700 hover:border-sky-300'
                                }`}
                              >
                                {c.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Step 3: Google Maps Place Picker + Reason Form */}
      {activeCity && activeCountryName && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-semibold text-sky-700">
                Passo 3 · Conectado ao Google Maps
              </p>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                Adicionar lugar em {activeCity},{' '}
                {scope === 'international' && selectedCountry
                  ? `${selectedCountry.flag} ${activeCountryName}`
                  : activeCountryName}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-sky-600" />
              <span>{activeCity}</span>
              <span aria-hidden="true">·</span>
              <span>{activeRegionLabel}</span>
            </div>
          </div>

          {justSavedName && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>{justSavedName}</strong> foi adicionado à sua lista de lugares!
                </span>
              </div>
              <button
                type="button"
                onClick={onGoToPlaces}
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                Ver meus lugares
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7">
              <GooglePlaceSearch
                city={activeCity}
                regionLabel={activeRegionLabel}
                country={activeCountryName}
                countryCode={activeCountryCode}
                biasCenter={activeBiasCenter}
                selectedPlace={selectedGooglePlace}
                onSelectPlace={(p) => {
                  setSelectedGooglePlace(p);
                  if (p) {
                    setCategory(p.suggestedCategory);
                    setJustSavedName(null);
                  }
                }}
                onEnrichPlace={(patch) => {
                  setSelectedGooglePlace((prev) =>
                    prev ? { ...prev, ...patch } : prev
                  );
                }}
              />
            </div>

            <form
              onSubmit={handleSavePlace}
              className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-slate-900">
                Detalhes da sua lista de desejos
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Categoria do lugar
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(CATEGORY_LABELS) as PlaceCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`rounded-lg px-2.5 py-2 text-xs font-medium text-left transition-colors cursor-pointer truncate ${
                        category === cat
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Quanto você quer ir lá?
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['dream', 'high', 'medium'] as PlacePriority[]).map((prio) => (
                    <button
                      key={prio}
                      type="button"
                      onClick={() => setPriority(prio)}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        priority === prio
                          ? prio === 'dream'
                            ? 'bg-rose-600 text-white'
                            : prio === 'high'
                              ? 'bg-amber-600 text-white'
                              : 'bg-sky-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {prio === 'dream' && <Heart className="h-3 w-3" />}
                      {prio === 'high' && <Sparkles className="h-3 w-3" />}
                      {PRIORITY_LABELS[prio]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="place-reason"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Por que eu quero ir lá?
                </label>
                <textarea
                  id="place-reason"
                  rows={4}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={1200}
                  placeholder="Ex.: Vi fotos da vista do pôr do sol, quero provar o prato clássico da casa ou visitar a exposição permanente..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
              </div>

              <button
                type="submit"
                disabled={!selectedGooglePlace || saving}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {saving
                  ? 'Salvando lugar...'
                  : selectedGooglePlace
                    ? 'Salvar na minha lista'
                    : 'Busque e selecione um lugar acima'}
              </button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
};
