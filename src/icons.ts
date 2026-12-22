/**
 * Inline SVG icons. Always decorative (aria-hidden): every icon is paired
 * with a visible text label, so colour and shape are never the only cue.
 */
const SVG_NS = 'http://www.w3.org/2000/svg';

const PATHS: Record<string, string[]> = {
  shield: ['M12 2l8 3.5v6c0 5-3.4 9.1-8 10.5-4.6-1.4-8-5.5-8-10.5v-6z'],
  check: ['M20 6L9 17l-5-5'],
  warning: ['M12 3l10 18H2z', 'M12 10v5', 'M12 18v.5'],
  message: ['M4 4h16v12H8l-4 4z'],
  phone: [
    'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z',
  ],
  clipboard: ['M9 3h6v3H9z', 'M7 5H5v16h14V5h-2', 'M9 12h6', 'M9 16h6'],
  arrowLeft: ['M19 12H5', 'M11 6l-6 6 6 6'],
  arrowRight: ['M5 12h14', 'M13 6l6 6-6 6'],
  pause: ['M8 5v14', 'M16 5v14'],
  home: ['M3 11l9-8 9 8', 'M5 10v10h14V10'],
  globe: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M3 12h18', 'M12 3c3 3 3 15 0 18', 'M12 3c-3 3-3 15 0 18'],
  info: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 11v6', 'M12 7.5v.5'],
  volume: ['M4 9v6h4l5 4V5L8 9z', 'M16.5 8.5a5 5 0 0 1 0 7', 'M19 6a8.5 8.5 0 0 1 0 12'],
  user: ['M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M4 21c1-4 4.5-6 8-6s7 2 8 6'],
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4', 'M12 15v2'],
  gift: ['M4 11h16v10H4z', 'M3 7h18v4H3z', 'M12 7v14', 'M12 7C10 3 6 3.5 7 6.5', 'M12 7c2-4 6-3.5 5-.5'],
  chevronRight: ['M9 5l7 7-7 7'],
  checkCircle: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M8 12.5l2.8 2.8L16.5 9'],
  circle: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'],
  faceYes: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M9 10v.5', 'M15 10v.5', 'M8 14c1 1.8 2.4 2.7 4 2.7s3-.9 4-2.7'],
  faceMid: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M9 10v.5', 'M15 10v.5', 'M8.5 15.5h7'],
  faceNo: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M9 10v.5', 'M15 10v.5', 'M8 16.5c1-1.6 2.4-2.4 4-2.4s3 .8 4 2.4'],
  pen: ['M4 20h4L19 9l-4-4L4 16z', 'M13.5 6.5l4 4'],
  hangUp: ['M3 14.5c5.5-5 12.5-5 18 0l-2.5 3-4-1.5v-2.5a10 10 0 0 0-5 0V16l-4 1.5z'],
  lockClosed: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
};

export type IconName = keyof typeof PATHS;

export function icon(name: IconName, size = 28): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.25');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const d of PATHS[name]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}
