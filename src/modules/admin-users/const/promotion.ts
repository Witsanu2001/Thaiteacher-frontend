import type { UserProfile } from "../../../config/services/users.service";
export function promotionOf(profile: UserProfile, _now: number) {
 const price = profile.monthlyPriceSatang || 9900;
 return {
  price: Number.isSafeInteger(price) && price > 0 ? `${(price/100).toLocaleString("th-TH", {maximumFractionDigits:2})} บาท/เดือน` : "ไม่ระบุราคา",
  trial: null,
 };
}
