export const slots = ['tops', 'hats', 'shoes', 'glasses', 'weapons'] as const;
export type Slot = typeof slots[number];

function piece<const Id extends string, S extends Slot>(id: Id, slot: S, cost: number, ru: string, kk: string, en: string) {
  return { id, slot, cost, ru, kk, en };
}

export const defaultWeapon = 'sugar';
const weapons = [
  piece(defaultWeapon, 'weapons', 0, 'Сахарный меч', 'Қант семсері', 'Sugar sword'),
  piece('rapier', 'weapons', 45, 'Мятная шпага', 'Жалбыз шпагасы', 'Mint rapier'),
  piece('axe', 'weapons', 120, 'Топорик «Вишня»', 'Шие балтасы', 'Cherry axe'),
  piece('mallet', 'weapons', 280, 'Зефирный молот', 'Зефир балғасы', 'Marshmallow mallet'),
  piece('saber', 'weapons', 550, 'Лимонная сабля', 'Лимон қылышы', 'Lemon saber'),
  piece('trident', 'weapons', 950, 'Трезубец «Черника»', 'Қаражидек үштісі', 'Blueberry trident'),
  piece('lollipop', 'weapons', 1600, 'Булава «Леденец»', 'Кәмпит шоқпары', 'Lollipop mace'),
];
export type WeaponId = typeof weapons[number]['id'];

/** Old saves, unequipped slots and unknown opponent gear all use the free sword. */
export function weaponFor(id: unknown): WeaponId {
  return weapons.find(item => item.id === id)?.id ?? defaultWeapon;
}

// Stable inventory ids. Translations, artwork and prices may change independently.
export const collection = [
  piece('hoodie', 'tops', 50, 'Худи «Мёд»', 'Бал худиі', 'Honey hoodie'),
  piece('shirt', 'tops', 120, 'Рубашка', 'Жейде', 'Check shirt'),
  piece('knit', 'tops', 360, 'Свитер', 'Свитер', 'Cable knit'),
  piece('varsity', 'tops', 900, 'Бомбер', 'Бомбер', 'Varsity jacket'),
  piece('puffer', 'tops', 2400, 'Пуховик', 'Мамық күрте', 'Puffer'),
  piece('beanie', 'hats', 30, 'Бини', 'Тоқыма бас киім', 'Beanie'),
  piece('cap', 'hats', 100, 'Кепка', 'Кепка', 'Ball cap'),
  piece('bucket', 'hats', 280, 'Панама', 'Панама', 'Bucket hat'),
  piece('beret', 'hats', 750, 'Берет', 'Берет', 'Beret'),
  piece('crown', 'hats', 2000, 'Корона', 'Тәж', 'Crown'),
  piece('court', 'shoes', 60, 'Корт', 'Корт', 'Court'),
  piece('dash', 'shoes', 180, 'Спринт', 'Спринт', 'Dash'),
  piece('summit', 'shoes', 540, 'Вершина', 'Шың', 'Summit'),
  piece('orbit', 'shoes', 1300, 'Орбита', 'Орбита', 'Orbit'),
  piece('comet', 'shoes', 3600, 'Комета', 'Комета', 'Comet'),
  piece('round', 'glasses', 25, 'Круглые', 'Дөңгелек', 'Round'),
  piece('sun', 'glasses', 90, 'Солнечные', 'Күннен қорғайтын', 'Shades'),
  piece('hearts', 'glasses', 240, 'Сердечки', 'Жүрек', 'Hearts'),
  piece('pilot', 'glasses', 640, 'Авиаторы', 'Авиатор', 'Aviators'),
  piece('visor', 'glasses', 1650, 'Визор', 'Визор', 'Visor'),
  ...weapons,
];

export type Piece = typeof collection[number];
export type ItemId = Piece['id'];
export type Outfit = Partial<Record<Slot, ItemId>>;
export interface Wardrobe {
  coins: number;
  owned: ItemId[];
  outfit: Outfit;
}

export const ownsItem = (owned: ItemId[], id: ItemId) => id === defaultWeapon || owned.includes(id);

/** Previewing is free. Only an explicit purchase can add an item and spend stars. */
export function changeOutfit(s: Wardrobe, id: ItemId, action: 'buy' | 'wear' | 'remove'): Wardrobe | null {
  const item = collection.find(i => i.id === id);
  if (!item) return null;
  const has = ownsItem(s.owned, id);
  const outfit = { ...s.outfit };
  if (action === 'buy') {
    if (has || s.coins < item.cost) return null;
    outfit[item.slot] = id;
    return { coins: s.coins - item.cost, owned: [...s.owned, id], outfit };
  }
  if (!has) return null;
  if (action === 'remove' || id === defaultWeapon) {
    if (action === 'remove' && outfit[item.slot] !== id) return null;
    delete outfit[item.slot];
  } else {
    outfit[item.slot] = id;
  }
  return { coins: s.coins, owned: s.owned, outfit };
}

export const starPacks = [100, 550, 1200, 2600, 7000, 18000].map(amount => ({
  id: `kz.aiqyn.app.stars.${amount}`, amount,
}));

export interface StarReceipt {
  productId: string;
  purchaseState: string;
  transactionId?: string | null;
  purchaseToken?: string | null;
  store: string;
  quantity: number;
}

/** Only completed consumables are deliverable. A replay still needs finishing, but earns zero. */
export function starDelivery(purchase: StarReceipt, delivered: string[]) {
  if (purchase.store !== 'apple' && purchase.store !== 'google') return null;
  const pack = starPacks.find(p => p.id === purchase.productId);
  const transaction = purchase.store === 'google' ? purchase.purchaseToken : purchase.transactionId;
  if (!pack || !transaction || purchase.purchaseState !== 'purchased' ||
      !Number.isSafeInteger(purchase.quantity) || purchase.quantity < 1 || !Number.isSafeInteger(pack.amount * purchase.quantity)) return null;
  const id = purchase.store + ':' + transaction;
  return { id, amount: delivered.includes(id) ? 0 : pack.amount * purchase.quantity };
}
