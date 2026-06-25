'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { motion, AnimatePresence } from 'framer-motion';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function NgoLogin() {
  const router = useRouter();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error("Supabase environment keys are missing or unmapped in your configuration file.");
      }

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      if (authError) throw authError;

      if (data?.user) {
        const { data: ngoProfile, error: profileError } = await supabase
          .from('ngo_profiles')
          .select('id')
          .eq('id', data.user.id)
          .single();

        if (profileError || !ngoProfile) {
          await supabase.auth.signOut();
          throw new Error("Access Denied: This account is not registered under the NGO Command Central database.");
        }

        router.push('/ngo/dashboard');
      }
    } catch (err: any) {
      console.error("Login Exception caught:", err);
      if (err.message === 'Failed to fetch') {
        setErrorMessage("Network Link Failure: Unable to reach the remote database engine. Verify your configuration parameters.");
      } else {
        setErrorMessage(err.message || "Authentication rejected. Please verify your credentials.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col justify-center items-center px-4 font-sans selection:bg-zinc-800 selection:text-white">
      <motion.div 
        initial={{ opacity: 0, y: 15 }} 
        animate={{ opacity: 1, y: 0 }} 
        transition={{ duration: 0.4 }} 
        className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden"
      >
        <div className="text-center mb-8">
          <div className="inline-flex p-3.5 bg-zinc-800 rounded-2xl border border-zinc-700/60 mb-4 text-emerald-500 shadow-inner">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">NGO Hub Authentication</h2>
          <p className="text-xs text-zinc-400 font-bold uppercase tracking-wider mt-1.5">Command Center Node Pipeline</p>
        </div>

        <AnimatePresence mode="wait">
          {errorMessage && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }} 
              animate={{ opacity: 1, height: 'auto' }} 
              exit={{ opacity: 0, height: 0 }} 
              className="mb-6 bg-red-900/20 border border-red-800/40 text-red-400 p-4 rounded-xl text-xs font-semibold leading-relaxed shadow-sm"
            >
              	&#9888; {errorMessage}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleLogin} className="space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-black text-zinc-400 uppercase tracking-widest ml-1 block">Operational Email</label>
            <input 
              type="email" 
              name="email" 
              required 
              autoComplete="email"
              value={formData.email} 
              onChange={handleInputChange} 
              placeholder="name@organization.org" 
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl py-3.5 px-4 font-bold text-sm text-white placeholder-zinc-600 outline-none focus:border-zinc-600 transition-colors shadow-inner"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-black text-zinc-400 uppercase tracking-widest ml-1 block">Security Passphrase</label>
            <input 
              type="password" 
              name="password" 
              required 
              autoComplete="current-password"
              value={formData.password} 
              onChange={handleInputChange} 
              placeholder="••••••••" 
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl py-3.5 px-4 font-bold text-sm text-white placeholder-zinc-600 outline-none focus:border-zinc-600 transition-colors shadow-inner"
            />
          </div>

          <div className="pt-2">
            <button 
              type="submit" 
              disabled={isSubmitting} 
              className="w-full bg-white hover:bg-zinc-200 text-zinc-950 font-black text-xs uppercase tracking-widest py-4 rounded-xl shadow-md transition-all disabled:opacity-40"
            >
              {isSubmitting ? 'Verifying Credentials Matrix...' : 'Sign In To Command Dashboard →'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}