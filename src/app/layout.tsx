import type { Metadata, Viewport } from 'next';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/caveat/500.css';
import './globals.css';
import './site.css';
import './works.css';
import './finale.css';
import './resume.css';
import { editorial, profile } from '@/content/profile';
import { SAMPLE } from '@/content/sample';
import { SiteNav } from '@/components/nav/site-nav';

export const metadata: Metadata = {
  title: { default: editorial.seo.title, template: '%s — Satyam Shrivastav' },
  description: editorial.seo.description,
  ...(profile.siteUrl ? { metadataBase: new URL(profile.siteUrl), alternates: { canonical: '/' } } : {}),
  // No og:image yet: the share image is cut from the approved Dead City poster in a later step.
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: editorial.seo.title,
    description: editorial.seo.description,
    siteName: profile.name,
    ...(profile.siteUrl ? { url: profile.siteUrl } : {}),
  },
  twitter: { card: 'summary', title: editorial.seo.title, description: editorial.seo.description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: '#101b22', colorScheme: 'dark' };

const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: profile.name,
  description: profile.introduction,
  ...(profile.siteUrl ? { url: profile.siteUrl } : {}),
  ...(profile.email ? { email: `mailto:${profile.email}` } : {}),
  sameAs: profile.links.map((link) => link.url),
  ...(profile.education.length ? { alumniOf: profile.education.map((entry) => ({ '@type': 'CollegeOrUniversity', name: entry.institution })) } : {}),
  knowsAbout: profile.skillGroups.flatMap((group) => group.items).slice(0, 16),
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const github = profile.codingProfiles.find((item) => item.platform === 'github')?.url ?? null;
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd).replace(/</g, '\\u003c') }} />
        <a className="skip-link" href="#main">Skip to content</a>
        {SAMPLE && <div className="sample-banner mono" role="note">SAMPLE DATA · PREVIEW ONLY</div>}
        <SiteNav githubUrl={github} />
        {children}
      </body>
    </html>
  );
}
