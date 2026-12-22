import type { MetadataRoute } from 'next';
import { profile } from '@/content/profile';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  if (!profile.siteUrl) return []; // REPLACE_ME: set profile.siteUrl to the production origin to emit real URLs.
  return [
    { url: profile.siteUrl, changeFrequency: 'monthly', priority: 1 },
    { url: `${profile.siteUrl}/resume/`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${profile.siteUrl}/credits/`, changeFrequency: 'yearly', priority: 0.2 },
  ];
}
