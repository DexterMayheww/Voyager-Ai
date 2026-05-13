'use client'

import { Navbar } from '@/components/Navbar';
import { useTheme } from '@/components/ThemeProvider';
import { placesWebhookResponseSchema } from '@/lib/contracts.schemas';
import { CONTRACT_VERSION } from '@/lib/contracts';
import { mapPlacesResponseToUiSections, type UiPlacesSection } from '@/lib/display-models';
import { createClientTraceId, getClientSessionId, nowIso } from '@/lib/observability';
import { clearPageCache, readPageCache, writePageCache } from '@/lib/page-cache';
import { postToWebhook } from '@/lib/webhook-client';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Building2, Coffee, Hotel, House, Landmark, ShoppingBag, Stethoscope, Utensils } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { PlacesWebhookRequest } from '@/lib/contracts';

type PlaceItem = {
  name: string;
  area: string;
  rating: string;
  note: string;
};

type PlaceSection = {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  items: PlaceItem[];
};
type CachedPlaceSection = Omit<PlaceSection, 'icon'>;

const ICON_BY_SECTION_ID: Record<string, React.ComponentType<{ className?: string }>> = {
  'tourist-attraction': Landmark,
  markets: ShoppingBag,
  hotels: Hotel,
  homestays: House,
  cafes: Coffee,
  restaurants: Utensils,
  hospitals: Stethoscope,
};

const PLACE_SECTIONS: PlaceSection[] = mapPlacesResponseToUiSections({
  contractVersion: CONTRACT_VERSION,
  ok: true,
  traceId: 'local-places-seed',
  sections: {
    tourist_attraction: [
      { name: 'Kangla Fort', area: 'Kangla', rating: 4.7 },
      { name: 'Loktak Lake Viewpoint', area: 'Moirang', rating: 4.8 },
      { name: 'Shree Govindajee Temple', area: 'Palace Compound', rating: 4.6 },
    ],
    markets: [
      { name: 'Ima Keithel', area: 'Khwairamband', rating: 4.8 },
      { name: 'Paona Bazaar', area: 'Paona Road', rating: 4.3 },
      { name: 'Thangal Bazaar', area: 'Thangal Road', rating: 4.2 },
    ],
    hotels: [
      { name: 'Classic Grande', area: 'Chingmeirong', rating: 4.5 },
      { name: 'Sangai Continental', area: 'M.G. Avenue', rating: 4.2 },
      { name: 'The Leimayol', area: 'North AOC', rating: 4.1 },
    ],
    homestays: [
      { name: 'Meitei Courtyard Stay', area: 'Singjamei', rating: 4.6 },
      { name: 'Laiharoba Nest', area: 'Lamphel', rating: 4.4 },
      { name: 'Valley Breeze Homestay', area: 'Porompat', rating: 4.5 },
    ],
    cafes: [
      { name: 'Aurora Brew House', area: 'RIMS Road', rating: 4.5 },
      { name: 'Cloud Cup Cafe', area: 'Keishampat', rating: 4.4 },
      { name: 'Lotus Bean', area: 'Uripok', rating: 4.3 },
    ],
    restaurants: [
      { name: 'Eromba Kitchen', area: 'Sagolband', rating: 4.7 },
      { name: 'City Flame Grill', area: 'B.T. Road', rating: 4.3 },
      { name: 'Bamboo Spoon', area: 'Wangkhei', rating: 4.4 },
    ],
    hospitals: [
      { name: 'RIMS Hospital', area: 'Lamphelpat', rating: 4.2 },
      { name: 'JNIMS', area: 'Porompat', rating: 4.1 },
      { name: 'Shija Hospitals', area: 'Langol', rating: 4.4 },
    ],
  },
}).map((section) => ({
  ...section,
  icon: ICON_BY_SECTION_ID[section.id] ?? Landmark,
}));

const PLACES_CACHE_KEY = 'voyager:places:v1';
const CACHE_MAX_AGE_MS = 10 * 60 * 1000;

function withIcons(sections: CachedPlaceSection[]): PlaceSection[] {
  return sections.map((section) => ({
    ...section,
    icon: ICON_BY_SECTION_ID[section.id] ?? Landmark,
  }));
}

function stripIcons(sections: PlaceSection[]): CachedPlaceSection[] {
  return sections.map(({ icon: _icon, ...rest }) => rest);
}

