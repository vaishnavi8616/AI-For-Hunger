'use client'
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, User, Phone, Lock, ArrowRight, CheckCircle2, Sparkles, Heart, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../lib/supabase'; // Import our DB client

export default function DonateAuthPage() {
  const [isLogin, setIsLogin] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Form States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  
  const router = useRouter();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');

    try {
      if (isLogin) {
        // --- SUPABASE LOGIN ---
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      } else {
        // --- SUPABASE SIGNUP ---
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name, phone: phone } // Save extra donor info
          }
        });
        if (error) throw error;
      }

      // If successful, show the mind-blowing animation, then redirect
      setIsSuccess(true);
      setTimeout(() => {
        router.push('/donate/dashboard');
      }, 2500);

    } catch (error: any) {
      setErrorMsg(error.message || 'An error occurred during authentication.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen flex items-center justify-center bg-zinc-50 overflow-hidden font-sans selection:bg-emerald-200">
      
      {/* Navbar */}
      <nav className="absolute top-0 w-full p-6 z-50 flex justify-between items-center max-w-7xl mx-auto">
        <Link href="/" className="flex items-center gap-2 text-emerald-600 font-bold text-xl tracking-tight hover:scale-105 transition-transform">
          <Heart className="fill-emerald-500" /> AI for Hunger
        </Link>
        <Link href="/" className="text-sm font-bold text-zinc-500 hover:text-zinc-900 transition-colors">
          Back to Home
        </Link>
      </nav>

      <AnimatePresence mode="wait">
        {!isSuccess ? (
          <motion.div 
            key="auth-form"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative z-10 w-full max-w-md p-8 sm:p-10 bg-white/80 backdrop-blur-2xl border border-white rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)]"
          >
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-600 mb-6 shadow-inner">
                <Sparkles size={32} />
              </div>
              <h2 className="text-3xl font-black text-zinc-900 tracking-tight mb-2">
                {isLogin ? 'Welcome Back.' : 'Join the Mission.'}
              </h2>
            </div>

            {/* Toggle Switch */}
            <div className="flex p-1 bg-zinc-100/80 rounded-2xl mb-6">
              <button onClick={() => { setIsLogin(false); setErrorMsg(''); }} className={`flex-1 py-2.5 text-sm font-bold rounded-xl transition-all duration-300 ${!isLogin ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500'}`}>Sign Up</button>
              <button onClick={() => { setIsLogin(true); setErrorMsg(''); }} className={`flex-1 py-2.5 text-sm font-bold rounded-xl transition-all duration-300 ${isLogin ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500'}`}>Log In</button>
            </div>

            {/* Error Message Display */}
            <AnimatePresence>
              {errorMsg && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl text-sm font-medium flex items-center gap-2">
                  <AlertCircle size={16} /> {errorMsg}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Form */}
            <form onSubmit={handleAuth} className="space-y-4">
              {!isLogin && (
                <>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
                    <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name or Org" className="w-full pl-12 pr-4 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl text-zinc-900 focus:ring-4 focus:ring-emerald-500/10 font-medium outline-none transition-all" />
                  </div>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
                    <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (Optional)" className="w-full pl-12 pr-4 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl text-zinc-900 focus:ring-4 focus:ring-emerald-500/10 font-medium outline-none transition-all" />
                  </div>
                </>
              )}

              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" className="w-full pl-12 pr-4 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl text-zinc-900 focus:ring-4 focus:ring-emerald-500/10 font-medium outline-none transition-all" />
              </div>

              <div className="relative pb-4">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
                <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (Min 6 chars)" className="w-full pl-12 pr-4 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl text-zinc-900 focus:ring-4 focus:ring-emerald-500/10 font-medium outline-none transition-all" />
              </div>

              <button disabled={isLoading} type="submit" className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold text-lg hover:bg-emerald-700 transition-colors flex justify-center items-center gap-2 group disabled:opacity-70">
                {isLoading ? 'Authenticating...' : (isLogin ? 'Access Portal' : 'Create Donor Profile')}
                {!isLoading && <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />}
              </button>
            </form>
          </motion.div>
        ) : (
          <motion.div key="success-state" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} className="relative z-10 w-full max-w-sm p-10 text-center bg-white border border-white rounded-[3rem] shadow-2xl flex flex-col items-center">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.5 }} className="w-24 h-24 bg-emerald-500 text-white rounded-full flex items-center justify-center mb-6 shadow-xl shadow-emerald-500/40">
              <CheckCircle2 size={48} />
            </motion.div>
            <h2 className="text-3xl font-black text-zinc-900 mb-3">Profile Ready!</h2>
            <p className="text-zinc-500 font-medium">Authentication successful. Redirecting to your dashboard...</p>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}