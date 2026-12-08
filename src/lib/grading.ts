// A fixed, repeatable check for a written answer.
//
// The same notes and the same answer always produce the same score and verdict,
// because everything here is computed from the text — no language model is
// involved. The AI's opinion is shown separately as advisory feedback.

export type Verdict = 'Correct' | 'Partly correct' | 'Incorrect'

export interface Grade {
  verdict: Verdict
  /** 0–100, fixed for a given answer + notes. */
  score: number
  /** Share of the notes' key terms that appear in the answer (0–1). */
  coverage: number
  found: string[]
  missing: string[]
  factsFound: string[]
  factsMissing: string[]
  words: number
  sentences: number
  tips: string[]
}

const STOPWORDS = new Set(
  `the a an and or but if then than that this these those of to in on at for from with without by as is are was were be
  been being it its their there here what which who whom whose how why when where not no nor so such too very can could
  should would may might must do does did done have has had i you he she we they my your his her our them us me also
  more most other some any each every both few many much own same just only into over under about above below after
  before during between out up down off again further once because while all one two three use used using uses like
  example examples called also than then thus however therefore these those there they them`
    .split(/\s+/)
    .filter(Boolean),
)

const WORD_RE = /[a-z0-9\u00c0-\u024f][a-z0-9\u00c0-\u024f'’.-]*/g

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-z0-9\u00c0-\u024f\s'’.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function words(text: string): string[] {
  return normalize(text).match(WORD_RE) ?? []
}

function escapeRe(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function containsTerm(haystack: string, term: string): boolean {
  const re = new RegExp(`(^|[^a-z0-9\u00c0-\u024f])${escapeRe(term)}([^a-z0-9\u00c0-\u024f]|$)`)
  return re.test(haystack)
}

/** The ideas the notes keep returning to: the terms an answer should cover. */
export function keyTerms(notes: string, limit = 12): string[] {
  const counts = new Map<string, number>()
  for (const word of words(notes)) {
    if (word.length < 4 || /^\d/.test(word) || STOPWORDS.has(word)) continue
    counts.set(word, (counts.get(word) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word)
}

/** Numbers, percentages and dates from the notes, which a strong answer cites. */
export function facts(notes: string, limit = 8): string[] {
  const found = normalize(notes).match(/\b\d+(?:[.,]\d+)?\b/g) ?? []
  return [...new Set(found)].slice(0, limit)
}

export function gradeAnswer(notes: string, answer: string): Grade {
  const answerNorm = normalize(answer)
  const answerWords = words(answer)
  const sentences = (answer.match(/[.!?]+/g) ?? []).length

  const terms = keyTerms(notes)
  const found = terms.filter((term) => containsTerm(answerNorm, term))
  const missing = terms.filter((term) => !containsTerm(answerNorm, term))

  const coverage = terms.length
    ? found.length / terms.length
    : Math.min(1, answerWords.length / 40)

  const noteFacts = facts(notes)
  const factsFound = noteFacts.filter((fact) => containsTerm(answerNorm, fact))
  const factsMissing = noteFacts.filter((fact) => !containsTerm(answerNorm, fact))

  // Length: a descriptive answer is 4–6 sentences, roughly 40–150 words.
  const lengthScore =
    answerWords.length >= 60 ? 1 : answerWords.length >= 40 ? 0.8 : answerWords.length >= 20 ? 0.5 : answerWords.length >= 8 ? 0.25 : 0
  const structureScore = sentences >= 4 ? 1 : sentences >= 2 ? 0.6 : sentences === 1 ? 0.4 : 0
  const factScore = noteFacts.length ? Math.min(1, factsFound.length / Math.min(3, noteFacts.length)) : 1

  const score = Math.round(coverage * 60 + lengthScore * 20 + structureScore * 10 + factScore * 10)
  const verdict: Verdict = score >= 75 ? 'Correct' : score >= 45 ? 'Partly correct' : 'Incorrect'

  const tips: string[] = []
  if (answerWords.length < 40) {
    tips.push(`Write 4–6 full sentences — this answer has ${answerWords.length} word${answerWords.length === 1 ? '' : 's'}.`)
  }
  if (sentences < 4 && answerWords.length >= 40) {
    tips.push(`Break the answer into 4–6 sentences; this one has ${sentences}.`)
  }
  if (missing.length) {
    tips.push(`Bring in these terms from your notes: ${missing.slice(0, 5).join(', ')}.`)
  }
  if (noteFacts.length && !factsFound.length) {
    tips.push('Cite at least one number, date or formula that appears in your notes.')
  }
  if (!tips.length) {
    tips.push('Coverage, length and structure all check out — this matches the notes well.')
  }

  return {
    verdict,
    score,
    coverage,
    found,
    missing,
    factsFound,
    factsMissing,
    words: answerWords.length,
    sentences,
    tips,
  }
}
