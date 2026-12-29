"""Package only reviewed project paths, check every byte and extract for a browser smoke test."""
from pathlib import Path
import sys
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo

FILES = """
.gitattributes .gitignore .nvmrc .github/workflows/ci.yml
README.md DEMO.md TEST_PLAN.md package.json package-lock.json tsconfig.json playwright.config.ts
docs/.nojekyll docs/index.html
media/opening.png media/comparison.png media/portfolio.png media/plan-trace.png media/retest.png
media/opening-dark.png media/opening-evergreen.png
scripts/build.mjs scripts/pack.py scripts/package.mjs scripts/platform.mjs scripts/serve.mjs
scripts/sql.mjs scripts/verify.mjs
sql/plan.sql sql/status.sql sql/quality.sql
src/domain/decision.ts src/domain/engine.ts src/domain/types.ts
src/fixtures/boundary.json src/fixtures/expected.json src/fixtures/releases.ts src/fixtures/source.ts
src/state/session.ts src/styles/app.css src/styles/recap.css src/styles/themes.css
src/ui/main.tsx src/ui/common.tsx src/ui/plan.ts src/ui/review.tsx src/ui/recap.tsx src/ui/portfolio.tsx src/ui/evidence.tsx
tests/domain.test.ts tests/review.spec.ts tests/reconcile.py tests/artifact.py
""".split()


def pack(archive, output):
    root = Path.cwd()
    with ZipFile(archive, 'w') as target:
        for name in sorted(FILES):
            path = root / name
            if not path.is_file() or path.resolve() != path:
                raise ValueError('Missing or redirected file ' + name)
            target.writestr(ZipInfo(name), path.read_bytes(), compress_type=ZIP_DEFLATED)
    with ZipFile(archive) as source:
        if source.testzip() or source.namelist() != sorted(FILES):
            raise ValueError('Invalid archive')
        source.extractall(output)
        for name in FILES:
            if (output / name).read_bytes() != (root / name).read_bytes():
                raise ValueError('Extraction mismatch ' + name)
    print(len(FILES))


if __name__ == '__main__':
    pack(Path(sys.argv[1]), Path(sys.argv[2]))
