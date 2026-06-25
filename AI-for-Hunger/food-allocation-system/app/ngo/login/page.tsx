'use client'
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Building2, Mail, Lock, ArrowRight, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function NGOLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    // Verify if the user is actually an NGO
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .single();

    if (profile?.role === 'ngo') {
      router.push('/ngo/dashboard');
    } else {
      setError("This account is not registered as an NGO.");
      await supabase.auth.signOut();
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-[3rem] border border-zinc-200 p-10 shadow-2xl shadow-zinc-200/50"
      >
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-zinc-900 text-emerald-400 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl">
            <Building2 size={32} />
          </div>
          <h2 className="text-4xl font-black text-zinc-900 tracking-tighter">Welcome Back.</h2>
          <p className="text-zinc-500 font-medium mt-2">Access the NGO Command Center</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-rose-50 border border-rose-100 text-rose-600 text-xs font-bold rounded-2xl text-center">
              {error}
            </motion.div>
          )}

          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
            <input 
              required type="email" placeholder="Organization Email" 
              className="w-full pl-12 pr-4 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:border-emerald-500 outline-none transition-all font-medium" 
              onChange={e => setEmail(e.target.value)} 
            />
          </div>

          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
            <input 
              required type="password" placeholder="Password" 
              className="w-full pl-12 pr-4 py-4 bg-zinc-50 border border-zinc-200 rounded-2xl focus:border-emerald-500 outline-none transition-all font-medium" 
              onChange={e => setPassword(e.target.value)} 
            />
          </div>

          <button disabled={loading} type="submit" className="w-full py-5 bg-zinc-900 text-white rounded-[2rem] font-black text-lg hover:bg-zinc-800 transition-all shadow-xl shadow-zinc-900/20 flex justify-center items-center gap-3 group">
            {loading ? <Loader2 className="animate-spin" /> : 'ACCESS PORTAL'} 
            {!loading && <ArrowRight size={22} className="group-hover:translate-x-1 transition-transform" />}
          </button>
        </form>

        <div className="mt-8 text-center">
          <p className="text-zinc-400 text-xs font-bold uppercase tracking-widest">
            New organization? <Link href="/ngo/register" className="text-emerald-600 hover:underline">Register here</Link>
          </p>
        </div>
      </motion.div>
    </main>
  );
}