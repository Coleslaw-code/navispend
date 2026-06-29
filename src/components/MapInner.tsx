'use client';

import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface Transaction {
  id: number;
  amount: number;
  store_name: string | null;
  category: string;
  date: string;
  latitude: number;
  longitude: number;
}

interface LocationGroup {
  key: string;
  lat: number;
  lng: number;
  transactions: Transaction[];
  total: number;
  store_name: string;
}

function groupByLocation(transactions: Transaction[]): LocationGroup[] {
  const map = new Map<string, LocationGroup>();
  for (const tx of transactions) {
    // Round to 4 decimal places (~11m) to group nearby visits to the same place
    const key = `${tx.latitude.toFixed(4)},${tx.longitude.toFixed(4)}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        lat: tx.latitude,
        lng: tx.longitude,
        transactions: [],
        total: 0,
        store_name: tx.store_name || 'Unknown Store',
      });
    }
    const group = map.get(key)!;
    group.transactions.push(tx);
    group.total += tx.amount;
    // Use the most recent store name
    if (tx.store_name) group.store_name = tx.store_name;
  }
  return Array.from(map.values());
}

function createPin(count: number) {
  const multi = count > 1;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 46" width="36" height="46">
      <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,0.3)"/>
      </filter>
      <path d="M18 0C8.06 0 0 8.06 0 18c0 13.32 18 28 18 28S36 31.32 36 18C36 8.06 27.94 0 18 0z"
        fill="${multi ? '#047857' : '#10b981'}" filter="url(#s)"/>
      <circle cx="18" cy="18" r="${multi ? 11 : 8}" fill="white" opacity="0.92"/>
      ${multi
        ? `<text x="18" y="22" text-anchor="middle" font-size="10" font-weight="bold" fill="#047857" font-family="system-ui">${count}</text>`
        : `<circle cx="18" cy="18" r="4" fill="#10b981"/>`
      }
    </svg>`;
  return L.divIcon({
    html: svg,
    className: '',
    iconSize: [36, 46],
    iconAnchor: [18, 46],
    popupAnchor: [0, -48],
  });
}

function FitBounds({ groups }: { groups: LocationGroup[] }) {
  const map = useMap();
  useEffect(() => {
    if (groups.length === 0) return;
    if (groups.length === 1) {
      map.setView([groups[0].lat, groups[0].lng], 14);
      return;
    }
    const bounds = L.latLngBounds(groups.map(g => [g.lat, g.lng]));
    map.fitBounds(bounds, { padding: [40, 40] });
  }, [groups, map]);
  return null;
}

export default function MapInner({ transactions }: { transactions: Transaction[] }) {
  const groups = groupByLocation(transactions);
  const hasLocations = groups.length > 0;
  const center: [number, number] = hasLocations ? [groups[0].lat, groups[0].lng] : [39.5, -98.35];

  return (
    <MapContainer
      center={center}
      zoom={hasLocations ? 12 : 4}
      scrollWheelZoom={true}
      style={{ height: '100%', width: '100%' }}
      className="rounded-xl"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {hasLocations && <FitBounds groups={groups} />}
      {groups.map(group => (
        <Marker
          key={group.key}
          position={[group.lat, group.lng]}
          icon={createPin(group.transactions.length)}
        >
          <Popup>
            <div style={{ minWidth: 180 }}>
              <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 4, color: '#111827' }}>
                {group.store_name}
              </p>
              {group.transactions.length > 1 ? (
                <>
                  <p style={{ color: '#059669', fontWeight: 700, fontSize: 15, marginBottom: 6 }}>
                    ${group.total.toFixed(2)} total · {group.transactions.length} visits
                  </p>
                  <div style={{ borderTop: '1px solid #f3f4f6', paddingTop: 6 }}>
                    {group.transactions
                      .slice()
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .map(tx => (
                        <div key={tx.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                          <span style={{ color: '#6b7280', fontSize: 12 }}>
                            {new Date(tx.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                          <span style={{ color: '#111827', fontWeight: 600, fontSize: 12 }}>
                            ${tx.amount.toFixed(2)}
                          </span>
                        </div>
                      ))}
                  </div>
                </>
              ) : (
                <>
                  <p style={{ color: '#059669', fontWeight: 700, fontSize: 15, marginBottom: 2 }}>
                    ${group.total.toFixed(2)}
                  </p>
                  <p style={{ color: '#6b7280', fontSize: 12 }}>{group.transactions[0].category}</p>
                  <p style={{ color: '#9ca3af', fontSize: 12 }}>
                    {new Date(group.transactions[0].date + 'T00:00:00').toLocaleDateString()}
                  </p>
                </>
              )}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
