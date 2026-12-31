// videogen.js — transparent, local video pre-production brief generator.
// Creates editor/AI-video instructions and timed text assets; it does not generate video.
import { regionOf } from './regions.js';
import { SEASONS, formatHour } from './solar.js';

const STYLE = {
  cinematic: 'cinematic architectural film, restrained camera movement, natural contrast, precise verticals, premium but credible',
  warm: 'warm human-centred architectural storytelling, welcoming daylight, gentle movement, natural materials and approachable pacing',
  luxury: 'refined high-end property film, elegant slow reveals, polished highlights, deep but natural shadows, no exaggerated luxury claims',
  minimal: 'minimal gallery-like presentation, clean composition, quiet pacing, neutral grade, generous negative space for typography',
  technical: 'precise architect-led presentation, informative pacing, legible plan graphics, measured camera moves and restrained transitions',
};
const MUSIC = {
  cinematic: 'Subtle cinematic piano and ambient strings; build gently toward the closing hero shot.',
  ambient: 'Minimal ambient electronic texture with a soft pulse; keep it beneath the narration.',
  upbeat: 'Light contemporary rhythm with organic percussion; optimistic, never frantic.',
  none: 'No music. Use restrained architectural ambience and clean narration only.',
};
const PURPOSE = {
  marketing: 'Win prospective-customer interest and secure a follow-up consultation.',
  presentation: 'Guide a client through the design intent, spatial experience and key decisions.',
  review: 'Support a professional design review with clear geometry, orientation and scope.',
  social: 'Create an engaging short-form project story that leads viewers to enquire.',
};

const clean = value => String(value ?? '').replace(/[<>]/g, '').trim();
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const round = n => Math.round(n * 100) / 100;

