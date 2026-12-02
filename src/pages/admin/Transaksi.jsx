import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    Search01Icon,
    RefreshIcon,
    CheckmarkCircle02Icon,
    Alert02Icon,
    AlertCircleIcon,
    PackageIcon,
    InboxIcon,
    Loading03Icon,
    Clock01Icon,
    Tag01Icon,
    SortByDown01Icon,
    Cancel01Icon,
    Calendar03Icon,
    Camera01Icon,
} from '@hugeicons/core-free-icons';
import Pagination from '../../components/Pagination';
import StatCard from './components/StatCard';
import { showToast, showConfirm } from '../../utils/alert';

const API_URL = `${import.meta.env.VITE_API_URL}/api/transactions`;
// GET /api/transactions/summary → { data: { total, dipinjam, selesai } }
const SUMMARY_URL = `${API_URL}/summary`;
// GET /api/items/kategori → { data: string[] }
const CATEGORIES_URL = `${import.meta.env.VITE_API_URL}/api/items/kategori`;
const DEFAULT_PAGE_LIMIT = 15;

const STATUS_OPTIONS = [
    { value: 'dipinjam', label: 'Dipinjam' },
    { value: 'selesai', label: 'Selesai' },
];

const SORT_OPTIONS = [
    { key: 'terbaru', label: 'Waktu Pinjam Terbaru' },
    { key: 'terlama', label: 'Waktu Pinjam Terlama' },
    { key: 'az', label: 'Nama Barang A-Z' },
    { key: 'za', label: 'Nama Barang Z-A' },
];

const formatTanggal = (value) => {
    if (!value) return '-';
    return new Date(value).toLocaleString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
    });
};

const formatDurasi = (waktuPinjam) => {
    if (!waktuPinjam) return '-';
    const ms = Math.max(0, Date.now() - new Date(waktuPinjam).getTime());
    const menit = Math.floor(ms / (1000 * 60));
    const jam = Math.floor(menit / 60);
    const hari = Math.floor(jam / 24);
    if (hari > 0) return `${hari} hari ${jam % 24} jam`;
    if (jam > 0) return `${jam} jam ${menit % 60} menit`;
    return `${Math.max(1, menit)} menit`;
};

// Overlay timestamp ke foto via Canvas sebelum upload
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

            const now = new Date();
            const pad = (n) => String(n).padStart(2, "0");
            const ts = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

            const fontSize = Math.max(14, Math.round(canvas.width * 0.025));
            ctx.font = `bold ${fontSize}px monospace`;
            ctx.textAlign = "right";
            ctx.textBaseline = "bottom";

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

const statusStyles = (status) =>
    status === 'dipinjam'
        ? 'bg-amber-50 text-amber-700 ring-amber-200'
        : 'bg-emerald-50 text-emerald-700 ring-emerald-200';

