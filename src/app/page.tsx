'use client'

import React, { useEffect, useState } from 'react';
import Map, { Marker, Popup } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Navbar } from '@/components/Navbar';
import { useTheme } from '@/components/ThemeProvider';
import Image from 'next/image';
import { motion } from 'motion/react';
import { Search, Sparkles } from 'lucide-react';
import { CONTRACT_VERSION, type HomeWebhookResponse } from '@/lib/contracts';

// Imphal Coordinates
const IMPHAL_CENTER = { latitude: 24.8174, longitude: 93.9405, zoom: 14 };

type RecommendationItem = {
  id: string;
  title: string;
  description: string;
  image: string;
  lat: number;
  lng: number;
  category: string;
  distanceKm: number;
};

const RECOMMENDATIONS: RecommendationItem[] = [
  {
    id: 'kangla',
    title: 'Kangla Fort',
    description: 'Ancient capital of the Kingdom of Manipur, a symbol of royal history.',
    image: 'https://picsum.photos/seed/kangla/400/300',
    lat: 24.8174,
    lng: 93.9405,
    category: 'Historical',
    distanceKm: 0.4,
  },
  {
    id: 'imakeithel',
    title: 'Ima Keithel',
    description: 'Unique women-only market, one of the largest in Asia.',
    image: 'https://picsum.photos/seed/market/400/300',
    lat: 24.8078,
    lng: 93.9378,
    category: 'Cultural',
    distanceKm: 1.8,
  },
  {
    id: 'govindajee',
    title: 'Shree Govindajee Temple',
    description: 'A beautiful Vaishnavite temple dedicated to Lord Krishna.',
    image: 'https://picsum.photos/seed/temple/400/300',
    lat: 24.8142,
    lng: 93.9531,
    category: 'Religious',
    distanceKm: 1.5,
  },
  {
    id: 'rkcs',
    title: 'RKCS Art Museum',
    description: 'Showcasing the life and works of the legendary artist Rajkumar Chandra Singh.',
    image: 'https://picsum.photos/seed/art/400/300',
    lat: 24.8123,
    lng: 93.9324,
    category: 'Art',
    distanceKm: 1.2,
  }
];

// Free Dark Map Style from CartoDB
const DARK_MAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
const LIGHT_MAP_STYLE = 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json';

function imageForRecommendation(id: string): string {
  const imageMap: Record<string, string> = {
    kangla: 'https://picsum.photos/seed/kangla/400/300',
    imakeithel: 'https://picsum.photos/seed/market/400/300',
    govindajee: 'https://picsum.photos/seed/temple/400/300',
    rkcs: 'https://picsum.photos/seed/art/400/300',
  };
  return imageMap[id] || `https://picsum.photos/seed/${id}/400/300`;
}

function descriptionForCategory(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes('histor')) return 'Historic landmark with strong local cultural significance.';
  if (lower.includes('cultur') || lower.includes('market')) return 'A lively local spot ideal for authentic city experiences.';
  if (lower.includes('relig')) return 'A peaceful spiritual site visited by locals and travelers.';
  if (lower.includes('art')) return 'A notable destination featuring regional art and heritage.';
  return 'Recommended destination based on current local suggestions.';
}

