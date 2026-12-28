"""Regenerate both sizes of artwork and the matching VS Code contributions."""
import json
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path

root = Path(__file__).resolve().parent.parent
symbols = json.loads((root / 'symbols.json').read_text())
assets = root / 'icons'
assets.mkdir(exist_ok=True)
package = root / 'package.json'
manifest = json.loads(package.read_text())
icons, commands, buttons, hidden = {}, [], [], []
glyphs = {'.notdef': TTGlyphPen(None).glyph()}
cmap = {}

for action, title in [('next', 'Next Symbol'), ('previous', 'Previous Symbol'),
                      ('choose', 'Choose Symbol…'), ('reset', 'Reset Symbol')]:
    commands.append(dict(command='projectMark.' + action, title=title,
                         category='Project Mark', enablement='workspaceFolderCount > 0'))

for index, symbol in enumerate(symbols):
    name = symbol['id']
    code = 0xe000 + index
    pen = TTGlyphPen(None)
    parse_path(symbol['path'], TransformPen(pen, (64, 0, 0, -64, 0, 896)), arc_class=None)
    glyphs[name] = pen.glyph()
    cmap[code] = name
    icons['project-mark-' + name] = {
        'description': symbol['name'] + ' project symbol',
        'default': {'fontPath': './icons/marks.woff', 'fontCharacter': f'\\{code:x}'}
    }
    files = {}
    for kind in ['dark', 'light']:
        file = assets / f'{name}-{kind}.svg'
        file.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16"><path fill="{symbol[kind]}" d="{symbol["path"]}"/></svg>\n')
        files[kind] = './icons/' + file.name
    command = 'projectMark.pick.' + name
    commands.append(dict(command=command, title=f'Project Mark: Choose Symbol ({symbol["name"]})',
                         icon=files, tooltip=f'Project Mark · {symbol["name"]} — Choose Symbol…'))
    buttons.append(dict(command=command, when=f'projectMark.symbol == {name}', group='navigation@-100'))
    hidden.append(dict(command=command, when='false'))

font = FontBuilder(1024, isTTF=True)
font.setupGlyphOrder(list(glyphs))
font.setupCharacterMap(cmap)
font.setupGlyf(glyphs)
# Check the visible outline, as curve control points can extend outside it.
for name in cmap.values():
    bounds = BoundsPen(None)
    glyphs[name].draw(bounds, font.font['glyf'])
    left, bottom, right, top = bounds.bounds
    assert right - left >= 15 * 64 and top - bottom >= 15 * 64, (name, bounds.bounds)
    assert 0 <= left < right <= 1024 and -128 <= bottom < top <= 896, (name, bounds.bounds)
font.setupHorizontalMetrics({name: (1024, getattr(g, 'xMin', 0)) for name, g in glyphs.items()})
font.setupHorizontalHeader(ascent=896, descent=-128)
font.setupNameTable({'familyName': 'Project Mark', 'styleName': 'Regular',
                     'fullName': 'Project Mark', 'psName': 'ProjectMark-Regular'})
font.setupOS2(sTypoAscender=896, sTypoDescender=-128, usWinAscent=896, usWinDescent=128)
font.setupPost()
font.font['head'].created = font.font['head'].modified = 3800000000
font.font.recalcTimestamp = False
font.font.flavor = 'woff'
font.save(assets / 'marks.woff')
manifest['contributes'] = dict(commands=commands, icons=icons, menus={
    'editor/title': buttons, 'commandPalette': hidden
})
package.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')
