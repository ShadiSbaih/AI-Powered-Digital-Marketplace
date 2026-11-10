import { randomBytes } from 'node:crypto';

const DECLINED_CARD = '4000000000000002';

/**
 * Demo card processor, used only when the server has no Stripe key.
 * Free orders always succeed. Paid orders need a 12+ digit number; the Stripe
 * test number 4000 0000 0000 0002 is declined so the failure path can be tried.
 * No card data is stored or sent anywhere - only the last four digits are returned.
 */
export async function charge({ amountCents, card }) {
  if (amountCents === 0) return { status: 'succeeded', reference: `free_${randomBytes(6).toString('hex')}`, last4: null };

  const number = String(card?.number ?? '').replace(/\D/g, '');
  if (number.length < 12) return { status: 'failed', reason: 'Enter a full card number.' };
  if (number === DECLINED_CARD) return { status: 'failed', reason: 'The card was declined. Try another card.' };

  return { status: 'succeeded', reference: `demo_${randomBytes(8).toString('hex')}`, last4: number.slice(-4) };
}
