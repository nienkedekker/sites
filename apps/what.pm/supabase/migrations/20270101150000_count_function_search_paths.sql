-- Resolve the items table explicitly, independent of the calling role.
create or replace function public.get_item_counts()
 returns table(itemtype text, total_count bigint, current_year_count bigint)
 language plpgsql
 stable
 set search_path = ''
as $function$
BEGIN
  RETURN QUERY
  SELECT
    items.itemtype,  -- Explicitly reference the table
    COUNT(*) AS total_count,
    SUM(CASE WHEN items.belongs_to_year = EXTRACT(YEAR FROM CURRENT_DATE) THEN 1 ELSE 0 END) AS current_year_count
  FROM public.items
  GROUP BY items.itemtype;
END;
$function$;

create or replace function public.get_cumulative_item_counts()
 returns table(log_year integer, book_total bigint, movie_total bigint, show_total bigint)
 language plpgsql
 stable
 set search_path = ''
as $function$
BEGIN
  RETURN QUERY
  WITH years AS (
    -- Generate a full range of years from the first logged year to the current year
    SELECT generate_series(
      (SELECT MIN(belongs_to_year) FROM public.items),
      EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER
    ) AS generated_year
  ),
  yearly_counts AS (
    SELECT
      belongs_to_year AS counted_year,
      COUNT(*) FILTER (WHERE itemtype = 'Book') AS books,
      COUNT(*) FILTER (WHERE itemtype = 'Movie') AS movies,
      COUNT(*) FILTER (WHERE itemtype = 'Show') AS shows
    FROM public.items
    WHERE belongs_to_year IS NOT NULL
      AND NOT did_not_finish
    GROUP BY belongs_to_year
  ),
  combined AS (
    -- Join the generated year series with the actual logged counts
    SELECT
      y.generated_year AS log_year, -- Rename to avoid ambiguity
      COALESCE(yc.books, 0) AS books,
      COALESCE(yc.movies, 0) AS movies,
      COALESCE(yc.shows, 0) AS shows
    FROM years y
    LEFT JOIN yearly_counts yc ON y.generated_year = yc.counted_year
    ORDER BY y.generated_year
  ),
  cumulative AS (
    SELECT
      combined.log_year, -- Explicitly reference the correct log_year
      CAST(SUM(combined.books) OVER (ORDER BY combined.log_year) AS BIGINT) AS book_total,
      CAST(SUM(combined.movies) OVER (ORDER BY combined.log_year) AS BIGINT) AS movie_total,
      CAST(SUM(combined.shows) OVER (ORDER BY combined.log_year) AS BIGINT) AS show_total
    FROM combined
  )
  SELECT cumulative.log_year, cumulative.book_total, cumulative.movie_total, cumulative.show_total
  FROM cumulative;
END;
$function$;
