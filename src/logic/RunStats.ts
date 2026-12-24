/** Score for one attempt at a level. */
export class RunStats {
  gifts = 0;
  deaths = 0;
  kills = 0;
  seconds = 0;
  readonly totalGifts: number;

  constructor(totalGifts: number) { this.totalGifts = totalGifts; }

  /** One star for finishing, one for most gifts, one for every gift. */
  get stars(): 1 | 2 | 3 {
    if (this.gifts >= this.totalGifts) return 3;
    return this.gifts >= this.totalGifts * 0.7 ? 2 : 1;
  }

  get score() {
    const time = Math.max(0, 1500 - Math.floor(this.seconds) * 5);
    return this.gifts * 100 + this.kills * 50 + time + (this.deaths === 0 ? 1000 : 0);
  }
}

export function clock(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
