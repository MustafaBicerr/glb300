import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Reads the colour tokens from tokens.css and checks the contrast rules from
// CLAUDE.md: body text at least 7:1, never below 4.5:1; UI borders at least 3:1.
const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const tokens: Record<string, string> = {};
for (const m of css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) tokens[m[1]] = m[2];

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const pairs: [fg: string, bg: string, min: number][] = [
  ['text', 'bg', 7],
  ['text', 'surface', 7],
  ['text', 'bubble', 7],
  ['primary', 'bubble', 7],
  ['text-muted', 'bg', 7],
  ['text-muted', 'surface', 7],
  ['on-primary', 'primary', 7],
  ['on-primary', 'primary-hover', 7],
  ['primary', 'surface', 7],
  ['primary', 'info-bg', 7],
  ['primary-hover', 'info-bg', 7],
  ['text', 'info-bg', 7],
  ['safe', 'safe-bg', 7],
  ['danger', 'danger-bg', 7],
  ['text', 'safe-bg', 7],
  ['text', 'danger-bg', 7],
  ['border', 'bg', 3],
  ['border', 'surface', 3],
  ['primary', 'primary-tint', 7],
  ['text', 'primary-tint', 7],
  ['on-screen', 'screen', 7],
  ['on-screen-muted', 'screen', 7],
  ['on-primary', 'answer', 4.5],
  ['text', 'signal', 7],
  ['focus-ring', 'bg', 3],
  ['focus-ring', 'focus-halo', 3],
];

describe('colour tokens', () => {
  it.each(pairs)('%s on %s ≥ %d:1', (fg, bg, min) => {
    expect(tokens[fg], `token --${fg}`).toBeDefined();
    expect(tokens[bg], `token --${bg}`).toBeDefined();
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(min);
  });
});
