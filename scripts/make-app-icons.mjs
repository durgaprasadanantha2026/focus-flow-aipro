// Generates the Android launcher icons and splash screens from the same mark
// the web app uses, so the phone shows one consistent FocusFlow logo.
//
//   node scripts/make-app-icons.mjs
//
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

import sharp from 'sharp'

const res = path.resolve('android/app/src/main/res')

const gradient = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34D399"/><stop offset="1" stop-color="#818CF8"/></linearGradient></defs>`

/** Focus ring + wave, drawn for a 512 canvas. */
function glyph(cx, cy, r, stroke) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#fff" stroke-width="${stroke}"/>
<path d="M${cx - r} ${cy} Q${cx - r / 2} ${cy - r * 0.6} ${cx} ${cy} T${cx + r} ${cy}" fill="none" stroke="#fff" stroke-width="${stroke * 0.88}" stroke-linecap="round"/>`
}

const squareMark = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${gradient}<rect width="512" height="512" rx="116" fill="url(#g)"/>${glyph(256, 256, 132, 26)}</svg>`

const roundMark = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${gradient}<circle cx="256" cy="256" r="256" fill="url(#g)"/>${glyph(256, 256, 118, 24)}</svg>`

// Adaptive-icon foreground: 108dp canvas, glyph inside the 72dp safe zone.
const foreground = `<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" viewBox="0 0 108 108">${glyph(54, 54, 26, 6)}</svg>`

const LAUNCHER = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 }
const FOREGROUND = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 }

async function render(svg, size) {
  return sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png().toBuffer()
}

for (const [density, size] of Object.entries(LAUNCHER)) {
  const dir = path.join(res, `mipmap-${density}`)
  await writeFile(path.join(dir, 'ic_launcher.png'), await render(squareMark, size))
  await writeFile(path.join(dir, 'ic_launcher_round.png'), await render(roundMark, size))
  await writeFile(path.join(dir, 'ic_launcher_foreground.png'), await render(foreground, FOREGROUND[density]))
  console.log(`mipmap-${density}: ${size}px launcher + ${FOREGROUND[density]}px foreground`)
}

const SPLASH_DIRS = [
  'drawable',
  'drawable-port-mdpi',
  'drawable-port-hdpi',
  'drawable-port-xhdpi',
  'drawable-port-xxhdpi',
  'drawable-port-xxxhdpi',
  'drawable-land-mdpi',
  'drawable-land-hdpi',
  'drawable-land-xhdpi',
  'drawable-land-xxhdpi',
  'drawable-land-xxxhdpi',
]

for (const dir of SPLASH_DIRS) {
  const file = path.join(res, dir, 'splash.png')
  let width, height
  try {
    ;({ width, height } = await sharp(file).metadata())
  } catch {
    continue
  }
  const logo = Math.round(Math.min(width, height) * 0.28)
  const mark = await render(squareMark, logo)
  await writeFile(
    file,
    await sharp({ create: { width, height, channels: 4, background: '#0D1117' } })
      .composite([{ input: mark, top: Math.round((height - logo) / 2), left: Math.round((width - logo) / 2) }])
      .png()
      .toBuffer(),
  )
  console.log(`${dir}/splash.png: ${width}x${height} with ${logo}px logo`)
}
