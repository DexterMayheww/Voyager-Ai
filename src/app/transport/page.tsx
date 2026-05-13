'use client'

import { Navbar } from '@/components/Navbar';
import { useTheme } from '@/components/ThemeProvider';
import { CONTRACT_VERSION, type TransportWebhookResponse } from '@/lib/contracts';
import { mapTransportResponseToUiSections } from '@/lib/display-models';
import { clearPageCache, readPageCache, writePageCache } from '@/lib/page-cache';
import { Activity, AlertTriangle, CarTaxiFront, Gauge, MapPinned, ParkingCircle, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

type TransportItem = {
  name: string;
  location: string;
  etaOrStatus: string;
  fare: string;
  note: string;
};

type TransportSection = {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  items: TransportItem[];
};

type TransportSectionCache = Omit<TransportSection, 'icon'>;

const getTransportIcon = (sectionId: string) =>
  sectionId === 'taxi-locations' ? CarTaxiFront : sectionId === 'auto-parking' ? ParkingCircle : Activity;

const addTransportIcons = (sections: TransportSectionCache[]): TransportSection[] =>
  sections.map((section) => ({
    ...section,
    icon: getTransportIcon(section.id),
  }));

const TRANSPORT_SECTIONS_CACHE: TransportSectionCache[] = mapTransportResponseToUiSections({
    contractVersion: CONTRACT_VERSION,
    ok: true,
    traceId: 'local-transport-seed',
    taxis: [
      { name: 'City Cab 24x7', etaMin: 4, fareBaseInr: 120 },
      { name: 'Valley Ride', etaMin: 6, fareBaseInr: 140 },
      { name: 'Nongmeibung Cab Point', etaMin: 8, fareBaseInr: 110 },
    ],
    autoParking: [
      { name: 'Paona Auto Stand', availability: 'high', fareTypicalInr: '50-90' },
      { name: 'Thangal Auto Bay', availability: 'medium', fareTypicalInr: '60-110' },
      { name: 'RIMS Auto Point', availability: 'high', fareTypicalInr: '70-130' },
    ],
    traffic: [
      { route: 'Khwairamband to Airport Road', status: 'moderate', surgeInr: 30 },
      { route: 'Singjamei to BT Road', status: 'heavy', surgeInr: 45 },
      { route: 'Porompat to Wangkhei', status: 'light', surgeInr: 0 },
    ],
  });

const TRANSPORT_SECTIONS: TransportSection[] = addTransportIcons(TRANSPORT_SECTIONS_CACHE);

const TRANSPORT_CACHE_KEY = 'voyager:transport:v1';
const CACHE_MAX_AGE_MS = 10 * 60 * 1000;

export default function TransportPage() {
  const { isLightMode } = useTheme();
  const searchParams = useSearchParams();
  const routeFrom = searchParams.get('from')?.trim() || 'Khwairamband';
  const routeTo = searchParams.get('to')?.trim() || 'Imphal Airport';
  const cachedSections = readPageCache<TransportSectionCache[]>(TRANSPORT_CACHE_KEY, CACHE_MAX_AGE_MS);
  const [sections, setSections] = useState<TransportSection[]>(
    () => (cachedSections ? addTransportIcons(cachedSections) : [])
  );
  const [state, setState] = useState<'loading' | 'ready' | 'empty' | 'error'>(
    () => (cachedSections?.length ? 'ready' : 'loading')
  );
  const [isRefreshing, setIsRefreshing] = useState<boolean>(sections.length > 0);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (sections.length > 0) {
        setState('ready');
        setIsRefreshing(true);
      }

      try {
        const timestamp = new Date().toISOString();
        const response = await fetch('/api/transport', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contractVersion: CONTRACT_VERSION,
            page: 'transport',
            userId: 'demo-user-01',
            timestamp,
            observability: {
              traceId: `trace-transport-${Date.now()}`,
              sessionId: 'sess-demo-01',
              clientSentAt: timestamp,
            },
            route: {
              from: routeFrom,
              to: routeTo,
            },
          }),
        });

        if (!response.ok) {
          throw new Error('Transport API request failed');
        }

        const raw = (await response.json()) as TransportWebhookResponse;
        const rawFreshData = mapTransportResponseToUiSections(raw);
        const freshData = addTransportIcons(rawFreshData);
        if (freshData.length === 0) {
          setSections([]);
          clearPageCache(TRANSPORT_CACHE_KEY);
          setState('empty');
          setRefreshNotice(null);
          return;
        }

        setSections(freshData);
        writePageCache(TRANSPORT_CACHE_KEY, rawFreshData);
        setState('ready');
        setRefreshNotice(null);
      } catch {
        if (sections.length > 0) {
          setState('ready');
          setRefreshNotice('Showing cached transport data. Live refresh failed.');
          return;
        }
        setState('error');
      }
      finally {
        setIsRefreshing(false);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [routeFrom, routeTo, sections.length]);

  const retryLoad = () => {
    setRefreshNotice(null);
    setIsRefreshing(true);
    setState('loading');
    window.setTimeout(() => {
      setSections(TRANSPORT_SECTIONS);
      writePageCache(TRANSPORT_CACHE_KEY, TRANSPORT_SECTIONS_CACHE);
      setState('ready');
      setIsRefreshing(false);
    }, 500);
  };

  return (
    <main className={`min-h-screen pb-32 transition-colors ${isLightMode ? 'bg-[#ECFEFF] text-[#0F172A]' : 'bg-[#050505] text-[#EDEDED]'}`}>
      <div className={`fixed inset-0 pointer-events-none transition-all duration-500 ${
        isLightMode
          ? 'bg-[radial-gradient(circle_at_20%_15%,#8BE9FF_0%,#6FCF97_35%,#5DA9E9_100%)] opacity-20'
          : 'bg-[radial-gradient(circle_at_50%_10%,#1B1B1B_0%,#050505_55%)]'
      }`} />

      <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 pt-16 sm:pt-20">
        <div className="w-16 h-16 bg-[#7C3AED] rounded-3xl flex items-center justify-center shadow-2xl shadow-[#7C3AED]/30 mb-6">
          <MapPinned className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-4xl sm:text-5xl font-serif italic tracking-tight">Transport Nearby</h1>
        <p className={`mt-4 max-w-2xl leading-relaxed ${isLightMode ? 'text-slate-700' : 'text-[#EDEDED]/55'}`}>
          Browse sample nearby taxi points, auto parking hubs, and live-like traffic updates with fare visibility.
        </p>
        {(isRefreshing || refreshNotice) && (
          <p className={`mt-3 text-xs uppercase tracking-[0.12em] ${isLightMode ? 'text-sky-700' : 'text-sky-300'}`}>
            {isRefreshing ? 'Refreshing transport data in background...' : refreshNotice}
          </p>
        )}

        <div className="mt-12 space-y-10">
          {state === 'loading' && (
            <>
              {TRANSPORT_SECTIONS.slice(0, 3).map((section) => (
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
                        <div className="h-4 w-28 rounded-md bg-slate-300/20 animate-pulse mt-2" />
                        <div className="h-4 w-24 rounded-md bg-slate-300/20 animate-pulse mt-4" />
                        <div className="h-4 w-20 rounded-md bg-slate-300/20 animate-pulse mt-2" />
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
                <h2 className="text-2xl font-serif italic">Unable to load transport data</h2>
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
              <h2 className="text-2xl font-serif italic">No transport data found</h2>
              <p className={`mt-3 ${isLightMode ? 'text-slate-700' : 'text-[#EDEDED]/70'}`}>
                No routes or mobility updates matched this request. Adjust your filters and try again.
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
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${isLightMode ? 'border border-sky-100' : 'border border-white/10'}`} style={{ backgroundColor: `${section.accent}22` }}>
                    <Icon className="w-6 h-6" style={{ color: section.accent }} />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {section.items.map((item) => (
                    <article key={item.name} className={`rounded-2xl p-4 ${isLightMode ? 'border border-sky-100 bg-white' : 'border border-white/10 bg-[#161616]/80'}`}>
                      <h3 className="text-lg font-semibold">{item.name}</h3>
                      <p className={`text-sm mt-1 ${isLightMode ? 'text-slate-500' : 'text-[#EDEDED]/60'}`}>{item.location}</p>
                      <p className={`text-sm mt-3 ${isLightMode ? 'text-slate-700' : 'text-[#EDEDED]/75'}`}>{item.etaOrStatus}</p>
                      <p className="text-xs mt-2 uppercase tracking-[0.12em]" style={{ color: section.accent }}>
                        Fare: {item.fare}
                      </p>
                      <div className={`mt-4 pt-3 flex items-center gap-2 text-xs ${
                        isLightMode ? 'border-t border-sky-100 text-slate-600' : 'border-t border-white/10 text-[#EDEDED]/60'
                      }`}>
                        <Gauge className="w-3.5 h-3.5" />
                        <span>{item.note}</span>
                      </div>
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
