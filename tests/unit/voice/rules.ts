/**
 * Mallow's voice as checks (docs/design/VOICE.md, "Banned words and phrases" and "Length caps"). Import-free, so the
 * unit lint (tests/unit/voice-lint.test.ts) and the e2e specs (tests/e2e/voice-*.spec.ts) share it.
 */

/**
 * Where a line is read: the speech chip / thought bubble, Mallow's words on a card (a postcard, a pressed flower's
 * note), a calendar event, or Talk it through (the demo coach).
 */
export type VoiceKind = 'spoken' | 'card' | 'calendar' | 'coach';

/**
 * Length caps in characters, placeholders filled long. Spoken: the speech chip shows 2 lines (measured at 390×664:
 * 62 characters fit; 59 at 375 wide; 53 at 360 wide or 115 % text), so 56. Card: a postcard's or a pressed flower's
 * few words, 80. Calendar: the .ics description, 64. Coach: a chat reply, 170 (the intro 300).
 */
export const CAPS: Readonly<Record<VoiceKind, number>> = { spoken: 56, card: 80, calendar: 64, coach: 170 };
export const COACH_INTRO_CAP = 300;

/** A short spoken line: fits the chip's 2 lines even at 130 % text (measured: 45). */
export const SHORT_LINE = 45;
/** At least this share of spoken lines is short. */
export const SHORT_SHARE = 0.75;

/** The coach's literal safety sentence: the one place a clinical word is allowed (it must stay word for word). */
export const SAFETY_SENTENCE = 'I’m not a therapist, doctor, or emergency service';

