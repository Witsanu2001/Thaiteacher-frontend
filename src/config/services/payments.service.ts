import axios from "axios";
import type { User } from "firebase/auth";
import type { UserProfile } from "./users.service";
const API_URL = import.meta.env.VITE_API_URL ?? "";
export type BillingPackage = "monthly" | "annual_ai";
export interface PaymentRequest {
  packageId?: BillingPackage;
  durationMonths?: number;
  analysis?: SlipAnalysis;
  id: string;
  status: "pending" | "approved" | "rejected";
  amount: number;
  slipPath: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNote?: string;
  activatedUntil?: string;
}

export interface SlipAnalysis {
  isSlip: boolean;
  amountSatang: number | null;
  currency: string;
  receiver: string;
  transferredAt: string;
  reference: string;
  notes: string;
  amountMatches: boolean;
  analyzedAt: string;
  model: string;
}

export const analyzePaymentSlip = (user: User, payment: AdminPayment) =>
  request<SlipAnalysis>(user, "POST",
    `/admin/${encodeURIComponent(payment.uid)}/${encodeURIComponent(payment.id)}/analyze`);

export interface AdminPayment extends PaymentRequest {
  uid: string;
  displayName: string;
  email: string;
  schoolName: string;
}
async function request<T>(
  user: User,
  method: "GET" | "POST",
  path: string,
  data?: unknown,
  fresh = false,
) {
  const response = await axios.request<T>({
    method,
    url: `${API_URL}/api/v1/payments${path}`,
    data,
    timeout: path.endsWith("/analyze") ? 60000 : 30000,
    thaiTeacherFresh: fresh,
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  return response.data;
}
export const getPaymentRequests = (user: User, fresh = false) =>
  request<PaymentRequest[]>(user, "GET", "", undefined, fresh);
export const createPaymentRequest = (
  user: User,
  payment: Pick<PaymentRequest, "id" | "amount" | "slipPath" | "packageId">,
) => request<PaymentRequest>(user, "POST", "", payment);
export const getAdminPayments = (user: User, fresh = false) =>
  request<AdminPayment[]>(user, "GET", "/admin", undefined, fresh);
export const reviewPayment = (
  user: User,
  payment: AdminPayment,
  decision: "approved" | "rejected",
  reason: string,
) =>
  request<{ payment: PaymentRequest; profile: UserProfile }>(
    user,
    "POST",
    `/admin/${encodeURIComponent(payment.uid)}/${encodeURIComponent(payment.id)}/review`,
    { decision, reason },
  );
export async function getAdminPaymentSlip(user: User, payment: Pick<AdminPayment, "uid" | "id">) {
  const response = await axios.get<Blob>(
    `${API_URL}/api/v1/payments/admin/${encodeURIComponent(payment.uid)}/${encodeURIComponent(payment.id)}/slip`,
    {
      responseType: "blob",
      timeout: 25000,
      headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    },
  );
  return response.data;
}

export interface PaymentQuote { annualAIPriceSatang?: number; amountSatang: number; monthlyPriceSatang: number; billingMode: string; }
export const getPaymentQuote = (user: User) => request<PaymentQuote>(user, "GET", "/quote", undefined, true);
