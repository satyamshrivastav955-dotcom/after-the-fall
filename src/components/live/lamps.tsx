'use client';

import { useSyncExternalStore } from 'react';
import { camp } from './camp';

/** "3 / 10": how many of the lamps are on. */
export function LampCount({ total }: { total: number }) {
  const count = useSyncExternalStore(camp.subscribe, camp.count, () => 0);
  return <>{count} / {total}</>;
}
