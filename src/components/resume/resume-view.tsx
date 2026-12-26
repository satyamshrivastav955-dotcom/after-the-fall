'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Download, Printer, UserPlus } from 'lucide-react';
import { profile } from '@/content/profile';
import { inLens, lenses, monthLabel, type Lens } from '@/lib/record';

export interface ResumeProject {
  id: string;
  number: string;
  name: string;
  subtitle: string;
  bullets: string[];
  stack: string[];
  /** The repository, or the site itself while there is no public one. */
  link: string | null;
  group: string;
  team: boolean;
}

interface ResumeViewProps {
  projects: ResumeProject[];
  qrSvg: string | null;
  resumeHref: string | null;
  vcardHref: string | null;
}

const display = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="resume-block">
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}

/**
 * Plain, ATS-friendly résumé: a single text column with semantic headings, no theme artwork, no images and no canvas.
 * Ported from PORTFOLIO; project names are plain text until the dossiers exist (Phase 04).
 */
export function ResumeView({ projects, qrSvg, resumeHref, vcardHref }: ResumeViewProps) {
  const [lens, setLens] = useState<Lens>('all');
  const lensGroup = lenses.find((item) => item.id === lens)?.group;
  const shownProjects = projects.filter((project) => !lensGroup || project.group === lensGroup);
  const shownSkills = profile.skillGroups.filter((group) => inLens(group, lens));
  const shownCertifications = profile.certifications.filter((item) => inLens(item, lens)).sort((a, b) => b.issued.localeCompare(a.issued));
  const shownPublications = profile.publications.filter((item) => inLens(item, lens));

  return (
    <main id="main" className="resume-page">
      <div className="resume-toolbar">
        <p className="resume-crumb"><Link href="/"><ArrowLeft size={14} aria-hidden="true" /> Back to the archive</Link></p>
        <div className="resume-lens">
          <span id="lens-label">Hiring for a specific role? Pick a lens:</span>
          <div className="resume-filter" role="group" aria-labelledby="lens-label">
            {lenses.map((item) => <button type="button" key={item.id} aria-pressed={lens === item.id} onClick={() => setLens(item.id)}>{item.label}</button>)}
          </div>
          <p className="sr-only" role="status">Showing {shownProjects.length} projects{lens !== 'all' ? ` for the ${lenses.find((item) => item.id === lens)?.label} lens` : ''}.</p>
        </div>
        <div className="resume-actions">
          {resumeHref && <a href={resumeHref} download><Download size={15} aria-hidden="true" /> Download PDF</a>}
          <button type="button" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Print / save as PDF</button>
          {vcardHref && <a href={vcardHref} download><UserPlus size={15} aria-hidden="true" /> Save my contact</a>}
        </div>
      </div>

      <article className="resume-sheet">
        <header className="resume-head">
          <div>
            <h1>{profile.name}</h1>
            <p className="resume-role">{profile.headline}</p>
            <ul className="resume-contact">
              {profile.location && <li>{profile.location}</li>}
              {profile.email && <li><a href={`mailto:${profile.email}`}>{profile.email}</a></li>}
              {profile.links.map((link) => (
                <li key={link.url}><a href={link.url} target="_blank" rel="noopener noreferrer">{link.label}: {display(link.url)}<span className="sr-only"> (opens in a new tab)</span></a></li>
              ))}
            </ul>
          </div>
          {qrSvg && (
            <figure className="resume-qr">
              <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <figcaption>Scan for the live version</figcaption>
            </figure>
          )}
        </header>

        <Block title="Summary"><p className="resume-summary">{profile.summary ?? `${profile.introduction} ${profile.about}`}</p></Block>

        {profile.experience.length > 0 && (
          <Block title="Experience">
            {profile.experience.map((entry) => (
              <article className="resume-entry" key={`${entry.organization}-${entry.title}`}>
                <span className="resume-date">{entry.period}</span>
                <div><h3>{entry.title}</h3><p className="resume-org">{entry.organization}</p><p>{entry.description}</p></div>
              </article>
            ))}
          </Block>
        )}

        {profile.education.length > 0 && (
          <Block title="Education">
            {profile.education.map((entry) => (
              <article className="resume-entry" key={`${entry.institution}-${entry.degree}`}>
                <span className="resume-date">{entry.period}</span>
                <div>
                  <h3>{entry.degree}</h3>
                  <p className="resume-org">{entry.institution}{entry.location ? ` · ${entry.location}` : ''}{entry.score ? ` · ${entry.score}` : ''}</p>
                  {entry.coursework && <p>{entry.coursework.join(' · ')}</p>}
                </div>
              </article>
            ))}
          </Block>
        )}

        {shownSkills.length > 0 && (
          <Block title="Skills">
            <dl className="resume-skills">
              {shownSkills.map((group) => <div key={group.id}><dt>{group.name}</dt><dd>{group.items.join(', ')}</dd></div>)}
            </dl>
          </Block>
        )}

        {shownProjects.length > 0 && (
          <Block title="Selected projects">
            {shownProjects.map((project) => (
              <article className="resume-entry" key={project.id}>
                <span className="resume-date">{project.number}</span>
                <div>
                  <h3>{project.name}<span className="resume-subtitle"> — {project.subtitle}</span>{project.team && <span className="resume-tag">Team project</span>}</h3>
                  <ul className="resume-bullets">{project.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
                  <p className="resume-stack">{project.stack.join(' · ')}</p>
                  {project.link && <a className="resume-repo" href={project.link} target="_blank" rel="noopener noreferrer">{display(project.link)}<ArrowUpRight size={13} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>}
                </div>
              </article>
            ))}
          </Block>
        )}

        {profile.openSource.length > 0 && (
          <Block title="Open source">
            {profile.openSource.map((item) => (
              <article className="resume-entry" key={item.url}>
                <span className="resume-date">{item.period}</span>
                <div>
                  <h3><a href={item.url} target="_blank" rel="noopener noreferrer">{item.project}<span className="sr-only"> (opens in a new tab)</span></a><span className="resume-subtitle"> — pull request, {item.status === 'closed' ? 'closed without merge' : item.status}</span></h3>
                  <p>{item.description}</p>
                </div>
              </article>
            ))}
          </Block>
        )}

        {shownCertifications.length > 0 && (
          <Block title="Certifications">
            <ul className="resume-list">
              {shownCertifications.map((item) => (
                <li key={`${item.title}-${item.issued}`}><span className="resume-date">{monthLabel(item.issued)}</span><span>{item.title}<em> · {item.issuer}</em></span></li>
              ))}
            </ul>
          </Block>
        )}

        {shownPublications.length > 0 && (
          <Block title="Publications">
            <ul className="resume-list">
              {shownPublications.map((item) => (
                <li key={item.title}><span className="resume-date">{item.year}</span><span>{item.title}<em> · {item.venue}{item.status && item.status !== 'published' ? ` (${item.status})` : ''}</em></span></li>
              ))}
            </ul>
          </Block>
        )}

        {profile.achievements.length > 0 && (
          <Block title="Achievements">
            <ul className="resume-list">
              {profile.achievements.map((item) => <li key={item.title}><span className="resume-date">{item.period}</span><span>{item.title}<em> · {item.organization}</em></span></li>)}
            </ul>
          </Block>
        )}

        <footer className="resume-foot">
          <span>{profile.siteUrl ? display(profile.siteUrl) : profile.name}</span>
          <span>Repository links are listed for every project.</span>
        </footer>
      </article>
    </main>
  );
}
