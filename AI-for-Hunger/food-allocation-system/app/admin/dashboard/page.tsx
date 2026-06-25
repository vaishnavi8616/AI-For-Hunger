'use client'
import React from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Users, PackageCheck, AlertCircle, TrendingUp } from 'lucide-react';

export default function AdminDashboard() {
  const stats = [
    { label: "Meals Redirected", value: "12,840", icon: <PackageCheck className="text-emerald-400" />, trend: "+12%" },
    { label: "Active Donors", value: "450", icon: <Users className="text-cyan-400" />, trend: "+5%" },
    { label: "NGO Partners", value: "82", icon: <BarChart3 className="text-purple-400" />, trend: "+2" },
    { label: "Waste Prevented (kg)", value: "5,200", icon: <TrendingUp className="text-amber-400" />, trend: "+18%" }
  ];

  return (
    <div className="min-h-screen bg-slate-950 p-8 pt-24 text-slate-100">
      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="mb-12">
        <h1 className="text-3xl font-bold mb-2">AI for Hunger <span className="text-emerald-400">Command Center</span></h1>
        <p className="text-slate-400">Monitoring real-time food allocation and system performance.</p>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid md:grid-cols-4 gap-6 mb-12">
        {stats.map((stat, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="p-6 rounded-3xl bg-slate-900/50 border border-white/5 hover:border-white/10 transition-colors"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="p-3 rounded-2xl bg-white/5">{stat.icon}</div>
              <span className="text-xs font-bold text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-lg">{stat.trend}</span>
            </div>
            <p className="text-slate-400 text-sm mb-1">{stat.label}</p>
            <h3 className="text-2xl font-bold">{stat.value}</h3>
          </motion.div>
        ))}
      </div>

      {/* System Alerts */}
      <div className="rounded-3xl bg-slate-900/50 border border-white/5 p-8">
        <div className="flex items-center gap-2 mb-6">
          <AlertCircle className="text-amber-400" />
          <h2 className="text-xl font-bold">Urgent Matching Required</h2>
        </div>
        <div className="space-y-4">
          {[1, 2].map((item) => (
            <div key={item} className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
              <div className="flex gap-4 items-center">
                <div className="w-12 h-12 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center font-bold">R</div>
                <div>
                  <p className="font-bold">Grand Plaza Hotel</p>
                  <p className="text-xs text-slate-400">50 Surplus Meals • Expiring in 4h</p>
                </div>
              </div>
              <button className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-4 py-2 rounded-xl text-sm font-bold transition-all">
                Execute Match
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}