// voicegen.js — transparent, local natural-language brief → conceptual room layout.
// No cloud AI and no invented "exact" dimensions: defaults are explicitly labelled.

const ROOM_TYPES = [
  { key: 'accessibleToilet', label: 'Accessible WC', aliases: ['accessible toilet', 'accessible wc', 'wheelchair toilet', 'disabled toilet'], w: 2.5, l: 3, zone: 'S', noWindow: true },
  { key: 'openOffice', label: 'Open-plan Office', aliases: ['open plan office', 'open-plan office', 'open plan workspace', 'open-plan workspace'], w: 8, l: 10, zone: 'E' },
  { key: 'boardroom', label: 'Boardroom', aliases: ['boardrooms', 'boardroom', 'board rooms', 'board room', 'conference rooms', 'conference room'], w: 6, l: 8, zone: 'N' },
  { key: 'meeting', label: 'Meeting Room', aliases: ['meeting rooms', 'meeting room', 'meeting space'], w: 4, l: 5, zone: 'N' },
  { key: 'reception', label: 'Reception', aliases: ['reception area', 'reception'], w: 4, l: 5, zone: 'S', xPreference: 'E' },
  { key: 'waiting', label: 'Waiting Area', aliases: ['waiting area', 'waiting room', 'visitor waiting'], w: 3, l: 4, zone: 'S', xPreference: 'E' },
  { key: 'kitchenette', label: 'Kitchenette', aliases: ['kitchenettes', 'kitchenette', 'tea kitchen', 'coffee station'], w: 2.5, l: 3, zone: 'N' },
  { key: 'kitchen', label: 'Kitchen', aliases: ['kitchens', 'kitchen'], w: 3, l: 4, zone: 'N' },
  { key: 'storage', label: 'Store Room', aliases: ['store rooms', 'store room', 'storage room', 'storeroom', 'storage'], w: 2, l: 3, zone: 'C', noWindow: true },
  { key: 'server', label: 'IT / Server Room', aliases: ['server room', 'server rooms', 'it room', 'data room', 'comms room'], w: 2, l: 3, zone: 'C', noWindow: true },
  { key: 'print', label: 'Print / Copy Room', aliases: ['print room', 'copy room', 'printing area', 'print area'], w: 2, l: 3, zone: 'C', noWindow: true },
  { key: 'staffroom', label: 'Staff Break Room', aliases: ['staff break room', 'staff room', 'staffroom', 'break room', 'staff lounge'], w: 4, l: 5, zone: 'N' },
  { key: 'lounge', label: 'Lounge', aliases: ['lounges', 'lounge', 'breakout area', 'breakout space'], w: 4, l: 5, zone: 'N' },
  { key: 'office', label: 'Office', aliases: ['offices', 'office'], w: 3.5, l: 4, zone: 'C' },
  { key: 'consulting', label: 'Consulting Room', aliases: ['consulting rooms', 'consulting room', 'consultation room'], w: 3.5, l: 4, zone: 'C' },
  { key: 'training', label: 'Training Room', aliases: ['training rooms', 'training room', 'classroom', 'classrooms'], w: 6, l: 8, zone: 'N' },
  { key: 'showroom', label: 'Showroom', aliases: ['showrooms', 'showroom', 'display area'], w: 8, l: 10, zone: 'S' },
  { key: 'auditorium', label: 'Auditorium', aliases: ['auditoriums', 'auditorium'], w: 10, l: 15, zone: 'N' },
  { key: 'toilet', label: 'Toilet', aliases: ['toilets', 'toilet', 'bathrooms', 'bathroom', 'restrooms', 'restroom', 'wc'], w: 2.5, l: 3, zone: 'S', noWindow: true },
  { key: 'laundry', label: 'Laundry', aliases: ['laundry room', 'laundry'], w: 2.5, l: 3, zone: 'N', noWindow: true },
  { key: 'prayer', label: 'Quiet / Prayer Room', aliases: ['prayer room', 'quiet room', 'wellness room'], w: 3, l: 4, zone: 'N' },
  { key: 'bedroom', label: 'Bedroom', aliases: ['bedrooms', 'bedroom'], w: 3.5, l: 4, zone: 'N' },
  { key: 'living', label: 'Living Room', aliases: ['living rooms', 'living room', 'family room'], w: 5, l: 6, zone: 'N' },
  { key: 'dining', label: 'Dining Room', aliases: ['dining rooms', 'dining room'], w: 4, l: 5, zone: 'N' },
  { key: 'garage', label: 'Garage', aliases: ['garages', 'garage'], w: 6, l: 6, zone: 'S', noWindow: true },
];
const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20 };
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const typeByAlias = new Map();
for (const type of ROOM_TYPES) for (const alias of type.aliases) typeByAlias.set(alias, type);
const aliases = [...typeByAlias.keys()].sort((a, b) => b.length - a.length).map(escape);

