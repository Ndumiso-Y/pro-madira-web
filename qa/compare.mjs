// Stacks the approved mockup (scaled to the capture width) above a browser capture.
// Usage: node qa/compare.mjs <capture.png> <out.jpg> [width]
import sharp from 'sharp';
const [, , cap, out, wArg = '1440'] = process.argv;
const MOCKUP = 'D:/Digital Agency/Pro_Madira/approved-homepage-mockup.png.png';
const W = Number(wArg);
const ref = await sharp(MOCKUP).resize({ width: W }).png().toBuffer();
const refH = (await sharp(ref).metadata()).height;
const shot = await sharp(cap).extract({ left: 0, top: 0, width: W, height: refH }).png().toBuffer();
await sharp({ create: { width: W, height: refH * 2 + 8, channels: 3, background: '#f05a00' } })
  .composite([{ input: ref, top: 0, left: 0 }, { input: shot, top: refH + 8, left: 0 }])
  .jpeg({ quality: 82 }).toFile(out);
console.log(out);
