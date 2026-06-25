'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { motion, AnimatePresence } from 'framer-motion';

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

export default function NgoCommandDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'live' | 'urgency' | 'profile'>('live');
  const [ngoUser, setNgoUser] = useState<any>(null);
  const [ngoProfileDetails, setNgoProfileDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Core Data Pipelines
  const [liveDonations, setLiveDonations] = useState<any[]>([]);
  const [claimedDonations, setClaimedDonations] = useState<any[]>([]);
  const [urgencyRequests, setUrgencyRequests] = useState<any[]>([]);
  
  // Logistics Tracker Window States
  const [activeRouteSummary, setActiveRouteSummary] = useState<any>(null);
  const [isProcessingClaim, setIsProcessingClaim] = useState<string | null>(null);
  const [isFinishingRoute, setIsFinishingRoute] = useState(false);

  // Urgency Form State
  const [newRequest, setNewRequest] = useState({ itemName: '', quantityNeeded: '', urgencyLevel: 'High' });
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);

  // Profile Workspace States
  const [profileForm, setProfileForm] = useState({
    organizationName: '',
    capacity: 100,
    aboutDescription: '',
    logoUrl: '',
    avatarUrl: '',
    manualAddress: '',
  });
  
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    checkNgoSession();
  }, []);

  useEffect(() => {
    if (ngoUser) {
      fetchDonations();
      fetchUrgencyRequests();
    }
  }, [ngoUser]);

  const checkNgoSession = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/ngo/login'); return; }
    setNgoUser(user);

    const { data: profile } = await supabase.from('ngo_profiles').select('*').eq('id', user.id).single();
    if (profile) {
      setNgoProfileDetails(profile);
      setProfileForm({
        organizationName: profile.organization_name || '',
        capacity: profile.capacity || 100,
        aboutDescription: profile.about_description || '',
        logoUrl: profile.logo_url || '',
        avatarUrl: profile.avatar_url || '',
        manualAddress: profile.manual_address || '',
      });
    }
    setLoading(false);
  };

  const fetchDonations = async () => {
    try {
      const { data: live, error: liveError } = await supabase
        .from('donations')
        .select('*, profiles(full_name)')
        .eq('status', 'pending')
        .or(`assigned_ngo_id.eq.${ngoUser.id},target_mode.eq.broadcast`);

      if (liveError) throw liveError;

      const { data: claimed, error: claimedError } = await supabase
        .from('donations')
        .select('*, profiles(full_name)')
        .eq('accepted_by_ngo_id', ngoUser.id);

      if (claimedError) throw claimedError;

      const unacceptedLive = live ? live.filter((item: any) => !item.accepted_by_ngo_id) : [];

      setLiveDonations(unacceptedLive);
      if (claimed) setClaimedDonations(claimed);
    } catch (err) {
      console.error("Pipeline Sync Error:", err);
    }
  };

  const fetchUrgencyRequests = async () => {
    const { data } = await supabase
      .from('food_requests')
      .select('*')
      .eq('ngo_id', ngoUser.id)
      .order('created_at', { ascending: false });
    if (data) setUrgencyRequests(data);
  };

  const handleAcceptDonation = async (item: any) => {
    setIsProcessingClaim(item.id);
    try {
      if (!ngoProfileDetails || !ngoProfileDetails.latitude || !ngoProfileDetails.longitude) {
        throw new Error("Please complete your Hub profile coordinates to activate route calculations.");
      }

      const distanceKm = parseFloat(calculateDistance(item.latitude, item.longitude, ngoProfileDetails.latitude, ngoProfileDetails.longitude).toFixed(1));
      const estimatedMins = Math.round((distanceKm / 24) * 60) + 6; 

      const { error } = await supabase
        .from('donations')
        .update({ 
           status: 'claimed', 
           accepted_by_ngo_id: ngoUser.id,
           calculated_distance_km: distanceKm,
           estimated_travel_time_mins: estimatedMins
        })
        .eq('id', item.id);

      if (error) throw error;

      // Hydrated dynamic metadata vectors to attach donor context attributes to overlay sheet views
      setActiveRouteSummary({
        id: item.id,
        itemName: item.item_name,
        quantity: item.quantity,
        locationText: item.location_text,
        distance: distanceKm,
        duration: estimatedMins,
        donorLat: item.latitude,
        donorLng: item.longitude,
        ngoLat: ngoProfileDetails.latitude,
        ngoLng: ngoProfileDetails.longitude,
        freshnessStatus: item.freshness_status || 'Not Specified',
        donorName: item.profiles?.full_name || 'Anonymous Donor'
      });

      fetchDonations(); 
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsProcessingClaim(null);
    }
  };

  const handleMarkRouteAsCompleted = async () => {
    if (!activeRouteSummary) return;
    setIsFinishingRoute(true);
    try {
      const { error } = await supabase
        .from('donations')
        .update({ status: 'claimed' }) 
        .eq('id', activeRouteSummary.id);

      if (error) throw error;

      alert('Logistics pipeline node marked as successfully Completed!');
      setActiveRouteSummary(null);
      fetchDonations();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsFinishingRoute(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'logo' | 'avatar') => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (type === 'logo') setIsUploadingLogo(true);
    if (type === 'avatar') setIsUploadingAvatar(true);

    const fallbackLocalUrl = URL.createObjectURL(file);
    setProfileForm(prev => ({ ...prev, [type === 'logo' ? 'logoUrl' : 'avatarUrl']: fallbackLocalUrl }));

    try {
      const fileExt = file.name.split('.').pop();
      const uniqueFileName = `${ngoUser.id}_${type}_${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('donations')
        .upload(uniqueFileName, file, { cacheControl: '3600', upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('donations').getPublicUrl(uniqueFileName);
      
      const { error: dbUpdateError } = await supabase
        .from('ngo_profiles')
        .update({ [type === 'logo' ? 'logo_url' : 'avatar_url']: publicUrl })
        .eq('id', ngoUser.id);

      if (dbUpdateError) throw dbUpdateError;

      setProfileForm(prev => ({ ...prev, [type === 'logo' ? 'logoUrl' : 'avatarUrl']: publicUrl }));
      alert(`${type === 'logo' ? 'Banner' : 'Profile picture'} synchronized and saved successfully.`);
    } catch (error: any) {
      alert(`Upload Notice: ${error.message}`);
    } finally {
      setIsUploadingLogo(false);
      setIsUploadingAvatar(false);
    }
  };

  const handleCreateUrgencyRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingRequest(true);
    try {
      const { error } = await supabase.from('food_requests').insert([{
        ngo_id: ngoUser.id,
        item_name: newRequest.itemName,
        quantity: newRequest.quantityNeeded,
        urgency: newRequest.urgencyLevel,
        created_at: new Date().toISOString()
      }]);
      if (error) throw error;
      alert('Emergency request broadcast active across all donor network map layers.');
      setNewRequest({ itemName: '', quantityNeeded: '', urgencyLevel: 'High' });
      fetchUrgencyRequests();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      const { error } = await supabase.from('ngo_profiles').update({
        organization_name: profileForm.organizationName,
        capacity: profileForm.capacity,
        about_description: profileForm.aboutDescription,
        logo_url: profileForm.logoUrl,
        avatar_url: profileForm.avatarUrl
      }).eq('id', ngoUser.id);
      if (error) throw error;
      alert('NGO Central Registry Synced Successfully.');
      checkNgoSession(); 
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSavingProfile(false);
    }
  };

  if (loading) return <div className="min-h-screen bg-zinc-50 flex items-center justify-center text-green-600 font-black animate-pulse">CONNECTING HUB SYSTEM ENGINE...</div>;

  return (
    <div className="min-h-screen bg-zinc-50 font-sans pb-20 selection:bg-green-100 relative">
      
      {/* Interactive Logistics Modal Tracker Window */}
      <AnimatePresence>
        {activeRouteSummary && (
          <div className="fixed inset-0 bg-zinc-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="bg-white rounded-[2rem] w-full max-w-2xl overflow-hidden shadow-2xl border border-zinc-100 flex flex-col">
              <div className="p-6 bg-zinc-900 text-white flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-black tracking-tight">Active Logistics Tracker</h3>
                  <p className="text-xs text-zinc-400 font-bold uppercase tracking-wider mt-0.5">Enroute Proximity Matrix Open</p>
                </div>
                <button onClick={() => setActiveRouteSummary(null)} className="bg-zinc-800 hover:bg-zinc-700 p-2 rounded-xl text-zinc-400 hover:text-white transition-colors">✕</button>
              </div>
              
              <div className="p-6 space-y-6 flex-1 overflow-y-auto">
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-zinc-50 border border-zinc-100 p-4 rounded-2xl text-center shadow-sm">
                    <p className="text-[10px] text-zinc-400 font-black uppercase tracking-wider">Total Proximity</p>
                    <p className="text-2xl font-black text-green-600 mt-1">{activeRouteSummary.distance} km</p>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-100 p-4 rounded-2xl text-center shadow-sm">
                    <p className="text-[10px] text-zinc-400 font-black uppercase tracking-wider">Est Transit time</p>
                    <p className="text-2xl font-black text-green-600 mt-1">{activeRouteSummary.duration} mins</p>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-100 p-4 rounded-2xl text-center shadow-sm">
                    <p className="text-[10px] text-zinc-400 font-black uppercase tracking-wider">Current Status</p>
                    <p className="text-xs font-black text-orange-600 bg-orange-50 border border-orange-200 py-1 rounded-lg mt-2 uppercase tracking-widest animate-pulse">In-Transit</p>
                  </div>
                </div>

                <div className="border border-zinc-100 p-5 rounded-xl bg-zinc-50/50 space-y-2.5 shadow-inner text-sm font-bold text-zinc-800">
                  {/* INJECTED: Donor explicit identification context mapped directly to the overlay sheet HUD */}
                  <p className="text-sm font-bold text-zinc-800 flex items-center gap-1">👤 Donor Hero: <span className="font-black text-zinc-900">{activeRouteSummary.donorName}</span></p>
                  <p>📦 Cargo Content: <span className="font-black text-zinc-900 capitalize">{activeRouteSummary.itemName} ({activeRouteSummary.quantity})</span></p>
                  <p className="flex items-center gap-1.5">
                    ⏱️ Freshness Validity: 
                    <span className="font-black text-orange-700 bg-orange-100/80 border border-orange-200/60 px-2.5 py-0.5 rounded-lg text-xs ml-1">
                      {activeRouteSummary.freshnessStatus}
                    </span>
                  </p>
                  <p className="text-xs font-medium text-zinc-400">📍 Origin Target: {activeRouteSummary.locationText}</p>
                </div>

                <div className="w-full h-72 bg-zinc-100 rounded-2xl overflow-hidden border shadow-inner relative">
                  <iframe 
                    width="100%" 
                    height="100%" 
                    frameBorder="0"
                    title="Real-World Street Route Map"
                    srcDoc={`
                      <!DOCTYPE html>
                      <html>
                      <head>
                        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
                        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
                        <style>
                          html, body, #map { margin:0; padding:0; width:100%; height:100%; background:#f4f4f5; }
                        </style>
                      </head>
                      <body>
                        <div id="map"></div>
                        <script>
                          const map = L.map('map', { zoomControl: false });
                          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
                          
                          const start = [${activeRouteSummary.donorLat}, ${activeRouteSummary.donorLng}];
                          const end = [${activeRouteSummary.ngoLat}, ${activeRouteSummary.ngoLng}];
                          
                          L.circleMarker(start, {color:'#16a34a', radius:8, fillOpacity:0.9}).addTo(map);
                          L.circleMarker(end, {color:'#2563eb', radius:8, fillOpacity:0.9}).addTo(map);
                          
                          const osrmUrl = 'https://router.project-osrm.org/route/v1/driving/' + start[1] + ',' + start[0] + ';' + end[1] + ',' + end[0] + '?overview=full&geometries=geojson';
                          
                          fetch(osrmUrl)
                            .then(response => response.json())
                            .then(data => {
                              if (data.routes && data.routes.length > 0) {
                                const coordinates = data.routes[0].geometry.coordinates.map(coord => [coord[1], coord[0]]);
                                const realRoute = L.polyline(coordinates, {
                                  color: '#16a34a',
                                  weight: 5,
                                  lineCap: 'round',
                                  lineJoin: 'round'
                                }).addTo(map);
                                map.fitBounds(realRoute.getBounds(), { padding: [30, 30] });
                              } else {
                                const fallbackLine = L.polyline([start, end], {color: '#ef4444', weight: 4, dashArray: '5, 10'}).addTo(map);
                                map.fitBounds(fallbackLine.getBounds(), { padding: [30, 30] });
                              }
                            })
                            .catch(() => {
                              const fallbackLine = L.polyline([start, end], {color: '#ef4444', weight: 4, dashArray: '5, 10'}).addTo(map);
                              map.fitBounds(fallbackLine.getBounds(), { padding: [30, 30] });
                            });
                        </script>
                      </body>
                      </html>
                    `} 
                  />
                  <div className="absolute bottom-3 left-3 bg-zinc-950/90 backdrop-blur-sm text-[10px] text-white px-3 py-2 rounded-xl font-black uppercase tracking-widest space-y-1 shadow-md border border-zinc-800">
                    <p className="text-green-400 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green-500" /> Donor Hub Origin</p>
                    <p className="text-blue-400 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Your Center Station</p>
                  </div>
                </div>
              </div>
              
              <div className="p-4 bg-zinc-50 border-t flex justify-between items-center gap-3">
                <button type="button" onClick={() => setActiveRouteSummary(null)} className="text-xs font-bold text-zinc-500 hover:text-zinc-800 uppercase tracking-wider bg-white border px-5 py-3.5 rounded-xl transition-colors">Track Later</button>
                <button type="button" onClick={handleMarkRouteAsCompleted} disabled={isFinishingRoute} className="bg-green-600 text-white font-black text-xs uppercase tracking-widest py-3.5 px-6 rounded-xl hover:bg-green-700 transition-colors shadow-sm disabled:opacity-50">
                  {isFinishingRoute ? 'SYNCHRONIZING LEDGER...' : '✓ Complete Shipment & Verify Drop-off'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <header className="bg-zinc-900 shadow-md text-white sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <span className="font-black text-xs tracking-widest uppercase text-zinc-100">NGO Command Center</span>
          <button onClick={() => supabase.auth.signOut().then(() => router.push('/'))} className="text-xs font-black tracking-wider uppercase border border-zinc-700 bg-zinc-800 px-4 py-2 rounded-xl hover:bg-zinc-700 transition-colors">LOGOUT SYSTEM</button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto p-4 md:p-8 space-y-8">
        <div className="bg-white rounded-3xl p-6 border border-zinc-200 shadow-sm flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-zinc-100 rounded-2xl overflow-hidden border flex items-center justify-center flex-shrink-0 shadow-inner">
              {profileForm.avatarUrl ? <img src={profileForm.avatarUrl} className="w-full h-full object-cover" /> : <span>🏢</span>}
            </div>
            <div>
              <h1 className="text-2xl font-black text-zinc-950 tracking-tight capitalize">{profileForm.organizationName || 'Hub Command'}</h1>
              <p className="text-xs text-zinc-400 font-bold uppercase tracking-wider mt-0.5">Serving Threshold: <span className="text-zinc-700 font-bold">{profileForm.capacity} daily</span></p>
            </div>
          </div>
          <span className="text-[10px] font-black bg-green-50 border border-green-200 text-green-700 px-3 py-1.5 rounded-xl">CONNECTED</span>
        </div>

        <div className="flex bg-white rounded-2xl shadow-sm border border-zinc-200 p-1.5 relative">
          {(['live', 'urgency', 'profile'] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className="relative flex-1 py-3 text-sm font-black uppercase tracking-wider z-10 transition-colors">
              {activeTab === tab && <motion.div layoutId="ngoTab" className="absolute inset-0 bg-zinc-900 rounded-xl shadow-md -z-10" />}
              <span className={activeTab === tab ? "text-white" : "text-zinc-400"}>
                {tab === 'live' ? `Pipeline Allocation (${liveDonations.length})` : tab === 'urgency' ? 'Urgency Control' : 'Hub Profile'}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-6">
          {activeTab === 'live' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-200 shadow-sm">
                <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest border-b pb-3 mb-6">Pipeline Assignments</h3>
                {liveDonations.length === 0 ? (
                  <p className="text-center text-sm font-bold text-zinc-400 py-10">No pending networks found on current regional array configuration.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {liveDonations.map((item) => (
                      <div key={item.id} className="border rounded-2xl p-5 bg-white flex flex-col justify-between hover:border-green-500 hover:shadow-md transition-all">
                        <div>
                          <div className="flex justify-between items-start">
                            <h4 className="text-lg font-black text-zinc-900 capitalize">{item.item_name}</h4>
                            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded border ${item.target_mode === 'broadcast' ? 'bg-blue-50 border-blue-200 text-blue-700 animate-pulse' : 'bg-purple-50 border-purple-200 text-purple-700'}`}>
                              {item.target_mode === 'broadcast' ? '🔊 NETWORK BROADCAST' : '🔒 TARGETED TO YOU'}
                            </span>
                          </div>
                          <p className="text-sm font-extrabold text-green-600 mt-1">{item.quantity}</p>
                          
                          {/* INJECTED: Donor tracking contextual parameters mapped elegantly onto core allocations layout cards */}
                          <p className="text-xs text-zinc-600 font-bold mt-3 flex items-center gap-1">👤 Donor: <span className="text-zinc-900 font-black">{item.profiles?.full_name || 'Anonymous Donor'}</span></p>
                          
                          <p className="text-xs text-zinc-500 mt-2 font-medium">⏱ Timing Window: {item.pickup_timing}</p>
                          <p className="text-xs text-zinc-400 mt-1 font-bold line-clamp-1">📍 Origin: {item.location_text}</p>
                        </div>
                        <button onClick={() => handleAcceptDonation(item)} disabled={isProcessingClaim === item.id} className="w-full bg-green-600 text-white font-black py-3.5 rounded-xl mt-5 hover:bg-green-700 text-xs tracking-widest uppercase transition-all shadow-sm disabled:opacity-50">
                          {isProcessingClaim === item.id ? 'LOCKING ROUTE...' : 'Claim & Lock Route'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-200 shadow-sm">
                <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest border-b pb-3 mb-6">Your Claimed Logistics Routes</h3>
                {claimedDonations.length === 0 ? (
                  <p className="text-xs font-black text-zinc-300 text-center py-4 uppercase tracking-wider">No active claimed shipments currently active.</p>
                ) : (
                  <div className="space-y-3">
                    {claimedDonations.map((item) => (
                      <div key={item.id} className="flex justify-between items-center border border-zinc-100 bg-zinc-50/50 p-5 rounded-2xl border-l-4 border-l-green-500 shadow-sm">
                        <div>
                          <p className="font-bold text-zinc-900 text-base capitalize">{item.item_name} <span className="text-zinc-500 text-xs font-medium">({item.quantity})</span></p>
                          
                          {/* INJECTED: Added Donor tracking validation text context to historical log arrays as well */}
                          <p className="text-xs text-zinc-600 font-bold mt-0.5">By Donor: <span className="text-zinc-900">{item.profiles?.full_name || 'Anonymous Donor'}</span></p>
                          
                          <p className="text-xs font-semibold text-zinc-400 mt-1 uppercase tracking-wider">📍 Destination Distance: <span className="text-zinc-700 font-black">{item.calculated_distance_km || '0.0'} km ({item.estimated_travel_time_mins || '0'} mins)</span></p>
                          <p className="text-xs font-medium text-zinc-500 mt-0.5 line-clamp-1">Address: {item.location_text}</p>
                        </div>
                        <span className={`text-[10px] font-black tracking-widest uppercase border px-3 py-1.5 rounded-xl ${item.status === 'claimed' ? 'bg-orange-50 text-orange-700 border-orange-200 animate-pulse' : 'bg-green-100 text-green-800 border-green-200'}`}>
                          {item.status === 'claimed' ? '⚡ DISPATCHED' : '✓ DELIVERED'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'urgency' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white rounded-3xl p-6 border border-zinc-200 shadow-sm md:col-span-1 h-fit">
                <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest border-b pb-3 mb-4">Broadcast Urgency center</h3>
                <form onSubmit={handleCreateUrgencyRequest} className="space-y-4">
                  <input type="text" placeholder="Resource Needed" required value={newRequest.itemName} onChange={(e) => setNewRequest({...newRequest, itemName: e.target.value})} className="w-full border border-zinc-200 p-3 rounded-xl font-bold text-sm outline-none focus:border-green-500 animate-none" />
                  <input type="text" placeholder="Volume Metric" required value={newRequest.quantityNeeded} onChange={(e) => setNewRequest({...newRequest, quantityNeeded: e.target.value})} className="w-full border border-zinc-200 p-3 rounded-xl font-bold text-sm outline-none focus:border-green-500 animate-none" />
                  <select value={newRequest.urgencyLevel} onChange={(e) => setNewRequest({...newRequest, urgencyLevel: e.target.value})} className="w-full border border-zinc-200 p-3 rounded-xl font-black text-sm outline-none bg-white focus:border-green-500">
                    <option value="High">🚨 High Priority</option>
                    <option value="Normal">⚡ Normal Priority</option>
                  </select>
                  <button type="submit" disabled={isSubmittingRequest} className="w-full bg-zinc-900 text-white font-black text-xs uppercase tracking-widest py-3.5 rounded-xl hover:bg-black transition-colors">Broadcast Demand</button>
                </form>
              </div>

              <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-200 shadow-sm md:col-span-2">
                <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest border-b pb-3 mb-6">Active Signals</h3>
                {urgencyRequests.length === 0 ? (
                  <p className="text-xs font-bold text-zinc-300 uppercase text-center py-10">No live emergency broadcast signals active.</p>
                ) : (
                  <div className="space-y-3">
                    {urgencyRequests.map((req) => (
                      <div key={req.id} className="border border-zinc-100 bg-zinc-50/40 p-4 rounded-xl flex justify-between items-center">
                        <div>
                          <h4 className="font-bold text-zinc-900 capitalize">{req.item_name}</h4>
                          <p className="text-xs text-zinc-400 font-bold mt-0.5">Volume Metric: <span className="text-zinc-700 font-black">{req.quantity}</span></p>
                        </div>
                        <span className={`text-[9px] font-black uppercase px-2 py-1 rounded border ${req.urgency?.toLowerCase() === 'high' ? 'bg-red-50 border-red-200 text-red-700 animate-pulse' : 'bg-blue-50 border-blue-200 text-blue-700'}`}>{req.urgency}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-zinc-200 shadow-sm max-w-2xl mx-auto space-y-6">
              <h3 className="text-sm font-black text-zinc-400 uppercase tracking-widest border-b pb-3 mb-4">Hub Identity Profile</h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-zinc-50 border p-6 rounded-2xl">
                <div className="text-center space-y-2">
                  <span className="text-xs font-black text-zinc-400 uppercase tracking-widest block">Profile Photo</span>
                  <input type="file" accept="image/*" ref={avatarInputRef} className="hidden" onChange={(e) => handleImageUpload(e, 'avatar')} />
                  <div onClick={() => avatarInputRef.current?.click()} className="w-20 h-20 bg-white mx-auto border border-dashed rounded-full overflow-hidden flex items-center justify-center cursor-pointer relative shadow-sm group">
                    {isUploadingAvatar ? <span className="animate-spin text-green-500">...</span> : profileForm.avatarUrl ? <img src={profileForm.avatarUrl} className="w-full h-full object-cover" /> : <span>👤</span>}
                  </div>
                  <button type="button" onClick={() => avatarInputRef.current?.click()} className="text-[10px] font-black uppercase tracking-widest text-green-600 underline block mx-auto pt-1">Upload Photo</button>
                </div>

                <div className="text-center space-y-2">
                  <span className="text-xs font-black text-zinc-400 uppercase tracking-widest block">Hub Logistics Banner</span>
                  <input type="file" accept="image/*" ref={logoInputRef} className="hidden" onChange={(e) => handleImageUpload(e, 'logo')} />
                  <div onClick={() => logoInputRef.current?.click()} className="w-full h-24 bg-white border border-dashed rounded-xl overflow-hidden flex items-center justify-center cursor-pointer relative shadow-sm group">
                    {isUploadingLogo ? <span className="animate-spin text-green-500">...</span> : profileForm.logoUrl ? <img src={profileForm.logoUrl} className="w-full h-full object-cover" /> : <span>🖼️</span>}
                  </div>
                  <button type="button" onClick={() => logoInputRef.current?.click()} className="text-[10px] font-black uppercase tracking-widest text-green-600 underline block mx-auto pt-1">Upload Banner</button>
                </div>
              </div>

              <form onSubmit={handleProfileSave} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-zinc-400 mb-1 block ml-1">Organization Name</label>
                    <input type="text" required value={profileForm.organizationName} onChange={(e) => setProfileForm({...profileForm, organizationName: e.target.value})} className="w-full border border-zinc-200 p-3.5 rounded-xl font-bold focus:border-green-500 outline-none" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-zinc-400 mb-1 block ml-1">Daily serving capacity</label>
                    <input type="number" required value={profileForm.capacity} onChange={(e) => setProfileForm({...profileForm, capacity: parseInt(e.target.value) || 0})} className="w-full border border-zinc-200 p-3.5 rounded-xl font-bold focus:border-green-500 outline-none" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-zinc-400 mb-1 block ml-1"> Mission Bio Statement</label>
                  <textarea rows={3} placeholder="Describe your focus..." value={profileForm.aboutDescription} onChange={(e) => setProfileForm({...profileForm, aboutDescription: e.target.value})} className="w-full border border-zinc-200 p-3 rounded-xl font-medium outline-none focus:border-green-500" />
                </div>
                <button type="submit" disabled={isSavingProfile || isUploadingAvatar || isUploadingLogo} className="w-full bg-zinc-900 text-white font-black text-xs uppercase tracking-widest py-4 rounded-xl hover:bg-black transition-all shadow-sm">Commit Changes</button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}