/** Record-sleeve artwork, one per publication. Decorative: drawn from what the paper is about, with no data in it. */
const art = [
  // Nested queries.
  <g key="nested" fill="none" stroke="currentColor" strokeWidth="5">{Array.from({ length: 11 }, (_, i) => <rect key={i} x={20 + i * 14} y={20 + i * 17} width={360 - i * 32} height={360 - i * 32} transform={`rotate(${i * 4} 200 200)`} />)}</g>,
  // Medication: capsules on a grid.
  <g key="pills">{Array.from({ length: 16 }, (_, i) => { const x = 50 + (i % 4) * 100; const y = 50 + Math.floor(i / 4) * 100; const turn = (i * 47) % 180; return <g key={i} transform={`rotate(${turn} ${x} ${y})`}><rect x={x - 38} y={y - 17} width="76" height="34" rx="17" fill="none" stroke="currentColor" strokeWidth="4" /><path d={`M${x} ${y - 17}h21a17 17 0 0 1 0 34h-21z`} fill="currentColor" /></g>; })}</g>,
  // A receipt being read.
  <g key="receipt"><path d="M90 0V330l20 22 20-22 20 22 20-22 20 22 20-22 20 22 20-22 20 22 20-22 20 22 20-22V0z" fill="currentColor" />{Array.from({ length: 12 }, (_, i) => <rect key={i} x="115" y={30 + i * 24} width={i % 3 === 2 ? 170 : 90 + ((i * 53) % 60)} height="9" fill="var(--sleeve)" />)}<rect x="40" y="172" width="320" height="6" fill="var(--sleeve-2)" /></g>,
  // Orbits.
  <g key="orbit"><circle cx="200" cy="215" r="105" fill="currentColor" /><g fill="none" stroke="var(--sleeve-2)" strokeWidth="7"><ellipse cx="200" cy="215" rx="190" ry="46" transform="rotate(-20 200 215)" /><ellipse cx="200" cy="215" rx="178" ry="30" transform="rotate(38 200 215)" /></g><circle cx="368" cy="148" r="15" fill="var(--sleeve-2)" /><circle cx="58" cy="108" r="9" fill="var(--sleeve-2)" /></g>,
  // An ensemble: many voices, one line.
  <g key="ensemble" fill="none" stroke="currentColor">{Array.from({ length: 13 }, (_, i) => <path key={i} strokeWidth={i === 6 ? 14 : 4} stroke={i === 6 ? 'var(--sleeve-2)' : undefined} d={`M0 ${20 + i * 30}C130 ${20 + i * 30} 130 200 250 200S330 ${110 + i * 15} 400 ${110 + i * 15}`} />)}</g>,
];

export function SleeveArt({ index }: { index: number }) {
  return <svg className="sleeve__art" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">{art[index % art.length]}</svg>;
}
