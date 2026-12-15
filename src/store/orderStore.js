import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import api from '../services/api';
import { authService } from '../services/authService';

const orderStorageKey = () => {
  const user = authService.getUser();
  return user?.id != null ? `order-u${user.id}` : null;
};

export const DEFAULT_SIZE_SURCHARGES = {
  S: 0,
  M: 0,
  L: 0,
  XL: 0,
  XXL: 5000,
  '3XL': 10000,
  XXXL: 10000,
  '4XL': 17000,
  XXXXL: 17000,
};

const initialService = null;
const initialConfig = {};
const initialDesign = {
  id: null,
  imageUrl: null,
  isValid: false,
  validationMessage: null,
  type: null,
  prompt: null,
};
const initialPrintArea = { position: null, printSize: null, customWidth: '', customHeight: '', design: { ...initialDesign } };
const initialCustomer = {
  name: '',
  email: '',
  phone: '',
  address: '',
  deliveryMethod: 'pickup',
};

const parseConfig = (cfg) => {
  if (!cfg) return {};
  if (typeof cfg === 'string') {
    try {
      const parsed = JSON.parse(cfg);
      return typeof parsed === 'string' ? JSON.parse(parsed) : parsed;
    } catch (e) {
      return {};
    }
  }
  return cfg;
};

const normalizeService = (service) => {
  if (!service) return null;
  return {
    ...service,
    options_config: parseConfig(service.options_config),
    pricing_config: parseConfig(service.pricing_config),
  };
};

