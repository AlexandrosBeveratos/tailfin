import type { WeatherPreset } from '@/contracts';
import { findLandmarkById } from './global-landmarks.catalog';
import { continentOf } from './world-tours.catalog';

export const FEATURED_IDS = [
  'bora-bora',
  'yellowstone-spring',
  'jungfrau-swiss-alps',
  'dubai-palm',
  'new-york-manhattan',
  'mount-everest',
  'paris-seine',
  'shanghai-lujiazui',
  'horseshoe-bend',
  'taj-mahal',
  'sydney-harbour',
  'golden-gate-sf-bay',
  'cape-of-good-hope',
  'baffin-island',
  'le-morne',
  'south-georgia',
  'grand-canyon',
  'geirangerfjord',
  'pyramids-of-giza',
  'mount-fuji',
  'rio-de-janeiro',
  'lofoten-islands',
  'santorini',
  'great-barrier-reef',
  'cape-town-table-mountain',
  'marina-bay',
  'taipei-basin',
  'kuala-lumpur',
  'thames-at-london',
  'brooklyn-bridge',
  'tokyo-skytree',
  'two-ifc',
  'singapore-flyer',
  'toronto-waterfront',
  'willis-tower',
  'empire-state-building',
  'downtown-seattle',
  'chicago-shoreline',
  'grand-teton',
  'crater-lake',
  'aitutaki-lagoon',
  'carlisle-bay',
  'guilin-yangshuo',
  'machu-picchu',
  'patagonia-fitz-roy',
  'svalbard-icefields',
  'twelve-apostles',
  'zhangjiajie',
  'victoria-harbour-hk',
  'oahu-diamond-head',
  'burj-khalifa',
  'pearl-doha',
] as const;

const previews = new Map<string, { rank: number; art: string }>();
for (const [rank, id] of FEATURED_IDS.entries()) {
  const place = findLandmarkById(id);
  const continent = place && continentOf(place);
  if (!continent) throw new Error('Missing continent for featured destination ' + id);
  const slug = continent.toLowerCase().replaceAll(' ', '-');
  previews.set(id, { rank, art: 'atlas/' + slug + '/' + id });
}

export const hasFlightImage = (id: string) => previews.has(id);
export const previewRank = (id: string) => previews.get(id)?.rank ?? FEATURED_IDS.length;

export function destinationArt(id: (typeof FEATURED_IDS)[number]): string;
export function destinationArt(id: string): string | undefined;
export function destinationArt(id: string) {
  return previews.get(id)?.art;
}

export const weatherArt = (id: WeatherPreset) => 'weather/' + id;
