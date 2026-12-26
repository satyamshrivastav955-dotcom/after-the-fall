export type ProjectId = 'oculyx' | 'callshield' | 'graphql-sentinel' | 'hybrid-ai-nids' | 'nexus-1' | 'face-blockchain' | 'taskorbit' | 'student-intelligence' | 'worksthere' | 'after-the-fall';
export type ProjectGroup = 'Perception & AI' | 'Security systems' | 'Software & trust';
export type EvidenceKind = 'implementation' | 'experiment' | 'simulation' | 'roadmap';
/** Card-level evidence: either one of the evidence kinds, or a recognition such as a hackathon result. */
export type ProofKind = EvidenceKind | 'recognition';

export interface ArchitectureNode {
  name: string;
  detail: string;
}

export interface ProjectAsset {
  src: string;
  alt: string;
  caption: string;
  kind: 'screenshot' | 'video' | 'diagram';
  width: number;
  height: number;
  sourceUrl?: string;
  poster?: string;
}

export interface Project {
  id: ProjectId;
  number: string;
  name: string;
  subtitle: string;
  category: string;
  group: ProjectGroup;
  tagline: string;
  short: string;
  summary: string;
  overview: string[];
  stack: string[];
  features: string[];
  architecture: ArchitectureNode[];
  decisions: { title: string; text: string }[];
  evidence: { kind: EvidenceKind; title: string; text: string }[];
  /**
   * The single strongest evidence line for the Forge card. It must restate something already in `evidence`,
   * the repository docs or the profile (with the same hedge). It never adds a new claim.
   */
  proof: { kind: ProofKind; text: string };
  limitations: string;
  contribution?: string;
  /** Left out while the repository is private. */
  repository?: string;
  /** Curated résumé bullets. Falls back to the first sentence of the summary. */
  resumeBullets?: string[];
  related?: { label: string; url: string; description: string };
  /** Public pages besides the repository, shown next to it. */
  links?: { label: string; url: string }[];
  /** The command that runs it, for published tools. */
  install?: string;
  assets: ProjectAsset[];
  accent: string;
}

export interface TimelineEntry {
  title: string;
  organization: string;
  period: string;
  description: string;
  link?: string;
}

export interface Profile {
  name: string;
  initials: string;
  headline: string;
  introduction: string;
  about: string;
  summary?: string;
  email: string | null;
  location: string | null;
  availability: string | null;
  resume: string | null;
  siteUrl: string | null;
  links: { label: string; url: string }[];
  experience: TimelineEntry[];
  education: EducationEntry[];
  achievements: TimelineEntry[];
  certifications: Certification[];
  publications: Publication[];
  skillGroups: SkillGroup[];
  codingProfiles: CodingProfile[];
  interests: Interest[];
  openSource: OpenSourceEntry[];
}

export interface EducationEntry {
  degree: string;
  institution: string;
  location?: string;
  period: string;
  score?: string;
  summary?: string;
  coursework?: string[];
  link?: string;
}

export interface Certification {
  title: string;
  issuer: string;
  /** ISO year-month, e.g. 2026-06. */
  issued: string;
  credentialUrl?: string;
  credentialId?: string;
  lenses?: LensId[];
}

export type PublicationKind = 'journal' | 'conference' | 'preprint' | 'thesis' | 'patent' | 'talk' | 'article';

export interface Publication {
  title: string;
  kind: PublicationKind;
  venue: string;
  year: number;
  /** Leave undefined until the author list is confirmed; nothing is guessed. */
  authors?: string[];
  /** Case study this paper relates to. */
  project?: ProjectId;
  status?: 'published' | 'under review' | 'in preparation';
  abstract?: string;
  url?: string;
  doi?: string;
  lenses?: LensId[];
}

export interface SkillGroup {
  id: string;
  name: string;
  items: string[];
  lenses?: LensId[];
}

export interface CodingProfile {
  platform: 'github' | 'leetcode' | 'linkedin' | 'kaggle' | 'codeforces' | 'codechef' | 'hackerrank' | 'other';
  label: string;
  username: string;
  url: string;
}

export interface Interest {
  title: string;
  text: string;
  mark: string;
}

export type LensId = 'ai' | 'security' | 'software';

export interface OpenSourceEntry {
  project: string;
  title: string;
  description: string;
  url: string;
  /** State of the contribution as GitHub reports it. */
  status: 'merged' | 'open' | 'closed';
  period: string;
}
