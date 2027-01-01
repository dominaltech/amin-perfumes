"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  clearStoreTokens,
  getStoreTokens,
  saveStoreTokens,
  storeFetch,
} from "@/lib/api";
import { computeCouponEligibility } from "@/lib/coupon";
import {
  readCatalogSnapshot,
  writeCatalogSnapshot,
} from "@/lib/media-cache";
import {
  Address,
  BannerAd,
  Coupon,
  Customer,
  OnlineOrder,
  Product,
  ShopSettings,
} from "@/lib/types";

export interface CartItem {
  productId: string;
  variantId: string;
  productName: string;
  brand: string;
  slug: string;
  image: string;
  mlSize: string;
  sku: string;
  price: number;
  maxStock: number;
  qty: number;
}

const DEFAULT_PUBLIC_SETTINGS: ShopSettings = {
  shopName: "AMiN Perfumes",
  tagline: "Artisanal Indian Oud, Pure Attars & Fine Fragrances",
  address: "42 Heritage Colaba Causeway, Near Taj Mahal Palace, Mumbai 400001",
  phone: "+91 98201 55410",
  email: "support@aminperfumes.in",
  gstin: "27AABCA8942K1Z5",
  invoiceFooter:
    "Thank you for choosing AMiN Perfumes. Pure concentrated attars & fine EDPs crafted in small batches.",
  deliveryCharge: 0,
  freeDeliveryAbove: 0,
  lowStockDefault: 8,
  helperCanDiscount: false,
  shipprimeLiveRatesEnabled: false,
  discoveryRewardEnabled: true,
  discoveryRewardType: "FLAT",
  discoveryRewardValue: 499,
};

const CART_STORAGE_KEY = "amin_store_cart";
const WISHLIST_STORAGE_KEY = "amin_store_wishlist";

