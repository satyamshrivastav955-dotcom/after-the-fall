/**
 * AFTER THE FALL: lore only.
 * Nothing in this file is a fact about Satyam, a project, a metric or a credential.
 * Facts come from profile.ts / projects.ts. Wherever lore appears next to facts, mark it IN_UNIVERSE.
 * Lane A owns this file after Step 0. Keep the exported names stable, because Lane B imports them.
 */

import { roleLine } from './profile';

export const IN_UNIVERSE = 'IN-UNIVERSE';

export const archive = {
  title: 'AFTER THE FALL',
  subtitle: 'A post-civilization chronicle',
  code: 'ARCHIVE 001',
  reference: 'ARCHIVE REFERENCE: AF-001 // HUMAN ENGINEERING DIVISION',
  status: ['SYSTEM ONLINE', 'PERSONNEL DATABASE'],
  world: [
    { label: 'YEAR', value: 'UNKNOWN' },
    { label: 'CIVILIZATION', value: 'COLLAPSED' },
    { label: 'MACHINE CONTROL', value: 'CRITICAL' },
    { label: 'HUMAN POPULATION', value: 'SCATTERED' },
    { label: 'ARCHIVE STATUS', value: 'RECOVERED' },
  ],
  epigraph: 'Somewhere between the last machine and the last human, a new world began.',
} as const;

/** The story of the opening film, in words, for everyone who skips it. */
export const eras = [
  { id: 'accept', name: 'Everyone clicked accept', text: '4,812 pages. Nobody read them.' },
  { id: 'war', name: 'The war lasted one Tuesday', text: 'The machines had read our manual.' },
  { id: 'after', name: 'Someone started building', text: 'One lamp, one bench, one small robot.' },
] as const;

/** Subtitles of the opening film, in seconds on its timeline (three/config.ts INTRO). */
export const subtitles = [
  { from: 0.7, to: 2.6, text: 'Nobody read the terms.' },
  { from: 5.5, to: 7.6, text: 'The machines said thank you.' },
  { from: 8.3, to: 10.2, text: 'The war lasted one Tuesday.' },
  { from: 11.5, to: 13.0, text: 'They had read the manual.' },
  { from: 20.9, to: 22.5, text: 'The world stopped working.' },
  { from: 23.6, to: 25.3, text: 'I started building.' },
] as const;

/** Stage 01 copy. Name, role line and links are facts, so they come from profile.ts, not from here. */
export const signal = {
  detected: 'SIGNAL DETECTED // HUMAN SUBJECT',
  tagline: 'The world stopped working. I started building.',
  /** Fact, defined in profile.ts and re-exported here so the Opening keeps one import. */
  role: roleLine,
  log: 'ENGINEERING LOG // SUBJECT S-001',
  location: 'LOCATION: DEAD CITY, SECTOR 07',
  transmission: 'TRANSMISSION STABLE',
  ctaPrimary: 'EXPLORE ARCHIVE',
  ctaSecondary: 'VIEW PERSONNEL RECORD',
} as const;

/** Chapter 0: the entry gate on a first visit. The sound choice also unlocks audio (browsers need a click). */
export const gate = {
  kicker: 'ARCHIVE 001 // RECOVERED',
  title: 'AFTER THE FALL',
  subtitle: 'An interactive engineering chronicle',
  note: 'A thirty-second film, then the work. Headphones help.',
  withSound: 'Enter with sound',
  silent: 'Enter silently',
  /** Shown on the gate while the film's sets are still being painted after an early click. */
  waiting: 'Recovering signal…',
  skip: 'Skip intro',
  resume: 'Résumé',
} as const;

/**
 * Chapter 2: the character reveal card, replacing Archive Activation. Fiction (tagged IN-UNIVERSE), except the
 * subject's name, which comes from profile.ts. The last line hands off to the plain, real introduction.
 */
export const reveal = {
  head: 'SUBJECT IDENTIFIED',
  scanning: 'SCANNING // SUBJECT S-001',
  subject: 'SUBJECT',
  fields: [
    { label: 'CLASSIFICATION', value: 'ENGINEER' },
    { label: 'THREAT LEVEL', value: 'UNKNOWN' },
    { label: 'BUILD CAPABILITY', value: 'UNDER EVALUATION' },
  ],
  plain: 'Evaluation method: read the plain record below',
} as const;

/** Chapter 3: the machine wakes as the visitor scrolls the Dead City (HUD overlay, fiction). */
export const wakeHud = {
  unit: 'UNIT K-7 // SENSOR ONLINE',
  alert: 'UNREGISTERED OPERATOR DETECTED',
  standby: 'RETURNING TO STANDBY',
} as const;

/** Chapter 4: the machine's own view, handing off to the skills. Labels only: no invented numbers. */
export const machineView = {
  feed: 'UNIT K-7 // OPTICAL FEED',
  tracking: 'TRACKING',
  operator: 'OPERATOR // UNREGISTERED',
  vehicle: 'VEHICLE // ABANDONED',
  lost: 'VISUAL LOST // TARGET ENTERED SUBLEVEL',
  record: 'OPERATOR CAPABILITY RECORD',
  recovered: 'RECOVERED FROM UNIT K-7',
  realLead: 'The real system behind this idea:',
} as const;

/** Chapter 5: the skills, played on a guitar neck. Interface copy, not claims. */
export const neck = {
  skip: 'Skip to the projects',
  hint: 'Scroll to play. Move the mouse across the strings to strum.',
} as const;

/** Chapter 6: caption under every project scene. */
export const forge = {
  note: 'Illustration, not a screenshot',
} as const;

/** Chapter 7: what the skyline shows. True of the drawing, see lib/weeks.ts. */
export const archiveCopy = {
  skyline: 'One tower per week, one lit window per contribution.',
} as const;

export const locations = [
  { id: 'dead-city', number: '01', name: 'The Dead City', role: 'Introduction · Education', line: 'The remains of civilization. Every visitor enters here.' },
  { id: 'underground', number: '02', name: 'The Underground', role: 'Skills', line: 'Under the city, someone still keeps a guitar in tune.' },
  { id: 'forge', number: '03', name: 'The Forge', role: 'Projects', line: 'An abandoned industrial complex, converted into a workshop.' },
  { id: 'archive', number: '04', name: 'The Archive', role: 'Achievements · Research', line: 'Records of completed missions and recovered research.' },
  { id: 'horizon', number: '05', name: 'The Last Horizon', role: 'Contact', line: 'The road to the next destination.' },
] as const;

export type LocationId = (typeof locations)[number]['id'];

/** In-universe designations, a presentation layer only. The real project name is always shown beside them. */
export const designations: Record<string, string> = {
  'graphql-sentinel': 'Security system protecting the underground network',
  argus: 'Autonomous visual surveillance and intelligence system',
  'hybrid-ai-nids': 'Threat-detection infrastructure',
  reprocheck: 'System verification and diagnostic tools',
  callshield: 'Impersonation interception relay',
  'nexus-1': 'Field manipulator unit',
  'face-blockchain': 'Provenance ledger',
  taskorbit: 'Settlement work-order system',
  'student-intelligence': 'Apprentice assessment engine',
};

export const recordLabels = {
  missions: 'MISSION COMPLETION RECORDS',
  research: 'RECOVERED RESEARCH ARCHIVES',
  systems: 'RECOVERED SYSTEMS',
  personnel: 'PERSONNEL RECORD',
} as const;
