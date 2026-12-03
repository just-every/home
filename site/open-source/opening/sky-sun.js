const x = 250;
const y = 93;
const number = value => value.toFixed(2);
const rad = degrees => degrees * Math.PI / 180;

function at(radius, angle) {
  return `${number(x + radius * Math.cos(angle))} ${number(y + radius * Math.sin(angle))}`;
}

function orbit(radius, start, turn, phase) {
  const pointCount = Math.ceil(turn / 5) + 1;
  const points = Array.from({ length: pointCount }, (_, index) => {
    const angle = rad(start + turn * index / (pointCount - 1));
    const swell = 1 + .022 * Math.sin(angle * 3 + phase) + .009 * Math.sin(angle * 7 + phase * 2);
    const driftX = Math.cos(phase + radius * .045) * (44 - radius) * .04;
    const driftY = Math.sin(phase + radius * .049) * (44 - radius) * .04;
    return `${number(x + driftX + radius * swell * Math.cos(angle))} ${number(y + driftY + radius * swell * Math.sin(angle))}`;
  });
  return `M${points[0]}L${points.slice(1).join(' ')}${turn === 360 ? 'Z' : ''}`;
}

// The longer shafts favor the horizontal air, with enough breaks left for
// the thin sheets of clear-weather cloud to sit between them.
const rays = [
  [-173, 203, 1.8], [-169, 148, .8], [-164, 114, 1], [-157, 157, 2.5],
  [-153, 104, .82], [-146, 132, 1.45], [-138, 83, .8], [-132, 108, 1.6],
  [-121, 93, .91], [-116, 90, 1.7], [-106, 78, .9], [-96, 70, 1.24],
  [-86, 79, .72], [-79, 77, 1.55], [-71, 73, .62], [-60, 86, 1.25],
  [-48, 91, 1.8], [-40, 108, .85], [-32, 137, 1.6], [-25, 107, .8],
  [-20, 173, 2.05], [-15, 148, 1.13], [-10, 164, 1.1], [-5, 114, .92],
  [1, 153, 1.7], [8, 168, 1.02], [14, 128, 1.48], [23, 157, .9],
  [29, 113, 1.6], [37, 96, .75], [47, 100, 1.26], [55, 85, .88],
  [64, 94, 1.43], [75, 80, .8], [83, 89, 1.28], [95, 79, .7],
  [104, 88, 1.44], [118, 77, .86], [126, 104, 1.22], [139, 123, 1.53],
  [143, 91, .87], [152, 127, 1.36], [158, 102, .8], [166, 168, 1.52],
  [173, 135, .75], [177, 188, 1.2],
];

function shaft(angle, start, end, width, index) {
  const twist = Math.sin(index * 2.8) * .013;
  const broad = width * .95 / start;
  const middle = (start + end) / 2;
  return `M${at(start, angle - broad * .4)}Q${at(middle, angle - broad + twist)} ${at(end, angle + twist)}
    Q${at(middle * 1.04, angle + broad * .46 + twist)} ${at(start, angle + broad * .38)}Z`;
}

function raysArt() {
  return rays.map(([degrees, reach, width], index) => {
    const angle = rad(degrees);
    const start = 49 + (index * 7 % 8) * .84;
    const split = start + (reach - start) * (.46 + .14 * Math.sin(index * 1.27));
    const gap = 4 + (index % 4) * 2.1;
    const ink = index % 3 === 1 ? '#c8744d' : '#b8432e';
    const first = shaft(angle, start, split, width, index);
    const last = reach > split + gap + 3 ? shaft(angle, split + gap, reach, width * .76, index) : '';
    return `<path d="${first}" fill="${ink}" opacity="${index % 4 === 0 ? '.89' : '.72'}"/>
      ${last ? `<path d="${last}" fill="${ink}" opacity="${index % 5 === 0 ? '.69' : '.59'}"/>` : ''}`;
  }).join('');
}

function discArt() {
  const contours = Array.from({ length: 21 }, (_, index) => {
    const radius = 4.4 + index * 1.86;
    const phase = .77 + radius * .015;
    const turn = 342 - (index * 13 % 34) - Math.max(0, 6 - index) * 19;
    const start = 186 + (index * 79 % 170);
    const stroke = index % 3 === 0 ? '#a63a2a' : '#f79369';
    const width = .57 + (index * 17 % 7) * .076;
    const opacity = Math.min(.63, .18 + index * .071);
    return `<path d="${orbit(radius, start, turn, phase)}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"
      opacity="${opacity}"/>`;
  }).join('');
  return `<path d="${orbit(44.2, 0, 360, 1.41)}" fill="#d84a30" stroke="#a33a2b" stroke-width="1.28"/>
    ${contours}
    <g fill="none" stroke-linecap="round">
      <path d="${orbit(42.4, 176, 105, 1.41)}${orbit(38.2, 195, 62, 1.35)}${orbit(33.6, 211, 45, 1.28)}" stroke="#ffc087" stroke-width="1.05" opacity=".82"/>
      <path d="${orbit(44.1, 8, 111, 1.41)}${orbit(40.5, 23, 86, 1.38)}${orbit(36.8, 32, 74, 1.32)}" stroke="#9b372a" stroke-width="1.16" opacity=".64"/>
    </g>`;
}

export function sunArt() {
  return `
    <g class="sky-sun-rays">${raysArt()}</g>
    <g class="sky-sun-disc">${discArt()}</g>
    <g class="sky-sun-wisps" fill="none" stroke-linecap="round">
      <path d="M23 143c30-2 43-11 69-10c16 1 28 6 52 4s38-7 64-8m-177 18c24 0 38-9 61-8c19 1 29 5 51 3m14-1c23-3 32-7 53-7m-144 13c10-1 17-5 33-3c14 1 21 4 36 3m7 0c14-1 30-3 41-7"
        stroke="#bd835d" stroke-width="1.23" opacity=".74"/>
      <path d="M54 149c25-1 33-10 53-5c20 5 43 4 58 0m151-25c21-2 34-11 59-10c14 1 25 3 42 0m-105 13c28 0 38-9 62-9c17 0 26 4 43 2m-70 7c19-5 35-2 49-.9m-11 49c16-5 29-4 45-6"
        stroke="#d5a17e" stroke-width="1.1" opacity=".74"/>
      <path d="M95 168c16 2 27 1 41-1m209-22c17-3 28-8 47-6m-43 9c11-2 25-7 40-6m13 0 22-2m-201 39c25-2 31-8 49-7c17 2 29 2 43-1m-80 9c12-2 25-6 37-4c17 1 28 1 39-1"
        stroke="#be8b68" stroke-width="1.06" opacity=".49"/>
    </g>`;
}
