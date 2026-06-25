'use client';

import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Critical Fix: Next.js breaks default Leaflet icons. This fixes it.
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface MapProps {
  ngoLat: number;
  ngoLng: number;
  donorLat: number;
  donorLng: number;
}

export default function RoutingMap({ ngoLat, ngoLng, donorLat, donorLng }: MapProps) {
  const [routePath, setRoutePath] = useState<[number, number][]>([]);

  useEffect(() => {
    // Fetch the driving route from the FREE Open Source Routing Machine (OSRM)
    const fetchRoute = async () => {
      try {
        // OSRM requires coordinates in Longitude,Latitude order
        const response = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${ngoLng},${ngoLat};${donorLng},${donorLat}?overview=full&geometries=geojson`
        );
        const data = await response.json();
        
        if (data.routes && data.routes[0]) {
          // OSRM returns [lng, lat], Leaflet expects [lat, lng]. We must flip them.
          const coordinates = data.routes[0].geometry.coordinates.map((coord: number[]) => [coord[1], coord[0]]);
          setRoutePath(coordinates);
        }
      } catch (error) {
        console.error("Failed to fetch route from OSRM:", error);
      }
    };

    fetchRoute();
  }, [ngoLat, ngoLng, donorLat, donorLng]);

  // Calculate the center point between the NGO and the Donor
  const centerLat = (ngoLat + donorLat) / 2;
  const centerLng = (ngoLng + donorLng) / 2;

  return (
    <MapContainer 
      center={[centerLat, centerLng]} 
      zoom={11} 
      style={{ height: '100%', width: '100%', backgroundColor: '#1a1a1a' }}
      zoomControl={false} // Hide +/- buttons for a cleaner dashboard look
    >
      {/* Free Dark Mode Map Tiles from CartoDB */}
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
      />
      
      {/* NGO Marker */}
      <Marker position={[ngoLat, ngoLng]} />
      
      {/* Donor Marker */}
      <Marker position={[donorLat, donorLng]} />

      {/* The Route Line */}
      {routePath.length > 0 && (
        <Polyline 
          positions={routePath} 
          pathOptions={{ color: '#4ADE80', weight: 4, opacity: 0.8 }} 
        />
      )}
    </MapContainer>
  );
}