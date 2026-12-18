// Shared building blocks for the fuel, repair, maintenance, washing, rest and roadside screens.
import { sound } from '../systems/audio';

const el = (tag: string, className: string, text = ''): HTMLElement => {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
};

export function sheetHead(title: string, money: number, note = ''): HTMLElement {
  const head = el('div', 'sheet-head');
  const left = el('div', 'sheet-head-text');
  left.append(el('div', 'sheet-title', title));
  if (note) left.append(el('div', 'sheet-note', note));
  head.append(left, el('span', 'sheet-money', `₺${Math.round(money).toLocaleString('tr-TR')}`));
  return head;
}

export function meterTone(value: number): string {
  return value <= 20 ? 'is-bad' : value <= 45 ? 'is-mid' : 'is-good';
}

/** A labelled 0–100 bar; `after` previews where the chosen service will bring it. */
export function sheetMeter(label: string, value: number): HTMLElement {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const box = el('div', `sheet-meter ${meterTone(pct)}`);
  const row = el('div', 'sheet-meter-row');
  row.append(el('span', '', label), el('strong', '', `%${pct}`));
  const track = el('div', 'sheet-meter-track');
  const fill = el('div', 'sheet-meter-fill');
  fill.style.width = `${pct}%`;
  track.append(fill);
  box.append(row, track);
  return box;
}

export interface SheetOption {
  label: string;
  result: string;
  cost: number;
  money: number;
  primary?: boolean;
  /** Shown instead of the result when the option cannot be used. */
  blocked?: string | null;
  onPick: () => void;
}

export function sheetOption(opts: SheetOption): HTMLButtonElement {
  const blocked = opts.blocked ?? (opts.money < opts.cost ? 'Bakiye yetersiz' : null);
  const button = el('button', `sheet-option ${opts.primary ? 'is-primary' : ''}`) as HTMLButtonElement;
  button.type = 'button';
  const text = el('span', 'sheet-option-text');
  text.append(el('span', 'sheet-option-label', opts.label), el('span', 'sheet-option-result', blocked ?? opts.result));
  button.append(text, el('span', 'sheet-option-price', opts.cost > 0 ? `₺${opts.cost.toLocaleString('tr-TR')}` : 'ÜCRETSİZ'));
  button.disabled = blocked !== null;
  let used = false;
  button.addEventListener('click', () => {
    if (used || blocked !== null) return;
    used = true;
    opts.onPick();
  });
  return button;
}

export function sheetList(...children: HTMLElement[]): HTMLElement {
  const list = el('div', 'sheet-list');
  list.append(...children);
  return list;
}

export function sheetDetails(summary: string, lines: Array<string | [string, string]>): HTMLDetailsElement {
  const details = el('details', 'sheet-details') as HTMLDetailsElement;
  details.append(el('summary', '', summary));
  const inner = el('div', 'sheet-details-body');
  for (const line of lines) {
    if (typeof line === 'string') { inner.append(el('p', '', line)); continue; }
    const row = el('div', 'sheet-details-row');
    row.append(el('span', '', line[0]), el('strong', '', line[1]));
    inner.append(row);
  }
  details.append(inner);
  return details;
}

export function sheetMessage(text: string): HTMLElement {
  return el('div', 'sheet-message', text);
}

export function sheetButton(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const button = el('button', `comic-btn ${className}`, label) as HTMLButtonElement;
  button.type = 'button';
  button.addEventListener('click', () => { sound.playClick(); onClick(); });
  return button;
}

export interface SheetTile { icon: string; label: string; status: string; tone?: string; onClick: () => void }

export function sheetTiles(tiles: SheetTile[]): HTMLElement {
  const grid = el('div', 'sheet-tiles');
  for (const tile of tiles) {
    const button = el('button', `sheet-tile ${tile.tone ?? ''}`) as HTMLButtonElement;
    button.type = 'button';
    button.append(el('span', 'sheet-tile-icon', tile.icon), el('span', 'sheet-tile-label', tile.label), el('span', 'sheet-tile-status', tile.status));
    button.addEventListener('click', () => { sound.playClick(); tile.onClick(); });
    grid.append(button);
  }
  return grid;
}
