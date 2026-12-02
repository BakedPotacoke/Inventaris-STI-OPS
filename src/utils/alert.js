import Swal from 'sweetalert2';

// Toast styling & config (top-right, auto dismiss)
const Toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 3000,
  timerProgressBar: true,
  didOpen: (toast) => {
    toast.addEventListener('mouseenter', Swal.stopTimer);
    toast.addEventListener('mouseleave', Swal.resumeTimer);
  },
  customClass: {
    popup: 'rounded-xl shadow-lg border border-slate-200 dark:border-slate-800 text-sm font-medium',
  },
});

export const showToast = {
  success: (title) => Toast.fire({ icon: 'success', title: title || 'Berhasil!' }),
  error: (title) => Toast.fire({ icon: 'error', title: title || 'Terjadi kesalahan!' }),
  info: (title) => Toast.fire({ icon: 'info', title: title || 'Informasi' }),
  warning: (title) => Toast.fire({ icon: 'warning', title: title || 'Peringatan!' }),
};

export const showConfirm = async ({
  title = 'Apakah Anda yakin?',
  text = 'Tindakan ini tidak dapat dibatalkan.',
  confirmButtonText = 'Ya, Lanjutkan',
  cancelButtonText = 'Batal',
  icon = 'warning',
  confirmButtonColor = '#4f46e5', // indigo-600
  cancelButtonColor = '#64748b',  // slate-500
} = {}) => {
  const result = await Swal.fire({
    title,
    text,
    icon,
    showCancelButton: true,
    confirmButtonColor,
    cancelButtonColor,
    confirmButtonText,
    cancelButtonText,
    reverseButtons: true,
    customClass: {
      popup: 'rounded-2xl shadow-2xl dark:bg-slate-900 dark:text-white',
      title: 'text-lg font-bold text-slate-800 dark:text-white',
      htmlContainer: 'text-sm text-slate-600 dark:text-slate-300',
      confirmButton: 'px-5 py-2.5 rounded-xl font-medium text-sm shadow-md',
      cancelButton: 'px-5 py-2.5 rounded-xl font-medium text-sm',
    },
  });

  return result.isConfirmed;
};

export const showAlert = ({
  title = 'Pemberitahuan',
  text = '',
  icon = 'info',
  confirmButtonText = 'OK',
  confirmButtonColor = '#4f46e5',
} = {}) => {
  return Swal.fire({
    title,
    text,
    icon,
    confirmButtonColor,
    confirmButtonText,
    customClass: {
      popup: 'rounded-2xl shadow-2xl dark:bg-slate-900 dark:text-white',
      title: 'text-lg font-bold text-slate-800 dark:text-white',
      htmlContainer: 'text-sm text-slate-600 dark:text-slate-300',
      confirmButton: 'px-5 py-2.5 rounded-xl font-medium text-sm shadow-md',
    },
  });
};

const escapeHtml = (v = '') =>
  String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PG_STYLE_ID = 'pg-return-styles';
