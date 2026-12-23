// The one background: slow light behind ribbed glass, black and white, with film grain.
// Drawn in WebGL so it moves.
import { program } from './gl';

export const THEME = { ink: '#ffffff', mute: 'rgba(255,255,255,0.72)', track: 'rgba(255,255,255,0.22)', shadow: 'rgba(0,0,0,0.6)' };

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uT, uCalm, uRib, uGrain;
uniform vec2 uRes;
float hash(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }

// a sheet of light: crisp along one edge, fading away from it
float sheet(float d, float fade, float edge){
  float on = smoothstep(-edge, edge, d);
  return on * exp(-max(d, 0.0) / fade) + 0.55 * exp(-pow(d / (edge * 1.3), 2.0));
}
float light(vec2 p){
  float t = uT * 0.22;
  float a = -0.5 * p.x + 0.2 * sin(p.x * 1.9 + t * 1.5) + 0.1 * sin(p.x * 3.3 - t) + 0.34;
  float b = -0.72 * p.x + 0.24 * sin(p.x * 1.5 - t * 1.2 + 1.4) - 0.3 + 0.08 * sin(t * 1.7);
  float c = -0.4 * p.x + 0.22 * sin(p.x * 2.2 + t + 3.0) + 0.98;
  float l = sheet(a - p.y, 0.3, 0.035) * (0.62 + 0.38 * sin(p.x * 1.3 + t * 2.0 + 0.6));
  l += sheet(p.y - b, 0.26, 0.05) * 0.5 * (0.6 + 0.4 * sin(p.x * 1.7 - t * 1.6 + 2.0));
  l += sheet(p.y - c, 0.3, 0.06) * 0.32;
  return l;
}
void main(){
  float asp = uRes.x / uRes.y;
  vec2 p = (vUv - 0.5) * 2.0 * vec2(asp, 1.0);
  // each rib is a lens: it squeezes a wide slice of the light behind it into its own width
  float x = vUv.x * uRes.x / uRib, id = floor(x), u = fract(x) - 0.5;
  float w = 2.0 * uRib / uRes.y;
  float bend = u * 3.4 + 26.0 * u * u * u * u * u * 1.9;
  float l = light(vec2((id + 0.5) * w - asp + bend * w, p.y));
  l *= 1.0 - 0.32 * smoothstep(0.36, 0.5, u) + 0.1 * smoothstep(-0.38, -0.5, u);
  // step back where words are
  float words = exp(-pow(p.x / 0.98, 4.0)) * exp(-pow(p.y / 0.95, 6.0));
  float ends = smoothstep(0.5, 0.72, abs(p.y)) * exp(-pow(p.x / 0.8, 4.0));
  l *= mix(1.0 - 0.6 * ends, 1.0 - 0.74 * words, uCalm);
  float v = 0.075 + 0.86 * (1.0 - exp(-2.3 * l * (0.55 + 0.45 * smoothstep(0.0, 0.7, l))));
  vec3 cell = vec3(floor(gl_FragCoord.xy), floor(uT * 15.0) + 1.0);
  float g = (hash(cell) + hash(cell + 71.7)) * 0.5 - 0.5;
  v += uGrain * g * (0.1 + 0.16 * v);
  gl_FragColor = vec4(vec3(v), 1.0);
}`;

export function makeBackdrop(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
  const { u } = program(gl, FRAG);
  gl.viewport(0, 0, w, h);
  gl.uniform2f(u.uRes, w, h);
  gl.uniform1f(u.uRib, h / 32);
  const uT = u.uT, uCalm = u.uCalm, uGrain = u.uGrain;
  return {
    canvas,
    // calm: 0 = full light (the card is on stage), 1 = dimmed behind words
    draw(t, calm = 0, grain = 1) { gl.uniform1f(uT, t); gl.uniform1f(uGrain, grain); gl.uniform1f(uCalm, calm); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    dispose() { const l = gl.getExtension('WEBGL_lose_context'); l && l.loseContext(); },
  };
}
