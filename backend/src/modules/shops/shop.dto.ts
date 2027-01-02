import { commonVisitMode, openBranches } from '../branches/branch.service';
import { activeMinBill, type Shop } from './shop.model';

/** What customers may see. Fields are listed one by one so qrSecret can never slip in. */
export async function toPublicShopDto(shop: Shop) {
  const open = await openBranches(shop);
  const visitMode = commonVisitMode(shop, open);
  return {
  id: shop.id,
  name: shop.name,
  logoUrl: shop.logoUrl,
  rewardText: shop.rewardText,
  rewardImageUrl: shop.rewardImageUrl,
  visitsRequired: shop.visitsRequired,
  extraRewards: shop.extraRewards,
  rewardDays: shop.rewardDays,
  minBill: activeMinBill(shop, visitMode),
  phone: shop.phone,
  mapsUrl: shop.mapsUrl,
  socialLinks: shop.socialLinks,
  /** 'both': some branches use the printed QR, and some the changing one. */
  visitMode,
  /** More than one is open, so a free item without a scan needs the customer's location. */
  hasBranches: open.length > 1,
  };
}
