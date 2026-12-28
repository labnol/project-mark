const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const { symbols, rotate } = require('../marks');

function loadExtension(vscodeMock) {
  const originalLoad = Module._load;
  const extPath = require.resolve('../extension');
  delete require.cache[extPath];
  Module._load = function (request, parent, isMain) {
    if (request === 'vscode') return vscodeMock;
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    return require(extPath);
  } finally {
    Module._load = originalLoad;
  }
}

function createHarness() {
  const registered = new Map();
  const contextValues = new Map();
  const state = new Map();
  let themeListener;
  let folderListener;
  let debugListener;
  let activeQuickPick;
  const item = {
    shown: false,
    show() { this.shown = true; },
    hide() { this.shown = false; },
    dispose() {}
  };
  const vscode = {
    ColorThemeKind: { Light: 1, Dark: 2, HighContrast: 3 },
    StatusBarAlignment: { Left: 1, Right: 2 },
    Uri: { joinPath: (...parts) => path.join(...parts.map(String)) },
    MarkdownString: class {
      constructor() { this.value = ''; }
      appendText(t) { this.value += t; }
      appendMarkdown(m) { this.value += m; }
    },
    window: {
      activeColorTheme: { kind: 2 },
      errors: [],
      createStatusBarItem: () => item,
      showErrorMessage(msg) { this.errors.push(msg); },
      createQuickPick() {
        let onAccept;
        let onHide;
        const qp = {
          items: [],
          activeItems: [],
          selectedItems: [],
          visible: false,
          disposed: false,
          onDidAccept(fn) { onAccept = fn; return { dispose() { onAccept = undefined; } }; },
          onDidHide(fn) { onHide = fn; return { dispose() { onHide = undefined; } }; },
          show() { this.visible = true; },
          hide() {
            if (!this.visible) return;
            this.visible = false;
            onHide?.();
          },
          accept(choice) {
            this.selectedItems = [choice];
            onAccept?.();
          },
          dispose() { this.disposed = true; }
        };
        activeQuickPick = qp;
        return qp;
      },
      onDidChangeActiveColorTheme(fn) { themeListener = fn; return { dispose() {} }; }
    },
    workspace: {
      workspaceFolders: [{ name: 'repo', uri: 'file:///work/repo' }],
      workspaceFile: undefined,
      name: 'repo',
      onDidChangeWorkspaceFolders(fn) { folderListener = fn; return { dispose() {} }; }
    },
    debug: {
      activeDebugSession: undefined,
      onDidChangeActiveDebugSession(fn) { debugListener = fn; return { dispose() {} }; }
    },
    commands: {
      registerCommand(id, fn) { registered.set(id, fn); return { dispose() {} }; },
      async executeCommand(id, ...args) {
        if (id === 'setContext') contextValues.set(args[0], args[1]);
      }
    }
  };
  const globalState = {
    get: (key, fallback) => (state.has(key) ? state.get(key) : fallback),
    async update(key, value) { state.set(key, value); }
  };
  const { activate } = loadExtension(vscode);
  const subscriptions = [];
  const ready = activate({ globalState, subscriptions, extensionUri: '/ext' });
  return {
    vscode, item, registered, contextValues, state, ready,
    getQuickPick: () => activeQuickPick,
    fireTheme: kind => { vscode.window.activeColorTheme.kind = kind; return themeListener(); },
    fireFolders: folders => { vscode.workspace.workspaceFolders = folders; return folderListener(); },
    fireDebug: session => { vscode.debug.activeDebugSession = session; return debugListener?.(); }
  };
}

test('clicking marks opens QuickPick, updates Current live, and does not block queued updates', async () => {
  const h = createHarness();
  const initialId = await h.ready;
  const initialMark = symbols.find(s => s.id === initialId);

  assert.equal(h.item.command, 'projectMark.choose');
  assert.ok(h.registered.has('projectMark.pick.' + initialId));

  // Open picker via toolbar command; it stays visible until accepted or hidden.
  const pickPromise = h.registered.get('projectMark.pick.' + initialId)();
  await new Promise(resolve => setImmediate(resolve));
  const qp = h.getQuickPick();
  assert.ok(qp?.visible, 'QuickPick should be visible');
  assert.deepEqual(
    qp.items.filter(i => i.description === 'Current').map(i => i.symbol.id),
    [initialId]
  );

  // Preserve highlighted item across live updates.
  const highlighted = qp.items.find(i => i.symbol.id === 'moon');
  qp.activeItems = [highlighted];

  // While QuickPick is open, theme changes and rotation must run immediately and refresh Current.
  await h.fireTheme(h.vscode.ColorThemeKind.Light);
  assert.equal(h.item.color, initialMark.light);

  const rotatedId = await h.registered.get('projectMark.next')();
  assert.equal(rotatedId, rotate(initialMark, 1).id);
  assert.deepEqual(
    qp.items.filter(i => i.description === 'Current').map(i => i.symbol.id),
    [rotatedId]
  );
  assert.equal(qp.activeItems[0]?.symbol.id, 'moon');

  // Now accept a specific symbol from the open QuickPick.
  const target = symbols.find(s => s.id === 'moon');
  qp.accept(qp.items.find(i => i.symbol.id === target.id));
  const chosenId = await pickPromise;
  assert.equal(chosenId, 'moon');
  assert.equal(qp.disposed, true);
  assert.equal(h.contextValues.get('projectMark.symbol'), 'moon');
  assert.equal(h.item.color, target.light);
  assert.deepEqual(h.vscode.window.errors, []);
});

test('open QuickPick closes cleanly if workspace changes while picker is open', async () => {
  const h = createHarness();
  const firstId = await h.ready;

  const pickPromise = h.registered.get('projectMark.choose')();
  await new Promise(resolve => setImmediate(resolve));
  const qp = h.getQuickPick();
  assert.ok(qp?.visible);

  // Switch to a different folder while the picker is still open.
  const secondId = await h.fireFolders([{ name: 'other', uri: 'file:///work/other' }]);
  assert.notEqual(secondId, firstId);
  assert.equal(qp.visible, false);
  assert.equal(qp.disposed, true);
  assert.equal(await pickPromise, undefined);
  assert.equal(h.contextValues.get('projectMark.symbol'), secondId);
});

test('the status bar mark uses the theme foreground while a debug session is active', async () => {
  const h = createHarness();
  const id = await h.ready;
  const dark = symbols.find(s => s.id === id).dark;
  assert.equal(h.item.color, dark);

  await h.fireDebug({ id: 'session' });
  assert.equal(h.item.color, undefined);

  await h.fireDebug(undefined);
  assert.equal(h.item.color, dark);
  assert.deepEqual(h.vscode.window.errors, []);
});
