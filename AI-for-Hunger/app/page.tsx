'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';

export default function LandingPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-white font-sans selection:bg-green-100">
      
      {/* NAVBAR */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-sm border-b border-zinc-100">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-green-600 font-black text-xl tracking-tight">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd"></path></svg>
            <span>Al for Hunger</span>
          </div>
          
          <nav className="hidden md:flex items-center space-x-8 text-xs font-black tracking-widest uppercase text-zinc-500">
            <button onClick={() => router.push('/')} className="hover:text-green-600 transition-colors">Home</button>
            <button onClick={() => router.push('/crisis')} className="hover:text-green-600 transition-colors">The Crisis</button>
            <button onClick={() => router.push('/our-heroes')} className="hover:text-green-600 transition-colors">Our Heroes</button>
            <button onClick={() => router.push('/ngo/login')} className="hover:text-green-600 transition-colors">NGO Portal</button>
          </nav>

          <button onClick={() => router.push('/donate')} className="text-xs font-black text-white bg-zinc-950 px-6 py-2.5 rounded-full hover:bg-zinc-800 transition-all uppercase tracking-widest shadow-md">
            Donor Login
          </button>
        </div>
      </header>

      {/* HERO SECTION */}
      <div className="max-w-5xl mx-auto px-6 py-24 md:py-32 text-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center space-x-2 bg-green-50 text-green-600 px-4 py-1.5 rounded-full mb-6 border border-green-100">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest">Live Smart Allocation Active</span>
          </div>
          
          <h1 className="text-6xl md:text-8xl font-black text-zinc-950 tracking-tighter mb-6 leading-[0.9]">
            Feeding the <span className="text-green-600 italic">Future.</span>
          </h1>
          
          <p className="text-lg md:text-xl text-zinc-500 font-medium max-w-2xl mx-auto mb-10">
            While millions sleep hungry, mountains of perfectly good food are wasted daily. We use smart Tech to bridge the gap between excess and need.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button 
              onClick={() => router.push('/donate')} 
              className="px-8 py-4 bg-green-600 text-white font-black text-sm rounded-full hover:bg-green-700 transition-all uppercase tracking-widest shadow-lg shadow-green-200"
            >
              Donate Food
            </button>
            
            <button 
              onClick={() => router.push('/ngo/register')} 
              className="px-8 py-4 bg-white text-zinc-950 border border-zinc-200 font-black text-sm rounded-full hover:bg-zinc-50 transition-all uppercase tracking-widest"
            >
              Join as NGO
            </button>

            <button 
              onClick={() => router.push('/our-heroes')} 
              className="px-8 py-4 bg-white text-zinc-950 border border-zinc-200 font-black text-sm rounded-full hover:bg-zinc-50 transition-all uppercase tracking-widest"
            >
              Our Heroes
            </button>
          </div>

          {/* STATS */}
          <div className="mt-16 flex flex-wrap justify-center items-center gap-8 text-zinc-400">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>
              Blockchain Secured
            </div>
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
              Real-time Matching
            </div>
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
              50+ NGO Partners
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}