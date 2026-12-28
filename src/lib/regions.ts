/** Broad on purpose: a region says "roughly there", never where someone lives. [name, lon, lat] */
export const REGIONS: [string, number, number][] = [
  ['Pacific North America', -122, 45], ['Mountain North America', -108, 42], ['Eastern North America', -77, 41], ['Mexico & Central America', -98, 19],
  ['The Caribbean', -72, 19], ['Northern Andes', -75, 3], ['Brazil', -47, -15], ['Southern Cone', -64, -34],
  ['British Isles', -3, 53], ['Nordics', 16, 61], ['Western Europe', 3, 47], ['Iberia', -5, 40], ['Central Europe', 16, 50], ['Italy & the Balkans', 16, 42],
  ['Eastern Europe', 30, 50], ['Türkiye & the Caucasus', 38, 40], ['North Africa', 8, 33], ['West Africa', 0, 9], ['East Africa', 37, 0], ['Southern Africa', 25, -28],
  ['Middle East', 46, 27], ['Central Asia', 68, 42], ['South Asia', 78, 21], ['Southeast Asia', 104, 11], ['Island Southeast Asia', 115, -3],
  ['China', 112, 32], ['Korea', 127, 37], ['Japan', 138, 36], ['Australia', 146, -33], ['Aotearoa & the Pacific', 174, -39],
]
export const LANGUAGES = ['English', 'Español', 'Français', 'Deutsch', 'Português', 'Italiano', 'Nederlands', 'Polski', 'Svenska', 'Türkçe', 'Русский', 'Українська', 'العربية', 'עברית', 'हिन्दी', 'বাংলা', 'اردو', 'தமிழ்', 'Bahasa Indonesia', 'Tiếng Việt', 'ไทย', '中文', '日本語', '한국어', 'Tagalog', 'Kiswahili']

export interface Place { name: string; at: [number, number]; made_up: boolean }
/** People who keep their region private get a made-up spot, and the app says so. */
export function placeOf(region: string | undefined, address: string): Place {
  const r = REGIONS.find(x => x[0] === region)
  if (r) return { name: r[0], at: [r[1], r[2]], made_up: false }
  const h = parseInt(address.slice(-6), 16) || 0, f = REGIONS[h % REGIONS.length]
  return { name: 'Somewhere', at: [f[1], f[2]], made_up: true }
}
/** Rough local hour at a longitude, for day and night on the road. */
export const hourAt = (lon: number, now: number) => (((new Date(now).getUTCHours() + new Date(now).getUTCMinutes() / 60 + lon / 15) % 24) + 24) % 24
export const nightAt = (lon: number, now: number) => { const h = hourAt(lon, now); return h >= 21.5 || h < 6 }
