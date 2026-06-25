'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { motion, AnimatePresence } from 'framer-motion';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function NgoRegister() {
  const router = useRouter();
  
  // Form State Vectors
  const [organizationName, setOrganizationName] = useState('');
  const [capacity, setCapacity] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Headquarters Logistics State Vectors
  const [locationMode, setLocationMode] = useState<'gps' | 'manual'>('manual');
  const [addressQuery, setAddressQuery] = useState('');
  const [addressSuggestions, setAddressSuggestions] = useState<any[]>([]);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  // Dynamic OpenStreetMap suggestion tracking lookup loop
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (addressQuery.length > 3 && locationMode === 'manual' && !coordinates) {
        fetchAddressSuggestions(addressQuery);
      }
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [addressQuery, locationMode, coordinates]);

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

  const fetchLiveGPSLocation = (e: React.MouseEvent) => {
    e.preventDefault();
    setLocationLoading(true);
    setErrorMessage(null);
    
    if (!navigator.geolocation) {
      setErrorMessage("Geolocation is not supported by your browser directory array.");
      setLocationLoading(false);
      return;
    }
    
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoordinates({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setAddressQuery("Live GPS Headquarters Coordinates Locked");
        setLocationLoading(false);
      },
      (err) => {
        setErrorMessage(`GPS Lock Failed: ${err.message}. Shifting to manual search mapping mode.`);
        setLocationMode('manual');
        setLocationLoading(false);
      }
    );
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error("Supabase context keys missing or unmapped in your environment runtime variables.");
      }
      if (!coordinates) {
        throw new Error("Please lock your Headquarters location coordinates using either GPS or search selection keys.");
      }

      // 1. Create client authentication node entry
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (authError) throw authError;

      if (authData?.user) {
        // 2. Initialize a detailed record row inside ngo_profiles table structure using your form metrics
        const { error: profileError } = await supabase
          .from('ngo_profiles')
          .insert([{
            id: authData.user.id,
            organization_name: organizationName,
            capacity: parseInt(capacity) || 100,
            about_description: '',
            manual_address: addressQuery,
            latitude: coordinates.lat,
            longitude: coordinates.lng
          }]);

        if (profileError) throw profileError;

        alert('Registration Complete! Hub profile synced successfully.');
        router.push('/ngo/dashboard');
      }
    } catch (err: any) {
      console.error(err);
      if (err.message === 'Failed to fetch') {
        setErrorMessage("Network Rejection: Connection block hit. Verify your variable parameters or project server settings.");
      } else {
        setErrorMessage(err.message || "An unexpected validation roadblock was hit. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-100 flex flex-col justify-center items-center py-12 px-4 font-sans selection:bg-green-100">
      <motion.div 
        initial={{ opacity: 0, y: 15 }} 
        animate={{ opacity: 1, y: 0 }} 
        className="w-full max-w-xl bg-white rounded-[2.5rem] p-8 md:p-10 shadow-sm border border-zinc-200/60"
      >
        <div className="text-center mb-8">
          <div className="inline-flex p-3 bg-green-50 rounded-2xl text-green-600 mb-4 shadow-inner">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h2 className="text-3xl font-black text-zinc-900 tracking-tight">NGO Onboarding.</h2>
          <p className="text-sm text-zinc-500 font-medium mt-1">Register your organization to join the supply network.</p>
        </div>

        <AnimatePresence mode="wait">
          {errorMessage && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-6 bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-xs font-semibold leading-relaxed">
              ⚠️ {errorMessage}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleRegister} className="space-y-6">
          
          {/* ROW 1: NAME & CAPACITY */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-400 ml-1">Organization Name</label>
              <input 
                type="text" 
                required 
                value={organizationName} 
                onChange={(e) => { setOrganizationName(e.target.value); setErrorMessage(null); }}
                placeholder="e.g. Hope Foundation" 
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl py-3.5 px-4 font-bold text-sm text-zinc-800 placeholder-zinc-400 outline-none focus:bg-white focus:border-green-500 transition-all shadow-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-zinc-400 ml-1">Capacity</label>
              <input 
                type="text" 
                required 
                value={capacity} 
                onChange={(e) => { setCapacity(e.target.value); setErrorMessage(null); }}
                placeholder="People / Day" 
                className="w-full bg-zinc-50 border border-zinc-200 rounded-xl py-3.5 px-4 font-bold text-sm text-zinc-800 placeholder-zinc-400 outline-none focus:bg-white focus:border-green-500 transition-all shadow-sm"
              />
            </div>
          </div>

          {/* ROW 2: EMAIL ADDRESS */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-400 ml-1">Official Email Address</label>
            <input 
              type="email" 
              required 
              autoComplete="email"
              value={email} 
              onChange={(e) => { setEmail(e.target.value); setErrorMessage(null); }}
              placeholder="contact@organization.org" 
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl py-3.5 px-4 font-bold text-sm text-zinc-800 placeholder-zinc-400 outline-none focus:bg-white focus:border-green-500 transition-all shadow-sm"
            />
          </div>

          {/* ROW 3: HEADQUARTERS LOCATION CONSOLE MODULE */}
          <div className="border border-zinc-200 rounded-2xl p-5 space-y-4 shadow-sm bg-white">
            <div className="flex justify-between items-center">
              <span className="text-xs font-black text-zinc-800 uppercase tracking-wider ml-1">Headquarters Location</span>
              <div className="flex bg-zinc-100 p-1 rounded-lg border border-zinc-200/60">
                <button type="button" onClick={(e) => { setLocationMode('gps'); fetchLiveGPSLocation(e); }} className={`px-3 py-1 text-[10px] font-black uppercase rounded-md transition-all ${locationMode === 'gps' ? 'bg-white text-green-600 shadow-sm' : 'text-zinc-500'}`}>
                  {locationLoading ? 'Locating...' : 'Live GPS'}
                </button>
                <button type="button" onClick={() => { setLocationMode('manual'); setCoordinates(null); setAddressQuery(''); }} className={`px-3 py-1 text-[10px] font-black uppercase rounded-md transition-all ${locationMode === 'manual' ? 'bg-white text-green-600 shadow-sm' : 'text-zinc-500'}`}>
                  Search
                </button>
              </div>
            </div>

            <div className="relative">
              <div className="flex items-center bg-zinc-50 border border-zinc-200 rounded-xl shadow-sm focus-within:bg-white focus-within:border-green-500 overflow-hidden transition-all">
                <div className="pl-4 text-zinc-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                </div>
                <input 
                  type="text" 
                  disabled={locationMode === 'gps'}
                  placeholder="Search area or building..." 
                  value={addressQuery} 
                  onChange={(e) => { setAddressQuery(e.target.value); setCoordinates(null); setErrorMessage(null); }}
                  className="w-full py-3.5 px-3 bg-transparent font-bold text-sm text-zinc-800 outline-none disabled:text-zinc-400" 
                />
              </div>
              {isSearchingAddress && <p className="text-[10px] font-bold text-green-600 mt-1 absolute right-4 top-4 animate-pulse">Querying maps...</p>}

              {addressSuggestions.length > 0 && !coordinates && (
                <ul className="absolute z-50 w-full mt-2 bg-white border border-zinc-200 rounded-xl shadow-xl max-h-48 overflow-y-auto divide-y divide-zinc-100">
                  {addressSuggestions.map((place, idx) => (
                    <li key={idx} onClick={() => handleSelectSuggestion(place)} className="px-4 py-3 hover:bg-green-50 cursor-pointer transition-colors text-xs font-bold text-zinc-700">
                      {place.display_name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {coordinates && <p className="text-[10px] font-black text-green-600 bg-green-50/60 border border-green-200/50 px-3 py-1.5 rounded-lg inline-block">✓ Matrix Mapping Parameters Secured ({coordinates.lat.toFixed(4)}, {coordinates.lng.toFixed(4)})</p>}
          </div>

          {/* ROW 4: SECURE PASSWORD */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-400 ml-1">Secure Password</label>
            <input 
              type="password" 
              required 
              autoComplete="new-password"
              value={password} 
              onChange={(e) => { setPassword(e.target.value); setErrorMessage(null); }}
              placeholder="••••••••" 
              className="w-full bg-zinc-50 border border-zinc-200 rounded-xl py-3.5 px-4 font-bold text-sm text-zinc-800 placeholder-zinc-400 outline-none focus:bg-white focus:border-green-500 transition-all shadow-sm"
            />
          </div>

          {/* ACTION BUTTON SUBMIT */}
          <div className="pt-2">
            <button 
              type="submit" 
              disabled={isSubmitting || locationLoading} 
              className="w-full bg-green-400 hover:bg-green-500 text-white font-black text-sm uppercase tracking-widest py-4 rounded-xl shadow-md transition-all disabled:opacity-50"
            >
              {isSubmitting ? 'Registering Institution...' : 'Register Institution →'}
            </button>
          </div>
          
          <div className="text-center pt-2">
            <button 
              type="button" 
              onClick={() => router.push('/ngo/login')} 
              className="text-xs font-black text-zinc-400 hover:text-zinc-600 transition-colors uppercase tracking-wider"
            >
              Already Registered? Log In To Dashboard
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}