export function videoTime(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const mm = Math.floor(s / 60), ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
function srtTime(seconds) {
  const msTotal = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(msTotal / 3600000);
  const m = Math.floor(msTotal / 60000) % 60;
  const s = Math.floor(msTotal / 1000) % 60;
  const ms = msTotal % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}
function projectFacts(project, context) {
  const rooms = (project.rooms || []).map(r => clean(r.name)).filter(Boolean);
  const wallLength = (project.walls || []).reduce((sum, w) => sum + Math.hypot(w.x2 - w.x1, w.y2 - w.y1), 0);
  const lat = project.site?.lat ?? regionOf(project).lat;
  const season = context.season || 'dec';
  const seasonName = season === 'mar' ? 'equinox (20 Mar)' : lat < 0
    ? (season === 'dec' ? 'summer solstice (21 Dec)' : 'winter solstice (21 Jun)')
    : (season === 'dec' ? 'winter solstice (21 Dec)' : 'summer solstice (21 Jun)');
  return {
    rooms, wallLength, lat, seasonName,
    hours: context.hours ?? 12.5,
    preset: context.quality || 'draft',
    appearance: `${context.renderStudio?.look==='studio'?'Studio procedural preview':'classic preview'}, ${Number.isFinite(context.renderStudio?.exposure)?context.renderStudio.exposure.toFixed(1):'0.0'} EV`,
    region: regionOf(project).name,
    scale: project.importMeta?.kind === 'dxf' ? `DXF source units converted from ${project.importMeta.unitLabel || 'detected units'} to metres`
      : project.imgMetersPerPixel ? 'Plan scale calibrated from a known dimension'
      : project.planImage ? 'Imported-plan scale is provisional; do not present unverified dimensions'
      : 'Generated/editable concept geometry; confirm dimensions before technical claims',
    materials: `${clean(project.matWalls) || 'default'} walls and ${clean(project.matFloor) || 'default'} floor`,
    site: project.site ? `${clean(project.site.address) || 'project site'} (${Number(project.site.lat).toFixed(5)}, ${Number(project.site.lon).toFixed(5)})` : 'No site set',
    sun: `${seasonName}, ${formatHour(context.hours ?? 12.5)} solar time, ${clean(context.preset) || 'day'} lighting`,
  };
}

function shotDefinitions(project, facts, settings) {
  const projectName = clean(project.projectName) || 'Architectural Project';
  const rooms = facts.rooms.length ? facts.rooms : ['Main interior'];
  const keyRooms = rooms.slice(0, settings.duration >= 90 ? 3 : settings.duration >= 45 ? 2 : 1);
  const place = project.site ? `at ${facts.site}` : 'within the project context';
  const defs = [
    {
      title: 'Site and context reveal', kind: 'context',
      visual: `Open on a restrained establishing view of ${projectName} ${place}. Reveal the building in its setting before introducing the title.`,
      camera: 'Begin wide and composed; use a slow aerial or elevated lateral reveal with stable verticals and no sudden acceleration.',
      overlay: projectName,
      narration: `Every successful space begins with a clear response to its setting. Welcome to ${projectName}.`,
      prompt: 'Architectural establishing shot, gradual context reveal, natural perspective, no nearby buildings invented beyond the supplied site context.',
    },
    {
      title: 'Architectural arrival', kind: 'exterior',
      visual: `Approach the actual building envelope, showing ${facts.materials} and the relationship between walls, openings and ground.`,
      camera: 'Move at walking pace toward the entrance with a gentle forward dolly; keep the entrance readable and avoid wide-angle distortion.',
      overlay: 'A considered arrival',
      narration: `A considered arrival brings the architecture, material palette and landscape together into one clear first impression.`,
      prompt: 'Eye-level architectural approach, physically plausible dolly, preserve exact facade, entrance and opening positions.',
    },
    ...keyRooms.map((room, index) => ({
      title: `Key space: ${room}`, kind: 'interior',
      visual: `Present ${room} using only the supplied model/render geometry. Show its proportions, daylight and relationship to adjacent circulation.`,
      camera: index % 2 ? 'Slow lateral slider from a composed corner view; retain straight verticals.' : 'Gentle forward move through the doorway into a settled interior composition.',
      overlay: room,
      narration: `${room} is presented as part of a coherent spatial sequence, balancing practical use, natural light and a comfortable atmosphere.`,
      prompt: `Interior architectural shot of ${room}, realistic daylight and materials, no extra rooms, relocated doors, resized windows or changed proportions.`,
    })),
    {
      title: 'Plan to spatial experience', kind: 'diagram',
      visual: `Use the supplied 2D plan and matching 3D footage to explain how the spaces connect. Keep labels limited to actual room names: ${rooms.join(', ')}.`,
      camera: 'Begin with a clean top-down plan, then use a restrained match dissolve into the equivalent 3D view; preserve plan orientation and north.',
      overlay: `${rooms.length} named space${rooms.length === 1 ? '' : 's'} · one connected layout`,
      narration: `From plan to three dimensions, the layout remains legible: a connected sequence designed around movement, access and everyday use.`,
      prompt: 'Clean 2D-plan to 3D match transition, identical orientation and geometry, restrained architectural motion graphics, readable labels.',
    },
    {
      title: 'Light, material and atmosphere', kind: 'detail',
      visual: `Show close but readable material and daylight moments. Reference ${facts.sun}; do not misrepresent the selected sun direction.`,
      camera: 'Use two calm detail views or one slow pan across the actual wall/floor finish and a real opening; maintain consistent white balance.',
      overlay: 'Light · material · atmosphere',
      narration: `Daylight and material choices shape the atmosphere, giving each space a distinct yet coherent architectural character.`,
      prompt: 'Architectural material and daylight detail, realistic shadow movement only, hemisphere-correct light from the supplied project settings.',
    },
  ];
  if (project.parking || project.services?.electrical?.items?.length || project.services?.drainage?.items?.length) {
    defs.push({
      title: 'Supporting design systems', kind: 'systems',
      visual: `Briefly show only the systems present in the project${project.parking ? ', including the parking arrangement and traffic arrows' : ''}. Present these as schematic design proposals.`,
      camera: 'Use a clear elevated view with simple graphic highlights; avoid technical claims or dense schedules in the marketing cut.',
      overlay: 'Schematic design coordination',
      narration: `Supporting layouts add another layer of design thinking, subject to detailed coordination and professional approval.`,
      prompt: 'Clear architectural coordination overview, restrained diagram highlights, schematic status visible, no compliance or certification claim.',
    });
  }
  defs.push({
    title: 'Closing hero and invitation', kind: 'closing',
    visual: `Return to the strongest supplied exterior or interior view of ${projectName}. Hold long enough for the closing message and brand to read.`,
    camera: 'Use a slow, confident pull-back or a nearly locked hero frame; end with a clean fade rather than a rapid transition.',
    overlay: settings.cta,
    narration: `${projectName} is ready for the next conversation. ${settings.cta}`,
    prompt: 'Closing architectural hero shot, slow pull-back, natural premium finish, clean space for end-title and call to action.',
  });
  return defs;
}

function allocateShots(defs, duration) {
  const weights = defs.map(d => ({ context: 1.05, exterior: 1.15, interior: 1.15, diagram: 0.9, detail: 0.85, systems: 0.85, closing: 1.05 }[d.kind] || 1));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let cursor = 0;
  return defs.map((def, i) => {
    const start = cursor;
    cursor = i === defs.length - 1 ? duration : round(cursor + duration * weights[i] / totalWeight);
    return { ...def, number: i + 1, start, end: cursor, duration: round(cursor - start) };
  });
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

export function buildVideoCSV(packageData) {
  const header = ['Shot', 'Start', 'End', 'Duration seconds', 'Scene', 'Visual direction', 'Camera', 'On-screen text', 'Narration', 'AI video prompt'];
  const rows = packageData.shots.map(s => [s.number, videoTime(s.start), videoTime(s.end), s.duration, s.title, s.visual, s.camera, s.overlay, s.narration, s.prompt]);
  return '﻿' + [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function buildVideoSRT(packageData) {
  return packageData.shots.map((s, i) => {
    const text = packageData.settings.voice === 'none' ? s.overlay : s.narration;
    return `${i + 1}\n${srtTime(s.start)} --> ${srtTime(Math.max(s.start + 0.5, s.end - 0.15))}\n${text}\n`;
  }).join('\n');
}

/** Build a complete local pre-production package from actual project state. */
export function buildVideoPackage(project, settings = {}, context = {}) {
  const normalized = {
    purpose: PURPOSE[settings.purpose] ? settings.purpose : 'marketing',
    audience: clean(settings.audience) || 'Prospective customers',
    duration: clamp(Math.round(Number(settings.duration) || 60), 15, 180),
    aspect: ['16:9', '9:16', '1:1'].includes(settings.aspect) ? settings.aspect : '16:9',
    style: STYLE[settings.style] ? settings.style : 'cinematic',
    voice: settings.voice || 'warm',
    music: MUSIC[settings.music] ? settings.music : 'cinematic',
    cta: clean(settings.cta) || 'Book a private project consultation.',
    notes: clean(settings.notes),
  };
  const facts = projectFacts(project, context);
  const projectName = clean(project.projectName) || 'Architectural Project';
  const defs = shotDefinitions(project, facts, normalized);
  const shots = allocateShots(defs, normalized.duration);
  const voiceDirection = {
    warm: 'Warm, assured South African English narration; conversational, clear and unhurried.',
    professional: 'Neutral professional English narration; precise, confident and restrained.',
    none: 'No voiceover. Use the on-screen text as the narrative and allow the visuals and sound design to carry the film.',
  }[normalized.voice] || 'Warm, clear professional narration.';
  const frame = normalized.aspect === '16:9' ? '3840 × 2160 UHD master' : normalized.aspect === '9:16' ? '1080 × 1920 vertical master' : '1080 × 1080 square master';
  const aiGuardrail = 'Use the supplied ArchiStudio renders/model-derived footage as the architectural source of truth. Preserve the exact footprint, wall positions, openings, floor count, room proportions and orientation. Do not invent extra rooms, storeys, windows, doors, buildings, site features or dimensions.';

  const brief = `# VIDEO PRODUCTION PROMPT — ${projectName}

## Creative objective

Produce a world-class, credible architectural video of **${projectName}** for **${normalized.audience}**.
Objective: ${PURPOSE[normalized.purpose]}
Duration: **${normalized.duration} seconds** · Format: **${normalized.aspect}** · Visual direction: **${STYLE[normalized.style]}**.

## MASTER PROMPT — professional editor / AI video producer

Create a polished architectural film using the supplied ArchiStudio assets and the timed shot list below.
${aiGuardrail}
Establish context, move through arrival and actual key spaces, explain the plan, resolve on a strong hero frame and a legible call to action.
Use restrained, physically plausible camera motion; stable architectural verticals; natural perspective; coherent screen direction; realistic exposure and material response; seamless continuity between shots.
Avoid warped geometry, morphing walls, impossible camera paths, fake drone footage presented as surveyed context, excessive depth of field, aggressive speed ramps, gimmicky transitions, oversaturation, text over busy areas and unverified technical or compliance claims.
${normalized.notes ? `Project-specific direction from the architect/user: ${normalized.notes}` : 'No additional user direction supplied; do not infer extra architectural features.'}

## Project facts — use these, do not invent replacements

- Named spaces: **${facts.rooms.join(', ') || 'none supplied'}**.
- Model inventory: ${(project.walls || []).length} walls (${round(facts.wallLength)} m total modelled wall length), ${(project.doors || []).length} doors, ${(project.windows || []).length} windows.
- Dimensions / scope: ${facts.scale}. Model only the supplied scope.
- Materials: ${facts.materials}.
- Site: ${facts.site}.
- Sun / lighting reference: ${facts.sun}.
- Source viewport appearance: ${facts.appearance}; local raster preview, not a rendered film or calibrated lighting study.
- Region / production default: ${facts.region}; 25 fps unless the delivery destination specifies otherwise.
${project.parking ? `- Commercial parking: ${project.parking.field?.total ?? project.parking.bays?.length ?? 0} bays with ${project.parking.flow || 'selected'} circulation; schematic only.\n` : ''}
## Timed editor shot list

| Shot | Time | Scene | Visual and camera direction | On-screen text |
|---:|:---:|---|---|---|
${shots.map(s => `| ${s.number} | ${videoTime(s.start)}–${videoTime(s.end)} (${s.duration}s) | ${s.title} | ${s.visual} ${s.camera} | ${s.overlay} |`).join('\n')}

## Shot-by-shot AI video prompts

Attach the matching ArchiStudio PNG/clip for each shot. Generate short shots separately, select the most geometry-faithful take, then edit them together. Do not ask one AI generation to invent an entire fly-through.

${shots.map(s => `### ${s.number}. ${s.title} · ${videoTime(s.start)}–${videoTime(s.end)}\n\n**Prompt:** ${s.prompt} ${s.camera} ${STYLE[normalized.style]}. ${aiGuardrail}\n\n**${normalized.voice === 'none' ? 'Editor caption / text alternative' : 'Editor narration'}:** ${normalized.voice === 'none' ? s.overlay : s.narration}\n\n**Transition:** ${s.number === 1 ? 'Fade in from black.' : s.kind === 'diagram' ? 'Match dissolve from the preceding spatial view.' : s.kind === 'closing' ? 'Gentle cross-dissolve, then hold.' : 'Clean straight cut on a natural visual pause; optional 6-frame cross-dissolve only where continuity requires it.'}\n`).join('\n')}
## Narration and sound

- Narration direction: ${voiceDirection}
- Music: ${MUSIC[normalized.music]}
- Sound design: restrained exterior ambience, subtle entrance/room tone and soft transition accents. Do not add construction noises or voices that imply activities not shown.
- Mix: narration remains intelligible; target approximately **−14 LUFS integrated** for online delivery and **−1 dBTP** true peak. Verify on the destination platform.
- Music and stock assets must be properly licensed for the intended commercial use.

## Typography, branding and finishing

Use one clean sans-serif family, consistent title placement, high contrast and safe margins. Keep the opening title under three seconds and the final CTA visible for at least three seconds where the shot duration permits.
Use the supplied project logo/colours if available; otherwise use neutral white typography without inventing a brand.
Grade for natural materials and consistent shot-to-shot exposure. Preserve shadow direction and seasonal logic.
Deliver ${frame}, 25 fps, high-quality H.264 review file plus an editor master where requested; stereo 48 kHz audio. Include the supplied SRT captions and the CSV shot list in the edit handoff.

## Asset checklist before production

- [ ] Export/finalise the matching ArchiStudio exterior, interior and top/plan PNG references.
- [ ] Export GLB if a 3D artist will create controlled camera footage in Blender/Twinmotion/D5.
- [ ] Confirm that each shot uses the same current model revision.
- [ ] Supply logo, fonts, brand colours and licensed music where applicable.
- [ ] Verify project name, room labels, CTA and any public release of the site/address.
- [ ] Review every AI-generated frame for geometry drift before client delivery.

## Scope notice

This package is a locally generated **pre-production prompt and editing plan**, not a rendered video or an AI service integration. Architectural geometry remains provisional until checked against the current approved project source. AI video must be used only as a presentation layer and never to conceal design changes or claim construction/compliance accuracy.
`;
  return { settings: normalized, facts, shots, brief };
}
