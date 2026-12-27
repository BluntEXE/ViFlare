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
