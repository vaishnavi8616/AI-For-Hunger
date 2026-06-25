'use client'
import React from 'react';
import { motion } from 'framer-motion';
import { 
  AlertTriangle, Globe, Zap, Heart, 
  ArrowLeft, ShieldCheck, Cpu, TrendingDown,
  Scale, Droplets, Utensils, Navigation // <-- Added Navigation here!
} from 'lucide-react';
import Link from 'next/link';

export default function AboutCrisis() {
  const stats = [
    { label: 'Food Wasted Annually', value: '1.3B Tons', icon: <AlertTriangle className="text-rose-500" /> },
    { label: 'Hungry People Globally', value: '828 Million', icon: <Heart className="text-emerald-500" /> },
    { label: 'CO2 from Waste', value: '8-10%', icon: <Globe className="text-zinc-400" /> }
  ];

  return (
    <main className="min-h-screen bg-white text-zinc-900 selection:bg-emerald-100">
      
      {/* Header Section */}
      <section className="pt-24 pb-16 px-6 bg-zinc-950 text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]" />
        <div className="max-w-6xl mx-auto relative z-10">
          <Link href="/" className="inline-flex items-center gap-2 text-zinc-500 font-bold mb-12 hover:text-emerald-400 transition-colors group">
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" /> Back to Home
          </Link>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="text-6xl md:text-8xl font-black tracking-tighter leading-[0.9] mb-8"
          >
            A Crisis of <br /> <span className="text-emerald-500 italic">Distribution.</span>
          </motion.h1>
          <p className="max-w-2xl text-zinc-400 text-lg md:text-xl font-medium leading-relaxed">
            The world doesn't have a food production problem. It has a logistics problem. 
            While one block wastes, the next block starves. We built the bridge.
          </p>
        </div>
      </section>

      {/* Statistics Grid */}
      <section className="py-20 px-6 max-w-7xl mx-auto -mt-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {stats.map((s, i) => (
            <motion.div 
              key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
              className="bg-white p-10 rounded-[3rem] border border-zinc-100 shadow-2xl shadow-zinc-200/50 flex flex-col items-center text-center group hover:border-emerald-500 transition-all"
            >
              <div className="w-14 h-14 bg-zinc-50 rounded-2xl flex items-center justify-center mb-6 shadow-inner group-hover:scale-110 transition-transform">
                {s.icon}
              </div>
              <p className="text-5xl font-black text-zinc-900 mb-2 tracking-tighter">{s.value}</p>
              <p className="text-xs font-black text-zinc-400 uppercase tracking-widest">{s.label}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* The Technical Solution */}
      <section className="py-24 px-6 max-w-6xl mx-auto">
        <div className="grid md:grid-cols-2 gap-16 items-center">
          <div>
            <h2 className="text-4xl font-black text-zinc-900 tracking-tighter mb-6">How our "Middleman" <br />AI Solves the Gap.</h2>
            <div className="space-y-8">
              {[
                { 
                  title: "Real-time Demand Mapping", 
                  desc: "Instead of blind donating, our AI identifies active hunger zones (NGO Reminders) before a donor even clicks 'Submit'.",
                  icon: <Zap size={24} className="text-emerald-500" />
                },
                { 
                  title: "Shortest Safe Path (SSP)", 
                  desc: "We calculate routes that prioritize food safety—ensuring cooked meals reach their destination while still hot and fresh.",
                  icon: <Navigation size={24} className="text-emerald-500" />
                },
                { 
                  title: "Transparency Ledger", 
                  desc: "Every gram of food is logged on a secure, public ledger. No hidden waste. No forgotten donations.",
                  icon: <ShieldCheck size={24} className="text-emerald-500" />
                }
              ].map((item, i) => (
                <div key={i} className="flex gap-5">
                  <div className="shrink-0 w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center border border-emerald-100">
                    {item.icon}
                  </div>
                  <div>
                    <h4 className="font-black text-zinc-900 text-lg mb-1">{item.title}</h4>
                    <p className="text-zinc-500 text-sm leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="absolute inset-0 bg-emerald-500/10 rounded-[4rem] blur-3xl -z-10" />
            <img 
              src="https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&q=80" 
              alt="Logistics and Food" 
              className="rounded-[3rem] shadow-2xl border-8 border-white grayscale hover:grayscale-0 transition-all duration-700"
            />
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-20 px-6 max-w-6xl mx-auto mb-20">
        <div className="bg-zinc-900 rounded-[4rem] p-12 md:p-20 text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')] opacity-20" />
          <motion.div initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }}>
            <h2 className="text-4xl md:text-6xl font-black text-white tracking-tighter mb-8 leading-tight">
              Ready to turn <br /> <span className="text-emerald-500">Waste</span> into <span className="text-emerald-500">Grace?</span>
            </h2>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/donate" className="px-10 py-5 bg-emerald-600 text-white rounded-2xl font-black text-xl hover:bg-emerald-500 transition-all shadow-xl shadow-emerald-600/20">
                DONATE NOW
              </Link>
              <Link href="/ngo/register" className="px-10 py-5 bg-white text-zinc-900 rounded-2xl font-black text-xl hover:bg-zinc-100 transition-all shadow-xl">
                NGO JOIN
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <footer className="py-12 border-t border-zinc-100 text-center text-[10px] font-black text-zinc-300 uppercase tracking-widest">
        © 2026 AI for Hunger • Solving Distribution Since Day One
      </footer>
    </main>
  );
}