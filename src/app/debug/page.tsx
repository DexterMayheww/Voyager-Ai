'use client'

import { Navbar } from '@/components/Navbar';
import { useTheme } from '@/components/ThemeProvider';
import { CONTRACT_VERSION } from '@/lib/contracts';
import type {
  GuideWebhookRequest,
  GuideWebhookResponse,
  HomeWebhookRequest,
  HomeWebhookResponse,
  PlacesWebhookRequest,
  PlacesWebhookResponse,
  TransportWebhookRequest,
  TransportWebhookResponse,
} from '@/lib/contracts';
import { Activity, Bug, Braces, Copy, SendHorizontal, Server } from 'lucide-react';
import { useMemo, useState } from 'react';

type DebugContract = {
  page: string;
  webhook: string;
  requestExample: HomeWebhookRequest | PlacesWebhookRequest | TransportWebhookRequest | GuideWebhookRequest;
  responseExample: HomeWebhookResponse | PlacesWebhookResponse | TransportWebhookResponse | GuideWebhookResponse;
};

const DEBUG_CONTRACTS: DebugContract[] = [
  {
    page: 'Home Page (/)',
    webhook: 'POST https://your-n8n-domain/webhook/voyager-home',
    requestExample: {
      contractVersion: CONTRACT_VERSION,
      page: 'home',
      userId: 'demo-user-01',
      timestamp: '2026-05-13T10:15:00.000Z',
      observability: {
        traceId: 'trace-home-12345',
        sessionId: 'sess-demo-01',
        clientSentAt: '2026-05-13T10:15:00.000Z',
      },
      context: {
        city: 'Imphal',
        selectedCategory: 'historical',
        query: 'places near Kangla Fort',
      },
    },
    responseExample: {
      contractVersion: CONTRACT_VERSION,
      ok: true,
      recommendations: [
        {
          id: 'kangla',
          title: 'Kangla Fort',
          category: 'Historical',
          lat: 24.8174,
          lng: 93.9405,
          distanceKm: 0.4,
        },
      ],
      mapStyle: 'dark-matter',
      traceId: 'n8n-home-12345',
    },
  },
  {
    page: 'Places Page (/places)',
    webhook: 'POST https://your-n8n-domain/webhook/voyager-places',
    requestExample: {
      contractVersion: CONTRACT_VERSION,
      page: 'places',
      userId: 'demo-user-01',
      timestamp: '2026-05-13T10:16:00.000Z',
      observability: {
        traceId: 'trace-places-12345',
        sessionId: 'sess-demo-01',
        clientSentAt: '2026-05-13T10:16:00.000Z',
      },
      filters: {
        categories: ['tourist_spots', 'markets', 'cafes'],
        maxDistanceKm: 15,
      },
    },
    responseExample: {
      contractVersion: CONTRACT_VERSION,
      ok: true,
      sections: {
        tourist_spots: [{ name: 'Kangla Fort', area: 'Kangla', rating: 4.7 }],
        markets: [{ name: 'Ima Keithel', area: 'Khwairamband', rating: 4.8 }],
        cafes: [{ name: 'Aurora Brew House', area: 'RIMS Road', rating: 4.5 }],
      },
      traceId: 'n8n-places-12345',
    },
  },
  {
    page: 'Transport Page (/transport)',
    webhook: 'POST https://your-n8n-domain/webhook/voyager-transport',
    requestExample: {
      contractVersion: CONTRACT_VERSION,
      page: 'transport',
      userId: 'demo-user-01',
      timestamp: '2026-05-13T10:17:00.000Z',
      observability: {
        traceId: 'trace-transport-12345',
        sessionId: 'sess-demo-01',
        clientSentAt: '2026-05-13T10:17:00.000Z',
      },
      route: {
        from: 'Khwairamband',
        to: 'Imphal Airport',
      },
    },
    responseExample: {
      contractVersion: CONTRACT_VERSION,
      ok: true,
      taxis: [{ name: 'City Cab 24x7', etaMin: 4, fareBaseInr: 120 }],
      autoParking: [{ name: 'Paona Auto Stand', availability: 'high', fareTypicalInr: '50-90' }],
      traffic: [{ route: 'NH-2 Connector', status: 'moderate', surgeInr: 30 }],
      traceId: 'n8n-transport-12345',
    },
  },
  {
    page: 'Guide Page (/guide)',
    webhook: 'POST https://your-n8n-domain/webhook/voyager-guide',
    requestExample: {
      contractVersion: CONTRACT_VERSION,
      page: 'guide',
      userId: 'demo-user-01',
      timestamp: '2026-05-13T10:18:00.000Z',
      observability: {
        traceId: 'trace-guide-12345',
        sessionId: 'sess-demo-01',
        clientSentAt: '2026-05-13T10:18:00.000Z',
      },
      messages: [
        { role: 'user', content: 'Plan a 1-day trip in Imphal under Rs 1500' },
      ],
    },
    responseExample: {
      contractVersion: CONTRACT_VERSION,
      ok: true,
      reply: 'Start at Kangla Fort, lunch at Sagolband, then Ima Keithel and an evening cafe stop.',
      suggestions: ['Ask for transport fares', 'Ask for alternate rainy-day plan'],
      traceId: 'n8n-guide-12345',
    },
  },
];

