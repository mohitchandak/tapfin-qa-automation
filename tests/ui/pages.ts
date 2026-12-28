// Page objects for Sauce Demo. They hold locators and actions; assertions stay in the tests.
import type { Locator, Page } from '@playwright/test';

/** Reads an amount such as "Tax: $3.20" as whole cents, which avoids decimal rounding errors. */
export async function cents(locator: Locator): Promise<number> {
  const text = await locator.innerText();
  return Math.round(Number(text.split('$')[1]) * 100);
}

/** Reads the amount of every matching element, in page order. */
export async function allCents(locator: Locator): Promise<number[]> {
  return Promise.all((await locator.all()).map(cents));
}

export class LoginPage {
  readonly error: Locator;

  constructor(private readonly page: Page) {
    this.error = page.getByTestId('error');
  }

  async open() {
    await this.page.goto('/');
  }

  async login(username: string, password = 'secret_sauce') {
    await this.page.getByTestId('username').fill(username);
    await this.page.getByTestId('password').fill(password);
    await this.submit();
  }

  async submit() {
    await this.page.getByTestId('login-button').click();
  }
}

export class InventoryPage {
  readonly title: Locator;
  readonly cartBadge: Locator;
  readonly prices: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByTestId('title');
    this.cartBadge = page.getByTestId('shopping-cart-badge');
    this.prices = page.getByTestId('inventory-item-price');
  }

  async open() {
    await this.page.goto('/inventory.html');
  }

  async addToCart(productName: string) {
    const slug = productName.toLowerCase().replaceAll(' ', '-');
    await this.page.getByTestId(`add-to-cart-${slug}`).click();
  }

  async sortByPriceLowToHigh() {
    await this.page.getByTestId('product-sort-container').selectOption('lohi');
  }

  async openCart() {
    await this.page.getByTestId('shopping-cart-link').click();
  }
}

export class CartPage {
  readonly itemNames: Locator;

  constructor(private readonly page: Page) {
    this.itemNames = page.getByTestId('inventory-item-name');
  }

  async checkout(first = 'QA', last = 'Tester', postalCode = '10001') {
    await this.page.getByTestId('checkout').click();
    await this.page.getByTestId('firstName').fill(first);
    await this.page.getByTestId('lastName').fill(last);
    await this.page.getByTestId('postalCode').fill(postalCode);
    await this.page.getByTestId('continue').click();
  }
}

export class OverviewPage {
  readonly itemNames: Locator;
  readonly itemPrices: Locator;
  readonly itemTotal: Locator;
  readonly tax: Locator;
  readonly total: Locator;
  readonly confirmation: Locator;

  constructor(private readonly page: Page) {
    this.itemNames = page.getByTestId('inventory-item-name');
    this.itemPrices = page.getByTestId('inventory-item-price');
    this.itemTotal = page.getByTestId('subtotal-label');
    this.tax = page.getByTestId('tax-label');
    this.total = page.getByTestId('total-label');
    this.confirmation = page.getByTestId('complete-header');
  }

  async finish() {
    await this.page.getByTestId('finish').click();
  }
}
