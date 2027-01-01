// How a player has arranged their home screen. No page here: tests/home_test.js runs this on its own.
type HomeItem = string | { name: string; apps: string[] };
interface Home { dock: string[]; grid: HomeItem[] }
type Drop = { to: 'dock' | 'grid'; at: number } | { to: 'onto'; at: number };

const DOCK_SIZE = 5;

// What was saved (or the owner's default), held to the apps this player has: each once, new ones at the end.
function arrange(saved: unknown, available: string[], usualDock: string[]): Home {
  const seen = new Set<string>();
  const take = (id: unknown): id is string => {
    if (typeof id !== 'string' || seen.has(id) || !available.includes(id)) return false;
    seen.add(id);
    return true;
  };
  const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
  const from = (saved && typeof saved === 'object' ? saved : {}) as { dock?: unknown; grid?: unknown };
  const fresh = !Array.isArray(from.dock) && !Array.isArray(from.grid);
  const dock = list(fresh ? usualDock : from.dock).filter(take).slice(0, DOCK_SIZE);
  const grid: HomeItem[] = [];
  for (const item of list(from.grid)) {
    if (typeof item === 'string') { if (take(item)) grid.push(item); continue; }
    const folder = item as { name?: unknown; apps?: unknown } | null;
    const apps = list(folder?.apps).filter(take);
    const name = typeof folder?.name === 'string' && folder.name.trim() ? folder.name.trim().slice(0, 16) : 'Folder';
    if (apps.length > 1) grid.push({ name, apps });
    else if (apps.length) grid.push(apps[0]!);
  }
  // A dock app the saved layout has never seen goes back to the dock if there is room.
  for (const id of available) {
    if (seen.has(id)) continue;
    if (usualDock.includes(id) && dock.length < DOCK_SIZE) dock.push(id);
    else grid.push(id);
  }
  return { dock, grid };
}

// Moves one thing: `from` is an app's id, or a number for the folder at that place in the grid.
function move(home: Home, from: string | number, drop: Drop): Home {
  const dock = [...home.dock];
  const grid: (HomeItem | null)[] = home.grid.map((i) => typeof i === 'string' ? i : { name: i.name, apps: [...i.apps] });
  const item = typeof from === 'number' ? grid[from] : from;
  if (item === null || item === undefined) return home;
  const dockAt = typeof from === 'string' ? dock.indexOf(from) : -1;
  const gridAt = typeof from === 'number' ? from : grid.indexOf(from);
  // Lifted out, leaving a gap so the places the player pointed at still mean the same.
  const lift = () => {
    if (dockAt >= 0) dock.splice(dockAt, 1);
    else if (gridAt >= 0) grid[gridAt] = null;
    else for (const i of grid) if (i && typeof i !== 'string') i.apps = i.apps.filter((a) => a !== from);
  };

  if (drop.to === 'onto') {
    const target = grid[drop.at];
    if (typeof item !== 'string' || !target || target === item) return home;
    lift();
    if (typeof target === 'string') grid[drop.at] = { name: 'Folder', apps: [target, item] };
    else if (!target.apps.includes(item)) target.apps.push(item);
  } else if (drop.to === 'dock') {
    if (typeof item !== 'string') return home; // folders stay on the home screen
    const full = dockAt < 0 && dock.length >= DOCK_SIZE;
    lift();
    const at = Math.min(drop.at, dock.length);
    if (full) {
      // The one it lands on goes where it came from.
      const i = Math.min(drop.at, dock.length - 1);
      const [out] = dock.splice(i, 1, item);
      if (gridAt >= 0) grid[gridAt] = out!;
      else grid.push(out!);
    } else dock.splice(at, 0, item);
  } else {
    lift();
    grid.splice(drop.at, 0, item);
  }

  const tidy: HomeItem[] = [];
  for (const i of grid) {
    if (!i) continue;
    if (typeof i === 'string' || i.apps.length > 1) tidy.push(i);
    else if (i.apps.length) tidy.push(i.apps[0]!);
  }
  return { dock, grid: tidy };
}

// An add-on icon drawn like the kit's (a background <rect>, then white-lined <path>s) can wear the built-in packs'
// looks. null: not that shape, or not a pack we know, so the icon stays as its author drew it.
function restyleIcon(svg: string, pack: string): string | null {
  const styles: Record<string, { back: string; line?: string; width?: number; halo?: number }> = {
    mono: { back: '#f4f3fb', line: '#14162e' },
    outline: { back: '#0d0f20', line: '#f4f3fb', width: 1.6 },
    glow: { back: '#10122a', width: 1.8, halo: 4.5 }, // no line: the icon's own colour
  };
  const style = styles[pack];
  const backing = /(<rect\b[^>]*?\bfill=")[^"]*(")/;
  const white = /\bstroke="(?:#fff|#ffffff|white)"/gi;
  if (!style || !backing.test(svg) || !white.test(svg)) return null;
  const line = style.line ?? /stop-color="(#[0-9a-f]{3,8})"/i.exec(svg)?.[1] ?? '#f4f3fb';
  return svg.replace(backing, `$1${style.back}$2`).replace(/<path\b[^>]*>/g, (path) => {
    let drawn = path.replace(white, `stroke="${line}"`);
    if (style.width) drawn = drawn.replace(/stroke-width="[^"]*"/, `stroke-width="${style.width}"`);
    return style.halo ? drawn.replace(/stroke-width="[^"]*"/, `stroke-width="${style.halo}" opacity=".25"`) + drawn : drawn;
  });
}

// A theme's colour, darkened until it reads as text on light backgrounds (WCAG: 4.5 to 1).
// Empty: not a hex colour, so it is left as the theme wrote it.
function readable(colour: string, backgrounds: string[]): string {
  const rgb = (hex: string) => {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    const full = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  };
  const light = (c: number[]) => {
    const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  let shade = rgb(colour);
  const on = backgrounds.map(rgb).filter((c): c is number[] => c !== null).map(light);
  if (!shade || !on.length) return '';
  const darkest = Math.min(...on);
  // The same amount off red, green and blue: scaling them instead turns bright colours muddy.
  while ((darkest + 0.05) / (light(shade) + 0.05) < 4.5 && shade.some((v) => v > 0)) shade = shade.map((v) => Math.max(0, v - 3));
  return '#' + shade.map((v) => v.toString(16).padStart(2, '0')).join('');
}
