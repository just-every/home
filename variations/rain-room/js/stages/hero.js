// The opening: the dry circle sits round the headline until you move; now and then a slip drifts into the clearing.
import { Approvals } from './approvals.js';

export class Hero {
  constructor(el, dir) {
    this.el = el; this.dir = dir;
    this.clearEl = el.querySelector('[data-clear]');
    this.approvals = new Approvals(el.querySelector('.rest'), dir);
    this.approvals.start();
  }
  update(S, dt, warm) {
    S.pointerR = this.dir.pointerR;
    this.approvals.update(S, dt, true);
  }
  always(S, dt, active) { if (!active) this.approvals.update(S, dt, false); }
}
