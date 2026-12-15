import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { authService } from '../services/authService';

// Per-user storage key so each logged-in account keeps its own cart instead of
// a single shared (global) cart in localStorage.
const cartStorageKey = () => {
  const user = authService.getUser();
  return user?.id != null ? `cart-u${user.id}` : null;
};

export const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],

      addItem(product, size, color, quantity) {
        const items = get().items;
        const existing = items.findIndex(
          (i) => i.kind !== 'custom_order' && i.product?.id === product.id && i.size === size && i.color === color
        );
        if (existing >= 0) {
          const updated = [...items];
          updated[existing] = {
            ...updated[existing],
            quantity: updated[existing].quantity + quantity,
          };
          set({ items: updated });
        } else {
          set({ items: [...items, { kind: 'product', product, size, color, quantity }] });
        }
      },

      addCustomOrder(bundle) {
        const items = get().items;
        const entry = {
          kind: 'custom_order',
          cartId: `co-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          ...bundle,
        };
        set({ items: [...items, entry] });
        return entry;
      },

      removeItem(index) {
        set({ items: get().items.filter((_, i) => i !== index) });
      },

      updateQuantity(index, quantity) {
        const items = get().items;
        const target = items[index];
        if (!target || target.kind === 'custom_order') return;
        if (quantity <= 0) {
          set({ items: items.filter((_, i) => i !== index) });
        } else {
          const updated = [...items];
          updated[index] = { ...updated[index], quantity };
          set({ items: updated });
        }
      },

      clearCart() {
        set({ items: [] });
      },

      getItemCount() {
        return get().items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
      },

      getSubtotal() {
        return get().items.reduce((sum, i) => {
          if (i.kind === 'custom_order') return sum + (Number(i.subtotal) || 0);
          return sum + parseFloat(i.product?.base_price || 0) * (Number(i.quantity) || 0);
        }, 0);
      },

      getTotal() {
        return get().getSubtotal();
      },
    }),
    {
      name: 'cart-storage',
      storage: createJSONStorage(() => ({
        getItem: () => (cartStorageKey() ? localStorage.getItem(cartStorageKey()) : null),
        setItem: (_name, value) => {
          const key = cartStorageKey();
          if (key) localStorage.setItem(key, value);
        },
        removeItem: () => {
          const key = cartStorageKey();
          if (key) localStorage.removeItem(key);
        },
      })),
    }
  )
);
