import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { collection, slots, changeOutfit, starDelivery, starPacks, defaultWeapon, ownsItem, weaponFor } from '../src/lib/wardrobe.ts';
import { dressLayers, pieces, thumbnail } from '../src/components/izyumchik/wardrobeArt.ts';
import { Resvg } from '@resvg/resvg-js';

const empty = { coins: 50, owned: [], outfit: {} };
const order = { store: 'apple', productId: starPacks[0].id, transactionId: 'test-1', quantity: 1, purchaseState: 'purchased' };

test('each item has a distinct illustration, name and price and all previews render', () => {
  assert.equal(new Set(collection.map(item => item.id)).size, 27);
  for (const slot of slots) {
    const items = collection.filter(item => item.slot === slot);
    assert.equal(items.length, slot === 'weapons' ? 7 : 5);
    assert.equal(new Set(items.map(item => thumbnail(item.id))).size, items.length);
    for (const item of items) {
      assert.ok(item.ru && item.kk && item.en);
      assert.ok(item.id === defaultWeapon ? item.cost === 0 : item.cost > 0);
      assert.deepEqual(dressLayers({ [slot]: item.id }), pieces[item.id]);
      const xml = thumbnail(item.id).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
      assert.ok(new Resvg(xml, { font: { loadSystemFonts: false } }).render().pixels.some(x => x > 0));
    }
  }
});

test('a free sword is always available and each weapon purchase survives reload alongside clothes', () => {
  assert.equal(weaponFor(empty.outfit.weapons), 'sugar');
  assert.equal(weaponFor('invalid'), 'sugar');
  assert.equal(weaponFor('hoodie'), 'sugar');
  assert.ok(ownsItem(empty.owned, defaultWeapon));
  assert.equal(changeOutfit(empty, defaultWeapon, 'buy'), null);
  const start = changeOutfit(empty, 'hoodie', 'buy');
  for (const item of collection.filter(i => i.slot === 'weapons' && i.cost)) {
    assert.equal(changeOutfit(start, item.id, 'buy'), null);
    assert.equal(changeOutfit(start, item.id, 'wear'), null);
    const bought = changeOutfit({ ...start, coins: item.cost }, item.id, 'buy');
    assert.equal(bought.coins, 0);
    assert.equal(changeOutfit({ ...bought, coins: item.cost }, item.id, 'buy'), null);
    assert.equal(weaponFor(bought.outfit.weapons), item.id);
    assert.equal(dressLayers(bought.outfit).wave, pieces.hoodie.wave);
    assert.equal(dressLayers(bought.outfit).weapon, pieces[item.id].weapon);
    const reset = changeOutfit(JSON.parse(JSON.stringify(bought)), defaultWeapon, 'wear');
    assert.deepEqual(reset.outfit, { tops: 'hoodie' });
    assert.deepEqual(changeOutfit(reset, item.id, 'wear'), bought);
    assert.deepEqual(changeOutfit(bought, item.id, 'remove'), reset);
  }
});

test('a first purchase may use the exact balance, but neither retries nor an overdraft can spend it again', () => {
  assert.equal(changeOutfit(empty, 'puffer', 'buy'), null);
  assert.equal(changeOutfit(empty, 'puffer', 'wear'), null);
  const s = changeOutfit(empty, 'hoodie', 'buy');
  assert.deepEqual(s, { coins: 0, owned: ['hoodie'], outfit: { tops: 'hoodie' } });
  assert.equal(changeOutfit({ ...s, coins: 500 }, 'hoodie', 'buy'), null);
  assert.equal(changeOutfit(s, 'fake', 'buy'), null);
  assert.equal(changeOutfit(s, 'cap', 'buy'), null);
  assert.equal(empty.coins, 50);
});

test('switching a hat never replaces any other slot, and owned items stay free after reload', () => {
  let s = { ...empty, coins: 1000 };
  for (const id of ['hoodie', 'round', 'dash', 'beanie', 'cap']) s = changeOutfit(s, id, 'buy');
  const previous = JSON.parse(JSON.stringify(s));
  assert.equal(changeOutfit(previous, 'beanie', 'remove'), null);
  const off = changeOutfit(previous, 'cap', 'remove');
  assert.deepEqual(off.outfit, { tops: 'hoodie', glasses: 'round', shoes: 'dash' });
  const on = changeOutfit(off, 'beanie', 'wear');
  assert.equal(on.coins, s.coins);
  assert.equal(on.owned.length, 5);
  assert.equal(on.outfit.hats, 'beanie');
  assert.equal(previous.outfit.hats, 'cap');
  assert.equal(Object.keys(dressLayers(on.outfit)).length, 7);
});

test('consumable ids match the six StoreKit test products', () => {
  const config = JSON.parse(readFileSync(new URL('./Stars.storekit', import.meta.url)));
  assert.deepEqual(config.products.filter(p => p.type === 'Consumable').map(p => p.productID), starPacks.map(p => p.id));
  assert.deepEqual(starPacks.map(p => p.amount), [100, 550, 1200, 2600, 7000, 18000]);
});

test('pending, unrecognized, unidentifiable and invalid purchases do not grant stars', () => {
  for (const invalid of [{purchaseState:'pending'}, {purchaseState:'unknown'}, {productId:'kz.aiqyn.app.premium.monthly'},
    {transactionId:null}, {quantity:0}, {quantity:-2}, {quantity:0.5}, {store:'google'}, {store:'unknown'}]) {
    assert.equal(starDelivery({ ...order, ...invalid }, []), null);
  }
});

test('replays cannot duplicate a credit, but a second purchase of the same pack works', () => {
  const initial = starDelivery(order, []);
  assert.equal(initial.amount, 100);
  const ledger = [initial.id];
  assert.equal(starDelivery(order, ledger).amount, 0);
  assert.equal(starDelivery({ ...order, transactionId: 'test-2' }, ledger).amount, 100);
  const android = { ...order, store:'google', purchaseToken:'test-1', quantity:2 };
  const grant = starDelivery(android, ledger);
  assert.equal(grant.amount, 200);
  assert.equal(starDelivery(android, [...ledger, grant.id]).amount, 0);
});
