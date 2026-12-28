const { window, workspace, commands, debug, ColorThemeKind, MarkdownString, StatusBarAlignment, Uri } = require('vscode');
const { project, symbols, initial, rotate, shortLabel } = require('./marks');

function activate({ globalState, subscriptions, extensionUri }) {
  const item = window.createStatusBarItem('projectMark', StatusBarAlignment.Left, 10000);
  item.name = 'Project Mark';
  item.command = 'projectMark.choose';
  subscriptions.push(item);

  const current = () => project(workspace.workspaceFolders, workspace.workspaceFile, workspace.name);
  const glyph = mark => '$(project-mark-' + mark.id + ')';

  function display(mark, label) {
    const kind = window.activeColorTheme.kind;
    item.color = kind === ColorThemeKind.Light ? mark.light : kind === ColorThemeKind.Dark ? mark.dark : undefined;
    // The debugging status bar is colored, and mark colors lose contrast on it.
    if (debug.activeDebugSession) item.color = undefined;
    item.text = glyph(mark) + ' ' + shortLabel(label);
    item.accessibilityInformation = { role: 'button', label: label + ', ' + mark.name + ', choose symbol' };
    const tip = new MarkdownString();
    tip.appendText(label + ' · ' + mark.name);
    tip.appendMarkdown('  \nClick to choose a symbol\n\n[Previous](command:projectMark.previous) · [Next](command:projectMark.next) · [Reset](command:projectMark.reset)');
    tip.isTrusted = { enabledCommands: ['projectMark.previous', 'projectMark.next', 'projectMark.reset'] };
    item.tooltip = tip;
    item.show();
  }

  function resolve(folder) {
    const key = 'mark.' + folder.key;
    const saved = globalState.get(key);
    const recent = globalState.get('marks.recent', []);
    const original = symbols.find(s => s.id === saved?.original) ?? initial(folder.key, recent);
    const mark = symbols.find(s => s.id === saved?.selected) ?? original;
    return { key, saved, recent, original, mark };
  }

  const pickerItems = mark => symbols.map(s => ({
    label: s.name,
    description: s === mark ? 'Current' : undefined,
    iconPath: { dark: Uri.joinPath(extensionUri, 'icons', s.id + '-dark.svg'), light: Uri.joinPath(extensionUri, 'icons', s.id + '-light.svg') },
    symbol: s
  }));

  let activePicker;
  function syncPicker(folder, mark) {
    if (!activePicker) return;
    if (!folder || folder.key !== activePicker.folderKey) {
      activePicker.qp.hide();
      return;
    }
    const activeId = activePicker.qp.activeItems?.[0]?.symbol?.id;
    activePicker.qp.items = pickerItems(mark);
    if (activeId) {
      const match = activePicker.qp.items.find(i => i.symbol.id === activeId);
      if (match) activePicker.qp.activeItems = [match];
    }
  }

  async function apply(action, selected, expectedKey) {
    const folder = current();
    if (!folder) {
      syncPicker(undefined);
      item.hide();
      return commands.executeCommand('setContext', 'projectMark.symbol', undefined);
    }
    if (expectedKey && folder.key !== expectedKey) return;
    const { key, saved, recent, original, mark: currentMark } = resolve(folder);
    let mark = currentMark;
    if (action === 'set') {
      mark = selected;
    } else if (action === 'next' || action === 'previous') {
      mark = rotate(mark, action === 'next' ? 1 : -1);
    } else if (action === 'reset') {
      mark = original;
    }

    display(mark, folder.label);
    syncPicker(folder, mark);
    await commands.executeCommand('setContext', 'projectMark.symbol', mark.id);
    if (saved?.selected !== mark.id) {
      await globalState.update(key, { selected: mark.id, original: original.id });
    }
    if (action !== 'theme' && recent[0] !== mark.id) {
      await globalState.update('marks.recent', [mark.id, ...recent.filter(id => id !== mark.id).slice(0, 5)]);
    }
    return mark.id;
  }

  const report = error => {
    window.showErrorMessage('Project Mark could not update the symbol. ' + error.message);
  };

  let pending = Promise.resolve();
  function enqueue(action, selected, expectedKey) {
    pending = pending.then(() => apply(action, selected, expectedKey)).catch(report);
    return pending;
  }

  let picking = false;
  async function choose() {
    if (picking) return;
    picking = true;
    let folder;
    let choice;
    try {
      await pending;
      folder = current();
      if (!folder) return;
      const { mark } = resolve(folder);
      choice = await new Promise(resolvePick => {
        const qp = window.createQuickPick();
        qp.title = 'Project Mark';
        qp.placeholder = 'Choose a symbol for ' + folder.label;
        qp.items = pickerItems(mark);
        activePicker = { qp, folderKey: folder.key };
        let picked;
        const acceptSub = qp.onDidAccept(() => {
          picked = qp.selectedItems[0];
          qp.hide();
        });
        const hideSub = qp.onDidHide(() => {
          if (activePicker?.qp === qp) activePicker = undefined;
          acceptSub.dispose();
          hideSub.dispose();
          qp.dispose();
          resolvePick(picked);
        });
        qp.show();
      });
    } catch (error) {
      report(error);
      return;
    } finally {
      picking = false;
    }
    if (!choice) return;
    return enqueue('set', choice.symbol, folder.key);
  }

  for (const action of ['next', 'previous', 'reset']) {
    subscriptions.push(commands.registerCommand('projectMark.' + action, () => enqueue(action)));
  }
  subscriptions.push(commands.registerCommand('projectMark.choose', choose));
  // Toolbar images are static contributions. Show exactly one via the context key.
  for (const mark of symbols) {
    subscriptions.push(commands.registerCommand('projectMark.pick.' + mark.id, choose));
  }
  subscriptions.push(
    { dispose: () => activePicker?.qp.dispose() },
    window.onDidChangeActiveColorTheme(() => enqueue('theme')),
    debug.onDidChangeActiveDebugSession(() => enqueue('theme')),
    workspace.onDidChangeWorkspaceFolders(() => enqueue('open'))
  );
  return enqueue('open');
}

module.exports = { activate };
