import { FILM } from './gl';
import { CARD_W, CARD_H } from './drawCard';

// The card's light: a soft iridescent band slides across with the tilt.
//  - red mask   = stamped foil -> dark holographic metal that flares in the band
//  - green mask = hologram laminate on the photo -> the photo shimmers in rainbow tones
export const CARD_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uInk;
uniform sampler2D uFoil;
uniform sampler2D uInkB;
uniform sampler2D uFoilB;
uniform float uBack;
uniform vec2 uTilt;
uniform float uRound;
uniform float uStill;
${FILM}
void main(){
  vec2 uv = vUv;
  if (uBack > 0.5) uv.x = 1.0 - uv.x;
  vec3 ink = uBack > 0.5 ? texture2D(uInkB, uv).rgb : texture2D(uInk, uv).rgb;
  vec3 m = uBack > 0.5 ? texture2D(uFoilB, uv).rgb : texture2D(uFoil, uv).rgb;
  float stamp = m.r, lam = m.g;

  vec2 asp = vec2(${(CARD_W / CARD_H).toFixed(4)}, 1.0);
  float s = dot((uv - 0.5) * asp, normalize(vec2(1.0, 0.55)));
  float c = -uTilt.x * 0.8 + uTilt.y * 0.4;
  float band = exp(-pow((s - c) / 0.3, 2.0));
  vec3 holo = film(s * 0.6 + uTilt.x * 0.4 - uTilt.y * 0.25 + 0.1);

  // whole card: a light laminate
  float lum = dot(ink, vec3(0.333));
  vec3 col = ink * mix(vec3(1.0), holo * 1.05, 0.08 + 0.32 * band) + band * mix(0.025, 0.05, lum) + holo * band * 0.05 * (1.0 - lum);

  // photo: rainbow hologram that moves across the face
  // photo: a thin rainbow film that follows the light; strongest in the bright parts
  vec3 hp = film(s * 1.1 + uTilt.x * 0.7 - uTilt.y * 0.4);
  float k = smoothstep(0.0, 0.05, lam) * (0.12 + 0.5 * band) * (0.45 + 0.55 * lam);
  vec3 screenMix = 1.0 - (1.0 - col) * (1.0 - hp * 0.55);
  col = mix(col, screenMix * mix(vec3(1.0), hp * 1.08, 0.35), k);

  // stamped foil
  vec3 metal = mix(vec3(0.09, 0.1, 0.13), holo * 0.92, 0.22 + 0.65 * band) + pow(band, 6.0) * 0.22;
  // bright foil (used on the dark back): silvery rainbow that flares in the light
  vec3 bright = mix(vec3(0.74, 0.76, 0.82), holo * 1.02, 0.45 + 0.45 * band) * (0.78 + 0.45 * band) + pow(band, 5.0) * 0.3;
  col = mix(col, mix(metal, bright, m.b), stamp);

  // still pictures: clean paper and solid numbers; the hologram lives on the photo and the sticker only
  if (uStill > 0.5) {
    col = ink;
    vec2 q = (uv - vec2(0.1867, 0.3533)) * asp;                 // from the middle of the photo
    float across = dot(q, normalize(vec2(-0.62, 1.0))) + 0.0 + 0.03 * sin(q.x * 5.0);
    float ray = exp(-pow(across / 0.062, 2.0)) * step(0.02, lam);
    vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (across * 3.6 + vec3(0.0, 0.28, 0.6)));
    col = mix(col, 1.0 - (1.0 - col * 0.55) * (1.0 - rainbow * 0.95), ray * 0.8);
    float sticker = stamp * m.b * step(0.85, uv.x) * step(uv.y, 0.3);
    col = mix(col, film((uv.x - 0.85) * 5.0 + uv.y * 1.6) * 0.95, sticker);
  }

  float a = 1.0;
  if (uRound > 0.5) {
    vec2 q = abs((uv - 0.5) * asp) - (0.5 * asp - 0.042 * asp.x);
    float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.042 * asp.x;
    a = 1.0 - smoothstep(-0.0015, 0.0015, dist);
    // a lit edge, so the dark back stands off a dark background
    col += 0.3 * smoothstep(-0.007, -0.002, dist) * uBack;
  }
  gl_FragColor = vec4(col * a, a);
}`;
