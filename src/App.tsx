import { useEffect, useRef, useState } from 'react';
import { BeforeAfterSection } from './components/BeforeAfterSection';
import { BundlesSection } from './components/BundlesSection';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { DataPhotoVaultModal } from './components/DataPhotoVaultModal';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import { ReturnPolicySection } from './components/ReturnPolicySection';
import { ReviewsSection } from './components/ReviewsSection';
import { ShopCatalog } from './components/ShopCatalog';
import { TopPromoBar } from './components/TopPromoBar';
import { useFirebase } from './context/FirebaseContext';
import {
  BUNDLES,
  CURRENCIES,
  FLAGSHIP_PRODUCT,
  PRODUCTS,
  UNIT_PACK_PRICE_USD,
} from './data/catalog';
import { useGlobalSEO } from './hooks/useGlobalSEO';
import {
  SavedPhotoAsset,
  SavedReturnRequest,
  saveCatalogAIToFirestore,
  saveOrderToFirestore,
  saveUserAccountToFirestore,
  seedDefaultPhotosToFirestore,
  subscribeCatalogAI,
  subscribePhotos,
  subscribeUserAccount,
  subscribeUserOrders,
  subscribeUserReturns,
} from './services/firestoreSync';
import {
  BundleDeal,
  CartItem,
  CurrencyCode,
  Product,
  ProductAIContent,
  TrackedOrder,
} from './types';

