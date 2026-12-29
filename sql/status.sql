WITH
expected(person, as_of, active) AS (VALUES
  ('M-1042','2026-12-31',0), ('M-1042','2027-01-01',1), ('M-1042','2027-01-02',1)
),
actual(build, person, as_of, active) AS (VALUES
  ('A','M-1042','2026-12-31',0), ('A','M-1042','2027-01-01',0), ('A','M-1042','2027-01-02',1),
  ('B','M-1042','2026-12-31',0), ('B','M-1042','2027-01-01',1), ('B','M-1042','2027-01-02',1)
)
SELECT build, person, as_of, e.active AS expected, x.active AS actual,
       CASE WHEN e.active = x.active THEN 'match' ELSE 'wrong status' END AS result
FROM expected e JOIN actual x USING(person, as_of)
ORDER BY build, as_of;
