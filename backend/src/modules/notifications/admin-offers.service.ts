import { AppError } from '../../utils/app-error';
import { logAction } from '../billing/admin-billing.service';
import { Shop } from '../shops/shop.model';
import { getOfferSettings, getQuota, MONTH_DAYS } from './offer.service';
import { OfferSettings } from './offer-settings.model';

export interface LimitsInput {
  perMonth: number;
  perDay: number;
  unlimited: boolean;
}

export interface ShopOffersInput {
  /** Null: the limits for all shops. */
  perMonth: number | null;
  perDay: number | null;
  extra: number;
  stopped: boolean;
  unlimited: boolean;
}

async function findShop(shopId: string): Promise<Shop> {
  const shop = await Shop.findByPk(shopId);
  if (!shop) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');
  return shop;
}

const limitsText = ({ perMonth, perDay, unlimited }: LimitsInput) =>
  unlimited ? 'no limit' : `${perMonth} offers in ${MONTH_DAYS} days, ${perDay} a day`;

export async function saveOfferSettings(input: LimitsInput): Promise<void> {
  await OfferSettings.update(input, { where: { id: 1 } });
  await logAction(null, `Changed the offer limits for all shops: ${limitsText(input)}`);
}

/** The shop's limits, its own settings, and the limits for all shops. */
export async function getShopOffers(shopId: string) {
  const shop = await findShop(shopId);
  return {
    quota: await getQuota(shop),
    own: {
      perMonth: shop.offersPerMonth,
      perDay: shop.offersPerDay,
      extra: shop.extraOffers,
      stopped: shop.offersStopped,
      unlimited: shop.offersUnlimited,
    },
    defaults: await getOfferSettings(),
  };
}

export async function saveShopOffers(shopId: string, input: ShopOffersInput): Promise<void> {
  const shop = await findShop(shopId);
  const changes: string[] = [];
  if (input.stopped !== shop.offersStopped) {
    changes.push(input.stopped ? 'stopped its offers' : 'turned its offers on again');
  }
  if (input.perMonth !== shop.offersPerMonth || input.perDay !== shop.offersPerDay) {
    changes.push(
      input.perMonth === null && input.perDay === null
        ? 'set its offer limits back to the ones for all shops'
        : `set its offer limits: ${input.perMonth ?? 'usual'} in ${MONTH_DAYS} days, ${input.perDay ?? 'usual'} a day`,
    );
  }
  if (input.unlimited !== shop.offersUnlimited) {
    changes.push(input.unlimited ? 'turned its limits off' : 'turned its limits on again');
  }
  if (input.extra !== shop.extraOffers) changes.push(`set its extra offers to ${input.extra}`);
  await shop.update({
    offersPerMonth: input.perMonth,
    offersPerDay: input.perDay,
    extraOffers: input.extra,
    offersStopped: input.stopped,
    offersUnlimited: input.unlimited,
  });
  if (changes.length > 0) await logAction(shopId, `Offers: ${changes.join(', ')}`);
}
