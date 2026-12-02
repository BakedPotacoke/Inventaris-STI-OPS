import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
// html5-qrcode TIDAK diimpor di sini lagi.
// Library ini (~300KB) akan di-import secara dinamis di dalam startScanner()
// sehingga hanya diunduh dan di-parse saat kamera benar-benar diaktifkan,
// bukan saat halaman /scan pertama kali dirender.
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Cancel01Icon,
  Camera01Icon,
  FlashlightIcon,
  FlashlightOffIcon,
} from "@hugeicons/core-free-icons";
import { showPengembalianForm, showScanResult } from "../utils/alert";

const SCANNER_ID = "qrfast-scanner-viewport";

// ===== Utility: overlay timestamp ke foto via Canvas =====
async function overlayTimestampToBlob(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);

      // Timestamp teks
      const now = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const ts = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

      const fontSize = Math.max(14, Math.round(canvas.width * 0.025));
      ctx.font = `bold ${fontSize}px monospace`;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";

      // Shadow supaya terbaca di background apapun
      const padding = Math.round(fontSize * 0.6);
      const x = canvas.width - padding;
      const y = canvas.height - padding;

      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 6;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(ts, x, y);
      ctx.shadowBlur = 0;

      URL.revokeObjectURL(url);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Canvas toBlob gagal"));
        },
        "image/jpeg",
        0.92
      );
    };
    img.onerror = reject;
    img.src = url;
  });
}



