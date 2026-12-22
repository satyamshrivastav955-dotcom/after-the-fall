import type { CodingProfile, Profile } from './types';
import handles from './handles.json';
import { SAMPLE, sampleCertifications, sampleInterests, samplePublications } from './sample';
import { skillGroups } from './skills';

// One place to wire up public profiles: add a handle to handles.json and it appears in the
// contact section, command palette, résumé, structured data, and (for GitHub / LeetCode) the live stats.
const handleMap: Record<string, string | null> = handles;
const profileSources: { platform: CodingProfile['platform']; label: string; url: (handle: string) => string }[] = [
  { platform: 'github', label: 'GitHub', url: (handle) => `https://github.com/${handle}` },
  { platform: 'linkedin', label: 'LinkedIn', url: (handle) => `https://www.linkedin.com/in/${handle}/` },
  { platform: 'leetcode', label: 'LeetCode', url: (handle) => `https://leetcode.com/u/${handle}/` },
  { platform: 'codeforces', label: 'Codeforces', url: (handle) => `https://codeforces.com/profile/${handle}` },
  { platform: 'kaggle', label: 'Kaggle', url: (handle) => `https://www.kaggle.com/${handle}` },
];
const codingProfiles: CodingProfile[] = profileSources.flatMap(({ platform, label, url }) => {
  const username = handleMap[platform];
  return username ? [{ platform, label, username, url: url(username) }] : [];
});

export const profile: Profile = {
  name: 'Satyam Shrivastav',
  initials: 'SS',
  headline: 'Engineering intelligent systems for real-world problems.',
  introduction: 'I build AI systems, security tools, and full-stack products that connect intelligent reasoning with practical software engineering.',
  about: 'My work spans computer vision, efficient multimodal inference, cybersecurity, robotics simulation, explainable machine learning, and workflow automation.',
  summary: 'Python and machine-learning engineer studying Computer Engineering at VIT Pune. I build multi-model AI systems across security, voice, vision and robotics, favouring seeded, config-driven pipelines and held-out evaluation whose limits are written down. Comfortable with FastAPI services, pytest and Docker.',
  email: 'satyamshrivastav955@gmail.com',
  location: 'Pune, Maharashtra, India',
  availability: null, // REPLACE_ME: e.g. "Open to ML / backend internships from May 2027". Hidden while null.
  resume: null, // REPLACE_ME: after `npm run build && npm run resume:pdf`, set this to '/resume.pdf'.
  siteUrl: 'https://satyam-after-the-fall.vercel.app', // Production origin, without trailing slash. Turns on canonicals, share images, sitemap, and the résumé QR code.
  links: codingProfiles.map(({ label, url }) => ({ label, url })),
  codingProfiles,
  experience: [], // REPLACE_ME: internships or jobs: { title, organization, period, description }. Hidden while empty.
  education: [
    {
      degree: 'B.Tech, Computer Engineering',
      institution: 'Vishwakarma Institute of Technology (VIT), Pune',
      location: 'Pune, Maharashtra',
      period: '2024 — 2028',
      score: 'CGPA 8.62 / 10',
      // REPLACE_ME: coursework: ['Data Structures', 'Machine Learning', ...] if you want it listed.
    },
  ],
  achievements: [
    { title: 'Winner, Coimbatore Innovation Hackathon 2026', organization: 'Coimbatore Innovation Hackathon', period: '2026', description: 'Won with ARGUS, the offline AI video-intelligence system.' },
    { title: 'Winner, 1st rank in the NewGen AI track', organization: 'IKIGAI 2026, Indore', period: '2026', description: 'First rank with antAI, a real-time scam and voice-clone detection app.' },
  ],
  // REPLACE_ME: add `certifications: [{ title, issuer, issued: 'YYYY-MM', credentialUrl }]` when you have them. Hidden while empty.
  certifications: SAMPLE ? sampleCertifications : [],
  publications: [
    {
      title: 'Real-Time Hybrid AI Framework for Anomaly Detection in GraphQL APIs under Nested-Query Attacks',
      kind: 'conference', venue: 'ICNGCIS 2025 · CRC Press / Taylor & Francis', year: 2025, status: 'published', project: 'graphql-sentinel',
      // REPLACE_ME: authors: ['Satyam Shrivastav', ...co-authors], doi, url.
    },
    {
      title: 'MediSmart: Intelligent Symptom and Medication Management via Mobile and Web Platform',
      kind: 'conference', venue: 'ETMIS 2025 · Springer Nature', year: 2025, status: 'published',
      // REPLACE_ME: authors, doi, url.
    },
    {
      title: 'Personal Finance Tracker using OCR with Llama Vision',
      kind: 'conference', venue: 'ICAST-2024 · CRC Press', year: 2024, status: 'published',
      // REPLACE_ME: authors, doi, url.
    },
    {
      title: 'NASA Missions Dashboard (Streamlit + NASA APIs)',
      kind: 'journal', venue: 'Journal of Computer Science Engineering and Software Testing', year: 2026, status: 'published',
      // REPLACE_ME: authors, doi, url.
    },
    {
      title: 'Ensemble machine learning for semantic query threat detection in GraphQL APIs',
      kind: 'conference', venue: 'IET Conference Proceedings, Vol. 2026, Iss. 15, pp. 645–652', year: 2026, status: 'published', project: 'graphql-sentinel',
      authors: ['Siddesh Shirote', 'Satyam Shrivastav', 'Sujit Patil', 'Sarthak Tagalpallewar', 'Rashmi Kale'], doi: '10.1049/icp.2026.3968',
    },
    // REPLACE_ME: add further papers here.
    ...(SAMPLE ? samplePublications : []),
  ],
  skillGroups,
  interests: SAMPLE ? sampleInterests : [], // REPLACE_ME: hobbies and the person behind the code: { mark: 'TR', title: 'Trekking', text: 'One honest sentence.' }.
  openSource: [], // REPLACE_ME: add an entry once a contribution is accepted: { project, title, description, url, status: 'merged', period }.
};

/** Hero role line (a fact: B.Tech Computer Engineering, not "Computer Science"). world.ts re-exports it as signal.role. */
export const roleLine = 'Computer Engineering · Software Developer · AI Systems';

/** Site-level copy. The old "Engineering the Unseen" editorial copy and capability lists were retired with that theme. */
export const editorial = {
  seo: {
    title: 'Satyam Shrivastav — After the Fall',
    description: 'Engineering portfolio of Satyam Shrivastav, B.Tech Computer Engineering student at VIT Pune: AI systems, security tools and full-stack software, with nine projects documented alongside their evidence and limits.',
  },
};
