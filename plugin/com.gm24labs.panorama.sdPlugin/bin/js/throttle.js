import { max, min } from "./util.js";

/* Brake for when the Mac is busy and the Stream Deck app falls behind: drops at once when it is slow and
   recovers while it answers fast, so touches and dials do not wait behind a queue. budget.js sets the normal
   pace. */
const MINIMUM = 100;
const MAXIMUM = 400;
const INITIAL = 400;
const FAST = 60;
const SLOW = 150;
/* with no answer in this time, nothing else is sent */
export const MAX_WAIT = 200;

export function createThrottle() {
  let rate = INITIAL;
  let ceiling = MAXIMUM;
  return {
    get rate() {
      return rate;
    },
    restart() {
      rate = INITIAL;
      ceiling = MAXIMUM;
    },
    /* ms the app took to answer; returns true if it had to slow down */
    record(ms) {
      if (ms > SLOW) {
        ceiling = rate;
        rate = max(MINIMUM, rate * (ms > 600 ? 0.6 : 0.8));
        return true;
      }
      if (ms < FAST) {
        /* near the point where it last got stuck, it climbs slowly */
        rate = min(MAXIMUM, rate + (rate < ceiling * 0.92 ? 32 : 8));
        ceiling = max(ceiling, rate);
      }
      return false;
    },
    /* share of the normal pace the app can take now: 1 is all of it */
    get factor() {
      return rate / MAXIMUM;
    },
  };
}
