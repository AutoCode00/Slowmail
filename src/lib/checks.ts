// Shared by the app and the Worker, so both sides always agree.
export type Finding = 'link' | 'email' | 'phone' | 'handle' | 'unkind'

const TLD = 'com|net|org|io|me|co|app|dev|xyz|ai|gg|ru|cn|uk|de|fr|es|it|nl|br|in|jp|kr|info|biz|link|site|online|shop|club|chat|to|ly|tv|eth'
// Case matters for the ending: "foo.com" is a link, "at noon.In the end" is a missing space.
const LINK = new RegExp(`([Hh][Tt][Tt][Pp][Ss]?:|\\b[Ww]{3}\\.|\\b[A-Za-z0-9][A-Za-z0-9-]*\\.(${TLD}|${TLD.toUpperCase()})\\b(?!\\.[a-z]))`)
const EMAIL = /[a-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[a-z0-9-]+\s*(\.|\(dot\)|\[dot\]|\sdot\s)\s*[a-z]{2,}|[a-z0-9._%+-]+\s+at\s+[a-z0-9-]+(\s+dot\s+|\s*[([]dot[)\]]\s*)[a-z]{2,}/i
const HANDLE = /(^|\s)@[a-z0-9_.]{3,}|\b(whats\s?app|telegram|insta(gram)?|snap(chat)?|discord|we\s?chat|signal|line id)\b\s*(:|is\b|me\b|@|-)/i
const DATE = /\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b|\b(1[89]|20)\d\d\s?[-–]\s?(1[89]|20)\d\d\b/g
const PHONE = /\+?\(?\d(?:[\s().-]{0,2}\d){7,14}/
const UNKIND = /\b(kys|kill (yourself|urself|you)|i('| wi)ll hurt you|(you|u)('| a)?re? (worthless|disgusting|subhuman)|go die|nudes?|sugar (baby|daddy)|sexting)\b/i

/** Contact details, for the first three letters and every postcard. */
export function contactIn(text: string): Finding | null {
  const t = text.normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, '')
  if (EMAIL.test(t)) return 'email'
  if (LINK.test(t)) return 'link'
  if (HANDLE.test(t)) return 'handle'
  if (PHONE.test(t.replace(DATE, ' '))) return 'phone'
  return null
}
export const unkindIn = (text: string): Finding | null => (UNKIND.test(text.normalize('NFKC')) ? 'unkind' : null)

export interface Postcard {
  v: 1
  nickname: string
  loves: [string, string, string]
  languages: string[]
  askMe: string
  /** A broad region the person chose to show, or '' */
  region: string
  /** Which of the six papers the card is drawn on */
  paper: number
  adult: true
}

const str = (x: unknown, max: number) => typeof x === 'string' && x.trim().length > 0 && x.length <= max

export function cardProblem(c: any): string | null {
  if (!c || c.v !== 1) return 'This is not a postcard.'
  if (c.adult !== true) return 'Slowmail is for people who are 18 or older.'
  if (!str(c.nickname, 24)) return 'Add a nickname, up to 24 characters.'
  if (!Array.isArray(c.loves) || c.loves.length !== 3 || !c.loves.every((l: unknown) => str(l, 40))) return 'Name three things you love, up to 40 characters each.'
  if (!Array.isArray(c.languages) || c.languages.length < 1 || c.languages.length > 5 || !c.languages.every((l: unknown) => str(l, 24))) return 'Pick one to five languages.'
  if (!str(c.askMe, 90)) return 'Finish the line “Ask me about…”, up to 90 characters.'
  if (typeof c.region !== 'string' || c.region.length > 32) return 'Pick a region from the list.'
  if (!Number.isInteger(c.paper) || c.paper < 0 || c.paper > 5) return 'Pick one of the six papers.'
  const all = [c.nickname, ...c.loves, ...c.languages, c.askMe]
  if (all.some(t => contactIn(t))) return 'Postcards are public, so leave out links, emails, phone numbers and handles.'
  if (all.some(t => unkindIn(t))) return 'That wording can’t go on the rack. Try a kinder version.'
  return null
}

export function lineProblem(line: string): string | null {
  if (!line.trim()) return 'Write one line first.'
  if (new TextEncoder().encode(line).length > 140) return 'Keep it to one line, about 140 characters.'
  if (contactIn(line)) return 'This line is public, so leave out links, emails and phone numbers.'
  if (unkindIn(line)) return 'That wording can’t be sent. Try a kinder version.'
  return null
}
