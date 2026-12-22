import type { Certification, Interest, Publication } from './types';

// Placeholder content that is added on top of your real records, to preview sections you have not filled yet.
// Enable with NEXT_PUBLIC_SAMPLE_DATA=1 (for example in .env.local). Nothing here is a real credential.
export const SAMPLE = process.env.NEXT_PUBLIC_SAMPLE_DATA === '1';

if (SAMPLE && process.env.VERCEL_ENV === 'production') {
  throw new Error('NEXT_PUBLIC_SAMPLE_DATA must not be enabled for a production deployment.');
}

const cert = (title: string, issuer: string, issued: string, extra: Partial<Certification> = {}): Certification => ({ title: `Sample · ${title}`, issuer, issued, ...extra });
export const sampleCertifications: Certification[] = [
  cert('Cloud Practitioner Essentials', 'Example Cloud', '2026-06', { credentialUrl: 'https://example.com/verify/1', lenses: ['software'] }),
  cert('Applied Machine Learning', 'Example Academy', '2026-04', { credentialUrl: 'https://example.com/verify/2', lenses: ['ai'] }),
  cert('Model Context Protocol Fundamentals', 'Example Labs', '2026-03', { credentialId: 'SAMPLE-0003', lenses: ['ai'] }),
  cert('Introduction to Generative AI', 'Example Academy', '2026-02', { credentialUrl: 'https://example.com/verify/4', lenses: ['ai'] }),
  cert('Network Security Basics', 'Example Security', '2025-11', { credentialUrl: 'https://example.com/verify/5', lenses: ['security'] }),
  cert('Java Programming', 'Example Coding', '2025-11', { credentialId: 'SAMPLE-0006' }),
  cert('Open Source Contributor', 'Example Foundation', '2025-10', { credentialUrl: 'https://example.com/verify/7' }),
  cert('Software Engineering Job Simulation', 'Example Forage', '2025-06', { credentialUrl: 'https://example.com/verify/8', lenses: ['software'] }),
  cert('Data Analysis with Python', 'Example Academy', '2025-06', { credentialUrl: 'https://example.com/verify/9', lenses: ['ai'] }),
  cert('Responsible AI', 'Example Labs', '2025-05', { credentialUrl: 'https://example.com/verify/10', lenses: ['ai'] }),
  cert('Remote Sensing Workshop', 'Example Institute', '2024-10', { credentialUrl: 'https://example.com/verify/11' }),
  cert('Geospatial Data Analysis', 'Example Institute', '2024-08', { credentialUrl: 'https://example.com/verify/12' }),
];

export const samplePublications: Publication[] = [
  { title: 'Sample: Explainable Risk Scoring With Decision-Level Fusion', kind: 'conference', venue: 'Example International Conference on Applied ML', year: 2026, authors: ['Satyam Shrivastav', 'A. Coauthor'], status: 'published', abstract: 'Placeholder abstract that shows how a publication card expands. Replace with the real abstract.', doi: '10.0000/example.2026.001', url: 'https://example.com/paper', lenses: ['ai', 'security'] },
  { title: 'Sample: A Preprint on Verified Evidence Pipelines', kind: 'preprint', venue: 'Example Preprint Server', year: 2026, authors: ['Satyam Shrivastav'], status: 'under review', url: 'https://example.com/preprint' },
];

export const sampleInterests: Interest[] = [
  { mark: 'TR', title: 'Trekking', text: 'Sample text. Long climbs, no notifications, and a clear head on the way down.' },
  { mark: 'RN', title: 'Running', text: 'Sample text. Thinking time, where stubborn problems tend to untangle.' },
  { mark: 'CH', title: 'Chess', text: 'Sample text. Slow positions, fast lessons, and a lot of humility.' },
  { mark: 'PH', title: 'Photography', text: 'Sample text. Concrete, glass, light, and the geometry of cities.' },
];

