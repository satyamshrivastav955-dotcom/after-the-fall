import { profile } from '@/content/profile';
import { SectionHead } from './section-head';

/**
 * 01 The Dead City: introduction and education.
 * The section is transparent and tall (~220vh) so Lane B's fixed 3D layer shows through and can scrub its
 * camera along it. Each panel has its own dark backing for legibility.
 */
export function DeadCity() {
  return (
    <section id="dead-city" data-scene="dead-city" className="scene scene--dead-city" aria-labelledby="dead-city-title">
      <div className="dead-city__track">
        <div className="record-panel dead-city__head">
          <SectionHead id="dead-city" titleId="dead-city-title" />
        </div>

        <article className="record-panel" aria-labelledby="subject-title">
          <div className="record-panel__top">
            <p className="label">About</p>
            <span className="stamp" aria-hidden="true">Recovered</span>
          </div>
          <h3 id="subject-title">Satyam Shrivastav</h3>
          <p>{profile.introduction}</p>
          <p>{profile.about}</p>
        </article>

        <article className="record-panel" aria-labelledby="education-title">
          <p className="label">Education record</p>
          <h3 id="education-title">Education</h3>
          {profile.education.map((entry) => (
            <dl className="record-fields" key={`${entry.institution}-${entry.degree}`}>
              <div><dt>Degree</dt><dd>{entry.degree}</dd></div>
              <div><dt>Institution</dt><dd>{entry.institution}</dd></div>
              {entry.location && <div><dt>Location</dt><dd>{entry.location}</dd></div>}
              <div><dt>Period</dt><dd>{entry.period}</dd></div>
              {entry.score && <div><dt>Score</dt><dd>{entry.score}</dd></div>}
            </dl>
          ))}
        </article>

        {profile.summary && (
          <article className="record-panel" aria-labelledby="summary-title">
            <p className="label">Field summary</p>
            <h3 id="summary-title">How I work</h3>
            <p>{profile.summary}</p>
            {profile.location && (
              <dl className="record-fields">
                <div><dt>Based in</dt><dd>{profile.location}</dd></div>
              </dl>
            )}
          </article>
        )}
      </div>
    </section>
  );
}
