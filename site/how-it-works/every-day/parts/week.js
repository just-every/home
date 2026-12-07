// Week (week.css, week-plan.js): an example week on the floor plan. While the plan is on screen, paper rides the
// conveyors and takes its tick; the first time it comes into view the week runs from Monday to now (Wednesday), and
// each job's tag fills in above its tool's desk as the day passes it. When Lamp's update needs you, its sheet takes
// the vermilion tab and lifts away to your desk, where it waits. The day buttons move the week to the end of that
// day, before or after now, and say what happened on it. Reduced motion: the week stands at now and nothing rides.
// Markup: [data-week] holding .week-plan (an empty svg), .week-days buttons [data-day], .week-now, .week-fill,
// the .week-say card on the desk and [data-week-status] (aria-live).
import { drawPlan } from './week-plan.js';

const MARKS = '../../marks/';
const ROOMS = [
  { name: 'Health checks', colour: '#cfccf4', tools: [{ slug: 'uptime', name: 'Uptime' }, { slug: 'spool', name: 'Spool' }] },
  { name: 'Updates', colour: '#febba9', tools: [{ slug: 'orbit', name: 'Orbit' }, { slug: 'lamp', name: 'Lamp' }] },
  { name: 'Backups', colour: '#c9d6f1', tools: [{ slug: 'pantry', name: 'Pantry' }, { slug: 'locket', name: 'Locket' }] },
];
// the week runs 0..100, a day to each fifth; the jobs from the page's example week
const JOBS = [
  { at: 10, tool: 'uptime', name: 'Uptime', text: 'All checks passing' },
  { at: 16, tool: 'orbit', name: 'Orbit', text: 'Restore point made' },
  { at: 28, tool: 'pantry', name: 'Pantry', text: 'Export saved to R2' },
  { at: 44, tool: 'lamp', name: 'Lamp', text: 'Needs you', say: true },
  { at: 70, tool: 'spool', name: 'Spool', text: 'Daily watch' },
  { at: 88, tool: 'locket', name: 'Locket', text: 'Backup saved' },
];
const NOW = 58;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const RUN_MS = 9000;          // Monday to now, the first time
const SEEK_MS = 1100;         // to the end of a day pressed
const SPEED = 30;             // plan units a second along a belt

