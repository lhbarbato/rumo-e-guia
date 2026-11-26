export type ScopeType = 'national' | 'international';

export type PlaceCategory =
  | 'restaurant'
  | 'museum'
  | 'attraction'
  | 'cafe'
  | 'park'
  | 'shopping'
  | 'nightlife'
  | 'other';

export type PlacePriority = 'dream' | 'high' | 'medium';

export type DayPeriod = 'morning' | 'afternoon' | 'night';

export type TransportMode = 'flight' | 'bus' | 'train' | 'car' | 'ferry' | 'other';

export interface SavedPlace {
  id: string;
  workspaceId: string;
  scope: ScopeType;
  continent: string;
  country: string;
  countryCode: string;
  brazilRegion?: string;
  stateCode?: string;
  stateName?: string;
  city: string;
  name: string;
  address: string;
  googlePlaceId: string;
  lat: number;
  lng: number;
  category: PlaceCategory;
  priority: PlacePriority;
  reason: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsURI?: string;
  websiteURI?: string;
  ticketUrl?: string;
  isFree?: boolean;
  priceLevel?: string;
  priceSummary?: string;
  openingHours?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Trip {
  id: string;
  workspaceId: string;
  title: string;
  scope: ScopeType;
  continent: string;
  country: string;
  countryCode: string;
  stateCode?: string;
  city: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TripStop {
  id: string;
  workspaceId: string;
  tripId: string;
  date: string; // YYYY-MM-DD
  period: DayPeriod;
  arrivalTime?: string;   // legacy optional HH:mm
  departureTime?: string; // legacy optional HH:mm
  savedPlaceId?: string;
  googlePlaceId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  category: PlaceCategory;
  notes?: string;
  openingHours?: string[];
  websiteURI?: string;
  ticketUrl?: string;
  isFree?: boolean;
  priceSummary?: string;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface TripHotel {
  id: string;
  workspaceId: string;
  tripId: string;
  name: string;
  address: string;
  googlePlaceId?: string;
  lat?: number;
  lng?: number;
  checkInDate: string;  // YYYY-MM-DD
  checkInTime: string;  // HH:mm
  checkOutDate: string; // YYYY-MM-DD
  checkOutTime: string; // HH:mm
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TripTransport {
  id: string;
  workspaceId: string;
  tripId: string;
  mode: TransportMode;
  carrier: string;
  code?: string;
  origin: string;
  destination: string;
  departureDate: string; // YYYY-MM-DD
  departureTime: string; // HH:mm
  arrivalDate: string;   // YYYY-MM-DD
  arrivalTime: string;   // HH:mm
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface LegRouteInfo {
  fromStopId: string;
  toStopId: string;
  walking?: {
    distanceMeters: number;
    durationMinutes: number;
    encodedPolyline?: string;
  };
  driving?: {
    distanceMeters: number;
    durationMinutes: number;
  };
  transit?: {
    available: boolean;
    distanceMeters?: number;
    durationMinutes?: number;
    lines: Array<{
      shortName: string;
      name: string;
      vehicleType: string;
      color?: string;
      departureStop?: string;
      arrivalStop?: string;
    }>;
  };
  loading: boolean;
  error?: string;
}

export const CATEGORY_LABELS: Record<PlaceCategory, string> = {
  restaurant: 'Restaurante',
  museum: 'Museu',
  attraction: 'Ponto Turístico',
  cafe: 'Café & Padaria',
  park: 'Parque & Natureza',
  shopping: 'Compras & Mercados',
  nightlife: 'Bar & Vida Noturna',
  other: 'Outro',
};

export const CATEGORY_COLORS: Record<
  PlaceCategory,
  { bg: string; text: string; pin: string; border: string }
> = {
  restaurant: { bg: 'bg-rose-50', text: 'text-rose-700', pin: '#e11d48', border: '#be123c' },
  museum: { bg: 'bg-indigo-50', text: 'text-indigo-700', pin: '#4f46e5', border: '#3730a3' },
  attraction: { bg: 'bg-amber-50', text: 'text-amber-700', pin: '#d97706', border: '#b45309' },
  cafe: { bg: 'bg-orange-50', text: 'text-orange-700', pin: '#ea580c', border: '#c2410c' },
  park: { bg: 'bg-emerald-50', text: 'text-emerald-700', pin: '#059669', border: '#047857' },
  shopping: { bg: 'bg-sky-50', text: 'text-sky-700', pin: '#0284c7', border: '#0369a1' },
  nightlife: { bg: 'bg-fuchsia-50', text: 'text-fuchsia-700', pin: '#c026d3', border: '#a21caf' },
  other: { bg: 'bg-slate-100', text: 'text-slate-700', pin: '#475569', border: '#334155' },
};

export const PRIORITY_LABELS: Record<PlacePriority, string> = {
  dream: 'Sonho de vida',
  high: 'Quero muito ir',
  medium: 'Se der tempo',
};

export const PERIOD_LABELS: Record<DayPeriod, { label: string; range: string }> = {
  morning: { label: 'Manhã', range: '06:00 – 12:00' },
  afternoon: { label: 'Tarde', range: '12:00 – 18:00' },
  night: { label: 'Noite', range: '18:00 – 23:59' },
};

export const TRANSPORT_MODE_LABELS: Record<TransportMode, string> = {
  flight: 'Voo',
  bus: 'Ônibus',
  train: 'Trem',
  car: 'Carro / Estrada',
  ferry: 'Navio / Balsa',
  other: 'Outro transporte',
};
