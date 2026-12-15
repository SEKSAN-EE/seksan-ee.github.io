// Exposes window.Scene3D for the classic page scripts. If WebGL is missing it is set to null,
// and if this module fails to load at all it stays undefined: both fall back to the 2-D canvas.
import { Stage, ThumbPool, reduced } from './engine.js';
import { SCENES } from './scenes.js';

let ok = false;
try { const c = document.createElement('canvas'); ok = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { ok = false; }

const cache = {};
const make = key => cache[key] || (cache[key] = (SCENES[key] || SCENES.classify)());
let pool = null;

window.Scene3D = ok ? {
  reduced,
  has: key => key in SCENES,
  stage(host, key, opts = {}) {
    host.classList.add('g3');
    const st = new Stage(host, () => make(key), opts);
    return { set: k => st.set(() => make(k)), toggle: () => st.toggle(), step: i => st.step(i), steps: () => st.inst.steps || [] };
  },
  thumb(host, key, opts = {}) {
    host.classList.add('g3');
    (pool || (pool = new ThumbPool())).add(host, () => (SCENES[key] || SCENES.classify)(), opts);
  }
} : null;
