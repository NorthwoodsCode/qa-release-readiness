-- Independent supplemental fixtures. Keep raw cardinality and nulls.
WITH
builds(build) AS (VALUES ('A'), ('B')),
expected(person, layer, as_of, product) AS (VALUES
  ('DQ-1','supplemental','2027-01-01','P'),
  ('DQ-2','supplemental','2027-01-01','S'),
  ('DQ-4','supplemental','2027-01-01','P')
),
raw(person, layer, as_of, product) AS (VALUES
  ('DQ-2','supplemental','2027-01-01','S'),
  ('DQ-2','supplemental','2027-01-01','S'),
  ('DQ-3','supplemental','2027-01-01','P'),
  ('DQ-4','supplemental','2027-01-01',NULL)
),
keys AS (
  SELECT person, layer, as_of FROM expected
  UNION
  SELECT person, layer, as_of FROM raw
),
actual AS (
  SELECT person, layer, as_of, COUNT(*) AS n, MIN(product) AS product
  FROM raw GROUP BY person, layer, as_of
)
SELECT build, k.person, k.layer, k.as_of, e.product AS expected, x.product AS actual,
       COALESCE(n,0) AS row_count,
       CASE WHEN e.person IS NULL THEN 'unexpected'
            WHEN n IS NULL THEN 'missing'
            WHEN n > 1 THEN 'duplicate'
            WHEN x.product IS NULL THEN 'null'
            WHEN x.product <> e.product THEN 'wrong product'
            ELSE 'match' END AS result
FROM keys k CROSS JOIN builds
LEFT JOIN expected e USING(person, layer, as_of)
LEFT JOIN actual x USING(person, layer, as_of)
ORDER BY build, k.person;
