import { profile } from '@/content/profile';
import { projects } from '@/content/projects';
import { machineView, neck } from '@/content/world';
import { Neck } from '@/components/strings/neck';
import { InUniverse } from '@/components/ui/in-universe';
import { SectionHead } from './section-head';

const argus = projects.find((project) => project.id === 'argus');

/**
 * 02 The Underground: the skills. The machine view (chapter 4) hands off here: the feed loses the Engineer as he
 * drops into the sublevel, and what it recovered is his capability record, which is the real skill groups, played
 * as notes along a guitar neck (components/strings). The fiction is the frame only (tagged IN-UNIVERSE); the
 * groups and items are facts from skills.ts.
 */
export function Underground() {
  return (
    <section id="underground" data-scene="underground" className="scene scene--solid scene--flush" aria-labelledby="underground-title">
      <Neck
        groups={profile.skillGroups}
        skip={neck.skip}
        hint={neck.hint}
        head={<SectionHead id="underground" titleId="underground-title" />}
        bar={<><span>{machineView.record} {'// '}{machineView.recovered}</span> <InUniverse /></>}
        foot={argus && (
          <p className="terminal__foot">
            {machineView.realLead}{' '}
            <a href={`#system-${argus.id}`}>{argus.name}<span className="terminal__sub"> · {argus.subtitle}</span> <span aria-hidden="true">→</span></a>
          </p>
        )}
      />
    </section>
  );
}
