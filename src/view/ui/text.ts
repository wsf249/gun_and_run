import type Phaser from 'phaser';
import { INK } from '../art/palette';
import { sharpestScale } from '../viewport';
import { FONT } from './font';

/** Colours for words. Warnings, gains and powers keep the colours they have on the road. */
export const INKS = {
  white: '#f2f8f6',
  soft: '#aebac6',
  teal: '#6fe9d8',
  gain: '#86efac',
  power: '#d3caff',
  bad: '#ff9d8c',
  dark: '#1d1820',
} as const;

export interface TextOptions {
  readonly color?: string;
  /** Where x, y is on the text: 0 left or top, 1 right or bottom. Centred unless given. */
  readonly originX?: number;
  readonly originY?: number;
  readonly wrap?: number;
  readonly align?: 'left' | 'center' | 'right';
  /** An ink outline, for words that lie on the road rather than on a plate. */
  readonly outlined?: boolean;
  /** Shrinks the words to fit this width. */
  readonly fit?: number;
}

export type Label = Phaser.GameObjects.Text;

export function addText(scene: Phaser.Scene, x: number, y: number, words: string, size: number, options: TextOptions = {}): Label {
  const { color = INKS.white, originX = 0.5, originY = 0.5, wrap, align = originX === 0 ? 'left' : originX === 1 ? 'right' : 'center', outlined = false, fit } = options;
  const label = scene.add
    .text(x, y, words, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      align,
      resolution: sharpestScale(),
      ...(outlined ? { stroke: INK, strokeThickness: Math.max(6, size * 0.2) } : {}),
      ...(wrap === undefined ? {} : { wordWrap: { width: wrap } }),
    })
    .setOrigin(originX, originY);
  if (fit !== undefined) fitText(label, fit);
  return label;
}

/** Call again after changing the words. */
export function fitText(label: Label, width: number): Label {
  return label.setScale(Math.min(1, width / label.width));
}

/** Changing a text repaints it, so skip that when nothing changed. */
export function setWords(label: Label, words: string): void {
  if (label.text !== words) label.setText(words);
}

export const clockText = (ms: number): string => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

export const count = (value: number): string => Math.round(value).toLocaleString('en-US');
