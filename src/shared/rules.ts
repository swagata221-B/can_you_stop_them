/** Rules shared by the server and the game (must match public/engine.mjs and public/daily.mjs). */
export const TWIST_NAMES = [
  'Rush Hour',
  'Energy Storm',
  'Armored Robots',
  'Supercharged',
  'Combo Frenzy',
  'Supply Drop',
  'Glass Cannon',
  'Swarm',
  'Golden Robots',
  'Giant Robots',
  'Mini Swarm',
  'Lucky Cores',
  'Overclock',
  'Meteor Shower',
] as const
export const ARENA_NAMES = [
  'Clear Day',
  'Night Raid',
  'Monsoon Storm',
  'Heatwave',
  'Winter Fog',
] as const
/** The campus place under attack; must match PLACES in public/places.mjs. */
export const PLACE_NAMES = [
  'MIST Plaza',
  'Osmany Hall',
  'Sports Field',
  'Twin Towers Rooftop',
  'Central Library',
  'Faculty Towers',
  'Admin Courtyard',
  'Old Cafe Yard',
  'Muktomoncho',
  'Osmany Hall Road',
  'NDC Walk',
] as const
const PLACE_EXPANSION_DAY = '2026-12-03'
const PLACE_ROTATION = [5, 6, 7, 0, 8, 1, 9, 2, 10, 3, 4] as const
export const STARTERS = ['Fahim', 'Tether', 'Zub', 'Mushi'] as const
export const FIRST_DAY = '2026-11-11'
/** The subreddit's shared daily goal (robots stopped) and the bonus energy it unlocks for the next day. */
export const COMMUNITY_GOAL = 600
export const SHIELD_BONUS = 50
const DAY_MS = 86_400_000

export const utcDay = (ms: number = Date.now()): string =>
  new Date(ms).toISOString().slice(0, 10)
export const dayIndex = (date: string): number =>
  Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS)
export const previousDay = (date: string): string =>
  utcDay(Date.parse(`${date}T00:00:00Z`) - DAY_MS)
export const siegeNumber = (date: string): number =>
  dayIndex(date) - dayIndex(FIRST_DAY) + 1
const pick = <T>(list: readonly T[], date: string): T =>
  list[((dayIndex(date) % list.length) + list.length) % list.length] as T
export const twistName = (date: string): string => pick(TWIST_NAMES, date)
export const arenaName = (date: string): string => pick(ARENA_NAMES, date)
/** Keep the Daily Siege title in step with placeIndex() in public/places.mjs. */
export const placeName = (date: string): string => {
  const day = dayIndex(date)
  if (date >= PLACE_EXPANSION_DAY) {
    const offset = day - dayIndex(PLACE_EXPANSION_DAY)
    return PLACE_NAMES[PLACE_ROTATION[offset % PLACE_ROTATION.length] ?? 0]
  }
  const shifted = day + Math.floor(day / 5)
  return PLACE_NAMES[((shifted % 5) + 5) % 5] as string
}
/** Weekends (UTC) stack a second twist; must match twistsFor() in public/engine.mjs. */
export const isWeekend = (date: string): boolean =>
  [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay())
export const twistNames = (date: string): string[] => {
  const first = pick(TWIST_NAMES, date)
  if (!isWeekend(date)) return [first]
  const i = TWIST_NAMES.indexOf(first as (typeof TWIST_NAMES)[number])
  return [first, TWIST_NAMES[(i + 5) % TWIST_NAMES.length] as string]
}
export const postTitle = (date: string): string => {
  const twists = twistNames(date)
  return `Can You Stop Them? · Daily Siege #${siegeNumber(date)} · ${placeName(date)} · ${arenaName(date)} · ${twists.length > 1 ? `Double twist: ${twists.join(' + ')}` : `Twist: ${twists[0]}`}`
}

/** Real-world seasons (UTC month). Each one is a leaderboard season: winter runs Dec–Feb, spring Mar–May, monsoon Jun–Sep, autumn Oct–Nov. */
export const seasonOf = (date: string): {id: string; name: string} => {
  const year = Number(date.slice(0, 4))
  const month = Number(date.slice(5, 7))
  if (month === 12) return {id: `${year}-winter`, name: 'Winter'}
  if (month <= 2) return {id: `${year - 1}-winter`, name: 'Winter'}
  if (month <= 5) return {id: `${year}-spring`, name: 'Spring'}
  if (month <= 9) return {id: `${year}-monsoon`, name: 'Monsoon'}
  return {id: `${year}-autumn`, name: 'Autumn'}
}