export function setupWeek(root){
  const svg = root.querySelector('.week-plan');
  const days = [...root.querySelectorAll('[data-day]')];
  const nowEl = root.querySelector('.week-now');
  const fill = root.querySelector('.week-fill');
  const say = root.querySelector('.week-say');
  const status = root.querySelector('[data-week-status]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 760px)');
  let plan, tags = [], lift = null;
  let t = 0, from = 0, to = 0, t0 = 0, dur = 0;
  let visible = false, raf = 0, last = 0, belt = 0, ran = false;

  function build(){
    const cols = narrow.matches ? 1 : 3;
    plan = drawPlan(svg, ROOMS, { cols, RW: cols === 1 ? 320 : 260, RH: cols === 1 ? 200 : 204, marks: MARKS });
    tags = JOBS.map((j) => tag(j));
    lift = sheet();
    belts(0);
    show(true);
  }

  // a job's tag above its tool's desk: a slip with a tick once done, dashed while still to come
  function tag(job){
    const d = plan.desks[job.tool], g = plan.el('g', { class: 'week-tag' + (job.say ? ' is-say' : '') }, plan.top);
    const box = plan.el('rect', { y: -10, height: 20, rx: 3 }, g);
    const mark = plan.el('path', { d: 'M-3.5,0.5L-1,3L3.5,-2', class: 'week-tick' }, g);
    const text = plan.el('text', { x: 9, y: 4, 'font-size': 10.5, 'font-weight': 620, 'font-family': 'Inter, system-ui, sans-serif' }, g);
    text.textContent = job.text;
    const w = text.getComputedTextLength() + 26;
    box.setAttribute('x', -w / 2); box.setAttribute('width', w);
    text.setAttribute('x', -w / 2 + 18); mark.setAttribute('transform', `translate(${-w / 2 + 10} 0)`);
    if (job.say) plan.el('rect', { x: w / 2 - 12, y: -11, width: 6, height: 9, class: 'week-tab' }, g);
    g.setAttribute('transform', `translate(${d.x} ${d.y - 16})`);
    return { g, job };
  }
  // the sheet that lifts from Lamp's desk toward yours
  function sheet(){
    const d = plan.desks.lamp, g = plan.el('g', { class: 'week-lift', opacity: 0 }, plan.top);
    plan.el('rect', { x: -9, y: -11.5, width: 18, height: 23, rx: 1, fill: '#fff', stroke: '#0b2660', 'stroke-width': 1.2 }, g);
    plan.el('path', { d: 'M-5,-6H4M-5,-2.5H2M-5,1H3.5', stroke: '#0b2660', 'stroke-width': 0.9 }, g);
    plan.el('rect', { x: 2.5, y: -14.5, width: 4.5, height: 7, class: 'week-tab' }, g);
    return { g, x: d.x, y: d.y + 10 };
  }

  function belts(dt){
    belt += SPEED * dt;
    for (const b of plan.belts){
      const L = b.xb - b.xa;
      for (const s of b.sheets){
        const x = b.xa + ((s.off * L + belt) % L);
        s.g.setAttribute('transform', `translate(${x.toFixed(1)} ${b.y})`);
        s.tick.setAttribute('opacity', ((x % plan.RW) / plan.RW) > 0.55 ? 1 : 0);
        s.g.setAttribute('opacity', Math.min(1, Math.min(x - b.xa, b.xb - x) / 14).toFixed(2));
      }
    }
  }

  // draw the week at t: the now line, each tag, the lifting sheet and the card on your desk
  function show(instant){
    nowEl.style.left = `${t}%`;
    nowEl.classList.toggle('is-end', t > 88);
    nowEl.classList.toggle('is-start', t < 8);
    fill.style.width = `${t}%`;
    const day = Math.min(4, Math.floor(t / 20));
    days.forEach((b, i) => { b.setAttribute('aria-current', i === day ? 'date' : 'false'); b.setAttribute('aria-pressed', String(i === day)); });
    for (const { g, job } of tags) g.classList.toggle('is-done', t >= job.at);
    const sayAt = JOBS.find((j) => j.say).at;
    // the sheet lifts over the six week-units after Lamp's moment, then lies on your desk
    const k = Math.min(Math.max((t - sayAt) / 6, 0), 1);
    if (instant || k === 0 || k === 1) lift.g.setAttribute('opacity', 0);
    else {
      const e = 1 - Math.pow(1 - k, 3);
      lift.g.setAttribute('opacity', (Math.min(k / 0.15, 1) * (1 - Math.max(0, (k - 0.7) / 0.3))).toFixed(2));
      lift.g.setAttribute('transform', `translate(${(lift.x + 60 * e).toFixed(1)} ${(lift.y - 70 * e).toFixed(1)}) rotate(${(-8 * e).toFixed(1)}) scale(${(1 + 0.3 * e).toFixed(2)})`);
    }
    say.classList.toggle('is-landed', t >= sayAt + 5);
  }

  function frame(now){
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (dur){
      const k = Math.min((now - t0) / dur, 1);
      t = from + (to - from) * (dur === RUN_MS ? k : 1 - Math.pow(1 - k, 3));
      if (k === 1) dur = 0;
      show(false);
    }
    belts(dt);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function go(){
    if (!visible || document.hidden || raf || reduced.matches) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  function seek(target, ms){
    if (reduced.matches){ t = target; dur = 0; show(true); return; }
    from = t; to = target; t0 = performance.now(); dur = ms;
    go();
  }

  days.forEach((b, i) => b.addEventListener('click', () => {
    seek(i === 2 ? NOW : (i + 1) * 20 - 2, SEEK_MS);
    const done = JOBS.filter((j) => j.at >= i * 20 && j.at < (i + 1) * 20)
      .map((j) => j.say ? `${j.name} needs you: Approve a change to the public page.` : `${j.name}, ${j.text}.`);
    status.textContent = `${DAYS[i]}: ${done.join(' ') || 'nothing new.'}`;
  }));

  build();
  narrow.addEventListener('change', () => { build(); show(true); });
  document.fonts.ready.then(() => { build(); show(true); });
  if (reduced.matches){ t = NOW; ran = true; show(true); }
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !ran){ ran = true; seek(NOW, RUN_MS); }
    if (visible) go(); else halt();
  }, { threshold: 0.35 }).observe(root);
  document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); else go(); });
}
