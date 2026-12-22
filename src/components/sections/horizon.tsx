import Link from 'next/link';
import { profile } from '@/content/profile';
import { stats } from '@/content/stats';
import { signal } from '@/content/world';
import { ExternalLink } from '@/components/ui/external-link';
import { City } from '@/components/live/city';
import { Strings } from '@/components/live/strings';
import { contributionWeeks } from '@/lib/weeks';
import { SectionHead } from './section-head';

const display = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/** 05 The Last Horizon: the contact links strung like a guitar, then the sun comes up. Availability is shown only when it is set. */
export function Horizon() {
  const vcard = profile.email || profile.siteUrl ? '/satyam-shrivastav.vcf' : null;
  return (
    <section id="horizon" className="scene scene--flush horizon" aria-labelledby="horizon-title">
      <div className="container horizon__contact">
        <SectionHead id="horizon" titleId="horizon-title" />
        <h3 className="horizon__title">Get in touch</h3>
        {profile.availability && <p>{profile.availability}</p>}
        <Strings>
          <ul className="contact">
            {profile.email && (
              <li data-string=""><span>Email</span><a href={`mailto:${profile.email}`}>{profile.email}</a></li>
            )}
            {profile.codingProfiles.map((item) => (
              <li key={item.platform} data-string=""><span>{item.label}</span><ExternalLink href={item.url}>{display(item.url)}</ExternalLink></li>
            ))}
            <li data-string=""><span>Résumé</span><Link href="/resume/">Read the résumé</Link>{profile.resume && <a href={profile.resume} download>PDF</a>}</li>
            {vcard && <li data-string=""><span>vCard</span><a href={vcard} download>Save my contact</a></li>}
          </ul>
        </Strings>
      </div>
      <City className="dawn" weeks={contributionWeeks(stats.github)} dawn>
        <p className="dawn__line">{signal.tagline.split(/(?<=\.)\s+/).map((sentence) => <span key={sentence}>{sentence} </span>)}</p>
      </City>
    </section>
  );
}
