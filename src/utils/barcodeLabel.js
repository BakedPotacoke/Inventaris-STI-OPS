// Generator label barcode/QR dari SKU (qr_code) → canvas / PNG.
// Ukuran label dalam milimeter (fisik), dirender 300 DPI. PNG diberi metadata DPI
// sehingga saat dicetak (skala 100%) ukurannya sesuai angka mm.
// Library bwip-js dimuat dinamis, hanya diunduh saat modal dibuka.

export const DPI = 300;
const PX_PER_MM = DPI / 25.4;
const mm = (v) => Math.round(v * PX_PER_MM);

export const JENIS_KODE = {
  code128: { label: 'Barcode', bcid: 'code128' },
  qrcode: { label: 'QR Code', bcid: 'qrcode' },
};

export const UKURAN_LABEL = {
  kecil: { label: 'Kecil', w: 40, h: 25, hint: 'Tag kecil, kabel, aksesori' },
  sedang: { label: 'Sedang', w: 50, h: 30, hint: 'Stiker label umum' },
  besar: { label: 'Besar', w: 70, h: 40, hint: 'Barang besar, rak, kotak' },
};

// Modul (garis tersempit) di bawah ini berisiko sulit dibaca scanner kamera HP.
const MIN_MODUL_MM = 0.25;

const FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
const FONT_MONO = 'ui-monospace, Menlo, Consolas, monospace';

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
}

/**
 * Bangun canvas label berukuran tetap (mm) @300 DPI.
 * @returns {{ canvas: HTMLCanvasElement, info: { widthMm, heightMm, widthPx, heightPx, dpi, modulMm, warning } }}
 */
export async function buildLabelCanvas(item, opts = {}) {
  const { jenis = 'code128', ukuran = 'sedang', tampilNama = true, garisPotong = true } = opts;
  const sku = String(item.sku ?? '').trim();
  if (!sku) throw new Error('SKU kosong.');
  const preset = UKURAN_LABEL[ukuran] ?? UKURAN_LABEL.sedang;

  const { default: bwipjs } = await import('bwip-js/browser');

  const W = mm(preset.w);
  const H = mm(preset.h);
  const margin = mm(2);
  const gap = mm(1);
  const namaPx = mm(2.8);
  const skuPx = mm(2.4);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  // Teks atas (nama) & bawah (SKU)
  let areaTop = margin;
  if (tampilNama && item.nama) {
    ctx.font = `700 ${namaPx}px ${FONT}`;
    ctx.fillText(fitText(ctx, item.nama, W - margin * 2), W / 2, areaTop);
    areaTop += namaPx + gap;
  }
  const skuY = H - margin - skuPx;
  ctx.font = `600 ${skuPx}px ${FONT_MONO}`;
  ctx.fillText(fitText(ctx, sku, W - margin * 2), W / 2, skuY);

  const areaW = W - margin * 2;
  const areaH = skuY - gap - areaTop;
  const is2D = jenis === 'qrcode';
  const baseOpts = {
    bcid: JENIS_KODE[jenis].bcid,
    text: sku,
    paddingwidth: 0,
    paddingheight: 0,
    backgroundcolor: 'FFFFFF',
    ...(is2D ? { eclevel: 'M' } : { height: 10, includetext: false }),
  };

  // Ukur jumlah modul (render skala 1), lalu pilih skala bulat terbesar yang muat.
  const probe = document.createElement('canvas');
  bwipjs.toCanvas(probe, { ...baseOpts, scale: 1 });
  const maxSide = is2D ? Math.min(areaW, areaH) : areaW;
  const fitScale = Math.floor(maxSide / probe.width);
  const scale = Math.max(1, Math.min(fitScale, is2D ? 12 : 6));

  const kode = document.createElement('canvas');
  bwipjs.toCanvas(kode, { ...baseOpts, scale });

  let destW = kode.width;
  let destH = is2D ? kode.height : areaH;
  let modulPx = scale;
  if (fitScale < 1) {
    // SKU terlalu panjang: kode diperkecil paksa agar muat (kurang tajam).
    destW = areaW;
    destH = is2D ? areaW : areaH;
    modulPx = areaW / probe.width;
  }
  const dx = Math.round((W - destW) / 2);
  const dy = Math.round(areaTop + (areaH - destH) / 2);
  ctx.imageSmoothingEnabled = fitScale < 1;
  ctx.drawImage(kode, dx, dy, destW, destH);

  if (garisPotong) {
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 9]);
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
  }

  const modulMm = modulPx / PX_PER_MM;
  const warning =
    modulMm < MIN_MODUL_MM
      ? 'SKU panjang, garis barcode jadi sangat rapat dan sulit dibaca. Pilih ukuran lebih besar atau QR Code.'
      : null;

  return {
    canvas,
    info: {
      widthMm: preset.w,
      heightMm: preset.h,
      widthPx: W,
      heightPx: H,
      dpi: DPI,
      modulMm: Math.round(modulMm * 100) / 100,
      warning,
    },
  };
}

// ---- PNG + metadata DPI (chunk pHYs) ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (bytes) => {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

async function pngWithDpi(blob, dpi) {
  const src = new Uint8Array(await blob.arrayBuffer());
  const ppm = Math.round(dpi / 0.0254); // piksel per meter
  const chunk = new Uint8Array(4 + 4 + 9 + 4);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  chunk[16] = 1; // satuan: meter
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));

  const IHDR_END = 33; // 8 signature + 25 IHDR
  const out = new Uint8Array(src.length + chunk.length);
  out.set(src.subarray(0, IHDR_END), 0);
  out.set(chunk, IHDR_END);
  out.set(src.subarray(IHDR_END), IHDR_END + chunk.length);
  return new Blob([out], { type: 'image/png' });
}

export function downloadCanvasPng(canvas, filename) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (raw) => {
      if (!raw) return reject(new Error('Gagal membuat gambar.'));
      let blob = raw;
      try { blob = await pngWithDpi(raw, DPI); } catch { /* fallback: PNG tanpa metadata DPI */ }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}

export const labelFilename = (sku, ukuran) =>
  `label-${String(sku).replace(/[^\w.-]+/g, '_')}${ukuran ? `-${UKURAN_LABEL[ukuran].w}x${UKURAN_LABEL[ukuran].h}mm` : ''}.png`;