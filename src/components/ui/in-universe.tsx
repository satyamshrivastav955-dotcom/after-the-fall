import { IN_UNIVERSE } from '@/content/world';

/** Visible marker for fiction. Facts never carry it. */
export function InUniverse() {
  return <span className="tag-iu" data-in-universe="">{IN_UNIVERSE}</span>;
}
