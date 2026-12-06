import { describe, expect, it } from 'bun:test';

// Run with temporary published/future fixtures, then remove them. Never use an admin key.
const url = process.env['BLOG_RLS_TEST_URL'];
const key = process.env['BLOG_RLS_TEST_PUBLIC_KEY'];
const publishedId = process.env['BLOG_RLS_TEST_PUBLISHED_ID'];
const futureId = process.env['BLOG_RLS_TEST_FUTURE_ID'];
const enabled = Boolean(url && key && publishedId && futureId);

if (enabled) describe('publication du blog — accès public réel', () => {
  async function read(id: string) {
    const response = await fetch(`${url}/rest/v1/blog_articles?select=id&id=eq.${id}`, {
      headers: { apikey: key!, Authorization: `Bearer ${key!}` },
    });
    expect(response.status).toBe(200);
    return response.json();
  }

  it('permet la lecture d’un article dont la date de publication est atteinte', async () => {
    expect(await read(publishedId!)).toEqual([{ id: publishedId! }]);
  });

  it('cache un article futur même si son identifiant est connu', async () => {
    expect(await read(futureId!)).toEqual([]);
  });
});