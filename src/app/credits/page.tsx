import type { Metadata } from 'next';
import { credits, fontCredits, musicCredits, type Credit } from '@/content/credits';
import { ExternalLink } from '@/components/ui/external-link';
import { SiteFooter } from '@/components/sections/footer';

export const metadata: Metadata = {
  title: 'Credits',
  description: 'Music, third-party 3D models, textures, HDRIs and typefaces used on this site, with their creators and licences.',
};

function CreditList({ items }: { items: Credit[] }) {
  return (
    <ul className="credits-list">
      {items.map((item) => (
        <li key={`${item.source}-${item.asset}`}>
          <strong>{item.asset}</strong> by {item.creator} · {item.source} · {item.licenceUrl ? <ExternalLink href={item.licenceUrl}>{item.licence}</ExternalLink> : item.licence}
          <br />
          <span>Used in: {item.usedIn}{item.modifications ? `. Modified: ${item.modifications}` : ''}</span>
          <br />
          <ExternalLink href={item.url}>Source</ExternalLink>
        </li>
      ))}
    </ul>
  );
}

export default function CreditsPage() {
  return (
    <>
      <main id="main" className="plain-page container">
        <p className="label">Credits</p>
        <h1>Credits</h1>
        <p>Every third-party asset on this site is credited here with its creator, source and licence. The world&rsquo;s fiction, the code and the procedural 3D work are original.</p>
        <h2 className="label" style={{ marginTop: '2.5rem' }}>Music</h2>
        <CreditList items={musicCredits} />
        <h2 className="label" style={{ marginTop: '2.5rem' }}>3D models, textures and lighting</h2>
        {credits.length > 0
          ? <CreditList items={credits} />
          : <p>No third-party 3D assets are in use yet. Entries are added here as soon as an asset ships on the site.</p>}
        <h2 className="label" style={{ marginTop: '2.5rem' }}>Typefaces</h2>
        <CreditList items={fontCredits} />
      </main>
      <SiteFooter />
    </>
  );
}
