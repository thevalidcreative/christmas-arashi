import type { Skill } from '../logic/PlayerController.ts';

export interface SkillInfo { id: Skill; name: string; icon: string; cost: number; text: string; key?: string }

/** What stars can buy, cheapest first. */
export const SKILLS: SkillInfo[] = [
  { id: 'starFan', name: 'Star Fan', icon: 'fan', cost: 2, text: 'Throw three stars at once, spread high and low.' },
  { id: 'quickStep', name: 'Quick Step', icon: 'dash', cost: 3, text: 'Dash and Speed Kill are ready again much sooner.' },
  { id: 'cloak', name: 'Frost Cloak', icon: 'cloak', cost: 4, key: 'Q', text: 'Vanish for four seconds. Enemies lose you, and your next blow is fatal.' },
  { id: 'heart', name: 'Winter Heart', icon: 'heartPlus', cost: 5, text: 'One more heart in every level.' },
  { id: 'storm', name: 'Blizzard', icon: 'storm', cost: 6, key: 'E', text: 'Call a storm that wounds and freezes every enemy around you.' },
  { id: 'keenEdge', name: 'Keen Edge', icon: 'edge', cost: 8, text: 'Every sword blow cuts twice as deep.' },
];
