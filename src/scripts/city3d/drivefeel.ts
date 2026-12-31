/*
 * The feel of your car under your hands (docs/car-models-plan.md Phase 2g; DOM-free, tested in
 * tests/drivefeel.test.ts; in the cars' fine-detail chunk, carride.ts's hook `feel`): what you ask of the wheel
 * and the pedals is eased before the driving's rules (drive-sim.ts) get it, so a key or a thumb isn't an on/off
 * switch. The rules themselves are as they were: the same top speed, pick-up, grip and tightest turn, and the
 * karts, bikes and traffic don't come through here.
 *
 * - **The wheel** goes on as quickly as ever at a crawl and more gently the faster you're going, comes back to the
 *   middle quicker than it goes on, and quickest of all when you turn it the other way (catching a slide).
 * - **A stick** a little over turns the wheel a little less the faster you go; right over is still right over.
 * - **The pedals** squeeze on and off in about a tenth of a second.
 */
import type { DriveInput } from './drive-sim';

/** How fast the wheel goes on, comes back, and goes over the other way (all of it, per second), at a stop and flat out; the stick's curve flat out */
export const WHEEL = { on: [16, 7.5], back: [18, 11], over: [24, 17], curve: 0.35 } as const;
/** The pedals' squeeze (all of it, per second): on, off, and the brake, the quickest */
export const PEDAL = { on: 9, off: 12, brake: 16 } as const;

/** What your hands and feet are doing: the wheel (-1..1) and the pedals (-1..1) */
export interface Hands {
  steer: number;
  throttle: number;
}
export const newHands = (): Hands => ({ steer: 0, throttle: 0 });

const mix = ([a, b]: readonly [number, number], k: number) => a + (b - a) * k;
const toward = (v: number, to: number, step: number) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

/** A step of the hands towards what's asked, at `pace` (0 stopped, 1 flat out); the input the rules get */
export function ease(h: Hands, inp: DriveInput, pace: number, dt: number): DriveInput {
  const f = Math.max(0, Math.min(1, pace));
  const ask = Math.max(-1, Math.min(1, inp.steer));
  const to = Math.sign(ask) * Math.abs(ask) ** (1 + WHEEL.curve * f);
  const rate = to * h.steer < 0 ? WHEEL.over : Math.abs(to) > Math.abs(h.steer) ? WHEEL.on : WHEEL.back;
  h.steer = toward(h.steer, to, mix(rate, f) * dt);
  const gas = Math.max(-1, Math.min(1, inp.throttle));
  // (from one pedal to the other the foot's off the first at once)
  if (gas * h.throttle < 0) h.throttle = 0;
  h.throttle = toward(h.throttle, gas, (gas < 0 ? PEDAL.brake : Math.abs(gas) > Math.abs(h.throttle) ? PEDAL.on : PEDAL.off) * dt);
  return { ...inp, steer: h.steer, throttle: h.throttle };
}
