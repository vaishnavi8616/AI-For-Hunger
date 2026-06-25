'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { motion, AnimatePresence } from 'framer-motion';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return Infinity;
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function DonorDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'donate' | 'impact' | 'profile'>('donate');
  const [user, setUser] = useState<any>(null);

  // Form State
  const [inputMode, setInputMode] = useState<'photo' | 'manual'>('photo');
  const [formData, setFormData] = useState({ itemName: '', quantity: '', pickupDateTime: '' });
  const [freshness, setFreshness] = useState<string>('');
  const [dietaryType, setDietaryType] = useState<string>(''); 
  
  // NEW STATE: Flexible Allocation Target Mode Selector
  const [targetMode, setTargetMode] = useState<'broadcast' | 'particular'>('broadcast');
  
  // Multi-Image Append State
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploadedDbUrls, setUploadedDbUrls] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  const [transportMethod, setTransportMethod] = useState<'need_vehicle' | 'self_transport'>('need_vehicle');
  const [locationMode, setLocationMode] = useState<'gps' | 'manual'>('gps');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  
  // Live Autocomplete Address State
  const [addressQuery, setAddressQuery] = useState('');
  const [addressSuggestions, setAddressSuggestions] = useState<any[]>([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  
  // NGO Data Pipelines
  const [nearbyNgos, setNearbyNgos] = useState<any[]>([]);
  const [selectedNgoId, setSelectedNgoId] = useState<string | null>(null);
  const [loadingNgos, setLoadingNgos] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // FIXED: State explicitly defined to handle the ReferenceError crash
  const [historyLoading, setHistoryLoading] = useState(false);
  const [donationHistory, setDonationHistory] = useState<any[]>([]);
  const [profileData, setProfileData] = useState({ name: '', phone: '', avatarUrl: '', badges: [], totalMeals: 0 });
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const receiptRef = useRef<HTMLDivElement>(null);
  const certificateRef = useRef<HTMLDivElement>(null);
  const [activeCertificateData, setActiveCertificateData] = useState<any>(null);

  useEffect(() => { checkUserSession(); }, []);
  useEffect(() => { if (coordinates) processSmartNgoMatching(coordinates.lat, coordinates.lng); }, [coordinates, targetMode]);
  useEffect(() => { if (user && activeTab === 'impact') fetchDonationHistory(); }, [activeTab, user]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (addressQuery.length > 3 && locationMode === 'manual' && !coordinates) {
        fetchAddressSuggestions(addressQuery);
      }
    }, 500); 
    return () => clearTimeout(timeoutId);
  }, [addressQuery, locationMode, coordinates]);

  const checkUserSession = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/donate'); return; }
    setUser(user);
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
    if (profile) {
      setProfileData({ name: profile.full_name || '', phone: profile.phone_number || '', avatarUrl: profile.avatar_url || '', badges: profile.badges || [], totalMeals: profile.total_meals_donated || 0 });
    }
  };

  const processSmartNgoMatching = async (donorLat: number, donorLng: number) => {
    setLoadingNgos(true);
    try {
      const { data: ngos } = await supabase.from('ngo_profiles').select('*');
      // NEW: Grab matching high priority urgency requests launched by NGOs
      const { data: criticalDemands } = await supabase.from('food_requests').select('*').eq('urgency', 'High');
      
      if (ngos) {
        const compiledNgos = ngos
          .filter((ngo: any) => ngo.latitude && ngo.longitude)
          .map((ngo: any) => {
            const distance = calculateDistance(donorLat, donorLng, ngo.latitude, ngo.longitude);
            const demands = criticalDemands?.filter((req: any) => req.ngo_id === ngo.id) || [];
            return { ...ngo, distance, emergencyBroadcasts: demands };
          })
          .sort((a: any, b: any) => a.distance - b.distance);
        setNearbyNgos(compiledNgos);
        
        const validNgo = compiledNgos.find((n: any) => n.distance !== Infinity);
        if (validNgo && targetMode === 'particular') setSelectedNgoId(validNgo.id);
      }
    } catch (err) {} finally { setLoadingNgos(false); }
  };

  const fetchLiveLocation = (e: React.MouseEvent) => {
    e.preventDefault();
    setLocationLoading(true);
    if (!navigator.geolocation) return setLocationLoading(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => { 
        setCoordinates({ lat: pos.coords.latitude, lng: pos.coords.longitude }); 
        setAddressQuery('Live GPS Location Locked');
        setLocationLoading(false); 
      },
      () => { setLocationMode('manual'); setLocationLoading(false); }
    );
  };

  const fetchAddressSuggestions = async (query: string) => {
    setIsSearchingAddress(true);
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&addressdetails=1`);
      const data = await response.json();
      addressSuggestions && setAddressSuggestions(data);
    } catch (err) {
      console.error("Address fetch failed:", err);
    } finally {
      setIsSearchingAddress(false);
    }
  };

  const handleSelectSuggestion = (place: any) => {
    setCoordinates({ lat: parseFloat(place.lat), lng: parseFloat(place.lon) });
    setAddressQuery(place.display_name); 
    setAddressSuggestions([]); 
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsAnalyzing(true);
    setImageUrls(prev => [...prev, ...files.map(f => URL.createObjectURL(f))]);

    try {
      const base64Promises = files.map(file => new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onloadend = () => resolve({ base64: (reader.result as string).split(',')[1], mimeType: file.type, file });
      }));

      const imagesData = await Promise.all(base64Promises) as any[];

      const response = await fetch('/api/analyze-food', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images: imagesData.map(img => ({ base64: img.base64, mimeType: img.mimeType })) })
      });
      
      const aiData = await response.json();
      
      setFormData(prev => {
        const newItemName = aiData.itemName && !aiData.itemName.includes('Error') ? aiData.itemName : '';
        const newQuantity = aiData.quantity && !aiData.quantity.includes('Terminal') ? aiData.quantity : '';
        return { 
          ...prev, 
          itemName: prev.itemName ? `${prev.itemName}, ${newItemName}`.replace(/,\s*$/, '') : newItemName, 
          quantity: prev.quantity ? `${prev.quantity} + ${newQuantity}`.replace(/\+\s*$/, '') : newQuantity 
        };
      });

      if (aiData.freshness && !aiData.freshness.includes('Unknown')) setFreshness(aiData.freshness);
      if (aiData.dietary && aiData.dietary !== 'Unknown') {
        setDietaryType(prev => (prev === 'Non-Veg' || aiData.dietary === 'Non-Veg') ? 'Non-Veg' : aiData.dietary);
      }

      const newDbUrls: string[] = [];
      for (const img of imagesData) {
        const fileName = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${img.file.name.split('.').pop()}`;
        const { error } = await supabase.storage.from('donations').upload(fileName, img.file);
        if (!error) {
           newDbUrls.push(supabase.storage.from('donations').getPublicUrl(fileName).data.publicUrl);
        }
      }
      setUploadedDbUrls(prev => [...prev, ...newDbUrls]);

    } catch (error) { console.error(error); } finally { 
      setIsAnalyzing(false); 
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      if (targetMode === 'particular' && !selectedNgoId) {
        throw new Error("Please select a target NGO destination.");
      }
      if (!coordinates) throw new Error("Location matrix mapping incomplete.");

      const formattedTiming = formData.pickupDateTime ? new Date(formData.pickupDateTime).toLocaleString() : 'Not Specified';

      const { data: newDonation, error } = await supabase.from('donations').insert([{
        donor_id: user?.id, 
        item_name: formData.itemName, 
        quantity: formData.quantity,
        transport_required: transportMethod === 'need_vehicle', 
        pickup_timing: formattedTiming,
        location_text: locationMode === 'gps' ? 'Live GPS' : addressQuery, 
        latitude: coordinates.lat, 
        longitude: coordinates.lng, 
        status: 'pending',
        target_mode: targetMode,
        assigned_ngo_id: targetMode === 'particular' ? selectedNgoId : null, 
        image_url: uploadedDbUrls[0] || null, 
        image_urls: uploadedDbUrls,           
        dietary_type: dietaryType,            
        freshness_status: freshness
      }]).select().single();
      if (error) throw error;

      setTimeout(downloadReceipt, 500);

      const impactRes = await fetch('/api/generate-impact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemName: formData.itemName, quantity: formData.quantity })
      });
      const impact = await impactRes.json();

      const newTotalMeals = profileData.totalMeals + (impact.mealsServed || 0);
      const newBadges = [...profileData.badges];
      if (impact.badgeName && !newBadges.includes(impact.badgeName)) newBadges.push(impact.badgeName);

      await supabase.from('profiles').update({ total_meals_donated: newTotalMeals, badges: newBadges }).eq('id', user?.id);
      await supabase.from('donations').update({ meals_served: impact.mealsServed, ai_thank_you_note: impact.thankYouNote }).eq('id', newDonation.id);

      alert(`Donation Secured! You served approx ${impact.mealsServed} meals. PDF Receipt downloading...`);
      setProfileData(prev => ({ ...prev, totalMeals: newTotalMeals, badges: newBadges }));
      
      setFormData({ itemName: '', quantity: '', pickupDateTime: '' });
      setImageUrls([]); setUploadedDbUrls([]); setFreshness(''); setDietaryType(''); setCoordinates(null); setAddressQuery('');
      setTargetMode('broadcast');
      if (fileInputRef.current) fileInputRef.current.value = ''; 
      setActiveTab('impact');

    } catch (err: any) { alert(err.message); } finally { setIsSubmitting(false); }
  };

  const fetchDonationHistory = async () => {
    setHistoryLoading(true);
    try {
      const { data } = await supabase
        .from('donations')
        .select('*, ngo_profiles(organization_name)')
        .eq('donor_id', user?.id)
        .order('created_at', { ascending: false });
      if (data) setDonationHistory(data);
    } catch (err) {
      console.error(err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const downloadReceipt = async () => {
    if (!receiptRef.current) return;
    const canvas = await html2canvas(receiptRef.current, { scale: 2 });
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, 297);
    pdf.save(`Donation_Receipt_${Date.now()}.pdf`);
  };

  const downloadCertificate = async (item: any) => {
    setActiveCertificateData(item);
    setTimeout(async () => {
      if (!certificateRef.current) return;
      const canvas = await html2canvas(certificateRef.current, { scale: 2 });
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 297, 210);
      pdf.save(`Impact_Certificate_${item.item_name}.pdf`);
      setActiveCertificateData(null);
    }, 500);
  };

  return (
    <div className="min-h-screen bg-zinc-50 font-sans selection:bg-green-100 pb-20">
      
      {/* HIDDEN RECEIPT FRAMES */}
      <div className="absolute top-[-9999px] left-[-9999px]">
        <div ref={receiptRef} className="w-[210mm] h-[297mm] bg-white p-20 font-sans">
          <h1 className="text-4xl font-black text-green-600 mb-2">Donation Receipt</h1>
          <p className="text-sm text-zinc-500 mb-10">AI For Hunger Network • Logistics Record</p>
          <div className="border-t border-b border-zinc-200 py-8 mb-8 space-y-4">
            <p className="text-xl"><strong>Donor:</strong> {profileData.name || 'Generous Donor'}</p>
            <p className="text-xl"><strong>Item Logged:</strong> {formData.itemName} {dietaryType ? `(${dietaryType})` : ''}</p>
            <p className="text-xl"><strong>Quantity:</strong> {formData.quantity}</p>
            <p className="text-xl"><strong>Logistics Method:</strong> {transportMethod === 'need_vehicle' ? 'NGO Pickup Required' : 'Self Drop-off'}</p>
            <p className="text-xl"><strong>Timing:</strong> {formData.pickupDateTime ? new Date(formData.pickupDateTime).toLocaleString() : 'Not Provided'}</p>
            <p className="text-xl"><strong>Location:</strong> {addressQuery || 'GPS Location'}</p>
          </div>
        </div>
        <div ref={certificateRef} className="w-[297mm] h-[210mm] bg-white border-[10px] border-green-600 p-16 flex flex-col justify-center items-center text-center font-sans">
          <h1 className="text-6xl font-black text-zinc-900 mb-4 tracking-tighter">Certificate of Impact</h1>
          <h2 className="text-3xl text-zinc-600 font-medium mb-10">Proudly presented to <span className="font-bold text-green-600">{profileData.name || 'Generous Donor'}</span></h2>
          <p className="text-2xl text-zinc-800 mb-8 max-w-4xl mx-auto italic">"{activeCertificateData?.ai_thank_you_note || "Thank you for bridging the gap between waste and hunger."}"</p>
          <div className="bg-green-50 rounded-3xl p-8 w-full max-w-2xl flex justify-around items-center border border-green-200">
             <div><p className="text-sm font-bold text-green-600 uppercase tracking-widest">Food Saved</p><p className="text-4xl font-black">{activeCertificateData?.item_name || 'N/A'}</p></div>
             <div className="w-px h-16 bg-green-200"></div>
             <div><p className="text-sm font-bold text-green-600 uppercase tracking-widest">Meals Served</p><p className="text-4xl font-black">{activeCertificateData?.meals_served || 0}</p></div>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-zinc-100 mb-8">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-green-600 font-black text-xl tracking-tight">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd"></path></svg>
            <span>AI for Hunger</span>
          </div>
          <button onClick={() => supabase.auth.signOut().then(() => router.push('/donate'))} className="text-xs font-bold text-zinc-500 hover:text-red-500 transition-colors bg-zinc-100 px-4 py-2 rounded-lg">Logout</button>
        </div>
      </header>

      <div className="max-w-3xl mx-auto p-4 md:px-8">
        <div className="flex bg-white/60 backdrop-blur-sm rounded-2xl shadow-sm border border-zinc-200 p-1.5 mb-8 relative">
          {(['donate', 'impact', 'profile'] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className="relative flex-1 py-3.5 text-sm font-bold uppercase tracking-wider z-10 transition-colors">
              {activeTab === tab && <motion.div layoutId="mainTab" className="absolute inset-0 bg-green-500 rounded-xl shadow-md -z-10" />}
              <span className={activeTab === tab ? "text-white" : "text-zinc-500 hover:text-zinc-800"}>{tab === 'impact' ? 'Impact History' : tab}</span>
            </button>
          ))}
        </div>

        <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="w-full">
          
          {activeTab === 'donate' && (
            <div className="space-y-8">
              <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-3xl font-black text-zinc-900 tracking-tight">Log Surplus Food</h2>
                  <p className="text-sm text-zinc-500 font-medium mt-1">Let AI identify your donation instantly.</p>
                </div>
                <div className="flex bg-zinc-100 p-1.5 rounded-xl border border-zinc-200">
                  <button type="button" onClick={(e) => { e.preventDefault(); setInputMode('photo'); }} className={`px-6 py-2.5 text-xs font-black uppercase rounded-lg transition-all ${inputMode === 'photo' ? 'bg-white text-green-600 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}>Photo AI</button>
                  <button type="button" onClick={(e) => { e.preventDefault(); setInputMode('manual'); }} className={`px-6 py-2.5 text-xs font-black uppercase rounded-lg transition-all ${inputMode === 'manual' ? 'bg-white text-green-600 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}>Manual</button>
                </div>
              </div>

              <form onSubmit={handleFormSubmit} className="space-y-8">
                
                {/* 1. FOOD DETAILS */}
                <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm space-y-6">
                  <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-100 pb-3">1. Food Details</h3>
                  
                  {inputMode === 'photo' && (
                    <div className="border-2 border-dashed border-green-200 bg-green-50/30 hover:bg-green-50/60 transition-colors rounded-2xl p-8 text-center relative overflow-hidden group">
                      <input type="file" accept="image/*" multiple ref={fileInputRef} onChange={handlePhotoUpload} className="hidden" />
                      {isAnalyzing ? (
                        <div className="py-10 animate-pulse text-green-700 font-bold text-sm uppercase tracking-widest">AI is analyzing items...</div>
                      ) : imageUrls.length > 0 ? (
                        <div className="space-y-6">
                          <div className="flex gap-4 overflow-x-auto pb-4 custom-scrollbar">
                            {imageUrls.map((url, idx) => (
                              <img key={idx} src={url} alt={`Food ${idx}`} className="h-32 md:h-40 w-auto object-cover rounded-xl shadow-sm border border-green-100 shrink-0" />
                            ))}
                          </div>
                          <button type="button" onClick={() => fileInputRef.current?.click()} className="text-xs font-black text-white bg-green-600 px-6 py-3 rounded-xl shadow-sm hover:bg-green-700 transition-colors uppercase tracking-widest">+ Add More Photos</button>
                        </div>
                      ) : (
                        <div className="py-8 cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                          <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm text-green-500 group-hover:scale-110 transition-transform">
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"></path></svg>
                          </div>
                          <p className="text-base font-black text-zinc-700">Click to Upload Photos</p>
                          <p className="text-xs text-zinc-500 mt-2 font-medium">Select multiple images to combine bulk items</p>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-5 bg-zinc-50 rounded-2xl p-5 md:p-6 border border-zinc-100">
                    {inputMode === 'photo' && (
                      <div className="flex justify-between items-center mb-2">
                        <p className="text-[10px] uppercase font-black text-green-600 tracking-widest">AI Extracted Data (Editable)</p>
                        {dietaryType && (
                          <span className={`text-[10px] uppercase font-black px-3 py-1 rounded-lg shadow-sm border ${dietaryType.includes('Veg') && !dietaryType.includes('Non') ? 'bg-green-100 text-green-700 border-green-200' : dietaryType.includes('Non') ? 'bg-red-100 text-red-700 border-red-200' : 'bg-blue-100 text-blue-700 border-blue-200'}`}>
                            {dietaryType}
                          </span>
                        )}
                      </div>
                    )}
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="text-xs font-bold text-zinc-500 mb-1.5 block">Food Types</label>
                        <input type="text" placeholder="e.g. Rice, Sambar, Burgers" required value={formData.itemName} onChange={(e) => setFormData({...formData, itemName: e.target.value})} className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3.5 font-bold text-zinc-800 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all shadow-sm" />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-zinc-500 mb-1.5 block">Quantity / Weight</label>
                        <input type="text" placeholder="e.g. 10 kg, 50 units" required value={formData.quantity} onChange={(e) => setFormData({...formData, quantity: e.target.value})} className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3.5 font-bold text-zinc-800 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all shadow-sm" />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-zinc-500 mb-1.5 block">Freshness / Shelf Life</label>
                      <input type="text" placeholder="e.g. Edible for 8 hours" required value={freshness} onChange={(e) => setFreshness(e.target.value)} className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3.5 font-bold text-zinc-800 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all shadow-sm" />
                    </div>
                  </div>
                </div>

                {/* 2. LOGISTICS */}
                <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm space-y-6">
                  <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-100 pb-3">2. Logistics & Timing</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div onClick={() => setTransportMethod('need_vehicle')} className={`border-2 rounded-2xl p-5 flex items-center gap-4 cursor-pointer transition-all duration-200 ${transportMethod === 'need_vehicle' ? 'border-green-500 bg-green-50 shadow-md transform scale-[1.02]' : 'border-zinc-200 hover:border-green-300 hover:bg-green-50/30'}`}>
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${transportMethod === 'need_vehicle' ? 'border-green-600 bg-green-600' : 'border-zinc-300'}`}><div className="w-2 h-2 bg-white rounded-full" /></div>
                      <div>
                        <h4 className="font-black text-zinc-900 text-sm">Request Transport</h4>
                        <p className="text-[10px] text-zinc-500 font-bold uppercase mt-1">NGO Handles Logistics</p>
                      </div>
                    </div>
                    <div onClick={() => setTransportMethod('self_transport')} className={`border-2 rounded-2xl p-5 flex items-center gap-4 cursor-pointer transition-all duration-200 ${transportMethod === 'self_transport' ? 'border-green-500 bg-green-50 shadow-md transform scale-[1.02]' : 'border-zinc-200 hover:border-green-300 hover:bg-green-50/30'}`}>
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${transportMethod === 'self_transport' ? 'border-green-600 bg-green-600' : 'border-zinc-300'}`}><div className="w-2 h-2 bg-white rounded-full" /></div>
                      <div>
                        <h4 className="font-black text-zinc-900 text-sm">Self Drop-off</h4>
                        <p className="text-[10px] text-zinc-500 font-bold uppercase mt-1">You transport the food</p>
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-zinc-500 mb-1.5 block">{transportMethod === 'need_vehicle' ? 'Preferred Pickup Date & Time' : 'Preferred Drop-off Date & Time'}</label>
                    <input type="datetime-local" required value={formData.pickupDateTime || ''} onChange={(e) => setFormData({...formData, pickupDateTime: e.target.value})} className="w-full bg-zinc-50 border border-zinc-200 rounded-xl py-4 px-5 font-bold text-zinc-800 focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none transition-all shadow-sm" />
                  </div>
                </div>

                {/* 3. NEW STRATEGY WORKSPACE ROW INTERACTION BLOCK */}
                <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm space-y-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-zinc-100 pb-3 gap-2">
                     <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest">3. Select Destination Hub</h3>
                     {/* ADDED: Dynamic Allocation Strategy Toggle Segment Container */}
                     <div className="flex bg-zinc-100 p-1 rounded-lg border border-zinc-200">
                        <button type="button" onClick={() => { setTargetMode('broadcast'); setSelectedNgoId(null); }} className={`px-4 py-1.5 text-[10px] font-black uppercase rounded-md transition-all ${targetMode === 'broadcast' ? 'bg-white text-green-600 shadow-sm' : 'text-zinc-500'}`}>Broadcast openly</button>
                        <button type="button" onClick={() => setTargetMode('particular')} className={`px-4 py-1.5 text-[10px] font-black uppercase rounded-md transition-all ${targetMode === 'particular' ? 'bg-white text-green-600 shadow-sm' : 'text-zinc-500'}`}>Target Specific Hub</button>
                      </div>
                  </div>
                  
                  <div className="bg-zinc-50 p-5 rounded-2xl border border-zinc-100">
                    <div className="flex bg-zinc-200/50 p-1 rounded-xl mb-4 max-w-xs mx-auto">
                      <button type="button" onClick={() => { setLocationMode('gps'); setCoordinates(null); setAddressQuery(''); }} className={`flex-1 py-1.5 text-xs font-bold rounded-lg ${locationMode === 'gps' ? 'bg-white shadow-sm' : 'text-zinc-500'}`}>GPS</button>
                      <button type="button" onClick={() => { setLocationMode('manual'); setCoordinates(null); setAddressQuery(''); }} className={`flex-1 py-1.5 text-xs font-bold rounded-lg ${locationMode === 'manual' ? 'bg-white shadow-sm' : 'text-zinc-500'}`}>Search</button>
                    </div>

                    {locationMode === 'gps' ? (
                      <button type="button" onClick={fetchLiveLocation} disabled={locationLoading} className="w-full py-4 bg-white border-2 border-dashed border-green-300 text-green-600 rounded-xl font-black text-sm shadow-sm hover:border-green-500 hover:bg-green-50 transition-all">{locationLoading ? 'Resolving Location...' : coordinates ? '✓ Live Coordinates Locked' : 'Detect Live GPS Location'}</button>
                    ) : (
                      <div className="relative">
                        <div className="flex items-center bg-white border border-zinc-200 rounded-xl shadow-sm focus-within:ring-2 focus-within:ring-green-500 focus-within:border-green-500 overflow-hidden transition-all">
                          <div className="pl-4 text-zinc-400">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                          </div>
                          <input type="text" placeholder="Search area (e.g., Vasanth Nagar)..." value={addressQuery} onChange={(e) => { setAddressQuery(e.target.value); setCoordinates(null); }} className="w-full py-4 px-3 font-bold text-zinc-800 outline-none" />
                        </div>
                        {isSearchingAddress && <p className="text-[10px] font-bold text-green-600 mt-2 absolute right-4 top-5 animate-pulse">Searching...</p>}
                        
                        {addressSuggestions.length > 0 && !coordinates && (
                          <ul className="absolute z-50 w-full mt-2 bg-white border border-zinc-200 rounded-xl shadow-2xl max-h-64 overflow-y-auto divide-y divide-zinc-100">
                            {addressSuggestions.map((place, idx) => (
                              <li key={idx} onClick={() => handleSelectSuggestion(place)} className="px-5 py-4 hover:bg-green-50 cursor-pointer transition-colors flex items-start gap-3">
                                <svg className="w-5 h-5 text-green-500 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                                <div>
                                  <p className="text-sm font-bold text-zinc-900">{place.name || place.display_name.split(',')[0]}</p>
                                  <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-1">{place.display_name}</p>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>

                  {coordinates && (
                    <div className="mt-6">
                      {targetMode === 'broadcast' ? (
                        <div className="p-6 bg-green-50 border border-green-200 rounded-2xl text-center shadow-inner">
                          <p className="text-sm font-black text-green-800">🔊 Broadcast Network Mode Active</p>
                          <p className="text-xs text-green-600 font-medium mt-1">This request flags immediately on matching NGO command boards inside your local grid parameters.</p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-4">Available NGOs Nearby</p>
                          <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                            {nearbyNgos.length === 0 ? (
                               <div className="p-8 text-center bg-orange-50 border border-orange-200 rounded-2xl">
                                 <p className="text-sm font-bold text-orange-700">No registered NGOs found near this location.</p>
                               </div>
                            ) : (
                              nearbyNgos.map((ngo) => {
                                  const isSelected = selectedNgoId === ngo.id;
                                  return (
                                    <div key={ngo.id} onClick={() => setSelectedNgoId(ngo.id)} className={`border-2 rounded-2xl p-5 cursor-pointer transition-all duration-200 ${isSelected ? 'border-green-500 bg-green-50/10 shadow-md transform scale-[1.01]' : 'border-zinc-200 hover:border-green-300 hover:bg-zinc-50'}`}>
                                      <div className="flex justify-between items-start">
                                        <div className="flex items-center gap-4">
                                          <div className="w-14 h-14 bg-zinc-100 rounded-2xl overflow-hidden border border-zinc-200 flex items-center justify-center flex-shrink-0 shadow-inner">
                                            {ngo.avatar_url ? (
                                              <img src={ngo.avatar_url} className="w-full h-full object-cover" alt="NGO profile picture" />
                                            ) : (
                                              <span className="text-2xl">🏢</span>
                                            )}
                                          </div>
                                          <div>
                                            <h4 className="font-black text-zinc-900 text-lg leading-none">{ngo.organization_name}</h4>
                                            <p className="text-xs font-medium text-zinc-400 mt-1.5 line-clamp-1">{ngo.manual_address || 'Address Pending'}</p>
                                            <div className="flex flex-wrap items-center gap-2 mt-2">
                                              <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${ngo.isHighUrgency ? 'bg-orange-50 text-orange-700 border-orange-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>{ngo.isHighUrgency ? 'High Priority' : 'Active'}</span>
                                              <span className="text-[10px] font-bold text-zinc-500 bg-white border border-zinc-100 px-2 py-0.5 rounded">📍 {ngo.distance.toFixed(1)} km</span>
                                              {/* ADDED: Daily Baseline serving capacity indicators attached natively to active row view */}
                                              <span className="text-[10px] font-black text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded">👥 Serves {ngo.capacity || '100'} Daily</span>
                                            </div>
                                            
                                            {/* ADDED: NGO Live Urgent Broadcast Overlays inside matching listing arrays */}
                                            {ngo.emergencyBroadcasts?.length > 0 && (
                                              <div className="flex flex-wrap gap-1 mt-2.5">
                                                {ngo.emergencyBroadcasts.map((req: any, index: number) => (
                                                  <span key={index} className="text-[9px] font-black uppercase bg-red-100 border border-red-200 text-red-700 px-2 py-0.5 rounded animate-pulse shadow-sm">
                                                    🚨 Critical Demand: {req.item_name} ({req.quantity})
                                                  </span>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-1 ${isSelected ? 'border-green-600 bg-green-600' : 'border-zinc-300 bg-white'}`}>{isSelected && <div className="w-2 h-2 bg-white rounded-full" />}</div>
                                      </div>
                                      
                                      {isSelected && (
                                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-5 pt-5 border-t border-zinc-200/60 space-y-4">
                                          {ngo.about_description && (
                                            <p className="text-xs font-medium text-zinc-600 bg-zinc-50 border border-zinc-100 p-3.5 rounded-xl italic leading-relaxed">"{ngo.about_description}"</p>
                                          )}
                                          <div className="grid grid-cols-2 gap-4">
                                            <div className="bg-white border border-zinc-200 p-4 rounded-xl shadow-sm"><p className="text-[9px] text-zinc-400 font-black uppercase tracking-widest mb-1">Serving Capacity</p><p className="text-sm font-black text-zinc-800">{ngo.capacity || '100'} People Daily</p></div>
                                            <div className="bg-white border border-zinc-200 p-4 rounded-xl shadow-sm"><p className="text-[9px] text-zinc-400 font-black uppercase tracking-widest mb-1">Status</p><p className="text-sm font-black text-green-600 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Active</p></div>
                                          </div>
                                          <div className="w-full h-40 bg-zinc-200 rounded-xl overflow-hidden border border-zinc-200 shadow-inner">
                                            <iframe width="100%" height="100%" frameBorder="0" scrolling="no" src={`https://www.openstreetmap.org/export/embed.html?bbox=${ngo.longitude-0.02},${ngo.latitude-0.02},${ngo.longitude+0.02},${ngo.latitude+0.02}&layer=mapnik&marker=${ngo.latitude},${ngo.longitude}`} />
                                          </div>
                                        </motion.div>
                                      )}
                                    </div>
                                  );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-4">
                  {/* ADJUSTED: Submit validation dependencies adapt dynamically for both network mode states */}
                  <button type="submit" disabled={isSubmitting || !coordinates || (targetMode === 'particular' && !selectedNgoId)} className="w-full bg-green-600 text-white font-black text-lg py-5 rounded-2xl disabled:opacity-50 transition-all uppercase tracking-widest">
                    {isSubmitting ? 'Securing Donation Node...' : 'Confirm & Secure Donation →'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'impact' && (
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm min-h-[600px]">
               <h2 className="text-3xl font-black text-zinc-900 tracking-tight mb-8">Donation Impact History</h2>
               {historyLoading ? (
                 <p className="text-center py-20 text-zinc-400 font-bold uppercase tracking-wider animate-pulse">Syncing complete ledger registry history...</p>
               ) : donationHistory.length === 0 ? (
                 <p className="text-center py-20 text-zinc-400 font-bold">No donations logged yet.</p>
               ) : (
                 <div className="space-y-6">
                   {donationHistory.map((item) => (
                      <div key={item.id} className="border border-zinc-200 bg-white hover:border-green-300 hover:shadow-lg transition-all duration-300 p-6 md:p-8 rounded-3xl flex flex-col">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h4 className="text-xl font-black text-zinc-900">{item.item_name}</h4>
                            <p className="text-sm font-bold text-green-600 mt-1 bg-green-50 inline-block px-3 py-1 rounded-lg">{item.quantity} • Served ~{item.meals_served || 0} Meals</p>
                          </div>
                          {/* ADJUSTED STATUS CHECK: Displays target claimed vs global delivery logic correctly */}
                          <span className={`text-[10px] font-black uppercase px-4 py-2 rounded-xl border ${item.status === 'claimed' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-orange-50 border-orange-200 text-orange-700'}`}>
                            {item.status}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-zinc-700 mb-2 uppercase tracking-wide">
                          {item.status === 'claimed' ? `Delivered To: ${item.ngo_profiles?.organization_name || 'Assigned Hub'}` : `Routing Type: ${item.target_mode || 'Broadcast'}`}
                        </div>
                        {item.status === 'claimed' && (
                          <div className="mt-4 pt-4 border-t border-zinc-100">
                            <blockquote className="text-sm italic text-zinc-600 mb-4 border-l-4 border-green-500 pl-4 bg-zinc-50 py-2 rounded-r-xl">"{item.ai_thank_you_note}"</blockquote>
                            <button onClick={() => downloadCertificate(item)} className="bg-zinc-900 text-white text-xs font-black uppercase py-3 px-6 rounded-xl hover:bg-black transition-all">Download Certificate</button>
                          </div>
                        )}
                      </div>
                   ))}
                 </div>
               )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="space-y-8">
               <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm flex flex-col md:flex-row items-center gap-8">
                  <div className="w-32 h-32 bg-zinc-100 rounded-full overflow-hidden border-4 border-white shadow-xl flex-shrink-0">
                    {profileData.avatarUrl ? <img src={profileData.avatarUrl} className="w-full h-full object-cover" alt="Profile" /> : <div className="w-full h-full flex items-center justify-center text-4xl">👤</div>}
                  </div>
                  <div className="text-center md:text-left flex-1">
                    <h2 className="text-3xl font-black text-zinc-900 tracking-tight">{profileData.name || 'Donor Hero'}</h2>
                    <p className="text-sm text-zinc-500 font-medium mt-1">{user?.email}</p>
                    <div className="mt-6 inline-block bg-green-50 border border-green-100 px-6 py-4 rounded-2xl">
                      <p className="text-[10px] text-green-600 font-black uppercase tracking-widest">Total Lifetime Impact</p>
                      <p className="text-4xl font-black text-green-700 mt-1">{profileData.totalMeals} <span className="text-lg text-green-600 font-bold">Meals</span></p>
                    </div>
                  </div>
               </div>
               
               <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm">
                 <h4 className="text-sm font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-100 pb-3 mb-6">Honorary Badges</h4>
                 <div className="flex flex-wrap gap-3">
                   {profileData.badges.length === 0 ? <p className="text-xs text-zinc-400 font-bold">Log shipments to secure your first badge.</p> : null}
                   {profileData.badges.map((badge, i) => (
                     <div key={i} className="bg-gradient-to-br from-green-500 to-emerald-700 text-white px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest shadow-md">🛡️ {badge}</div>
                   ))}
                 </div>
               </div>
            </div>
          )}

        </motion.div>
      </div>
    </div>
  );
}