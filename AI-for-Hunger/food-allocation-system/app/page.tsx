'use client'
import React from 'react';
import { motion } from 'framer-motion';
import { 
  Heart, UtensilsCrossed, Info, Activity, 
  MapPin, ShieldCheck, BarChart3, ArrowRight, 
  Building2, Users 
} from 'lucide-react';
import Link from 'next/link';

export default function Home() {
  const fadeUp = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: "easeOut" } }
  };

  return (
    <main className="relative bg-white text-zinc-900 min-h-screen overflow-hidden selection:bg-emerald-100">
      
      {/* Background Image with Frosted Light Overlay */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-white/80 backdrop-blur-[2px] z-10" />
        <img 
          src="https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&q=80" 
          alt="Community and Hunger Awareness" 
          className="w-full h-full object-cover grayscale opacity-40"
        />
      </div>

      {/* Navigation */}
      <nav className="relative z-50 border-b border-zinc-200/50 bg-white/70 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-600 font-bold text-2xl tracking-tighter">
            <Heart className="fill-emerald-500 text-emerald-600" />
            <span>AI for Hunger</span>
          </div>
          <div className="hidden md:flex gap-8 items-center text-[10px] font-black text-zinc-400 tracking-[0.2em]">
            <Link href="/" className="text-emerald-600">HOME</Link>
            <Link href="/about" className="hover:text-emerald-600 transition-colors">THE CRISIS</Link>
            <Link href="/donors" className="hover:text-emerald-600 transition-colors">OUR HEROES</Link>
            <Link href="/ngo/dashboard" className="hover:text-emerald-600 transition-colors">NGO PORTAL</Link>
          </div>
          <div className="flex gap-4">
            <Link href="/donate" className="bg-zinc-900 text-white px-5 py-2.5 rounded-2xl text-[10px] font-black hover:bg-zinc-800 transition-all tracking-widest shadow-xl shadow-zinc-900/20">
              DONOR LOGIN
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative z-10 min-h-[85vh] flex flex-col justify-center items-center px-6 text-center pt-20">
        <motion.div initial="hidden" animate="visible" variants={fadeUp} className="max-w-4xl w-full">
          
          {/* Animated Status Badge */}
          <motion.div 
            animate={{ opacity: [0.6, 1, 0.6] }}
            transition={{ repeat: Infinity, duration: 3 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-700 text-[10px] font-black mb-10 uppercase tracking-[0.2em]"
          >
            <Activity size={14} className="text-emerald-500" /> Live Smart Allocation Active
          </motion.div>
          
          <h1 className="text-6xl md:text-8xl font-black tracking-tighter mb-8 text-zinc-900 leading-[0.9]">
            Feeding the <span className="text-emerald-600 italic">Future.</span>
          </h1>
          
          <p className="max-w-2xl mx-auto text-zinc-600 text-lg md:text-xl leading-relaxed mb-12 font-medium">
            While millions sleep hungry, mountains of perfectly good food are wasted daily. 
            We use smart routing to bridge the gap between excess and need.
          </p>
          
          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center mt-4">
            <Link href="/donate" className="group relative px-8 py-4 bg-emerald-600 text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-3 hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-600/20 hover:-translate-y-1">
              <UtensilsCrossed size={22} /> DONATE FOOD
            </Link>
            
            {/* NEW NGO REGISTRATION BUTTON */}
            <Link href="/ngo/register" className="group px-8 py-4 bg-white border-2 border-zinc-900 text-zinc-900 rounded-2xl font-bold text-lg hover:bg-zinc-900 hover:text-white transition-all flex items-center justify-center gap-3 hover:-translate-y-1 shadow-xl shadow-zinc-200/50">
              <Building2 size={22} className="text-emerald-500" /> JOIN AS NGO
            </Link>

            <Link href="/donors" className="group px-8 py-4 bg-zinc-100 text-zinc-500 rounded-2xl font-bold text-lg hover:bg-zinc-200 transition-all flex items-center justify-center gap-3 hover:-translate-y-1 shadow-md">
               OUR HEROES
            </Link>
          </div>

          <div className="mt-12 flex flex-wrap justify-center gap-8 opacity-50">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest"><ShieldCheck size={16}/> Blockchain Secured</div>
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest"><Activity size={16}/> Real-time matching</div>
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest"><Users size={16}/> 50+ NGO Partners</div>
          </div>
        </motion.div>
      </section>

      {/* Feature Section */}
      <section className="relative z-10 py-24 px-6 max-w-7xl mx-auto">
        <div className="grid md:grid-cols-3 gap-8">
          {[
            { 
              icon: <MapPin />, 
              title: "Hyper-Local", 
              desc: "Donations are instantly matched with the nearest verified NGO to minimize transport time." 
            },
            { 
              icon: <ShieldCheck />, 
              title: "Verified Impact", 
              desc: "Every meal is logged on a secure ledger, ensuring your contribution reaches the hungry." 
            },
            { 
              icon: <BarChart3 />, 
              title: "Live Analytics", 
              desc: "Real-time dashboard tracking food waste reduction and total meals served." 
            }
          ].map((feature, i) => (
            <motion.div 
              key={i} 
              whileHover={{ y: -5 }}
              className="p-10 rounded-[2.5rem] bg-white border border-zinc-100 shadow-sm hover:shadow-xl hover:shadow-emerald-500/5 transition-all"
            >
              <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-6 border border-emerald-100">
                {React.cloneElement(feature.icon, { size: 28 })}
              </div>
              <h3 className="text-2xl font-bold mb-4 text-zinc-900 tracking-tight">{feature.title}</h3>
              <p className="text-zinc-500 leading-relaxed text-sm">
                {feature.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      <footer className="relative z-10 py-12 text-center border-t border-zinc-100 bg-white">
        <p className="text-zinc-400 font-bold text-[10px] tracking-widest uppercase">
          © 2026 AI for Hunger • Middleman Intelligence for a Zero-Waste Future
        </p>
      </footer>
      
    </main>
  );
}