function MapMarker({ item, onSelect }: { item: RecommendationItem, onSelect: () => void }) {
  return (
    <Marker
      latitude={item.lat}
      longitude={item.lng}
      anchor="bottom"
      onClick={e => {
        e.originalEvent.stopPropagation();
        onSelect();
      }}
    >
      <div className="relative group cursor-pointer">
        <div className="absolute -inset-4 bg-[#7C3AED]/20 rounded-full blur-md opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="w-8 h-8 bg-[#7C3AED] rounded-full flex items-center justify-center shadow-[0_4px_12px_rgba(124,58,237,0.4)] border-2 border-white transition-transform hover:scale-110 active:scale-95">
          <div className="w-3 h-3 bg-white rounded-full" />
        </div>
      </div>
    </Marker>
  );
}

export default function Home_Page() {
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>(RECOMMENDATIONS);
  const [selectedPlace, setSelectedPlace] = useState<RecommendationItem | null>(null);
  const { isLightMode } = useTheme();

  useEffect(() => {
    let active = true;

    async function loadHomeRecommendations() {
      try {
        const timestamp = new Date().toISOString();
        const response = await fetch('/api/home', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contractVersion: CONTRACT_VERSION,
            page: 'home',
            userId: 'demo-user-01',
            timestamp,
            observability: {
              traceId: `trace-home-${Date.now()}`,
              sessionId: 'sess-demo-01',
              clientSentAt: timestamp,
            },
            context: { city: 'Imphal' },
          }),
        });

        if (!response.ok || !active) return;

        const data = (await response.json()) as HomeWebhookResponse;
        if (!data.ok || !Array.isArray(data.recommendations)) return;

        const mapped: RecommendationItem[] = data.recommendations.map((item) => ({
          id: item.id,
          title: item.title,
          category: item.category,
          lat: item.lat,
          lng: item.lng,
          distanceKm: item.distanceKm,
          image: imageForRecommendation(item.id),
          description: descriptionForCategory(item.category),
        }));

        setRecommendations(mapped);
        setSelectedPlace((prev) => (prev ? mapped.find((item) => item.id === prev.id) ?? null : null));
      } catch {
        // Keep static fallback recommendations on error.
      }
    }

    loadHomeRecommendations();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className={`relative h-screen w-full overflow-hidden ${isLightMode ? 'bg-[#ECFEFF] text-[#0F172A]' : 'bg-[#050505]'}`}>
      {/* Background radial gradient */}
      <div className={`absolute inset-0 pointer-events-none transition-all duration-500 ${
        isLightMode
          ? 'bg-[radial-gradient(circle_at_20%_15%,#8BE9FF_0%,#6FCF97_35%,#5DA9E9_100%)] opacity-16'
          : 'bg-[radial-gradient(circle_at_50%_50%,#111111_0%,#050505_100%)]'
      }`} />

      {/* Aesthetic Location Tag */}
      <h2 className={`absolute top-24 left-10 font-serif italic text-[5vw] leading-none pointer-events-none z-0 ${
        isLightMode ? 'text-[#0F172A]/10' : 'text-white/[0.03]'
      }`}>
        Imphal, Manipur
      </h2>

      {/* Top Header Overlay */}
      <div className="absolute top-0 left-0 right-0 z-10 p-10 pointer-events-none">
        <div className="max-w-7xl mx-auto flex items-center justify-between pointer-events-auto">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-[#7C3AED] rounded-[22px] flex items-center justify-center shadow-2xl shadow-[#7C3AED]/30">
              <Sparkles className="text-white w-7 h-7" />
            </div>
            <div>
              <h1 className={`font-serif italic text-2xl tracking-tight ${isLightMode ? 'text-slate-900' : 'text-white'}`}>Voyager AI</h1>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-1.5 h-1.5 bg-[#7C3AED] rounded-full shadow-[0_0_8px_#7C3AED]" />
                <p className={`text-[10px] font-bold uppercase tracking-[0.2em] ${isLightMode ? 'text-slate-600' : 'text-[#EDEDED]/40'}`}>Neural Guide Active</p>
              </div>
            </div>
          </div>

          <div className={`flex items-center gap-3 backdrop-blur-2xl px-3 py-2.5 rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.3)] w-[470px] ${
            isLightMode ? 'bg-[#F8FAFC]/85 border border-sky-100' : 'bg-[#121212]/80 border border-white/10'
          }`}>
            <Search className="text-[#7C3AED] w-4.5 h-4.5" />
            <input
              type="text"
              placeholder="Where would you like to explore next?"
              className={`bg-transparent text-sm focus:outline-none flex-1 font-light ${
                isLightMode ? 'text-slate-900 placeholder:text-slate-400' : 'text-[#EDEDED] placeholder:text-[#EDEDED]/30'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Main Map */}
      <div className={`h-full w-full relative z-[1] ${isLightMode ? 'map-vivid' : ''}`}>
        <Map
          initialViewState={IMPHAL_CENTER}
          style={{ width: '100%', height: '100%' }}
          mapStyle={isLightMode ? LIGHT_MAP_STYLE : DARK_MAP_STYLE}
        >
          {recommendations.map((point) => (
            <MapMarker
              key={point.id}
              item={point}
              onSelect={() => setSelectedPlace(point)}
            />
          ))}

          {selectedPlace && (
            <Popup
              latitude={selectedPlace.lat}
              longitude={selectedPlace.lng}
              anchor="bottom"
              onClose={() => setSelectedPlace(null)}
              closeButton={false}
              className="z-50"
              offset={40}
            >
              <div className="w-72 overflow-hidden rounded-2xl bg-[#121212]/95 backdrop-blur-2xl border border-white/10 shadow-2xl">
                <div className="relative h-32 w-full">
                  <Image
                    src={selectedPlace.image}
                    alt={selectedPlace.title}
                    fill
                    className="object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#121212] to-transparent opacity-60" />
                </div>
                <div className="p-4">
                  <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#7C3AED] mb-2 block">
                    {selectedPlace.category} - {selectedPlace.distanceKm.toFixed(1)} KM AWAY
                  </span>
                  <h3 className="text-xl font-serif italic text-[#EDEDED] leading-tight mb-2">
                    {selectedPlace.title}
                  </h3>
                  <p className="text-xs text-[#EDEDED]/60 line-clamp-3 leading-relaxed mb-4">
                    {selectedPlace.description}
                  </p>
                  <button className="w-full py-2 bg-[#7C3AED] text-white text-[10px] font-bold uppercase tracking-widest rounded-lg hover:bg-[#6D28D9] transition-colors">
                    Explore Destination
                  </button>
                </div>
              </div>
            </Popup>
          )}
        </Map>
      </div>

      {/* Recommendations Slider Overlay */}
      <div className="absolute bottom-36 left-0 right-0 z-10 pointer-events-none">
        <div className="max-w-7xl mx-auto px-10 overflow-x-auto flex justify-center gap-4 pb-6 no-scrollbar pointer-events-auto">
          {recommendations.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              onClick={() => setSelectedPlace(item)}
              className="flex-none w-48 bg-[#121212]/90 backdrop-blur-3xl border border-white/5 rounded-[28px] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)] group cursor-pointer"
            >
              <div className="relative h-20">
                <Image src={item.image} alt={item.title} fill className="object-cover group-hover:scale-105 transition-transform duration-700 object-cover" />
                <div className="absolute top-4 right-4 px-3 py-1.5 bg-black/60 backdrop-blur-md rounded-xl text-[9px] font-bold text-white uppercase tracking-widest border border-white/10">
                  {item.category}
                </div>
              </div>
              <div className="p-3">
                <h4 className="text-[#EDEDED] font-serif italic text-sm mb-2">{item.title}</h4>
                <p className="text-[#EDEDED]/50 text-[11px] line-clamp-2 leading-relaxed">{item.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <Navbar />

      <style jsx global>{`
        .maplibregl-popup-content {
          padding: 0 !important;
          background: transparent !important;
          box-shadow: none !important;
          border: none !important;
        }
        .maplibregl-popup-tip {
          display: none;
        }
        .map-vivid .maplibregl-canvas {
          filter: saturate(1.75) contrast(1.1) brightness(0.82) hue-rotate(25deg);
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </main>
  );
}
