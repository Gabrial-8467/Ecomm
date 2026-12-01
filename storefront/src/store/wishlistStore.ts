import { create } from 'zustand';
import { api } from '../services/api/client.js';

export interface WishlistItem {
  productId: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice?: number | null;
  image: string;
  categoryName?: string;
  defaultVariantId?: string;
}

interface WishlistState {
  items: WishlistItem[];
  isLoading: boolean;
  fetchWishlist: () => Promise<void>;
  toggleWishlist: (item: WishlistItem) => boolean; // returns true if added, false if removed
  isInWishlist: (productId: string) => boolean;
  removeItem: (productId: string) => void;
  clearWishlist: () => void;
}

const GUEST_WISHLIST_STORAGE_KEY = 'furniture_store_wishlist';

function getGuestWishlist(): WishlistItem[] {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed?.state?.items)) return parsed.state.items;
  } catch {
    // ignore storage errors
  }
  return [];
}

function saveGuestWishlist(items: WishlistItem[]) {
  try {
    localStorage.setItem(GUEST_WISHLIST_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function clearGuestWishlistStorage() {
  try {
    localStorage.removeItem(GUEST_WISHLIST_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function hasAuthToken(): boolean {
  return !!localStorage.getItem('accessToken');
}

export const useWishlistStore = create<WishlistState>((set, get) => ({
  items: hasAuthToken() ? [] : getGuestWishlist(),
  isLoading: false,

  fetchWishlist: async () => {
    if (!hasAuthToken()) {
      set({ items: getGuestWishlist(), isLoading: false });
      return;
    }

    set({ isLoading: true });
    try {
      const guestItems = getGuestWishlist();
      if (guestItems.length > 0) {
        const mergeRes = await api.post('/wishlist/merge', {
          productIds: guestItems.map((i) => i.productId),
        });
        clearGuestWishlistStorage();
        set({ items: mergeRes.data?.data || [], isLoading: false });
        return;
      }

      const res = await api.get('/wishlist');
      set({ items: res.data?.data || [], isLoading: false });
    } catch (err) {
      console.error('Failed to sync wishlist:', err);
      set({ isLoading: false });
    }
  },

  isInWishlist: (productId: string) => {
    return get().items.some((i) => i.productId === productId);
  },

  toggleWishlist: (item: WishlistItem) => {
    const previousItems = get().items;
    const exists = previousItems.some((i) => i.productId === item.productId);
    const nextItems = exists
      ? previousItems.filter((i) => i.productId !== item.productId)
      : [item, ...previousItems];

    set({ items: nextItems });

    if (hasAuthToken()) {
      const request = exists
        ? api.delete(`/wishlist/items/${item.productId}`)
        : api.post('/wishlist/items', { productId: item.productId });

      request
        .then((res) => {
          if (Array.isArray(res.data?.data)) {
            set({ items: res.data.data });
          }
        })
        .catch((err) => {
          console.error('Failed to sync wishlist item:', err);
          set({ items: previousItems });
        });
    } else {
      saveGuestWishlist(nextItems);
    }

    return !exists;
  },

  removeItem: (productId: string) => {
    const previousItems = get().items;
    const nextItems = previousItems.filter((i) => i.productId !== productId);
    set({ items: nextItems });

    if (hasAuthToken()) {
      api
        .delete(`/wishlist/items/${productId}`)
        .then((res) => {
          if (Array.isArray(res.data?.data)) {
            set({ items: res.data.data });
          }
        })
        .catch((err) => {
          console.error('Failed to remove wishlist item:', err);
          set({ items: previousItems });
        });
    } else {
      saveGuestWishlist(nextItems);
    }
  },

  clearWishlist: () => {
    const previousItems = get().items;
    set({ items: [] });

    if (hasAuthToken()) {
      api.delete('/wishlist').catch((err) => {
        console.error('Failed to clear wishlist:', err);
        set({ items: previousItems });
      });
    } else {
      clearGuestWishlistStorage();
    }
  },
}));
