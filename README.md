# Project Mark

**Tell your VS Code windows apart at a glance.**

Give your API a green clover and your mobile app a pink heart. Each window shows its mark in the editor toolbar and status bar, so you can spot the right project even when windows overlap. Your theme and `.vscode/settings.json` stay untouched.

![Four overlapping windows using the same dark theme. An orange spark marks infra-ops, a blue wave marks docs-site, a pink heart marks mobile-app, and a green clover marks api-server.](images/stacked.png)

## Installation

To build the `.vsix` file from source, run `npm run package` in the project directory with Node.js 20 or later.

1. Open the Command Palette in VS Code (`Cmd+Shift+P` on macOS or `Ctrl+Shift+P` on Windows and Linux).
2. Run **Extensions: Install from VSIX…** and select the file.

Project Mark targets VS Code 1.85 or later. In VS Code-based editors such as Antigravity IDE and Grok Build, look for the same VSIX installation command. Toolbar placement may vary by editor.

## Features

- **Automatic assignment.** Open a folder and Project Mark picks a symbol. Reopen it and you’ll see the same mark.
- **Ten symbols.** Choose a shape you recognize. Its color adapts to light and dark themes.
- **No repository changes.** Your choices stay in the editor’s local storage. Project Mark creates no workspace files.
- **Restricted Mode support.** You can use Project Mark without granting Workspace Trust.

If you use Peacock for color coding, try Project Mark for a subtler way to tell windows apart.

![The ten symbols in dark and light themes. Peaks, Spark, Clover, Heart, Wave, Bolt, Bloom, Leaf, Gem, and Moon.](images/symbols.png)

## Choose a symbol

Open a file and look beside the split editor button. The same symbol appears next to your project name on the left of the status bar.

**Click either mark** to open the picker. Hover over the status bar mark to cycle through symbols with **Previous** and **Next**. **Reset** restores the first symbol assigned to the project.

![The status bar tooltip in a dark theme and the symbol picker in a light theme, with Clover selected.](images/preview.png)

If the editor toolbar is narrow, look in the **…** menu or run **Project Mark: Choose Symbol…** from the Command Palette.

## FAQ

**Where are my choices stored?**

In your editor’s local extension storage. Different editors and profiles can have different selections for the same folder.

**Can I use different symbols for Git worktrees?**

Yes. Open each worktree in its own window and choose a mark for each folder. Switching branches in the same folder keeps its mark.

**What about multi-root workspaces?**

All folders in a multi-root workspace share one mark. Open a folder separately to use its own mark.

**What happens if I move or rename a folder?**

Project Mark identifies folders by their path. Moving or renaming a folder can give it a new mark.

**Can two projects have the same symbol?**

Yes. Project Mark tries to avoid the six most recently used symbols when assigning a new one. You can always pick any of the ten.

<details>
<summary>Development</summary>

Use Node.js 20 or later. Run these commands from the project directory.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the unit tests. |
| `npm run test:host` | Run the VS Code integration test on macOS with the `code` command on your path. |
| `npm run icons` | Regenerate the SVGs, icon font, and manifest entries after editing `symbols.json`. Requires Python 3 and FontTools. |
| `npm run package` | Build the installable VSIX package. |

</details>

## License

[MIT](LICENSE) · Built by [Amit Agarwal](https://www.labnol.org/) at [Digital Inspiration](https://digitalinspiration.com/).
