'use client'
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, User, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';

export default function DonorsPage() {
  const [donors, setDonors] = useState<any[]>([]);

  useEffect(() => {
    async function fetchDonors() {
      const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
      if (data) setDonors(data);
    }
    fetchDonors();
  }, []);

  return (
    <main className="min-h-screen bg-zinc-50 pt-24 px-6 pb-20">
      <div className="max-w-6xl mx-auto">
        <Link href="/" className="inline-flex items-center gap-2 text-emerald-600 font-bold mb-8 hover:-translate-x-2 transition-transform">
          <ArrowLeft size={20} /> Back to Home
        </Link>
        <h1 className="text-5xl font-black text-zinc-900 mb-4">Heroes of Hunger.</h1>
        <p className="text-xl text-zinc-500 mb-12">The individuals and organizations bridging the gap between excess and need.</p>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {donors.map((donor, i) => (
            <motion.div key={donor.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }} className="bg-white p-6 rounded-3xl border border-zinc-200 shadow-sm flex flex-col items-center text-center">
              {donor.avatar_url ? (
                <img src={donor.avatar_url} alt="Profile" className="w-24 h-24 rounded-full object-cover mb-4 shadow-md border-4 border-emerald-50" />
              ) : (
                <div className="w-24 h-24 rounded-full bg-emerald-100 text-emerald-500 flex items-center justify-center mb-4 shadow-inner">
                  <User size={40} />
                </div>
              )}
              <h3 className="font-bold text-lg text-zinc-900">{donor.full_name || 'Anonymous Hero'}</h3>
              <div className="mt-4 flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
                <Heart size={14} className="fill-emerald-500" /> Verified Donor
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </main>
  );
}