const STORAGE_CART_KEY = 'skinfusion_cart_v1';
const STORAGE_ORDERS_KEY = 'skinfusion_orders_v1';
const STORAGE_CURRENCY_KEY = 'skinfusion_currency_v1';

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const { user, authReady, isVerified, isAdmin } = useFirebase();
  const [showPromoBar, setShowPromoBar] = useState(true);
  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    try {
      const param = new URLSearchParams(window.location.search).get('currency')?.toUpperCase();
      if (param && CURRENCIES.some((c) => c.code === param)) {
        return param as CurrencyCode;
      }
    } catch {
      // ignore URL parsing error
    }
    return loadJSON<CurrencyCode>(STORAGE_CURRENCY_KEY, 'USD');
  });

  useGlobalSEO(currency);

  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    loadJSON<CartItem[]>(STORAGE_CART_KEY, [])
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<TrackedOrder | null>(null);
  const [vaultOpen, setVaultOpen] = useState(false);

  const [recentOrders, setRecentOrders] = useState<TrackedOrder[]>(() =>
    loadJSON<TrackedOrder[]>(STORAGE_ORDERS_KEY, [])
  );
  const [savedReturns, setSavedReturns] = useState<SavedReturnRequest[]>([]);
  const [savedPhotos, setSavedPhotos] = useState<SavedPhotoAsset[]>([]);
  const [photosLoaded, setPhotosLoaded] = useState(false);

  const [aiDescriptions, setAiDescriptions] = useState<Record<string, ProductAIContent>>({});
  const [isEnhancingAll, setIsEnhancingAll] = useState(false);
  const didAutoEnhance = useRef(false);
  const didAutoSeedPhotos = useRef(false);
  const accountHydratedUidRef = useRef<string | null>(null);
  const skipNextAccountWriteRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cartItems));
    } catch {
      // ignore storage quota
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(recentOrders));
    } catch {
      // ignore storage quota
    }
  }, [recentOrders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CURRENCY_KEY, JSON.stringify(currency));
    } catch {
      // ignore
    }
  }, [currency]);

  useEffect(() => {
    const unsubPhotos = subscribePhotos(isAdmin, (photos) => {
      setSavedPhotos(photos);
      setPhotosLoaded(true);
    });
    const unsubCatalog = subscribeCatalogAI((aiCopy) => {
      if (aiCopy && aiCopy.summary) {
        setAiDescriptions((prev) => ({
          ...prev,
          [FLAGSHIP_PRODUCT.id]: aiCopy,
        }));
      }
    });
    return () => {
      unsubPhotos();
      unsubCatalog();
    };
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady || !isAdmin || !user || !photosLoaded) return;
    if (savedPhotos.length === 0 && !didAutoSeedPhotos.current) {
      didAutoSeedPhotos.current = true;
      void seedDefaultPhotosToFirestore(user.uid).catch(() => {
        // non-blocking
      });
    }
  }, [authReady, isAdmin, user, photosLoaded, savedPhotos.length]);

  useEffect(() => {
    if (!authReady || !isVerified || !user) {
      accountHydratedUidRef.current = null;
      setSavedReturns([]);
      return;
    }

    const unsubOrders = subscribeUserOrders(user.uid, isAdmin, (cloudOrders) => {
      if (cloudOrders.length === 0) return;
      setRecentOrders((prev) => {
        const map = new Map<string, TrackedOrder>();
        for (const o of cloudOrders) map.set(o.trackingNumber, o);
        for (const o of prev) {
          if (!map.has(o.trackingNumber)) map.set(o.trackingNumber, o);
        }
        return Array.from(map.values()).sort((a, b) =>
          b.createdAtISO.localeCompare(a.createdAtISO)
        );
      });
    });

    const unsubReturns = subscribeUserReturns(user.uid, isAdmin, (cloudReturns) => {
      setSavedReturns(cloudReturns);
    });

    const unsubAccount = subscribeUserAccount(user.uid, (account) => {
      if (account) {
        if (accountHydratedUidRef.current !== user.uid) {
          accountHydratedUidRef.current = user.uid;
          skipNextAccountWriteRef.current = true;
          if (account.cartItems.length > 0) {
            setCartItems(account.cartItems);
          }
          if (account.currency) {
            setCurrency(account.currency);
          }
        }
      } else {
        accountHydratedUidRef.current = user.uid;
        void saveUserAccountToFirestore(
          user.uid,
          user.displayName || '',
          user.email || '',
          currency,
          cartItems
        ).catch(() => {
          // non-blocking
        });
      }
    });

    return () => {
      unsubOrders();
      unsubReturns();
      unsubAccount();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isVerified, user?.uid, isAdmin]);

  useEffect(() => {
    if (!authReady || !isVerified || !user) return;
    if (accountHydratedUidRef.current !== user.uid) return;
    if (skipNextAccountWriteRef.current) {
      skipNextAccountWriteRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      void saveUserAccountToFirestore(
        user.uid,
        user.displayName || '',
        user.email || '',
        currency,
        cartItems
      ).catch(() => {
        // non-blocking
      });
    }, 450);

    return () => window.clearTimeout(timer);
  }, [authReady, isVerified, user, currency, cartItems]);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const [descRes, ordersRes] = await Promise.all([
          fetch('/api/ai/inventory-descriptions'),
          fetch('/api/orders'),
        ]);
        if (!cancelled && ordersRes.ok) {
          const ordersData = await ordersRes.json();
          if (Array.isArray(ordersData.orders) && ordersData.orders.length > 0) {
            setRecentOrders((prev) => {
              const map = new Map<string, TrackedOrder>();
              for (const o of ordersData.orders) map.set(o.trackingNumber, o);
              for (const o of prev) {
                if (!map.has(o.trackingNumber)) map.set(o.trackingNumber, o);
              }
              return Array.from(map.values());
            });
          }
        }
        if (!cancelled && descRes.ok) {
          const descData = await descRes.json();
          const existing = descData.descriptions || {};
          if (Object.keys(existing).length > 0) {
            setAiDescriptions(existing);
          } else if (!didAutoEnhance.current) {
            didAutoEnhance.current = true;
            await enhanceAllInventoryDescriptions();
          }
        }
      } catch {
        // Non-blocking initial load
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enhanceAllInventoryDescriptions = async () => {
    setIsEnhancingAll(true);
    try {
      const payload = PRODUCTS.map((p) => ({
        id: p.id,
        name: p.name,
        subtitle: p.subtitle,
        wearWindow: p.wearWindow,
        patchCountLabel: p.patchCountLabel,
        mainIngredient: p.industryAttributes[0]?.value || 'Medical-Grade Hydrocolloid',
      }));
      const res = await fetch('/api/ai/enhance-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products: payload }),
      });
      const data = await res.json();
      if (res.ok && data.descriptions) {
        setAiDescriptions((prev) => ({ ...prev, ...data.descriptions }));
        const flagshipCopy = data.descriptions[FLAGSHIP_PRODUCT.id] as ProductAIContent | undefined;
        if (isAdmin && user && flagshipCopy) {
          void saveCatalogAIToFirestore(user.uid, flagshipCopy).catch(() => {
            // non-blocking
          });
        }
      }
    } catch {
      // non-blocking
    } finally {
      setIsEnhancingAll(false);
    }
  };

  const upsertCartItem = (newItem: CartItem) => {
    setCartItems((prev) => {
      const existing = prev.find((it) => it.id === newItem.id);
      if (existing) {
        return prev.map((it) =>
          it.id === newItem.id ? { ...it, quantity: it.quantity + newItem.quantity } : it
        );
      }
      return [...prev, newItem];
    });
  };

  const handleAddProductToCart = (
    product: Product,
    sizeLabel: string,
    packCount: number,
    totalPatches: number
  ) => {
    const packLabel =
      packCount === 1
        ? `Single Bag (${totalPatches} patches · 15% Off · Free Shipping)`
        : `${packCount}-Bag BOGO (${totalPatches} patches · BOGO + 15% Off · Free Shipping)`;
    upsertCartItem({
      id: `prod-${product.id}-${sizeLabel}-${packCount}`,
      kind: 'product',
      productId: product.id,
      name: product.name,
      variantLabel: `${sizeLabel} · ${packLabel}`,
      packCount,
      unitBasePriceUSD: product.basePriceUSD,
      quantity: 1,
      image: product.primaryImage,
    });
  };

  const handleAddBundleToCart = (
    bundle: BundleDeal,
    chosenSizesSummary: string,
    totalPatches: number
  ) => {
    const promoLabel =
      bundle.packCount === 1
        ? '15% Off · Free Shipping'
        : 'BOGO + 15% Off · Free Shipping';
    upsertCartItem({
      id: `bundle-${bundle.id}-${chosenSizesSummary}`,
      kind: 'bundle',
      bundleId: bundle.id,
      name: bundle.name,
      variantLabel: `${chosenSizesSummary} (${totalPatches} patches · ${promoLabel})`,
      packCount: bundle.packCount,
      unitBasePriceUSD: UNIT_PACK_PRICE_USD,
      quantity: 1,
      image: bundle.image,
    });
  };

  const handleCheckoutProductNow = (
    product: Product,
    sizeLabel: string,
    packCount: number,
    totalPatches: number
  ) => {
    handleAddProductToCart(product, sizeLabel, packCount, totalPatches);
    setReceiptOrder(null);
    setCartOpen(false);
    setCheckoutModalOpen(true);
  };

  const handleCheckoutBundleNow = (
    bundle: BundleDeal,
    chosenSizesSummary: string,
    totalPatches: number
  ) => {
    handleAddBundleToCart(bundle, chosenSizesSummary, totalPatches);
    setReceiptOrder(null);
    setCartOpen(false);
    setCheckoutModalOpen(true);
  };

  const handleUpdateCartQuantity = (id: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((it) => (it.id === id ? { ...it, quantity: it.quantity + delta } : it))
        .filter((it) => it.quantity > 0)
    );
  };

  const handleRemoveCartItem = (id: string) => {
    setCartItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleOrderComplete = (order: TrackedOrder) => {
    setCartItems([]);
    setRecentOrders((prev) => {
      const filtered = prev.filter((o) => o.trackingNumber !== order.trackingNumber);
      return [order, ...filtered];
    });
    if (user && isVerified) {
      void saveOrderToFirestore(user.uid, order).catch(() => {
        // non-blocking
      });
    }
  };

  const handleDirectExpressOrderComplete = (order: TrackedOrder) => {
    handleOrderComplete(order);
    setCartOpen(false);
    setReceiptOrder(order);
    setCheckoutModalOpen(true);
  };

  const navigateHome = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const userNavbarLabel = user?.displayName
    ? user.displayName.split(' ')[0]
    : user?.email
    ? user.email.split('@')[0]
    : null;

  const totalBagCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FCF9] text-[#0E3B2B]">
      {showPromoBar && <TopPromoBar onDismiss={() => setShowPromoBar(false)} />}

      <Navbar
        currency={currency}
        cartItemCount={totalBagCount}
        userLabel={userNavbarLabel}
        onChangeCurrency={setCurrency}
        onNavigateHome={navigateHome}
        onOpenVault={() => setVaultOpen(true)}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        <HeroSection
          product={FLAGSHIP_PRODUCT}
          currency={currency}
          onAddToCart={handleAddProductToCart}
          onCheckoutNow={handleCheckoutProductNow}
          onOrderComplete={handleDirectExpressOrderComplete}
        />

        <ShopCatalog
          product={FLAGSHIP_PRODUCT}
          currency={currency}
          aiContent={aiDescriptions[FLAGSHIP_PRODUCT.id]}
          isEnhancingAI={isEnhancingAll}
          onRefreshAI={enhanceAllInventoryDescriptions}
          onAddToCart={handleAddProductToCart}
        />

        <BundlesSection
          bundles={BUNDLES}
          currency={currency}
          onAddBundle={handleAddBundleToCart}
          onCheckoutBundle={handleCheckoutBundleNow}
        />

        <BeforeAfterSection />

        <ReviewsSection />

        <ReturnPolicySection />
      </main>

      <Footer />

      <CartCheckoutDrawer
        isOpen={cartOpen}
        items={cartItems}
        currency={currency}
        onChangeCurrency={setCurrency}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClose={() => setCartOpen(false)}
        onOpenCheckoutModal={() => {
          setReceiptOrder(null);
          setCartOpen(false);
          setCheckoutModalOpen(true);
        }}
        onOrderComplete={handleOrderComplete}
      />

      <CheckoutModal
        isOpen={checkoutModalOpen}
        items={cartItems}
        currency={currency}
        initialReceiptOrder={receiptOrder}
        onChangeCurrency={setCurrency}
        onClose={() => {
          setCheckoutModalOpen(false);
          setReceiptOrder(null);
        }}
        onOrderComplete={handleOrderComplete}
      />

      <DataPhotoVaultModal
        isOpen={vaultOpen}
        onClose={() => setVaultOpen(false)}
        savedPhotos={savedPhotos}
        orders={recentOrders}
        returns={savedReturns}
        cartItems={cartItems}
        currency={currency}
        aiDescriptions={aiDescriptions}
      />
    </div>
  );
}
