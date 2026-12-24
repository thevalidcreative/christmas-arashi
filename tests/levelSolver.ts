import { PLAYER_BODY, PLAYER_TUNING } from '../src/config/tuning.ts';
import { RAFT_TILES, TILE, type Level } from '../src/logic/Level.ts';
import { PlayerController } from '../src/logic/PlayerController.ts';

const DT = 1 / 60, HW = PLAYER_BODY.width / 2, HT = PLAYER_BODY.height;

/** `wall`: whenever the player clings, jump again; `zig` crosses to the opposite wall, `climb` returns to the same one. */
export interface Move { dir: -1 | 0 | 1; hold: number; second: number | null; run: number; wall?: 'zig' | 'climb' }
export interface Node { x: number; feet: number; from: Node | null; move: Move | null }

/** Anywhere there is, or can at some moment be, a platform to land on. */
function landing(level: Level, tx: number, ty: number) {
  return level.platform(tx, ty) || level.crumbling(tx, ty)
    || level.rafts.some((r) => tx >= r.x1 && tx < r.x2 + RAFT_TILES && ty >= r.y1 && ty <= r.y2);
}

/** What is really moving right now, for the browser bot. Frames count from the start of the move. */
export interface Live {
  tops(frame: number): { left: number; right: number; y: number }[];
  hurts(frame: number, x: number, feet: number): boolean;
  /** Already standing in spikes: getting out matters more than touching them. */
  escaping?: boolean;
}

/** Real player rules against the real level grid, without Phaser. */
export function simulate(level: Level, start: { x: number; feet: number }, move: Move, touch: (tx: number, ty: number) => void, live?: Live) {
  const c = new PlayerController(PLAYER_TUNING);
  let { x, feet } = start, vx = 0, vy = 0, gravity = 1500;
  const over = (test: (tx: number, ty: number) => boolean) => {
    for (let ty = Math.floor((feet - HT) / TILE); ty <= Math.floor((feet - 0.01) / TILE); ty++) {
      for (let tx = Math.floor((x - HW) / TILE); tx <= Math.floor((x + HW - 0.01) / TILE); tx++) if (test(tx, ty)) return true;
    }
    return false;
  };
  const solid = (tx: number, ty: number) => level.solid(tx, ty);
  let aired = false, heading = move.dir, kicks = 0;
  for (let i = 0; i < (move.wall ? 620 : 200); i++) {
    x += vx * DT;
    if (over(solid)) {
      x = vx > 0 ? Math.floor((x + HW) / TILE) * TILE - HW : Math.ceil((x - HW) / TILE) * TILE + HW;
      vx = 0;
    }
    const before = feet;
    vy += gravity * DT; feet += vy * DT;
    let floor = false;
    if (over(solid)) {
      if (vy > 0) { feet = Math.floor(feet / TILE) * TILE; floor = true; } else feet = Math.ceil((feet - HT) / TILE) * TILE + HT;
      vy = 0;
    } else if (vy > 0) {
      const row = Math.floor(feet / TILE), top = row * TILE;
      if (before <= top + 0.01) for (let tx = Math.floor((x - HW) / TILE); tx <= Math.floor((x + HW - 0.01) / TILE); tx++) {
        if (live ? level.platform(tx, row) : landing(level, tx, row)) { feet = top; vy = 0; floor = true; }
      }
      if (live && !floor) for (const top of live.tops(i)) {
        if (x + HW > top.left && x - HW < top.right && before <= top.y + 3 && feet >= top.y) { feet = top.y; vy = 0; floor = true; }
      }
    }
    if (live?.hurts(i, x, feet)) return null;
    if (over((tx, ty) => { touch(tx, ty); return level.spikes(tx, ty) && !live?.escaping; }) || feet > (level.height + 3) * TILE) return null;
    if (!floor) aired = true;
    const jumping = move.hold > 0;
    if (floor && live?.escaping && level.spikes(Math.floor(x / TILE), Math.floor((feet - 1) / TILE)) && i > 2) return null;
    if (floor && i > 2 && (jumping ? aired : aired || i >= move.run)) return { x, feet };
    const kick = move.wall !== undefined && c.state === 'wallSlide';
    if (kick && ++kicks > 9) return null;
    if (kick && move.wall === 'zig') heading = -heading as -1 | 0 | 1;
    const steer = jumping || aired || i < move.run ? heading : 0;
    const pressed = (jumping && i === 1) || i === move.second || kick;
    const held = move.wall !== undefined || (i >= 1 && i <= move.hold) || (move.second !== null && i >= move.second);
    ({ vx, vy, gravity } = c.step(DT, { moveX: steer, jumpPressed: pressed, jumpHeld: held, attackPressed: false }, { vx, vy, onFloor: floor, grip: floor && level.icy(x, feet + 2) ? PLAYER_TUNING.iceGrip : 1, wall: level.wallBeside(x - HW, x + HW, feet - HT, feet) }));
  }
  return null;
}

