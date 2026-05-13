import type {
  GuideWebhookResponse,
  PlacesCategory,
  PlacesWebhookResponse,
  TransportWebhookResponse,
} from '@/lib/contracts';

export type UiPlacesItem = {
  name: string;
  area: string;
  rating: string;
  note: string;
};

export type UiPlacesSection = {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  items: UiPlacesItem[];
};

const PLACES_META: Record<
  PlacesCategory,
  { id: string; title: string; subtitle: string; accent: string }
> = {
  tourist_attraction: {
    id: 'tourist-attraction',
    title: 'Popular Tourist Attractions',
    subtitle: 'Must-visit highlights for first-time explorers.',
    accent: '#7C3AED',
  },
  markets: {
    id: 'markets',
    title: 'Markets',
    subtitle: 'Great places for local crafts, food, and daily buzz.',
    accent: '#0EA5E9',
  },
  hotels: {
    id: 'hotels',
    title: 'Hotels',
    subtitle: 'Comfort-focused stays for short and business trips.',
    accent: '#F97316',
  },
  homestays: {
    id: 'homestays',
    title: 'Homestays',
    subtitle: 'Warm local hosting with cultural immersion.',
    accent: '#22C55E',
  },
  cafes: {
    id: 'cafes',
    title: 'Cafes',
    subtitle: 'Relaxed corners for coffee, chats, and remote work.',
    accent: '#EAB308',
  },
  restaurants: {
    id: 'restaurants',
    title: 'Restaurants',
    subtitle: 'Popular dining picks for local and global flavors.',
    accent: '#EF4444',
  },
  hospitals: {
    id: 'hospitals',
    title: 'Hospitals',
    subtitle: 'Important healthcare points for emergencies and care.',
    accent: '#14B8A6',
  },
};

export function mapPlacesResponseToUiSections(
  raw: PlacesWebhookResponse
): UiPlacesSection[] {
  return (Object.keys(raw.sections) as PlacesCategory[])
    .filter((key) => (raw.sections[key] ?? []).length > 0)
    .map((key) => ({
      ...PLACES_META[key],
      items: (raw.sections[key] ?? []).map((item) => ({
        name: item.name,
        area: item.area,
        rating: item.rating.toFixed(1),
        note: 'Live details from webhook source.',
      })),
    }));
}

export type UiTransportItem = {
  name: string;
  location: string;
  etaOrStatus: string;
  fare: string;
  note: string;
};

export type UiTransportSection = {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  items: UiTransportItem[];
};

export function mapTransportResponseToUiSections(
  raw: TransportWebhookResponse
): UiTransportSection[] {
  return [
    {
      id: 'taxi-locations',
      title: 'Nearby Taxi Locations',
      subtitle: 'Available cabs near key pickup points in the city.',
      accent: '#7C3AED',
      items: raw.taxis.map((item) => ({
        name: item.name,
        location: 'Assigned pickup zone',
        etaOrStatus: `ETA ${item.etaMin} min`,
        fare: `Rs ${item.fareBaseInr} base fare`,
        note: 'Live details from webhook source.',
      })),
    },
    {
      id: 'auto-parking',
      title: 'Auto Parking & Stands',
      subtitle: 'Nearby auto-rickshaw parking hubs and estimated local fares.',
      accent: '#22C55E',
      items: raw.autoParking.map((item) => ({
        name: item.name,
        location: 'Assigned stand',
        etaOrStatus: `${item.availability} availability`,
        fare: `Rs ${item.fareTypicalInr} typical`,
        note: 'Live details from webhook source.',
      })),
    },
    {
      id: 'traffic-conditions',
      title: 'Traffic Conditions',
      subtitle: 'Current traffic status and fare impact estimates on routes.',
      accent: '#F97316',
      items: raw.traffic.map((item) => ({
        name: item.route,
        location: 'Route segment',
        etaOrStatus: `${item.status} traffic`,
        fare: item.surgeInr > 0 ? `+Rs ${item.surgeInr} surge` : 'No surge',
        note: 'Live details from webhook source.',
      })),
    },
  ].filter((section) => section.items.length > 0);
}

export type UiGuideAssistantMessage = {
  content: string;
  traceId: string;
  sources: Array<{ title: string; url?: string }>;
  suggestions: string[];
  metaLabel?: string;
};

export function mapGuideResponseToUiMessage(
  raw: GuideWebhookResponse
): UiGuideAssistantMessage {
  const metaParts: string[] = [];
  if (raw.metadata?.model) metaParts.push(raw.metadata.model);
  if (typeof raw.metadata?.latencyMs === 'number')
    metaParts.push(`${raw.metadata.latencyMs} ms`);

  return {
    content: raw.reply.trim(),
    traceId: raw.traceId,
    sources: raw.sources ?? [],
    suggestions: raw.suggestions ?? [],
    metaLabel: metaParts.length > 0 ? metaParts.join(' - ') : undefined,
  };
}
