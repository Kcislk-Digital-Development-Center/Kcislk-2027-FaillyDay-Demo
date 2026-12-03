import { CanvasTexture, DoubleSide, RepeatWrapping, SRGBColorSpace } from "three";
import { clamp, finish, turn } from "./sculpt.js";

function sheet(w, h = w) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d", { willReadFrequently: true });
}

function texture(canvas, repeatX = 1, repeatY = 1) {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 4;
  return map;
}


function weave(ctx, ground, thread) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = thread;
  for (let y = 0; y < height; y += 4)
    for (let x = (y % 8) / 2; x < width; x += 4) ctx.fillRect(x, y, 1.4, 2.5);
}

function knit(ribbed = false) {
  const ctx = sheet(128);
  weave(ctx, ribbed ? "#b87e54" : "#c88e61", "rgba(255,221,168,.35)");
  if (ribbed) {
    for (let x = 0; x < 128; x += 8) {
      ctx.fillStyle = "#a97245"; ctx.fillRect(x, 0, 1.6, 128);
      ctx.fillStyle = "#d9a46e"; ctx.fillRect(x + 3, 0, 1.5, 128);
    }
  }
  return texture(ctx.canvas, ribbed ? 10 : 6, ribbed ? 1 : 4);
}

function embroidery() {
  const ctx = sheet(192);
  weave(ctx, "#c58a54", "rgba(255,225,186,.34)");
  ctx.lineJoin = ctx.lineCap = "round";
  for (const x of [0, 96, 192]) {
    for (const offset of [-1, 1]) {
      for (const [weight, tone] of [[3.8, "#aa764c"], [1.9, "#efc695"]]) {
        ctx.strokeStyle = tone; ctx.lineWidth = weight; ctx.beginPath();
        for (let y = -1; y <= 193; y += 2) {
          const px = x + offset * (12 + 7 * Math.sin(y / 96 * turn));
          if (y < 0) ctx.moveTo(px, y); else ctx.lineTo(px, y);
        }
        ctx.stroke();
      }
    }
    for (let y = 0; y <= 192; y += 16) {
      ctx.beginPath(); ctx.ellipse(x, y, 3.3, 4.5, 0, 0, turn);
      ctx.strokeStyle = "#ebbd88"; ctx.lineWidth = 3; ctx.stroke();
      ctx.globalCompositeOperation = "destination-out"; ctx.fill(); ctx.globalCompositeOperation = "source-over";
    }
  }
  for (const x of [48, 144]) for (const y of [24, 72, 120, 168]) {
    ctx.strokeStyle = "#efc797"; ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      const a = k * turn / 5;
      ctx.beginPath(); ctx.ellipse(x + Math.cos(a)*4.9, y + Math.sin(a)*4.9, 4.0, 2.05, a, 0, turn); ctx.stroke();
    }
  }
  return texture(ctx.canvas, 3.5, 2);
}

function skirtPrint() {
  const ctx = sheet(144);
  weave(ctx, "#ead8bb", "rgba(255,251,229,.70)");
  const marks = [[10,14,8],[44,33,7],[81,11,6],[121,35,8],[25,62,6],[65,81,9],
    [101,58,7],[135,82,6],[9,114,7],[46,132,6],[82,108,8],[112,134,7]];
  for (const [x,y,len] of marks) {
    ctx.beginPath(); ctx.moveTo(x-2, y-len);
    ctx.bezierCurveTo(x-3, y-len-2, x-3, y+1, x+1, y+len);
    ctx.quadraticCurveTo(x+5, y+len+2, x+3, y+len-4); ctx.closePath();
    ctx.fillStyle = "#55463d"; ctx.fill();
  }
  return texture(ctx.canvas, 7, 2.5);
}

export function hairPaint() {
  const ctx = sheet(1024, 256);
  const data = ctx.createImageData(1024, 256);
  for (let y=0; y<256; y++) for (let x=0; x<1024; x++) {
    const t = y / 256, a = x / 1024 * turn;
    const strand = a + .009 * Math.sin(5*a + t*4) + .003 * Math.sin(13*a - t*3);
    const broad = .5 + .5 * Math.cos(19*strand + .9 * Math.sin(4*a));
    const mid = .5 + .5 * Math.sin(strand*83 + 1.4*Math.sin(a*7));
    const fine = (.5 + .5 * Math.sin(strand*233 + .6*Math.cos(37*a))) ** 4;
    const glint = clamp(.12 + .47*broad + .23*mid + .18*fine);
    const i = (y*1024+x)*4;
    data.data.set([38+33*glint, 28+23*glint, 28+21*glint, 255],i);
  }
  ctx.putImageData(data, 0, 0);
  return texture(ctx.canvas);
}

export function wardrobeMaterials() {
  const jersey = knit(), cuffs = knit(true), lace = embroidery(), print = skirtPrint();
  return {
    skin: finish(0xf1c5ab, { roughness: .68, emissive:0xf6c4a7, emissiveIntensity:.12 }),
    blouse: finish(0xffffff, { map: jersey, roughness: .91 }), rib: finish(0xffffff, { map: cuffs }),
    lace: finish(0xffffff, { map: lace, alphaTest: .45, side: DoubleSide, roughness: .86 }),
    cuffLining: finish(0xb17b55,{roughness:.90,side:DoubleSide}),
    skirt: finish(0xffffff, { map: print, roughness: .89, side: DoubleSide }), hem: finish(0xe2cdad),
    leather: finish(0x774729, { roughness: .37 }), sole: finish(0x473329), welt: finish(0x935c36),
    gold: finish(0xbf9766, { metalness: .75, roughness: .27 }), strap: finish(0xf1e3cb),
    steel: finish(0xc5bdb0, { metalness: .83, roughness: .21 }), watch: finish(0x27262a, { roughness: .20 })
  };
}