function countOf(raw) {
  if (!raw) return 1;
  return NUMBERS[raw.toLowerCase()] || Math.max(1, Math.min(20, Number.parseInt(raw, 10) || 1));
}
function placement(context, type) {
  const s = context.toLowerCase();
  let zone = null, xPreference = null;
  if (/north[\s-]*east|northeast/.test(s)) { zone = 'N'; xPreference = 'E'; }
  else if (/north[\s-]*west|northwest/.test(s)) { zone = 'N'; xPreference = 'W'; }
  else if (/south[\s-]*east|southeast/.test(s)) { zone = 'S'; xPreference = 'E'; }
  else if (/south[\s-]*west|southwest/.test(s)) { zone = 'S'; xPreference = 'W'; }
  else if (/\bnorth\b/.test(s)) zone = 'N';
  else if (/\bsouth\b/.test(s)) zone = 'S';
  if (/\beast\b|\bright\b/.test(s)) xPreference = 'E';
  if (/\bwest\b|\bleft\b/.test(s)) xPreference = 'W';
  if (/entrance|entry|front door|\bfront\b/.test(s)) xPreference = 'E';
  if (/\bback\b|\brear\b/.test(s)) xPreference = 'W';
  return { zone: zone || type.zone || 'C', xPreference: xPreference || type.xPreference || null };
}
function dimensions(context, type) {
  const match = context.replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(?:m|metres?)?\s*(?:x|×|\*|by)\s*(\d+(?:\.\d+)?)\s*(?:m|metres?)?/i);
  if (match) {
    const w = Number(match[1]), l = Number(match[2]);
    if (w >= 1 && w <= 30 && l >= 1 && l <= 40) return { w, l, source: 'given' };
  }
  return { w: type.w, l: type.l, source: 'default' };
}
function seatedBoardroom(context, base) {
  if (base.source === 'given') return base;
  const match = context.match(/(?:for\s+)?(\d+)\s*(?:people|persons|seats|seater|seat)\b/i);
  if (!match) return base;
  const seats = Number(match[1]);
  if (seats < 4 || seats > 60) return base;
  const area = Math.max(18, seats * 2.2);
  const w = Math.ceil(Math.sqrt(area * 1.35) * 2) / 2;
  const l = Math.ceil(area / w * 2) / 2;
  return { w, l, source: 'capacity', seats };
}

/** Parse counts, room types, dimensions, capacity and plan-north placement from plain speech. */
export function parseVoiceBrief(text) {
  const rooms = [], warnings = [];
  const matcher = new RegExp(`(?:(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|an|a)\\s+)?\\b(${aliases.join('|')})\\b`, 'gi');
  const matches = [...text.matchAll(matcher)].filter((match, i) => {
    const prefix = text.slice(Math.max(0, match.index - 28), match.index).toLowerCase();
    // “Accessible WC near reception” refers to reception; it does not create a second one.
    return i === 0 || !/(?:near|beside|next to|close to|adjacent to)\s+(?:the\s+)?$/.test(prefix);
  });
  const serial = {};
  for (let i = 0; i < matches.length && rooms.length < 60; i++) {
    const match = matches[i], type = typeByAlias.get(match[2].toLowerCase());
    const context = text.slice(match.index, matches[i + 1]?.index ?? text.length);
    const count = countOf(match[1]);
    const place = placement(context, type);
    let size = dimensions(context, type);
    if (type.key === 'boardroom' || type.key === 'meeting' || type.key === 'training') size = seatedBoardroom(context, size);
    for (let n = 0; n < count && rooms.length < 60; n++) {
      serial[type.key] = (serial[type.key] || 0) + 1;
      const total = matches.filter(m => typeByAlias.get(m[2].toLowerCase()).key === type.key)
        .reduce((sum, m) => sum + countOf(m[1]), 0);
      rooms.push({
        key: type.key,
        name: type.label + (total > 1 ? ` ${serial[type.key]}` : ''),
        w: size.w, l: size.l,
        zone: place.zone, xPreference: place.xPreference,
        dimensionSource: size.source,
        noWindow: !!type.noWindow,
        windowWidth: /large windows?|floor[\s-]*to[\s-]*ceiling|lots of glazing/i.test(context) ? 2.4 : null,
        doorWidth: size.seats >= 10 || /double doors?/i.test(context) ? 1.4 : 0.9,
      });
    }
  }
  const corridorAfter = text.match(/(?:passage|corridor|hallway)[^\d]{0,18}(\d+(?:[.,]\d+)?)\s*(?:m|metres?)/i);
  const corridorBefore = text.match(/(\d+(?:[.,]\d+)?)\s*(?:m|metres?)\s+(?:wide\s+)?(?:central\s+)?(?:passage|corridor|hallway)/i);
  const corridorValue = corridorAfter?.[1] || corridorBefore?.[1];
  const features = {
    corridorWidth: corridorValue ? Math.max(1.2, Math.min(3, Number(corridorValue.replace(',', '.')))) : 1.5,
    secondExit: /second (?:escape )?exit|two exits|escape door|emergency exit/i.test(text),
    mainEntrance: 'east',
  };
  const defaults = rooms.filter(r => r.dimensionSource === 'default').length;
  const capacity = rooms.filter(r => r.dimensionSource === 'capacity').length;
  if (defaults) warnings.push(`${defaults} room(s) use editable concept dimensions; confirm all sizes with the project brief.`);
  if (capacity) warnings.push(`${capacity} meeting/training room(s) use approximately 2.2 m² per seat; furniture and circulation still require review.`);
  warnings.push('Placement follows plan north (up), with the main entrance at the east end. Adjust North after setting the real site.');
  if (!rooms.length) warnings.push('No supported rooms were detected. Try “2 boardrooms to the north, 4 offices to the east and reception at the entrance”.');
  return { rooms, features, warnings };
}

