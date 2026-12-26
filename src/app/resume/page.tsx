import type { Metadata } from 'next';
import QRCode from 'qrcode';
import { profile } from '@/content/profile';
import { projects } from '@/content/projects';
import { ResumeView, type ResumeProject } from '@/components/resume/resume-view';
import { SiteFooter } from '@/components/sections/footer';

export const metadata: Metadata = {
  title: 'Résumé',
  description: `${profile.name}: ${profile.headline} Education, skills, projects, publications and achievements on one printable page.`,
  ...(profile.siteUrl ? { alternates: { canonical: '/resume/' } } : {}),
};

const firstSentence = (text: string) => `${text.split('. ')[0].replace(/\.$/, '')}.`;

export default async function ResumePage() {
  const resumeProjects: ResumeProject[] = projects.map((project) => ({
    id: project.id,
    number: project.number,
    name: project.name,
    subtitle: project.subtitle,
    bullets: project.resumeBullets ?? [firstSentence(project.summary)],
    stack: project.stack,
    link: project.repository ?? profile.siteUrl,
    group: project.group,
    team: Boolean(project.contribution),
  }));
  const qrSvg = profile.siteUrl
    ? await QRCode.toString(`${profile.siteUrl}/resume/`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#111111', light: '#00000000' } })
    : null;
  const vcardHref = profile.email || profile.siteUrl ? '/satyam-shrivastav.vcf' : null;

  return (
    <>
      <ResumeView projects={resumeProjects} qrSvg={qrSvg} resumeHref={profile.resume} vcardHref={vcardHref} />
      <SiteFooter />
    </>
  );
}