async function fetchPlacesData(sessionId: string, mode: string | null): Promise<UiPlacesSection[]> {
  if (mode === 'error') {
    throw new Error('Simulated places fetch error');
  }

  const traceId = createClientTraceId();
  const timestamp = nowIso();
  const payload: PlacesWebhookRequest = {
    contractVersion: CONTRACT_VERSION,
    page: 'places',
    userId: 'demo-user-01',
    timestamp,
    observability: {
      traceId,
      sessionId,
      clientSentAt: timestamp,
    },
    filters: {
      categories: ['tourist_attraction', 'markets', 'cafes'],
      maxDistanceKm: 15,
      context: {
        city: 'Imphal',
      },
    },
  };

  const rawResponse = await postToWebhook({
    endpoint: '/api/places',
    payload,
    responseSchema: placesWebhookResponseSchema,
    telemetry: {
      traceId,
      sessionId,
      page: 'places',
    },
  });

  if (mode === 'empty') return [];
  return mapPlacesResponseToUiSections(rawResponse);
}

export default function PlacesPage() {
  const { isLightMode } = useTheme();
  const searchParams = useSearchParams();
  const mode = searchParams.get('state');
  const [sessionId] = useState<string>(() =>
    typeof window === 'undefined' ? 'server-session' : getClientSessionId()
  );
  const [sections, setSections] = useState<PlaceSection[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);

  useEffect(() => {
    const cached = readPageCache<CachedPlaceSection[]>(PLACES_CACHE_KEY, CACHE_MAX_AGE_MS);
    if (!cached?.length) return;
    setSections(withIcons(cached));
    setState('ready');
    setIsRefreshing(true);
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (sections.length > 0) {
        setState('ready');
        setIsRefreshing(true);
      }

      try {
        const rawFreshData = await fetchPlacesData(sessionId, mode);
        const freshData: PlaceSection[] = rawFreshData.map((section) => ({
          ...section,
          icon: ICON_BY_SECTION_ID[section.id] ?? Landmark,
        }));
        if (freshData.length === 0) {
          setSections([]);
          clearPageCache(PLACES_CACHE_KEY);
          setState('empty');
          setRefreshNotice(null);
          return;
        }

        setSections(freshData);
        writePageCache(PLACES_CACHE_KEY, stripIcons(freshData));
        setState('ready');
        setRefreshNotice(null);
      } catch {
        if (sections.length > 0) {
          setState('ready');
          setRefreshNotice('Showing cached places data. Live refresh failed.');
          return;
        }
        setState('error');
      }
      finally {
        setIsRefreshing(false);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [mode, sections.length, sessionId]);

  const retryLoad = () => {
    setRefreshNotice(null);
    setIsRefreshing(true);
    setState('loading');
    window.setTimeout(() => {
      setSections(PLACE_SECTIONS);
      writePageCache(PLACES_CACHE_KEY, stripIcons(PLACE_SECTIONS));
      setState('ready');
      setIsRefreshing(false);
    }, 500);
  };

  return (
    <main suppressHydrationWarning className={`min-h-screen pb-32 transition-colors ${isLightMode ? 'bg-[#ECFEFF] text-[#0F172A]' : 'bg-[#050505] text-[#EDEDED]'}`}>
      <div suppressHydrationWarning className={`fixed inset-0 pointer-events-none transition-all duration-500 ${
        isLightMode
          ? 'bg-[radial-gradient(circle_at_20%_15%,#8BE9FF_0%,#6FCF97_35%,#5DA9E9_100%)] opacity-20'
          : 'bg-[radial-gradient(circle_at_50%_10%,#1B1B1B_0%,#050505_55%)]'
      }`} />

      <section suppressHydrationWarning className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 pt-16 sm:pt-20">
        <div className="w-16 h-16 bg-[#7C3AED] rounded-3xl flex items-center justify-center shadow-2xl shadow-[#7C3AED]/30 mb-6">
          <Building2 className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-4xl sm:text-5xl font-serif italic tracking-tight">Places Around Imphal</h1>
        <p suppressHydrationWarning className={`mt-4 max-w-2xl leading-relaxed ${isLightMode ? 'text-slate-700' : 'text-[#EDEDED]/55'}`}>
          Explore curated sample listings across sightseeing, shopping, stays, food, and essential services.
        </p>
        {(isRefreshing || refreshNotice) && (
          <p suppressHydrationWarning className={`mt-3 text-xs uppercase tracking-[0.12em] ${isLightMode ? 'text-sky-700' : 'text-sky-300'}`}>
            {isRefreshing ? 'Refreshing places data in background...' : refreshNotice}
          </p>
        )}

        <div suppressHydrationWarning className="mt-12 space-y-10">
          {state === 'loading' && (
            <>
              {PLACE_SECTIONS.slice(0, 3).map((section) => (
                <section key={section.id} className={`rounded-3xl backdrop-blur-sm p-6 sm:p-8 ${
                  isLightMode
                    ? 'border border-sky-100 bg-white/80 shadow-[0_20px_45px_rgba(14,165,233,0.12)]'
                    : 'border border-white/10 bg-[#0F0F0F]/80'
                }`}>
                  <div className="h-8 w-56 rounded-lg bg-slate-300/30 animate-pulse" />
                  <div className="h-4 w-80 rounded-md bg-slate-300/20 animate-pulse mt-3" />
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mt-6">
                    {[0, 1, 2].map((idx) => (
                      <article key={idx} className={`rounded-2xl p-4 ${
                        isLightMode ? 'border border-sky-100 bg-white' : 'border border-white/10 bg-[#161616]/80'
                      }`}>
                        <div className="h-5 w-32 rounded-md bg-slate-300/30 animate-pulse" />
                        <div className="h-4 w-20 rounded-md bg-slate-300/20 animate-pulse mt-2" />
                        <div className="h-4 w-full rounded-md bg-slate-300/20 animate-pulse mt-4" />
                        <div className="h-4 w-4/5 rounded-md bg-slate-300/20 animate-pulse mt-2" />
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </>
          )}

          {state === 'error' && (
            <section className={`rounded-3xl backdrop-blur-sm p-6 sm:p-8 ${
              isLightMode
                ? 'border border-rose-200 bg-white/85 shadow-[0_20px_45px_rgba(14,165,233,0.12)]'
                : 'border border-rose-500/40 bg-[#0F0F0F]/80'
            }`}>
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-500" />
                <h2 className="text-2xl font-serif italic">Unable to load places data</h2>
              </div>
              <p className={`mt-3 ${isLightMode ? 'text-slate-700' : 'text-[#EDEDED]/70'}`}>
                The data source did not respond correctly. Retry after checking your webhook flow.
              </p>
              <button
                type="button"
                onClick={retryLoad}
                className="mt-5 h-10 px-4 rounded-xl bg-[#7C3AED] text-white text-xs font-bold uppercase tracking-[0.12em]"
              >
                <span className="inline-flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry
                </span>
              </button>
            </section>
          )}

          {state === 'empty' && (
            <section className={`rounded-3xl backdrop-blur-sm p-6 sm:p-8 ${
              isLightMode
                ? 'border border-sky-100 bg-white/85 shadow-[0_20px_45px_rgba(14,165,233,0.12)]'
                : 'border border-white/10 bg-[#0F0F0F]/80'
            }`}>
              <h2 className="text-2xl font-serif italic">No places found</h2>
              <p className={`mt-3 ${isLightMode ? 'text-slate-700' : 'text-[#EDEDED]/70'}`}>
                No categories matched this request. Adjust your filters and try again.
              </p>
            </section>
          )}

          {state === 'ready' && sections.map((section) => {
            const Icon = section.icon;
            return (
              <section key={section.id} aria-labelledby={section.id} className={`rounded-3xl backdrop-blur-sm p-6 sm:p-8 ${
                isLightMode
                  ? 'border border-sky-100 bg-white/80 shadow-[0_20px_45px_rgba(14,165,233,0.12)]'
                  : 'border border-white/10 bg-[#0F0F0F]/80'
              }`}>
                <div className="flex items-start justify-between gap-4 mb-6">
                  <div>
                    <h2 id={section.id} className="text-2xl sm:text-3xl font-serif italic tracking-tight">
                      {section.title}
                    </h2>
                    <p className={`${isLightMode ? 'text-slate-600' : 'text-[#EDEDED]/50'} mt-2`}>{section.subtitle}</p>
                  </div>
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${isLightMode ? 'border border-sky-100' : 'border border-white/10'}`} style={{ backgroundColor: `${section.accent}22`, color: section.accent }}>
                    <Icon className="w-6 h-6" />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {section.items.map((item) => (
                    <article key={item.name} className={`rounded-2xl p-4 ${isLightMode ? 'border border-sky-100 bg-white' : 'border border-white/10 bg-[#161616]/80'}`}>
                      <h3 className="text-lg font-semibold">{item.name}</h3>
                      <p className={`text-sm mt-1 ${isLightMode ? 'text-slate-500' : 'text-[#EDEDED]/60'}`}>{item.area}</p>
                      <p className={`text-sm mt-3 leading-relaxed ${isLightMode ? 'text-slate-700' : 'text-[#EDEDED]/70'}`}>{item.note}</p>
                      <p className="text-xs mt-4 uppercase tracking-[0.12em]" style={{ color: section.accent }}>
                        Rating {item.rating}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </section>

      <Navbar />
    </main>
  );
}
