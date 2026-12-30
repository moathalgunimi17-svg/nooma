import { describe, expect, it } from 'vitest';
import {
  asciiDigits, buildOrderMessage, parseAmount, priceRange, sizePrice, clampQty, lineKey, resolveLines, totals, validEmail, validPhone, whatsappOrderUrl,
} from '~/lib/order';
import { formatPrice, LRM, pluralSuffix, roundOmr } from '~/lib/format';
import { countLabel, dict } from '~/i18n/ui';
import { matches, normalize } from '~/lib/search';
import type { ClientProduct } from '~/data/types';

const catalog: ClientProduct[] = [
  {
    id: 'a', slug: 'a', name: { ar: 'بيجامة أ', en: 'Pajama A' }, price: 11.5, categoryId: 'girls',
    sizes: [{ id: '2y', label: { ar: 'سنتان', en: '2 yrs' } }, { id: '3y', label: { ar: '3 سنوات', en: '3 yrs' } }],
    colourways: [{ id: 'pink', name: { ar: 'وردي', en: 'Pink' }, swatch: '#f00', thumb: '/a.webp' }],
    sample: true, search: normalize('بيجامة أ Pajama A وردي pink'),
  },
  {
    id: 'b', slug: 'b', name: { ar: 'بيجامة ب', en: 'Pajama B' }, price: 0.1, categoryId: 'boys',
    sizes: [{ id: '4y', label: { ar: '4 سنوات', en: '4 yrs' } }],
    colourways: [{ id: 'blue', name: { ar: 'أزرق', en: 'Blue' }, swatch: '#00f', thumb: '/b.webp' }],
    sample: false, search: normalize('بيجامة ب Pajama B أزرق blue'),
  },
  {
    id: 'c', slug: 'c', name: { ar: 'بيجامة ج', en: 'Pajama C' }, price: null, categoryId: 'boys',
    sizes: [{ id: '4y', label: { ar: '4 سنوات', en: '4 yrs' } }],
    colourways: [{ id: 'blue', name: { ar: 'أزرق', en: 'Blue' }, swatch: '#00f', thumb: '/c.webp' }],
    sample: false, search: '',
  },
];

const strings = {
  greeting: 'Hello', size: 'Size', colour: 'Colour', qty: 'Qty', subtotal: 'Subtotal',
  priceTbc: 'price to confirm', shippingNote: 'Delivery: TBC', deliveryOman: 'Delivery inside Oman',
  deliveryAbroad: 'Delivery outside Oman: on WhatsApp', total: 'Total', giftNote: 'Gift note', sampleNote: '(sample)', closing: 'Thanks',
  customer: 'Delivery details', orderNo: 'Order no.', name: 'Name', phone: 'Phone', email: 'Email', area: 'Area', address: 'Address',
};
const who = { zone: '' as const, name: '', phone: '', email: '', area: '', address: '' };

describe('quantities', () => {
  it('clamps to 1..max and floors', () => {
    expect(clampQty(0, 10)).toBe(1);
    expect(clampQty(-3, 10)).toBe(1);
    expect(clampQty(2.7, 10)).toBe(2);
    expect(clampQty(99, 10)).toBe(10);
    expect(clampQty(Number.NaN, 10)).toBe(1);
  });
});

describe('resolveLines + totals', () => {
  it('uses catalogue prices, never stored ones, and multiplies without float drift', () => {
    const lines = resolveLines([{ productId: 'b', colourId: 'blue', sizeId: '4y', qty: 3 }], catalog, 'en', 10);
    expect(lines[0]!.lineTotal).toBe(0.3); // 0.1 * 3 would be 0.30000000000000004 without rounding
    expect(totals(lines)).toEqual({ count: 3, subtotal: 0.3, hasUnpriced: false });
  });

  it('drops lines whose product, size or colour no longer exists', () => {
    const lines = resolveLines(
      [
        { productId: 'a', colourId: 'pink', sizeId: '2y', qty: 1 },
        { productId: 'gone', colourId: 'pink', sizeId: '2y', qty: 1 },
        { productId: 'a', colourId: 'pink', sizeId: '8y', qty: 1 },
        { productId: 'a', colourId: 'green', sizeId: '2y', qty: 1 },
      ],
      catalog, 'ar', 10,
    );
    expect(lines.map((l) => l.key)).toEqual([lineKey({ productId: 'a', colourId: 'pink', sizeId: '2y' })]);
  });

  it('sums several lines and flags unpriced products', () => {
    const lines = resolveLines(
      [
        { productId: 'a', colourId: 'pink', sizeId: '2y', qty: 2 },
        { productId: 'a', colourId: 'pink', sizeId: '3y', qty: 1 },
        { productId: 'c', colourId: 'blue', sizeId: '4y', qty: 1 },
      ],
      catalog, 'en', 10,
    );
    const t = totals(lines);
    expect(t.count).toBe(4);
    expect(t.subtotal).toBe(34.5);
    expect(t.hasUnpriced).toBe(true);
  });

  it('clamps stored quantities above the per-line maximum', () => {
    const [l] = resolveLines([{ productId: 'a', colourId: 'pink', sizeId: '2y', qty: 50 }], catalog, 'en', 10);
    expect(l!.qty).toBe(10);
    expect(l!.lineTotal).toBe(115);
  });
});

