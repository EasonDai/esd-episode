/* Small, framework-free scroll primitives. Durations are in seconds. */
((root, build) => {
  if (typeof module !== 'undefined' && module.exports) module.exports = build();
  else root.ScrollMotion = build();
})(globalThis, () => {
  'use strict';
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const range = (a, b, v) => a === b ? Number(v >= a) : clamp((v - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);
  const smooth = (a, b, v) => ease(range(a, b, v));
  const damp = (a, b, rate, seconds) => mix(a, b, 1 - Math.exp(-rate * Math.max(0, seconds)));

  // The position is absolute. Only the secondary response has a memory.
  function scrollState() {
    let previous, speed = 0;
    return {
      sample(y, seconds, viewport, reset = false) {
        if (reset || previous == null || seconds > .18 || seconds <= 0 || viewport <= 0) speed = 0;
        else {
          const value = clamp((y - previous) / (seconds * viewport * 2.4), -1, 1);
          speed = damp(speed, value, Math.abs(value) > Math.abs(speed) ? 19 : 9, seconds);
          if (Math.abs(speed) < 0.0004) speed = 0;
        }
        previous = y;
        return speed;
      }
    };
  }
  // A normalized sticky section, including top offsets on small screens.
  function pinned(rect, stageHeight, top = 0) {
    return range(0, Math.max(1, rect.height - stageHeight), top - rect.top);
  }
  // The same sample drives an accessible DOM control and its WebGL surface.
  // Rectangles are normalized [left, bottom, width, height]. +Y points up.
  function corner(u, v, p, box, velocity = 0) {
    const lag = .21 * (1 - u) + .075 * (1 - v);
    const t = smooth(lag, lag + .715, p);
    const arc = 4 * t * (1 - t);
    const x = mix(box[0] + u * box[2], u, t);
    const y = mix(box[1] + v * box[3], v, t);
    return [x + arc * .075 * (1 - x) * (v - .24),
      y + arc * (.094 * Math.sin(3.14159265 * u) - .052 * u + .037 * velocity)];
  }
  // Use the input clock (milliseconds), not the number of render frames.
  // Only distances between successive input events carry energy. Resting
  // over a link and re-entering the window never emit a stationary stamp.
  function strokeState() {
    let x, y, time, speed = 0;
    return {
      reset() { time = undefined; speed = 0 },
      sample(px, py, ms) {
        const elapsed = (ms - time) * .001;
        const distance = Math.hypot(px - x, py - y);
        x = px; y = py; time = ms;
        if (!(elapsed > 0) || elapsed > .22) {
          speed = 0;
          return null;
        }
        const velocity = Math.min(4900, distance / Math.max(.002, elapsed));
        speed = damp(speed, velocity, velocity > speed ? 31 : 16, elapsed);
        const t = 1 - Math.exp(-Math.max(0, speed - 72) / 1170);
        // A faint capillary ripple remains on slow moves. Strong strokes
        // retain the full range of the original nonlinear response.
        const lift = .071 * smooth(78, 247, speed) * (1 - smooth(415, 1010, speed));
        const power = smooth(72, 214, speed) * Math.pow(t, 1.22) + lift;
        return {speed, power, distance};
      }
    };
  }
  // Pure layout functions for scroll-linked masks. Positions are CSS pixels,
  // not fractions of the device-pixel backing store. Transform the two pages
  // first so their origins agree, then crop only the incoming artwork.
  function slashWindow(w,h,axis,amount,slope=.835){
    const u=clamp(amount),extent=w+slope*h;
    const lo=mix(axis,-3,u),hi=mix(axis,extent+5,u),bottom=h+2;
    return [[lo,0],[hi,0],[hi-bottom*slope,bottom],[lo-bottom*slope,bottom]];
  }
  function splitWindow(w,h,at,amount,stacked=false,pageHeight=h){
    const gap=1-clamp(amount);
    return stacked?[at*gap,0,Math.max(0,pageHeight-h)+(h-at)*gap,0]:
      [0,(w-at)*gap,0,at*gap];
  }
  function chapterProgress(top,scrollY,height){
    return height>0?clamp(1-(top-scrollY)/height):Number(scrollY>=top);
  }
  // The feature and its hand-scrubbed study use the very same two turns.
  // The swap happens while the printed reverse completely covers the face.
  function cardTurn(p){
    const t=smooth(.12,.427,p),u=smooth(.554,.891,p);
    return {t,u,exchange:p>.5,yaw:(t+u)*180,pitch:-7*Math.sin(t*Math.PI)+7*Math.sin(u*Math.PI)};
  }
  return {clamp,mix,range,ease,smooth,damp,scrollState,pinned,corner,strokeState,cardTurn,
    slashWindow,splitWindow,chapterProgress};
});
