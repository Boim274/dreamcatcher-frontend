import ExcelJS from 'exceljs';

const MAROON_HEADER_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF990000' },
};

const TOTAL_ROW_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF3F4F6' },
};

const ZEBRA_ROW_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFDF8F8' },
};

const WHITE_ROW_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFFFFFF' },
};

const CELL_BORDER = {
  top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

const TOTAL_BORDER = {
  top: { style: 'thin', color: { argb: 'FF374151' } },
  left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'double', color: { argb: 'FF111827' } },
  right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

// Excel Accounting format with comma separator and left-aligned Rp
const RUPIAH_NUM_FMT = '_("Rp"* #,##0_);_("Rp"* (#,##0);_("Rp"* "0"_);_(@_)';

const STATUS_LABELS = {
  pending: 'Pesanan Diterima',
  waiting_payment: 'Menunggu Pembayaran',
  waiting_verification: 'Menunggu Verifikasi',
  ready_to_process: 'Siap Diproses',
  processing: 'Sedang Diproses',
  ready_for_pickup: 'Siap Diambil / Dikirim',
  delivered: 'Dikirim',
  completed: 'Selesai',
  cancel_requested: 'Minta Batal',
  cancelled: 'Dibatalkan',
};

const PAYMENT_LABELS = {
  pending: 'Belum Bayar',
  waiting_verification: 'Menunggu Verifikasi',
  dp: 'DP 50%',
  paid: 'Lunas',
  verified: 'Terverifikasi',
  rejected: 'Ditolak',
};

function formatDateSlash(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getStatusCellStyle(status) {
  if (status === 'completed') {
    return { fill: 'FFDCFCE7', font: 'FF166534' };
  }
  if (status === 'cancelled' || status === 'cancel_requested') {
    return { fill: 'FFFEE2E2', font: 'FF991B1B' };
  }
  if (status === 'processing' || status === 'ready_to_process' || status === 'ready_for_pickup') {
    return { fill: 'FFEDE9FE', font: 'FF5B21B6' };
  }
  return { fill: 'FFFEF3C7', font: 'FF92400E' };
}

export async function exportSalesReportToExcel({ stats, dateFrom, dateTo }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Dreamcatcher Custom Apparel Studio';
  workbook.created = new Date();

  const today = new Date();
  const periodLabel = dateFrom
    ? `${formatDateSlash(dateFrom)} s/d ${dateTo ? formatDateSlash(dateTo) : formatDateSlash(today)}`
    : 'Semua Periode / Bulan Berjalan';

  // =========================================================
  // SHEET 1: LAPORAN PENJUALAN (Rincian Transaksi)
  // =========================================================
  const sheetOrders = workbook.addWorksheet('Laporan Penjualan', {
    views: [{ state: 'frozen', ySplit: 5 }],
  });

  sheetOrders.columns = [
    { key: 'no', width: 6 },
    { key: 'tanggal', width: 14 },
    { key: 'invoice', width: 20 },
    { key: 'pelanggan', width: 24 },
    { key: 'produk', width: 42 },
    { key: 'qty', width: 8 },
    { key: 'subtotal', width: 19 },
    { key: 'ongkir', width: 16 },
    { key: 'total', width: 19 },
    { key: 'metode', width: 26 },
  ];

  // Title & Metadata block
  sheetOrders.mergeCells('A1:J1');
  const titleCell = sheetOrders.getCell('A1');
  titleCell.value = 'LAPORAN PENJUALAN DREAMCATCHER STUDIO';
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FF111827' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheetOrders.getRow(1).height = 26;

  sheetOrders.getCell('A2').value = 'Tanggal / Periode';
  sheetOrders.getCell('A2').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF374151' } };
  sheetOrders.mergeCells('B2:J2');
  sheetOrders.getCell('B2').value = `: ${periodLabel}`;
  sheetOrders.getCell('B2').font = { name: 'Calibri', size: 10, color: { argb: 'FF111827' } };

  sheetOrders.getCell('A3').value = 'Toko / Outlet';
  sheetOrders.getCell('A3').font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF374151' } };
  sheetOrders.mergeCells('B3:J3');
  sheetOrders.getCell('B3').value = ': Kaos Polos & Sablon Cikarang (Dreamcatcher Studio)';
  sheetOrders.getCell('B3').font = { name: 'Calibri', size: 10, color: { argb: 'FF111827' } };

  sheetOrders.getRow(4).height = 10;

  // Table Header Row (Maroon #990000 background, White Bold Text)
  const headers = [
    'No',
    'Tanggal',
    'No. Invoice',
    'Pelanggan',
    'Produk / Layanan',
    'Qty',
    'Subtotal',
    'Ongkir',
    'Total',
    'Pembayaran & Status',
  ];
  const headerRow = sheetOrders.getRow(5);
  headerRow.height = 28;
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.fill = MAROON_HEADER_FILL;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = CELL_BORDER;
  });

  const ordersList = stats?.orders_list || [];
  let sumQty = 0;
  let sumSubtotal = 0;
  let sumOngkir = 0;
  let sumTotal = 0;

  ordersList.forEach((o, idx) => {
    const qty = Number(o.items_count || 1);
    const totalPrice = Number(o.total_price || 0);
    const ongkir = Number(o.shipping_cost || 0);
    const subtotal = o.subtotal !== undefined && o.subtotal !== null ? Number(o.subtotal) : Math.max(0, totalPrice - ongkir);

    sumQty += qty;
    sumSubtotal += subtotal;
    sumOngkir += ongkir;
    sumTotal += totalPrice;

    const itemDetail =
      o.items_summary ||
      (o.items?.map((it) => `${it.product_name || 'Kaos'} (${it.quantity || 1} pcs)`).join('; ') || '-');

    const statusText = STATUS_LABELS[o.status] || o.status || '-';
    const payText = PAYMENT_LABELS[(o.payment_status || '').toLowerCase()] || o.payment_status || 'Belum Bayar';
    const deliveryShort = o.delivery_method === 'pickup' ? 'Pickup' : 'Kurir';

    const row = sheetOrders.addRow([
      idx + 1,
      formatDateSlash(o.created_at),
      o.order_code || '-',
      o.customer_name || '-',
      itemDetail,
      qty,
      subtotal,
      ongkir,
      totalPrice,
      `${payText} · ${deliveryShort} (${statusText})`,
    ]);

    const lineCount = Math.max(1, Math.ceil(itemDetail.length / 40));
    row.height = Math.max(22, lineCount * 16);

    const rowFill = idx % 2 === 1 ? ZEBRA_ROW_FILL : WHITE_ROW_FILL;

    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.border = CELL_BORDER;
      cell.fill = rowFill;
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF111827' } };

      if (colNumber === 1 || colNumber === 2 || colNumber === 3 || colNumber === 6) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (colNumber === 7 || colNumber === 8 || colNumber === 9) {
        cell.numFmt = RUPIAH_NUM_FMT;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        if (colNumber === 9) {
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF111827' } };
        }
      } else if (colNumber === 10) {
        const badge = getStatusCellStyle(o.status);
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: badge.fill } };
        cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: badge.font } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
    });
  });

  // Grand Total Row
  const startDataRow = 6;
  const endDataRow = startDataRow + ordersList.length - 1;
  const totalRowNumber = Math.max(startDataRow, endDataRow + 1);
  const totalRow = sheetOrders.getRow(totalRowNumber);
  totalRow.height = 26;

  sheetOrders.mergeCells(`A${totalRowNumber}:E${totalRowNumber}`);
  totalRow.getCell(1).value = 'TOTAL';
  totalRow.getCell(6).value = ordersList.length > 0 ? { formula: `SUM(F${startDataRow}:F${endDataRow})`, result: sumQty } : 0;
  totalRow.getCell(7).value = ordersList.length > 0 ? { formula: `SUM(G${startDataRow}:G${endDataRow})`, result: sumSubtotal } : 0;
  totalRow.getCell(8).value = ordersList.length > 0 ? { formula: `SUM(H${startDataRow}:H${endDataRow})`, result: sumOngkir } : 0;
  totalRow.getCell(9).value = ordersList.length > 0 ? { formula: `SUM(I${startDataRow}:I${endDataRow})`, result: sumTotal } : 0;
  totalRow.getCell(10).value = `${ordersList.length} Transaksi`;

  for (let c = 1; c <= 10; c++) {
    const cell = totalRow.getCell(c);
    cell.fill = TOTAL_ROW_FILL;
    cell.border = TOTAL_BORDER;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF111827' } };
    if (c <= 6 || c === 10) {
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    } else {
      cell.numFmt = RUPIAH_NUM_FMT;
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    }
  }

  // =========================================================
  // SHEET 2: REKAP HARIAN & KPI
  // =========================================================
  const sheetDaily = workbook.addWorksheet('Rekap Harian & KPI');
  sheetDaily.columns = [
    { key: 'col1', width: 8 },
    { key: 'col2', width: 28 },
    { key: 'col3', width: 20 },
    { key: 'col4', width: 20 },
    { key: 'col5', width: 24 },
  ];

  sheetDaily.mergeCells('A1:E1');
  sheetDaily.getCell('A1').value = 'REKAPITULASI HARIAN & KPI PENJUALAN';
  sheetDaily.getCell('A1').font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF111827' } };
  sheetDaily.getRow(1).height = 24;

  sheetDaily.mergeCells('A2:E2');
  sheetDaily.getCell('A2').value = `Periode: ${periodLabel}`;
  sheetDaily.getCell('A2').font = { name: 'Calibri', size: 10, color: { argb: 'FF4B5563' } };

  const labels = stats?.chart_data?.labels || [];
  const orderCounts = stats?.chart_data?.datasets?.[0]?.data || [];
  const completedCounts = stats?.chart_data?.datasets?.[1]?.data || [];
  const dailyRevenues = stats?.chart_data?.daily_revenues || stats?.chart_data?.datasets?.[2]?.data || [];

  const totalOrdersCount = orderCounts.reduce((a, b) => a + b, 0);
  const totalCompletedCount = completedCounts.reduce((a, b) => a + b, 0);
  const totalRevenueSum = dailyRevenues.reduce((a, b) => a + b, 0);
  const aovVal = totalCompletedCount > 0 ? Math.round(totalRevenueSum / totalCompletedCount) : 0;

  // KPI Header
  const kpiHeaders = ['No', 'Indikator Kinerja (KPI)', 'Volume / Nilai', 'Keterangan', 'Nominal (Rp)'];
  const kpiHeaderRow = sheetDaily.getRow(4);
  kpiHeaderRow.height = 26;
  kpiHeaders.forEach((h, i) => {
    const cell = kpiHeaderRow.getCell(i + 1);
    cell.value = h;
    cell.fill = MAROON_HEADER_FILL;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = CELL_BORDER;
  });

  const kpiRows = [
    [1, 'Total Pendapatan Riil', `${totalCompletedCount} Pesanan Selesai`, 'Verified Revenue', totalRevenueSum],
    [2, 'Total Volume Transaksi', `${totalOrdersCount} Pesanan`, 'Semua status di periode ini', totalRevenueSum],
    [3, 'Rata-rata Order (AOV)', totalCompletedCount > 0 ? `${Math.round((totalCompletedCount / Math.max(1, totalOrdersCount)) * 100)}% Selesai` : '0%', 'Rata-rata per pesanan selesai', aovVal],
  ];

  kpiRows.forEach((data, idx) => {
    const r = sheetDaily.addRow(data);
    r.height = 22;
    r.eachCell((cell, colNumber) => {
      cell.border = CELL_BORDER;
      cell.fill = idx % 2 === 1 ? ZEBRA_ROW_FILL : WHITE_ROW_FILL;
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF111827' } };
      if (colNumber === 1 || colNumber === 3) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (colNumber === 5) {
        cell.numFmt = RUPIAH_NUM_FMT;
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF111827' } };
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    });
  });

  // Daily Breakdown Header
  const dailyHeaderIdx = 9;
  const dailyHeaders = ['No', 'Tanggal', 'Jumlah Pesanan', 'Pesanan Selesai', 'Pendapatan Riil'];
  const dailyHeaderRow = sheetDaily.getRow(dailyHeaderIdx);
  dailyHeaderRow.height = 26;
  dailyHeaders.forEach((h, i) => {
    const cell = dailyHeaderRow.getCell(i + 1);
    cell.value = h;
    cell.fill = MAROON_HEADER_FILL;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = CELL_BORDER;
  });

  labels.forEach((label, idx) => {
    const orders = Number(orderCounts[idx] || 0);
    const completed = Number(completedCounts[idx] || 0);
    const revenue = Number(dailyRevenues[idx] || 0);
    const r = sheetDaily.addRow([idx + 1, label, orders, completed, revenue]);
    r.height = 21;
    r.eachCell((cell, colNumber) => {
      cell.border = CELL_BORDER;
      cell.fill = idx % 2 === 1 ? ZEBRA_ROW_FILL : WHITE_ROW_FILL;
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF111827' } };
      if (colNumber <= 4) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.numFmt = RUPIAH_NUM_FMT;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
    });
  });

  const dStart = dailyHeaderIdx + 1;
  const dEnd = dStart + labels.length - 1;
  const dTotalIdx = Math.max(dStart, dEnd + 1);
  const dTotalRow = sheetDaily.getRow(dTotalIdx);
  dTotalRow.height = 25;

  sheetDaily.mergeCells(`A${dTotalIdx}:B${dTotalIdx}`);
  dTotalRow.getCell(1).value = 'TOTAL';
  dTotalRow.getCell(3).value = labels.length > 0 ? { formula: `SUM(C${dStart}:C${dEnd})`, result: totalOrdersCount } : 0;
  dTotalRow.getCell(4).value = labels.length > 0 ? { formula: `SUM(D${dStart}:D${dEnd})`, result: totalCompletedCount } : 0;
  dTotalRow.getCell(5).value = labels.length > 0 ? { formula: `SUM(E${dStart}:E${dEnd})`, result: totalRevenueSum } : 0;

  for (let c = 1; c <= 5; c++) {
    const cell = dTotalRow.getCell(c);
    cell.fill = TOTAL_ROW_FILL;
    cell.border = TOTAL_BORDER;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF111827' } };
    if (c <= 4) {
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    } else {
      cell.numFmt = RUPIAH_NUM_FMT;
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    }
  }

  // Generate & Trigger Download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayIso = today.toISOString().slice(0, 10);
  link.href = url;
  link.download = `Laporan-Penjualan-Dreamcatcher-${dateFrom || 'awal'}-sd-${dateTo || todayIso}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