export default function DebugPage() {
  const { isLightMode } = useTheme();
  const [healthUrl, setHealthUrl] = useState('');
  const [healthState, setHealthState] = useState<{
    loading: boolean;
    ok: boolean | null;
    message: string;
  }>({ loading: false, ok: null, message: '' });
  const [testState, setTestState] = useState<Record<string, string>>({});

  const healthBadgeClass = useMemo(() => {
    if (healthState.ok === null) return isLightMode ? 'text-slate-600' : 'text-[#EDEDED]/70';
    if (healthState.ok) return 'text-emerald-500';
    return 'text-rose-500';
  }, [healthState.ok, isLightMode]);

  async function copyJson(value: unknown, label: string) {
    try {
      await navigator.clipboard.writeText(JSON.stringify(value, null, 2));
      setTestState((prev) => ({ ...prev, [label]: 'Copied to clipboard.' }));
    } catch {
      setTestState((prev) => ({ ...prev, [label]: 'Copy failed in this browser context.' }));
    }
  }

  async function sendTest(contract: DebugContract) {
    const key = `${contract.page}-send`;
    setTestState((prev) => ({ ...prev, [key]: 'Sending test payload...' }));

    try {
      const response = await fetch('/api/debug/webhook-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: contract.webhook.replace('POST ', ''),
          payload: contract.requestExample,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        status?: number;
        latencyMs?: number;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setTestState((prev) => ({
          ...prev,
          [key]: `Failed (${data.status ?? response.status})${data.error ? `: ${data.error}` : ''}`,
        }));
        return;
      }

      setTestState((prev) => ({
        ...prev,
        [key]: `Success (${data.status}) in ${data.latencyMs} ms`,
      }));
    } catch {
      setTestState((prev) => ({ ...prev, [key]: 'Request failed before reaching webhook.' }));
    }
  }

  async function runHealthCheck() {
    setHealthState({ loading: true, ok: null, message: 'Checking webhook health...' });
    try {
      const query = healthUrl.trim() ? `?url=${encodeURIComponent(healthUrl.trim())}` : '';
      const response = await fetch(`/api/debug/webhook-health${query}`);
      const data = (await response.json()) as {
        ok?: boolean;
        status?: number;
        latencyMs?: number;
        error?: string;
        url?: string;
      };

      if (!response.ok || !data.ok) {
        setHealthState({
          loading: false,
          ok: false,
          message: `Unhealthy${data.status ? ` (${data.status})` : ''}${data.error ? `: ${data.error}` : ''}`,
        });
        return;
      }

      setHealthState({
        loading: false,
        ok: true,
        message: `Healthy (${data.status}) - ${data.latencyMs} ms${data.url ? ` - ${data.url}` : ''}`,
      });
    } catch {
      setHealthState({
        loading: false,
        ok: false,
        message: 'Health check failed unexpectedly.',
      });
    }
  }

  return (
    <main className={`min-h-screen pb-32 transition-colors ${isLightMode ? 'bg-[#ECFEFF] text-[#0F172A]' : 'bg-[#050505] text-[#EDEDED]'}`}>
      <div className={`fixed inset-0 pointer-events-none transition-all duration-500 ${
        isLightMode
          ? 'bg-[radial-gradient(circle_at_20%_15%,#8BE9FF_0%,#6FCF97_35%,#5DA9E9_100%)] opacity-20'
          : 'bg-[radial-gradient(circle_at_50%_10%,#1B1B1B_0%,#050505_55%)]'
      }`} />

      <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 pt-16 sm:pt-20">
        <div className="w-16 h-16 bg-[#7C3AED] rounded-3xl flex items-center justify-center shadow-2xl shadow-[#7C3AED]/30 mb-6">
          <Bug className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-4xl sm:text-5xl font-serif italic tracking-tight">Webhook Debug Contracts</h1>
        <p className={`mt-4 max-w-3xl leading-relaxed ${isLightMode ? 'text-slate-700' : 'text-[#EDEDED]/55'}`}>
          Use these example payloads while wiring n8n. Each block shows JSON sent from the app and JSON expected back for rendering.
        </p>
        <section className={`mt-8 rounded-3xl p-5 sm:p-6 ${
          isLightMode
            ? 'border border-sky-100 bg-white/85 shadow-[0_20px_45px_rgba(14,165,233,0.12)]'
            : 'border border-white/10 bg-[#0F0F0F]/80'
        }`}>
          <div className="flex items-center gap-2 mb-3">
            <Activity className="w-4.5 h-4.5 text-[#0EA5E9]" />
            <h2 className="text-lg font-semibold">Webhook Health Check</h2>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={healthUrl}
              onChange={(event) => setHealthUrl(event.target.value)}
              placeholder="Optional URL override (or use N8N_HEALTH_URL)"
              className={`flex-1 rounded-xl px-3 py-2 text-sm outline-none ${
                isLightMode
                  ? 'bg-[#F8FAFC] border border-sky-100 text-slate-900 placeholder:text-slate-400'
                  : 'bg-[#161616] border border-white/10 text-[#EDEDED] placeholder:text-[#EDEDED]/35'
              }`}
            />
            <button
              type="button"
              onClick={runHealthCheck}
              disabled={healthState.loading}
              className="h-10 px-4 rounded-xl bg-[#0EA5E9] text-white text-xs font-bold uppercase tracking-[0.12em] disabled:opacity-60"
            >
              {healthState.loading ? 'Checking...' : 'Run Check'}
            </button>
          </div>
          {healthState.message && (
            <p className={`mt-3 text-sm ${healthBadgeClass}`}>{healthState.message}</p>
          )}
        </section>

        <div className="mt-12 space-y-8">
          {DEBUG_CONTRACTS.map((contract) => (
            <section
              key={contract.page}
              className={`rounded-3xl backdrop-blur-sm p-6 sm:p-8 ${
                isLightMode
                  ? 'border border-sky-100 bg-white/85 shadow-[0_20px_45px_rgba(14,165,233,0.12)]'
                  : 'border border-white/10 bg-[#0F0F0F]/80'
              }`}
            >
              <div className="flex items-center gap-3 mb-4">
                <Server className="w-5 h-5 text-[#7C3AED]" />
                <h2 className="text-2xl font-serif italic">{contract.page}</h2>
              </div>
              <p className={`text-sm mb-6 ${isLightMode ? 'text-slate-600' : 'text-[#EDEDED]/65'}`}>
                <span className="font-semibold">Webhook:</span> {contract.webhook}
              </p>

              <div className="grid gap-4 lg:grid-cols-2">
                <article className={`rounded-2xl p-4 ${isLightMode ? 'border border-sky-100 bg-[#F8FAFC]' : 'border border-white/10 bg-[#161616]/85'}`}>
                  <div className="flex items-center gap-2 mb-3">
                    <Braces className="w-4 h-4 text-[#0EA5E9]" />
                    <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-[#0EA5E9]">JSON Sent</h3>
                  </div>
                  <div className="mb-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyJson(contract.requestExample, `${contract.page}-copy-request`)}
                      className="h-8 px-3 rounded-lg bg-[#0EA5E9] text-white text-[10px] font-bold uppercase tracking-[0.12em]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Copy className="w-3 h-3" />
                        Copy Sent
                      </span>
                    </button>
                  </div>
                  <pre className={`text-xs overflow-x-auto leading-relaxed ${isLightMode ? 'text-slate-800' : 'text-[#EDEDED]/90'}`}>
                    {JSON.stringify(contract.requestExample, null, 2)}
                  </pre>
                </article>

                <article className={`rounded-2xl p-4 ${isLightMode ? 'border border-sky-100 bg-[#F8FAFC]' : 'border border-white/10 bg-[#161616]/85'}`}>
                  <div className="flex items-center gap-2 mb-3">
                    <Braces className="w-4 h-4 text-[#22C55E]" />
                    <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-[#22C55E]">JSON Expected</h3>
                  </div>
                  <div className="mb-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyJson(contract.responseExample, `${contract.page}-copy-response`)}
                      className="h-8 px-3 rounded-lg bg-[#22C55E] text-white text-[10px] font-bold uppercase tracking-[0.12em]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Copy className="w-3 h-3" />
                        Copy Expected
                      </span>
                    </button>
                  </div>
                  <pre className={`text-xs overflow-x-auto leading-relaxed ${isLightMode ? 'text-slate-800' : 'text-[#EDEDED]/90'}`}>
                    {JSON.stringify(contract.responseExample, null, 2)}
                  </pre>
                </article>
              </div>
              <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => sendTest(contract)}
                  className="h-10 px-4 rounded-xl bg-[#7C3AED] text-white text-xs font-bold uppercase tracking-[0.12em]"
                >
                  <span className="inline-flex items-center gap-2">
                    <SendHorizontal className="w-3.5 h-3.5" />
                    Send Test Payload
                  </span>
                </button>
                <p className={`text-xs ${isLightMode ? 'text-slate-600' : 'text-[#EDEDED]/65'}`}>
                  {testState[`${contract.page}-send`] ??
                    testState[`${contract.page}-copy-request`] ??
                    testState[`${contract.page}-copy-response`] ??
                    ''}
                </p>
              </div>
            </section>
          ))}
        </div>
      </section>

      <Navbar />
    </main>
  );
}
