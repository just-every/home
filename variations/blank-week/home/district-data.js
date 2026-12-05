// The nine districts round the drum and the JustEvery seed tools that run each one: every released tool with a
// mark (home/public/data/listings.json), each under the function it serves. Marks are marks/<slug>.svg.
export const DISTRICTS = [
  { name: 'Billing', ink: '#b08739', tools: ['nectar', 'gauge', 'coffer'] },
  { name: 'Books', ink: '#6b8c59', tools: ['pantry', 'coaster', 'easel', 'purse'] },
  { name: 'Status', ink: '#547aa3', tools: ['lamp', 'uptime', 'oncall', 'spool'] },
  { name: 'Hiring', ink: '#8f597a', tools: ['lodge', 'willow', 'beam', 'lanyard'] },
  { name: 'Orders', ink: '#8c8740', tools: ['pier', 'larder', 'cradle'] },
  { name: 'Sales', ink: '#6961a1', tools: ['orbit', 'locket', 'dial', 'mango', 'pencil'] },
  { name: 'Team', ink: '#4a878f', tools: ['nook', 'slate', 'vector', 'chest'] },
  { name: 'Field service', ink: '#916647', tools: ['glove', 'gasket', 'terrace', 'cabin', 'balm'] },
  { name: 'Support', ink: '#3d876e', tools: ['happytohelp', 'penny', 'buoy'] },
];
export const TOOL_NAMES = {
  nectar: 'Nectar', gauge: 'Gauge', coffer: 'Coffer', pantry: 'Pantry', coaster: 'Coaster', easel: 'Easel',
  purse: 'Purse', lamp: 'Lamp', uptime: 'Uptime', oncall: 'Oncall', spool: 'Spool', lodge: 'Lodge',
  willow: 'Willow', beam: 'Beam', lanyard: 'Lanyard', pier: 'Pier', larder: 'Larder', cradle: 'Cradle',
  orbit: 'Orbit', locket: 'Locket', dial: 'Dial', mango: 'Mango', pencil: 'Pencil', nook: 'Nook', slate: 'Slate',
  vector: 'Vector', chest: 'Chest', glove: 'Glove', gasket: 'Gasket', terrace: 'Terrace', cabin: 'Cabin',
  balm: 'Balm', happytohelp: 'HappyToHelp', penny: 'Penny', buoy: 'Buoy',
};
// desks show either the standing logo where the lamp was (default) or a cylinder lamp with a flat printed mark
export const DESK_MODE = new URLSearchParams(location.search).get('desk') === 'cylinder' ? 'cylinder' : 'logo';
// atlas order: every district's tools in turn; MARK_START / MARK_COUNT index into it per district
export const MARKS = DISTRICTS.flatMap((d) => d.tools);
export const MARK_START = DISTRICTS.map((d, i) => DISTRICTS.slice(0, i).reduce((a, x) => a + x.tools.length, 0));
export const MARK_COLS = 8, MARK_ROWS = 5, MARK_CELL = 128;
// One tool per column of desks (45 columns, five per district). Inside a district the lead tool takes the centre
// column and the others fill outward, so neighbouring columns always differ and every tool appears; the column
// that runs to your desk (0, billing's centre) is Nectar, whose sheet is waiting.
export const COLUMN_MARK = (() => {
  const out = new Array(45);
  const order = [4, 2, 0, 1, 3];            // column offsets -2..2 -> the k-th tool, cycling
  DISTRICTS.forEach((d, i) => {
    for (let o = -2; o <= 2; o++){
      const col = ((5 * i + o) % 45 + 45) % 45;
      out[col] = MARK_START[i] + order[o + 2] % d.tools.length;
    }
  });
  return out;
})();
