export const THEMES=['studio','light','tournament','contrast'] as const;
export type Theme=typeof THEMES[number];
export type Cue='move'|'capture'|'check'|'end'|'confirm'|'correct'|'incorrect'|'hint'|'branch'|'select';
export type Appearance=Readonly<{theme:Theme;board:'2d'|'3d';motion:'system'|'off';sound:boolean;volume:number}>;
export const DEFAULT:Appearance={theme:'studio',board:'2d',motion:'system',sound:false,volume:40};
export const KEY='checkmate-atelier-appearance-v1';
export function normalizeAppearance(raw:unknown):Appearance{
 const v=raw&&typeof raw==='object'?raw as Partial<Appearance>:{};
 return {theme:THEMES.includes(v.theme as Theme)?v.theme!:DEFAULT.theme,board:v.board==='3d'?'3d':DEFAULT.board,motion:v.motion==='off'?'off':'system',sound:v.sound===true,volume:typeof v.volume==='number'&&Number.isFinite(v.volume)?Math.max(0,Math.min(100,Math.round(v.volume))):DEFAULT.volume};
}