// ===== DEV QR SIMULATOR COMPONENT =====
function DevScanSimulator({ onScan, isProcessing }) {
  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  useEffect(() => {
    let mounted = true;
    const fetchItems = async () => {
      setLoadingItems(true);
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${import.meta.env.VITE_API_URL}/api/items?limit=100`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (mounted && data?.data) {
          setItems(data.data);
        }
      } catch (err) {
        console.error("Gagal memuat barang dev simulator:", err);
      } finally {
        if (mounted) setLoadingItems(false);
      }
    };
    fetchItems();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelectChange = (e) => {
    const id = e.target.value;
    setSelectedItemId(id);
    const item = items.find((it) => String(it.id) === String(id));
    if (item?.qr_code) {
      setManualCode(item.qr_code);
    }
  };

  const handleSimulate = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onScan(manualCode.trim());
  };

  const filteredItems = items.filter((it) => {
    if (filterStatus === "all") return true;
    return it.status === filterStatus;
  });

  return (
    <div className="mx-4 mt-5 mb-8 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/80 p-4 text-left shadow-sm">
      <div className="flex items-center justify-between pb-2">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-900">
            Dev Mode — QR Simulator (Shortcut)
          </h2>
        </div>
        <span className="rounded-md bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
          DEV ONLY
        </span>
      </div>

      <p className="text-[11px] text-amber-800/90 mb-3">
        Simulasi transaksi tanpa kamera fisik. Pilih barang dari daftar atau ketik QR Code.
      </p>

      {/* Filter Tabs Barang */}
      <div className="flex gap-1.5 mb-2.5">
        {[
          { key: "all", label: "Semua" },
          { key: "tersedia", label: "🟢 Tersedia" },
          { key: "dipinjam", label: "🟡 Dipinjam" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterStatus(tab.key)}
            className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
              filterStatus === tab.key
                ? "bg-amber-600 text-white shadow-sm"
                : "bg-white text-amber-900 hover:bg-amber-100 border border-amber-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Quick Dropdown */}
      <div className="mb-2.5">
        <label className="block text-[11px] font-bold text-amber-900 mb-1" htmlFor="dev-select-item">
          Pilih Cepat Barang ({loadingItems ? "Memuat..." : `${filteredItems.length} item`}):
        </label>
        <select
          id="dev-select-item"
          value={selectedItemId}
          onChange={handleSelectChange}
          disabled={loadingItems || isProcessing}
          className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
        >
          <option value="">-- Pilih Barang --</option>
          {filteredItems.map((it) => (
            <option key={it.id} value={it.id}>
              [{it.status.toUpperCase()}] {it.nama_barang} ({it.qr_code})
            </option>
          ))}
        </select>
      </div>

      {/* Input manual + Tombol Submit */}
      <form onSubmit={handleSimulate} className="flex gap-2">
        <input
          type="text"
          placeholder="Atau input qr_code..."
          value={manualCode}
          onChange={(e) => setManualCode(e.target.value)}
          disabled={isProcessing}
          className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-mono text-slate-800 placeholder:text-slate-400 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!manualCode.trim() || isProcessing}
          className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50 transition-colors flex items-center gap-1"
        >
          {isProcessing ? "Proses..." : "⚡ Simulasi"}
        </button>
      </form>
    </div>
  );
}

export default function Scan() {
  const navigate = useNavigate();
  const [isProcessing, setIsProcessing] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const scannerRef = useRef(null);
  const isScanningRef = useRef(false);
  // Ref untuk startScanner — dipakai di dalam processScanCode
  // agar tidak terjadi circular dependency antara dua useCallback.
  const startScannerRef = useRef(null);

  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        const state = scannerRef.current.getState();
        if (state === 2) {
          await scannerRef.current.stop();
        }
      } catch (_) { }
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  // Nyala/matikan flash kamera belakang saat scan berlangsung.
  const toggleTorch = useCallback(async () => {
    if (!scannerRef.current || !torchSupported) return;
    const nextState = !torchOn;
    try {
      await scannerRef.current.applyVideoConstraints({
        advanced: [{ torch: nextState }],
      });
      setTorchOn(nextState);
    } catch (err) {
      console.error("Gagal mengaktifkan flash:", err);
    }
  }, [torchOn, torchSupported]);

  const processScanCode = useCallback(
    async (code) => {
      if (!code || !code.trim()) return;
      isScanningRef.current = true;
      await stopScanner();
      setIsProcessing(true);

      let scanData = null;
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${import.meta.env.VITE_API_URL}/api/scan`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ qr_code: code.trim() }),
        });
        const data = await res.json();
        scanData = { ok: res.ok, data };
      } catch {
        await showScanResult({ success: false, message: "Gagal terhubung ke server.", status: "error" });
        isScanningRef.current = false;
        await startScannerRef.current?.();
        return;
      } finally {
        setIsProcessing(false);
      }

      const { ok, data } = scanData;

      if (ok && data.status === "konfirmasi_kembali") {
        // Tampilkan form pengembalian via SweetAlert2
        const formResult = await showPengembalianForm({
          namaBarang: data.barang?.nama_barang,
          durasiPinjam: data.durasi_pinjam,
          gambarUrl: data.barang?.gambar_url,
        });

        if (!formResult) {
          // User batal — scan ulang
          isScanningRef.current = false;
          await startScannerRef.current?.();
          return;
        }

        // Submit pengembalian
        setIsProcessing(true);
        try {
          let fotoBlob;
          try {
            fotoBlob = await overlayTimestampToBlob(formResult.fotoFile);
          } catch {
            await showScanResult({ success: false, message: "Gagal memproses foto. Coba ambil foto ulang.", status: "error" });
            isScanningRef.current = false;
            await startScannerRef.current?.();
            return;
          }

          const formData = new FormData();
          formData.append("transaction_id", data.transaction_id);
          formData.append("kondisi", formResult.kondisi);
          formData.append("keterangan", formResult.keterangan);
          formData.append("foto", fotoBlob, `bukti_${Date.now()}.jpg`);

          const token = localStorage.getItem("token");
          const res = await fetch(`${import.meta.env.VITE_API_URL}/api/scan/confirm-return`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          });
          const returnData = await res.json();

          const swalResult = await showScanResult({
            success: res.ok,
            message: returnData.message || (res.ok ? "Pengembalian berhasil." : "Gagal mengonfirmasi pengembalian."),
            status: returnData.status,
          });

          if (swalResult.isConfirmed) {
            navigate("/");
          } else {
            isScanningRef.current = false;
            await startScannerRef.current?.();
          }
        } catch {
          await showScanResult({ success: false, message: "Gagal terhubung ke server.", status: "error" });
          isScanningRef.current = false;
          await startScannerRef.current?.();
        } finally {
          setIsProcessing(false);
        }
      } else {
        // Hasil scan langsung (pinjam / error)
        const swalResult = await showScanResult({ success: ok, message: data.message, status: data.status });
        if (swalResult.isConfirmed) {
          navigate("/");
        } else {
          isScanningRef.current = false;
          await startScannerRef.current?.();
        }
      }
    },
    [stopScanner, navigate]
  );

  const handleDevScan = async (code) => {
    isScanningRef.current = false;
    await processScanCode(code);
  };

  const startScanner = useCallback(async () => {
    if (!scannerRef.current) {
      // -----------------------------------------------------------------------
      // DYNAMIC IMPORT — html5-qrcode (~300KB) hanya diunduh & di-parse di sini,
      // saat kamera pertama kali diinisialisasi. Karena berada di dalam
      // if (!scannerRef.current), import() hanya dipanggil sekali per sesi;
      // kunjungan berikutnya ke /scan langsung pakai instance yang sudah ada di ref.
      // -----------------------------------------------------------------------
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");

      // Daftar format dibangun di sini (setelah import) karena
      // Html5QrcodeSupportedFormats sudah tidak tersedia di module scope.
      // Ref: https://github.com/mebjas/html5-qrcode#scanning-only-specific-formats
      const ALL_SUPPORTED_FORMATS = [
        Html5QrcodeSupportedFormats.QR_CODE,
        Html5QrcodeSupportedFormats.AZTEC,
        Html5QrcodeSupportedFormats.CODABAR,
        Html5QrcodeSupportedFormats.CODE_39,
        Html5QrcodeSupportedFormats.CODE_93,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.DATA_MATRIX,
        Html5QrcodeSupportedFormats.MAXICODE,
        Html5QrcodeSupportedFormats.ITF,
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.PDF_417,
        Html5QrcodeSupportedFormats.RSS_14,
        Html5QrcodeSupportedFormats.RSS_EXPANDED,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
        Html5QrcodeSupportedFormats.UPC_EAN_EXTENSION,
      ];

      scannerRef.current = new Html5Qrcode(SCANNER_ID, {
        formatsToSupport: ALL_SUPPORTED_FORMATS,
        verbose: false,
      });
    }

    try {
      await scannerRef.current.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decodedText) => {
          if (isScanningRef.current) return;
          await processScanCode(decodedText);
        },
        () => { }
      );

      // Cek dukungan flash pada kamera yang sedang aktif.
      try {
        const capabilities = scannerRef.current.getRunningTrackCapabilities();
        setTorchSupported(!!capabilities?.torch);
      } catch (_) {
        setTorchSupported(false);
      }
    } catch (err) {
      setCameraError("Tidak dapat mengakses kamera. Pastikan izin kamera telah diberikan.");
      console.error(err);
    }
  }, [stopScanner, processScanCode]);

  // Simpan startScanner ke ref agar bisa dipanggil dari dalam processScanCode
  // tanpa menjadikannya dependency (yang akan membuat circular useCallback).
  startScannerRef.current = startScanner;

  useEffect(() => {
    const timer = setTimeout(() => { startScanner(); }, 300);
    return () => {
      clearTimeout(timer);
      stopScanner();
      isScanningRef.current = false;
    };
  }, []);

  const handleBack = async () => {
    await stopScanner();
    navigate('/');
  };

  return (
    <div className="font-jakarta flex min-h-screen w-full flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Kembali"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2} />
        </button>
        <h1 className="text-base font-semibold text-slate-900">Scan QR Barang</h1>
        <div className="w-9" />
      </div>

      {/* Camera viewport */}
      <div className="relative mx-4 aspect-square overflow-hidden rounded-3xl bg-black">
        <div id={SCANNER_ID} className="h-full w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover" />

        {!cameraError && (
          <div className="pointer-events-none absolute inset-6">
            <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-2xl border-l-4 border-t-4 border-[#14a2ba]" />
            <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-2xl border-r-4 border-t-4 border-[#14a2ba]" />
            <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-[#14a2ba]" />
            <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-2xl border-b-4 border-r-4 border-[#14a2ba]" />
          </div>
        )}

        {!cameraError && torchSupported && (
          <button
            type="button"
            onClick={toggleTorch}
            aria-label={torchOn ? "Matikan flash" : "Nyalakan flash"}
            className={`absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-sm transition-colors ${torchOn
                ? "bg-[#14a2ba] text-white"
                : "bg-black/45 text-white hover:bg-black/60"
              }`}
          >
            <HugeiconsIcon
              icon={torchOn ? FlashlightIcon : FlashlightOffIcon}
              size={18}
              strokeWidth={2}
            />
          </button>
        )}

        {isProcessing && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60 text-white backdrop-blur-sm">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/30 border-t-white" />
            <span className="text-sm font-medium">Memproses...</span>
          </div>
        )}

        {cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900 px-6 text-center text-white">
            <HugeiconsIcon icon={Camera01Icon} size={40} strokeWidth={1.5} />
            <p className="text-sm text-slate-200">{cameraError}</p>
          </div>
        )}
      </div>

      {!cameraError && (
        <div className="mt-4 flex items-center justify-center gap-2 px-4 text-center text-sm text-slate-500">
          <HugeiconsIcon icon={Camera01Icon} size={18} strokeWidth={2} />
          <p>Arahkan kamera ke QR Code pada barang</p>
        </div>
      )}

      {/* Dev Simulator Panel */}
      {import.meta.env.DEV && (
        <DevScanSimulator onScan={handleDevScan} isProcessing={isProcessing} />
      )}


    </div>
  );
}