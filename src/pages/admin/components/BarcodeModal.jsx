import { useEffect, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, Download01Icon, AlertCircleIcon } from '@hugeicons/core-free-icons';
import { showToast } from '../../../utils/alert';
import {
  JENIS_KODE,
  UKURAN_LABEL,
  buildLabelCanvas,
  downloadCanvasPng,
  labelFilename,
} from '../../../utils/barcodeLabel';

function Segmented({ value, onChange, options, label }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-slate-600">{label}</p>
      <div className="grid gap-1.5 rounded-xl bg-slate-100 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
        {options.map(([key, text]) => (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-pressed={value === key}
            className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
              value === key ? 'bg-white text-[#14a2ba] shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function BarcodeModal({ item, onClose }) {
  const [jenis, setJenis] = useState('code128');
  const [ukuran, setUkuran] = useState('sedang');
  const [tampilNama, setTampilNama] = useState(true);
  const [garisPotong, setGarisPotong] = useState(true);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setError(null);
        const { canvas, info: hasil } = await buildLabelCanvas(item, { jenis, ukuran, tampilNama, garisPotong });
        if (!cancelled) {
          setPreviewUrl(canvas.toDataURL('image/png'));
          setInfo(hasil);
        }
      } catch (err) {
        if (!cancelled) {
          setPreviewUrl(null);
          setInfo(null);
          console.error('Gagal membuat label:', err);
          const msg = err?.message || String(err);
          const karakterBermasalah = jenis === 'code128' && /character|invalid|bad/i.test(msg);
          setError(
            karakterBermasalah
              ? 'SKU berisi karakter yang tidak didukung Code 128. Coba pilih QR Code.'
              : `Gagal membuat gambar: ${msg}`
          );
        }
      }
    })();
    return () => { cancelled = true; };
  }, [item, jenis, ukuran, tampilNama, garisPotong]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const { canvas } = await buildLabelCanvas(item, { jenis, ukuran, tampilNama, garisPotong });
      await downloadCanvasPng(canvas, labelFilename(item.sku, ukuran));
      showToast.success('Gambar label diunduh.');
    } catch (err) {
      showToast.error(err.message || 'Gagal mengunduh gambar.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Unduh label barcode"
        className="flex max-h-[90vh] w-full max-w-sm flex-col overflow-y-auto rounded-3xl bg-white p-5 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">Unduh label</h2>
            <p className="mt-0.5 truncate text-xs text-slate-500">{item.nama} · <span className="font-mono">{item.sku}</span></p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200">
            <HugeiconsIcon icon={Cancel01Icon} size={15} strokeWidth={2.5} />
          </button>
        </div>

        <div className="mt-4 flex min-h-40 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-4">
          {previewUrl ? (
            <img src={previewUrl} alt={`Preview label ${item.sku}`} className="max-h-56 max-w-full object-contain" />
          ) : error ? (
            <div className="flex items-start gap-2 text-sm text-red-600">
              <HugeiconsIcon icon={AlertCircleIcon} size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              {error}
            </div>
          ) : (
            <span className="text-xs text-slate-400">Membuat preview...</span>
          )}
        </div>

        {info && (
          <div className="mt-2.5 text-xs text-slate-500">
            <p>
              <span className="font-semibold text-slate-700">{info.widthMm} × {info.heightMm} mm</span>
              {' '}saat dicetak · {info.widthPx} × {info.heightPx} px ({info.dpi} DPI)
            </p>
            <p className="mt-0.5">Cetak dengan skala 100% / ukuran asli agar sesuai. Jangan pilih "fit to page".</p>
            {info.warning && (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-amber-700">
                <HugeiconsIcon icon={AlertCircleIcon} size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                {info.warning}
              </p>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3.5">
          <Segmented label="Jenis kode" value={jenis} onChange={setJenis}
            options={Object.entries(JENIS_KODE).map(([k, v]) => [k, k === 'code128' ? 'Barcode' : 'QR Code'])} />
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-600">Ukuran label cetak</p>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(UKURAN_LABEL).map(([key, v]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setUkuran(key)}
                  aria-pressed={ukuran === key}
                  className={`flex flex-col rounded-xl border px-2.5 py-2 text-left transition ${
                    ukuran === key ? 'border-[#14a2ba] bg-[#14a2ba]/5' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className={`text-xs font-bold ${ukuran === key ? 'text-[#14a2ba]' : 'text-slate-700'}`}>{v.label}</span>
                  <span className="mt-0.5 text-[11px] font-semibold text-slate-600">{v.w} × {v.h} mm</span>
                  <span className="mt-1 text-[10px] leading-tight text-slate-400">{v.hint}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={tampilNama} onChange={(e) => setTampilNama(e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-[#14a2ba]" />
              Tampilkan nama barang
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={garisPotong} onChange={(e) => setGarisPotong(e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-[#14a2ba]" />
              Garis putus-putus untuk memotong
            </label>
          </div>
        </div>

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
            Tutup
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!previewUrl || downloading}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#14a2ba] py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#14a2ba]/25 transition hover:bg-[#0f8298] disabled:opacity-50"
          >
            <HugeiconsIcon icon={Download01Icon} size={15} strokeWidth={2} />
            {downloading ? 'Mengunduh...' : 'Unduh PNG'}
          </button>
        </div>
      </div>
    </div>
  );
}