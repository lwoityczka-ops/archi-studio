// regions.js — South Africa is the default market; standards adapt for worldwide use.
export const REGIONS = {
  ZA: {
    name: 'South Africa', countryCode: 'za',
    lat: -26.2041, lon: 28.0473, // Johannesburg default for sun studies
    buildingReg: 'SANS 10400 (National Building Regulations)',
    electricalReg: 'SANS 10142-1',
    drainageReg: 'SANS 10400-P',
    notes: 'Metric. Wet-area and RCD rules per SANS 10142-1; municipal plan approval required.',
  },
  EU: {
    name: 'Europe / UK', countryCode: null,
    lat: 51.5074, lon: -0.1278,
    buildingReg: 'Eurocodes / national building regulations',
    electricalReg: 'IEC 60364 / BS 7671',
    drainageReg: 'EN 12056',
    notes: 'Metric. Check national annexes and local building control requirements.',
  },
  US: {
    name: 'United States', countryCode: 'us',
    lat: 38.9072, lon: -77.0369,
    buildingReg: 'IBC / IRC',
    electricalReg: 'NEC (NFPA 70)',
    drainageReg: 'IPC / UPC',
    notes: 'Model is generated in metres — convert dimensions for imperial documentation.',
  },
  AU: {
    name: 'Australia / New Zealand', countryCode: 'au',
    lat: -33.8688, lon: 151.2093,
    buildingReg: 'NCC (National Construction Code)',
    electricalReg: 'AS/NZS 3000',
    drainageReg: 'AS/NZS 3500',
    notes: 'Metric. State/territory variations apply.',
  },
  INT: {
    name: 'International / other', countryCode: null,
    lat: 0, lon: 0,
    buildingReg: 'local building regulations',
    electricalReg: 'local electrical code',
    drainageReg: 'local drainage code',
    notes: 'Always verify against local authority requirements.',
  },
};

export function regionOf(p) { return REGIONS[p.region] || REGIONS.ZA; }
