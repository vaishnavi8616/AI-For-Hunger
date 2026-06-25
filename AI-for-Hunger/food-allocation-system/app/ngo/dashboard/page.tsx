'use client'
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Building2, Activity, Bell, MapPin, Truck, 
  ArrowRight, ShieldCheck, Cpu, Settings, 
  History, ListFilter, AlertTriangle, LogOut,
  Navigation, Package, CheckCircle2, Clock
} from 'lucide-react'; // FIXED: Added LogOut here
import { supabase } from '../../lib/supabase';
import { useRouter } from 'next/navigation';

export default function NGODashboard() {
  const [activeTab, setActiveTab] = useState<'feed' | 'needs' | 'ai'>('feed');
  const [urgency, setUrgency] = useState('Medium');
  const [reminders, setReminders] = useState<any[]>([]);
  const [donations, setDonations] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [allocationMode, setAllocationMode] = useState<'manual' | 'ai'>('manual');
  const router = useRouter();

  useEffect(() => {
    async function loadNGO() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push('/ngo/login');

      // Fetch Profile & Needs
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (prof) {
        setProfile(prof);
        setUrgency(prof.need_urgency || 'Medium');
      }
      
      // Fetch Live Donations
      const { data: liveFeed } = await supabase
        .from('donations')
        .select('*, profiles(full_name)')
        .eq('status', 'Pending')
        .order('created_at', { ascending: false });
      if (liveFeed) setDonations(liveFeed);

      // Fetch Reminder History
      const { data: reqs } = await supabase.from('food_requests').select('*').eq('ngo_id', user.id).order('created_at', { ascending: false });
      if (reqs) setReminders(reqs);
    }
    loadNGO();
  }, [router]);

  const updateUrgency = async (level: string) => {
    setUrgency(level);
    await supabase.from('profiles').update({ need_urgency: level }).eq('id', profile.id);
  };

  const sendReminder = async () => {
    const { data } = await supabase.from('food_requests').insert([
      { ngo_id: profile.id, urgency: urgency }
    ]).select();
    if (data) setReminders([data[0], ...reminders]);
    alert("Reminder sent to the network!");
  };

  const claimDonation = async (id: string) => {
    const { error } = await supabase.from('donations').update({ status: 'Claimed', claimed_by: profile.id }).eq('id', id);
    if (!error) setDonations(donations.filter(d => d.id !== id));
  };

  return (
    <main className="min-h-screen bg-zinc-50 pb-20 selection:bg-emerald-100">
      {/* NGO Nav */}
      <nav className="bg-zinc-950 text-white px-6 py-4 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3 font-black tracking-tighter text-xl">
             <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <Building2 size={20} className="text-zinc-950" />
             </div>
             <span>NGO COMMAND</span>
          </div>
          <div className="flex items-center gap-4">
             <button onClick={() => setActiveTab('ai')} className={`p-2 rounded-lg border transition-all ${activeTab === 'ai' ? 'bg-emerald-500 border-emerald-500 text-zinc-950' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'}`}>
                <Cpu size={18}/>
             </button>
             <button onClick={() => supabase.auth.signOut().then(() => router.push('/'))} className="p-2 text-zinc-500 hover:text-rose-400 transition-colors">
                <LogOut size={20}/>
             </button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 pt-12">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="mb-10">
          <h1 className="text-5xl font-black text-zinc-900 tracking-tighter leading-none">{profile?.full_name || 'Organization'}</h1>
          <div className="flex items-center gap-3 mt-4">
            <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${urgency === 'High' ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'}`}>
               <Activity size={12} className={urgency === 'High' ? 'animate-pulse' : ''} /> {urgency} Priority
            </span>
            <span className="text-zinc-400 font-bold text-xs">Verified Partner ID: #{profile?.id?.substring(0,8)}</span>
          </div>
        </motion.div>

        {/* Dashboard Tabs */}
        <div className="flex gap-2 p-1.5 bg-white border border-zinc-200 rounded-[2.5rem] mb-10 shadow-sm">
          {[
            { id: 'feed', label: 'Live Donations', icon: <Activity size={18}/> },
            { id: 'needs', label: 'Urgency & Needs', icon: <Bell size={18}/> },
            { id: 'ai', label: 'Smart AI Allocation', icon: <ShieldCheck size={18}/> }
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={`flex-1 py-4 rounded-[1.8rem] text-sm font-bold flex items-center justify-center gap-2 transition-all ${activeTab === tab.id ? 'bg-zinc-900 text-white shadow-2xl' : 'text-zinc-500 hover:bg-zinc-100'}`}>
              {tab.icon} <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* TAB 1: LIVE FEED (MANUAL CLAIM) */}
          {activeTab === 'feed' && (
            <motion.div key="feed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {donations.length > 0 ? donations.map(d => (
                <div key={d.id} className="bg-white p-8 rounded-[3rem] border border-zinc-200 shadow-xl shadow-zinc-200/40 relative overflow-hidden group hover:border-emerald-500 transition-all">
                  {d.requires_transport && (
                    <div className="absolute top-0 right-0 bg-amber-500 text-white px-6 py-2 rounded-bl-3xl text-[10px] font-black uppercase tracking-widest">Transport Required</div>
                  )}
                  <div className="flex gap-6 items-start mb-8">
                    <div className="w-16 h-16 bg-zinc-100 rounded-3xl flex items-center justify-center text-zinc-400 group-hover:bg-emerald-50 group-hover:text-emerald-500 transition-colors">
                      <Package size={32} />
                    </div>
                    <div>
                      <h3 className="text-2xl font-black text-zinc-900 tracking-tight leading-none mb-2">{d.food_type}</h3>
                      <p className="text-emerald-600 font-black text-sm uppercase tracking-widest">{d.quantity}</p>
                    </div>
                  </div>
                  <div className="space-y-3 mb-8">
                    <div className="flex items-center gap-3 text-zinc-500 text-sm font-medium"><MapPin size={16}/> {d.address}</div>
                    <div className="flex items-center gap-3 text-zinc-500 text-sm font-medium"><Clock size={16}/> Pickup: {d.pickup_time}</div>
                  </div>
                  <button onClick={() => claimDonation(d.id)} className="w-full py-5 bg-zinc-900 text-white rounded-[1.8rem] font-black text-lg hover:bg-emerald-600 transition-all flex items-center justify-center gap-2 group/btn">
                    CLAIM DONATION <ArrowRight size={20} className="group-hover/btn:translate-x-2 transition-transform" />
                  </button>
                </div>
              )) : (
                <div className="col-span-full py-32 text-center bg-white rounded-[3rem] border-2 border-dashed border-zinc-200">
                  <CheckCircle2 size={48} className="mx-auto text-emerald-200 mb-4" />
                  <p className="text-zinc-400 font-bold uppercase text-xs tracking-widest">Waiting for new surplus submissions...</p>
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 2: URGENCY & REMINDERS */}
          {activeTab === 'needs' && (
            <motion.div key="needs" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
              <div className="grid md:grid-cols-2 gap-8">
                {/* Dynamic Urgency Selector */}
                <div className="bg-white p-10 rounded-[3rem] border border-zinc-200 shadow-xl shadow-zinc-200/40">
                  <h3 className="text-2xl font-black mb-2">Food Need Level</h3>
                  <p className="text-zinc-500 text-sm font-medium mb-8">This determines your priority in the AI matching engine.</p>
                  <div className="flex gap-2 p-1.5 bg-zinc-100 rounded-2xl">
                    {['Low', 'Medium', 'High'].map(level => (
                      <button key={level} onClick={() => updateUrgency(level)} className={`flex-1 py-3 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${urgency === level ? 'bg-white text-emerald-600 shadow-md' : 'text-zinc-400 hover:text-zinc-600'}`}>
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Reminder Action Card */}
                <div className="bg-zinc-900 p-10 rounded-[3rem] text-white shadow-2xl shadow-zinc-900/40 flex flex-col justify-between">
                   <div>
                     <h3 className="text-2xl font-black mb-2">Request Assistance</h3>
                     <p className="text-zinc-400 text-sm font-medium">Broadcast a reminder to donors that you have an immediate need for food.</p>
                   </div>
                   <button onClick={sendReminder} className="w-full mt-8 py-5 bg-emerald-500 text-zinc-950 rounded-[1.8rem] font-black hover:bg-emerald-400 transition-all flex items-center justify-center gap-3">
                     <Bell size={22} /> BROADCAST REMINDER
                   </button>
                </div>
              </div>

              {/* History List */}
              <div className="bg-white p-10 rounded-[3rem] border border-zinc-200">
                <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest mb-8">Reminder Log</h3>
                <div className="space-y-4">
                  {reminders.map(r => (
                    <div key={r.id} className="flex items-center justify-between p-6 bg-zinc-50 rounded-3xl border border-zinc-100">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center"><Bell size={18} className="text-emerald-500"/></div>
                        <div>
                          <p className="font-black text-zinc-900">Support Request Logged</p>
                          <p className="text-xs text-zinc-400 font-bold uppercase">{new Date(r.created_at).toLocaleDateString()} • {r.urgency} Level</p>
                        </div>
                      </div>
                      <div className="w-8 h-8 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center"><CheckCircle2 size={16}/></div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 3: SMART AI ALLOCATION */}
          {activeTab === 'ai' && (
            <motion.div key="ai" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8 text-center max-w-3xl mx-auto py-10">
              <div className="w-24 h-24 bg-emerald-500/10 text-emerald-500 rounded-[2.5rem] flex items-center justify-center mx-auto mb-8 border border-emerald-500/20 shadow-inner">
                <Cpu size={48} className="animate-pulse" />
              </div>
              <h2 className="text-4xl font-black text-zinc-900 tracking-tighter">AI Allocation Engine</h2>
              <p className="text-zinc-500 text-lg font-medium">Toggle between manual control and our Smart Routing AI to maximize distribution safety and speed.</p>
              
              <div className="grid sm:grid-cols-2 gap-4 mt-12">
                <div onClick={() => setAllocationMode('manual')} className={`p-8 rounded-[2.5rem] border-2 cursor-pointer transition-all ${allocationMode === 'manual' ? 'border-zinc-900 bg-white shadow-2xl' : 'border-zinc-100 bg-zinc-50'}`}>
                  <ListFilter className="mx-auto mb-4 text-zinc-400" />
                  <p className="font-black">Manual Browse</p>
                  <p className="text-xs text-zinc-400 font-bold uppercase mt-1">Full Control</p>
                </div>
                <div onClick={() => setAllocationMode('ai')} className={`p-8 rounded-[2.5rem] border-2 cursor-pointer transition-all ${allocationMode === 'ai' ? 'border-emerald-500 bg-emerald-50/50 shadow-2xl' : 'border-zinc-100 bg-zinc-50'}`}>
                  <Navigation className="mx-auto mb-4 text-emerald-500" />
                  <p className="font-black">Smart Route AI</p>
                  <p className="text-xs text-emerald-400 font-bold uppercase mt-1">Automatic Matching</p>
                </div>
              </div>

              {allocationMode === 'ai' && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-8 p-8 bg-zinc-900 rounded-[3rem] text-left">
                  <div className="flex items-center gap-4 mb-6">
                    <AlertTriangle className="text-amber-400" size={24} />
                    <div>
                      <p className="text-white font-bold">AI Logistics Assessment</p>
                      <p className="text-zinc-400 text-xs">Scanning for High-Urgency donations within 5km...</p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="h-2 bg-zinc-800 rounded-full overflow-hidden"><motion.div initial={{ width: 0 }} animate={{ width: '75%' }} transition={{ duration: 2, repeat: Infinity }} className="h-full bg-emerald-500" /></div>
                    <p className="text-[10px] text-zinc-500 font-black uppercase tracking-[0.2em]">Calculating shortest safe transportation path</p>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}