// solar.js — real solar geometry: latitude + date + solar time -> sun azimuth/elevation.
// Azimuth: degrees clockwise from true North. Elevation: degrees above horizon.
// Times are *solar time* (12:00 = sun at its daily highest point), avoiding timezone ambiguity.

export const SEASONS = {
  dec: { label: '21 Dec (solstice)', day: 355 },  // southern-hemisphere summer / northern winter
  mar: { label: '20 Mar (equinox)',  day: 79  },
  jun: { label: '21 Jun (solstice)', day: 172 },  // southern-hemisphere winter / northern summer
};

const rad = d => d * Math.PI / 180;
const deg = r => r * 180 / Math.PI;

function declination(dayOfYear) {
  // Cooper's equation — accurate to ~1°, plenty for architectural shadow studies
  return rad(23.45) * Math.sin(rad(360 / 365 * (284 + dayOfYear)));
}

/** Sun position for latitude (deg), day of year, and solar time in hours (0–24). */
export function solarPosition(lat, dayOfYear, hours) {
  const φ = rad(lat);
  const δ = declination(dayOfYear);
  const H = rad(15 * (hours - 12)); // hour angle

  const sinEl = Math.sin(φ) * Math.sin(δ) + Math.cos(φ) * Math.cos(δ) * Math.cos(H);
  const el = Math.asin(Math.max(-1, Math.min(1, sinEl)));
  // azimuth from south (west positive), then convert to clockwise-from-north
  const azS = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(φ) - Math.tan(δ) * Math.cos(φ));
  let az = deg(azS) + 180;
  az = ((az % 360) + 360) % 360;
  return { azimuth: az, elevation: deg(el) };
}

/** Sunrise / sunset solar times (hours) for latitude and day of year. */
export function sunTimes(lat, dayOfYear) {
  const φ = rad(lat);
  const δ = declination(dayOfYear);
  const cosH0 = -Math.tan(φ) * Math.tan(δ);
  if (cosH0 > 1) return { sunrise: null, sunset: null, polar: 'night' };
  if (cosH0 < -1) return { sunrise: null, sunset: null, polar: 'day' };
  const H0 = deg(Math.acos(cosH0));
  return { sunrise: 12 - H0 / 15, sunset: 12 + H0 / 15, polar: null };
}

export function formatHour(h) {
  if (h == null) return '—';
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
