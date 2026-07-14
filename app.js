/* ===========================================================
   Sistem Analisa Data Perusahaan — app.js
   Menangani: state data, import (CSV/Excel), kalkulasi growth &
   kategori, dashboard, tabel interaktif (search/filter/sort/
   pagination), narasi insight otomatis, dan export (CSV/Excel).
   Tidak ada data dummy — state awal selalu kosong.
   =========================================================== */

(function () {
  'use strict';

  // ------------------------------------------------------------
  // 1. STATE
  // ------------------------------------------------------------
  const state = {
    data: [],       // seluruh data hasil olahan (array of object)
    filtered: [],   // hasil setelah search + filter wilayah + sort (tanpa pagination)
    search: '',
    wilayah: '',
    sortKey: null,
    sortDir: 'asc', // 'asc' | 'desc'
    page: 1,
    pageSize: 10
  };

  // Definisi kolom tabel: key data, label header, apakah numerik, apakah bisa di-sort
  const COLUMNS = [
    { key: 'no', label: 'No', numeric: true, sortable: true },
    { key: 'perusahaan', label: 'Perusahaan', sortable: true },
    { key: 'wilayah', label: 'Wilayah', sortable: true },
    { key: 'asetOkt', label: 'Aset Okt 2025', numeric: true, sortable: true },
    { key: 'asetNov', label: 'Aset Nov 2025', numeric: true, sortable: true },
    { key: 'asetDes', label: 'Aset Des 2025', numeric: true, sortable: true },
    { key: 'jumlahKantor', label: 'Jumlah Kantor', numeric: true, sortable: true },
    { key: 'growthOktNov', label: 'Growth Okt→Nov', numeric: true, sortable: true },
    { key: 'growthNovDes', label: 'Growth Nov→Des', numeric: true, sortable: true },
    { key: 'kategoriGrowth', label: 'Kategori Growth', sortable: true },
    { key: 'kategoriKantor', label: 'Kategori Kantor', sortable: true }
  ];

  // ------------------------------------------------------------
  // 2. DOM REFERENCES
  // ------------------------------------------------------------
  const el = {
    fileInput: document.getElementById('fileInput'),
    btnImport: document.getElementById('btnImport'),
    btnImportEmpty: document.getElementById('btnImportEmpty'),
    btnExport: document.getElementById('btnExport'),
    exportMenu: document.getElementById('exportMenu'),
    exportWrap: document.getElementById('exportWrap'),

    emptyState: document.getElementById('emptyState'),
    loadingState: document.getElementById('loadingState'),
    appContent: document.getElementById('appContent'),

    dashboardCards: document.getElementById('dashboardCards'),
    insightText: document.getElementById('insightText'),

    topBiggest: document.getElementById('topBiggest'),
    topSmallest: document.getElementById('topSmallest'),

    searchInput: document.getElementById('searchInput'),
    filterWilayah: document.getElementById('filterWilayah'),
    tableHeadRow: document.getElementById('tableHeadRow'),
    tableBody: document.getElementById('tableBody'),
    tableEmptyRow: document.getElementById('tableEmptyRow'),

    paginationInfo: document.getElementById('paginationInfo'),
    pageIndicator: document.getElementById('pageIndicator'),
    btnPrevPage: document.getElementById('btnPrevPage'),
    btnNextPage: document.getElementById('btnNextPage'),

    toast: document.getElementById('toast')
  };

  // ------------------------------------------------------------
  // 3. HELPERS — FORMAT & UTIL
  // ------------------------------------------------------------
  const fmtNumber = (v) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(v || 0);
  const fmtPercent = (v) => `${(v > 0 ? '+' : '')}${(v || 0).toFixed(2)}%`;

  function toNumber(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v === null || v === undefined) return 0;
    const cleaned = String(v).trim().replace(/[^0-9.,-]/g, '').replace(/,/g, '');
    const n = parseFloat(cleaned);
    return isFinite(n) ? n : 0;
  }

  function categorizeGrowth(v) {
    if (v > 5) return 'Sangat Baik';
    if (v >= 2) return 'Baik';
    if (v >= 0) return 'Stabil';
    return 'Menurun';
  }

  function categorizeOffice(n) {
    if (n > 12) return 'Besar';
    if (n >= 7) return 'Menengah';
    return 'Kecil';
  }

  function growthBadgeClass(cat) {
    return {
      'Sangat Baik': 'badge-sangat-baik',
      'Baik': 'badge-baik',
      'Stabil': 'badge-stabil',
      'Menurun': 'badge-menurun'
    }[cat] || 'badge-stabil';
  }

  function officeBadgeClass(cat) {
    return {
      'Besar': 'badge-besar',
      'Menengah': 'badge-menengah',
      'Kecil': 'badge-kecil'
    }[cat] || 'badge-kecil';
  }

  function showToast(message, type = 'success') {
    const item = document.createElement('div');
    item.className = `toast-item ${type === 'success' ? 'toast-success' : 'toast-error'}`;
    item.innerHTML = `<span>${type === 'success' ? '✓' : '⚠'}</span><span>${message}</span>`;
    el.toast.innerHTML = '';
    el.toast.appendChild(item);
    el.toast.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.toast.classList.add('hidden'), 3200);
  }

  // ------------------------------------------------------------
  // 4. PARSING FILE (CSV / EXCEL) → RAW ROWS (array of array)
  // ------------------------------------------------------------
  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
      reader.readAsText(file, 'UTF-8');
    });
  }

  function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
      reader.readAsArrayBuffer(file);
    });
  }

  /** Parser CSV sederhana namun mendukung nilai bertanda kutip (quoted field). */
  function parseCSVText(text) {
    const rows = [];
    let row = [], field = '', inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else field += c;
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(field); field = '';
      } else if (c === '\n') {
        row.push(field); rows.push(row); row = []; field = '';
      } else if (c === '\r') {
        // skip
      } else {
        field += c;
      }
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows.filter((r) => r.some((f) => String(f).trim() !== ''));
  }

  async function extractRows(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'csv') {
      const text = await readFileAsText(file);
      return parseCSVText(text);
    }
    if (ext === 'xlsx' || ext === 'xls') {
      const buffer = await readFileAsArrayBuffer(file);
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true });
    }
    throw new Error('Format berkas tidak didukung. Gunakan .csv atau .xlsx.');
  }

  /** Mencocokkan header kolom berkas dengan struktur kolom yang diharapkan. */
  function mapHeaders(headers) {
    const lower = headers.map((h) => String(h).toLowerCase().trim());
    const find = (patterns) => {
      for (const p of patterns) {
        const idx = lower.findIndex((h) => h.includes(p));
        if (idx !== -1) return idx;
      }
      return -1;
    };
    return {
      no: find(['no']),
      perusahaan: find(['perusahaan']),
      wilayah: find(['wilayah']),
      asetOkt: find(['10 2025', 'bulan 10', 'oktober']),
      asetNov: find(['11 2025', 'bulan 11', 'november']),
      asetDes: find(['12 2025', 'bulan 12', 'desember']),
      jumlahKantor: find(['jumlah kantor', 'kantor'])
    };
  }

  function rowsToRawObjects(rows) {
    if (!rows || rows.length < 2) {
      throw new Error('Berkas kosong atau tidak memiliki baris data.');
    }
    const headers = rows[0];
    const map = mapHeaders(headers);

    if (map.perusahaan === -1 || map.wilayah === -1) {
      throw new Error('Struktur kolom tidak sesuai. Pastikan berkas memiliki kolom Perusahaan dan Wilayah.');
    }

    const dataRows = rows.slice(1).filter((r) => r.some((c) => String(c).trim() !== ''));

    return dataRows.map((r, idx) => ({
      no: map.no !== -1 ? r[map.no] : idx + 1,
      perusahaan: map.perusahaan !== -1 ? String(r[map.perusahaan] ?? '').trim() : '',
      wilayah: map.wilayah !== -1 ? String(r[map.wilayah] ?? '').trim() : '',
      asetOkt: map.asetOkt !== -1 ? r[map.asetOkt] : 0,
      asetNov: map.asetNov !== -1 ? r[map.asetNov] : 0,
      asetDes: map.asetDes !== -1 ? r[map.asetDes] : 0,
      jumlahKantor: map.jumlahKantor !== -1 ? r[map.jumlahKantor] : 0
    }));
  }

  // ------------------------------------------------------------
  // 5. PROSES DATA (KALKULASI GROWTH & KATEGORI)
  // ------------------------------------------------------------
  function processData(rawObjects) {
    return rawObjects
      .filter((r) => r.perusahaan) // buang baris tanpa nama perusahaan
      .map((r, idx) => {
        const asetOkt = toNumber(r.asetOkt);
        const asetNov = toNumber(r.asetNov);
        const asetDes = toNumber(r.asetDes);
        const jumlahKantor = toNumber(r.jumlahKantor);

        const growthOktNov = asetOkt !== 0 ? ((asetNov - asetOkt) / asetOkt) * 100 : 0;
        const growthNovDes = asetNov !== 0 ? ((asetDes - asetNov) / asetNov) * 100 : 0;

        return {
          no: r.no || idx + 1,
          perusahaan: r.perusahaan || '(Tanpa Nama)',
          wilayah: r.wilayah || '-',
          asetOkt, asetNov, asetDes, jumlahKantor,
          growthOktNov, growthNovDes,
          kategoriGrowth: categorizeGrowth(growthNovDes),
          kategoriKantor: categorizeOffice(jumlahKantor)
        };
      });
  }

  // ------------------------------------------------------------
  // 6. IMPORT FLOW
  // ------------------------------------------------------------
  function setBusy(isBusy) {
    if (isBusy) {
      el.emptyState.classList.add('hidden');
      el.appContent.classList.add('hidden');
      el.loadingState.classList.remove('hidden');
    } else {
      el.loadingState.classList.add('hidden');
    }
  }

  async function handleFile(file) {
    setBusy(true);
    // beri jeda 1 frame agar loading state sempat ter-render sebelum kerja berat berjalan
    await new Promise((r) => setTimeout(r, 60));

    try {
      const rows = await extractRows(file);
      const rawObjects = rowsToRawObjects(rows);
      const processed = processData(rawObjects);

      if (processed.length === 0) {
        throw new Error('Tidak ada baris data valid yang ditemukan pada berkas.');
      }

      state.data = processed;
      resetTableState();
      renderEverything();
      showToast(`Berhasil mengimpor ${processed.length} baris data.`, 'success');
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Gagal memproses berkas.', 'error');
      // kembalikan ke state sebelumnya
      if (state.data.length === 0) {
        showEmptyOrContent();
      } else {
        showEmptyOrContent();
      }
    } finally {
      setBusy(false);
    }
  }

  function resetTableState() {
    state.search = '';
    state.wilayah = '';
    state.sortKey = null;
    state.sortDir = 'asc';
    state.page = 1;
    el.searchInput.value = '';
  }

  function showEmptyOrContent() {
    const hasData = state.data.length > 0;
    el.emptyState.classList.toggle('hidden', hasData);
    el.appContent.classList.toggle('hidden', !hasData);
    el.btnExport.disabled = !hasData;
  }

  // ------------------------------------------------------------
  // 7. RENDER — DASHBOARD CARDS
  // ------------------------------------------------------------
  function renderDashboard() {
    const data = state.data;
    const totalPerusahaan = data.length;
    const totalOkt = data.reduce((s, r) => s + r.asetOkt, 0);
    const totalNov = data.reduce((s, r) => s + r.asetNov, 0);
    const totalDes = data.reduce((s, r) => s + r.asetDes, 0);
    const totalKantor = data.reduce((s, r) => s + r.jumlahKantor, 0);
    const rataAsetDes = totalPerusahaan ? totalDes / totalPerusahaan : 0;

    const ICONS = {
      building: '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="1"/><path d="M9 22v-4h6v4M9 6h.01M9 10h.01M9 14h.01M15 6h.01M15 10h.01M15 14h.01"/></svg>',
      trendUp: '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>',
      coins: '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18M7 6h1v4M16.71 13.88.01.01"/><path d="M7 6h1v4"/></svg>',
      grid: '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>',
      scale: '<svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M7 21h10M5 7l3-4 3 4M13 7l3-4 3 4M2 7h6M16 7h6M5 7a3 3 0 0 0 6 0M16 7a3 3 0 0 0 6 0"/></svg>'
    };

    const cards = [
      { label: 'Total Perusahaan', value: fmtNumber(totalPerusahaan), icon: 'building', accent: 'brand' },
      { label: 'Total Aset Okt', value: fmtNumber(totalOkt), icon: 'coins', accent: 'slate' },
      { label: 'Total Aset Nov', value: fmtNumber(totalNov), icon: 'coins', accent: 'slate' },
      { label: 'Total Aset Des', value: fmtNumber(totalDes), icon: 'trendUp', accent: 'signal' },
      { label: 'Total Jumlah Kantor', value: fmtNumber(totalKantor), icon: 'grid', accent: 'slate' },
      { label: 'Rata-rata Aset (Des)', value: fmtNumber(Math.round(rataAsetDes)), icon: 'scale', accent: 'brand' }
    ];

    const iconBg = {
      brand: 'bg-brand-50 text-brand-600',
      signal: 'bg-signal-500/10 text-signal-600',
      slate: 'bg-ink-100 text-ink-500'
    };
    const valueColor = {
      brand: 'text-brand-700',
      signal: 'text-signal-600',
      slate: 'text-ink-900'
    };

    el.dashboardCards.innerHTML = cards.map((c) => `
      <div class="metric-card">
        <div class="metric-icon ${iconBg[c.accent]}">${ICONS[c.icon]}</div>
        <p class="metric-label">${c.label}</p>
        <p class="metric-value ${valueColor[c.accent]}">${c.value}</p>
      </div>
    `).join('');
  }

  // ------------------------------------------------------------
  // 8. RENDER — INSIGHT NARRATIVE
  // ------------------------------------------------------------
  function renderInsight() {
    const data = state.data;
    if (data.length === 0) {
      el.insightText.textContent = 'Belum ada data. Silakan import file CSV atau Excel terlebih dahulu.';
      return;
    }

    const totalOkt = data.reduce((s, r) => s + r.asetOkt, 0);
    const totalDes = data.reduce((s, r) => s + r.asetDes, 0);
    const pctChange = totalOkt !== 0 ? ((totalDes - totalOkt) / totalOkt) * 100 : 0;

    const regionCount = {};
    data.forEach((r) => { regionCount[r.wilayah] = (regionCount[r.wilayah] || 0) + 1; });
    const dominantRegion = Object.entries(regionCount).sort((a, b) => b[1] - a[1])[0];

    const topGrowthCompany = [...data].sort((a, b) => b.growthNovDes - a.growthNovDes)[0];

    const trendWord = pctChange >= 0 ? 'mengalami kenaikan' : 'mengalami penurunan';

    el.insightText.innerHTML = `Berdasarkan <strong>${fmtNumber(data.length)} perusahaan</strong> yang dianalisis, total aset ${trendWord} sebesar <strong>${fmtPercent(pctChange)}</strong> dari Oktober ke Desember 2025. Wilayah dengan jumlah perusahaan terbanyak adalah <strong>${dominantRegion[0]}</strong> (${dominantRegion[1]} perusahaan). Pertumbuhan tertinggi periode Nov→Des dicatatkan oleh <strong>${topGrowthCompany.perusahaan}</strong> dengan growth <strong>${fmtPercent(topGrowthCompany.growthNovDes)}</strong>.`;
  }

  // ------------------------------------------------------------
  // 9. RENDER — TOP RANKING
  // ------------------------------------------------------------
  function renderTopRankings() {
    const data = state.data;
    const sortedDesc = [...data].sort((a, b) => b.asetDes - a.asetDes);
    const biggest = sortedDesc.slice(0, 5);
    const smallest = [...data].sort((a, b) => a.asetDes - b.asetDes).slice(0, 5);

    const rowHtml = (r, i, colorClass) => `
      <li class="flex items-center justify-between py-2.5 gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-5 h-5 shrink-0 rounded-full ${colorClass} text-white text-[11px] font-bold flex items-center justify-center font-mono">${i + 1}</span>
          <span class="text-sm text-ink-700 truncate">${r.perusahaan}</span>
        </div>
        <span class="text-sm font-mono font-semibold text-ink-800 shrink-0">${fmtNumber(r.asetDes)}</span>
      </li>`;

    el.topBiggest.innerHTML = biggest.map((r, i) => rowHtml(r, i, 'bg-emerald-500')).join('') || emptyListRow();
    el.topSmallest.innerHTML = smallest.map((r, i) => rowHtml(r, i, 'bg-rose-500')).join('') || emptyListRow();
  }

  function emptyListRow() {
    return `<li class="py-6 text-center text-sm text-ink-400">Tidak ada data.</li>`;
  }

  // ------------------------------------------------------------
  // 10. RENDER — TABLE (head, body, pagination)
  // ------------------------------------------------------------
  function renderTableHead() {
    el.tableHeadRow.innerHTML = COLUMNS.map((col) => {
      const isActive = state.sortKey === col.key;
      const dirClass = isActive && state.sortDir === 'desc' ? 'sort-desc' : '';
      return `
        <th data-key="${col.key}" class="th-sortable ${isActive ? 'sort-active' : ''} ${dirClass} px-4 py-3 text-left ${col.numeric ? 'text-right' : ''}">
          ${col.label}<span class="sort-icon">▲</span>
        </th>`;
    }).join('');

    el.tableHeadRow.querySelectorAll('th').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.key;
        if (state.sortKey === key) {
          state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          state.sortKey = key;
          state.sortDir = 'asc';
        }
        state.page = 1;
        applyFiltersAndSort();
        renderTableHead();
        renderTableBody();
      });
    });
  }

  function applyFiltersAndSort() {
    let rows = state.data;

    if (state.search.trim()) {
      const q = state.search.trim().toLowerCase();
      rows = rows.filter((r) => r.perusahaan.toLowerCase().includes(q));
    }
    if (state.wilayah) {
      rows = rows.filter((r) => r.wilayah === state.wilayah);
    }
    if (state.sortKey) {
      const col = COLUMNS.find((c) => c.key === state.sortKey);
      const dir = state.sortDir === 'asc' ? 1 : -1;
      rows = [...rows].sort((a, b) => {
        const va = a[state.sortKey], vb = b[state.sortKey];
        if (col && col.numeric) return (va - vb) * dir;
        return String(va).localeCompare(String(vb), 'id') * dir;
      });
    }

    state.filtered = rows;
    const totalPages = Math.max(1, Math.ceil(rows.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;
  }

  function renderTableBody() {
    const start = (state.page - 1) * state.pageSize;
    const pageRows = state.filtered.slice(start, start + state.pageSize);

    el.tableEmptyRow.classList.toggle('hidden', pageRows.length !== 0);

    el.tableBody.innerHTML = pageRows.map((r) => `
      <tr class="hover:bg-brand-50/40 transition-colors">
        <td class="px-4 py-2.5 text-right">${r.no}</td>
        <td class="px-4 py-2.5 text-left font-sans font-medium text-ink-800">${r.perusahaan}</td>
        <td class="px-4 py-2.5 text-left font-sans">${r.wilayah}</td>
        <td class="px-4 py-2.5 text-right">${fmtNumber(r.asetOkt)}</td>
        <td class="px-4 py-2.5 text-right">${fmtNumber(r.asetNov)}</td>
        <td class="px-4 py-2.5 text-right">${fmtNumber(r.asetDes)}</td>
        <td class="px-4 py-2.5 text-right">${fmtNumber(r.jumlahKantor)}</td>
        <td class="px-4 py-2.5 text-right ${r.growthOktNov >= 0 ? 'text-emerald-600' : 'text-rose-600'}">${fmtPercent(r.growthOktNov)}</td>
        <td class="px-4 py-2.5 text-right ${r.growthNovDes >= 0 ? 'text-emerald-600' : 'text-rose-600'}">${fmtPercent(r.growthNovDes)}</td>
        <td class="px-4 py-2.5 text-left">
          <span class="badge ${growthBadgeClass(r.kategoriGrowth)}"><span class="badge-dot"></span>${r.kategoriGrowth}</span>
        </td>
        <td class="px-4 py-2.5 text-left">
          <span class="badge ${officeBadgeClass(r.kategoriKantor)}"><span class="badge-dot"></span>${r.kategoriKantor}</span>
        </td>
      </tr>
    `).join('');

    renderPaginationControls();
  }

  function renderPaginationControls() {
    const total = state.filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    const start = total === 0 ? 0 : (state.page - 1) * state.pageSize + 1;
    const end = Math.min(state.page * state.pageSize, total);

    el.paginationInfo.textContent = `Menampilkan ${fmtNumber(start)}–${fmtNumber(end)} dari ${fmtNumber(total)} data`;
    el.pageIndicator.textContent = `${state.page} / ${totalPages}`;
    el.btnPrevPage.disabled = state.page <= 1;
    el.btnNextPage.disabled = state.page >= totalPages;
  }

  function populateWilayahFilter() {
    const regions = Array.from(new Set(state.data.map((r) => r.wilayah))).sort((a, b) => a.localeCompare(b, 'id'));
    const current = el.filterWilayah.value;
    el.filterWilayah.innerHTML = `<option value="">Semua Wilayah</option>` +
      regions.map((r) => `<option value="${r}">${r}</option>`).join('');
    if (regions.includes(current)) el.filterWilayah.value = current;
  }

  // ------------------------------------------------------------
  // 11. RENDER — CHARTS (delegasi ke chart.js)
  // ------------------------------------------------------------
  function renderCharts() {
    const data = state.data;
    if (!window.ChartsModule) return;

    if (data.length === 0) {
      window.ChartsModule.destroyAllCharts();
      return;
    }

    const totalOkt = data.reduce((s, r) => s + r.asetOkt, 0);
    const totalNov = data.reduce((s, r) => s + r.asetNov, 0);
    const totalDes = data.reduce((s, r) => s + r.asetDes, 0);

    const topAsset = [...data].sort((a, b) => b.asetDes - a.asetDes).slice(0, 10);

    const regionCount = {};
    data.forEach((r) => { regionCount[r.wilayah] = (regionCount[r.wilayah] || 0) + 1; });

    const officeCount = { 'Besar': 0, 'Menengah': 0, 'Kecil': 0 };
    data.forEach((r) => { officeCount[r.kategoriKantor] = (officeCount[r.kategoriKantor] || 0) + 1; });

    window.ChartsModule.renderAllCharts({
      trend: {
        labels: ['Okt 2025', 'Nov 2025', 'Des 2025'],
        data: [totalOkt, totalNov, totalDes]
      },
      topAsset: {
        labels: topAsset.map((r) => r.perusahaan),
        data: topAsset.map((r) => r.asetDes)
      },
      region: {
        labels: Object.keys(regionCount),
        data: Object.values(regionCount)
      },
      officeCategory: {
        labels: Object.keys(officeCount).filter((k) => officeCount[k] > 0),
        data: Object.values(officeCount).filter((v) => v > 0)
      }
    });
  }

  // ------------------------------------------------------------
  // 12. RENDER — ORKESTRASI PENUH
  // ------------------------------------------------------------
  function renderEverything() {
    showEmptyOrContent();
    if (state.data.length === 0) {
      window.ChartsModule && window.ChartsModule.destroyAllCharts();
      return;
    }
    renderDashboard();
    renderInsight();
    renderTopRankings();
    populateWilayahFilter();
    renderTableHead();
    applyFiltersAndSort();
    renderTableBody();
    renderCharts();
  }

  // ------------------------------------------------------------
  // 13. EXPORT (CSV / XLSX)
  // ------------------------------------------------------------
  const EXPORT_HEADERS = [
    'No', 'Perusahaan', 'Wilayah', 'Aset Okt 2025', 'Aset Nov 2025', 'Aset Des 2025',
    'Jumlah Kantor', 'Growth Okt-Nov (%)', 'Growth Nov-Des (%)', 'Kategori Growth', 'Kategori Kantor'
  ];

  function buildExportRows() {
    // Ekspor mengikuti data yang sedang aktif di tabel (hasil search + filter + sort)
    const rows = state.filtered.length ? state.filtered : state.data;
    return rows.map((r) => ({
      'No': r.no,
      'Perusahaan': r.perusahaan,
      'Wilayah': r.wilayah,
      'Aset Okt 2025': r.asetOkt,
      'Aset Nov 2025': r.asetNov,
      'Aset Des 2025': r.asetDes,
      'Jumlah Kantor': r.jumlahKantor,
      'Growth Okt-Nov (%)': Number(r.growthOktNov.toFixed(2)),
      'Growth Nov-Des (%)': Number(r.growthNovDes.toFixed(2)),
      'Kategori Growth': r.kategoriGrowth,
      'Kategori Kantor': r.kategoriKantor
    }));
  }

  function exportCSV() {
    const rows = buildExportRows();
    if (rows.length === 0) return showToast('Tidak ada data untuk diekspor.', 'error');

    const csvLines = [EXPORT_HEADERS.join(',')];
    rows.forEach((row) => {
      const line = EXPORT_HEADERS.map((h) => {
        const val = row[h] ?? '';
        const str = String(val).replace(/"/g, '""');
        return /[",\n]/.test(str) ? `"${str}"` : str;
      }).join(',');
      csvLines.push(line);
    });

    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, 'analisa-data-perusahaan.csv');
    showToast('Data berhasil diekspor ke CSV.', 'success');
  }

  function exportXLSX() {
    const rows = buildExportRows();
    if (rows.length === 0) return showToast('Tidak ada data untuk diekspor.', 'error');

    const worksheet = XLSX.utils.json_to_sheet(rows, { header: EXPORT_HEADERS });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Analisa Data');
    XLSX.writeFile(workbook, 'analisa-data-perusahaan.xlsx');
    showToast('Data berhasil diekspor ke Excel.', 'success');
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ------------------------------------------------------------
  // 14. EVENT BINDINGS
  // ------------------------------------------------------------
  el.btnImport.addEventListener('click', () => el.fileInput.click());
  el.btnImportEmpty.addEventListener('click', () => el.fileInput.click());

  el.fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleFile(file);
    e.target.value = ''; // reset agar file yang sama bisa dipilih ulang
  });

  el.btnExport.addEventListener('click', () => {
    el.exportMenu.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!el.exportWrap.contains(e.target)) {
      el.exportMenu.classList.add('hidden');
    }
  });

  el.exportMenu.addEventListener('click', (e) => {
    const type = e.target.dataset.export;
    if (!type) return;
    el.exportMenu.classList.add('hidden');
    if (type === 'csv') exportCSV();
    if (type === 'xlsx') exportXLSX();
  });

  let searchDebounce;
  el.searchInput.addEventListener('input', (e) => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      state.search = e.target.value;
      state.page = 1;
      applyFiltersAndSort();
      renderTableBody();
    }, 200);
  });

  el.filterWilayah.addEventListener('change', (e) => {
    state.wilayah = e.target.value;
    state.page = 1;
    applyFiltersAndSort();
    renderTableBody();
  });

  el.btnPrevPage.addEventListener('click', () => {
    if (state.page > 1) {
      state.page -= 1;
      renderTableBody();
    }
  });

  el.btnNextPage.addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(state.filtered.length / state.pageSize));
    if (state.page < totalPages) {
      state.page += 1;
      renderTableBody();
    }
  });

  // ------------------------------------------------------------
  // 15. INIT — STATE AWAL SELALU KOSONG (TIDAK ADA DATA DUMMY)
  // ------------------------------------------------------------
  function init() {
    state.data = [];
    showEmptyOrContent();
  }

  init();
})();
