import { profile } from '@/content/profile';

// Static export: route handlers must be explicitly static (node_modules/next/dist/docs/app/guides/static-exports.md).
export const dynamic = 'force-static';

const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/[,;]/g, (match) => `\\${match}`).replace(/\n/g, '\\n');

/** "City, Region, Country" → ADR fields (PO box;extended;street;locality;region;postal code;country). */
function address(location: string) {
  const [locality = '', region = '', country = ''] = location.split(',').map((part) => escape(part.trim()));
  return `;;;${locality};${region};;${country}`;
}

export function GET() {
  const [given, ...rest] = profile.name.split(' ');
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escape(rest.join(' '))};${escape(given)};;;`,
    `FN:${escape(profile.name)}`,
    ...(profile.email ? [`EMAIL;TYPE=INTERNET:${profile.email}`] : []),
    ...(profile.siteUrl ? [`URL:${profile.siteUrl}`] : []),
    ...profile.links.map((link) => `URL;TYPE=${escape(link.label)}:${link.url}`),
    ...(profile.location ? [`ADR;TYPE=HOME:${address(profile.location)}`] : []),
    `NOTE:${escape(profile.headline)}`,
    'END:VCARD',
  ];
  return new Response(`${lines.join('\r\n')}\r\n`, {
    headers: { 'content-type': 'text/vcard; charset=utf-8', 'content-disposition': 'attachment; filename="satyam-shrivastav.vcf"' },
  });
}
