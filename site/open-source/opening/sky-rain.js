// Broad streaks sit in front of finer marks. Each group drops away as a
// different part of the weather clears.
const showers = [
  [[74, 115, 27], [92, 113, 15], [117, 120, 22], [131, 117, 13], [146, 127, 21], [61, 151, 17], [102, 171, 13], [125, 165, 26]],
  [[308, 116, 26], [325, 121, 21], [350, 117, 17], [366, 119, 21], [376, 118, 14], [295, 147, 19], [325, 154, 23], [348, 168, 10]],
  [[116, 117, 12], [150, 118, 19], [170, 115, 19], [181, 125, 14], [194, 132, 19], [115, 146, 12], [167, 167, 24], [139, 181, 13]],
  [[200, 121, 13], [221, 117, 26], [243, 123, 23], [253, 127, 10], [214, 148, 9], [199, 170, 13], [235, 177, 12], [276, 171, 25]],
  [[253, 118, 18], [273, 128, 22], [286, 127, 18], [300, 129, 15], [270, 158, 11], [250, 168, 12], [304, 169, 14]],
  [[166, 117, 19], [182, 115, 21], [206, 130, 12], [230, 127, 16], [156, 154, 17], [223, 162, 21], [189, 181, 9]],
];

const falling = [
  { x: 341, y: 150, size: 1, turn: 21, coin: true },
  { x: 93, y: 155, size: 1.27, turn: 13 },
  { x: 148, y: 168, size: 1.08, turn: -29, coin: true },
  { x: 267, y: 166, size: 1.15, turn: 14 },
  { x: 238, y: 155, size: 1.16, turn: 40, coin: true },
  { x: 184, y: 158, size: 1.35, turn: 14 },
];

function coinArt(i) {
  const width = i === 0 ? 9 : i === 2 ? 5.8 : 8;
  return `<g transform="scale(${width / 9} 1)" stroke-linecap="round">
    <path d="M-6-7.3c4.2-4.8 13-2 15 3.6c2.2 5.2-.8 12.2-5.9 13.4c-4.3.9-9-.9-11-5.2c-1.5-3.3-.6-8.4 1.9-11.8Z"
      fill="#9b6e38" stroke="#603f31" stroke-width="1.15"/>
    <path d="M-4.3 7.5l2.3 1.4m.1-1.4L.6 9m1-1.9 2 1.6m.7-2.9 2 1.3m-.8-3 2.3 1.3m-.6-3.1L9 3.4m-1-3.5 1.6.9"
      fill="none" stroke="#eac590" stroke-width=".76"/>
    <path d="M-6.6-8.5c3.6-3 10-2 12.6 2.7C8.1-1.7 6.2 4 2.5 6.4c-4.1 2.6-9.5.9-11.4-3.1c-2-4.4-.7-9.1 2.3-11.8Z"
      fill="#ddbd76" stroke="#735131" stroke-width="1.15"/>
    <path d="M-5.6-6.7c3.2-2.5 7.8-1.6 9.5 2C5.6-1.4 4.2 2.9 1.2 4.8c-3.4 2-7.8.3-9-2.8"
      fill="none" stroke="#f9e5a4" stroke-width="1"/>
    <path d="M-6.7-5.7c-1.8 2.4-1.7 5.4-.5 7.7m1.2 1.1 1.3 1.1m1.3.3.6.2m1.6 0C1 4.5 3.5 1.6 3.7-1"
      fill="none" stroke="#9b683c" stroke-width=".56"/>
    <path d="M.3-4.3C-2.8-6-5-2.6-1.9-1.2c4.7 2-1 5.4-3 3m3.4-7-.8 9"
      fill="none" stroke="#7c4c32" stroke-width="1.06"/>
  </g>`;
}

function dollarArt() {
  const shape = 'M4-6.2C2.4-8-2.7-8.3-4.6-5.4c-1.7 2.8 1.7 4.1 4.4 5.1c3.2 1.2 5.3 3.1 3.3 5.5c-2.8 3.2-6.5 1.9-9 .3M-.1-10.4l-1.9 20.6';
  return `<path d="${shape}" fill="none" stroke="#f9f4e8" stroke-width="3.8" stroke-linecap="round"/>
    <path d="${shape}" fill="none" stroke="#3c507d" stroke-width="2.15" stroke-linecap="round"/>`;
}

export function rainArt() {
  return `<g class="sky-precipitation">
    ${showers.map((streaks, i) => `
      <g data-rain-band="${i}" class="sky-rain-band">
        <g class="sky-drizzle" style="--fall-time:${4.8 + i * .41}s;--fall-delay:${-i * 1.27}s"
          fill="none" stroke="#4a608b" stroke-linecap="round">
          ${streaks.map(([x, y, length], j) => `<path d="M${x} ${y}q${(-length * .17).toFixed(1)} ${(length * .48).toFixed(1)} ${(-length * .34).toFixed(1)} ${length}"
            stroke-width="${(j % 3 === 0 ? 1.45 : .94)}" opacity="${(j % 3 === 0 ? .78 : .55)}"/>`).join('')}
        </g>
      </g>`).join('')}
      ${falling.map(({ x, y, size, turn, coin }, i) => `
        <g data-rain-band="${i}" class="sky-rain-band">
          <g class="sky-falling-mark" style="--fall-time:${5.8 + i * .36}s;--fall-delay:${-.97 - i * 1.47}s">
            <g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">
              <g class="${coin ? 'sky-coin' : 'sky-dollar'}">
                ${coin ? coinArt(i) : dollarArt()}
              </g>
            </g>
          </g>
        </g>`).join('')}
  </g>`;
}
