import { FilmMount } from '@/components/film/film-mount';
import { Opening } from '@/components/opening/opening';
import { SignalControls } from '@/components/opening/opening-client';
import { DeadCity } from '@/components/sections/dead-city';
import { Underground } from '@/components/sections/underground';
import { Forge } from '@/components/sections/forge';
import { Archive } from '@/components/sections/archive';
import { Horizon } from '@/components/sections/horizon';
import { SiteFooter } from '@/components/sections/footer';
import { SmoothScroll } from '@/components/ui/smooth-scroll';

// Order is part of the lane contract (docs/pipeline.md):
// <FilmMount/> (fixed picture: the opening film, then the walk) → #top Opening → 01–05 sections.
// The earlier 3D street (components/three/experience*, components/story) is no longer mounted.
// <SignalControls/> is fixed (bottom-right) and sits outside #top: the opening isolates its own stacking context,
// so inside it the later sections would paint over the controls. In the DOM it follows the opening (tab order).
export default function Home() {
  return (
    <>
      <SmoothScroll />
      <FilmMount />
      <main id="main">
        <Opening />
        <SignalControls />
        <DeadCity />
        <Underground />
        <Forge />
        <Archive />
        <Horizon />
      </main>
      <SiteFooter />
    </>
  );
}
