/**
 * Levels are plain text. One character is one tile:
 *
 *   #  solid ground         ~  solid, slippery ice
 *   =  platform you can jump up through
 *   %  the same, but it crumbles shortly after you land on it
 *   ^  spikes               .  air
 *   P  player start         X  exit (the stolen gift sack)
 *   C  checkpoint tree      *  gift            c  crate hiding a gift
 *   g  guard                s  snowman         e  elf archer
 *   n  nutcracker sentinel  b  brute           w  frost wisp (flies)     K  the Krampus King
 *   i  falling icicle       o  swinging bauble (hangs from this tile)    f  frost vent
 *   H..h  raft moving between these two tiles  V..v  the same, up and down
 *   S..) spinning blade on a rail between these two tiles            B  iron bell that drops from this tile
 *   l  lantern
 */
export const TILE = 16;
/** Rafts are this many tiles wide. */
export const RAFT_TILES = 3;

const SPAWN_KINDS = {
  P: 'start', X: 'exit', C: 'checkpoint', '*': 'gift', c: 'crate',
  g: 'guard', s: 'snowman', e: 'elf', n: 'sentinel', b: 'brute', w: 'wisp', K: 'king',
  i: 'icicle', o: 'bauble', f: 'vent', l: 'lantern', H: 'raftX', V: 'raftY', S: 'saw', B: 'crusher',
} as const;

export type SpawnKind = (typeof SPAWN_KINDS)[keyof typeof SPAWN_KINDS];
export interface Spawn { kind: SpawnKind; x: number; y: number }
/** A raft's path, in tiles, measured at its left end. */
export interface Raft { x1: number; y1: number; x2: number; y2: number }

export class Level {
  readonly width: number;
  readonly height: number;
  readonly spawns: Spawn[] = [];
  readonly rafts: Raft[] = [];
  readonly saws: { x1: number; x2: number; y: number }[] = [];
  private readonly rows: string[];

  constructor(text: string) {
    this.rows = text.replace(/\r/g, '').split('\n').filter((row) => row.length > 0);
    this.height = this.rows.length;
    this.width = this.rows[0]?.length ?? 0;
    this.rows.forEach((row, y) => {
      if (row.length !== this.width) throw new Error(`Level row ${y + 1} is ${row.length} wide, expected ${this.width}`);
      [...row].forEach((char, x) => {
        if ('#~=%^.hv)'.includes(char)) return;
        const kind = SPAWN_KINDS[char as keyof typeof SPAWN_KINDS];
        if (!kind) throw new Error(`Unknown level character "${char}" at ${x + 1}, ${y + 1}`);
        this.spawns.push({ kind, x, y });
      });
    });
    if (this.all('start').length !== 1) throw new Error('A level needs exactly one start (P)');
    for (const { x, y } of this.all('raftX')) {
      const end = this.rows[y].indexOf('h', x);
      if (end < 0) throw new Error(`Raft at ${x + 1}, ${y + 1} has no end (h)`);
      this.rafts.push({ x1: x, y1: y, x2: end - RAFT_TILES + 1, y2: y });
    }
    for (const { x, y } of this.all('saw')) {
      const end = this.rows[y].indexOf(')', x);
      if (end < 0) throw new Error(`Blade at ${x + 1}, ${y + 1} has no end`);
      this.saws.push({ x1: x, x2: end, y });
    }
    for (const { x, y } of this.all('raftY')) {
      const end = this.rows.findIndex((row, ty) => ty > y && row[x] === 'v');
      if (end < 0) throw new Error(`Raft at ${x + 1}, ${y + 1} has no end (v)`);
      this.rafts.push({ x1: x, y1: y, x2: x, y2: end });
    }
  }

  all(kind: SpawnKind) { return this.spawns.filter((spawn) => spawn.kind === kind); }

  /** Tiles beside the level count as solid; above and below are open. */
  solid(tx: number, ty: number) {
    if (tx < 0 || tx >= this.width) return true;
    const char = this.rows[ty]?.[tx];
    return char === '#' || char === '~';
  }
  platform(tx: number, ty: number) { return this.rows[ty]?.[tx] === '='; }
  crumbling(tx: number, ty: number) { return this.rows[ty]?.[tx] === '%'; }
  spikes(tx: number, ty: number) { return this.rows[ty]?.[tx] === '^'; }
  icy(x: number, y: number) { return this.rows[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] === '~'; }

  /** Something fixed to stand on at this pixel? */
  standable(x: number, y: number) {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    return this.solid(tx, ty) || this.platform(tx, ty);
  }
  solidAt(x: number, y: number) { return this.solid(Math.floor(x / TILE), Math.floor(y / TILE)); }

  /** Which side of a body has wall enough to cling to, or 0. */
  wallBeside(left: number, right: number, top: number, bottom: number): -1 | 0 | 1 {
    const high = top + 5, low = bottom - 5;
    if (this.solidAt(right + 1.5, high) && this.solidAt(right + 1.5, low) && right < this.width * TILE - 2) return 1;
    return left > 2 && this.solidAt(left - 1.5, high) && this.solidAt(left - 1.5, low) ? -1 : 0;
  }

  /** Pixel height of the first solid tile at or below a point. */
  floorBelow(x: number, y: number) {
    for (let ty = Math.floor(y / TILE); ty < this.height; ty++) {
      if (this.solid(Math.floor(x / TILE), ty)) return ty * TILE;
    }
    return this.height * TILE;
  }

  /** True when no wall stands between two points at the same height. */
  clearBetween(x1: number, x2: number, y: number) {
    const ty = Math.floor(y / TILE);
    const from = Math.floor(Math.min(x1, x2) / TILE), to = Math.floor(Math.max(x1, x2) / TILE);
    for (let tx = from; tx <= to; tx++) if (this.solid(tx, ty)) return false;
    return true;
  }
}