export const MOVES: Move[] = [];
for (const dir of [1, -1] as const) {
  MOVES.push({ dir, hold: 0, second: null, run: 6 });
  for (const hold of [2, 10, 60]) MOVES.push({ dir, hold, second: null, run: 0 });
  for (const second of [14, 22, 30, 36]) MOVES.push({ dir, hold: second - 2, second, run: 0 });
}
for (const dir of [1, -1] as const) for (const wall of ['zig', 'climb'] as const) MOVES.push({ dir, hold: 60, second: null, run: 0, wall });
MOVES.push({ dir: 0, hold: 60, second: null, run: 0 }, { dir: 0, hold: 20, second: 22, run: 0 });

export const placeId = (p: { x: number; feet: number }) => `${Math.round(p.x / 6)},${Math.round(p.feet / 4)}`;

/** Explore everywhere the player can stand and everything they can touch. */
export function explore(level: Level, from?: { x: number; feet: number }) {
  const start = level.all('start')[0];
  const origin = from ?? { x: start.x * TILE + 8, feet: (start.y + 1) * TILE };
  const queue: Node[] = [{ ...origin, from: null, move: null }];
  const seen = new Set<string>(), touched = new Map<string, Node>(), edges: { from: string; to: string; wins: boolean }[] = [], exit = level.all('exit')[0], goal = `${exit.x},${exit.y}`;
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    for (const move of MOVES) {
      const passed: string[] = [];
      const end = simulate(level, node, move, (tx, ty) => passed.push(`${tx},${ty}`));
      if (!end) continue;
      const next: Node = { ...end, from: node, move };
      for (const key of passed) if (!touched.has(key)) touched.set(key, next);
      const id = placeId(end);
      edges.push({ from: placeId(node), to: id, wins: passed.includes(goal) });
      if (!seen.has(id)) { seen.add(id); queue.push(next); }
    }
  }
  return { touched, visited: queue.length, edges };
}

/** Moves from the origin to whatever first touched this tile. */
export function routeTo(touched: Map<string, Node>, tx: number, ty: number): Node[] {
  const route: Node[] = [];
  for (let node = touched.get(`${tx},${ty}`) ?? null; node; node = node.from) route.unshift(node);
  return route;
}

/** Fewest moves from every known place to the exit. */
export function movesToExit(edges: ReturnType<typeof explore>['edges']) {
  const back = new Map<string, string[]>(), cost = new Map<string, number>(), queue: string[] = [];
  for (const { from, to, wins } of edges) {
    const before = back.get(to);
    if (before) before.push(from); else back.set(to, [from]);
    if (wins && !cost.has(from)) { cost.set(from, 1); queue.push(from); }
  }
  for (let i = 0; i < queue.length; i++) for (const from of back.get(queue[i]) ?? []) if (!cost.has(from)) { cost.set(from, cost.get(queue[i])! + 1); queue.push(from); }
  return cost;
}
