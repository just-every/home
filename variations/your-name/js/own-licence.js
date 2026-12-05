// The licence at the top of every repository, in the company's name, wrapped by word into the code column's width so
// no line of it (and so never the name) is cut short. n: the name as typed, '' for none.
import { possessive } from './name.js';

export const LICENCE_ROWS = 11;   // room for the longest name (40 characters) on a phone
const g = document.createElement('canvas').getContext('2d');

function paragraphs(n){
  const name = n || 'Your company', lc = n || 'your company';
  return [
    `Copyright 2026 ${name}.`,
    `This code belongs to ${lc}: every line, in every tool. It runs on ${n ? possessive(n) : 'your company’s'} own accounts, ` +
    `and its data stays where ${lc} keeps it. Nobody else can reprice it, switch it off or take it away.`,
  ];
}

// rows of text for the licence's lines, in the column's font and width: LICENCE_ROWS of them, the spare ones blank at
// the top of the file and one blank under the licence
export function licenceRows(n, width, font){
  g.font = font;
  const rows = [];
  paragraphs(n).forEach((p) => {
    let cur = '';
    p.split(' ').forEach((w) => {
      const t = cur ? `${cur} ${w}` : w;
      if (cur && g.measureText(t).width > width){ rows.push(cur); cur = w; } else cur = t;
    });
    rows.push(cur);
  });
  rows.push('');
  return [...Array(Math.max(LICENCE_ROWS - rows.length, 0)).fill(''), ...rows].slice(-LICENCE_ROWS);
}
