import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';

/** Off-site link: new tab, rel="noopener noreferrer", and a screen-reader note. */
export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={['ext-link', className].filter(Boolean).join(' ')}>
      {children}
      <ArrowUpRight size={14} aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