const ensurePengembalianStyles = () => {
  if (document.getElementById(PG_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = PG_STYLE_ID;
  style.textContent = `
  .pg-container.swal2-container { padding: 0 !important; background: rgba(15,42,51,.55) !important; }
  .swal2-popup.pg-popup {
    display: flex !important; flex-direction: column;
    width: 100% !important; max-width: 480px !important; max-height: 92dvh;
    margin: 0 auto !important; padding: 0 !important; overflow: hidden;
    border-radius: 28px 28px 0 0 !important; background: #fff;
    box-shadow: 0 -12px 40px rgba(15,42,51,.25) !important;
    font-family: "Plus Jakarta Sans", system-ui, sans-serif; color: #0f2a33;
  }
  .pg-popup .swal2-title { display: none !important; }
  .pg-popup .swal2-html-container {
    display: block !important; flex: 1 1 auto; min-height: 0; overflow-y: auto !important;
    margin: 0 !important; padding: 0 20px 16px !important; text-align: left;
  }
  .pg-popup .swal2-validation-message {
    margin: 0 !important; padding: 10px 20px !important; justify-content: flex-start;
    background: #fdeeed !important; color: #b4281f !important; font-size: .8rem; font-weight: 600;
  }
  .pg-popup .swal2-actions {
    display: flex !important; flex-direction: column; width: 100%; gap: 6px;
    margin: 0 !important; padding: 12px 20px calc(12px + env(safe-area-inset-bottom)) !important;
    border-top: 1px solid #e3ecee; background: #fff;
  }
  .pg-popup .swal2-actions button { width: 100%; margin: 0 !important; font-family: inherit; cursor: pointer; }
  .pg-confirm.swal2-confirm {
    height: 50px; border: 0; border-radius: 16px; background: #14a2ba; color: #fff;
    font-size: .92rem; font-weight: 700; box-shadow: none;
  }
  .pg-confirm.swal2-confirm:active { background: #0e7f93; }
  .pg-cancel.swal2-cancel {
    height: 42px; border: 0; border-radius: 14px; background: transparent; color: #5b7078;
    font-size: .85rem; font-weight: 600;
  }
  .pg-confirm:focus-visible, .pg-cancel:focus-visible { outline: 3px solid rgba(20,162,186,.45); outline-offset: 2px; }

  .pg-handle { width: 40px; height: 4px; margin: 10px auto 14px; border-radius: 99px; background: #d3dfe2; }
  .pg-head { display: flex; gap: 14px; align-items: center; margin-bottom: 20px; }
  .pg-thumb {
    position: relative; flex: none; width: 68px; height: 68px; overflow: hidden;
    border-radius: 18px; background: #e8f6f9; color: #14a2ba;
    display: flex; align-items: center; justify-content: center;
  }
  .pg-thumb img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .pg-name { margin: 0; font-size: 1.1rem; font-weight: 800; line-height: 1.25; letter-spacing: -.01em; overflow-wrap: anywhere; }
  .pg-meta { display: inline-flex; align-items: center; gap: 5px; margin-top: 6px; padding: 3px 10px 3px 8px;
    border-radius: 99px; background: #f1f6f7; color: #4d646c; font-size: .72rem; font-weight: 600; }

  .pg-group { min-width: 0; margin: 0 0 18px; padding: 0; border: 0; }
  .pg-label { display: flex; justify-content: space-between; align-items: baseline; width: 100%;
    margin: 0 0 8px; padding: 0; font-size: .82rem; font-weight: 700; color: #0f2a33; }
  .pg-req { font-size: .7rem; font-weight: 600; color: #7b9097; }

  .pg-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .pg-opt { position: relative; }
  .pg-opt input { position: absolute; opacity: 0; width: 1px; height: 1px; pointer-events: none; }
  .pg-card {
    display: flex; flex-direction: column; gap: 2px; height: 100%; padding: 12px 14px;
    border: 2px solid #dbe5e8; border-radius: 16px; background: #fff; color: #5b7078; cursor: pointer;
    transition: border-color .15s, background-color .15s, color .15s;
  }
  .pg-card svg { margin-bottom: 6px; }
  .pg-card-t { font-size: .92rem; font-weight: 700; color: #0f2a33; }
  .pg-card-s { font-size: .72rem; line-height: 1.35; }
  .pg-opt-baik input:checked + .pg-card { border-color: #14a2ba; background: #e8f6f9; color: #0e7f93; }
  .pg-opt-rusak input:checked + .pg-card { border-color: #d6392f; background: #fdeeed; color: #d6392f; }
  .pg-opt input:focus-visible + .pg-card { outline: 3px solid rgba(20,162,186,.45); outline-offset: 2px; }

  .pg-ket { margin: 0 0 18px; animation: pg-reveal .22s ease-out; }
  .pg-ket[hidden] { display: none; }
  .pg-ket textarea {
    width: 100%; box-sizing: border-box; resize: none; padding: 12px 14px; border: 2px solid #dbe5e8; border-radius: 14px;
    font: inherit; font-size: .85rem; color: #0f2a33; outline: none; transition: border-color .15s;
  }
  .pg-ket textarea:focus { border-color: #d6392f; }
  .pg-ket textarea::placeholder { color: #93a6ac; }

  .pg-foto-btn {
    display: flex; flex-direction: column; align-items: center; gap: 4px; width: 100%; padding: 22px 16px;
    border: 2px dashed #b9cdd2; border-radius: 18px; background: #f6fafb; color: #14a2ba;
    font-family: inherit; cursor: pointer; transition: border-color .15s, background-color .15s;
  }
  .pg-foto-btn:hover { background: #eef7f9; border-color: #14a2ba; }
  .pg-foto-btn:focus-visible { outline: 3px solid rgba(20,162,186,.45); outline-offset: 2px; }
  .pg-foto-btn.pg-invalid { border-color: #d6392f; background: #fdeeed; color: #d6392f; }
  .pg-foto-t { font-size: .88rem; font-weight: 700; color: #0f2a33; }
  .pg-foto-s { font-size: .74rem; color: #5b7078; }
  .pg-preview { position: relative; overflow: hidden; border-radius: 18px; background: #0f2a33; }
  .pg-preview[hidden] { display: none; }
  .pg-preview img { display: block; width: 100%; max-height: 220px; object-fit: cover; }
  .pg-preview-bar { position: absolute; left: 10px; right: 10px; bottom: 10px; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .pg-chip { padding: 4px 10px; border-radius: 99px; background: rgba(15,42,51,.7); color: #fff; font-size: .68rem; font-weight: 600; backdrop-filter: blur(4px); }
  .pg-retake { padding: 6px 14px; border: 0; border-radius: 99px; background: #fff; color: #0f2a33; font: inherit; font-size: .72rem; font-weight: 700; cursor: pointer; }
  .pg-retake:focus-visible { outline: 3px solid rgba(20,162,186,.6); outline-offset: 2px; }
  .pg-dev { width: 100%; margin-top: 10px; padding: 9px; border: 1.5px dashed #fbbf24; border-radius: 12px; background: #fefce8; color: #92400e; font: inherit; font-size: .72rem; font-weight: 600; cursor: pointer; }

  @keyframes pg-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
  @keyframes pg-down { from { transform: translateY(0); } to { transform: translateY(100%); } }
  @keyframes pg-reveal { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
  .pg-slide-in { animation: pg-up .3s cubic-bezier(.2,.8,.2,1) both; }
  .pg-slide-out { animation: pg-down .22s ease-in both; }
  @media (prefers-reduced-motion: reduce) {
    .pg-slide-in, .pg-slide-out, .pg-ket { animation-duration: .01ms !important; }
  }
  `;
  document.head.appendChild(style);
};

/**
 * showPengembalianForm
 * Bottom sheet pengembalian barang (SweetAlert2).
 * Mengembalikan { kondisi, keterangan, fotoFile } jika dikonfirmasi, atau null jika dibatalkan.
 */
export const showPengembalianForm = async ({ namaBarang, durasiPinjam, gambarUrl } = {}) => {
  // Buat dummy photo via canvas (untuk dev shortcut)
  const makeDummyBlob = () =>
    new Promise((resolve) => {
      const canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 300;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(0, 0, 400, 300);
      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 20px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("DEV DUMMY EVIDENCE", 200, 140);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "14px sans-serif";
      ctx.fillText(new Date().toLocaleString(), 200, 175);
      canvas.toBlob(
        (blob) => {
          resolve(new File([blob], `dev_bukti_${Date.now()}.jpg`, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.9
      );
    });

  const isDev = import.meta.env.DEV;
  ensurePengembalianStyles();

  const result = await Swal.fire({
    html: `
      <div class="pg-handle"></div>

      <div class="pg-head">
        <div class="pg-thumb">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg>
          ${gambarUrl ? `<img src="${escapeHtml(gambarUrl)}" alt="" onerror="this.remove()"/>` : ""}
        </div>
        <div style="min-width:0">
          <p class="pg-name">${escapeHtml(namaBarang) || "Pengembalian barang"}</p>
          ${durasiPinjam ? `<span class="pg-meta"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Dipinjam ${escapeHtml(durasiPinjam)}</span>` : ""}
        </div>
      </div>

      <fieldset class="pg-group">
        <legend class="pg-label">Kondisi barang saat ini</legend>
        <div class="pg-opts">
          <div class="pg-opt pg-opt-baik">
            <input type="radio" name="pg-kondisi" id="swal-baik" value="baik" checked />
            <label for="swal-baik" class="pg-card">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/></svg>
              <span class="pg-card-t">Baik</span>
              <span class="pg-card-s">Tidak ada kerusakan</span>
            </label>
          </div>
          <div class="pg-opt pg-opt-rusak">
            <input type="radio" name="pg-kondisi" id="swal-rusak" value="rusak" />
            <label for="swal-rusak" class="pg-card">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              <span class="pg-card-t">Rusak</span>
              <span class="pg-card-s">Ada bagian yang rusak</span>
            </label>
          </div>
        </div>
      </fieldset>

      <div id="swal-keterangan-wrap" class="pg-ket" hidden>
        <label class="pg-label" for="swal-keterangan"><span>Bagian mana yang rusak?</span><span class="pg-req">wajib diisi</span></label>
        <textarea id="swal-keterangan" rows="3" placeholder="cth. Layar retak di pojok kanan bawah"></textarea>
      </div>

      <div class="pg-group" style="margin-bottom:0">
        <div class="pg-label"><span>Foto bukti kondisi</span><span class="pg-req">wajib diisi</span></div>
        <input type="file" id="swal-foto-input" accept="image/*" capture="environment" style="display:none" />
        <button type="button" id="swal-foto-area" class="pg-foto-btn">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
          <span class="pg-foto-t">Ambil foto barang</span>
          <span class="pg-foto-s">Pastikan seluruh bagian barang terlihat</span>
        </button>
        <div id="swal-foto-preview-wrap" class="pg-preview" hidden>
          <img id="swal-foto-preview" src="" alt="Preview foto bukti" />
          <div class="pg-preview-bar">
            <span class="pg-chip">Tanggal &amp; jam ditambahkan otomatis</span>
            <button type="button" id="swal-foto-retake" class="pg-retake">Ganti foto</button>
          </div>
        </div>
        ${isDev ? `<button id="swal-dummy-btn" type="button" class="pg-dev">⚡ Dev shortcut: pakai foto dummy</button>` : ""}
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: "Selesaikan pengembalian",
    cancelButtonText: "Batal, scan ulang",
    buttonsStyling: false,
    reverseButtons: false,
    focusConfirm: false,
    returnFocus: false,
    position: "bottom",
    width: "100%",
    padding: 0,
    customClass: {
      container: "pg-container",
      popup: "pg-popup",
      confirmButton: "pg-confirm",
      cancelButton: "pg-cancel",
    },
    showClass: { popup: "pg-slide-in" },
    hideClass: { popup: "pg-slide-out" },
    didOpen: (popup) => {
      const rusakRadio = popup.querySelector("#swal-rusak");
      const radios = popup.querySelectorAll('input[name="pg-kondisi"]');
      const keteranganWrap = popup.querySelector("#swal-keterangan-wrap");
      const keterangan = popup.querySelector("#swal-keterangan");
      const fotoInput = popup.querySelector("#swal-foto-input");
      const fotoArea = popup.querySelector("#swal-foto-area");
      const fotoPreviewWrap = popup.querySelector("#swal-foto-preview-wrap");
      const fotoPreview = popup.querySelector("#swal-foto-preview");
      const retakeBtn = popup.querySelector("#swal-foto-retake");
      const dummyBtn = popup.querySelector("#swal-dummy-btn");

      // Pilih kondisi: tampilkan keterangan hanya jika rusak
      radios.forEach((r) =>
        r.addEventListener("change", () => {
          const rusak = rusakRadio.checked;
          keteranganWrap.hidden = !rusak;
          if (rusak) setTimeout(() => keterangan.focus(), 60);
          else keterangan.value = "";
        })
      );

      // Foto
      const openCamera = () => fotoInput.click();
      fotoArea.addEventListener("click", openCamera);
      retakeBtn.addEventListener("click", openCamera);

      let currentUrl = null;
      const applyFotoFile = (file) => {
        if (!file) return;
        if (currentUrl) URL.revokeObjectURL(currentUrl);
        currentUrl = URL.createObjectURL(file);
        fotoPreview.src = currentUrl;
        fotoArea.hidden = true;
        fotoArea.style.display = "none";
        fotoPreviewWrap.hidden = false;
        fotoArea.classList.remove("pg-invalid");
        fotoInput._selectedFile = file; // dibaca preConfirm
      };

      fotoInput.addEventListener("change", (e) => applyFotoFile(e.target.files?.[0]));

      if (dummyBtn) {
        dummyBtn.addEventListener("click", async () => applyFotoFile(await makeDummyBlob()));
      }
    },
    preConfirm: () => {
      const fotoInput = document.querySelector("#swal-foto-input");
      const fotoFile = fotoInput?._selectedFile;
      const isRusakChecked = document.querySelector("#swal-rusak")?.checked;
      const keterangan = document.querySelector("#swal-keterangan")?.value?.trim() ?? "";

      if (isRusakChecked && !keterangan) {
        Swal.showValidationMessage("Keterangan kerusakan wajib diisi.");
        document.querySelector("#swal-keterangan")?.focus();
        return false;
      }
      if (!fotoFile) {
        document.querySelector("#swal-foto-area")?.classList.add("pg-invalid");
        Swal.showValidationMessage("Foto bukti kondisi barang wajib diambil.");
        return false;
      }
      return {
        kondisi: isRusakChecked ? "rusak" : "baik",
        keterangan: isRusakChecked ? keterangan : "",
        fotoFile,
      };
    },
  });

  if (result.isConfirmed) return result.value;
  return null;
};

/**
 * showScanResult
 * Menampilkan hasil scan (sukses/gagal) sebagai SweetAlert2.
 */
export const showScanResult = ({ success, message, status } = {}) => {
  const isRusak = status === "kembali_rusak";
  const isPinjam = status === "pinjam";

  let icon, title, iconColor, confirmButtonColor;

  if (!success) {
    icon = "error";
    title = "Scan Gagal";
    confirmButtonColor = "#ef4444";
  } else if (isRusak) {
    icon = "warning";
    title = "Dikembalikan (Rusak)";
    confirmButtonColor = "#f97316";
  } else {
    icon = "success";
    title = isPinjam ? "Berhasil Dipinjam!" : "Berhasil Dikembalikan!";
    confirmButtonColor = "#14a2ba";
  }

  return Swal.fire({
    icon,
    iconColor,
    title,
    text: message,
    showCancelButton: true,
    confirmButtonText: "Kembali",
    cancelButtonText: "Scan Lagi",
    confirmButtonColor,
    cancelButtonColor: "#64748b",
    reverseButtons: true,
    customClass: {
      popup: "rounded-2xl shadow-2xl",
      title: "text-lg font-bold text-slate-800",
      htmlContainer: "text-sm text-slate-500",
      confirmButton: "rounded-full px-6 py-3 text-sm font-semibold",
      cancelButton: "rounded-full px-6 py-3 text-sm font-semibold border border-slate-200 !text-slate-700 !bg-white hover:!bg-slate-50",
    },
  });
};

/**
 * showLaporHilang
 * Menampilkan form laporan barang hilang sebagai SweetAlert2 bottom-sheet.
 * Mengembalikan { keterangan } jika dikonfirmasi, atau null jika dibatalkan.
 */
export const showLaporHilang = async ({ namaBarang } = {}) => {
  const result = await Swal.fire({
    title: `<span style="font-size:1rem;font-weight:700;color:#0f172a">${namaBarang || 'Laporkan Barang Hilang'}</span>`,
    html: `
      <div style="display:flex;align-items:center;gap:10px;background:#fff1f2;border:1.5px solid #fecaca;border-radius:14px;padding:12px 14px;margin-bottom:16px">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="shrink:0;flex-shrink:0"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        <p style="font-size:0.78rem;color:#b91c1c;margin:0;line-height:1.4">Laporan ini tidak dapat dibatalkan setelah dikirim. Pastikan barang benar-benar hilang.</p>
      </div>

      <div style="text-align:left">
        <label style="font-size:0.72rem;font-weight:600;color:#64748b;display:block;margin-bottom:6px">
          Keterangan <span style="color:#ef4444">*</span>
        </label>
        <textarea id="swal-keterangan-hilang" rows="4"
          placeholder="cth. Tertinggal di ruang rapat lantai 3, sudah dicari tapi tidak ketemu"
          style="width:100%;border:1.5px solid #e2e8f0;border-radius:12px;padding:10px 14px;font-size:0.8rem;color:#0f172a;resize:none;outline:none;box-sizing:border-box;font-family:inherit;transition:border .15s"
          onfocus="this.style.borderColor='#fca5a5'" onblur="this.style.borderColor='#e2e8f0'"></textarea>
        <p style="font-size:0.7rem;color:#94a3b8;margin:5px 0 0">Jelaskan kapan dan di mana terakhir barang terlihat.</p>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'Kirim Laporan',
    cancelButtonText: 'Batal',
    confirmButtonColor: '#ef4444',
    cancelButtonColor: '#94a3b8',
    reverseButtons: false,
    customClass: {
      popup: 'rounded-2xl shadow-2xl',
      title: 'text-left px-6 pt-5 pb-0',
      htmlContainer: 'px-6 pb-0 text-left',
      confirmButton: 'rounded-full px-6 py-3 text-sm font-semibold',
      cancelButton: 'rounded-full px-6 py-3 text-sm font-semibold',
      actions: 'gap-2 pb-5 px-6 flex-col w-full',
    },
    width: '100%',
    grow: 'fullscreen',
    position: 'bottom',
    showClass: { popup: 'swal2-show' },
    hideClass: { popup: 'swal2-hide' },
    didOpen: (popup) => {
      const ta = popup.querySelector('#swal-keterangan-hilang');
      if (ta) setTimeout(() => ta.focus(), 100);
    },
    preConfirm: () => {
      const keterangan = document.querySelector('#swal-keterangan-hilang')?.value?.trim() ?? '';
      if (!keterangan) {
        Swal.showValidationMessage('Keterangan wajib diisi.');
        return false;
      }
      return { keterangan };
    },
  });

  if (result.isConfirmed) return result.value;
  return null;
};

export default {
  showToast,
  showConfirm,
  showAlert,
  showPengembalianForm,
  showLaporHilang,
  showScanResult,
};