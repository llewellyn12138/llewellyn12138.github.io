# Asfalto CN Grunge Narrow — heading face

Heavy, narrow display face built on Asfalto letterforms and extended with
Chinese: thick strokes with deliberately rough, ink-starved edges. Used for
every heading on the site; body copy stays on the system sans stack.

- Upstream font family: `Asfalto CN Grunge Narrow` (weight 800)
- Copyright: sucaijishi.com, 2021
- License: SIL Open Font License 1.1 (`OFL.txt`), commercial use allowed.
  Reserved Font Name: 素材集市社会体 — that original name is not used here.
- Shipped file: `asfalto-cn-grunge-narrow-subset.woff2` (~560 KB)

## Why it is subsetted

The full TTF is ~30 MB and the pre-made "common" build is still 3.4 MB. The
site only needs the characters that can appear in a heading or a title, so the
subset carries every character used by the pages, the manifests and the post
titles (~540 glyphs incl. Latin and punctuation).

Characters outside the subset are not an error: they fall back to the next font
in the stack (system hei). If a new title shows a character in a different
style, the subset needs rebuilding.

## Source files are not committed

The 30 MB TTF and the 3.4 MB "common" woff2 live in `fonts/_src/` (gitignored,
stripped from `dist/` by the build). Keep them there for regeneration only.

## Rebuilding the subset

```bash
node scripts/collect-display-chars.js > /tmp/font-chars.txt
python -m fontTools.subset fonts/_src/AsfaltoCN-GrungeNarrow.ttf \
  --text-file=/tmp/font-chars.txt --flavor=woff2 \
  --output-file=fonts/asfalto-grunge/asfalto-cn-grunge-narrow-subset.woff2 \
  --no-hinting --layout-features=kern
```

Needs `python -m pip install fonttools brotli`.