export default function Transaksi() {
    // ── Data halaman aktif ────────────────────────────────────────────────────
    const [transactions, setTransactions] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageLimit, setPageLimit] = useState(DEFAULT_PAGE_LIMIT);

    // ── Statistik global — dari endpoint ringkasan, bukan data halaman aktif ─
    const [summary, setSummary] = useState({ total: 0, dipinjam: 0, selesai: 0 });

    // ── UI state ──────────────────────────────────────────────────────────────
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [statusFilter, setStatusFilter] = useState('semua');
    const [activeKategori, setActiveKategori] = useState('semua');
    const [sortBy, setSortBy] = useState('terbaru');
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [processingId, setProcessingId] = useState(null);
    const [tanggalMulai, setTanggalMulai] = useState('');
    const [tanggalAkhir, setTanggalAkhir] = useState('');

    // Modal proses pengembalian admin
    const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
    const [selectedTxForReturn, setSelectedTxForReturn] = useState(null);
    const [returnKondisi, setReturnKondisi] = useState('baik');
    const [returnKeterangan, setReturnKeterangan] = useState('');
    const [fotoFile, setFotoFile] = useState(null);
    const [fotoPreview, setFotoPreview] = useState(null);
    const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
    const fotoInputRef = useRef(null);

    // Bersihkan object URL foto saat unmount
    useEffect(() => {
        return () => {
            if (fotoPreview) URL.revokeObjectURL(fotoPreview);
        };
    }, [fotoPreview]);

    // Daftar kategori dari endpoint khusus — tidak dikumpulkan dari data halaman
    const [kategoriOptions, setKategoriOptions] = useState([]);

    const authHeaders = () => {
        const token = localStorage.getItem('token');
        return {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        };
    };

    // ── Fetch ringkasan terfilter ─────────────────────────────────────────────
    // Dipanggil saat filter/search/tanggal berubah & setelah perubahan status lewat handleStatusChange
    // agar stat cards & tab counts selalu akurat sesuai filter aktif.
    const fetchSummary = useCallback(async ({ kategori, search: q, tanggal_mulai: tm, tanggal_akhir: ta } = {}) => {
        try {
            const params = new URLSearchParams();
            if (kategori && kategori !== 'semua') params.set('kategori', kategori);
            if (q && q.trim()) params.set('search', q.trim());
            if (tm && tm.trim()) params.set('tanggal_mulai', tm.trim());
            if (ta && ta.trim()) params.set('tanggal_akhir', ta.trim());

            const res = await fetch(`${SUMMARY_URL}?${params}`, { headers: authHeaders() });
            const body = await res.json();
            if (res.ok) setSummary(body.data || { total: 0, dipinjam: 0, selesai: 0 });
        } catch {
            // Statistik tidak kritis — gagal diam-diam
        }
    }, []);

    // ── Fetch daftar kategori unik ────────────────────────────────────────────
    // Dipanggil sekali saat mount. Tidak perlu di-reset saat filter berubah.
    const fetchKategori = useCallback(async () => {
        try {
            const res = await fetch(CATEGORIES_URL, { headers: authHeaders() });
            const body = await res.json();
            if (res.ok) setKategoriOptions(body.data || []);
        } catch {
            // Kategori tidak kritis — gagal diam-diam
        }
    }, []);

    // ── Fetch data halaman aktif ──────────────────────────────────────────────
    // Semua filter (status, kategori, search) dikirim sebagai query string ke server.
    // Client hanya bertanggung jawab untuk sorting data yang sudah dikembalikan.
    const fetchTransactions = useCallback(async ({ page, limit, status, kategori, search: q, sortBy: s, tanggal_mulai: tm, tanggal_akhir: ta }) => {
        setIsLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({ page, limit: limit || pageLimit });
            if (status && status !== 'semua') params.set('status', status);
            if (kategori && kategori !== 'semua') params.set('kategori', kategori);
            if (q && q.trim()) params.set('search', q.trim());
            if (tm && tm.trim()) params.set('tanggal_mulai', tm.trim());
            if (ta && ta.trim()) params.set('tanggal_akhir', ta.trim());
            params.set('sortBy', s || 'terbaru');

            const res = await fetch(`${API_URL}?${params}`, { headers: authHeaders() });
            const body = await res.json();
            if (!res.ok) throw new Error(body.message || 'Gagal memuat data transaksi.');
            setTransactions(body.data || []);
            setPagination(body.pagination || null);
        } catch (err) {
            setError(err.message || 'Terjadi kesalahan saat memuat data.');
        } finally {
            setIsLoading(false);
        }
    }, [pageLimit]); // stabil — parameter filter diterima lewat argumen, bukan closure

    // Debounce input search (500 ms) sebelum mengubah debouncedSearch
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setCurrentPage(1);
        }, 500);
        return () => clearTimeout(timer);
    }, [search]);

    // Fetch data saat currentPage, pageLimit, statusFilter, activeKategori, debouncedSearch, tanggal, atau sortBy berubah
    useEffect(() => {
        fetchTransactions({
            page: currentPage,
            limit: pageLimit,
            status: statusFilter,
            kategori: activeKategori,
            search: debouncedSearch,
            sortBy,
            tanggal_mulai: tanggalMulai,
            tanggal_akhir: tanggalAkhir,
        });
    }, [currentPage, pageLimit, statusFilter, activeKategori, debouncedSearch, sortBy, tanggalMulai, tanggalAkhir, fetchTransactions]);

    // Fetch ringkasan saat activeKategori, debouncedSearch, atau filter tanggal berubah
    useEffect(() => {
        fetchSummary({
            kategori: activeKategori,
            search: debouncedSearch,
            tanggal_mulai: tanggalMulai,
            tanggal_akhir: tanggalAkhir,
        });
    }, [activeKategori, debouncedSearch, tanggalMulai, tanggalAkhir, fetchSummary]);

    // Fetch daftar kategori sekali saat mount
    useEffect(() => {
        fetchKategori();
    }, [fetchKategori]);

    const handlePageChange = (page) => {
        setCurrentPage(page);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleLimitChange = (newLimit) => {
        setPageLimit(newLimit);
        setCurrentPage(1);
    };

    const handleStatusChange = async (transaction, newStatus) => {
        if (newStatus === transaction.status) return;
        const label = STATUS_OPTIONS.find((s) => s.value === newStatus)?.label || newStatus;
        const confirmed = await showConfirm({
            title: 'Ubah Status Transaksi?',
            text: `Ubah status "${transaction.nama_barang}" (peminjam: ${transaction.peminjam}) menjadi "${label}"?`,
            confirmButtonText: 'Ya, Ubah',
        });
        if (!confirmed) return;

        setProcessingId(transaction.id);
        try {
            const res = await fetch(`${API_URL}/${transaction.id}/status`, {
                method: 'PATCH',
                headers: authHeaders(),
                body: JSON.stringify({ status: newStatus }),
            });
            const body = await res.json();
            if (!res.ok) throw new Error(body.message || 'Gagal memperbarui status.');

            // Optimistic update baris tanpa refetch seluruh halaman
            setTransactions((prev) =>
                prev.map((t) =>
                    t.id === transaction.id
                        ? {
                            ...t,
                            status: newStatus,
                            waktu_kembali: newStatus === 'selesai'
                                ? (body.data?.waktu_kembali ?? new Date().toISOString())
                                : null,
                        }
                        : t
                )
            );

            // Refresh ringkasan agar stat cards & tab counts tetap akurat
            fetchSummary({
                kategori: activeKategori,
                search: debouncedSearch,
                tanggal_mulai: tanggalMulai,
                tanggal_akhir: tanggalAkhir,
            });
            showToast.success(body.message || 'Status transaksi berhasil diperbarui.');
        } catch (err) {
            showToast.error(err.message || 'Gagal memperbarui status.');
        } finally {
            setProcessingId(null);
        }
    };

    const handleOpenReturnModal = (tx) => {
        setSelectedTxForReturn(tx);
        setReturnKondisi('baik');
        setReturnKeterangan('');
        setFotoFile(null);
        if (fotoPreview) URL.revokeObjectURL(fotoPreview);
        setFotoPreview(null);
        setIsReturnModalOpen(true);
    };

    const handleFotoChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (fotoPreview) URL.revokeObjectURL(fotoPreview);
        setFotoFile(file);
        setFotoPreview(URL.createObjectURL(file));
    };

    const handleConfirmReturn = async (e) => {
        e?.preventDefault();
        if (!selectedTxForReturn) return;

        // Foto bukti wajib untuk semua kondisi
        if (!fotoFile) {
            showToast.error('Foto bukti kondisi barang wajib disertakan.');
            return;
        }

        // Keterangan hanya wajib jika kondisi bukan 'baik'
        if (returnKondisi !== 'baik' && !returnKeterangan.trim()) {
            showToast.error(`Keterangan wajib diisi untuk kondisi ${returnKondisi}.`);
            return;
        }

        setIsSubmittingReturn(true);
        try {
            // Beri watermark timestamp ke foto
            const watermarkedBlob = await overlayTimestampToBlob(fotoFile);

            const formData = new FormData();
            formData.append('transaction_id', selectedTxForReturn.id);
            formData.append('kondisi', returnKondisi);
            if (returnKondisi !== 'baik') {
                formData.append('keterangan', returnKeterangan.trim());
            }
            formData.append('foto', watermarkedBlob, 'bukti-pengembalian.jpg');

            const token = localStorage.getItem('token');
            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/scan/confirm-return`, {
                method: 'POST',
                headers: {
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: formData,
            });

            const body = await res.json();
            if (!res.ok) throw new Error(body.message || 'Gagal memproses pengembalian.');

            showToast.success(body.message || 'Pengembalian barang berhasil diproses.');
            setIsReturnModalOpen(false);
            const returnedId = selectedTxForReturn.id;
            setSelectedTxForReturn(null);
            setFotoFile(null);
            if (fotoPreview) URL.revokeObjectURL(fotoPreview);
            setFotoPreview(null);

            // Optimistic update transaksi baris terkait
            setTransactions((prev) =>
                prev.map((t) =>
                    t.id === returnedId
                        ? {
                            ...t,
                            status: 'selesai',
                            waktu_kembali: new Date().toISOString(),
                        }
                        : t
                )
            );

            // Refresh summary counts
            fetchSummary({
                kategori: activeKategori,
                search: debouncedSearch,
                tanggal_mulai: tanggalMulai,
                tanggal_akhir: tanggalAkhir,
            });
        } catch (err) {
            showToast.error(err.message || 'Terjadi kesalahan saat memproses pengembalian.');
        } finally {
            setIsSubmittingReturn(false);
        }
    };

    // ── Sort sudah dilakukan server-side — langsung pakai transactions ────────
    const filtered = transactions;

    // ── Statistik dari API ringkasan global ───────────────────────────────────
    // Stat cards menampilkan total global lintas filter — tidak berubah saat filter diterapkan
    const stats = [
        { key: 'total', label: 'Total Transaksi', value: summary.total, icon: PackageIcon, tone: 'primary' },
        { key: 'dipinjam', label: 'Sedang Dipinjam', value: summary.dipinjam, icon: Clock01Icon, tone: 'amber' },
        { key: 'selesai', label: 'Selesai', value: summary.selesai, icon: CheckmarkCircle02Icon, tone: 'emerald' },
    ];

    // Tab filter status — jumlah menyesuaikan dengan filter kategori, search, dan tanggal aktif
    const statusFilters = useMemo(() => [
        { key: 'semua', label: 'Semua', count: summary.filtered_total ?? summary.total },
        { key: 'dipinjam', label: 'Dipinjam', count: summary.filtered_dipinjam ?? summary.dipinjam },
        { key: 'selesai', label: 'Selesai', count: summary.filtered_selesai ?? summary.selesai },
    ], [summary]);

    // Reset ke halaman 1 saat filter berubah
    const handleStatusFilterChange = (key) => { setStatusFilter(key); setCurrentPage(1); };
    const handleSearchChange = (e) => { setSearch(e.target.value); }; // page reset handled by debounce effect

    return (
        <div>
            {/* HEADER */}
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Kelola Transaksi</h1>
                <p className="mt-1 text-sm text-slate-500">
                    {summary.dipinjam} barang sedang dipinjam dari total {summary.total} transaksi
                </p>
            </div>



            {/* STAT CARDS */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {stats.map(({ key, ...rest }) => (
                    <StatCard key={key} {...rest} />
                ))}
            </div>

            {/* TOOLBAR */}
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Search */}
                    <div className="relative min-w-[220px] flex-1">
                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
                            <HugeiconsIcon icon={Search01Icon} size={17} strokeWidth={2} />
                        </span>
                        <input
                            type="text"
                            value={search}
                            onChange={handleSearchChange}
                            placeholder="Cari ID transaksi, nama barang, peminjam, atau SKU..."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#14a2ba] focus:bg-white focus:ring-4 focus:ring-[#14a2ba]/10"
                        />
                        {search && (
                            <button type="button" onClick={() => { setSearch(''); setDebouncedSearch(''); setCurrentPage(1); }} className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600" aria-label="Hapus pencarian">
                                <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2.5} />
                            </button>
                        )}
                    </div>

                    {/* Filter Kategori */}
                    <div className="relative shrink-0">
                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
                            <HugeiconsIcon icon={Tag01Icon} size={15} strokeWidth={2} />
                        </span>
                        <select
                            value={activeKategori}
                            onChange={(e) => { setActiveKategori(e.target.value); setCurrentPage(1); }}
                            className="appearance-none rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-8 text-sm text-slate-700 outline-none transition focus:border-[#14a2ba] focus:bg-white focus:ring-4 focus:ring-[#14a2ba]/10"
                            aria-label="Filter kategori"
                        >
                            <option value="semua">Semua Kategori</option>
                            {kategoriOptions.map((k) => <option key={k} value={k}>{k}</option>)}
                        </select>
                    </div>

                    {/* Urutkan */}
                    <div className="relative shrink-0">
                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
                            <HugeiconsIcon icon={SortByDown01Icon} size={15} strokeWidth={2} />
                        </span>
                        <select
                            value={sortBy}
                            onChange={(e) => { setSortBy(e.target.value); setCurrentPage(1); }}
                            className="appearance-none rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-8 text-sm text-slate-700 outline-none transition focus:border-[#14a2ba] focus:bg-white focus:ring-4 focus:ring-[#14a2ba]/10"
                            aria-label="Urutkan"
                        >
                            {SORT_OPTIONS.map((opt) => <option key={opt.key} value={opt.key}>{opt.label}</option>)}
                        </select>
                    </div>

                    {/* Rentang Tanggal Pinjam */}
                    <div className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                        <HugeiconsIcon icon={Calendar03Icon} size={16} strokeWidth={2} className="shrink-0 text-slate-400" />
                        <input
                            type="date"
                            value={tanggalMulai}
                            onChange={(e) => { setTanggalMulai(e.target.value); setCurrentPage(1); }}
                            className="bg-transparent text-sm text-slate-600 outline-none"
                            aria-label="Tanggal pinjam mulai"
                        />
                        <span className="text-sm text-slate-400">-</span>
                        <input
                            type="date"
                            value={tanggalAkhir}
                            onChange={(e) => { setTanggalAkhir(e.target.value); setCurrentPage(1); }}
                            className="bg-transparent text-sm text-slate-600 outline-none"
                            aria-label="Tanggal pinjam akhir"
                        />
                    </div>

                    {/* Limit Baris Per Halaman */}
                    <div className="relative shrink-0">
                        <select
                            value={pageLimit}
                            onChange={(e) => handleLimitChange(Number(e.target.value))}
                            className="appearance-none rounded-xl border border-slate-200 bg-slate-50 py-2.5 px-3 pr-8 text-sm font-medium text-slate-700 outline-none transition focus:border-[#14a2ba] focus:bg-white focus:ring-4 focus:ring-[#14a2ba]/10"
                            aria-label="Jumlah baris per halaman"
                        >
                            {[15, 30, 50, 100, 150].map((opt) => (
                                <option key={opt} value={opt}>{opt} baris / hal</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* TABS FILTER STATUS */}
                <div className="mt-3 flex items-center gap-2 overflow-x-auto pt-0.5 pb-0.5">
                    {statusFilters.map((opt) => {
                        const active = statusFilter === opt.key;
                        return (
                            <button
                                key={opt.key}
                                type="button"
                                onClick={() => handleStatusFilterChange(opt.key)}
                                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${active ? 'bg-[#14a2ba] text-white shadow-sm shadow-[#14a2ba]/30' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                            >
                                {opt.label}
                                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${active ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
                                    {opt.count}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* TABLE */}
            <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                {isLoading ? (
                    <div className="flex flex-col items-center gap-2 p-14 text-slate-400">
                        <HugeiconsIcon icon={Loading03Icon} size={22} strokeWidth={2} className="animate-spin text-[#14a2ba]" />
                        <span className="text-sm">Memuat data transaksi...</span>
                    </div>
                ) : error ? (
                    <div className="flex flex-col items-center gap-2 p-14 text-center">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-500">
                            <HugeiconsIcon icon={Alert02Icon} size={20} strokeWidth={1.75} />
                        </div>
                        <p className="text-sm text-red-500">{error}</p>
                        <button
                            onClick={() => fetchTransactions({ page: currentPage, status: statusFilter, kategori: activeKategori, search })}
                            className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#14a2ba] hover:text-[#14a2ba]"
                        >
                            <HugeiconsIcon icon={RefreshIcon} size={14} strokeWidth={2} />
                            Coba lagi
                        </button>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 p-14 text-center text-slate-400">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100">
                            <HugeiconsIcon icon={InboxIcon} size={20} strokeWidth={1.75} />
                        </div>
                        <p className="text-sm">Tidak ada transaksi yang cocok dengan pencarian atau filter ini.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50/80 text-slate-500">
                                <tr>
                                    <th className="w-12 px-4 py-3 text-xs font-semibold uppercase tracking-wide">No</th>
                                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide">ID Transaksi</th>
                                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide">Barang</th>
                                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide">Peminjam</th>
                                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide">Kategori</th>
                                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide">Waktu Pinjam</th>
                                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide">Waktu Kembali</th>
                                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide">Status & Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filtered.map((t, index) => {
                                    const rowNumber = pagination
                                        ? (pagination.page - 1) * pagination.limit + index + 1
                                        : index + 1;
                                    return (
                                        <tr key={t.id} className="transition-colors hover:bg-slate-50/70">
                                            <td className="px-4 py-2.5 text-slate-500">{rowNumber}</td>
                                            <td className="px-4 py-2.5">
                                                <span className="inline-flex items-center font-mono text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/60">
                                                    #{t.id}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2.5">
                                                <div className="font-medium text-slate-800">{t.nama_barang}</div>
                                                <div className="font-mono text-xs text-slate-400">{t.sku}</div>
                                            </td>
                                            <td className="px-4 py-2.5 text-slate-600">{t.peminjam}</td>
                                            <td className="px-4 py-2.5 text-slate-600">{t.kategori}</td>
                                            <td className="px-4 py-2.5 text-slate-600">{formatTanggal(t.waktu_pinjam)}</td>
                                            <td className="px-4 py-2.5 text-slate-600">{formatTanggal(t.waktu_kembali)}</td>
                                            <td className="px-4 py-2.5">
                                                {t.status === 'selesai' ? (
                                                    <span className="inline-flex items-center gap-1.5 rounded-full py-1 px-2.5 text-xs font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200">
                                                        <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} strokeWidth={2} />
                                                        Selesai
                                                    </span>
                                                ) : (
                                                    <div className="flex items-center gap-2">
                                                        <span className="inline-flex items-center gap-1.5 rounded-full py-1 px-2.5 text-xs font-semibold bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200">
                                                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                                                            Dipinjam
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenReturnModal(t)}
                                                            className="inline-flex items-center gap-1 rounded-lg bg-[#14a2ba] px-2.5 py-1 text-xs font-semibold text-white shadow-sm transition hover:bg-[#118b9f] active:scale-95"
                                                            title="Proses Pengembalian Barang Langsung"
                                                        >
                                                            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} strokeWidth={2} />
                                                            Kembalikan
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* PAGINATION */}
            {!isLoading && !error && (
                <Pagination
                    pagination={pagination}
                    onPageChange={handlePageChange}
                    onLimitChange={handleLimitChange}
                />
            )}

            {/* MODAL PENGEMBALIAN BARANG OLEH ADMIN */}
            {isReturnModalOpen && selectedTxForReturn && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150">
                    <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150">
                        {/* Header Modal */}
                        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
                            <div>
                                <h3 className="text-base font-semibold text-slate-800">Proses Pengembalian Barang</h3>
                                <p className="text-xs text-slate-500">Konfirmasi serah terima dan atur kondisi fisik barang</p>
                            </div>
                            <button
                                type="button"
                                disabled={isSubmittingReturn}
                                onClick={() => {
                                    setIsReturnModalOpen(false);
                                    setSelectedTxForReturn(null);
                                }}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 disabled:opacity-50"
                            >
                                <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2} />
                            </button>
                        </div>

                        {/* Form Body */}
                        <form onSubmit={handleConfirmReturn} className="p-6 space-y-4">
                            {/* Ringkasan Transaksi */}
                            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs text-slate-600 space-y-1.5">
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-400">Barang:</span>
                                    <span className="font-semibold text-slate-800">{selectedTxForReturn.nama_barang}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-400">Peminjam:</span>
                                    <span className="font-medium text-slate-700">{selectedTxForReturn.peminjam}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-400">Waktu Pinjam:</span>
                                    <span>{formatTanggal(selectedTxForReturn.waktu_pinjam)}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-slate-400">Durasi Peminjaman:</span>
                                    <span className="font-semibold text-[#14a2ba]">{formatDurasi(selectedTxForReturn.waktu_pinjam)}</span>
                                </div>
                            </div>

                            {/* Pilihan Kondisi Barang */}
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-2">
                                    Kondisi Fisik Barang <span className="text-red-500">*</span>
                                </label>
                                <div className="grid grid-cols-3 gap-2.5">
                                    {/* Baik */}
                                    <button
                                        type="button"
                                        onClick={() => setReturnKondisi('baik')}
                                        className={`flex flex-col items-center text-center p-3 rounded-xl border text-xs font-medium transition ${
                                            returnKondisi === 'baik'
                                                ? 'border-emerald-500 bg-emerald-50/60 text-emerald-800 ring-2 ring-emerald-500/20 shadow-sm'
                                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                        }`}
                                    >
                                        <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} className="mb-1 text-emerald-600" strokeWidth={2} />
                                        <span className="font-semibold">Kondisi Baik</span>
                                        <span className="text-[10px] text-slate-400 mt-0.5">Status: Tersedia</span>
                                    </button>

                                    {/* Rusak */}
                                    <button
                                        type="button"
                                        onClick={() => setReturnKondisi('rusak')}
                                        className={`flex flex-col items-center text-center p-3 rounded-xl border text-xs font-medium transition ${
                                            returnKondisi === 'rusak'
                                                ? 'border-amber-500 bg-amber-50/60 text-amber-800 ring-2 ring-amber-500/20 shadow-sm'
                                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                        }`}
                                    >
                                        <HugeiconsIcon icon={AlertCircleIcon} size={20} className="mb-1 text-amber-600" strokeWidth={2} />
                                        <span className="font-semibold">Kondisi Rusak</span>
                                        <span className="text-[10px] text-slate-400 mt-0.5">Status: Rusak</span>
                                    </button>

                                    {/* Hilang */}
                                    <button
                                        type="button"
                                        onClick={() => setReturnKondisi('hilang')}
                                        className={`flex flex-col items-center text-center p-3 rounded-xl border text-xs font-medium transition ${
                                            returnKondisi === 'hilang'
                                                ? 'border-red-500 bg-red-50/60 text-red-800 ring-2 ring-red-500/20 shadow-sm'
                                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                                        }`}
                                    >
                                        <HugeiconsIcon icon={Alert02Icon} size={20} className="mb-1 text-red-600" strokeWidth={2} />
                                        <span className="font-semibold">Barang Hilang</span>
                                        <span className="text-[10px] text-slate-400 mt-0.5">Status: Hilang</span>
                                    </button>
                                </div>
                            </div>

                            {/* Input Keterangan — HANYA untuk barang selain kondisi "baik" */}
                            {returnKondisi !== 'baik' && (
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Keterangan {returnKondisi === 'rusak' ? 'Kerusakan' : 'Kehilangan'} <span className="text-red-500 font-bold">* (Wajib diisi)</span>
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={returnKeterangan}
                                        onChange={(e) => setReturnKeterangan(e.target.value)}
                                        placeholder={
                                            returnKondisi === 'rusak'
                                                ? 'Jelaskan detail kerusakan fisik atau fungsi (misal: layar retak, port longgar)...'
                                                : 'Jelaskan kronologi kehilangan dan tindak lanjut pertanggungjawaban...'
                                        }
                                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700 placeholder-slate-400 focus:border-[#14a2ba] focus:outline-none focus:ring-2 focus:ring-[#14a2ba]/20"
                                        required
                                    />
                                </div>
                            )}

                            {/* Upload Bukti Foto Pengembalian — WAJIB untuk semua kondisi */}
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Foto Bukti Kondisi Barang <span className="text-red-500 font-bold">* (Wajib diunggah)</span>
                                </label>

                                <input
                                    ref={fotoInputRef}
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    className="sr-only"
                                    id="admin-foto-bukti-input"
                                    onChange={handleFotoChange}
                                    disabled={isSubmittingReturn}
                                />

                                {fotoPreview ? (
                                    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                                        <img
                                            src={fotoPreview}
                                            alt="Preview bukti foto"
                                            className="w-full h-40 object-cover"
                                        />
                                        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
                                            <span className="rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                                                Timestamp otomatis ditambahkan
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => fotoInputRef.current?.click()}
                                                disabled={isSubmittingReturn}
                                                className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-slate-700 shadow-sm hover:bg-white disabled:opacity-50"
                                            >
                                                Ganti foto
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => fotoInputRef.current?.click()}
                                        disabled={isSubmittingReturn}
                                        className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 py-6 text-slate-500 transition-colors hover:border-[#14a2ba] hover:bg-[#14a2ba]/5 hover:text-[#14a2ba] disabled:opacity-50"
                                    >
                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200/70 text-slate-600">
                                            <HugeiconsIcon icon={Camera01Icon} size={20} strokeWidth={2} />
                                        </div>
                                        <div className="text-center">
                                            <span className="text-xs font-semibold block text-slate-700">Ambil / Unggah Foto Bukti</span>
                                            <span className="text-[10px] text-slate-400">Kamera atau galeri perangkat (JPG / PNG)</span>
                                        </div>
                                    </button>
                                )}
                            </div>

                            {/* Footer Modal */}
                            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    disabled={isSubmittingReturn}
                                    onClick={() => {
                                        setIsReturnModalOpen(false);
                                        setSelectedTxForReturn(null);
                                    }}
                                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingReturn}
                                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition active:scale-95 disabled:opacity-60 ${
                                        returnKondisi === 'baik'
                                            ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                                            : returnKondisi === 'rusak'
                                            ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                                            : 'bg-red-600 hover:bg-red-700 shadow-red-600/20'
                                    }`}
                                >
                                    {isSubmittingReturn ? (
                                        <>
                                            <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
                                            Memproses...
                                        </>
                                    ) : (
                                        <>
                                            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} strokeWidth={2} />
                                            Konfirmasi Pengembalian
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}