'use client';

import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { archive, locations } from '@/content/world';

interface SiteNavProps {
  githubUrl: string | null;
}

/**
 * Persistent primary navigation.
 * - Desktop: always-visible link row.
 * - Narrow screens: a disclosure menu once hydrated. Without JavaScript a plain "Menu" link jumps to the
 *   footer, which repeats every link, so nothing depends on scripts.
 * Section links are absolute (/#id), so they also work from /resume and /credits.
 */
export function SiteNav({ githubUrl }: SiteNavProps) {
  const pathname = usePathname();
  const home = pathname === '/';
  const menuId = useId();
  const [hydrated, setHydrated] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time switch from the no-JS fallback after hydration
  useEffect(() => { setHydrated(true); }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Mark the section currently in view.
  useEffect(() => {
    if (!home || typeof IntersectionObserver === 'undefined') return;
    const sections = locations.map((location) => document.getElementById(location.id)).filter((el): el is HTMLElement => Boolean(el));
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [home]);

  const close = () => setOpen(false);

  return (
    <header className="site-nav">
      <div className="site-nav__inner">
        <Link className="site-nav__brand" href="/#top" onClick={close}>
          <strong>{archive.title}</strong>
          <span>{archive.code}</span>
        </Link>
        {!hydrated && <a className="site-nav__fallback" href="#site-footer">Menu</a>}
        <button
          type="button"
          className="site-nav__toggle"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((value) => !value)}
          hidden={!hydrated}
        >
          {open ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
          MENU
        </button>
        <nav id={menuId} className="site-nav__menu" aria-label="Primary" data-open={String(hydrated && open)}>
          <ul className="site-nav__links">
            {locations.map((location) => (
              <li key={location.id}>
                <Link href={`/#${location.id}`} onClick={close} aria-current={home && active === location.id ? 'true' : undefined}>
                  <span className="site-nav__num">{location.number}</span>
                  {location.name.replace(/^The /, '')}
                </Link>
              </li>
            ))}
            {githubUrl && (
              <li className="site-nav__sep">
                <a href={githubUrl} target="_blank" rel="noopener noreferrer" onClick={close}>
                  GitHub<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            )}
            <li><Link href="/#horizon" onClick={close}>Contact</Link></li>
            <li><Link className="site-nav__cta" href="/resume/" onClick={close}>Résumé</Link></li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
