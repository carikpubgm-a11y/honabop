# Adds U+02BB (oʻ gʻ) to the display font by pointing it at the glyph of U+2018, and renames the family.
import sys
from fontTools.ttLib import TTFont
src,dst=sys.argv[1:3]
f=TTFont(src)
for t in f['cmap'].tables:
    if t.isUnicode() and 0x2018 in t.cmap: t.cmap[0x2bb]=t.cmap[0x2018]
for n in f['name'].names:
    if n.nameID in (1,4,6,16): n.string='XonabopDisplay' if n.nameID==6 else 'Xonabop Display'
f.flavor='woff2'; f.save(dst)
