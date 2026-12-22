import Link from 'next/link';
import { profile } from '@/content/profile';
import { locations } from '@/content/world';

/** Site footer. Also the no-JavaScript menu target (#site-footer), so it repeats every primary link. */
export function SiteFooter() {
  const github = profile.codingProfiles.find((item) => item.platform === 'github');
  return (
    <footer id="site-footer" className="site-footer">
      <div className="container site-footer__inner">
        <p>© {new Date().getFullYear()} {profile.name}</p>
        <nav aria-label="Footer">
          <ul>
            {locations.map((location) => (
              <li key={location.id}><Link href={`/#${location.id}`}>{location.number} {location.name.replace(/^The /, '')}</Link></li>
            ))}
            <li><Link href="/resume/">Résumé</Link></li>
            <li><Link href="/credits/">Credits</Link></li>
            {github && <li><a href={github.url} target="_blank" rel="noopener noreferrer">GitHub<span className="sr-only"> (opens in a new tab)</span></a></li>}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
