import type { LiveHadith, Narrator } from '../types';

const HADITH_CDN = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';

export function normalizeArabic(text: string): string {
  if (!text) return '';
  return text
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ParsedSanadMatn {
  sanad: string;
  matn: string;
  extractedNames: string[];
}

/**
 * Heuristic Arabic splitter separating Sanad (chain of narration) from Matn (Prophetic text).
 * Clearly marked in UI as experimental automated parsing.
 */
export function splitSanadAndMatn(arabicText: string): ParsedSanadMatn {
  if (!arabicText) return { sanad: '', matn: '', extractedNames: [] };

  // Common boundary phrases introducing the Prophetic speech/action
  const markers = [
    /يَقُولُ\s*:\s*["«]/,
    /قَالَ\s*:\s*["«]/,
    /قَالَ رَسُولُ اللَّهِ[\s\S]{0,45}?(?:يَقُولُ|قَالَ|:|«|")/,
    /سَمِعْتُ رَسُولَ اللَّهِ[\s\S]{0,45}?(?:يَقُولُ|قَالَ|:|«|")/,
    /أَنَّ رَسُولَ اللَّهِ[\s\S]{0,40}?صلى الله عليه وسلم/,
    /أَنَّ النَّبِيَّ[\s\S]{0,40}?صلى الله عليه وسلم/,
    /عَنِ النَّبِيِّ[\s\S]{0,40}?صلى الله عليه وسلم/,
    /عَنْ رَسُولِ اللَّهِ[\s\S]{0,40}?صلى الله عليه وسلم/,
    /صلى الله عليه وسلم\s*(?:قَالَ|يَقُولُ|:|،)/,
    /ﷺ\s*(?:قَالَ|يَقُولُ|:|،)/,
  ];

  let splitIdx = -1;
  for (const re of markers) {
    const m = re.exec(arabicText);
    if (m && m.index > 15 && m.index < arabicText.length - 12) {
      splitIdx = m.index + m[0].length;
      break;
    }
  }

  let sanad = '';
  let matn = arabicText;
  if (splitIdx > 0) {
    sanad = arabicText.slice(0, splitIdx).trim();
    matn = arabicText.slice(splitIdx).trim();
  }

  // Extract raw narrator phrases from the Sanad using word-bounded transmission verbs
  const extractedNames: string[] = [];
  if (sanad) {
    const plain = sanad
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/رضي الله عنه[ما]?|رحمه الله|صلى الله عليه وسلم|عليه السلام|ﷺ|على المنبر|رسول الله|النبي/g, ' ');
    const segments = plain.split(
      /(?:^|\s)(?:و?حدثنا|و?حدثني|و?أخبرنا|و?أخبرني|و?أنبأنا|و?أنبأني|سمعت|عن|قال\s*:?|يقول\s*:?|أنه سمع|أنها سمعت)(?:\s|$)/g
    );
    for (const seg of segments) {
      const cleaned = seg
        .replace(/[،,.;:()«»"\-ـ]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned.length >= 4 && cleaned.length <= 55) {
        const words = cleaned
          .split(' ')
          .filter((w) => w.length > 1 && !['قال', 'انه', 'انها', 'عن', 'من', 'في', 'علي', 'يعني', 'قالت', 'ان'].includes(w));
        if (words.length >= 1 && words.length <= 7) {
          extractedNames.push(cleaned);
        }
      }
    }
  }

  return { sanad, matn, extractedNames };
}

export interface MatchedChainLink {
  rawName: string;
  narrator: Narrator | null;
  confidence: 'exact' | 'alias' | 'partial' | 'unmatched';
}

export function buildNarratorLookup(narrators: Narrator[]) {
  const exactMap = new Map<string, Narrator>();
  const aliasMap = new Map<string, Narrator>();

  // Sort so Companions & Thiqa hubs with more students win ambiguous short names (e.g. يحيى بن سعيد الأنصاري, سفيان)
  const tierBoost = (g: string) => (g === 'companion' ? 400 : g === 'thiqa' ? 220 : g === 'saduq' ? 80 : 0);
  const sorted = [...narrators].sort(
    (a, b) => b.o.length * 2 + b.f.length + tierBoost(b.g) - (a.o.length * 2 + a.f.length + tierBoost(a.g))
  );

  for (const n of sorted) {
    const normN = normalizeArabic(n.n);
    if (normN && !exactMap.has(normN)) exactMap.set(normN, n);
    // Also index first 3 words of full name for clean matching (e.g. يحيى بن سعيد)
    const fnWords = normalizeArabic(n.fn).split(' ');
    if (fnWords.length >= 3) {
      const prefix3 = fnWords.slice(0, 3).join(' ');
      if (!aliasMap.has(prefix3)) aliasMap.set(prefix3, n);
    }
    for (const al of n.al) {
      const normAl = normalizeArabic(al);
      if (normAl && normAl.length >= 4 && !aliasMap.has(normAl)) {
        aliasMap.set(normAl, n);
      }
    }
    if (n.k) {
      const normK = normalizeArabic(n.k);
      if (normK && normK.length >= 5 && !aliasMap.has(normK)) {
        aliasMap.set(normK, n);
      }
    }
  }

  return { exactMap, aliasMap, sorted };
}

export function matchExtractedChain(
  rawNames: string[],
  lookup: ReturnType<typeof buildNarratorLookup>
): MatchedChainLink[] {
  const results: MatchedChainLink[] = [];
  const seenIds = new Set<number>();

  for (const raw of rawNames) {
    const norm = normalizeArabic(raw);
    if (!norm || norm.length < 3) continue;

    let match: Narrator | null = lookup.exactMap.get(norm) ?? null;
    let confidence: MatchedChainLink['confidence'] = match ? 'exact' : 'unmatched';

    if (!match) {
      match = lookup.aliasMap.get(norm) ?? null;
      if (match) confidence = 'alias';
    }

    if (!match && norm.length >= 6) {
      // Try first 3 words or substring on top narrators
      const words = norm.split(' ');
      const short3 = words.slice(0, 3).join(' ');
      const short2 = words.slice(0, 2).join(' ');
      match =
        lookup.exactMap.get(short3) ??
        lookup.aliasMap.get(short3) ??
        lookup.aliasMap.get(short2) ??
        null;
      if (match) confidence = 'partial';
    }

    if (match && seenIds.has(match.id)) continue;
    if (match) seenIds.add(match.id);
    results.push({ rawName: raw, narrator: match, confidence });
  }

  return results;
}

/**
 * Word-level diff between two Hadith texts (for Compare Narrations tool).
 */
export interface DiffToken {
  word: string;
  status: 'common' | 'only-left' | 'only-right' | 'moved';
}

export function diffHadithTexts(textA: string, textB: string): { left: DiffToken[]; right: DiffToken[] } {
  const wordsA = textA.trim().split(/\s+/).filter(Boolean);
  const wordsB = textB.trim().split(/\s+/).filter(Boolean);
  const normA = wordsA.map(normalizeArabic);
  const normB = wordsB.map(normalizeArabic);

  const setA = new Set(normA);
  const setB = new Set(normB);

  // LCS for order-preserving common tokens
  const m = normA.length;
  const n = normB.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (normA[i] && normA[i] === normB[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const lcsA = new Set<number>();
  const lcsB = new Set<number>();
  let i = 0,
    j = 0;
  while (i < m && j < n) {
    if (normA[i] && normA[i] === normB[j]) {
      lcsA.add(i);
      lcsB.add(j);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const left: DiffToken[] = wordsA.map((w, idx) => ({
    word: w,
    status: lcsA.has(idx) ? 'common' : setB.has(normA[idx]) ? 'moved' : 'only-left',
  }));
  const right: DiffToken[] = wordsB.map((w, idx) => ({
    word: w,
    status: lcsB.has(idx) ? 'common' : setA.has(normB[idx]) ? 'moved' : 'only-right',
  }));

  return { left, right };
}

/**
 * Live fetch for the full Six Books + Muwatta Malik from fawazahmed0/hadith-api (Unlicense jsDelivr CDN).
 */
interface BookBundle {
  metadata: {
    name: string;
    sections: Record<string, string>;
    section_details?: Record<string, { hadithnumber_first: number; hadithnumber_last: number }>;
  };
  hadiths: LiveHadith[];
}

const bookCache = new Map<string, BookBundle>();

export async function fetchBookEdition(bookId: string, lang: 'ara' | 'fra' | 'eng'): Promise<BookBundle | null> {
  // Tirmidhi does not have an open French edition on fawazahmed0/hadith-api yet
  if (bookId === 'tirmidhi' && lang === 'fra') return null;
  const key = `${lang}-${bookId}`;
  if (bookCache.has(key)) return bookCache.get(key)!;

  const res = await fetch(`${HADITH_CDN}/${key}.min.json`);
  if (!res.ok) return null;
  const data = (await res.json()) as BookBundle;
  bookCache.set(key, data);
  return data;
}

/**
 * Shortest undirected/directed path (BFS) between any two narrators in the Rijal graph.
 */
export function findShortestPath(
  startId: number,
  endId: number,
  byId: Map<number, Narrator>
): { path: number[]; directions: ('to-student' | 'to-teacher')[] } | null {
  if (startId === endId) return { path: [startId], directions: [] };
  const visited = new Set<number>([startId]);
  const parent = new Map<number, { prev: number; dir: 'to-student' | 'to-teacher' }>();
  const queue: number[] = [startId];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    const node = byId.get(cur);
    if (!node) continue;

    for (const nxt of node.o) {
      if (!visited.has(nxt) && byId.has(nxt)) {
        visited.add(nxt);
        parent.set(nxt, { prev: cur, dir: 'to-student' });
        if (nxt === endId) return reconstruct(endId, parent);
        queue.push(nxt);
      }
    }
    for (const nxt of node.f) {
      if (!visited.has(nxt) && byId.has(nxt)) {
        visited.add(nxt);
        parent.set(nxt, { prev: cur, dir: 'to-teacher' });
        if (nxt === endId) return reconstruct(endId, parent);
        queue.push(nxt);
      }
    }
  }
  return null;
}

function reconstruct(
  endId: number,
  parent: Map<number, { prev: number; dir: 'to-student' | 'to-teacher' }>
) {
  const path: number[] = [endId];
  const directions: ('to-student' | 'to-teacher')[] = [];
  let cur = endId;
  while (parent.has(cur)) {
    const p = parent.get(cur)!;
    path.push(p.prev);
    directions.push(p.dir);
    cur = p.prev;
  }
  path.reverse();
  directions.reverse();
  return { path, directions };
}
