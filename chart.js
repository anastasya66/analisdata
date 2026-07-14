/* ===========================================================
   Sistem Analisa Data Perusahaan — chart.js
   Bertanggung jawab khusus untuk konfigurasi & inisialisasi
   seluruh grafik menggunakan Chart.js (dimuat via CDN di index.html).
   Modul ini diekspos sebagai `window.ChartsModule` dan dipanggil
   dari app.js setelah data selesai diproses.
   =========================================================== */

(function () {
  'use strict';

  // Palet warna korporat (Slate / Blue) — konsisten dengan tailwind.config di index.html
  const PALETTE = {
    brand500: '#3b68f1',
    brand400: '#608df8',
    brand300: '#93b6fc',
    brand700: '#2138c9',
    ink400: '#8590a8',
    ink300: '#b0b8c8',
    emerald: '#10b981',
    amber: '#f59e0b',
    rose: '#ef4444',
    violet: '#8b5cf6',
    sky: '#0ea5e9',
    slate: '#64748b'
  };

  const MULTI_COLORS = [
    '#3b68f1', '#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b',
    '#ef4444', '#64748b', '#608df8', '#22d3ee', '#a78bfa'
  ];

  // Menyimpan instance Chart.js aktif agar dapat di-destroy sebelum re-render
  const activeCharts = {
    trend: null,
    region: null,
    topAsset: null,
    officeCategory: null
  };

  const baseFont = {
    family: "'Inter', ui-sans-serif, system-ui, sans-serif",
    size: 11
  };

  function formatCompactNumber(value) {
    return new Intl.NumberFormat('id-ID', {
      notation: 'compact',
      compactDisplay: 'short',
      maximumFractionDigits: 1
    }).format(value);
  }

  function formatFullNumber(value) {
    return new Intl.NumberFormat('id-ID').format(value);
  }

  function destroyChart(key) {
    if (activeCharts[key]) {
      activeCharts[key].destroy();
      activeCharts[key] = null;
    }
  }

  /** Menghancurkan seluruh instance grafik yang sedang aktif. */
  function destroyAllCharts() {
    Object.keys(activeCharts).forEach(destroyChart);
  }

  /** Grafik Line — tren total aset per periode (Okt, Nov, Des). */
  function renderTrendChart(labels, dataValues) {
    destroyChart('trend');
    const canvas = document.getElementById('chartTrend');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const gradient = ctx.createLinearGradient(0, 0, 0, 240);
    gradient.addColorStop(0, 'rgba(59, 104, 241, 0.35)');
    gradient.addColorStop(1, 'rgba(59, 104, 241, 0.02)');

    activeCharts.trend = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Total Aset',
          data: dataValues,
          borderColor: PALETTE.brand500,
          backgroundColor: gradient,
          borderWidth: 2.5,
          pointBackgroundColor: '#ffffff',
          pointBorderColor: PALETTE.brand500,
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
          fill: true,
          tension: 0.35
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#101320',
            titleFont: baseFont,
            bodyFont: baseFont,
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (item) => ` Total Aset: ${formatFullNumber(item.raw)}`
            }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { font: baseFont, color: PALETTE.ink400 } },
          y: {
            grid: { color: '#eef0f4' },
            ticks: { font: baseFont, color: PALETTE.ink400, callback: (v) => formatCompactNumber(v) }
          }
        }
      }
    });
  }

  /** Grafik Bar — 10 perusahaan dengan aset terbesar (Desember). */
  function renderTopAssetChart(labels, dataValues) {
    destroyChart('topAsset');
    const canvas = document.getElementById('chartTopAsset');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    activeCharts.topAsset = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Aset Desember 2025',
          data: dataValues,
          backgroundColor: PALETTE.brand500,
          hoverBackgroundColor: PALETTE.brand700,
          borderRadius: 4,
          maxBarThickness: 28
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#101320',
            titleFont: baseFont,
            bodyFont: baseFont,
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (item) => ` Aset: ${formatFullNumber(item.raw)}`
            }
          }
        },
        scales: {
          x: {
            grid: { color: '#eef0f4' },
            ticks: { font: baseFont, color: PALETTE.ink400, callback: (v) => formatCompactNumber(v) }
          },
          y: { grid: { display: false }, ticks: { font: baseFont, color: PALETTE.ink400 } }
        }
      }
    });
  }

  /** Grafik Doughnut — distribusi jumlah perusahaan per wilayah. */
  function renderRegionChart(labels, dataValues) {
    destroyChart('region');
    const canvas = document.getElementById('chartRegion');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    activeCharts.region = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data: dataValues,
          backgroundColor: MULTI_COLORS,
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { font: baseFont, color: PALETTE.slate, boxWidth: 10, boxHeight: 10, padding: 10 }
          },
          tooltip: {
            backgroundColor: '#101320',
            titleFont: baseFont,
            bodyFont: baseFont,
            padding: 10,
            cornerRadius: 8
          }
        }
      }
    });
  }

  /** Grafik Pie — distribusi kategori ukuran kantor (Besar/Menengah/Kecil). */
  function renderOfficeCategoryChart(labels, dataValues) {
    destroyChart('officeCategory');
    const canvas = document.getElementById('chartOfficeCategory');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const colorMap = {
      'Besar': PALETTE.violet,
      'Menengah': PALETTE.sky,
      'Kecil': PALETTE.slate
    };
    const colors = labels.map((l) => colorMap[l] || PALETTE.brand400);

    activeCharts.officeCategory = new Chart(ctx, {
      type: 'pie',
      data: {
        labels,
        datasets: [{
          data: dataValues,
          backgroundColor: colors,
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { font: baseFont, color: PALETTE.slate, boxWidth: 10, boxHeight: 10, padding: 10 }
          },
          tooltip: {
            backgroundColor: '#101320',
            titleFont: baseFont,
            bodyFont: baseFont,
            padding: 10,
            cornerRadius: 8
          }
        }
      }
    });
  }

  /**
   * Merender seluruh grafik sekaligus berdasarkan payload dari app.js.
   * payload = {
   *   trend: { labels: string[], data: number[] },
   *   topAsset: { labels: string[], data: number[] },
   *   region: { labels: string[], data: number[] },
   *   officeCategory: { labels: string[], data: number[] }
   * }
   */
  function renderAllCharts(payload) {
    destroyAllCharts();
    if (!payload) return;
    if (payload.trend) renderTrendChart(payload.trend.labels, payload.trend.data);
    if (payload.topAsset) renderTopAssetChart(payload.topAsset.labels, payload.topAsset.data);
    if (payload.region) renderRegionChart(payload.region.labels, payload.region.data);
    if (payload.officeCategory) renderOfficeCategoryChart(payload.officeCategory.labels, payload.officeCategory.data);
  }

  window.ChartsModule = {
    renderAllCharts,
    destroyAllCharts
  };
})();
