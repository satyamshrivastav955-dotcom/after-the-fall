import Link from 'next/link';
import { InUniverse } from '@/components/ui/in-universe';
import { SiteFooter } from '@/components/sections/footer';

export default function NotFound() {
  return (
    <>
      <main id="main" className="plain-page container">
        <p className="label">404 · Page not found</p>
        <h1>Signal lost</h1>
        <p><InUniverse /> No transmission was recovered from this sector.</p>
        <p>This page doesn&rsquo;t exist. <Link href="/">Return to the archive</Link> or open the <Link href="/resume/">résumé</Link>.</p>
      </main>
      <SiteFooter />
    </>
  );
}
