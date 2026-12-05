// The hall: a level floor of desks laid out on a square grid, in districts of 4 x 4 desks, one tool per district.
// The grid runs along world -X (toward the left vanishing point) and -Z (toward the right one); the camera stands
// near the origin corner looking between them, so every desk edge runs to one of two vanishing points.
import { DISTRICTS, TOOL_PASTEL } from './district-data.js';

export const H = {
  PX: 3.3, PZ: 3.0,          // desk pitch along x and z
  DN: 4,                     // desks per district side
  AISLE: 2.6,                // extra gap between districts
  X0: 2.2, Z0: 2.2,          // the near corner of the hall (the camera stands at the origin)
  EYE: 3.5,                  // eye height
  ALPHA: 50.5 * Math.PI / 180,  // angle from the view axis to the left vanishing point (the right one is 90 deg - this)
};
H.DX = H.DN * H.PX + H.AISLE;   // district pitch along x
H.DZ = H.DN * H.PZ + H.AISLE;

// every tool with a district function, round-robin so neighbouring districts differ
const TOOLS = DISTRICTS.flatMap((d, di) => d.tools.map((slug, k) => ({ slug, district: di, lead: k === 0 })));

// build the desk list for a hall of nx x nz districts. Each desk: world centre (x, z), rotation (0 or pi),
// district index, tool slug, and its distance from the camera's ground point.
export function layoutHall(ndx, ndz){
  const desks = [], districts = [];
  let t = 0;
  for (let j = 0; j < ndz; j++){
    for (let i = 0; i < ndx; i++){
      const tool = TOOLS[(i * 7 + j * 11 + t++) % TOOLS.length];
      const cx = H.X0 - (i + 0.5) * H.DX, cz = H.Z0 - (j + 0.5) * H.DZ;
      const d = { i, j, cx, cz, tool: tool.slug, fn: DISTRICTS[tool.district].name, desks: [] };
      districts.push(d);
      for (let b = 0; b < H.DN; b++){
        for (let a = 0; a < H.DN; a++){
          const x = cx + (a - (H.DN - 1) / 2) * H.PX, z = cz + (b - (H.DN - 1) / 2) * H.PZ;
          // desks inside a district are run by the different tools of its function, in turn
          const fnTools = DISTRICTS[tool.district].tools;
          const slug = fnTools[(fnTools.indexOf(tool.slug) + a + b * 2) % fnTools.length];
          const desk = { x, z, rot: b % 2 ? Math.PI : 0, district: districts.length - 1, tool: slug, dist: Math.hypot(x, z) };
          d.desks.push(desks.length);
          desks.push(desk);
        }
      }
    }
  }
  return { desks, districts };
}

// give a district a tool (the chips' districts take their tool's slug)
export function setDistrictTool(hall, di, slug){
  const d = hall.districts[di];
  d.tool = slug;
  d.fn = DISTRICTS.find((x) => x.tools.includes(slug)).name;
  for (const k of d.desks) hall.desks[k].tool = slug;
}

export const pastelOf = (slug) => TOOL_PASTEL[slug] || '#d6dbe6';
