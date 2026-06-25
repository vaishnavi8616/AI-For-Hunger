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
  const [authLoading, setAuthLoading] = useState(true);

  // Authentication Interface States
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authForm, setAuthForm] = useState({ fullName: '', email: '', password: '' });
  const [authError, setAuthError] = useState<string | null>(null);

  // Form State
  const [inputMode, setInputMode] = useState<'photo' | 'manual'>('photo');
  const [formData, setFormData] = useState({ itemName: '', quantity: '', pickupDateTime: '' });
  const [freshness, setFreshness] = useState<string>('');
  const [dietaryType, setDietaryType] = useState<string>(''); 
  
  // Strategy Selector Flags
  const [targetMode, setTargetMode] = useState<'broadcast' | 'particular'>('broadcast');
  
  // Multi-Image Append State
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploadedDbUrls, setUploadedDbUrls] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  const [transportMethod, setTransportMethod] = useState<'need_vehicle' | 'self_transport'>('need_vehicle');
  const [locationMode, setLocationMode] = useState<'gps' | 'manual'>('gps');
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  
  const [addressQuery, setAddressQuery] = useState('');
  const [addressSuggestions, setAddressSuggestions] = useState<any[]>([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  
  // NGO Data Pipelines
  const [nearbyNgos, setNearbyNgos] = useState<any[]>([]);
  const [selectedNgoId, setSelectedNgoId] = useState<string | null>(null);
  const [loadingNgos, setLoadingNgos] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [historyLoading, setHistoryLoading] = useState(false);
  const [donationHistory, setDonationHistory] = useState<any[]>([]);
  const [profileData, setProfileData] = useState({ name: '', email: '', badges: [], totalMeals: 0 });
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const receiptRef = useRef<HTMLDivElement>(null);
  const certificateRef = useRef<HTMLDivElement>(null);
  const [activeCertificateData, setActiveCertificateData] = useState<any>(null);

  useEffect(() => { checkUserSession(); }, []);
  useEffect(() => { if (user && coordinates) processSmartNgoMatching(coordinates.lat, coordinates.lng); }, [coordinates, targetMode, user]);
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
    setAuthLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);
        const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
        setProfileData({
          name: profile?.full_name || user.user_metadata?.full_name || 'Hero Donor',
          email: profile?.email || user.email || '',
          badges: profile?.badges || [],
          totalMeals: profile?.total_meals_donated || 0
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsSubmittingAuth(true);

    try {
      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error("Supabase environment connection string keys are missing or unmapped in your setup parameters.");
      }

      if (authMode === 'signup') {
        const { data: authData, error: signUpError } = await supabase.auth.signUp({
          email: authForm.email,
          password: authForm.password,
          options: { data: { full_name: authForm.fullName } }
        });

        if (signUpError) throw signUpError;

        if (authData?.user) {
          const { error: profileError } = await supabase.from('profiles').insert([{
            id: authData.user.id,
            full_name: authForm.fullName,
            email: authForm.email,
            total_meals_donated: 0,
            badges: []
          }]);
          
          if (profileError) throw profileError;
          
          setUser(authData.user);
          setProfileData({ name: authForm.fullName, email: authForm.email, badges: [], totalMeals: 0 });
        }
      } else {
        const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
          email: authForm.email,
          password: authForm.password
        });

        if (signInError) throw signInError;

        if (authData?.user) {
          setUser(authData.user);
          const { data: profile } = await supabase.from('profiles').select('*').eq('id', authData.user.id).single();
          setProfileData({
            name: profile?.full_name || authData.user.user_metadata?.full_name || 'Hero Donor',
            email: profile?.email || authData.user.email || '',
            badges: profile?.badges || [],
            totalMeals: profile?.total_meals_donated || 0
          });
        }
      }
    } catch (err: any) {
      if (err.message === 'Failed to fetch') {
        setAuthError("Network Rejection: Cannot establish connection layer with remote database project node.");
      } else {
        setAuthError(err.message || 'Authentication sequence failed.');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const processSmartNgoMatching = async (donorLat: number, donorLng: number) => {
    setLoadingNgos(true);
    try {
      const { data: ngos } = await supabase.from('ngo_profiles').select('*');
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
      setAddressSuggestions(data);
    } catch (err) {
      console.error(err);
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
        throw new Error("Please select a specific NGO destination hub.");
      }
      if (!coordinates) throw new Error("Location coordinates configuration incomplete.");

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

      alert(`Donation Secured! You served approx ${impact.mealsServed} meals.`);
      setProfileData(prev => ({ ...prev, totalMeals: newTotalMeals, badges: newBadges }));
      
      setFormData({ itemName: '', quantity: '', pickupDateTime: '' });
      setImageUrls([]); setUploadedDbUrls([]); setFreshness(''); setDietaryType(''); setCoordinates(null); setAddressQuery('');
      setTargetMode('broadcast');
      if (fileInputRef.current) fileInputRef.current.value = ''; 
      setActiveTab('impact');

    } catch (err: any) { alert(err.message); } finally { setIsSubmitting(false); }
  };

  const downloadReceipt = async () => {
    if (!receiptRef.current) return;
    const canvas = await html2canvas(receiptRef.current, { scale: 2, backgroundColor: '#ffffff' });
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, 297);
    pdf.save(`Donation_Receipt_${Date.now()}.pdf`);
  };

  const downloadCertificate = async (item: any) => {
    setActiveCertificateData(item);
    setTimeout(async () => {
      if (!certificateRef.current) return;
      const canvas = await html2canvas(certificateRef.current, { scale: 2, backgroundColor: '#ffffff' });
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 297, 210);
      pdf.save(`Impact_Certificate_${item.item_name}.pdf`);
      setActiveCertificateData(null);
    }, 500);
  };

  const fetchDonationHistory = async () => {
    setHistoryLoading(true);
    try {
      const { data } = await supabase
        .from('donations')
        .select('*, ngo_profiles!donations_accepted_by_ngo_id_fkey(organization_name, manual_address, avatar_url)')
        .eq('donor_id', user?.id)
        .order('created_at', { ascending: false });
      if (data) setDonationHistory(data);
    } catch (err) {
      console.error(err);
    } finally {
      setHistoryLoading(false);
    }
  };

  if (authLoading) {
    return <div className="min-h-screen bg-zinc-50 flex items-center justify-center text-green-600 font-black animate-pulse uppercase tracking-widest text-xs">Loading Security Enclave Network...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-zinc-50 flex flex-col justify-center items-center px-4 font-sans selection:bg-green-100">
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md bg-white border border-zinc-200/80 rounded-[2.5rem] p-8 md:p-10 shadow-sm relative">
          <div className="text-center mb-8">
            <div className="inline-flex p-3 bg-green-50 rounded-2xl text-green-600 mb-4 shadow-inner">
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd"></path></svg>
            </div>
            <h2 className="text-3xl font-black text-zinc-950 tracking-tight">{authMode === 'login' ? 'Welcome Back Hero' : 'Create Donor Account'}</h2>
            <p className="text-xs text-zinc-400 font-bold uppercase tracking-wider mt-1.5">AI For Hunger Supply Network Portal</p>
          </div>

          <AnimatePresence mode="wait">
            {authError && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-5 bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-xs font-semibold leading-relaxed">
                ⚠️ {authError}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'signup' && (
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-400 ml-1">Donor Full Name</label>
                <input type="text" required value={authForm.fullName} onChange={(e) => setAuthForm({ ...authForm, fullName: e.target.value })} placeholder="shyam" className="w-full bg-zinc-50 border border-zinc-200 rounded-xl py-3.5 px-4 font-bold text-sm text-zinc-800 placeholder-zinc-400 outline-none focus:bg-white focus:border-green-500 transition-all shadow-sm" />
              </div>
            )}
            
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-400 ml-1">Gmail / Email Address</label>
              <input type="email" required value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} placeholder="shyam@gmail.com" className="w-full bg-zinc-50 border border-zinc-200 rounded-xl py-3.5 px-4 font-bold text-sm text-zinc-800 placeholder-zinc-400 outline-none focus:bg-white focus:border-green-500 transition-all shadow-sm" />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-400 ml-1">Secure Password</label>
              <input type="password" required value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} placeholder="••••••••" className="w-full bg-zinc-50 border border-zinc-200 rounded-xl py-3.5 px-4 font-bold text-sm text-zinc-800 placeholder-zinc-400 outline-none focus:bg-white focus:border-green-500 transition-all shadow-sm" />
            </div>

            <button type="submit" disabled={isSubmittingAuth} className="w-full bg-green-500 hover:bg-green-600 text-white font-black text-xs uppercase tracking-widest py-4 rounded-xl shadow-md transition-all pt-4 block mt-2">
              {isSubmittingAuth ? 'Processing Network Authentication...' : authMode === 'login' ? 'Sign In →' : 'Register Account Matrix →'}
            </button>

            <div className="text-center pt-3">
              <button type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setAuthError(null); }} className="text-xs font-black text-green-600 hover:text-green-700 tracking-wide uppercase">
                {authMode === 'login' ? 'Need an account? Sign Up Here' : 'Already have an account? Sign In'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 font-sans pb-20 selection:bg-green-100">
      
      {/* EXPLICIT WHITE CONTAINER BACKGROUND AND HEX STYLES TO BYPASS LAB() CANVAS PARSING CRASHES */}
      <div className="absolute top-[-9999px] left-[-9999px]">
        <div ref={receiptRef} style={{ backgroundColor: '#ffffff', color: '#18181b' }} className="w-[210mm] h-[297mm] p-20 font-sans">
          <h1 style={{ color: '#16a34a' }} className="text-4xl font-black mb-2">Donation Receipt</h1>
          <p style={{ color: '#71717a' }} className="text-sm mb-10">AI For Hunger Network • Logistics Record</p>
          <div style={{ borderColor: '#e4e4e7', borderTopWidth: '1px', borderBottomWidth: '1px' }} className="py-8 mb-8 space-y-4">
            <p className="text-xl"><strong>Donor:</strong> {profileData.name || 'Generous Donor'}</p>
            <p className="text-xl"><strong>Item Logged:</strong> {formData.itemName} {dietaryType ? `(${dietaryType})` : ''}</p>
            <p className="text-xl"><strong>Quantity:</strong> {formData.quantity}</p>
            <p className="text-xl"><strong>Logistics Method:</strong> {transportMethod === 'need_vehicle' ? 'NGO Pickup Required' : 'Self Drop-off'}</p>
            <p className="text-xl"><strong>Timing:</strong> {formData.pickupDateTime ? new Date(formData.pickupDateTime).toLocaleString() : 'Not Provided'}</p>
            <p className="text-xl"><strong>Location Context:</strong> {addressQuery || 'GPS Location'}</p>
          </div>
        </div>
        
        <div ref={certificateRef} style={{ backgroundColor: '#ffffff', color: '#18181b', borderColor: '#16a34a', borderWidth: '10px', borderStyle: 'solid' }} className="w-[297mm] h-[210mm] p-16 flex flex-col justify-center items-center text-center font-sans">
          <h1 style={{ color: '#18181b' }} className="text-6xl font-black mb-4 tracking-tighter">Certificate of Impact</h1>
          <h2 style={{ color: '#52525b' }} className="text-3xl font-medium mb-10">Proudly presented to <span style={{ color: '#16a34a', fontWeight: 'bold' }}>{profileData.name || 'Generous Donor'}</span></h2>
          <p style={{ color: '#27272a' }} className="text-2xl mb-8 max-w-4xl mx-auto italic">"{activeCertificateData?.ai_thank_you_note || "Thank you for bridging the gap between waste and hunger."}"</p>
          <div style={{ backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', borderWidth: '1px', borderStyle: 'solid', borderRadius: '1.5rem' }} className="p-8 w-full max-w-2xl flex justify-around items-center">
             <div><p style={{ color: '#16a34a' }} className="text-sm font-bold uppercase tracking-widest">Food Saved</p><p style={{ color: '#18181b' }} className="text-4xl font-black">{activeCertificateData?.item_name || 'N/A'}</p></div>
             <div style={{ backgroundColor: '#bbf7d0', width: '1px', height: '64px' }}></div>
             <div><p style={{ color: '#16a34a' }} className="text-sm font-bold uppercase tracking-widest">Meals Served</p><p style={{ color: '#18181b' }} className="text-4xl font-black">{activeCertificateData?.meals_served || 0}</p></div>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-50 bg-white border-b border-zinc-100 mb-8 shadow-sm">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-green-600 font-black text-xl tracking-tight">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd"></path></svg>
            <span>AI for Hunger</span>
          </div>
          <button onClick={() => supabase.auth.signOut().then(() => setUser(null))} className="text-xs font-bold text-zinc-500 bg-zinc-100 px-4 py-2 rounded-lg hover:bg-zinc-200 transition-colors">Logout</button>
        </div>
      </header>

      <div className="max-w-3xl mx-auto p-4 md:px-8">
        <div className="flex bg-white rounded-2xl shadow-sm border border-zinc-200 p-1.5 mb-8 relative">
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
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"></path></svg>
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
                    <div onClick={() => setTransportMethod('self_transport')} className={`border-2 rounded-2xl p-5 flex items-center gap-4 cursor-pointer transition-all duration-200 ${transportMethod === 'self_transport' ? 'border-green-500 bg-green-50 shadow-md transform scale-[1.02]' : 'border-zinc-200 hover:border-green-300 hover:bg-zinc-50'}`}>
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

                {/* 3. DESTINATION HUB */}
                <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm space-y-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-zinc-100 pb-3 gap-2">
                     <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest">3. Select Destination Hub</h3>
                     <div className="flex bg-zinc-100 p-1 rounded-lg border border-zinc-200">
                        <button type="button" onClick={() => { setTargetMode('broadcast'); setSelectedNgoId(null); }} className={`px-4 py-1.5 text-[10px] font-black uppercase rounded-md transition-all ${targetMode === 'broadcast' ? 'bg-white text-green-600 shadow-sm font-black' : 'text-zinc-500'}`}>Broadcast openly</button>
                        <button type="button" onClick={() => setTargetMode('particular')} className={`px-4 py-1.5 text-[10px] font-black uppercase rounded-md transition-all ${targetMode === 'particular' ? 'bg-white text-green-600 shadow-sm font-black' : 'text-zinc-500'}`}>Target Specific Hub</button>
                      </div>
                  </div>
                  
                  <div className="bg-zinc-50 p-5 rounded-2xl border border-zinc-100">
                    <div className="flex bg-zinc-200 p-1 rounded-xl mb-4 max-w-xs mx-auto">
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
                                              <span className="text-[10px] font-black text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded">👥 Serves {ngo.capacity || '100'} Daily</span>
                                            </div>
                                            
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
                  <button type="submit" disabled={isSubmitting || !coordinates || (targetMode === 'particular' && !selectedNgoId)} className="w-full bg-green-600 text-white font-black text-lg py-5 rounded-2xl disabled:opacity-50 transition-all uppercase tracking-widest">
                    {isSubmitting ? 'Securing Donation Node...' : 'Confirm & Secure Donation →'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* IMPACT HISTORY TAB */}
          {activeTab === 'impact' && (
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm min-h-[600px]">
               <h2 className="text-3xl font-black text-zinc-900 tracking-tight mb-8">Donation Impact History</h2>
               {historyLoading ? (
                 <p className="text-center py-20 text-zinc-400 font-bold uppercase tracking-wider animate-pulse">Syncing complete ledger registry history...</p>
               ) : donationHistory.length === 0 ? (
                 <div className="text-center py-20 bg-zinc-50 border border-dashed rounded-2xl border-zinc-200">
                    <p className="text-zinc-400 font-bold text-sm">No donations logged yet.</p>
                 </div>
               ) : (
                 <div className="space-y-6">
                   {donationHistory.map((item) => (
                      <div key={item.id} className="border border-zinc-200 bg-white p-6 md:p-8 rounded-3xl flex flex-col border-zinc-100 shadow-sm">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h4 className="text-xl font-black text-zinc-900">{item.item_name}</h4>
                            <p className="text-sm font-bold text-green-600 mt-1 bg-green-50 inline-block px-3 py-1 rounded-lg">{item.quantity} • Served ~{item.meals_served || 0} Meals</p>
                          </div>
                          
                          <span className={`text-[10px] font-black uppercase px-4 py-2 rounded-xl border ${item.status === 'claimed' || item.status === 'completed' ? 'bg-green-50 border-green-200 text-green-700 font-black' : 'bg-orange-50 border-orange-200 text-orange-700 font-black'}`}>
                            {item.status === 'claimed' || item.status === 'completed' ? '✓ COMPLETED' : '⏱ PENDING DISPATCH'}
                          </span>
                        </div>
                        
                        <div className="text-sm font-bold text-zinc-700 mb-2 uppercase tracking-wide">
                          {item.status === 'claimed' || item.status === 'completed' ? (
                             <div className="space-y-3">
                               <div className="flex items-center gap-3 bg-zinc-50 border p-3 rounded-xl max-w-md">
                                 <div className="w-10 h-10 rounded-lg bg-zinc-200 overflow-hidden shrink-0 border flex items-center justify-center">
                                    {item.ngo_profiles?.avatar_url ? (
                                      <img src={item.ngo_profiles.avatar_url} className="w-full h-full object-cover" />
                                    ) : (
                                      <span className="text-lg">🏢</span>
                                    )}
                                 </div>
                                 <div>
                                   <p className="text-xs text-zinc-400 font-black tracking-wider uppercase">Secured Destination Hub</p>
                                   <p className="text-sm font-black text-zinc-900 mt-0.5">{item.ngo_profiles?.organization_name || 'Partner Center Hub'}</p>
                                 </div>
                               </div>
                               
                               <div className="grid grid-cols-2 gap-3 max-w-sm">
                                 <div className="bg-zinc-50/60 border p-2.5 rounded-lg text-center"><p className="text-[9px] text-zinc-400 font-black uppercase">Transit Distance</p><p className="text-sm font-black text-zinc-800 mt-0.5">{item.calculated_distance_km || '0.0'} km</p></div>
                                 <div className="bg-zinc-50/60 border p-2.5 rounded-lg text-center"><p className="text-[9px] text-zinc-400 font-black uppercase">Est Travel Time</p><p className="text-sm font-black text-zinc-800 mt-0.5">{item.estimated_travel_time_mins || '0'} mins</p></div>
                               </div>
                             </div>
                          ) : (
                             <span className="text-zinc-400 text-xs font-black tracking-wider bg-zinc-50 border px-3 py-1.5 rounded-lg inline-block">
                               ROUTE STRATEGY: {item.target_mode === 'broadcast' ? '🔊 OPEN NETWORK BROADCAST' : '🔒 PARTICULAR CENTER LOCK'}
                             </span>
                          )}
                        </div>

                        {(item.status === 'claimed' || item.status === 'completed') && (
                          <div className="mt-4 pt-4 border-t border-zinc-100">
                            <blockquote className="text-sm italic text-zinc-600 mb-4 border-l-4 border-green-500 pl-4 bg-zinc-50 py-2 rounded-r-xl">"{item.ai_thank_you_note || "Thank you for bridging the gap between waste and hunger."}"</blockquote>
                            <button onClick={() => downloadCertificate(item)} className="bg-zinc-900 text-white text-xs font-black uppercase tracking-widest py-3 px-6 rounded-xl hover:bg-black transition-all flex items-center gap-2">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                              Download Impact Certificate
                            </button>
                          </div>
                        )}
                      </div>
                   ))}
                 </div>
               )}
            </div>
          )}

          {/* COMPREHENSIVE PROFILE CARD */}
          {activeTab === 'profile' && (
            <div className="space-y-8">
               <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm flex flex-col md:flex-row items-center gap-8">
                  <div className="w-32 h-32 bg-zinc-100 rounded-full overflow-hidden border-4 border-white shadow-xl flex-shrink-0 flex items-center justify-center text-4xl shadow-inner">
                    👤
                  </div>
                  <div className="text-center md:text-left flex-1">
                    <h2 className="text-3xl font-black text-zinc-900 tracking-tight capitalize">{profileData.name}</h2>
                    <p className="text-sm text-zinc-500 font-semibold mt-1">{profileData.email}</p>
                    <div className="mt-6 inline-block bg-green-50 border border-green-100 px-6 py-4 rounded-2xl">
                      <p className="text-[10px] text-green-600 font-black uppercase tracking-widest">Total Lifetime Impact</p>
                      <p className="text-4xl font-black text-green-700 mt-1">{profileData.totalMeals} <span className="text-lg text-green-600 font-bold">Meals</span></p>
                    </div>
                  </div>
               </div>
               
               <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-100 shadow-sm">
                 <h4 className="text-sm font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-100 pb-3 mb-6">Honorary Badges</h4>
                 <div className="flex flex-wrap gap-3">
                   {profileData.badges.length === 0 ? <p className="text-xs text-zinc-400 font-bold">Log surplus configurations to secure your first badge badge.</p> : null}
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