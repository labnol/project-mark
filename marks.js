const { createHash } = require('node:crypto');
const symbols = require('./symbols.json');

function project(folders, file, name) {
  if (!folders?.length) return;
  // A single folder keeps the same symbol however it was opened.
  const single = folders.length === 1;
  const uri = single ? folders[0].uri : file;
  const identity = uri?.toString() ?? JSON.stringify(folders.map(f => f.uri.toString()).sort());
  const key = createHash('sha256').update(identity).digest('hex');
  return { key, label: single ? folders[0].name : name || folders[0].name };
}

function initial(key, recent = []) {
  const start = parseInt(key.slice(0, 8), 16) % symbols.length;
  for (let i = 0; i < symbols.length; i++) {
    const mark = symbols[(start + i) % symbols.length];
    if (!recent.includes(mark.id)) return mark;
  }
  return symbols[start];
}

function rotate(mark, amount) {
  return symbols[(symbols.indexOf(mark) + amount + symbols.length) % symbols.length];
}

function shortLabel(label) {
  // Folder names are user data, not status bar icon markup.
  const letters = Array.from(label.replace(/\$\(/g, '$ (').replace(/[\r\n\t]/g, ' '));
  return letters.length > 28 ? letters.slice(0, 14).join('') + '…' + letters.slice(-12).join('') : letters.join('');
}

module.exports = { symbols, project, initial, rotate, shortLabel };
