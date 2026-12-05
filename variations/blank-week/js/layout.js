// The week as an object in the hall: a sheet lying on the floor, its day columns running away from the camera.
// Morning is the far end, so the evening of every day is nearest you. All numbers are world metres.
import { FLOOR } from './camera.js';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const CAL = {
  x0: -12, x1: 12, colW: 24 / 7,
  zHead0: 1.4, zFar: 9.4, zNear: 50,    // header strip, first hour (far), last hour (near)
  hours: 14,
  y: FLOOR,
  roomZ: 6,                              // where the streams of work enter the room
};
CAL.hourH = (CAL.zNear - CAL.zFar) / CAL.hours;

// the streams in the room
export const STREAM = {
  lanes: 17, laneX0: -11.2, laneX1: 11.2, loop: 230, speed: 9, gap: 16, height: 1.55, followers: 3,
};

// the eight kinds of admin: the words on the block, the tool whose real mark it carries, and its pastel
export const KINDS = [
  { label: 'Follow-ups', tool: 'orbit', fill: '#fdb9a4' },
  { label: 'Refunds', tool: 'nectar', fill: '#ffbfc2' },
  { label: 'Payroll', tool: 'purse', fill: '#b6d3fb' },
  { label: 'Rotas', tool: 'lanyard', fill: '#b9e2bd' },
  { label: 'Month-end', tool: 'pantry', fill: '#cfc9f3' },
  { label: 'Invoices', tool: 'coffer', fill: '#f7dc9c' },
  { label: 'Chasing', tool: 'happytohelp', fill: '#a9e3ec' },
  { label: 'Reconcile', tool: 'coaster', fill: '#d4e6a4' },
];
