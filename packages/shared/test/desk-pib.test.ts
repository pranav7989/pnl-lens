/**
 * @file  packages/shared/test/desk-pib.test.ts
 * @area  Tests
 * @what  PIB headlines: the RSS reader (title, link, PRID, CDATA, entities, items without a link), English only (the Hindi feed PIB sent on 1 Dec 2026 gives nothing), the market filter, one release once, the source "PIB, Government of India", first-seen time, an honest request (our own User-Agent) and a 403 reported as a refusal, NEWS_PROVIDER=pib, nothing stored but the headline, and no advice wording.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parsePibRss, pibHeadlines, pibProvider, isEnglish, marketCategory, PIB_SOURCE, PIB_USER_AGENT, PibRefused } from '../src/providers/pib';
import { cleanHeadline, newsProvider } from '../src/providers/news';
import { isAdvice } from '../src/plan/templates';

const fx = (n: string) => fs.readFileSync(path.join(__dirname, 'fixtures', n), 'utf8');
const NOW = new Date('2026-12-01T03:00:00Z');

describe('PIB feed', () => {
  it('reads title and link of each item (CDATA, entities); items without a link are skipped', () => {
    const items = parsePibRss(fx('pib-releases-english-sample.xml'));
    expect(items).toHaveLength(7);
    expect(items[1]).toEqual({ title: 'Sample: All India Consumer Price Index & inflation for November 2026', link: 'https://pib.gov.in/PressReleaseIframePage.aspx?PRID=9000002', prid: '9000002' });
    expect(items[2].title).toBe('Sample: GST collections rise 9% in November');
  });

  it('keeps English, market-relevant releases, each once, as PIB with the time first seen', () => {
    const h = pibHeadlines(fx('pib-releases-english-sample.xml'), NOW);
    expect(h.map((x) => [x.title.replace('Sample: ', ''), x.category])).toEqual([
      ['RBI keeps the policy repo rate unchanged at 5.50 per cent', 'policy'],
      ['All India Consumer Price Index & inflation for November 2026', 'macro'],
      ['GST collections rise 9% in November', 'macro'],
      ['SEBI board meeting approves changes to F&O position limits', 'policy'],
    ]);
    expect(h.every((x) => x.source === PIB_SOURCE && x.publishedAt === NOW)).toBe(true);
    expect(h[0].url).toBe('https://pib.gov.in/PressReleasePage.aspx?PRID=9000001');     // the release page, once
    for (const x of h) { expect(Object.keys(x).sort()).toEqual(['category', 'publishedAt', 'source', 'title', 'url']); expect(isAdvice(x.title)).toBe(false); }
    expect(Object.keys(cleanHeadline(h[0], NOW)!).sort()).toEqual(['category', 'publishedAt', 'source', 'title', 'titleKey', 'url']);
  });

  it('the Hindi feed PIB sent (1 Dec 2026) gives no headlines rather than Hindi text', () => {
    const xml = fx('pib-releases-hindi.xml');
    expect(parsePibRss(xml).length).toBe(5);
    expect(pibHeadlines(xml, NOW)).toEqual([]);
    expect(isEnglish('सीएक्यूएम की 144वीं प्रवर्तन कार्य बल बैठक')).toBe(false);
    expect(isEnglish('RBI keeps the repo rate unchanged')).toBe(true);
    expect(isEnglish('जनगणना 2027 field operation शुरू')).toBe(false);
  });

  it('market filter', () => {
    expect(['RBI monetary policy statement', 'Union Budget 2027-28 highlights', 'CPI inflation at 3.1%', 'Crude oil import bill', 'DIPAM completes stake sale in a CPSE',
      'Corporate affairs ministry amends IBC rules', 'Sovereign Gold Bond tranche opens'].map(marketCategory).every(Boolean)).toBe(true);
    expect(['Prime Minister inaugurates a museum', 'Census 2027 enumeration begins', 'Yoga day celebrations'].map(marketCategory)).toEqual([null, null, null]);
  });
});

describe('fetching', () => {
  const fakeFetch = (status: number, body: string, seen: any[] = []) => (async (url: any, init: any) => { seen.push({ url, init }); return new Response(body, { status }); }) as unknown as typeof fetch;

  it('an honest request: our own User-Agent, no browser disguise', async () => {
    const seen: any[] = [];
    const items = await pibProvider({ fetch: fakeFetch(200, fx('pib-releases-english-sample.xml'), seen) }).fetch(new Date(0), NOW);
    expect(items).toHaveLength(4);
    expect(seen[0].url).toBe('https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3');
    expect(seen[0].init.headers['User-Agent']).toBe(PIB_USER_AGENT);
    expect(seen[0].init.headers['User-Agent']).not.toMatch(/Mozilla|Chrome|Safari/);
  });

  it('a 403 is reported as PIB refusing us; other failures as errors', async () => {
    await expect(pibProvider({ fetch: fakeFetch(403, '<HTML>Access Denied</HTML>') }).fetch(new Date(0), NOW)).rejects.toBeInstanceOf(PibRefused);
    await expect(pibProvider({ fetch: fakeFetch(403, '') }).fetch(new Date(0), NOW)).rejects.toThrow('PIB refused access (HTTP 403)');
    await expect(pibProvider({ fetch: fakeFetch(500, '') }).fetch(new Date(0), NOW)).rejects.toThrow('PIB answered HTTP 500');
    await expect(pibProvider({ fetch: fakeFetch(200, '<html>maintenance</html>') }).fetch(new Date(0), NOW)).rejects.toThrow('PIB did not send an RSS feed');
  });

  it('NEWS_PROVIDER=pib, with the feed address from PIB_RSS_URL', async () => {
    expect(newsProvider('pib')!.name).toBe('pib');
    expect(newsProvider('PIB', { PIB_RSS_URL: 'https://pib.gov.in/other' })!.name).toBe('pib');
    expect(newsProvider('off')).toBeNull();
  });
});
