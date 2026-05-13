export type VoyagePageKey = 'home' | 'places' | 'transport' | 'guide';
export const CONTRACT_VERSION = '1.0' as const;

export type ChatRole = 'user' | 'assistant';

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type BaseWebhookRequest = {
  contractVersion: typeof CONTRACT_VERSION;
  page: VoyagePageKey;
  userId: string;
  timestamp: string;
  observability: {
    traceId: string;
    sessionId: string;
    clientSentAt: string;
  };
};

export type BaseWebhookResponse = {
  contractVersion: typeof CONTRACT_VERSION;
  ok: boolean;
  traceId: string;
};

export type HomeWebhookRequest = BaseWebhookRequest & {
  page: 'home';
  context: {
    city: string;
  };
};

export type HomeRecommendation = {
  id: string;
  title: string;
  category: string;
  lat: number;
  lng: number;
  distanceKm: number;
  imageUrl?: string;
};

export type HomeWebhookResponse = {
  contractVersion: typeof CONTRACT_VERSION;
  ok: boolean;
  recommendations: HomeRecommendation[];
};

export type PlacesCategory =
  | 'tourist_attraction'
  | 'markets'
  | 'hotels'
  | 'homestays'
  | 'cafes'
  | 'restaurants'
  | 'hospitals';

export type PlacesWebhookRequest = BaseWebhookRequest & {
  page: 'places';
  filters: {
    categories?: PlacesCategory[];
    maxDistanceKm?: number;
    context?: {
      city: string;
    };
  };
};

export type PlacesItem = {
  name: string;
  area: string;
  rating: number;
};

export type PlacesWebhookResponse = BaseWebhookResponse & {
  sections: Partial<Record<PlacesCategory, PlacesItem[]>>;
};

export type TransportWebhookRequest = BaseWebhookRequest & {
  page: 'transport';
  route?: {
    from: string;
    to: string;
  };
};

export type TransportTaxi = {
  name: string;
  etaMin: number;
  fareBaseInr: number;
};

export type TransportAutoParking = {
  name: string;
  availability: 'low' | 'medium' | 'high';
  fareTypicalInr: string;
};

export type TransportTraffic = {
  route: string;
  status: 'light' | 'moderate' | 'heavy';
  surgeInr: number;
};

export type TransportWebhookResponse = BaseWebhookResponse & {
  taxis: TransportTaxi[];
  autoParking: TransportAutoParking[];
  traffic: TransportTraffic[];
};

export type GuideWebhookRequest = BaseWebhookRequest & {
  page: 'guide';
  messages: ChatMessage[];
};

export type GuideWebhookResponse = BaseWebhookResponse & {
  reply: string;
  suggestions?: string[];
  sources?: Array<{
    title: string;
    url?: string;
  }>;
  metadata?: {
    model?: string;
    latencyMs?: number;
  };
};
