const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { project, symbols, initial, rotate, shortLabel } = require('../marks');
const { contributes } = require('../package.json');
const folder = { name: 'repo', uri: 'file:///work/repo' };

test('a folder has one identity across window types, distinct from another checkout', () => {
  const plain = project([folder]);
  assert.deepEqual(plain, project([folder], 'file:///prior.code-workspace'));
  assert.notEqual(plain.key, project([{ ...folder, uri: 'file:///other/repo' }]).key);
  assert.equal(project([]), undefined);
});

test('multi-root assignments use the workspace URI and a name', () => {
  const folders = [folder, { name: 'api', uri: 'file:///api' }];
  const p = project(folders, 'file:///work.code-workspace', 'Work');
  assert.equal(p.label, 'Work');
  assert.notEqual(p.key, project(folders, 'file:///other.code-workspace', 'Work').key);
});

test('initial assignment avoids recent marks, and rotation wraps in both directions', () => {
  const { key } = project([folder]);
  const first = initial(key);
  assert.notEqual(first, initial(key, [first.id]));
  let mark = first;
  const seen = new Set();
  for (let i = 0; i < symbols.length; i++) {
    seen.add(mark.id);
    assert.equal(rotate(rotate(mark, 1), -1), mark);
    mark = rotate(mark, 1);
  }
  assert.equal(seen.size, symbols.length);
  assert.equal(mark, first);
});

test('long labels preserve the suffix without injecting icon markup', () => {
  assert.ok(shortLabel('a'.repeat(50) + '-branch').endsWith('-branch'));
  assert.equal(shortLabel('$(star)\nrepo').includes('$('), false);
});

test('each symbol contributes a matching toolbar button, glyph and crisp 16x16 light/dark assets', () => {
  const asset = file => fs.readFileSync(path.join(__dirname, '..', file));
  const glyphs = new Set();
  const titles = new Set();
  for (const s of symbols) {
    const glyph = contributes.icons['project-mark-' + s.id].default;
    glyphs.add(glyph.fontCharacter);
    assert.equal(asset(glyph.fontPath).toString('ascii', 0, 4), 'wOFF');
    const buttons = contributes.menus['editor/title'].filter(b => b.when === 'projectMark.symbol == ' + s.id);
    assert.equal(buttons.length, 1);
    const cmd = contributes.commands.find(c => c.command === buttons[0].command);
    assert.ok(cmd.title.includes(s.name));
    titles.add(cmd.title);
    for (const theme of ['light', 'dark']) {
      const svg = asset(cmd.icon[theme]).toString();
      assert.ok(svg.includes('width="16" height="16"'));
      assert.equal(svg.includes('preserveAspectRatio'), false);
      assert.ok(svg.includes(s[theme]) && svg.includes(s.path));
    }
  }
  assert.equal(glyphs.size, symbols.length);
  assert.equal(titles.size, symbols.length);
});

test('project marks stay out of the Explorer header', () => {
  assert.equal(contributes.menus['view/title'], undefined);
});
