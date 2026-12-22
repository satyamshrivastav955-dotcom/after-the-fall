import { locations, type LocationId } from '@/content/world';
import { InUniverse } from '@/components/ui/in-universe';

/** Section heading: the real role first, then the location name, with its lore line tagged IN-UNIVERSE. */
export function SectionHead({ id, titleId }: { id: LocationId; titleId: string }) {
  const location = locations.find((item) => item.id === id);
  if (!location) return null;
  return (
    <header className="section-head">
      <p className="section-head__role">{location.number} · {location.role}</p>
      <h2 id={titleId}><span className="section-head__num">{location.number}</span>{' '}{location.name}</h2>
      <p className="section-head__lore"><InUniverse /> <em>{location.line}</em></p>
    </header>
  );
}
