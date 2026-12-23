// Draws the card as a real 3D object (perspective, rounded corners) onto a
// transparent WebGL canvas. Used by the story video.
import { drawFront, drawBack, CARD_W, CARD_H } from './drawCard';
import { program, texture } from './gl';
import { CARD_FRAG } from './cardShader';

const VERT = `
attribute vec2 p;
uniform mat4 uMVP;
uniform vec2 uSize;
varying vec2 vUv;
void main(){
  vUv = p * 0.5 + 0.5; vUv.y = 1.0 - vUv.y;
  gl_Position = uMVP * vec4(p * uSize, 0.0, 1.0);
}`;

function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k];
  return o;
}
const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]; };
const trans = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const rotY = (a) => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
const rotX = (a) => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1];

export function makeCardRenderer(card, img, w, h, scale = 1.7, fov = 0.42, still = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const gl = canvas.getContext('webgl', { antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true, alpha: true });
  const prog = program(gl, CARD_FRAG, VERT);
  const front = drawFront(card, img, scale, 1);
  const back = drawBack(card, img, scale);
  texture(gl, 0, front.ink); texture(gl, 1, front.foil);
  texture(gl, 2, back.ink); texture(gl, 3, back.foil);
  gl.uniform1i(prog.u.uInk, 0); gl.uniform1i(prog.u.uFoil, 1);
  gl.uniform1i(prog.u.uInkB, 2); gl.uniform1i(prog.u.uFoilB, 3);
  gl.uniform1f(prog.u.uRound, 1); gl.uniform1f(prog.u.uStill, still ? 1 : 0);
  gl.uniform2f(prog.u.uSize, 0.5 * CARD_W / CARD_H, 0.5);
  gl.viewport(0, 0, w, h);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const proj = persp(fov, w / h, 0.1, 20);

  return {
    canvas,
    // ry/rx in degrees (ry may go past 180 to show the back), dist = camera distance
    draw(ry, rx, dist = 3.1) {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const a = ry * Math.PI / 180;
      const norm = ((ry % 360) + 360) % 360;
      const back = norm > 90 && norm < 270;
      gl.uniformMatrix4fv(prog.u.uMVP, false, new Float32Array(mul(proj, mul(trans(0, 0, -dist), mul(rotX(rx * Math.PI / 180), rotY(a))))));
      gl.uniform1f(prog.u.uBack, back ? 1 : 0);
      gl.uniform2f(prog.u.uTilt, Math.sin(a) * (back ? -1 : 1) * 1.3, -rx / 12);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() { const l = gl.getExtension('WEBGL_lose_context'); l && l.loseContext(); },
  };
}