describe('order message', () => {
  const lines = resolveLines([{ productId: 'a', colourId: 'pink', sizeId: '2y', qty: 2 }], catalog, 'en', 10);

  it('lists item, colour, size, quantity and subtotal', () => {
    const msg = buildOrderMessage(lines, 'en', strings);
    expect(msg).toContain('1. Pajama A');
    expect(msg).toContain('Colour: Pink · Size: 2 yrs · Qty: 2');
    expect(msg).toContain(`Subtotal: ${formatPrice(23, 'en')}`);
    expect(msg).toContain('Delivery: TBC');
    expect(msg).not.toContain('(sample)');
  });

  it('adds an optional gift note, trimmed and capped at 240 chars', () => {
    const msg = buildOrderMessage(lines, 'en', strings, { giftNote: `  ${'x'.repeat(300)}  ` });
    expect(msg).toContain(`Gift note: ${'x'.repeat(240)}`);
    expect(msg).not.toContain('x'.repeat(241));
  });

  it('adds the delivery details on single, capped lines and skips an empty address', () => {
    const msg = buildOrderMessage(lines, 'en', strings, {
      customer: { ...who, name: '  Sara\nAli ', phone: '٩٦١٠ ٢٨٨٢', email: 'sara@example.com', area: 'Muscat, Bawshar', address: '   ' },
    });
    expect(msg).toContain('Delivery details:\nName: Sara Ali\nPhone: 9610 2882\nEmail: sara@example.com\nArea: Muscat, Bawshar');
    expect(msg).not.toContain('Address:');
    const long = buildOrderMessage(lines, 'en', strings, { customer: { ...who, name: 'x', address: 'z'.repeat(300) } });
    expect(long).toContain(`Address: ${'z'.repeat(200)}`);
    expect(long).not.toContain('z'.repeat(201));
  });

  it('adds the fixed fee and the total inside Oman, and WhatsApp for abroad', () => {
    const oman = buildOrderMessage(lines, 'en', strings, { customer: { ...who, zone: 'oman' }, omanFee: 2 });
    expect(oman).toContain(`Delivery inside Oman: ${formatPrice(2, 'en')}
Total: ${formatPrice(25, 'en')}`);
    expect(oman).not.toContain('Delivery: TBC');
    const abroad = buildOrderMessage(lines, 'en', strings, { customer: { ...who, zone: 'abroad' }, omanFee: 2 });
    expect(abroad).toContain('Delivery outside Oman: on WhatsApp');
    expect(abroad).not.toContain('Total:');
    // No total while a price is still to be confirmed.
    const tbc = resolveLines([{ productId: 'c', colourId: 'blue', sizeId: '4y', qty: 1 }], catalog, 'en', 10);
    expect(buildOrderMessage(tbc, 'en', strings, { customer: { ...who, zone: 'oman' }, omanFee: 2 })).not.toContain('Total:');
  });

  it('leaves the details section out when nothing was typed', () => {
    expect(buildOrderMessage(lines, 'en', strings, { customer: who })).not.toContain('Delivery details');
  });

  it('accepts local or international phones in any digits, never adding a country code', () => {
    expect(validPhone('96102882')).toBe(true);
    expect(validPhone('+968 9610-2882')).toBe(true);
    expect(validPhone('٩٦١٠٢٨٨٢')).toBe(true);
    expect(validPhone('۹۶۱۰۲۸۸۲')).toBe(true);
    expect(validPhone('1234')).toBe(false);
    expect(validPhone('9610abcd')).toBe(false);
    expect(asciiDigits('٩٦١٠٢٨٨٢')).toBe('96102882');
    expect(validEmail('a@b.co')).toBe(true);
    expect(validEmail('a@b')).toBe(false);
  });

  it('puts the saved order number under the greeting', () => {
    expect(buildOrderMessage(lines, 'en', strings, { orderId: 1024 }).startsWith('Hello\nOrder no.: #1024\n')).toBe(true);
    expect(buildOrderMessage(lines, 'en', strings)).not.toContain('Order no.');
  });

  it('keeps the phone and order number left-to-right in the Arabic message only', () => {
    const customer = { ...who, name: 'سارة', phone: '+968 96102882', email: 'sara@example.com' };
    const ar = buildOrderMessage(lines, 'ar', strings, { orderId: 1024, customer });
    expect(ar).toContain(`: ${LRM}#1024`);
    expect(ar).toContain(`: ${LRM}+968 96102882`);
    expect(buildOrderMessage(lines, 'en', strings, { orderId: 1024, customer })).not.toContain(LRM);
  });

  it('marks sample orders', () => {
    expect(buildOrderMessage(lines, 'en', strings, { sample: true })).toContain('(sample)');
  });

  it('builds a wa.me link only from digits and encodes the text', () => {
    const url = whatsappOrderUrl('+968 9xx-123', 'Hi & bye');
    expect(url).toBe('https://wa.me/9689123?text=Hi%20%26%20bye');
  });
});

