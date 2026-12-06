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
// atlas order: every district's tools in turn
export const MARKS = DISTRICTS.flatMap((d) => d.tools);
export const MARK_COLS = 8, MARK_ROWS = 5, MARK_CELL = 128;
const deptOfTool = (slug) => DISTRICTS.findIndex((d) => d.tools.includes(slug));

// The hall the page opens in is Nectar's (Billing's lead tool, the peach). Of its 45 columns of desks round the drum,
// the floor carries columns -7..3 (its centre line falls at column -2.1); the middle three rows of the floor are
// Nectar's and wear its colour, a couple of rows either side carry other tools in theirs, and every other column, the
// outer floor and the shelves up the walls, carries Nectar again: the hall is predominantly its own tool.
export const HALL = {
  tool: 'nectar',
  middle: [-3, -2, -1],
  sides: { '-5': 'gauge', '-4': 'lamp', '0': 'pantry', '1': 'coffer' },   // distinct colours beside the peach
};
const colIndex = (c) => ((c % 45) + 45) % 45;
export const COLUMN_MARK = new Array(45).fill(MARKS.indexOf(HALL.tool));
export const COLUMN_WORN = new Array(45).fill(0);
HALL.middle.forEach((c) => { COLUMN_WORN[colIndex(c)] = 1; });
for (const [c, slug] of Object.entries(HALL.sides)){ COLUMN_MARK[colIndex(+c)] = MARKS.indexOf(slug); COLUMN_WORN[colIndex(+c)] = 1; }
// the department each column's tool serves (its second ink, its sheet traffic, its jobs)
export const COLUMN_DISTRICT = COLUMN_MARK.map((m) => deptOfTool(MARKS[m]));
