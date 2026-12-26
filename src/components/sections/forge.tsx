import { projects } from '@/content/projects';
import type { ProofKind } from '@/content/types';
import { campLog, forge, recordLabels } from '@/content/world';
import { InUniverse } from '@/components/ui/in-universe';
import { ExternalLink } from '@/components/ui/external-link';
import { titleEm } from '@/components/ui/title-em';
import { LampCount } from '@/components/live/lamps';
import { Sticker } from '@/components/live/sticker';
import { Works } from '@/components/live/works';
import { SectionHead } from './section-head';

const proofLabel: Record<ProofKind, string> = {
  implementation: 'Implementation',
  experiment: 'Experiment',
  simulation: 'Simulation',
  roadmap: 'Roadmap',
  recognition: 'Recognition',
};

/** Where the words sit, so two neighbours never look alike. */
const layouts = ['low', 'side', 'flip'] as const;

/**
 * 03 The Forge: an index of all projects, then each one as its own full-screen chapter with a live scene
 * (components/live). Equal weight for all: same length, same facts, a different world each. A chapter opens with its
 * scene, its name and one line; the facts follow on a pane of glass as the visitor scrolls on.
 * The real name is the heading; what it did for the camp is a story, comes last and is always tagged.
 */
export function Forge() {
  return (
    <section id="forge" className="scene scene--flush forge" aria-labelledby="forge-title">
      <div className="container forge-head">
        <SectionHead id="forge" titleId="forge-title" />
        <div className="camp">
          <Sticker act="index" className="camp__scene" />
          <p className="camp__note">{forge.lamps} <b><LampCount total={projects.length} /></b></p>
        </div>
        <p className="forge-count"><InUniverse /> <span className="label">{recordLabels.systems}</span> <span className="label">· {projects.length} projects</span></p>
        <nav className="forge-index" aria-label="Projects">
          <ol>
            {projects.map((project) => (
              <li key={project.id} data-world={project.id}>
                <a href={`#system-${project.id}`}>
                  <span className="forge-index__num" aria-hidden="true">{project.number}</span>
                  <span className="forge-index__name">{project.name}</span>
                  <span className="forge-index__what">{project.subtitle}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>
      <Works>
        {projects.map((project, i) => (
          <article key={project.id} id={`system-${project.id}`} className="system-card" data-project={project.id} data-world={project.id} data-layout={layouts[i % layouts.length]}
            aria-labelledby={`system-${project.id}-name`} style={titleEm(project.name)}>
            <div className="system-card__stage">
              <canvas className="system-card__art" aria-hidden="true" />
              <div className="system-card__frame">
                <div className="system-card__aim" aria-hidden="true" />
                <header className="system-card__head">
                  <p className="system-card__meta"><b>{project.number} / {String(projects.length).padStart(2, '0')}</b><span>{project.category}</span></p>
                  <h3 id={`system-${project.id}-name`}>{project.name}</h3>
                  <p className="system-card__subtitle">{project.subtitle}</p>
                  <p className="system-card__links">
                    {project.repository && <ExternalLink href={project.repository}>Repository<span className="sr-only">: {project.name}</span></ExternalLink>}
                    {project.links?.map((link) => /^[#/]/.test(link.url) ? <a key={link.url} href={link.url}>{link.label}</a> : <ExternalLink key={link.url} href={link.url}>{link.label}<span className="sr-only">: {project.name}</span></ExternalLink>)}
                    {projects[i + 1] && <a className="system-card__next" href={`#system-${projects[i + 1].id}`}>Next: {projects[i + 1].name}</a>}
                  </p>
                </header>
                <div className="system-card__body">
                  <p className="system-card__tagline">{project.tagline}</p>
                  {project.install && <p className="system-card__install"><span>Try it</span> <code>{project.install}</code></p>}
                  <div className="system-card__proof">
                    <span className="system-card__proof-kind">Evidence · {proofLabel[project.proof.kind]}</span>
                    <p>{project.proof.text}</p>
                  </div>
                  <ul className="system-card__stack" aria-label={`${project.name} technology stack`}>
                    {project.stack.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                  {campLog[project.id] && (
                    <p className="system-card__iu"><InUniverse /> <span>{campLog[project.id]}</span></p>
                  )}
                </div>
                <p className="system-card__note" aria-hidden="true">{forge.note}</p>
              </div>
            </div>
          </article>
        ))}
      </Works>
    </section>
  );
}
