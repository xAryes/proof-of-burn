// The 3D film of anyone's card, start to finish: textures, Blender, mp4 and gif.
//   npm run film -- <github-login or full card link> [--film crew] [--out film] [--draft] [--music song.wav --drop 49.47]
// --film crew (the usual one), close, wall or deal: 4:5, with words (render/crew.py, shots.py, words.json). square: one card, no words.
// Needs the site running (npm start), Blender 5 and ffmpeg. --draft is small and quick; the real one takes one to two hours on an M4.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const a = process.argv.slice(2);
const out = path.resolve(a.includes('--out') ? a.splice(a.indexOf('--out'), 2)[1] : 'film');
const draft = a.includes('--draft') && a.splice(a.indexOf('--draft'), 1);
const opt = (k) => (a.includes(k) ? a.splice(a.indexOf(k), 2)[1] : null);
const FILMS = ['crew', 'close', 'wall', 'deal', 'square'], film = a.includes('--film') ? opt('--film') : 'crew', crew = film === 'square' ? null : film;
if (!FILMS.includes(film)) { console.error(`--film needs one of: ${FILMS.join(', ')}.`); process.exit(1); }
const music = opt('--music'), drop = opt('--drop');
if (music && (!fs.existsSync(music) || !(Number(drop) > 0))) { console.error('--music needs a sound file that exists, and --drop the second where the beat lands.'); process.exit(1); }
const who = a[0];
if (!who) { console.error('Usage: npm run film -- <github-login or card link> [--film crew|close|wall|deal|square] [--out film] [--draft]'); process.exit(1); }
const url = /^https?:/.test(who) ? who : `http://localhost:3950/${who}`;
const here = import.meta.dirname;
const blender = process.env.BLENDER || ['/Applications/Blender.app/Contents/MacOS/Blender'].find((p) => fs.existsSync(p)) || 'blender';
const run = (cmd, args, quiet) => {
  const r = spawnSync(cmd, args, { stdio: quiet ? ['ignore', 'ignore', 'inherit'] : 'inherit' });
  if (r.error || r.status) { console.error(r.error?.code === 'ENOENT' ? `${cmd} is not installed.` : `${path.basename(cmd)} failed.`); process.exit(1); }
};
for (const [cmd, flag] of [[blender, '--version'], ['ffmpeg', '-version']]) run(cmd, [flag], true);
const login = new URL(url).pathname.slice(1).replace(/[^\w-]/g, '') + (crew ? `-${crew}` : '');
const work = path.join(out, `${login}-${draft ? 'draft' : 'full'}`), frames = path.join(work, 'frames');
console.log('1/3 card textures'); run(process.execPath, [path.join(here, 'faces.mjs'), url, path.join(work, 'faces'), '3', ...(crew ? ['crew'] : [])]);
console.log('2/3 rendering 700 frames (the very first run also prepares the graphics card, which can take 20 minutes)');
run(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(here, 'scene.py'), '--', path.join(work, 'faces'), frames, '--range', '1:700', '--res', draft ? '360' : '1080', '--spp', draft ? '16' : '64', '--resume', ...(crew ? ['--film', crew] : [])], true);
if (fs.readdirSync(frames).filter((f) => f.endsWith('.png')).length < 700) { console.error('Some frames are missing. Run the same command again to continue.'); process.exit(1); }
console.log('3/3 video and gif'); run('sh', [path.join(here, 'finish.sh'), frames, path.join(out, login)]);
if (music) {
  const mp4 = path.join(out, `${login}.mp4`), snd = path.join(work, 'sound.wav'), tmp = path.join(work, 'with-sound.mp4');
  run('uv', ['run', '-q', '--with', 'numpy,scipy,soundfile,pyloudnorm', path.join(here, 'sound.py'), music, drop, snd]);
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-i', snd, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', tmp]);
  fs.renameSync(tmp, mp4);
}
console.log(`\n${path.join(out, login)}.mp4\n${path.join(out, login)}.gif\n(frames are kept in ${work}; delete it before rendering new numbers)`);
