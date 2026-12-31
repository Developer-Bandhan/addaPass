import { activeMinBill, type Shop } from './shop.model';

/** What customers may see. Fields are listed one by one so qrSecret can never slip in. */
export const toPublicShopDto = (shop: Shop) => ({
  id: shop.id,
  name: shop.name,
  logoUrl: shop.logoUrl,
  rewardText: shop.rewardText,
  rewardImageUrl: shop.rewardImageUrl,
  visitsRequired: shop.visitsRequired,
  extraRewards: shop.extraRewards,
  rewardDays: shop.rewardDays,
  minBill: activeMinBill(shop),
  phone: shop.phone,
  mapsUrl: shop.mapsUrl,
  socialLinks: shop.socialLinks,
  visitMode: shop.visitMode,
});