/** Offer relevant omissions; nothing is inserted unless the user accepts a suggestion. */
export function suggestSpaces(rooms, features = {}) {
  const present = new Set(rooms.map(r => r.key));
  const officeCount = rooms.filter(r => ['office', 'openOffice', 'consulting'].includes(r.key)).length;
  const suggestions = [];
  const room = (key, reason, placementText) => {
    const type = ROOM_TYPES.find(t => t.key === key);
    suggestions.push({ key, label: type.label, reason, placement: placementText,
      room: { key, name: type.label, w: type.w, l: type.l, zone: type.zone, xPreference: type.xPreference || null,
        dimensionSource: 'default', noWindow: !!type.noWindow, doorWidth: 0.9 } });
  };
  if ((present.has('boardroom') || officeCount) && !present.has('reception'))
    room('reception', 'Creates a controlled visitor arrival point.', 'At the east main entrance, before visitors reach offices and boardrooms.');
  if ((present.has('boardroom') || present.has('reception')) && !present.has('waiting'))
    room('waiting', 'Visitors may need a short waiting area.', 'Beside reception with a clear sightline to the entrance.');
  if (!present.has('accessibleToilet'))
    room('accessibleToilet', 'An accessible WC is easy to overlook in early office layouts.', 'Near reception and the central passage; confirm dimensional and accessibility requirements locally.');
  if (!present.has('kitchen') && !present.has('kitchenette'))
    room('kitchenette', 'Provides a practical tea/coffee point.', 'On the north service side, convenient to staff but away from quiet meeting rooms.');
  if (!present.has('storage'))
    room('storage', 'Shared stationery, records and boardroom equipment need storage.', 'Beside the central passage and close to the boardrooms.');
  if (officeCount >= 3 && !present.has('print'))
    room('print', 'Centralises shared printing away from desks.', 'Between the office clusters, away from visitor waiting.');
  if (officeCount >= 3 && !present.has('server'))
    room('server', 'Network equipment needs a dedicated, cool, secure position.', 'In an internal room near the offices, separated from wet areas; obtain cooling and electrical advice.');
  if (officeCount >= 4 && !present.has('staffroom') && !present.has('lounge'))
    room('staffroom', 'Separates staff breaks from client-facing areas.', 'On the north side, away from the main visitor route.');
  if (!features.secondExit)
    suggestions.push({ key: 'secondExit', label: 'Second escape exit', feature: 'secondExit',
      reason: 'A second exit may improve escape flexibility, subject to fire design.', placement: 'At the west passage end, opposite the east main entrance.' });
  if (rooms.length >= 4)
    suggestions.push({ key: 'parking', label: 'Parking and drop-off', action: 'parking',
      reason: 'Commercial visitors and staff need arrival circulation.', placement: 'On the south/entrance side with accessible bays nearest the door and a clear pedestrian route.' });
  // Keep life-safety and site-arrival prompts visible even when many room suggestions exist.
  const roomSuggestions = suggestions.filter(s => s.room);
  const sitePrompts = suggestions.filter(s => !s.room);
  return [...roomSuggestions.slice(0, 5), ...sitePrompts].slice(0, 7);
}