describe('prices per size', () => {
  const bySize: ClientProduct = {
    id: 'pj001', code: 'PJ001', slug: 'pj001', name: { ar: 'البنت الزرقاء', en: 'Blue Girl' }, price: 4.7,
    sizePrices: { '100': 4.7, '130': 5.7 }, categoryId: 'girls',
    sizes: [{ id: '100', label: { ar: '100', en: '100' } }, { id: '130', label: { ar: '130', en: '130' } }],
    colourways: [{ id: 'main', name: { ar: '', en: '' }, swatch: '#d0d5e6', thumb: '/s.webp' }],
    sample: false, search: '',
  };

  it("uses the chosen size's price for the line and the total", () => {
    expect(sizePrice(bySize, '130')).toBe(5.7);
    expect(priceRange(bySize)).toEqual({ min: 4.7, max: 5.7 });
    const lines = resolveLines(
      [{ productId: 'pj001', colourId: 'main', sizeId: '130', qty: 2 }, { productId: 'pj001', colourId: 'main', sizeId: '100', qty: 1 }],
      [bySize], 'en', 10,
    );
    expect(lines.map((l) => l.unitPrice)).toEqual([5.7, 4.7]);
    expect(totals(lines).subtotal).toBe(16.1);
  });

  it('names the product code and leaves out an empty colour in the message', () => {
    const lines = resolveLines([{ productId: 'pj001', colourId: 'main', sizeId: '130', qty: 1 }], [bySize], 'en', 10);
    const msg = buildOrderMessage(lines, 'en', strings);
    expect(msg).toContain('1. Blue Girl (PJ001)');
    expect(msg).toContain('   Size: 130 · Qty: 1');
    expect(msg).not.toContain('Colour');
  });
});

describe('typed amounts', () => {
  it('reads Western and Arabic digits with either decimal mark', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('  ')).toBeNull();
    expect(parseAmount('1.5')).toBe(1.5);
    expect(parseAmount('١٫٥٠٠')).toBe(1.5);
    expect(parseAmount('2,250')).toBe(2.25);
    expect(parseAmount('3')).toBe(3);
  });

  it('rejects anything that is not a plain amount', () => {
    for (const bad of ['-1', 'abc', '1.2345', '1.2.3', '1e3']) expect(parseAmount(bad)).toBeNaN();
  });
});

describe('formatting & search', () => {
  it('formats OMR with three decimals and Western digits in Arabic', () => {
    expect(formatPrice(12.5, 'en')).toMatch(/12\.500/);
    expect(formatPrice(12.5, 'ar')).toMatch(/12\.500/);
    expect(roundOmr(1.0005)).toBe(1.001);
  });

  it('matches Arabic regardless of hamza/taa marbuta forms, and English case', () => {
    expect(matches(catalog[1]!.search, 'ازرق')).toBe(true);
    expect(matches(catalog[0]!.search, 'بيجامه')).toBe(true);
    expect(matches(catalog[0]!.search, 'PINK')).toBe(true);
    expect(matches(catalog[0]!.search, 'blue')).toBe(false);
    expect(matches(catalog[0]!.search, '   ')).toBe(false);
  });
});

describe('Arabic text', () => {
  it('uses the right plural for every count', () => {
    expect([1, 2, 3, 10, 11, 16, 99, 100, 103].map((n) => pluralSuffix('ar', n))).toEqual(['1', '2', '', '', 'Many', 'Many', 'Many', 'Many', '']);
    expect([1, 2, 16].map((n) => pluralSuffix('en', n))).toEqual(['1', '', '']);
    expect([1, 2, 5, 16].map((n) => countLabel('ar', n))).toEqual(['منتج واحد', 'منتجان', '5 منتجات', '16 منتجًا']);
    expect([1, 2, 16].map((n) => countLabel('en', n))).toEqual(['1 product', '2 products', '16 products']);
  });

  it('never leaves an order number without its left-to-right mark', () => {
    for (const [key, text] of Object.entries(dict.ar)) expect(text.replaceAll(`${LRM}#{n}`, ''), key).not.toContain('#{n}');
  });
});
