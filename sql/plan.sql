-- Compare the product as a value. A substitution must stay on one row.
WITH
expected(person, layer, as_of, product) AS (VALUES
  ('M-2048','basic','2026-12-31','U'),
  ('M-2048','basic','2027-01-01','U'),
  ('M-2048','basic','2027-01-02','U'),
  ('M-2048','supplemental','2026-12-31','S'),
  ('M-2048','supplemental','2027-01-01','P'),
  ('M-2048','supplemental','2027-01-02','P')
),
observed(person, layer, as_of, a, b) AS (VALUES
  ('M-2048','basic','2026-12-31','U','U'),
  ('M-2048','basic','2027-01-01','U','U'),
  ('M-2048','basic','2027-01-02','U','U'),
  ('M-2048','supplemental','2026-12-31','S','S'),
  ('M-2048','supplemental','2027-01-01','S','P'),
  ('M-2048','supplemental','2027-01-02','P','P')
),
actual AS (
  SELECT 'A' AS build, person, layer, as_of, a AS product FROM observed
  UNION ALL
  SELECT 'B', person, layer, as_of, b FROM observed
)
SELECT build, person, as_of, layer, e.product AS expected, x.product AS actual,
       CASE WHEN e.product = x.product THEN 'match' ELSE 'wrong product' END AS result
FROM expected e JOIN actual x USING(person, layer, as_of)
ORDER BY build, as_of, layer;
