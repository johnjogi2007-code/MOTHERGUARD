import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Language, NearbyCentre } from '../../types/motherguard';
import { getTranslations } from '../../services/i18n';
import { MgIcon } from './MgIcon';

interface NearbyCentresScreenProps {
  language: Language;
  centres: NearbyCentre[];
}

const KOCHI_DEFAULT = { lat: 9.9816, lng: 76.2999 };

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const NearbyCentresScreen: React.FC<NearbyCentresScreenProps> = ({ language, centres }) => {
  const t = getTranslations(language);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number; source: 'gps' | 'fallback' }>({
    lat: KOCHI_DEFAULT.lat,
    lng: KOCHI_DEFAULT.lng,
    source: 'fallback',
  });
  const [typeFilter, setTypeFilter] = useState<'all' | NearbyCentre['type']>('all');
  const [selectedCentreId, setSelectedCentreId] = useState<string>(centres[0]?.id || '');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const mountedRef = useRef(true);

  const requestLocation = () => {
    if (!('geolocation' in navigator)) {
      if (mountedRef.current) {
        setUserPos({ lat: KOCHI_DEFAULT.lat, lng: KOCHI_DEFAULT.lng, source: 'fallback' });
      }
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current) return;
        setUserPos({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          source: 'gps',
        });
      },
      () => {
        if (!mountedRef.current) return;
        setUserPos({ lat: KOCHI_DEFAULT.lat, lng: KOCHI_DEFAULT.lng, source: 'fallback' });
      },
      { enableHighAccuracy: true, timeout: 4000 }
    );
  };

  useEffect(() => {
    mountedRef.current = true;
    requestLocation();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const sortedCentres = useMemo(() => {
    return centres
      .filter((c) => typeFilter === 'all' || c.type === typeFilter)
      .map((c) => ({
        ...c,
        distanceKm: haversineKm(userPos.lat, userPos.lng, c.latitude, c.longitude),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [centres, typeFilter, userPos]);

  useEffect(() => {
    if (sortedCentres.length > 0 && !sortedCentres.some((c) => c.id === selectedCentreId)) {
      setSelectedCentreId(sortedCentres[0].id);
    }
  }, [sortedCentres, selectedCentreId]);

  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [userPos.lat, userPos.lng],
        zoom: 13,
      });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
      markersLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    // User location marker
    const userIcon = L.divIcon({
      className: '',
      html: `<div style="width:18px;height:18px;border-radius:9999px;background:#122337;border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    L.marker([userPos.lat, userPos.lng], { icon: userIcon })
      .bindPopup('<strong>Your Current Location</strong>')
      .addTo(layer);

    sortedCentres.forEach((ctr) => {
      const color =
        ctr.type === 'hospital' ? '#EE7869' : ctr.type === 'anganwadi' ? '#1C9B91' : '#E6B55C';
      const pinIcon = L.divIcon({
        className: '',
        html: `<div style="width:30px;height:30px;border-radius:9999px;background:${color};border:3px solid #FFFFFF;color:#FFFFFF;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.28);">${
          ctr.type === 'hospital' ? 'H' : ctr.type === 'anganwadi' ? 'A' : 'V'
        }</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });
      const marker = L.marker([ctr.latitude, ctr.longitude], { icon: pinIcon })
        .bindPopup(
          `<div style="font-family:DM Sans,sans-serif;min-width:180px;"><strong>${escapeHtml(ctr.name)}</strong><br/><span style="color:#526270;font-size:12px;">${escapeHtml(ctr.address)}</span><br/><span style="color:#1C9B91;font-weight:700;font-size:12px;">${ctr.distanceKm.toFixed(1)} km away</span></div>`
        )
        .addTo(layer);

      marker.on('click', () => setSelectedCentreId(ctr.id));
    });

    const focusTarget = sortedCentres.find((c) => c.id === selectedCentreId);
    if (focusTarget) {
      map.setView([focusTarget.latitude, focusTarget.longitude], 13, { animate: true });
    }
  }, [sortedCentres, userPos, selectedCentreId]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#CCDCE1] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <MgIcon name="map-pin" badge className="w-11 h-11" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#122337]">{t.centres.title}</h1>
            <p className="mt-1 text-sm text-[#526270]">{t.centres.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={requestLocation}
            className="px-4 py-2.5 rounded-xl bg-[#F8F7F2] hover:bg-[#DCF4EE] border border-[#CCDCE1] text-xs font-bold text-[#122337] cursor-pointer whitespace-nowrap"
          >
            {t.centres.useMyLocation}
          </button>

          <div className="inline-flex items-center gap-1 p-1 bg-[#F8F7F2] border border-[#CCDCE1] rounded-xl">
            {(
              [
                ['all', t.centres.allTypes],
                ['hospital', t.centres.hospital],
                ['anganwadi', t.centres.anganwadi],
                ['vaccination', t.centres.vaccination],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTypeFilter(val)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                  typeFilter === val
                    ? 'bg-[#122337] text-white'
                    : 'text-[#526270] hover:text-[#122337]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#CCDCE1] rounded-2xl p-3">
          <div
            ref={mapContainerRef}
            className="w-full h-[380px] sm:h-[440px] rounded-xl overflow-hidden bg-[#EEF3F7]"
          />
          <p className="mt-2 px-1 text-xs text-[#526270] tabular-nums">
            Reference coordinates: {userPos.lat}, {userPos.lng} (
            {userPos.source === 'gps' ? 'Browser GPS' : 'Kochi Demo Center'}) · Pins: H = Hospital, A = Anganwadi, V = Vaccination Clinic
          </p>
        </div>

        <div className="lg:col-span-5 space-y-3">
          {sortedCentres.map((ctr) => {
            const isSelected = selectedCentreId === ctr.id;
            const mapsHref = `https://www.google.com/maps/dir/?api=1&destination=${ctr.latitude},${ctr.longitude}`;
            return (
              <div
                key={ctr.id}
                onClick={() => setSelectedCentreId(ctr.id)}
                className={`p-5 rounded-2xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#DCF4EE]/55 border-[#1C9B91]'
                    : 'bg-white border-[#CCDCE1] hover:border-[#1C9B91]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-[#1C9B91]">
                      {ctr.type}
                    </p>
                    <h2 className="text-base font-extrabold text-[#122337] mt-0.5">{ctr.name}</h2>
                  </div>
                  <span className="text-sm font-extrabold text-[#122337] tabular-nums whitespace-nowrap shrink-0">
                    {ctr.distanceKm.toFixed(1)} {t.centres.kmAway}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#526270]">{ctr.address}</p>
                <p className="mt-1 text-xs text-[#122337] font-medium tabular-nums">
                  {ctr.timings} · {ctr.phone}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#526270]">{ctr.services.slice(0, 2).join(' · ')}</span>
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="px-4 py-2 rounded-xl bg-[#122337] hover:bg-[#1e3856] text-white text-xs font-bold whitespace-nowrap"
                  >
                    {t.centres.directions} ↗
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
