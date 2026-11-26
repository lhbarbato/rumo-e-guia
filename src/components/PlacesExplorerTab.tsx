import React, { useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  CalendarPlus,
  Clock,
  Compass,
  ExternalLink,
  Heart,
  MapPin,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import {
  getCountryCoverImage,
  getCountryFlag,
} from '../data/destinations';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  PlaceCategory,
  PlacePriority,
  SavedPlace,
  ScopeType,
  Trip,
} from '../types/travel';

interface PlacesExplorerTabProps {
  places: SavedPlace[];
  trips: Trip[];
  onUpdatePlace: (
    id: string,
    patch: Partial<Pick<SavedPlace, 'category' | 'priority' | 'reason'>>
  ) => Promise<void>;
  onDeletePlace: (id: string) => Promise<void>;
  onGoToAdd: () => void;
  onAddPlaceToTrip: (place: SavedPlace, tripId: string) => void;
}

interface PlaceMarkerProps {
  place: SavedPlace;
  isSelected: boolean;
  onSelect: (place: SavedPlace) => void;
  onClose: () => void;
  onSendToTrip: (place: SavedPlace) => void;
}

const PlaceMarkerWithInfo: React.FC<PlaceMarkerProps> = ({
  place,
  isSelected,
  onSelect,
  onClose,
  onSendToTrip,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const catColor = CATEGORY_COLORS[place.category];

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.lat, lng: place.lng }}
        title={place.name}
        onClick={() => onSelect(place)}
        zIndex={isSelected ? 50 : place.priority === 'dream' ? 30 : 10}
      >
        <Pin
          background={place.priority === 'dream' ? '#e11d48' : catColor.pin}
          borderColor={place.priority === 'dream' ? '#881337' : catColor.border}
          glyphColor="#ffffff"
          scale={isSelected ? 1.25 : place.priority === 'dream' ? 1.1 : 0.95}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={290}>
          <div className="p-1 space-y-2 text-slate-900">
            <div>
              <p className="text-[11px] font-semibold text-slate-500">
                {getCountryFlag(place.country, place.countryCode)} {place.city},{' '}
                {place.country} · {PRIORITY_LABELS[place.priority]}
              </p>
              <h4 className="text-sm font-bold text-slate-900 leading-snug mt-0.5">
                {place.name}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{place.address}</p>
              {(place.priceSummary || place.isFree !== undefined) && (
                <p className="text-[11px] font-semibold text-indigo-700 mt-1">
                  {place.isFree === true
                    ? place.priceSummary || 'Entrada gratuita'
                    : place.priceSummary}
                </p>
              )}
            </div>
            {place.reason && (
              <p className="text-xs text-slate-700 bg-slate-50 rounded-md p-2 border border-slate-100">
                “{place.reason}”
              </p>
            )}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => onSendToTrip(place)}
                className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
              >
                + Incluir em viagem
              </button>
              {place.googleMapsURI && (
                <a
                  href={place.googleMapsURI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Google Maps
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const MapBoundsController: React.FC<{
  places: SavedPlace[];
  focusedPlace: SavedPlace | null;
  fitTrigger: number;
}> = ({ places, focusedPlace, fitTrigger }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !focusedPlace) return;
    map.panTo({ lat: focusedPlace.lat, lng: focusedPlace.lng });
    if ((map.getZoom() || 0) < 13) {
      map.setZoom(14);
    }
  }, [map, focusedPlace]);

  useEffect(() => {
    if (!map || places.length === 0) return;
    if (places.length === 1) {
      map.panTo({ lat: places[0].lat, lng: places[0].lng });
      map.setZoom(13);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    for (const p of places) {
      bounds.extend({ lat: p.lat, lng: p.lng });
    }
    map.fitBounds(bounds, 48);
  }, [map, places, fitTrigger]);

  return null;
};

export const PlacesExplorerTab: React.FC<PlacesExplorerTabProps> = ({
  places,
  trips,
  onUpdatePlace,
  onDeletePlace,
  onGoToAdd,
  onAddPlaceToTrip,
}) => {
  const [scopeFilter, setScopeFilter] = useState<'all' | ScopeType>('all');
  const [continentFilter, setContinentFilter] = useState<string>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PlaceCategory>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | PlacePriority>('all');
  const [queryText, setQueryText] = useState('');

  const [selectedPlace, setSelectedPlace] = useState<SavedPlace | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);

  // Edit modal
  const [editingPlace, setEditingPlace] = useState<SavedPlace | null>(null);
  const [editReason, setEditReason] = useState('');
  const [editPriority, setEditPriority] = useState<PlacePriority>('dream');
  const [editCategory, setEditCategory] = useState<PlaceCategory>('attraction');
  const [savingEdit, setSavingEdit] = useState(false);

  // Trip picker modal
  const [tripTargetPlace, setTripTargetPlace] = useState<SavedPlace | null>(null);

  const continents = useMemo(() => {
    const set = new Set<string>();
    for (const p of places) {
      if (scopeFilter === 'all' || p.scope === scopeFilter) {
        set.add(p.continent);
      }
    }
    return Array.from(set).sort();
  }, [places, scopeFilter]);

  const countries = useMemo(() => {
    const set = new Set<string>();
    for (const p of places) {
      if (
        (scopeFilter === 'all' || p.scope === scopeFilter) &&
        (continentFilter === 'all' || p.continent === continentFilter)
      ) {
        set.add(p.country);
      }
    }
    return Array.from(set).sort();
  }, [places, scopeFilter, continentFilter]);

  const cities = useMemo(() => {
    const set = new Set<string>();
    for (const p of places) {
      if (
        (scopeFilter === 'all' || p.scope === scopeFilter) &&
        (continentFilter === 'all' || p.continent === continentFilter) &&
        (countryFilter === 'all' || p.country === countryFilter)
      ) {
        set.add(p.city);
      }
    }
    return Array.from(set).sort();
  }, [places, scopeFilter, continentFilter, countryFilter]);

  const filteredPlaces = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return places.filter((p) => {
      if (scopeFilter !== 'all' && p.scope !== scopeFilter) return false;
      if (continentFilter !== 'all' && p.continent !== continentFilter) return false;
      if (countryFilter !== 'all' && p.country !== countryFilter) return false;
      if (cityFilter !== 'all' && p.city !== cityFilter) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && p.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.city} ${p.country} ${p.stateName || ''} ${p.address} ${p.reason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    places,
    scopeFilter,
    continentFilter,
    countryFilter,
    cityFilter,
    categoryFilter,
    priorityFilter,
    queryText,
  ]);

  const clearFilters = () => {
    setScopeFilter('all');
    setContinentFilter('all');
    setCountryFilter('all');
    setCityFilter('all');
    setCategoryFilter('all');
    setPriorityFilter('all');
    setQueryText('');
  };

  const openEditModal = (place: SavedPlace) => {
    setEditingPlace(place);
    setEditReason(place.reason);
    setEditPriority(place.priority);
    setEditCategory(place.category);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlace) return;
    setSavingEdit(true);
    try {
      await onUpdatePlace(editingPlace.id, {
        reason: editReason.trim(),
        priority: editPriority,
        category: editCategory,
      });
      setEditingPlace(null);
    } finally {
      setSavingEdit(false);
    }
  };

  if (places.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center max-w-2xl mx-auto">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
          <Compass className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900">
          Sua lista de lugares ainda está vazia
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Adicione restaurantes, museus, parques e pontos turísticos no Brasil ou no mundo
          usando o Google Maps para vê-los no mapa geral e filtrar por destino.
        </p>
        <button
          type="button"
          onClick={onGoToAdd}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Adicionar primeiro lugar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Meus Lugares &amp; Mapa Geral
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Exibindo {filteredPlaces.length} de {places.length} lugares salvos
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'national', label: 'Nacional' },
                  { id: 'international', label: 'Internacional' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setScopeFilter(tab.id);
                    setContinentFilter('all');
                    setCountryFilter('all');
                    setCityFilter('all');
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scopeFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedPlace(null);
                setFitTrigger((n) => n + 1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Centralizar pins no mapa
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Filtrar por nome, motivo ou endereço..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filtrar por continente"
            value={continentFilter}
            onChange={(e) => {
              setContinentFilter(e.target.value);
              setCountryFilter('all');
              setCityFilter('all');
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:bg-white focus:border-sky-500 focus:outline-none"
          >
            <option value="all">Todos os continentes</option>
            {continents.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por país"
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setCityFilter('all');
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:bg-white focus:border-sky-500 focus:outline-none"
          >
            <option value="all">Todos os países</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por cidade"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:bg-white focus:border-sky-500 focus:outline-none"
          >
            <option value="all">Todas as cidades</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por prioridade"
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as 'all' | PlacePriority)
            }
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:bg-white focus:border-sky-500 focus:outline-none"
          >
            <option value="all">Todas as prioridades</option>
            <option value="dream">Sonho de vida</option>
            <option value="high">Quero muito ir</option>
            <option value="medium">Se der tempo</option>
          </select>
        </div>

        {/* Category Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Todas categorias
            </button>
            {(Object.keys(CATEGORY_LABELS) as PlaceCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {(scopeFilter !== 'all' ||
            continentFilter !== 'all' ||
            countryFilter !== 'all' ||
            cityFilter !== 'all' ||
            categoryFilter !== 'all' ||
            priorityFilter !== 'all' ||
            queryText) && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </section>

      {/* General Map with Pins */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-rose-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Mapa geral dos seus desejos de viagem
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600 inline-block" />
              Sonho de vida
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-600 inline-block" />
              Demais categorias
            </span>
          </div>
        </div>

        <div className="h-[420px] w-full relative">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={{ lat: -14.235, lng: -51.9253 }}
            defaultZoom={3}
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <MapBoundsController
              places={filteredPlaces}
              focusedPlace={selectedPlace}
              fitTrigger={fitTrigger}
            />
            {filteredPlaces.map((place) => (
              <PlaceMarkerWithInfo
                key={place.id}
                place={place}
                isSelected={selectedPlace?.id === place.id}
                onSelect={(p) => setSelectedPlace(p)}
                onClose={() => setSelectedPlace(null)}
                onSendToTrip={(p) => setTripTargetPlace(p)}
              />
            ))}
          </GoogleMap>
        </div>
      </section>

      {/* Places Grid */}
      {filteredPlaces.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Nenhum lugar corresponde aos filtros atuais.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
          >
            Mostrar todos os {places.length} lugares
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPlaces.map((place) => {
            const cover = getCountryCoverImage(place.country, place.continent);
            const flag = getCountryFlag(place.country, place.countryCode);
            const isSelected = selectedPlace?.id === place.id;

            return (
              <article
                key={place.id}
                className={`rounded-2xl border bg-white overflow-hidden flex flex-col justify-between transition-all ${
                  isSelected
                    ? 'border-sky-500 ring-2 ring-sky-500/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="relative h-36 w-full bg-slate-900 overflow-hidden">
                    <img
                      src={cover}
                      alt={`${place.city}, ${place.country}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 text-white">
                      <p className="text-xs text-slate-200 truncate">
                        {flag} {place.city}
                        {place.stateCode ? ` (${place.stateCode})` : ''} · {place.country}
                      </p>
                      <h3 className="text-base font-bold leading-snug truncate mt-0.5">
                        {place.name}
                      </h3>
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">
                        {CATEGORY_LABELS[place.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          place.priority === 'dream'
                            ? 'text-rose-600'
                            : place.priority === 'high'
                              ? 'text-amber-700'
                              : 'text-sky-700'
                        }`}
                      >
                        {place.priority === 'dream' && <Heart className="h-3 w-3" />}
                        {place.priority === 'high' && <Sparkles className="h-3 w-3" />}
                        {PRIORITY_LABELS[place.priority]}
                      </span>
                      {place.rating && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums text-amber-700 font-medium">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {place.rating.toFixed(1)}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-xs text-slate-500 line-clamp-2">{place.address}</p>

                    {(place.isFree !== undefined ||
                      place.priceSummary ||
                      place.ticketUrl ||
                      place.websiteURI) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            place.isFree === true
                              ? 'text-emerald-700'
                              : 'text-indigo-700'
                          }`}
                        >
                          <Ticket className="h-3.5 w-3.5 shrink-0" />
                          {place.isFree === true
                            ? place.priceSummary || 'Entrada gratuita'
                            : place.priceSummary || 'Verificar valores'}
                        </span>
                        {(place.ticketUrl || place.websiteURI) && (
                          <a
                            href={place.ticketUrl || place.websiteURI}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
                          >
                            {place.isFree === false ? 'Ingressos / Site' : 'Site oficial'}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}

                    {place.openingHours && place.openingHours.length > 0 && (
                      <details className="text-xs text-slate-600">
                        <summary className="inline-flex items-center gap-1 font-medium text-sky-700 cursor-pointer hover:underline select-none">
                          <Clock className="h-3 w-3" />
                          Horários de funcionamento
                        </summary>
                        <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-600 bg-slate-50 rounded-lg p-2 border border-slate-100">
                          {place.openingHours.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      </details>
                    )}

                    {place.reason && (
                      <p className="text-sm text-slate-800 bg-slate-50 rounded-xl p-3 border border-slate-100 leading-relaxed">
                        {place.reason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPlace(place);
                        window.scrollTo({ top: 180, behavior: 'smooth' });
                      }}
                      className="font-semibold text-sky-700 hover:underline cursor-pointer"
                    >
                      Ver no mapa
                    </button>
                    <button
                      type="button"
                      onClick={() => setTripTargetPlace(place)}
                      className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Roteiro
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {place.googleMapsURI && (
                      <a
                        href={place.googleMapsURI}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Abrir no Google Maps"
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(place)}
                      title="Editar motivo e prioridade"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeletePlace(place.id)}
                      title="Remover lugar"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Edit Place Modal */}
      {editingPlace && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-500">Editar lugar</p>
                <h3 className="text-lg font-bold text-slate-900">{editingPlace.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPlace(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Categoria
                </label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as PlaceCategory)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                >
                  {(Object.keys(CATEGORY_LABELS) as PlaceCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Prioridade
                </label>
                <select
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as PlacePriority)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                >
                  {(['dream', 'high', 'medium'] as PlacePriority[]).map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Por que você quer ir lá?
                </label>
                <textarea
                  rows={4}
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  maxLength={1200}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPlace(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  {savingEdit ? 'Salvando...' : 'Salvar alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Send Place to Trip Modal */}
      {tripTargetPlace && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-emerald-700">
                  Incluir no planejamento
                </p>
                <h3 className="text-lg font-bold text-slate-900">
                  {tripTargetPlace.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {tripTargetPlace.city}, {tripTargetPlace.country}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTripTargetPlace(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {trips.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center space-y-2">
                <p className="text-sm text-slate-700">
                  Você ainda não criou nenhuma viagem.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const p = tripTargetPlace;
                    setTripTargetPlace(null);
                    onAddPlaceToTrip(p, '__new__');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Criar viagem para {tripTargetPlace.city}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600">
                  Escolha uma viagem para abrir e adicionar este local:
                </p>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {trips.map((trip) => (
                    <button
                      key={trip.id}
                      type="button"
                      onClick={() => {
                        const p = tripTargetPlace;
                        setTripTargetPlace(null);
                        onAddPlaceToTrip(p, trip.id);
                      }}
                      className="w-full flex items-center justify-between rounded-xl border border-slate-200 p-3 text-left hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors cursor-pointer"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{trip.title}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {trip.city}, {trip.country} · {trip.startDate} até {trip.endDate}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-emerald-700">
                        Abrir
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const p = tripTargetPlace;
                    setTripTargetPlace(null);
                    onAddPlaceToTrip(p, '__new__');
                  }}
                  className="w-full rounded-xl border border-dashed border-slate-300 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  + Criar nova viagem em {tripTargetPlace.city}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
