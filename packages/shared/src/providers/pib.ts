/**
 * @file  packages/shared/src/providers/pib.ts
 * @area  Desk
 * @what  Desk headlines from the Press Information Bureau (PIB, Government of India) releases RSS (owner decision, 1 Dec 2026): an honest fetch (no browser disguise), a small RSS reader (title + link), English titles only, a market-relevant keyword filter, the source "PIB, Government of India", and the first time we saw a release as its time (the feed has no dates).
 */
/**
 * Terms: PIB's copyright policy lets its material be reproduced free of charge without prior approval, provided it is
 * reproduced accurately, not in a misleading context, and the source is prominently acknowledged; third-party material
 * is excluded. We show only the release title, the source and a link back to PIB.
 * Access: PIB's CDN refuses clients that identify themselves as programs (403 on 1 Dec 2026). We do not pretend to be a
 * browser; production needs PIB to allow our server. A 403 is reported as such and the Desk shows "Headlines unavailable".
 */
import type { NewsItem, NewsProvider } from './news';

export const PIB_RSS_URL = 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3';
export const PIB_SOURCE = 'PIB, Government of India';
export const PIB_USER_AGENT = 'PnLLens/1.0 (+https://pnllens.com; desk headlines)';

/** Releases a trader may care about: money, markets, the economy and their regulators (matched on the title, any case). */
export const PIB_MARKET_TERMS: [RegExp, string][] = [
  [/\bRBI\b|Reserve Bank/i, 'policy'], [/\bSEBI\b|securities and exchange board/i, 'policy'], [/monetary policy|repo rate/i, 'policy'],
  [/finance minist|Ministry of Finance|\bFM\b|Nirmala Sitharaman|Union Budget|\bbudget\b|fiscal deficit/i, 'macro'],
  [/\bGST\b|goods and services tax|income tax|\bCBDT\b|\bCBIC\b|customs dut|excise/i, 'macro'],
  [/inflation|\bCPI\b|\bWPI\b|consumer price|wholesale price|\bIIP\b|industrial production|\bGDP\b|national accounts|core (industries|sector)/i, 'macro'],
  [/trade deficit|merchandise (exports|trade)|\bexports?\b.*\bimports?\b|foreign trade|\bFDI\b|foreign (direct|portfolio) investment/i, 'macro'],
  [/crude|petroleum|\bLPG\b|natural gas|fuel price/i, 'commodity'], [/\bgold\b|sovereign gold bond|\bSGB\b/i, 'commodity'],
  [/\bbank(s|ing)?\b|\bNPA\b|insurance|\bIRDAI\b|pension fund|\bPFRDA\b|\bIFSC\b|GIFT City/i, 'policy'],
  [/disinvestment|\bDIPAM\b|\bPSU\b|public sector undertaking|\bCPSE\b|\bIPO\b|stock exchange|capital market/i, 'markets'],
  [/corporate affairs|\bMCA\b|insolvency|\bIBC\b|\bNCLT\b|competition commission|\bCCI\b/i, 'policy'],
  [/\bPMI\b|purchasing managers|unemployment|labour force survey|\bPLFS\b|employment data/i, 'macro'],
];

/** Mostly Devanagari or Urdu (Arabic script) letters: not the English feed. */
export function isEnglish(title: string): boolean {
  const letters = title.match(/\p{L}/gu) ?? [];
  if (!letters.length) return false;
  const other = letters.filter((c) => /[ऀ-ॿ؀-ۿ]/.test(c)).length;
  return other / letters.length < 0.2;
}

export function marketCategory(title: string): string | null {
  for (const [re, cat] of PIB_MARKET_TERMS) if (re.test(title)) return cat;
  return null;
}

const decode = (s: string) => s
  .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

/** The feed's items: title and link (PIB's feed has no dates). */
export function parsePibRss(xml: string): { title: string; link: string; prid: string | null }[] {
  const out: { title: string; link: string; prid: string | null }[] = [];
  for (const m of String(xml ?? '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const body = m[1];
    const title = decode(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1] ?? '');
    const link = decode(/<link\b[^>]*>([\s\S]*?)<\/link>/i.exec(body)?.[1] ?? '');
    if (!title || !/^https?:\/\//i.test(link)) continue;
    out.push({ title, link, prid: /[?&]PRID=(\d+)/i.exec(link)?.[1] ?? null });
  }
  return out;
}

/** The releases worth showing on the Desk, as headlines; the time is "now" (first seen; the store keeps the first). */
export function pibHeadlines(xml: string, now: Date): NewsItem[] {
  const seen = new Set<string>();
  const out: NewsItem[] = [];
  for (const it of parsePibRss(xml)) {
    if (!isEnglish(it.title)) continue;
    const category = marketCategory(it.title);
    if (!category) continue;
    // one release can appear under several links; PRID is the release
    const url = it.prid ? `https://pib.gov.in/PressReleasePage.aspx?PRID=${it.prid}` : it.link;
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ title: it.title, source: PIB_SOURCE, url, publishedAt: now, category });
  }
  return out;
}

export class PibRefused extends Error {}

export function pibProvider(opts: { url?: string; fetch?: typeof fetch; timeoutMs?: number } = {}): NewsProvider {
  const url = opts.url || PIB_RSS_URL, f = opts.fetch ?? fetch;
  return {
    name: 'pib',
    async fetch(_since, now) {
      const r = await f(url, { headers: { 'User-Agent': PIB_USER_AGENT, Accept: 'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8' },
        signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000), redirect: 'follow' });
      if (r.status === 403) throw new PibRefused('PIB refused access (HTTP 403); waiting for PIB to allow our server');
      if (!r.ok) throw new Error(`PIB answered HTTP ${r.status}`);
      const xml = await r.text();
      if (!/<rss\b|<channel\b/i.test(xml)) throw new Error('PIB did not send an RSS feed');
      return pibHeadlines(xml, now);
    },
  };
}
