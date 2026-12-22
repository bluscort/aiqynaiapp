import type { Purchase } from 'expo-iap';
import { starPacks } from './wardrobe';
import { Platform } from 'react-native';
import { useUserStore } from '@/store/userStore';

/**
 * AiqynAI Premium — monthly auto-renewable subscription through Apple In-App Purchase
 * (StoreKit 2 via expo-iap). Premium removes the daily limit on AI mentor questions.
 *
 * The product ID must match the subscription created in App Store Connect
 * (Subscriptions → your group → Product ID). Override with EXPO_PUBLIC_IAP_PRODUCT_ID.
 *
 * Entitlement is read from StoreKit on the device (Apple signs the transactions). There is
 * no server-side receipt validation yet, so the free-question limit is enforced in the app.
 */
export const PREMIUM_PRODUCT_ID = process.env.EXPO_PUBLIC_IAP_PRODUCT_ID?.trim() || 'kz.aiqyn.app.premium.monthly';

/** Free AI mentor questions per day without Premium. */
export const FREE_DAILY_QUESTIONS = 10;

/** Apple's standard licence agreement — linked from the paywall as the Terms of Use (guideline 3.1.2). */
export const TERMS_OF_USE_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

type IapModule = typeof import('expo-iap');

let iap: IapModule | null | undefined;

/** expo-iap is a native module: it does not exist in Expo Go, so load it lazily and tolerate its absence. */
function getIap(): IapModule | null {
  if (iap !== undefined) return iap;
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return (iap = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    iap = require('expo-iap') as IapModule;
  } catch {
    iap = null;
  }
  return iap;
}

export const isStoreAvailable = () => getIap() !== null;

export interface PremiumProduct {
  id: string;
  title: string;
  /** Localised price from the App Store, e.g. "3 500,00 ₸". */
  price: string;
}

let connected: Promise<boolean> | null = null;
let listeners: { remove: () => void }[] = [];

function setPremium(premium: boolean) {
  if (useUserStore.getState().premium !== premium) useUserStore.getState().setPremium(premium);
}

/** Re-reads the active subscription from StoreKit and updates the cached flag. */
export async function refreshPremium(): Promise<boolean> {
  const m = getIap();
  if (!m || !(await connect())) return useUserStore.getState().premium;
  try {
    const subs = await m.getActiveSubscriptions([PREMIUM_PRODUCT_ID]);
    const active = subs.some((s) => s.productId === PREMIUM_PRODUCT_ID && s.isActive);
    setPremium(active);
    return active;
  } catch {
    return useUserStore.getState().premium;
  }
}

function connect(): Promise<boolean> {
  const m = getIap();
  if (!m) return Promise.resolve(false);
  if (!connected) {
    connected = m
      .initConnection()
      .then(() => {
        listeners.forEach((l) => l.remove());
        listeners = [
          // Purchases (new, renewed, restored, approved Ask to Buy) arrive here, not from requestPurchase().
          m.purchaseUpdatedListener(async (purchase) => {
            if (purchase.productId !== PREMIUM_PRODUCT_ID) {
              void handleStars(m, purchase);
              return;
            }
            try {
              await m.finishTransaction({ purchase, isConsumable: false });
            } finally {
              void refreshPremium();
            }
          }),
        ];
        return true;
      })
      .catch(() => {
        connected = null;
        return false;
      });
  }
  return connected;
}

/** Call once at startup: connects to the store and syncs the Premium flag. */
export async function initSubscriptions(): Promise<void> {
  if (await connect()) {
    const m = getIap();
    if (m) void recoverStars(m);
    await refreshPremium();
  }
}

export async function loadPremiumProduct(): Promise<PremiumProduct | null> {
  const m = getIap();
  if (!m || !(await connect())) return null;
  try {
    const products = await m.fetchProducts({ skus: [PREMIUM_PRODUCT_ID], type: 'subs' });
    const p = (products ?? []).find((x) => x.id === PREMIUM_PRODUCT_ID);
    if (!p) return null;
    return { id: p.id, title: p.displayName || p.title || 'AiqynAI Premium', price: p.displayPrice };
  } catch {
    return null;
  }
}

export type PurchaseOutcome = 'purchased' | 'cancelled' | 'pending' | 'failed' | 'unavailable';

/** Last store error code, shown small on the paywall so a failed purchase can be diagnosed. */
export let lastStoreError = '';

/** Opens Apple's purchase sheet and resolves once StoreKit reports the result. */
export async function buyPremium(): Promise<PurchaseOutcome> {
  const m = getIap();
  lastStoreError = '';
  if (!m) {
    lastStoreError = 'no-storekit';
    return 'unavailable';
  }
  if (!(await connect())) {
    lastStoreError = 'init-connection';
    return 'unavailable';
  }
  // StoreKit 2 can only buy a product it has loaded in this session.
  try {
    const products = await m.fetchProducts({ skus: [PREMIUM_PRODUCT_ID], type: 'subs' });
    if (!(products ?? []).some((p) => p.id === PREMIUM_PRODUCT_ID)) {
      lastStoreError = 'product-not-found';
      return 'unavailable';
    }
  } catch (e) {
    lastStoreError = String((e as { code?: string })?.code ?? 'fetch-products');
    return 'unavailable';
  }
  return new Promise<PurchaseOutcome>((resolve) => {
    let done = false;
    const finish = (o: PurchaseOutcome) => {
      if (done) return;
      done = true;
      ok.remove();
      err.remove();
      resolve(o);
    };
    const ok = m.purchaseUpdatedListener((purchase) => {
      if (purchase.productId === PREMIUM_PRODUCT_ID) finish(purchase.purchaseState === 'pending' ? 'pending' : 'purchased');
    });
    const err = m.purchaseErrorListener((e) => {
      const code = String((e as { code?: string }).code ?? '').toLowerCase();
      if (!code.includes('cancel')) lastStoreError = code || 'purchase-error';
      finish(code.includes('cancel') ? 'cancelled' : 'failed');
    });
    m.requestPurchase({ request: { apple: { sku: PREMIUM_PRODUCT_ID }, google: { skus: [PREMIUM_PRODUCT_ID] } }, type: 'subs' }).catch(
      (e: unknown) => {
        const code = String((e as { code?: string })?.code ?? '').toLowerCase();
        if (!code.includes('cancel')) lastStoreError = code || 'request-purchase';
        finish(code.includes('cancel') ? 'cancelled' : 'failed');
      },
    );
  });
}

