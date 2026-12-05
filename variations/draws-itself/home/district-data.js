// The nine functions of the business and the JustEvery seed tools that run each one: every released tool with a
// mark, each under the function it serves. Marks are /marks/<slug>.svg. Pastels are the tools' own
// (final/data/tools.json colors.pastel).
export const DISTRICTS = [
  { name: 'Billing', tools: ['nectar', 'gauge', 'coffer'] },
  { name: 'Books', tools: ['pantry', 'coaster', 'easel', 'purse'] },
  { name: 'Status', tools: ['lamp', 'uptime', 'oncall', 'spool'] },
  { name: 'Hiring', tools: ['lodge', 'willow', 'beam', 'lanyard'] },
  { name: 'Orders', tools: ['pier', 'larder', 'cradle'] },
  { name: 'Sales', tools: ['orbit', 'locket', 'dial', 'mango', 'pencil'] },
  { name: 'Team', tools: ['nook', 'slate', 'vector', 'chest'] },
  { name: 'Field service', tools: ['glove', 'gasket', 'terrace', 'cabin', 'balm'] },
  { name: 'Support', tools: ['happytohelp', 'penny', 'buoy'] },
];
export const TOOL_NAMES = {
  nectar: 'Nectar', gauge: 'Gauge', coffer: 'Coffer', pantry: 'Pantry', coaster: 'Coaster', easel: 'Easel',
  purse: 'Purse', lamp: 'Lamp', uptime: 'Uptime', oncall: 'Oncall', spool: 'Spool', lodge: 'Lodge',
  willow: 'Willow', beam: 'Beam', lanyard: 'Lanyard', pier: 'Pier', larder: 'Larder', cradle: 'Cradle',
  orbit: 'Orbit', locket: 'Locket', dial: 'Dial', mango: 'Mango', pencil: 'Pencil', nook: 'Nook', slate: 'Slate',
  vector: 'Vector', chest: 'Chest', glove: 'Glove', gasket: 'Gasket', terrace: 'Terrace', cabin: 'Cabin',
  balm: 'Balm', happytohelp: 'HappyToHelp', penny: 'Penny', buoy: 'Buoy',
};
export const TOOL_PASTEL = {
  uptime: '#cfccf4', happytohelp: '#a9e5ed', nook: '#fbc2c4', lamp: '#fbde9c', cradle: '#d8ea99', vector: '#b1c8fe',
  slate: '#b6dbca', pencil: '#fed07c', orbit: '#febba9', mango: '#ffca9c', dial: '#e4d4b5', penny: '#e7b99e',
  oncall: '#bfd1ea', spool: '#f7e890', balm: '#b5e3d7', beam: '#d3dbb4', cabin: '#bedfd1', chest: '#d4d0ff',
  coaster: '#b5e4b7', coffer: '#f6cda6', easel: '#ffc4cf', gasket: '#c3d6ff', gauge: '#ade1e5', glove: '#ffc7b7',
  larder: '#ffc6bd', locket: '#ffc4ca', lodge: '#ffc6bd', nectar: '#ffc6c0', pantry: '#c9d6f1', pier: '#c2d6fe',
  purse: '#bdd8ff', willow: '#ffc4cf', buoy: '#eac7fb', lanyard: '#bbe2bf', terrace: '#cdd5f1',
};
// the tools the "Something else" request draws, one after another, and what each is doing once drawn
export const MORE = [
  ['terrace', 'Looking after your tenancies'], ['cabin', 'Running your rentals'], ['gasket', 'Keeping your kit running'],
  ['nook', 'Turning chat into decisions'], ['vector', 'Tracking your issues'], ['balm', 'Running your practice'],
  ['gauge', 'Billing your time'], ['coffer', 'Taking your donations'], ['larder', 'Running your workshop stock'],
  ['lamp', 'Posting your status'], ['slate', 'Keeping your wiki'], ['oncall', 'Running your on-call'],
  ['cradle', 'Keeping your records'], ['pencil', 'Running your forms'], ['chest', 'Filing what arrives'],
  ['penny', 'Collecting feature requests'], ['buoy', 'Watching your renewals'],
];
// atlas order: every district's tools in turn
export const MARKS = DISTRICTS.flatMap((d) => d.tools);
export const MARK_COLS = 8, MARK_ROWS = 5, MARK_CELL = 128;
