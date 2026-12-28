import { expect, test } from '@playwright/test';
import { allCents, CartPage, cents, InventoryPage, OverviewPage } from './pages';

// These tests start logged in, using the session saved by login.setup.ts.
// Each test has its own browser context, so each starts with an empty cart.

const PRODUCTS = ['Sauce Labs Backpack', 'Sauce Labs Bike Light'];

test('checkout with two products', async ({ page }) => {
  const inventory = new InventoryPage(page);
  await inventory.open();
  for (const product of PRODUCTS) await inventory.addToCart(product);
  await expect(inventory.cartBadge).toHaveText('2');

  await inventory.openCart();
  const cart = new CartPage(page);
  await expect(cart.itemNames).toHaveText(PRODUCTS);

  await cart.checkout();
  const overview = new OverviewPage(page);
  await expect(overview.itemNames).toHaveText(PRODUCTS);

  await overview.finish();
  await expect(page).toHaveURL(/\/checkout-complete\.html$/);
  await expect(overview.confirmation).toHaveText('Thank you for your order!');
});

test('overview total is item total plus tax', async ({ page }) => {
  const inventory = new InventoryPage(page);
  await inventory.open();
  for (const product of PRODUCTS) await inventory.addToCart(product);
  await inventory.openCart();
  await new CartPage(page).checkout();

  const overview = new OverviewPage(page);
  const itemTotal = await cents(overview.itemTotal);
  const tax = await cents(overview.tax);
  const total = await cents(overview.total);
  const sumOfItems = (await allCents(overview.itemPrices)).reduce((sum, price) => sum + price, 0);

  expect(sumOfItems, 'item prices should add up to the item total shown (in cents)').toBe(itemTotal);
  expect(itemTotal + tax, 'item total + tax should equal the total shown (in cents)').toBe(total);
});

test('sort by price, low to high', async ({ page }) => {
  const inventory = new InventoryPage(page);
  await inventory.open();
  await expect(inventory.prices).toHaveCount(6);
  const before = await allCents(inventory.prices);
  const sorted = [...before].sort((a, b) => a - b);
  expect(before, 'products must not start in price order, or this test proves nothing').not.toEqual(sorted);

  await inventory.sortByPriceLowToHigh();
  await expect(inventory.prices).toHaveText(sorted.map((price) => `$${(price / 100).toFixed(2)}`));
});
