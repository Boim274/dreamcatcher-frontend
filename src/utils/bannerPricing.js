/**
 * Pure pricing, area calculation, and validation helpers dedicated exclusively
 * to the Printing Banner service. Strictly separated from Printing Kaos logic.
 */

export const BANNER_PRICE_PER_SQM = 25000;
export const BANNER_MATERIAL = 'Flexi Banner';
export const BANNER_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const BANNER_ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/jpg'];
export const BANNER_ALLOWED_EXTENSIONS = ['png', 'jpg', 'jpeg'];

export const BANNER_ORIENTATIONS = {
  LANDSCAPE: 'landscape',
  PORTRAIT: 'portrait',
};

export const BANNER_POPULAR_SIZES = [
  { label: '100 × 100 cm', length: 100, width: 100 },
  { label: '200 × 100 cm', length: 200, width: 100 },
  { label: '200 × 150 cm', length: 200, width: 150 },
  { label: '300 × 100 cm', length: 300, width: 100 },
  { label: '300 × 200 cm', length: 300, width: 200 },
  { label: '400 × 200 cm', length: 400, width: 200 },
];

export const BANNER_PORTRAIT_POPULAR_SIZES = [
  { label: '60 × 160 cm', length: 60, width: 160 },
  { label: '80 × 200 cm', length: 80, width: 200 },
  { label: '100 × 200 cm', length: 100, width: 200 },
  { label: '100 × 250 cm', length: 100, width: 250 },
  { label: '120 × 240 cm', length: 120, width: 240 },
  { label: '150 × 300 cm', length: 150, width: 300 },
];

export function parsePositiveBannerNumber(value) {
  if (value === '' || value === null || value === undefined) return 0;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return parsed;
}

export function parsePositiveBannerQuantity(value) {
  if (value === '' || value === null || value === undefined) return 0;
  const parsed = parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 0;
  return parsed;
}

/**
 * Calculate banner area in square meters (m²) from centimeter dimensions.
 * Formula: (Panjang cm × Lebar cm) ÷ 10.000
 * Never pre-rounds dimensions before computing area.
 */
export function calculateBannerAreaSqm(lengthCm, widthCm) {
  const l = parsePositiveBannerNumber(lengthCm);
  const w = parsePositiveBannerNumber(widthCm);
  if (!l || !w) return 0;
  return (l * w) / 10000;
}

/**
 * Calculate exact price per single banner: Luas (m²) × Rp 25.000
 */
export function calculateBannerUnitPrice(lengthCm, widthCm, pricePerSqm = BANNER_PRICE_PER_SQM) {
  const areaSqm = calculateBannerAreaSqm(lengthCm, widthCm);
  if (!areaSqm) return 0;
  return areaSqm * pricePerSqm;
}

/**
 * Calculate total order price: Harga per banner × Jumlah pesanan
 */
export function calculateBannerTotal(
  lengthCm,
  widthCm,
  quantity,
  pricePerSqm = BANNER_PRICE_PER_SQM
) {
  const qty = parsePositiveBannerQuantity(quantity);
  if (!qty) return 0;
  const unitPrice = calculateBannerUnitPrice(lengthCm, widthCm, pricePerSqm);
  return unitPrice * qty;
}

/**
 * Compute full banner pricing summary object cleanly in one call.
 */
export function getBannerPricingSummary(bannerConfig = {}, pricePerSqm = BANNER_PRICE_PER_SQM) {
  const lengthCm = parsePositiveBannerNumber(bannerConfig.lengthCm);
  const widthCm = parsePositiveBannerNumber(bannerConfig.widthCm);
  const quantity = parsePositiveBannerQuantity(bannerConfig.quantity);
  const material = BANNER_MATERIAL;
  const orientation = bannerConfig.orientation === BANNER_ORIENTATIONS.PORTRAIT
    ? BANNER_ORIENTATIONS.PORTRAIT
    : BANNER_ORIENTATIONS.LANDSCAPE;
  const areaSqm = calculateBannerAreaSqm(lengthCm, widthCm);
  const unitPrice = calculateBannerUnitPrice(lengthCm, widthCm, pricePerSqm);
  const totalPrice = unitPrice * quantity;

  return {
    lengthCm,
    widthCm,
    quantity,
    material,
    orientation,
    pricePerSqm,
    areaSqm,
    unitPrice,
    totalPrice,
  };
}

/**
 * Format m² value cleanly without scientific notation or awkward trailing zeros.
 */
export function formatBannerArea(areaSqm, language = 'id') {
  if (!areaSqm || areaSqm <= 0) return '0';
  const rounded = Number(areaSqm.toFixed(4));
  const text = String(rounded);
  return language === 'en' ? text : text.replace('.', ',');
}

/**
 * Validate custom size and quantity inputs for Printing Banner.
 */
export function validateBannerConfig(bannerConfig = {}) {
  const rawLength = bannerConfig.lengthCm;
  const rawWidth = bannerConfig.widthCm;
  const rawQty = bannerConfig.quantity;

  const lengthVal = Number(rawLength);
  const widthVal = Number(rawWidth);
  const qtyVal = Number(rawQty);

  const lengthEmpty = rawLength === '' || rawLength === null || rawLength === undefined;
  const widthEmpty = rawWidth === '' || rawWidth === null || rawWidth === undefined;
  const qtyEmpty = rawQty === '' || rawQty === null || rawQty === undefined;

  const errors = {
    lengthCm: lengthEmpty || !Number.isFinite(lengthVal) || lengthVal <= 0,
    widthCm: widthEmpty || !Number.isFinite(widthVal) || widthVal <= 0,
    quantity: qtyEmpty || !Number.isInteger(qtyVal) || qtyVal < 1,
  };

  return {
    isValid: !errors.lengthCm && !errors.widthCm && !errors.quantity,
    errors,
  };
}
