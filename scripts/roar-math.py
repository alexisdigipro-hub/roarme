"""Writes src/assets/roar-math.woff2, the face of the bold and italic letters of fancy.jsx (Unicode's mathematical ones).
Every letter is Noto Sans's own, bold or italic (SIL OFL), Greek and Latin alike, and an accent is part of its letter:
Unicode has no bold έ, so it comes as ε and an accent, and a face without the pair gave that one letter to another font.

  python3 scripts/roar-math.py <NotoSans[wdth,wght].ttf> <NotoSans-Italic[wdth,wght].ttf>   (github.com/google/fonts, ofl/notosans)
  needs fonttools and brotli
"""
import sys
import unicodedata

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

# as RANGES in fancy.jsx: first plain letter, last, where the styled ones start
BOLD = [(0x41, 0x5A, 0x1D5D4), (0x61, 0x7A, 0x1D5EE), (0x30, 0x39, 0x1D7EC), (0x391, 0x3A9, 0x1D756), (0x3B1, 0x3C9, 0x1D770)]
ITALIC = [(0x41, 0x5A, 0x1D608), (0x61, 0x7A, 0x1D622), (0x391, 0x3A9, 0x1D6E2), (0x3B1, 0x3C9, 0x1D6FC)]
MARKS = [0x300, 0x301, 0x302, 0x303, 0x304, 0x306, 0x307, 0x308, 0x30A, 0x30B, 0x30C, 0x327, 0x328]

bold = instantiateVariableFont(TTFont(sys.argv[1]), {'wght': 700, 'wdth': 100})
italic = instantiateVariableFont(TTFont(sys.argv[2]), {'wght': 400, 'wdth': 100})

glyphs, widths, cmap, rules = {}, {}, {}, []


def take(font, cp, name):
    src = font.getBestCmap()[cp]
    pen = TTGlyphPen(None)
    shapes = font.getGlyphSet()
    flat = DecomposingRecordingPen(shapes)
    shapes[src].draw(flat)
    flat.replay(pen)
    glyphs[name] = pen.glyph()
    widths[name] = font['hmtx'][src][0]


glyphs['.notdef'], widths['.notdef'] = TTGlyphPen(None).glyph(), 500
for m in MARKS:
    take(bold, m, f'm{m:04X}')
    cmap[m] = f'm{m:04X}'

for font, ranges in ((bold, BOLD), (italic, ITALIC)):
    has = font.getBestCmap()
    start = {}
    for a, z, s in ranges:
        for c in range(a, z + 1):
            if c not in has:
                continue
            name = f'u{s + c - a:X}'
            take(font, c, name)
            cmap[s + c - a] = name
            start[c] = name
    for c in sorted(has):
        d = [ord(x) for x in unicodedata.normalize('NFD', chr(c))]
        if len(d) < 2 or d[0] not in start or any(x not in MARKS for x in d[1:]) or len(unicodedata.normalize('NFC', chr(c))) != 1 or unicodedata.normalize('NFC', chr(c)) != chr(c):
            continue
        name = start[d[0]] + '_' + '_'.join(f'{x:04X}' for x in d[1:])
        take(font, c, name)
        rules.append((len(d), f"sub {start[d[0]]} {' '.join(f'm{x:04X}' for x in d[1:])} by {name};"))

fb = FontBuilder(bold['head'].unitsPerEm, isTTF=True)
fb.setupGlyphOrder(list(glyphs))
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({n: (w, fb.font['glyf'][n].xMin if fb.font['glyf'][n].numberOfContours else 0) for n, w in widths.items()})
h, o = bold['hhea'], bold['OS/2']
fb.setupHorizontalHeader(ascent=h.ascent, descent=h.descent, lineGap=h.lineGap)
fb.setupNameTable({'familyName': 'Roar Math', 'styleName': 'Regular', 'licenseDescription': 'SIL Open Font License 1.1, from Noto Sans'})
fb.setupOS2(sTypoAscender=o.sTypoAscender, sTypoDescender=o.sTypoDescender, sTypoLineGap=o.sTypoLineGap, usWinAscent=o.usWinAscent, usWinDescent=o.usWinDescent, sxHeight=o.sxHeight, sCapHeight=o.sCapHeight)
fb.setupPost()
# ccmp, not liga: letter spacing switches ligatures off, never this
rules.sort(key=lambda r: -r[0])
addOpenTypeFeaturesFromString(fb.font, 'languagesystem DFLT dflt;\nfeature ccmp {\n' + '\n'.join(r for _, r in rules) + '\n} ccmp;\n')
fb.font.flavor = 'woff2'
fb.save('src/assets/roar-math.woff2')
print(len(glyphs), 'glyphs,', len(rules), 'with an accent')
