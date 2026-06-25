'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { motion } from 'framer-motion';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function OurHeroesPage() {
  const router = useRouter();
  const [heroes, setHeroes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHeroes();
  }, []);

  const fetchHeroes = async () => {
    setLoading(true);
    try {
      // Fetch all profiles that have donated at least 1 meal, ranked by highest impact
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url, total_meals_donated, badges')
        .gt('total_meals_donated', 0)
        .order('total_meals_donated', { ascending: false })
        .limit(50); // Show top 50 heroes

      if (error) throw error;
      if (data) setHeroes(data);
    } catch (err) {
      console.error('Error fetching heroes:', err);
    } finally {
      setLoading(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
  };

  return (
    <div className="min-h-screen bg-zinc-50 font-sans selection:bg-green-100">
      
      {/* NAVBAR */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-zinc-100 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div 
            onClick={() => router.push('/')}
            className="flex items-center space-x-2 text-green-600 font-black text-xl tracking-tight cursor-pointer"
          >
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd"></path></svg>
            <span>AI for Hunger</span>
          </div>
          
          <nav className="hidden md:flex items-center space-x-8 text-xs font-black tracking-widest uppercase text-zinc-400">
            <button onClick={() => router.push('/')} className="hover:text-green-600 transition-colors">Home</button>
            <button onClick={() => router.push('/donate')} className="hover:text-green-600 transition-colors">Donate Food</button>
            <button onClick={() => router.push('/ngo/login')} className="hover:text-green-600 transition-colors">NGO Portal</button>
          </nav>

          <button onClick={() => router.push('/donate')} className="text-xs font-black text-white bg-zinc-950 px-5 py-2.5 rounded-full hover:bg-zinc-800 transition-colors uppercase tracking-widest shadow-md">
            Donor Login
          </button>
        </div>
      </header>

      {/* HERO SECTION */}
      <div className="max-w-6xl mx-auto px-4 md:px-8 pt-16 pb-12 text-center">
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <div className="inline-flex items-center justify-center p-3 bg-green-50 rounded-2xl text-green-600 mb-6 shadow-inner border border-green-100">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"></path></svg>
          </div>
          <h1 className="text-5xl md:text-6xl font-black text-zinc-950 tracking-tighter mb-4">Wall of <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-500 to-emerald-700">Heroes.</span></h1>
          <p className="text-lg text-zinc-500 font-medium max-w-2xl mx-auto">
            Honoring the incredible individuals who use their surplus to fight hunger. Every meal counts, and these are the leaders making an impact in our communities.
          </p>
        </motion.div>
      </div>

      {/* LEADERBOARD GRID */}
      <div className="max-w-6xl mx-auto px-4 md:px-8 pb-24">
        {loading ? (
          <div className="flex justify-center items-center py-20">
            <p className="text-green-600 font-black uppercase tracking-widest text-sm animate-pulse">Syncing Hero Ledger...</p>
          </div>
        ) : heroes.length === 0 ? (
          <div className="bg-white border border-dashed border-zinc-200 rounded-3xl p-16 text-center shadow-sm">
            <p className="text-zinc-400 font-bold text-lg">No heroes have made an impact yet. Be the first!</p>
            <button onClick={() => router.push('/donate')} className="mt-6 bg-green-600 text-white font-black text-xs uppercase tracking-widest py-3 px-8 rounded-xl shadow-md hover:bg-green-700 transition-all">
              Donate Now
            </button>
          </div>
        ) : (
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {heroes.map((hero, index) => (
              <motion.div 
                key={hero.id} 
                variants={cardVariants}
                className="bg-white rounded-[2rem] p-8 border border-zinc-100 shadow-sm hover:shadow-xl hover:border-green-200 transition-all duration-300 relative overflow-hidden group"
              >
                {/* Rank Badge for top 3 */}
                {index < 3 && (
                  <div className="absolute top-0 right-0 bg-gradient-to-bl from-amber-400 to-orange-500 text-white w-16 h-16 flex items-start justify-end p-3 rounded-bl-[2rem] shadow-sm font-black text-lg">
                    #{index + 1}
                  </div>
                )}

                <div className="flex items-center gap-5 mb-6">
                  <div className="w-16 h-16 bg-zinc-100 rounded-full flex items-center justify-center text-3xl border-2 border-white shadow-md flex-shrink-0 relative">
                    {hero.avatar_url ? (
                      <img src={hero.avatar_url} alt={hero.full_name} className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <span>👤</span>
                    )}
                    {index === 0 && <span className="absolute -bottom-2 -right-2 text-2xl drop-shadow-md">👑</span>}
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-zinc-900 capitalize truncate max-w-[180px]">{hero.full_name || 'Anonymous Hero'}</h3>
                    <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest mt-1">Community Leader</p>
                  </div>
                </div>

                <div className="bg-green-50/50 border border-green-100/60 rounded-2xl p-5 mb-6 text-center group-hover:bg-green-50 transition-colors">
                  <p className="text-[10px] text-green-600 font-black uppercase tracking-widest">Total Verified Impact</p>
                  <p className="text-4xl font-black text-green-700 mt-1">{hero.total_meals_donated} <span className="text-sm font-bold text-green-600">Meals</span></p>
                </div>

                <div>
                  <h4 className="text-[10px] font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-100 pb-2 mb-3">Earned Badges</h4>
                  <div className="flex flex-wrap gap-2">
                    {(!hero.badges || hero.badges.length === 0) ? (
                      <span className="text-xs font-semibold text-zinc-400 italic">No badges yet</span>
                    ) : (
                      hero.badges.map((badge: string, i: number) => (
                        <span key={i} className="bg-zinc-900 text-white px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-sm">
                          🛡️ {badge}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
}