export const useOrderStore = create(
  persist(
    (set, get) => ({
      currentStep: 2,
      services: [],
      selectedService: initialService,
      config: initialConfig,
      sizeQuantities: {},
      quantity: 0,
      design: { ...initialDesign },
      printAreas: [{ ...initialPrintArea }],
      mockupImage: null,
      customerData: { ...initialCustomer },
      paymentMethod: 'transfer_bank',
      orderResult: null,

      setStep: (step) => set({ currentStep: Math.max(2, Math.min(step, 6)) }),
      nextStep: () => set((state) => ({ currentStep: Math.min(state.currentStep + 1, 6) })),
      prevStep: () => set((state) => ({ currentStep: Math.max(state.currentStep - 1, 2) })),

      setServices: (services) => set({ services: (services || []).map(normalizeService) }),

      selectService: (rawService) => {
        const service = normalizeService(rawService);
        const sizes = service?.options_config?.sizes || [];
        const sizeQuantities = {};
        sizes.forEach((s) => { sizeQuantities[s] = 0; });
        const svcName = (service?.name || '').toLowerCase();
        const isKaos = svcName.includes('kaos');
        const isBanner = svcName.includes('banner');
        set((state) => {
          const existingShirtModel = state.config?.shirtModel;
          return {
            currentStep: 2,
            selectedService: service,
            bannerConfig: isBanner
              ? {
                  lengthCm: '',
                  widthCm: '',
                  quantity: 1,
                  material: 'Flexi Banner',
                  orientation: 'landscape',
                }
              : state.bannerConfig || { lengthCm: '', widthCm: '', quantity: 1, material: 'Flexi Banner', orientation: 'landscape' },
            bannerDesign: isBanner
              ? { id: null, imageUrl: null, fileName: '', fileSize: 0, type: 'uploaded' }
              : state.bannerDesign || { id: null, imageUrl: null, fileName: '', fileSize: 0, type: 'uploaded' },
            config: {
              ...(isKaos
                ? {
                    shirtModel: existingShirtModel || 'Kaos Lengan Pendek',
                    shirtModelId: state.config?.shirtModelId || (existingShirtModel?.includes('Panjang') ? 'long_sleeve' : 'short_sleeve'),
                    shirtModelImage: state.config?.shirtModelImage || (existingShirtModel?.includes('Panjang') ? '/products/kaos-lengan-panjang.jpg' : '/products/kaos-lengan-pendek.jpg'),
                    shirtModelSurcharge: state.config?.shirtModelSurcharge || (existingShirtModel?.includes('Panjang') ? 5000 : 0),
                  }
                : {}),
            },
            sizeQuantities,
            quantity: 0,
            design: { ...initialDesign },
            printAreas: [{ ...initialPrintArea }],
            mockupImage: null,
            orderResult: null,
          };
        });
      },

      setConfig: (data) => set((state) => ({
        config: { ...state.config, ...data },
      })),

      setSizeQuantity: (size, qty) => set((state) => {
        const newSQ = { ...state.sizeQuantities, [size]: Math.max(0, qty) };
        const totalQty = Object.values(newSQ).reduce((sum, q) => sum + q, 0);
        return { sizeQuantities: newSQ, quantity: totalQty };
      }),

      setQuantity: (qty) => set({ quantity: qty }),

      setDesign: (data) => set((state) => ({
        design: { ...state.design, ...data },
      })),

      setPrintAreaPosition: (index, position) => set((state) => {
        const newAreas = [...state.printAreas];
        newAreas[index] = { ...newAreas[index], position };
        return { printAreas: newAreas };
      }),

      setPrintAreaSize: (index, printSize) => set((state) => {
        const newAreas = [...state.printAreas];
        newAreas[index] = { ...newAreas[index], printSize, customWidth: '', customHeight: '' };
        return { printAreas: newAreas };
      }),

      setPrintAreaCustomSize: (index, customWidth, customHeight) => set((state) => {
        const newAreas = [...state.printAreas];
        const hasValues = customWidth && customHeight;
        newAreas[index] = {
          ...newAreas[index],
          printSize: hasValues ? `custom_${customWidth}x${customHeight}` : '_custom',
          customWidth,
          customHeight,
        };
        return { printAreas: newAreas };
      }),

      setAreaDesign: (index, designData) => set((state) => {
        const newAreas = [...state.printAreas];
        newAreas[index] = { ...newAreas[index], design: { ...newAreas[index].design, ...designData } };
        return { printAreas: newAreas };
      }),

      addPrintArea: () => set((state) => {
        if (state.printAreas.length >= 2) return state;
        return { printAreas: [...state.printAreas, { ...initialPrintArea }] };
      }),

      removePrintArea: (index) => set((state) => {
        if (state.printAreas.length <= 1) return state;
        const newAreas = state.printAreas.filter((_, i) => i !== index);
        return { printAreas: newAreas };
      }),

      getAreaCount: () => {
        return get().printAreas.length;
      },

      getAreaSurcharge: () => {
        const { selectedService, printAreas } = get();
        if (printAreas.length <= 1) return 0;
        return selectedService?.options_config?.area_surcharge || 15000;
      },

      setMockupImage: (image) => set({ mockupImage: image }),

      setCustomerData: (data) => set((state) => ({
        customerData: { ...state.customerData, ...data },
      })),

      setPaymentMethod: (method) => set({ paymentMethod: method }),
      setOrderResult: (result) => set({ orderResult: result }),

      resetForm: () => set({
        currentStep: 2,
        selectedService: initialService,
        config: initialConfig,
        sizeQuantities: {},
        quantity: 0,
        design: { ...initialDesign },
        printAreas: [{ ...initialPrintArea }],
        mockupImage: null,
        customerData: { ...initialCustomer },
        paymentMethod: 'transfer_bank',
        orderResult: null,
      }),

      resetAll: () => set({
        currentStep: 2,
        selectedService: initialService,
        config: initialConfig,
        sizeQuantities: {},
        quantity: 0,
        design: { ...initialDesign },
        printAreas: [{ ...initialPrintArea }],
        mockupImage: null,
        customerData: { ...initialCustomer },
        paymentMethod: 'transfer_bank',
        orderResult: null,
      }),

      getBasePrice: () => {
        const { selectedService, config, quantity } = get();
        if (!selectedService) return 0;

        const isPlastisol = /plastisol/i.test(config.sablonType || '');
        const isDtf = /dtf|dtg/i.test(config.sablonType || '');
        const defaultShirtBase = parseFloat(selectedService.base_price) || 60000;
        const effectiveQty = quantity === 0 && config.purchaseMethod === 'Lusinan' ? 12 : quantity;

        let base = 0;
        if (selectedService.pricing_type === 'flat') {
          base = defaultShirtBase;
        } else {
          const pricingConfig = selectedService.pricing_config || {};
          const sablonType = config.sablonType || '';
          const typeConfig = pricingConfig[sablonType.toLowerCase()] || {};

          if (effectiveQty >= 24) {
            base = parseFloat(
              typeConfig.lusin_2_6 ?? (isDtf ? defaultShirtBase + 20000 : isPlastisol ? 60000 : typeConfig.lusin_1 ?? defaultShirtBase)
            ) || defaultShirtBase;
          } else if (effectiveQty >= 12) {
            base = parseFloat(
              typeConfig.lusin_1 ?? (isDtf ? defaultShirtBase + 20000 : isPlastisol ? 65000 : defaultShirtBase)
            ) || defaultShirtBase;
          } else {
            base = parseFloat(
              typeConfig.satuan ?? (isDtf ? defaultShirtBase + 20000 : isPlastisol ? defaultShirtBase + 15000 : defaultShirtBase)
            ) || defaultShirtBase;
          }
        }

        const isLongSleeve = config.shirtModelId === 'long_sleeve' || (config.shirtModel || '').toLowerCase().includes('panjang');
        const shirtModels = selectedService?.options_config?.shirt_models;
        const matchedModel = Array.isArray(shirtModels)
          ? shirtModels.find((m) => m.id === (isLongSleeve ? 'long_sleeve' : 'short_sleeve'))
          : null;
        const modelSurcharge = isLongSleeve
          ? (matchedModel?.surcharge !== undefined ? Number(matchedModel.surcharge) : 7000)
          : (matchedModel?.surcharge !== undefined ? Number(matchedModel.surcharge) : 0);

        return base + modelSurcharge;
      },

      getSizePrice: (size) => {
        const basePrice = get().getBasePrice();
        const { selectedService } = get();
        const sizePricing = selectedService?.options_config?.size_pricing || {};
        const surcharge = sizePricing[size] !== undefined
          ? (parseInt(sizePricing[size]) || 0)
          : (DEFAULT_SIZE_SURCHARGES[size] || 0);
        return basePrice + surcharge;
      },

      setBannerConfig: (updates) =>
        set((state) => ({
          bannerConfig: {
            lengthCm: '',
            widthCm: '',
            quantity: 1,
            material: 'Flexi Banner',
            orientation: 'landscape',
            ...(state.bannerConfig || {}),
            ...updates,
            material: 'Flexi Banner',
          },
        })),

      setBannerDesign: (designUpdates) =>
        set((state) => ({
          bannerDesign: {
            id: null,
            imageUrl: null,
            fileName: '',
            fileSize: 0,
            type: 'uploaded',
            ...(state.bannerDesign || {}),
            ...designUpdates,
          },
        })),

      clearBannerDesign: () =>
        set({
          bannerDesign: {
            id: null,
            imageUrl: null,
            fileName: '',
            fileSize: 0,
            type: 'uploaded',
          },
        }),

      getUnitPrice: () => {
        const svc = get().selectedService;
        if ((svc?.name || '').toLowerCase().includes('banner')) {
          const bc = get().bannerConfig || {};
          const l = Number(bc.lengthCm);
          const w = Number(bc.widthCm);
          if (!Number.isFinite(l) || l <= 0 || !Number.isFinite(w) || w <= 0) return 0;
          const rate = Number(svc?.options_config?.price_per_sqm || svc?.base_price) || 25000;
          return ((l * w) / 10000) * rate;
        }
        return get().getBasePrice();
      },

      getPriceBreakdown: () => {
        const { sizeQuantities, selectedService } = get();
        if (!selectedService) return [];
        if ((selectedService.name || '').toLowerCase().includes('banner')) {
          const bc = get().bannerConfig || {};
          const l = Number(bc.lengthCm);
          const w = Number(bc.widthCm);
          const qty = parseInt(bc.quantity, 10);
          if (!Number.isFinite(l) || l <= 0 || !Number.isFinite(w) || w <= 0 || !Number.isFinite(qty) || qty < 1) {
            return [];
          }
          const unitPrice = get().getUnitPrice();
          const areaSqm = (l * w) / 10000;
          return [
            {
              size: `${l} × ${w} cm`,
              qty,
              unitPrice,
              subtotal: unitPrice * qty,
              isBanner: true,
              lengthCm: l,
              widthCm: w,
              areaSqm,
              material: 'Flexi Banner',
            },
          ];
        }
        const configSizes = selectedService.options_config?.sizes || [];
        const allSizes = Array.from(new Set([...configSizes, ...Object.keys(sizeQuantities || {})]));
        return allSizes
          .filter((size) => (sizeQuantities[size] || 0) > 0)
          .map((size) => {
            const qty = sizeQuantities[size] || 0;
            const unitPrice = get().getSizePrice(size);
            return { size, qty, unitPrice, subtotal: unitPrice * qty };
          });
      },

      getSubtotal: () => {
        const svc = get().selectedService;
        if ((svc?.name || '').toLowerCase().includes('banner')) {
          const unitPrice = get().getUnitPrice();
          const qty = get().getTotalQuantity();
          return unitPrice * qty;
        }
        const breakdown = get().getPriceBreakdown();
        return breakdown.reduce((sum, item) => sum + item.subtotal, 0);
      },

      getTotalQuantity: () => {
        const svc = get().selectedService;
        if ((svc?.name || '').toLowerCase().includes('banner')) {
          const q = parseInt(get().bannerConfig?.quantity, 10);
          return Number.isFinite(q) && q > 0 ? q : 0;
        }
        const { sizeQuantities } = get();
        return Object.values(sizeQuantities).reduce((sum, q) => sum + q, 0);
      },

      getShippingCost: () => {
        const { customerData } = get();
        return customerData.deliveryMethod === 'delivery' ? 15000 : 0;
      },

      getTotalPrice: () => {
        const subtotal = get().getSubtotal();
        const isBanner = (get().selectedService?.name || '').toLowerCase().includes('banner');
        const surcharge = isBanner ? 0 : get().getAreaSurcharge() * get().getTotalQuantity();
        return subtotal + surcharge + get().getShippingCost();
      },

      getDpAmount: () => {
        return Math.round(get().getTotalPrice() * 0.5);
      },

      getLusinanValidation: () => {
        const { config, quantity } = get();
        if (config.purchaseMethod !== 'Lusinan') return null;
        if (quantity === 0) return null;
        if (quantity < 12) return 'Minimal pemesanan lusinan adalah 12 pcs.';
        if (quantity % 12 !== 0) return 'Jumlah pemesanan lusinan harus kelipatan 12 pcs.';
        if (quantity > 72) return 'Maksimal pemesanan lusinan adalah 72 pcs (6 lusin).';
        return null;
      },

      fetchServices: async () => {
        try {
          const response = await api.get('/services');
          const rawServices = response.data.services || [];
          const freshServices = rawServices.map(normalizeService);
          set((state) => {
            const updates = { services: freshServices };
            if (state.selectedService) {
              const freshService = freshServices.find((s) => s.id === state.selectedService.id);
              if (freshService) {
                updates.selectedService = freshService;
                const sizes = freshService.options_config?.sizes || [];
                const allKeys = Array.from(new Set([...sizes, ...Object.keys(state.sizeQuantities || {})]));
                const newSQ = {};
                allKeys.forEach((s) => { newSQ[s] = state.sizeQuantities[s] || 0; });
                updates.sizeQuantities = newSQ;
                updates.quantity = Object.values(newSQ).reduce((sum, q) => sum + q, 0);
              }
            }
            return updates;
          });
        } catch (error) {
          console.error('Failed to fetch services:', error);
        }
      },
    }),
    {
      name: 'order-storage',
      storage: createJSONStorage(() => ({
        getItem: () => (orderStorageKey() ? localStorage.getItem(orderStorageKey()) : null),
        setItem: (_name, value) => {
          const key = orderStorageKey();
          if (key) localStorage.setItem(key, value);
        },
        removeItem: () => {
          const key = orderStorageKey();
          if (key) localStorage.removeItem(key);
        },
      })),
      partialize: (state) => ({
        selectedService: state.selectedService,
        config: state.config,
        sizeQuantities: state.sizeQuantities,
        quantity: state.quantity,
        design: state.design,
        printAreas: state.printAreas,
        mockupImage: state.mockupImage,
        customerData: state.customerData,
        paymentMethod: state.paymentMethod,
      }),
    }
  )
);

export const SHIPPING_COST = 15000;
export const DP_PERCENTAGE = 0.5;
