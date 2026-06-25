'use client'
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Building2, Mail, Lock, Users, 
  ArrowRight, Heart, CheckCircle2, 
  ShieldCheck, Loader2, Landmark 
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function NGORegister() {
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  // NGO Onboarding State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    type: 'NGO',
    people: ''
  });

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    const { data, error: authError } = await supabase.auth.signUp({
      email: formData.email,
      password: formData.password,
      options: {
        data: {
          full_name: formData.name,
          role: 'ngo', // Critical for middleman logic
          institution_type: formData.type,
          people_served: parseInt(formData.people) || 0,
          need_urgency: 'Medium' // Default starting point
        }
      }
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
    } else {
      setIsSuccess(true);
      // Give them a moment to see the success animation before redirecting
      setTimeout(() => router.push('/ngo/dashboard'), 2500);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-50 flex items-center justify-center p-6 selection:bg-emerald-100">
      <AnimatePresence mode="wait">
        {!isSuccess ? (
          <motion.div 
            key="register-form"
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-xl bg-white rounded-[3rem] border border-zinc-200 p-10 shadow-2xl shadow-zinc-200/50"
          >
            <div className="text-center mb-10">
              <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-inner border border-emerald-100">
                <Building2 size={32} />
              </div>
              <h2 className="text-4xl font-black text-zinc-900 tracking-tighter leading-none">NGO Onboarding.</h2>
              <p className="text-zinc-500 font-medium mt-3">Register your organization to join the supply network.</p>
            </div>

            <form onSubmit={handleSignup} className="space-y-4">
              {error && (
                <div className="p-4 bg-rose-50 border border-rose-100 text-rose-600 text-xs font-bold rounded-2xl text-center">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="relative">
                  <Landmark className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                  <input 
                    required 
                    placeholder="Organization Name" 
                    className="w-full pl-12 pr-4 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:border-emerald-500 outline-none transition-all font-medium text-sm" 
                    onChange={e => setFormData({...formData, name: e.target.value})} 
                  />
                </div>
                <div className="relative">
                  <Users className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                  <input 
                    required 
                    type="number" 
                    placeholder="People Served" 
                    className="w-full pl-12 pr-4 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:border-emerald-500 outline-none transition-all font-medium text-sm" 
                    onChange={e => setFormData({...formData, people: e.target.value})} 
                  />
                </div>
              </div>

              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                <input 
                  required 
                  type="email" 
                  placeholder="Official Email Address" 
                  className="w-full pl-12 pr-4 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:border-emerald-500 outline-none transition-all font-medium text-sm" 
                  onChange={e => setFormData({...formData, email: e.target.value})} 
                />
              </div>

              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                <input 
                  required 
                  type="password" 
                  placeholder="Secure Password" 
                  className="w-full pl-12 pr-4 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:border-emerald-500 outline-none transition-all font-medium text-sm" 
                  onChange={e => setFormData({...formData, password: e.target.value})} 
                />
              </div>

              <div className="pt-4">
                <button 
                  disabled={loading} 
                  type="submit" 
                  className="w-full py-5 bg-emerald-600 text-white rounded-[2rem] font-black text-lg hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-600/20 flex justify-center items-center gap-3 group"
                >
                  {loading ? <Loader2 className="animate-spin" /> : 'REGISTER INSTITUTION'} 
                  {!loading && <ArrowRight size={22} className="group-hover:translate-x-1 transition-transform" />}
                </button>
              </div>
            </form>

            <div className="mt-8 text-center">
              <p className="text-zinc-400 text-[10px] font-black uppercase tracking-[0.2em]">
                Already registered? <Link href="/ngo/login" className="text-emerald-600 hover:text-emerald-700 transition-colors">Log in to dashboard</Link>
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="success-state"
            initial={{ opacity: 0, scale: 0.5 }} 
            animate={{ opacity: 1, scale: 1 }}
            className="text-center bg-white p-16 rounded-[4rem] shadow-2xl border border-zinc-100 max-w-lg w-full"
          >
            <div className="w-24 h-24 bg-emerald-500 text-white rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-2xl shadow-emerald-500/40 rotate-12">
              <ShieldCheck size={48} />
            </div>
            <h2 className="text-4xl font-black text-zinc-900 mb-4 tracking-tighter">NGO Verified.</h2>
            <p className="text-zinc-500 font-medium text-lg">Your institution is now part of the global surplus network. Redirecting to your command center...</p>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}