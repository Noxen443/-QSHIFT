#!/usr/bin/env node
// Renders a video page frame by frame and encodes it with ffmpeg.
//
//   node render.cjs 01-teaser.html out/01-teaser.mp4            full render (30 fps, H.264, X-ready)
//   node render.cjs 01-teaser.html out/check --stills=1,4.5,9   PNG stills at the given seconds
//   options: --fps=30  --w=1080 --h=1080 (viewport)  --clean (hide the progress bar, for still images)
//            --gl (software WebGL, for the 3D pages such as 09-cinematic.html)
//
// The page must define window.DURATION and window.render(t).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const [, , input, output, ...rest] = process.argv;
if (!input || !output) {
  console.error('usage: node render.cjs <page.html> <out.mp4 | out-prefix --stills=1,2,3> [--fps=30]');
  process.exit(1);
}
const args = Object.fromEntries(rest.map(a => a.replace(/^--/, '').split('=')));
const fps = Number(args.fps || 30);
const W = Number(args.w || 1080);
const H = Number(args.h || 1080);

(async () => {
  const browser = await chromium.launch('gl' in args ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.goto('file://' + path.resolve(input));
  await page.evaluate(() => document.fonts.ready);
  if ('clean' in args) await page.addStyleTag({ content: '.progress{display:none!important}' });
  const duration = await page.evaluate(() => window.DURATION);
  fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });

  if (args.stills) {
    for (const s of args.stills.split(',')) {
      await page.evaluate(t => window.render(t), Number(s));
      await page.screenshot({ path: `${output}-${s}.png` });
    }
    await browser.close();
    return;
  }

  const frames = Math.round(duration * fps);
  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
    '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
    '-map', '0:v', '-map', '1:a', '-shortest',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart', output,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  const started = Date.now();
  for (let i = 0; i < frames; i++) {
    await page.evaluate(t => window.render(t), i / fps);
    const buf = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 90 === 0) process.stdout.write(`\rframe ${i}/${frames}`);
  }
  ff.stdin.end();
  const code = await new Promise(r => ff.on('close', r));
  await browser.close();
  console.log(`\rdone: ${frames} frames, ${((Date.now() - started) / 1000).toFixed(0)}s, ffmpeg exit ${code} -> ${output}`);
  process.exit(code);
})();
