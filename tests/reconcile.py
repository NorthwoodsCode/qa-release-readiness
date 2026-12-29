"""Run standalone SQLite examples and check independent model output if provided."""
import json
from pathlib import Path
import sqlite3
import sys


def run(engine=None):
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA query_only=ON")
    examples = {}
    for name in ("plan", "status", "quality"):
        query = (Path(__file__).resolve().parents[1] / "sql" / (name + ".sql")).read_text(encoding="utf-8")
        rows = [dict(row) for row in db.execute(query)]
        examples[name] = dict(query=query, rows=rows)
    db.close()
    for build in ("A", "B"):
        def group(key):
            return [row for row in examples[key]["rows"] if row["build"] == build]

        plan, status, quality = group("plan"), group("status"), group("quality")
        assert len(plan) == 6 and len(status) == 3
        assert [r["result"] for r in plan] == ["match"] * 3 + [
            "wrong product" if build == "A" else "match", "match", "match"]
        assert (plan[3]["expected"], plan[3]["actual"]) == ("P", "S" if build == "A" else "P")
        assert [r["result"] for r in status] == ["match", "wrong status" if build == "A" else "match", "match"]
        assert [(r["person"], r["result"], r["row_count"]) for r in quality] == [
            ("DQ-1", "missing", 0), ("DQ-2", "duplicate", 2),
            ("DQ-3", "unexpected", 1), ("DQ-4", "null", 1)]
        if engine:
            for row in plan + status:
                case, = (c for c in engine[build] if c["person"] == row["person"] and c["asOf"] == row["as_of"])
                def value(field):
                    if "layer" in row:
                        return case[field][0 if row["layer"] == "basic" else 1]
                    return int(case[field] == "Active")

                assert (row["expected"], row["actual"]) == (value("expected"), value("api")), case
                assert (row["result"] == "match") == (value("expected") == value("api"))
            for row in status:
                assert row["actual"] == int(row["as_of"] > "2026-12-31" and
                                            (build == "B" or row["as_of"] != "2027-01-01"))
    return examples


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Enable Python assertions to run verification")
    if "--engine" in sys.argv:
        print(json.dumps(run(json.loads(sys.argv[2]))))
    else:
        print(json.dumps(run(), indent=2))