interface AppStateContextValue {
  loading: boolean;
  products: Product[];
  banners: BannerAd[];
  coupons: Coupon[];
  settings: ShopSettings;
  orders: OnlineOrder[];

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  accountPromptOpen: boolean;
  setAccountPromptOpen: (open: boolean) => void;
  addToCart: (
    product: Product,
    variantId: string,
    qty?: number,
    openDrawer?: boolean
  ) => void;
  updateCartQty: (variantId: string, qty: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;

  appliedCoupon: Coupon | null;
  applyCouponCode: (
    code: string
  ) => Promise<{ ok: boolean; message: string }>;
  clearCoupon: () => void;
  discoveryRewardEligible: boolean;
  discoveryRewardAmount: number;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;

  activeCustomer: Customer | null;
  authLoading: boolean;
  loginCustomer: (
    phone: string,
    password: string,
    dob?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  registerCustomerQuick: (
    name: string,
    phone: string,
    password: string,
    dob?: string
  ) => Promise<Customer>;
  updateCustomerName: (name: string) => Promise<void>;
  logoutCustomer: () => void;
  addCustomerAddress: (addr: Omit<Address, "id">) => Promise<void>;
  setDefaultAddress: (addrId: string) => Promise<void>;
  deleteCustomerAddress: (addrId: string) => Promise<void>;

  createCashfreeSession: (params: {
    customerName: string;
    customerPhone: string;
    address: Address;
  }) => Promise<{
    orderId: string;
    cfOrderId?: string;
    paymentSessionId: string;
    mode: "production";
    amountPaise: number;
  }>;
  verifyCashfreeOrder: (orderId: string) => Promise<{
    status: "PAID" | "INCOMPLETE" | "FAILED";
    order?: OnlineOrder;
    message?: string;
  }>;
  reportCashfreeIncomplete: (params: {
    orderId: string;
    reason?: string;
    status?: "INCOMPLETE" | "FAILED";
  }) => Promise<{
    status: "PAID" | "INCOMPLETE" | "FAILED";
    order?: OnlineOrder;
  }>;

  refreshOrderTracking: (orderId: string, force?: boolean) => Promise<OnlineOrder | null>;
  refreshCustomerSession: () => Promise<void>;
  refreshStore: (force?: boolean) => Promise<void>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [banners, setBanners] = useState<BannerAd[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [settings, setSettings] = useState<ShopSettings>(
    DEFAULT_PUBLIC_SETTINGS
  );
  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [activeCustomer, setActiveCustomer] = useState<Customer | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [accountPromptOpen, setAccountPromptOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Hydrate cart & wishlist from localStorage once mounted
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) setCart(JSON.parse(savedCart) as CartItem[]);
      const savedWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (savedWish) setWishlistIds(JSON.parse(savedWish) as string[]);
    } catch {
      // Ignore corrupted local storage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlistIds]);

  const loadCustomerSession = useCallback(async (throwOnError = false): Promise<boolean> => {
    const { accessToken } = getStoreTokens();
    if (!accessToken) {
      setActiveCustomer(null);
      setOrders([]);
      setAuthLoading(false);
      return false;
    }
    try {
      const me = await storeFetch<Customer>("/customers/me");
      setActiveCustomer(me);
      const myOrders = await storeFetch<OnlineOrder[]>("/orders/my").catch(
        () => [] as OnlineOrder[]
      );
      setOrders(myOrders);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      const isAuthFailure =
        msg.includes("401") ||
        msg.includes("unauthorized") ||
        msg.includes("not found") ||
        msg.includes("invalid");
      if (isAuthFailure) {
        clearStoreTokens();
        setActiveCustomer(null);
        setOrders([]);
      }
      if (throwOnError) throw err;
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshStore = useCallback(async (force = false) => {
    const cached = !force
      ? readCatalogSnapshot<Product, BannerAd, Partial<ShopSettings>>()
      : null;

    if (cached) {
      setProducts(cached.products);
      setBanners(cached.banners);
      if (cached.settings) {
        setSettings((prev) => ({ ...prev, ...cached.settings }));
      }
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      let currentCv = "";
      try {
        const ver = await fetch("/api/catalog/version", { cache: "no-store" }).then(
          (r) => (r.ok ? (r.json() as Promise<{ cv?: string }>) : null)
        );
        currentCv = ver?.cv ?? "";
      } catch {
        // Ignore version check error and fall through if no cache
      }

      const mustFetchFull =
        force || !cached || !currentCv || cached.cv !== currentCv;

      void storeFetch<Coupon[]>("/marketing/coupons", { cache: "no-store" })
        .then((cps) => setCoupons(Array.isArray(cps) ? cps : []))
        .catch(() => {});

      if (mustFetchFull) {
        const [prods, bans, pubSettings] = await Promise.all([
          storeFetch<Product[]>("/products", { cache: "no-store" }).catch(
            () => cached?.products ?? []
          ),
          storeFetch<BannerAd[]>("/marketing/banners", {
            cache: "no-store",
          }).catch(() => cached?.banners ?? []),
          storeFetch<Partial<ShopSettings>>("/settings/public", {
            cache: "no-store",
          }).catch(() => cached?.settings ?? null),
        ]);
        setProducts(prods);
        if (prods.length > 0) {
          const variantMap = new Map(
            prods.flatMap((p) => p.variants.map((v) => [v.id, { p, v }]))
          );
          setCart((prev) =>
            prev.map((item) => {
              const match = variantMap.get(item.variantId);
              if (!match) return item;
              return {
                ...item,
                productName: match.p.name,
                image: match.p.images[0] ?? item.image,
                price: match.v.price,
                maxStock: match.v.stock,
                mlSize: match.v.mlSize,
              };
            })
          );
        }
        setBanners(bans);
        if (pubSettings) {
          setSettings((prev) => ({ ...prev, ...pubSettings }));
        }
        if (currentCv) {
          writeCatalogSnapshot({
            cv: currentCv,
            products: prods,
            banners: bans,
            settings: pubSettings,
            savedAt: Date.now(),
          });
        }
      }
      await loadCustomerSession();
    } finally {
      setLoading(false);
    }
  }, [loadCustomerSession]);

  useEffect(() => {
    void loadCustomerSession();
    void refreshStore();
  }, [loadCustomerSession, refreshStore]);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.qty, 0),
    [cart]
  );

  const discoveryRewardNotExpired = useMemo(() => {
    if (!activeCustomer?.discoveryRewardExpiresAt) return true;
    const expMs = new Date(activeCustomer.discoveryRewardExpiresAt).getTime();
    return Number.isNaN(expMs) || Date.now() <= expMs;
  }, [activeCustomer?.discoveryRewardExpiresAt]);

  const discoveryRewardEligible = Boolean(
    settings.discoveryRewardEnabled !== false &&
    Number(settings.discoveryRewardValue ?? 499) > 0 &&
    activeCustomer?.discoveryRewardUnlocked &&
    !activeCustomer?.discoveryRewardRedeemed &&
    discoveryRewardNotExpired
  );

  const discoveryRewardAmount = useMemo(() => {
    if (!discoveryRewardEligible || cart.length === 0) return 0;
    const productById = new Map(products.map((p) => [p.id, p]));
    const eligibleSubtotal = cart.reduce((sum, item) => {
      const prod = productById.get(item.productId);
      const isDiscSet =
        Boolean(prod?.isDiscoverySet) ||
        item.slug.toLowerCase().startsWith("discovery-set") ||
        item.productName.trim().toLowerCase() === "discovery set";
      const isPerfumeCategory =
        String(prod?.category ?? "").trim().toLowerCase() === "perfumes";
      return !isDiscSet && isPerfumeCategory ? sum + item.price * item.qty : sum;
    }, 0);
    if (eligibleSubtotal <= 0) return 0;

    const couponDiscount = computeCouponEligibility(
      appliedCoupon,
      cart,
      products
    ).discountAmount;
    const remainingTotal = Math.max(0, cartSubtotal - couponDiscount);
    const val = Math.max(0, Number(settings.discoveryRewardValue ?? 499));
    const rawReward =
      settings.discoveryRewardType === "PERCENT"
        ? Math.round((eligibleSubtotal * Math.min(100, val)) / 100)
        : val;
    return Math.min(rawReward, eligibleSubtotal, remainingTotal);
  }, [
    discoveryRewardEligible,
    cart,
    products,
    appliedCoupon,
    cartSubtotal,
    settings.discoveryRewardType,
    settings.discoveryRewardValue,
  ]);

  const addToCart = (
    product: Product,
    variantId: string,
    qty = 1,
    openDrawer = false
  ) => {
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant || variant.stock <= 0) {
      showToast("This bottle size is currently out of stock.");
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.variantId === variantId);
      if (existing) {
        const nextQty = Math.min(variant.stock, existing.qty + qty);
        if (nextQty === existing.qty) {
          showToast("Maximum available quantity for this item reached.");
          return prev;
        }
        return prev.map((i) =>
          i.variantId === variantId ? { ...i, qty: nextQty } : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          brand: product.brand,
          slug: product.slug,
          image: product.images[0] ?? "",
          mlSize: variant.mlSize,
          sku: variant.sku,
          price: variant.price,
          maxStock: variant.stock,
          qty: Math.min(variant.stock, qty),
        },
      ];
    });
    if (openDrawer) {
      setCartDrawerOpen(true);
    }
    showToast(`Added ${product.name} (${variant.mlSize}) to cart`);
  };

  const updateCartQty = (variantId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.variantId !== variantId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.variantId === variantId
          ? { ...i, qty: Math.min(i.maxStock, qty) }
          : i
      )
    );
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
  };

  const applyCouponCode = async (code: string) => {
    try {
      const res = await storeFetch<{ valid: boolean; coupon: Coupon }>(
        "/marketing/coupons/validate",
        {
          method: "POST",
          body: JSON.stringify({
            code: code.trim().toUpperCase(),
            subtotal: cartSubtotal,
            items: cart.map((c) => ({
              variantId: c.variantId,
              productId: c.productId,
              qty: c.qty,
            })),
          }),
        }
      );
      setAppliedCoupon(res.coupon);
      showToast(`Coupon ${res.coupon.code} applied!`);
      return { ok: true, message: `Applied ${res.coupon.code}` };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Invalid or expired coupon code.";
      return { ok: false, message };
    }
  };

  const clearCoupon = () => setAppliedCoupon(null);

  const toggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      showToast(exists ? "Removed from wishlist" : "Saved to wishlist");
      return exists
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
    });
  };

  const loginCustomer = async (phone: string, password: string, dob?: string) => {
    const cleanPhone = phone.replace(/\D/g, "").slice(-10);
    try {
      const res = await storeFetch<{
        accessToken: string;
        refreshToken: string;
        user: Customer;
      }>(
        "/auth/customer/login",
        {
          method: "POST",
          body: JSON.stringify({
            phone: cleanPhone,
            password: password.trim(),
            ...(dob ? { dob } : {}),
          }),
        },
        false
      );
      saveStoreTokens(res.accessToken, res.refreshToken);
      setActiveCustomer(res.user);
      setAuthLoading(false);
      await loadCustomerSession(false);
      showToast("Signed in successfully.");
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Sign in failed",
      };
    }
  };

  const registerCustomerQuick = async (
    name: string,
    phone: string,
    password: string,
    dob?: string
  ): Promise<Customer> => {
    const cleanPhone = phone.replace(/\D/g, "").slice(-10);
    const res = await storeFetch<{
      accessToken: string;
      refreshToken: string;
      user: Customer;
    }>(
      "/auth/customer/register",
      {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          phone: cleanPhone,
          password: password.trim(),
          ...(dob ? { dob } : {}),
        }),
      },
      false
    );
    saveStoreTokens(res.accessToken, res.refreshToken);
    setActiveCustomer(res.user);
    setAuthLoading(false);
    void loadCustomerSession(false);
    showToast("Account created & signed in!");
    return res.user;
  };

  const updateCustomerName = async (name: string) => {
    const updated = await storeFetch<{ id: string; name: string; phone: string }>(
      "/customers/me",
      {
        method: "PATCH",
        body: JSON.stringify({ name: name.trim() }),
      }
    );
    setActiveCustomer((prev) =>
      prev ? { ...prev, name: updated.name } : prev
    );
    showToast("Profile updated!");
  };

  const logoutCustomer = () => {
    clearStoreTokens();
    setActiveCustomer(null);
    setOrders([]);
    setCart([]);
    setAppliedCoupon(null);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(CART_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
    }
    showToast("Signed out.");
  };

  const addCustomerAddress = async (addr: Omit<Address, "id">) => {
    await storeFetch("/customers/me/addresses", {
      method: "POST",
      body: JSON.stringify(addr),
    });
    await loadCustomerSession();
    showToast("Delivery address saved.");
  };

  const setDefaultAddress = async (addrId: string) => {
    await storeFetch(`/customers/me/addresses/${addrId}/default`, {
      method: "PATCH",
    });
    await loadCustomerSession();
    showToast("Default delivery address updated.");
  };

  const deleteCustomerAddress = async (addrId: string) => {
    await storeFetch(`/customers/me/addresses/${addrId}`, {
      method: "DELETE",
    });
    await loadCustomerSession();
    showToast("Address removed.");
  };

  const createCashfreeSession: AppStateContextValue["createCashfreeSession"] = async ({
    customerName,
    customerPhone,
    address,
  }) => {
    const cleanPhone = customerPhone.replace(/\D/g, "").slice(-10);
    const eligibleCouponCode = computeCouponEligibility(
      appliedCoupon,
      cart,
      products
    ).eligible
      ? appliedCoupon?.code
      : undefined;
    const res = await storeFetch<{
      orderId: string;
      cfOrderId?: string;
      paymentSessionId: string;
      mode: "production";
      amountPaise: number;
      accessToken?: string;
      refreshToken?: string;
    }>("/payments/cashfree/session", {
      method: "POST",
      body: JSON.stringify({
        customerName: customerName.trim(),
        customerPhone: cleanPhone,
        couponCode: eligibleCouponCode,
        address: {
          id: address.id,
          label: address.label,
          recipientName: address.recipientName,
          phone: address.phone,
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          pincode: address.pincode,
          isDefault: address.isDefault,
        },
        items: cart.map((c) => ({
          variantId: c.variantId,
          qty: c.qty,
        })),
      }),
    });

    if (res.accessToken && res.refreshToken) {
      saveStoreTokens(res.accessToken, res.refreshToken);
      void loadCustomerSession();
    }
    return {
      orderId: res.orderId,
      cfOrderId: res.cfOrderId,
      paymentSessionId: res.paymentSessionId,
      mode: res.mode,
      amountPaise: res.amountPaise,
    };
  };

  const verifyCashfreeOrder: AppStateContextValue["verifyCashfreeOrder"] = async (
    orderId
  ) => {
    const res = await storeFetch<{
      status: "PAID" | "INCOMPLETE" | "FAILED";
      order?: OnlineOrder;
      message?: string;
    }>("/payments/cashfree/verify", {
      method: "POST",
      body: JSON.stringify({ orderId }),
    });

    if (res.status === "PAID" && res.order) {
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === res.order!.id);
        return exists ? prev : [res.order!, ...prev];
      });
      clearCart();
      void loadCustomerSession();
      void refreshStore(true);
    } else {
      void loadCustomerSession();
    }
    return res;
  };

  const reportCashfreeIncomplete: AppStateContextValue["reportCashfreeIncomplete"] =
    async ({ orderId, reason, status }) => {
      const res = await storeFetch<{
        status: "PAID" | "INCOMPLETE" | "FAILED";
        order?: OnlineOrder;
      }>("/payments/cashfree/abandon", {
        method: "POST",
        body: JSON.stringify({ orderId, reason, status }),
      });

      if (res.status === "PAID" && res.order) {
        setOrders((prev) => {
          const exists = prev.some((o) => o.id === res.order!.id);
          return exists ? prev : [res.order!, ...prev];
        });
        clearCart();
        void refreshStore(true);
      } else {
        void loadCustomerSession();
      }
      return res;
    };

  const refreshOrderTracking = useCallback(
    async (orderId: string, force = false): Promise<OnlineOrder | null> => {
      try {
        const updated = await storeFetch<OnlineOrder>(
          `/orders/${orderId}/tracking${force ? "?refresh=1" : ""}`,
          { cache: "no-store" }
        );
        setOrders((prev) =>
          prev.map((o) => (o.id === updated.id ? updated : o))
        );
        return updated;
      } catch {
        return null;
      }
    },
    []
  );

  return (
    <AppStateContext.Provider
      value={{
        loading,
        products,
        banners,
        coupons,
        settings,
        orders,
        cart,
        cartCount,
        cartSubtotal,
        cartDrawerOpen,
        setCartDrawerOpen,
        accountPromptOpen,
        setAccountPromptOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        appliedCoupon,
        applyCouponCode,
        clearCoupon,
        discoveryRewardEligible,
        discoveryRewardAmount,
        wishlistIds,
        toggleWishlist,
        activeCustomer,
        authLoading,
        loginCustomer,
        registerCustomerQuick,
        updateCustomerName,
        logoutCustomer,
        addCustomerAddress,
        setDefaultAddress,
        deleteCustomerAddress,
        createCashfreeSession,
        verifyCashfreeOrder,
        reportCashfreeIncomplete,
        refreshOrderTracking,
        refreshCustomerSession: async () => {
          await loadCustomerSession();
        },
        refreshStore,
        toastMessage,
        showToast,
      }}
    >
      {children}
      {toastMessage && (
        <div className="no-print fixed bottom-5 right-5 z-50 border border-[#C5A059] bg-[#121212] px-5 py-3 text-xs font-medium text-white shadow-xl">
          {toastMessage}
        </div>
      )}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used inside AppStateProvider");
  }
  return ctx;
}