/** "Restore Purchases" — required by App Review for subscriptions. */
export async function restorePremium(): Promise<boolean> {
  const m = getIap();
  if (!m || !(await connect())) return false;
  try {
    await m.restorePurchases();
  } catch {
    // Fall through to a fresh entitlement check either way.
  }
  return refreshPremium();
}

/** Apple's own "Manage subscription" screen (cancel / change plan). */
export async function manageSubscription(): Promise<void> {
  const m = getIap();
  if (!m || !(await connect())) return;
  try {
    await m.deepLinkToSubscriptions({});
  } catch {
    // Not fatal: users can also manage it in Settings → Apple ID → Subscriptions.
  }
}

// ── Daily question allowance ────────────────────────────────────────────

/** Questions left today for a free user (Infinity with Premium). */
export function questionsLeft(today: string): number {
  const s = useUserStore.getState();
  if (s.premium) return Infinity;
  const used = s.aiUsage.date === today ? s.aiUsage.count : 0;
  return Math.max(0, FREE_DAILY_QUESTIONS - used);
}

// Consumable products share the connection and startup listener with Premium.
// Only the store may supply a price. Missing products stay disabled in the shop.
export async function loadStarPrices(): Promise<Record<string, string>> {
  const m = getIap();
  if (!m || !(await connect())) return {};
  try {
    const products = await m.fetchProducts({ type: 'in-app', skus: starPacks.map(p => p.id) });
    return Object.fromEntries((products ?? []).filter(p => p.displayPrice).map(p => [p.id, p.displayPrice]));
  } catch {
    return {};
  }
}

let awaitingStars: { id: string; finish: (result: PurchaseOutcome) => void } | undefined;
const processing = new Set<string>();

async function handleStars(m: IapModule, purchase: Purchase) {
  if (!starPacks.some(pack => pack.id === purchase.productId)) return;
  const notify = (result: PurchaseOutcome) => {
    if (awaitingStars?.id === purchase.productId) awaitingStars.finish(result);
  };
  if (purchase.purchaseState !== 'purchased') {
    notify(purchase.purchaseState === 'pending' ? 'pending' : 'failed');
    return;
  }
  const key = purchase.store === 'apple' ? purchase.transactionId : purchase.purchaseToken;
  if (!key) return notify('failed');
  if (processing.has(key)) return;
  processing.add(key);
  const grant = async (order: Purchase) => {
    const credited = await useUserStore.getState().deliverStars(order);
    if (credited === null) throw new Error('Unrecognized star order');
  };
  try {
    if (purchase.store === 'apple') {
      const check = m.confirmOnDeviceIOS({ grant });
      const result = await check(purchase, { isConsumable: true });
      if (result.status !== 'entitled') return notify('failed');
    } else if (purchase.store === 'google') {
      const owned = await m.getAvailablePurchases();
      const order = owned.find(p => p.productId === purchase.productId && p.purchaseToken === key);
      if (!order) return notify('failed');
      await grant(order);
    } else return notify('failed');
    notify('purchased');
    await m.finishTransaction({ purchase, isConsumable: true });
  } catch {
    // Unfinished transactions are retried at startup. The persisted receipt prevents double credit.
    notify('pending');
  } finally {
    processing.delete(key);
  }
}

async function recoverStars(m: IapModule) {
  try {
    const orders = Platform.OS === 'ios' ? await m.getPendingTransactionsIOS() : await m.getAvailablePurchases();
    for (const purchase of orders) await handleStars(m, purchase);
  } catch {
    // The purchase listener will also receive updates when connectivity returns.
  }
}

export async function buyStars(id: string): Promise<PurchaseOutcome> {
  const m = getIap();
  if (!m || !starPacks.some(p => p.id === id) || !(await connect())) return 'unavailable';
  if (awaitingStars) return 'pending';
  return new Promise(resolve => {
    const finish = (outcome: PurchaseOutcome) => {
      if (awaitingStars?.finish !== finish) return;
      awaitingStars = undefined;
      clearTimeout(timer);
      errors.remove();
      resolve(outcome);
    };
    const fail = (e: { code?: string }) => {
      const code = String(e?.code).toLowerCase();
      finish(code.includes('cancel') ? 'cancelled' : code.includes('deferred') || code.includes('pending') ? 'pending' : 'failed');
    };
    const errors = m.purchaseErrorListener(e => {
      if (!e.productId || e.productId === id) fail(e);
    });
    // Closing the sheet or a long Ask to Buy delay must never lock the shop.
    const timer = setTimeout(() => finish('pending'), 90000);
    awaitingStars = { id, finish };
    m.requestPurchase({ type: 'in-app', request: { apple: { sku: id, quantity: 1 }, google: { skus: [id] } } })
      .then(result => {
        // Some releases also return the order directly, alongside the async event.
        for (const purchase of Array.isArray(result) ? result : result ? [result] : []) {
          if (awaitingStars?.finish === finish && purchase.productId === id) void handleStars(m, purchase);
        }
      }).catch(fail);
  });
}
