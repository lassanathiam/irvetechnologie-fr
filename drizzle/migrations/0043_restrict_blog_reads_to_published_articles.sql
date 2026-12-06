ALTER POLICY "Articles du blog lisibles par tous"
ON public.blog_articles
TO anon, authenticated
USING (published_at <= now());