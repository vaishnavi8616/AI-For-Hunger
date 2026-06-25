import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
);

export async function POST(req: Request) {
  try {
    const { donationId, ngoId } = await req.json();

    if (!donationId || !ngoId) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // 1. Fetch details of both donation origin and NGO destination coordinates
    const { data: donation } = await supabase.from('donations').select('*').eq('id', donationId).single();
    const { data: ngo } = await supabase.from('ngo_profiles').select('*').eq('id', ngoId).single();

    if (!donation || !ngo) {
      return NextResponse.json({ error: 'Records not found' }, { status: 404 });
    }

    // 2. Compute straight-line distance fallback metrics
    const lat1 = donation.latitude;
    const lon1 = donation.longitude;
    const lat2 = ngo.latitude;
    const lon2 = ngo.longitude;

    const R = 6371; 
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    
    const distanceKm = parseFloat((R * c).toFixed(1));
    // Assume average urban dispatch velocity of 25 km/h + 5 mins buffer overhead
    const estimatedMins = Math.round((distanceKm / 25) * 60) + 5;

    // 3. Update master record state parameters to instantly toggle donor feed components from Pending to Claimed
    const { error: updateError } = await supabase
      .from('donations')
      .update({
        status: 'claimed',
        accepted_by_ngo_id: ngoId,
        calculated_distance_km: distanceKm,
        estimated_travel_time_mins: estimatedMins,
        claimed_at: new Date().toISOString()
      })
      .eq('id', donationId);

    if (updateError) throw updateError;

    return NextResponse.json({ 
      success: true, 
      distanceKm, 
      estimatedMins 
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}