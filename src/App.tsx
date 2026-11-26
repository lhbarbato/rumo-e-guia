import React, { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { Check, Link2 } from 'lucide-react';
import { AddPlaceTab } from './components/AddPlaceTab';
import { PlacesExplorerTab } from './components/PlacesExplorerTab';
import { TripPlannerTab } from './components/TripPlannerTab';
import { useTravelStore } from './hooks/useTravelStore';
import { SavedPlace } from './types/travel';

type MainTab = 'add' | 'places' | 'trips';

const BUILD_TIME_GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('add');
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    BUILD_TIME_GOOGLE_MAPS_API_KEY
  );
  const [mapsConfigReady, setMapsConfigReady] = useState<boolean>(
    Boolean(BUILD_TIME_GOOGLE_MAPS_API_KEY)
  );

  // External handoff from PlacesExplorerTab -> TripPlannerTab
  const [tripTargetId, setTripTargetId] = useState<string | null>(null);
  const [tripSeedPlace, setTripSeedPlace] = useState<SavedPlace | null>(null);

  const {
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
  } = useTravelStore();

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    if (BUILD_TIME_GOOGLE_MAPS_API_KEY) return;
    let active = true;
    fetch('/api/client-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.googleMapsApiKey === 'string') {
          setMapsApiKey(data.googleMapsApiKey);
        }
      })
      .catch(() => {
        // Fallback to empty key if runtime config endpoint is unavailable
      })
      .finally(() => {
        if (active) setMapsConfigReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSendPlaceToTrip = (place: SavedPlace, tripId: string) => {
    setTripSeedPlace(place);
    setTripTargetId(tripId);
    setActiveTab('trips');
  };

  const handleDeletePlace = async (id: string) => {
    if (tripSeedPlace?.id === id) {
      setTripSeedPlace(null);
      setTripTargetId(null);
    }
    await deletePlace(id);
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  if (!mapsConfigReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Carregando Rumo &amp; Guia...
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={mapsApiKey}
      language="pt-BR"
      region="BR"
      libraries={['places', 'routes', 'marker']}
    >
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* 3-Zone Top Bar Contract */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-8">
            {/* Zone 1: Single text element wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('add')}
              className="text-lg font-extrabold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 cursor-pointer"
            >
              Rumo &amp; Guia
            </button>

            {/* Zone 2: 3 main navigation tabs */}
            <nav
              aria-label="Navegação principal"
              className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
            >
              <button
                type="button"
                onClick={() => setActiveTab('add')}
                className={`text-sm font-semibold pb-0.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'add'
                    ? 'border-sky-600 text-sky-700'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Adicionar Lugar
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('places')}
                className={`text-sm font-semibold pb-0.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  activeTab === 'places'
                    ? 'border-sky-600 text-sky-700'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Meus Lugares{places.length > 0 ? ` (${places.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('trips')}
                className={`text-sm font-semibold pb-0.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  activeTab === 'trips'
                    ? 'border-sky-600 text-sky-700'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Planejar Viagem{trips.length > 0 ? ` (${trips.length})` : ''}
              </button>
            </nav>

            {/* Zone 3: 1 primary utility action */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Link copiado</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5 text-slate-600" />
                    <span>Copiar link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 md:py-8">
          {activeTab === 'add' && (
            <AddPlaceTab
              places={places}
              onAddPlace={addPlace}
              onGoToPlaces={() => setActiveTab('places')}
            />
          )}

          {activeTab === 'places' && (
            <PlacesExplorerTab
              places={places}
              trips={trips}
              onUpdatePlace={updatePlace}
              onDeletePlace={handleDeletePlace}
              onGoToAdd={() => setActiveTab('add')}
              onAddPlaceToTrip={handleSendPlaceToTrip}
            />
          )}

          {activeTab === 'trips' && (
            <TripPlannerTab
              places={places}
              trips={trips}
              stopsByTrip={stopsByTrip}
              hotelsByTrip={hotelsByTrip}
              transportsByTrip={transportsByTrip}
              initialCreateFromPlace={tripSeedPlace}
              selectedTripIdFromOutside={tripTargetId}
              onClearExternalTripRequest={() => {
                setTripTargetId(null);
                setTripSeedPlace(null);
              }}
              onCreateTrip={createTrip}
              onDeleteTrip={deleteTrip}
              onAddStop={addStop}
              onUpdateStop={updateStop}
              onDeleteStop={deleteStop}
              onAddHotel={addHotel}
              onDeleteHotel={deleteHotel}
              onAddTransport={addTransport}
              onDeleteTransport={deleteTransport}
            />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white py-4 mt-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Rumo &amp; Guia · Mapas e rotas com Google Maps Platform</span>
            <span>Sincronizado automaticamente entre todos os dispositivos deste link</span>
          </div>
        </footer>
      </div>
    </APIProvider>
  );
}
