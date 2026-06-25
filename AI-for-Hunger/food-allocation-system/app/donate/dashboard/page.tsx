'use client'
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Camera, Type, User, History, LogOut, ArrowRight, 
  UploadCloud, Utensils, CheckCircle2, MapPin, 
  Clock, Truck, Activity, Heart, Navigation, X, Loader2
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { analyzeFoodImage } from '../../lib/gemini'; 
import { useRouter } from 'next/navigation';

export default function DonationDashboard() {
  const [activeTab, setActiveTab] = useState<'donate' | 'history' | 'profile'>('donate');
  const [inputMethod, setInputMethod] = useState<'photo' | 'manual'>('manual');
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [donations, setDonations] = useState<any[]>([]);
  const router = useRouter();

  // Form States
  const [foodType, setFoodType] = useState('');
  const [quantity, setQuantity] = useState('');
  const [address, setAddress] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [requiresTransport, setRequiresTransport] = useState(false);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Middleman States
  const [showMapSelection, setShowMapSelection] = useState(false);
  const [nearbyNGOs, setNearbyNGOs] = useState<any[]>([]);

  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; 
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return (R * c).toFixed(1); 
  };

  useEffect(() => {
    async function loadData() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.push('/donate');
      setUser(user);

      const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (prof) setProfile(prof);

      const { data: hist } = await supabase.from('donations').select('*').eq('donor_id', user.id).order('created_at', { ascending: false });
      if (hist) setDonations(hist);
    }
    loadData();
  }, [router]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsAiAnalyzing(true);
    try {
      const data = await analyzeFoodImage(file);
      setFoodType(data.food_type);
      setQuantity(data.estimated_quantity);
      setInputMethod('manual'); 
    } catch (err) { console.error(err); } finally { setIsAiAnalyzing(false); }
  };

  const handleInitialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    if (!requiresTransport) {
      const { data: matches } = await supabase.from('profiles').select('*, food_requests(*)').eq('role', 'ngo');
      const activeMatches = matches?.filter(m => m.food_requests?.some((r: any) => r.is_active)) || [];

      if (activeMatches.length > 0) {
        const sorted = activeMatches.map(ngo => ({
          ...ngo,
          distValue: getDistance(12.97, 77.59, ngo.lat || 12.98, ngo.lon || 77.60)
        })).sort((a, b) => parseFloat(a.distValue) - parseFloat(b.distValue));

        setNearbyNGOs(sorted.slice(0, 3));
        setShowMapSelection(true);
      } else {
        await finalizeDonation(null);
      }
    } else {
      await finalizeDonation(null);
    }
    setIsSubmitting(false);
  };

  const finalizeDonation = async (ngoId: string | null) => {
    setIsSubmitting(true);
    const initialStatus = ngoId ? 'Claimed' : 'Pending';

    const { data, error } = await supabase.from('donations').insert([{ 
      donor_id: user.id, 
      food_type: foodType, 
      quantity: quantity,
      address: requiresTransport ? address : 'Self-Transport',
      pickup_time: requiresTransport ? pickupTime : 'Immediate',
      requires_transport: requiresTransport,
      claimed_by: ngoId,
      status: initialStatus
    }]).select();

    if (!error && data) {
      setDonations(prev => [data[0], ...prev]);
      setShowMapSelection(false);
      setActiveTab('history');
      setFoodType(''); setQuantity(''); setAddress(''); setPickupTime(''); setRequiresTransport(false);
    } else {
      console.error("DB Error:", error);
      alert("Submission failed. Ensure SQL Master Fix was completed.");
    }
    setIsSubmitting(false);
  };

  return (
    <main className="min-h-screen bg-zinc-50 font-sans pb-20 selection:bg-emerald-100">
      
      {/* Choice Modal */}
      <AnimatePresence>
        {showMapSelection && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] bg-zinc-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} className="bg-white w-full max-w-2xl rounded-[3rem] p-10 relative shadow-2xl">
              <button onClick={() => setShowMapSelection(false)} className="absolute top-8 right-8 text-zinc-400 hover:text-zinc-900 transition-colors"><X /></button>
              <h2 className="text-4xl font-black text-zinc-900 tracking-tighter mb-2">Select Drop-off</h2>
              <p className="text-zinc-500 font-medium mb-8 text-lg">AI found nearby NGOs needing food immediately.</p>
              <div className="space-y-3">
                {nearbyNGOs.map((ngo) => (
                  <button key={ngo.id} onClick={() => finalizeDonation(ngo.id)} className="w-full p-6 rounded-3xl border border-zinc-100 bg-zinc-50/50 hover:border-emerald-500 hover:bg-emerald-50/30 transition-all text-left flex justify-between items-center group">
                    <div>
                      <p className="font-black text-xl text-zinc-900 tracking-tight">{ngo.full_name}</p>
                      <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mt-1">
                         {ngo.distValue} KM • {ngo.need_urgency || 'HIGH'} URGENCY
                      </p>
                    </div>
                    <ArrowRight className="text-zinc-300 group-hover:text-emerald-500 group-hover:translate-x-2 transition-all" />
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <nav className="bg-white border-b border-zinc-200 px-6 py-4 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex justify-between items-center font-bold text-emerald-600 tracking-tighter text-xl">
          <div className="flex items-center gap-2 italic"><Heart className="fill-emerald-500" /> AI for Hunger</div>
          <button onClick={() => supabase.auth.signOut().then(() => router.push('/'))} className="text-sm font-bold text-zinc-400 hover:text-rose-500 flex items-center gap-2 transition-colors"><LogOut size={18} /> Logout</button>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-6 pt-12">
        <h1 className="text-5xl font-black text-zinc-900 tracking-tighter mb-10">Hi, {profile?.full_name?.split(' ')[0] || 'Amar'}</h1>

        <div className="flex gap-2 p-1.5 bg-white border border-zinc-200 rounded-[2rem] mb-10 shadow-sm">
          {[{ id: 'donate', icon: <Utensils size={18}/>, label: 'Donate' }, { id: 'history', icon: <History size={18}/>, label: 'Impact' }, { id: 'profile', icon: <User size={18}/>, label: 'Profile' }].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={`flex-1 py-4 text-sm font-bold rounded-2xl transition-all flex items-center justify-center gap-2 ${activeTab === tab.id ? 'bg-emerald-600 text-white shadow-xl shadow-emerald-600/20' : 'text-zinc-500 hover:bg-zinc-50'}`}>
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-[3rem] p-8 sm:p-12 border border-zinc-200 shadow-2xl">
          <AnimatePresence mode="wait">
            {activeTab === 'donate' && (
              <motion.div key="donate" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex justify-between items-center mb-8">
                  <h3 className="text-2xl font-black text-zinc-900 leading-none">Log Surplus Food</h3>
                  <div className="flex bg-zinc-100 p-1 rounded-xl">
                    <button type="button" onClick={() => setInputMethod('photo')} className={`px-4 py-2 text-[10px] font-black rounded-lg ${inputMethod === 'photo' ? 'bg-white text-emerald-600 shadow-sm' : 'text-zinc-400'}`}>PHOTO</button>
                    <button type="button" onClick={() => setInputMethod('manual')} className={`px-4 py-2 text-[10px] font-black rounded-lg ${inputMethod === 'manual' ? 'bg-white text-emerald-600 shadow-sm' : 'text-zinc-400'}`}>MANUAL</button>
                  </div>
                </div>

                <form onSubmit={handleInitialSubmit} className="space-y-6">
                  {inputMethod === 'photo' ? (
                    <label className="border-2 border-dashed border-zinc-200 rounded-[2.5rem] p-12 bg-zinc-50/50 text-center block cursor-pointer hover:border-emerald-500 transition-all group">
                      <input type="file" className="hidden" onChange={handleImageUpload} accept="image/*" />
                      {isAiAnalyzing ? <Loader2 className="mx-auto text-emerald-500 animate-spin mb-4" size={40} /> : <UploadCloud className="mx-auto text-emerald-500 mb-4 group-hover:scale-110 transition-transform" size={40} />}
                      <p className="font-bold text-zinc-800 text-lg tracking-tight">{isAiAnalyzing ? 'AI Analysis...' : 'Upload Photos'}</p>
                    </label>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-4">
                      <input required value={foodType} onChange={e=>setFoodType(e.target.value)} placeholder="Food Type" className="w-full px-6 py-5 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:border-emerald-500 transition-all font-medium" />
                      <input required value={quantity} onChange={e=>setQuantity(e.target.value)} placeholder="Quantity" className="w-full px-6 py-5 bg-zinc-50 border border-zinc-200 rounded-2xl outline-none focus:border-emerald-500 transition-all font-medium" />
                    </div>
                  )}

                  <div onClick={() => setRequiresTransport(!requiresTransport)} className={`p-6 rounded-[2rem] border-2 cursor-pointer transition-all flex justify-between items-center ${requiresTransport ? 'border-emerald-500 bg-emerald-50/50 shadow-sm' : 'border-zinc-100 bg-zinc-50 hover:border-zinc-200'}`}>
                    <div className="flex items-center gap-4">
                      <div className={`p-4 rounded-2xl ${requiresTransport ? 'bg-emerald-500 text-white' : 'bg-white text-zinc-400 shadow-sm'}`}><Truck size={24} /></div>
                      <div><p className="font-black text-zinc-900 text-lg leading-none">Need a transport vehicle</p><p className="text-[11px] text-zinc-500 font-bold uppercase tracking-wider">NGO will handle the pickup logistics</p></div>
                    </div>
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center ${requiresTransport ? 'bg-emerald-500 border-emerald-500' : 'border-zinc-300'}`}>{requiresTransport && <CheckCircle2 size={18} className="text-white" />}</div>
                  </div>

                  <AnimatePresence mode="wait">
                    {requiresTransport ? (
                      <motion.div key="pickup" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="space-y-4 overflow-hidden">
                        <div className="relative">
                          <MapPin className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
                          <input required={requiresTransport} value={address} onChange={e=>setAddress(e.target.value)} type="text" placeholder="Pickup Address" className="w-full pl-14 pr-6 py-5 bg-white border border-zinc-200 rounded-2xl focus:border-emerald-500 outline-none shadow-sm transition-all" />
                        </div>
                        <div className="relative">
                          <Clock className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
                          <input required={requiresTransport} value={pickupTime} onChange={e=>setPickupTime(e.target.value)} type="text" placeholder="Preferred Timing" className="w-full pl-14 pr-6 py-5 bg-white border border-zinc-200 rounded-2xl focus:border-emerald-500 outline-none shadow-sm transition-all" />
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div key="self" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="p-6 rounded-[2rem] bg-zinc-950 text-white flex items-center gap-5">
                        <Activity size={28} className="text-emerald-400 shrink-0" />
                        <div><p className="font-black text-lg">Self-Transport Mode</p><p className="text-xs text-zinc-400 font-medium">Map assistance will show after submission.</p></div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <button disabled={isSubmitting} type="submit" className="w-full py-6 bg-emerald-600 text-white rounded-[2rem] font-black text-xl hover:bg-emerald-700 transition-all shadow-2xl shadow-emerald-600/20 disabled:opacity-50">{isSubmitting ? 'PROCESSING...' : 'SUBMIT TO NETWORK'}</button>
                </form>
              </motion.div>
            )}

            {activeTab === 'history' && (
              <motion.div key="history" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h3 className="text-2xl font-black mb-8 text-zinc-900 tracking-tight">Your Impact History</h3>
                <div className="space-y-4">
                  {donations.length > 0 ? donations.map((d) => (
                    <div key={d.id} className="p-6 border border-zinc-100 rounded-[2rem] bg-zinc-50/50 flex justify-between items-center group hover:bg-white hover:border-emerald-200 transition-all shadow-sm">
                      <div className="flex gap-4 items-center">
                        <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-emerald-500 shadow-sm border border-zinc-100"><Utensils size={20} /></div>
                        <div><p className="font-black text-zinc-900 text-lg tracking-tight leading-none mb-1">{d.food_type}</p><p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest">{d.quantity} • {new Date(d.created_at).toLocaleDateString()}</p></div>
                      </div>
                      <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${d.status === 'Pending' ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>{d.status}</div>
                    </div>
                  )) : <div className="text-center py-20 text-zinc-400 font-bold uppercase text-xs tracking-widest">No donations yet.</div>}
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}