/** Every banned word or phrase, by kind of problem. Matched case-insensitively. */
export const BANNED: Readonly<Record<string, readonly RegExp[]>> = {
  'other products': [
    /\bself[- ]?care\b/i,
    /\brest mode\b/i,
    /\bplanets?\b/i,
    /\bconsistency shapes\b/i,
    /\bshapes? the world\b/i,
    /\bco[sz]y\b/i,
    /\bno pressure\b/i,
    /\badventur\w*/i,
    /\bjourney\w*/i,
    /\bfar[- ]?away\b/i,
    /\b(finch|tamagotchi|habitails|habbie)\b/i,
  ],
  'therapy-speak': [
    /\bdeserv\w*/i,
    /\bgentle with yourself\b/i,
    /\bkind to yourself\b/i,
    /\byou(['’]ve)? got this\b/i,
    /\bheal(ing|s)?\b/i,
    /\bvalid(ate|ated|ates|ating|ation)?\b/i,
    /\b(safe|holding) space\b/i,
    /\bmindful\w*/i,
    /\bself[- ](love|compassion|worth)\b/i,
    /\binner child\b/i,
    /\bboundar(y|ies)\b/i,
    /\bnurtur\w*/i,
    /\bwell[- ]?being\b/i,
    /\bwellness\b/i,
    /\bmental health\b/i,
    /\bin the moment\b/i,
    /\bbe present\b/i,
    /\bmanifest\w*/i,
    /\bvibes?\b/i,
    /\bgratitude\b/i,
    /\bokay to not\b/i,
  ],
  hype: [
    /\bamazing\b/i,
    /\bawesome\b/i,
    /\bincredible\b/i,
    /\bepic\b/i,
    /\blegend(ary)?\b/i,
    /\bsuperstar\b/i,
    /\brock ?star\b/i,
    /\b(crush|kill)(ing|ed)? it\b/i,
    /\bslay\w*/i,
    /\bnailed it\b/i,
    /\bon fire\b/i,
    /\bunstoppable\b/i,
    /\bwoo+(hoo+)?\b/i,
    /\by+a+y+\b/i,
    /\byippee\b/i,
    /\bhooray\b/i,
    /\bwhe{2,}\b/i,
    /\bbest\b.{0,20}\bever\b/i,
    /\bproud\w*/i,
    /\bwell done\b/i,
    /\b(good|great|nice) (job|work)\b/i,
    /\blook at (you|us)\b/i,
    /\blevel(ed)? up\b/i,
    /\bcheer\w*/i,
  ],
  // b7 audit: Mallow notices; it never judges how much is enough (rule 4: "Small is enough today." graded the day). A
  // clause that ends on "is enough" or "is plenty" (a story's quantity, "There was enough wind for a kite.", is fine).
  evaluation: [/\b(?:is|are)\s+(?:enough|plenty)(?:\s+(?:today|for today|for now))?(?=\s*(?:[.!?…,;:]|$))/i],
  'guilt and pressure': [
    /\bmiss(ed|es|ing)?\b/i,
    /\bstreaks?\b/i,
    /\bin a row\b/i,
    /\bfail\w*/i,
    /\blost\b/i,
    /\blos(e|es|ing)\b/i,
    /\b(fall(ing|en)?|fell|get(ting)?|be|left) behind\b/i,
    /\btoo late\b/i,
    /\bbefore it['’]s\b/i,
    /\bonly \d+\b/i,
    /\b\d+ (left|to go)\b/i,
    /\brunning out\b/i,
    /\blast chance\b/i,
    /\bexpir\w*/i,
    /\bends? (soon|today|tonight)\b/i,
    /\blimited\b/i,
    /\bcountdown\b/i,
    /\bdeadline\w*/i,
    /\bhurry\w*/i,
    /\bwhere (were|did) you\b/i,
    /\bcome back\b/i,
    /\bbeen (away|a while)\b/i,
    /\blong time no see\b/i,
    /\bfinally\b/i,
    /\bwait(ed|ing)? for you\b/i,
    /\bi was waiting\b/i,
    /\blonely\b/i,
    /\ball alone\b/i,
    /\bsad(ly|ness)?\b/i,
    /\bworr(ied|y|ying)\b/i,
    /\b(scared|afraid)\b/i,
    /\bhungry\b/i,
    /\bstarv\w*/i,
    /\bsick\b/i,
    /\bwilt\w*/i,
    /\bdi(e|ed|es|ing)\b/i,
    /\bdead\b/i,
    /\bneglect\w*/i,
    /\babandon\w*/i,
    /\bguilt\w*/i,
    /\bashamed\b|\bshame\w*/i,
    /\bdisappoint\w*/i,
    /\bpunish\w*/i,
    /\bforg(o|e)t(ten)?\b/i,
  ],
  needy: [/\bneed you\b/i, /\bdon['’]t leave\b/i, /\bstay with me\b/i, /\bplay with me\b/i, /\bplease come\b/i, /\blove you\b/i],
  'second-person command': [
    /\byou (should|must|ought to)\b/i,
    /\byou (need|have) to\b/i,
    /\bdon['’]t forget\b/i,
    /\bremember to\b/i,
    /\bmake sure\b/i,
    /\bbe sure to\b/i,
    /\bkeep (going|it up)\b/i,
    /\bdon['’]t (stop|give up)\b/i,
    /\bnever give up\b/i,
    /\bpush (yourself|through)\b/i,
    /\bgo for it\b/i,
    /\btime (for|to) (bed|sleep)\b/i,
    /\bdo it now\b/i,
  ],
  diagnosis: [
    /\badhd\b/i,
    /\baut(ism|istic)\b/i,
    /\bneuro(divergen\w*|diverse|typical)\b/i,
    /\bexecutive (function|dysfunction)\w*/i,
    /\bdisorders?\b/i,
    /\bdiagnos\w*/i,
    /\bdepress(ed|ion|ive)\b/i,
    /\banxi(ety|ous)\b/i,
    /\bocd\b/i,
    /\bbipolar\b/i,
    /\bptsd\b/i,
    /\btrauma\w*/i,
    /\bdopamine\b/i,
    /\bhyperfocus\w*/i,
    /\bstim(s|ming)?\b/i,
    /\b(meltdown|shutdown)s?\b/i,
    /\bburn(ed|t)?[- ]?out\b/i,
    /\bsymptoms?\b/i,
    /\bspoon(ie| theory)\b/i,
    /\bpanic attacks?\b/i,
    /\btherap(y|ist|ists|eutic)\b/i,
    /\bclinical\w*/i,
  ],
  'baby talk': [
    /\btumm(y|ies)\b/i,
    /\byumm?y\b/i,
    /\bnight[- ]night\b/i,
    /\bnom\b/i,
    /\bteehee\b/i,
    /\bhe(he)+\b/i,
    /\bhee hee\b/i,
    /\bitty\b/i,
    /\bsleepyhead\b/i,
  ],
  'pet name': [/\b(buddy|pal|sweetie|sweetheart|darling|kiddo|champ)\b/i],
  idiom: [
    /\bmake a splash\b/i,
    /\bo['’]clock\b/i,
    /\bpiece of cake\b/i,
    /\bcloud nine\b/i,
    /\bhang in there\b/i,
    /\bshowing off\b/i,
    /\bsmall bites\b/i,
    /\bbattery is low\b/i,
    /\bstop and smell\b/i,
  ],
};

/** A question that asks the person to do something ("Ready for one small step?"): never in Mallow's own lines. */
const ASKS_YOU = /\b(ready|want|wanna|shall we|how about|why not|join me|can you)\b[^.!?]*\?/i;
// Pictographs (emoji): the app draws its own stickers.
const EMOJI = /\p{Extended_Pictographic}/u;

export interface VoiceProblem {
  rule: string;
  detail: string;
}

/** Everything wrong with one line, or [] when it reads as Mallow. `cap` overrides the kind's length cap. */
export function lintLine(line: string, kind: VoiceKind, cap: number = CAPS[kind]): VoiceProblem[] {
  const out: VoiceProblem[] = [];
  const add = (rule: string, detail: string) => out.push({ rule, detail });
  if (line.length > cap) add('length', `${line.length} > ${cap} characters`);
  const bangs = (line.match(/!/g) ?? []).length;
  if (bangs > 1) add('exclamation', `${bangs} exclamation marks (at most one)`);
  if (/!!|\?!|!\?/.test(line)) add('exclamation', 'doubled punctuation');
  if (EMOJI.test(line)) add('emoji', 'an emoji (the app draws stickers instead)');
  if (/['"]/.test(line)) add('typography', 'a straight apostrophe or quote (use ’ “ ”)');
  if (line !== line.trim() || /\s{2,}/.test(line)) add('spacing', 'extra spaces');
  if (!/[.!?…”:]$/.test(line)) add('ending', 'no closing punctuation');
  if (/\bMallow\b/.test(line)) add('name', 'says the companion’s name (people rename it)');
  if (kind !== 'coach' && ASKS_YOU.test(line)) add('asks you', 'a question that asks the person to do something');
  const text = line.replaceAll(SAFETY_SENTENCE, '');
  for (const [rule, patterns] of Object.entries(BANNED)) {
    for (const re of patterns) {
      const m = re.exec(text);
      if (m) add(rule, `“${m[0]}”`);
    }
  }
  return out;
}

/** Calm mode's low stimulation shows a line plainer (petLines.ts `plainLine`): every line must still read with "." */
export function readsPlain(plain: string): boolean {
  return !plain.includes('!') && !/[.?…]\.|\.\.(?!\.)/.test(plain);
}
