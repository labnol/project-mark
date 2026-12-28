const { commands, extensions, workspace } = require('vscode');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { symbols, rotate } = require('./marks');

exports.activate = async function () {
  const root = path.resolve(__dirname, '../..');
  if (workspace.workspaceFolders?.[0].uri.fsPath !== path.join(root, 'repo')) return;
  try {
    const result = path.join(root, 'result');
    const targetId = require('./target.json');
    const active = await extensions.getExtension(targetId).activate();
    const mark = symbols.find(s => s.id === active);
    assert.ok(mark);
    assert.equal(workspace.isTrusted, false);
    assert.equal(workspace.workspaceFile, undefined);
    const exec = name => commands.executeCommand('projectMark.' + name);
    if (!fs.existsSync(result)) {
      const registered = await commands.getCommands(true);
      assert.ok(registered.includes('projectMark.pick.' + mark.id));
      const first = await exec('next');
      assert.equal(first, rotate(mark, 1).id);
      const second = await exec('next');
      assert.equal(second, rotate(mark, 2).id);
      assert.equal(await exec('previous'), first);
      fs.writeFileSync(result, JSON.stringify({ original: active, selected: first }) + '\n');
    } else {
      const saved = JSON.parse(fs.readFileSync(result));
      assert.equal(active, saved.selected);
      assert.equal(await exec('reset'), saved.original);
      fs.writeFileSync(result, 'Restricted Mode rotation, persistence and reset complete\n');
    }
  } catch (error) {
    fs.writeFileSync(path.join(root, 'error'), error.stack);
  }
  await commands.executeCommand('workbench.action.quit');
};
