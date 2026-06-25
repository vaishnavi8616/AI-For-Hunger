'use client'
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Trophy, Medal, Heart, ArrowLeft, 
  Star, Award, Activity 
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';

export default function OurHeroes() {
  const [leaders, setLeaders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchLeaderboard() {
      const { data, error } = await supabase
        .from('donor_leaderboard')
        .select('*')
        .limit(20);
        
      if (!error && data) {
        setLeaders(data);
      }
      setLoading(false);
    }
    fetchLeaderboard();
  }, []);

  // Animation variants
  const container = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };
  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <main className="min-h-screen bg-zinc-50 font-sans selection:bg-emerald-100 pb-20">
      
      {/* Header */}
      <section className="pt-20 pb-12 px-6 bg-white border-b border-zinc-200">
        <div className="max-w-5xl mx-auto text-center relative">
          <Link href="/" className="absolute left-0 top-2 inline-flex items-center gap-2 text-zinc-400 font-bold hover:text-emerald-600 transition-colors">
            <ArrowLeft size={18} /> Back
          </Link>
          <div className="w-16 h-16 bg-emerald-50 text-emerald-500 rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-inner border border-emerald-100 rotate-12">
            <Trophy size={32} />
          </div>
          <h1 className="text-5xl md:text-7xl font-black text-zinc-900 tracking-tighter mb-4">
            The Wall of <span className="text-emerald-600 italic">Grace.</span>
          </h1>
          <p className="text-zinc-500 font-medium text-lg max-w-xl mx-auto">
            Honoring the individuals who use our smart network to feed the future. Every meal counts.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-6 pt-16">
        {loading ? (
          <div className="flex justify-center py-20">
             <Activity className="animate-spin text-emerald-500" size={40} />
          </div>
        ) : leaders.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-[3rem] border border-zinc-200">
             <Heart size={48} className="mx-auto text-zinc-200 mb-4" />
             <p className="text-zinc-400 font-bold uppercase tracking-widest text-sm">No heroes yet. Be the first!</p>
          </div>
        ) : (
          <>
            {/* Top 3 Podium */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12 items-end">
              
              {/* Rank 2 - Silver */}
              {leaders[1] && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-gradient-to-b from-zinc-100 to-white p-8 rounded-[3rem] border border-zinc-200 text-center relative shadow-xl md:order-1 order-2">
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-12 h-12 bg-zinc-200 rounded-full flex items-center justify-center shadow-md border-4 border-white">
                    <span className="font-black text-zinc-500">2</span>
                  </div>
                  <h3 className="text-2xl font-black text-zinc-900 mt-4 truncate">{leaders[1].full_name}</h3>
                  <p className="text-xs font-black text-zinc-400 uppercase tracking-widest mt-2">{leaders[1].total_donations} Donations</p>
                </motion.div>
              )}

              {/* Rank 1 - Gold */}
              {leaders[0] && (
                <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-b from-amber-50 to-white p-10 rounded-[3rem] border border-amber-200 text-center relative shadow-2xl z-10 md:order-2 order-1 transform md:-translate-y-8">
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 w-16 h-16 bg-amber-400 rounded-full flex items-center justify-center shadow-lg border-4 border-white">
                    <Trophy size={24} className="text-white" />
                  </div>
                  <Star className="absolute top-6 right-6 text-amber-200 fill-amber-100" size={24} />
                  <h3 className="text-3xl font-black text-zinc-900 mt-4 truncate">{leaders[0].full_name}</h3>
                  <p className="text-sm font-black text-amber-600 uppercase tracking-widest mt-2">{leaders[0].total_donations} Lifetime Donations</p>
                  <div className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-700 rounded-full text-[10px] font-black uppercase tracking-widest">
                    Top Contributor
                  </div>
                </motion.div>
              )}

              {/* Rank 3 - Bronze */}
              {leaders[2] && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="bg-gradient-to-b from-orange-50 to-white p-8 rounded-[3rem] border border-orange-100 text-center relative shadow-xl md:order-3 order-3">
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-12 h-12 bg-orange-200 rounded-full flex items-center justify-center shadow-md border-4 border-white">
                    <span className="font-black text-orange-700">3</span>
                  </div>
                  <h3 className="text-2xl font-black text-zinc-900 mt-4 truncate">{leaders[2].full_name}</h3>
                  <p className="text-xs font-black text-orange-600 uppercase tracking-widest mt-2">{leaders[2].total_donations} Donations</p>
                </motion.div>
              )}
            </div>

            {/* Remaining Ranks List */}
            {leaders.length > 3 && (
              <motion.div variants={container} initial="hidden" animate="show" className="bg-white rounded-[3rem] border border-zinc-200 p-8 shadow-xl">
                <h4 className="text-sm font-black text-zinc-400 uppercase tracking-widest mb-6 px-4">Other Verified Heroes</h4>
                <div className="space-y-2">
                  {leaders.slice(3).map((leader, index) => (
                    <motion.div variants={item} key={leader.id} className="flex items-center justify-between p-4 hover:bg-zinc-50 rounded-2xl transition-colors border border-transparent hover:border-zinc-100">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-zinc-100 flex items-center justify-center font-black text-zinc-400 text-sm">
                          #{index + 4}
                        </div>
                        <p className="font-bold text-zinc-900">{leader.full_name}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Award size={16} className="text-emerald-500" />
                        <span className="font-black text-xs text-zinc-500">{leader.total_donations} Meals</span>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </>
        )}
      </div>
    </main>
  );
}