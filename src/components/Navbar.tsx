'use client'

import React from 'react';
import { motion } from 'motion/react';
import { Home, Map as MapIcon, Bus, Sparkles, Sun, Moon, Bug } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from '@/components/ThemeProvider';

const navItems = [
  { name: 'Home', icon: Home, href: '/' },
  { name: 'Places', icon: MapIcon, href: '/places' },
  { name: 'Transport', icon: Bus, href: '/transport' },
  { name: 'AI Guide', icon: Sparkles, href: '/guide' },
  { name: 'Debug', icon: Bug, href: '/debug' },
];

export function Navbar() {
  const pathname = usePathname();
  const { isLightMode, toggleTheme } = useTheme();

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50">
      <motion.nav
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', damping: 20, stiffness: 100 }}
        className={`flex items-center gap-1 px-2 py-2 backdrop-blur-2xl border rounded-full shadow-[0_15px_35px_rgba(0,0,0,0.4)] ${
          isLightMode
            ? 'bg-[#ECFEFF]/80 border-[#BAE6FD] text-[#0F172A]'
            : 'bg-[#0F0F0F]/85 border-white/10 text-white'
        }`}
      >
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`relative flex flex-col items-center justify-center w-20 h-16 rounded-full transition-all duration-300 group ${
                isActive 
                  ? isLightMode ? 'text-[#0F172A]' : 'text-white'
                  : isLightMode ? 'text-slate-500 hover:text-slate-800' : 'text-white/40 hover:text-white/80'
              }`}
            >
              <Icon className={`w-5 h-5 mb-1 ${isActive ? 'scale-110' : ''} transition-transform`} />
              <span className="text-[9px] font-bold uppercase tracking-widest opacity-80">{item.name}</span>
              {isActive && (
                <motion.div
                  layoutId="active-nav"
                  className={`absolute inset-0 rounded-full -z-10 ${isLightMode ? 'bg-[#38BDF8]' : 'bg-[#7C3AED]'}`}
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }}
                />
              )}
            </Link>
          );
        })}

        <button
          type="button"
          onClick={toggleTheme}
          className={`relative flex flex-col items-center justify-center w-20 h-16 rounded-full transition-all duration-300 ${
            isLightMode
              ? 'text-[#082F49] bg-[#BAE6FD] border border-[#38BDF8]/80'
              : 'text-white/70 hover:text-white'
          }`}
          aria-label={isLightMode ? 'Switch to dark mode' : 'Switch to light mode'}
          title={isLightMode ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {isLightMode ? <Sun className="w-5 h-5 mb-1" /> : <Moon className="w-5 h-5 mb-1" />}
          <span className="text-[9px] font-bold uppercase tracking-widest opacity-80">Theme</span>
        </button>
      </motion.nav>
    </div>
  );
}

