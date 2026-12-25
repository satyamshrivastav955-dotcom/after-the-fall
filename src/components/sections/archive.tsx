import type { CSSProperties } from 'react';
import { profile } from '@/content/profile';
import { projects } from '@/content/projects';
import { stats } from '@/content/stats';
import { archiveCopy, recordLabels } from '@/content/world';
import { InUniverse } from '@/components/ui/in-universe';
import { ExternalLink } from '@/components/ui/external-link';
import { City } from '@/components/live/city';
import { Reel } from '@/components/live/reel';
import { Sticker } from '@/components/live/sticker';
import { contributionWeeks } from '@/lib/weeks';
import { SectionHead } from './section-head';
import { SleeveArt } from './sleeve-art';

const snapshotDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * 04 The Archive. Wins are gig posters slapped on a wall, publications are records in a crate that flip as you
 * scroll, and the coding snapshot is a skyline with one lit window per contribution. All of it is ordinary HTML first.
 */
export function Archive() {
  const { github, leetcode, generatedAt } = stats;
  return (
    <section id="archive" className="scene scene--flush archive" aria-labelledby="archive-title">
      <Reel className="wall">
        <div className="wall__stage">
          <div className="container wall__inner">
            <SectionHead id="archive" titleId="archive-title" />
            {profile.achievements.length > 0 && (
              <section className="wall__block" aria-labelledby="missions-title">
                <Sticker act="wall" className="mascot mascot--wall" />
                <h3 id="missions-title">Hackathon wins</h3>
                <p className="archive-lore"><InUniverse /> <span className="label">{recordLabels.missions}</span></p>
                <ul className="posters">
                  {profile.achievements.map((item, i) => (
                    <li key={item.title} className="poster" style={{ '--i': i } as CSSProperties}>
                      <div className="poster__sheet">
                        <span className="poster__burst" aria-hidden="true" />
                        <p className="poster__meta"><span>{item.organization}</span><span>{item.period}</span></p>
                        <h4>{item.title}</h4>
                        <p className="poster__text">{item.description}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </Reel>

      {profile.publications.length > 0 && (
        <Reel className="crate" beats={profile.publications.length}>
          <section className="crate__stage" aria-labelledby="research-title">
            <div className="crate__head">
              <p className="crate__now" aria-hidden="true" data-now="">1</p>
              <Sticker act="crate" className="mascot mascot--crate" />
              <h3 id="research-title">Publications</h3>
              <p className="archive-lore"><InUniverse /> <span className="label">{recordLabels.research}</span></p>
            </div>
            <ol className="crate__records">
              {profile.publications.map((item, i) => {
                const project = item.project ? projects.find((entry) => entry.id === item.project) : undefined;
                return (
                  <li key={item.title} className="sleeve" data-beat="" data-sleeve={i % 5} style={{ '--i': i } as CSSProperties}>
                    <span className="sleeve__disc" aria-hidden="true" />
                    <div className="sleeve__cover">
                      <SleeveArt index={i} />
                      <div className="sleeve__words">
                        <h4>{item.title}</h4>
                        <p className="sleeve__meta">{item.venue}</p>
                        <p className="sleeve__meta">{item.year} · {item.kind}{item.status && item.status !== 'published' ? ` · ${item.status}` : ''}</p>
                        {item.authors && <p className="sleeve__meta">{item.authors.join(', ')}</p>}
                        {(item.doi || item.url || project) && (
                          <p className="sleeve__links">
                            {item.doi && <ExternalLink href={`https://doi.org/${item.doi}`}>DOI {item.doi}</ExternalLink>}
                            {!item.doi && item.url && <ExternalLink href={item.url}>Paper</ExternalLink>}
                            {project && <a href={`#system-${project.id}`}>Related project: {project.name}</a>}
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </Reel>
      )}

      {(github || leetcode) && generatedAt && (
        <City className="skyline" weeks={contributionWeeks(github)}>
          <section className="container skyline__copy" aria-labelledby="activity-title">
            <h3 id="activity-title" className="sr-only">Coding activity</h3>
            <dl className="skyline__stats">
              {github && (
                <div>
                  <dt>GitHub contributions</dt>
                  <dd className="skyline__big"><span className="skyline__real">{github.total.toLocaleString('en-US')}</span><span className="skyline__count" data-count="" aria-hidden="true">{github.total.toLocaleString('en-US')}</span></dd>
                  <dd>last 12 months · @{github.username}</dd>
                </div>
              )}
              {leetcode && (
                <div>
                  <dt>LeetCode solved</dt>
                  <dd className="skyline__big">{leetcode.solved.all}</dd>
                  <dd>{leetcode.solved.easy} easy · {leetcode.solved.medium} medium · {leetcode.solved.hard} hard</dd>
                </div>
              )}
            </dl>
            <p className="skyline__note"><span className="skyline__key">{archiveCopy.skyline} </span>Snapshot of public profile data taken {snapshotDate(generatedAt)}; not live.</p>
          </section>
        </City>
      )}
    </section>
  );
}
