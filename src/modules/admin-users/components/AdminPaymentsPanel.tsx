import {ListSkeleton} from "../../../shared/components/LoadingSkeleton";
import {LoadingSkeleton} from "../../../shared/components/LoadingSkeleton";
import {LoadingSkeleton as Loader2} from "../../../shared/components/LoadingSkeleton";
import ModalPortal from "../../../shared/components/ModalPortal";
import { useFeedbackState } from "../../../shared/funtion/useFeedbackState";
import type { UserProfile } from "../../../config/services/users.service";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { User } from "firebase/auth";
import axios from "axios";
import {
  Check,
  CheckCircle2,
  CreditCard,
  Eye,
  
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import {
  getAdminPayments,
  getAdminPaymentSlip,
  analyzePaymentSlip,
  reviewPayment,
  type AdminPayment,
} from "../../../config/services/payments.service";
const statusText = {
  pending: "รอตรวจสอบ",
  approved: "อนุมัติแล้ว",
  rejected: "ไม่อนุมัติ",
};
const statusClass = {
  pending: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-200",
  approved:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200",
  rejected: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-200",
};
const input =
  "min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800";
const date = (value?: string) =>
  value
    ? new Date(value).toLocaleString("th-TH", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Bangkok",
      })
    : "—";
const money = (value: number) =>
  value.toLocaleString("th-TH", { minimumFractionDigits: 2 });
export default function AdminPaymentsPanel({
  user,
  onUserUpdated,
}: {
  user: User;
  onUserUpdated: (profile: UserProfile) => void;
}) {
  const [items, setItems] = useState<AdminPayment[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useFeedbackState("error"),
    [filter, setFilter] = useState("pending"),
    [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminPayment | null>(null),
    [slip, setSlip] = useState<{ url: string; type: string } | null>(null),
    [slipLoading, setSlipLoading] = useState(false),
    [slipError, setSlipError] = useFeedbackState("error"),
    [decision, setDecision] = useState<"approved" | "rejected" | null>(null),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [reviewError, setReviewError] = useFeedbackState("error"),
    [message, setMessage] = useFeedbackState("auto");
  const lock = useRef(false);
  const analysisLock = useRef(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useFeedbackState("error");
  const analyze = async () => {
    if (!selected || analysisLock.current) return;
    const payment = selected;
    analysisLock.current = true;
    setAnalyzing(true);
    setAnalysisError("");
    try {
      const analysis = await analyzePaymentSlip(user, payment);
      setSelected(current => current?.id === payment.id && current.uid === payment.uid
        ? { ...current, analysis } : current);
      setItems(current => current.map(item => item.id === payment.id && item.uid === payment.uid
        ? { ...item, analysis } : item));
    } catch (cause) {
      const code = axios.isAxiosError(cause) ? cause.response?.data?.error : "";
      const messages: Record<string, string> = {
        slip_analysis_not_configured: "ยังไม่ได้ตั้งค่า Gemini สำหรับอ่านสลิปที่เซิร์ฟเวอร์",
        slip_analysis_rate_limited: "Gemini จำกัดจำนวนคำขอหรือโควตาเต็ม กรุณาตรวจโควตา API ก่อนลองใหม่",
        slip_analysis_access_denied: "Gemini ปฏิเสธ API key หรือสิทธิ์เรียกใช้งาน กรุณาตรวจการตั้งค่าเซิร์ฟเวอร์",
        slip_analysis_model_unavailable: "ไม่พบโมเดล Gemini ที่ตั้งไว้ หรือโมเดลนี้ใช้งานไม่ได้",
        slip_analysis_request_rejected: "Gemini ไม่รับคำขออ่านไฟล์นี้ กรุณาให้ทีมงานตรวจรูปแบบคำขอ",
        slip_analysis_timeout: "รอ Gemini เกินเวลาที่กำหนด กรุณาลองใหม่ภายหลัง",
        slip_analysis_connection_failed: "เซิร์ฟเวอร์เชื่อมต่อ Gemini ไม่สำเร็จ กรุณาตรวจเครือข่าย",
        slip_analysis_output_incomplete: "Gemini ส่งผลกลับมาไม่ครบ กรุณาตรวจสลิปด้วยตนเอง",
        slip_analysis_content_blocked: "Gemini ไม่สามารถประมวลผลภาพนี้ได้ กรุณาตรวจสลิปด้วยตนเอง",
        slip_analysis_invalid_response: "ผลอ่านจาก Gemini ไม่อยู่ในรูปแบบที่ระบบรับได้ กรุณาตรวจสลิปด้วยตนเอง",
        slip_analysis_provider_unavailable: "บริการ Gemini ยังไม่พร้อมใช้งาน กรุณาลองใหม่ภายหลัง",
      };
      setAnalysisError(messages[code] ?? "อ่านสลิปไม่สำเร็จ กรุณาลองใหม่ หรือตรวจสลิปด้วยตนเอง");
    } finally {
      analysisLock.current = false;
      setAnalyzing(false);
    }
  };
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(await getAdminPayments(user, true));
    } catch {
      setError("โหลดรายการชำระเงินไม่สำเร็จ กรุณาตรวจสิทธิ์หรือกดรีเฟรชอีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, [setError, user]);
  useEffect(() => {
    let active = true;
    void getAdminPayments(user)
      .then((data) => {
        if (active) setItems(data);
      })
      .catch(() => {
        if (active) setError("โหลดรายการชำระเงินไม่สำเร็จ กรุณาตรวจการเชื่อมต่อ");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setError, user]);
  const selectedUID = selected?.uid;
  const selectedID = selected?.id;
  useEffect(() => {
    if (!selectedUID || !selectedID) return;
    let active = true,
      url = "";
    void getAdminPaymentSlip(user, { uid: selectedUID, id: selectedID })
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setSlip({ url, type: blob.type });
      })
      .catch(() => {
        if (active)
          setSlipError("เปิดสลิปไม่สำเร็จ กรุณาตรวจไฟล์และสิทธิ์ Storage ก่อนอนุมัติ");
      })
      .finally(() => {
        if (active) setSlipLoading(false);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [selectedUID, selectedID, user, setSlipError]);
  const open = (payment: AdminPayment) => {
    setSelected(payment);
    setSlip(null);
    setSlipLoading(true);
    setSlipError("");
    setDecision(null);
    setReason("");
    setReviewError("");
    setAnalysisError("");
  };
  const confirm = async () => {
    if (
      !selected ||
      !decision ||
      lock.current || analyzing ||
      (!slip && decision === "approved")
    )
      return;
    if (decision === "rejected" && !reason.trim()) {
      setReviewError("กรุณาระบุเหตุผลที่ไม่อนุมัติ");
      return;
    }
    lock.current = true;
    setBusy(true);
    setReviewError("");
    try {
      const result = await reviewPayment(
        user,
        selected,
        decision,
        reason.trim(),
      );
      setItems((current) =>
        current.map((item) =>
          item.uid === selected.uid && item.id === selected.id
            ? { ...item, ...result.payment }
            : item,
        ),
      );
      onUserUpdated(result.profile);
      setMessage(
        decision === "approved"
          ? `อนุมัติแล้ว · ${selected.displayName || selected.email} ใช้งานถึง ${date(result.payment.activatedUntil || result.profile.paidUntil || undefined)}`
          : "ไม่อนุมัติรายการแล้ว ลูกค้าสามารถส่งสลิปใหม่ได้",
      );
      setSelected(null);
    } catch (cause) {
      if (axios.isAxiosError(cause) && cause.response?.status === 409) {
        setReviewError("รายการนี้ถูกตรวจสอบแล้วจากอีกหน้าจอ กรุณาปิดหน้าต่างและรีเฟรช");
        void refresh();
      } else
        setReviewError(
          "บันทึกไม่สำเร็จ กรุณาลองใหม่ ระบบจะไม่ต่ออายุซ้ำหากรายการนี้ได้รับอนุมัติแล้ว",
        );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const rows = items.filter(
    (item) =>
      (filter === "all" || item.status === filter) &&
      `${item.displayName} ${item.email} ${item.schoolName}`
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950">
            <CreditCard size={22} />
          </span>
          <div>
            <h2 className="font-bold">ตรวจสอบการชำระเงิน</h2>
            <p className="mt-1 text-sm text-slate-500">
              รอตรวจสอบ{" "}
              {items.filter((item) => item.status === "pending").length} รายการ
              · ต่ออายุตามแพ็กเกจและราคาที่ล็อกในรายการ
            </p>
          </div>
        </div>
        <button
          aria-label="รีเฟรชรายการชำระเงิน"
          type="button"
          disabled={loading || busy}
          onClick={() => void refresh()}
          className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-700"
        >
          {loading ? <LoadingSkeleton size={18}/> : <RefreshCw size={18}/>}
        </button>
      </div>
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:p-5">
        <div className="relative min-w-0 flex-1">
          <Search size={17} className="absolute left-3 top-3 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ค้นหาชื่อ อีเมล หรือโรงเรียน"
            aria-label="ค้นหาการชำระเงิน"
            className={`${input} w-full pl-10`}
          />
        </div>
        <select
          aria-label="สถานะการชำระเงิน"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className={input}
        >
          <option value="pending">รอตรวจสอบ</option>
          <option value="approved">อนุมัติแล้ว</option>
          <option value="rejected">ไม่อนุมัติ</option>
          <option value="all">ทุกสถานะ</option>
        </select>
      </div>
      {message && (
        <p
          role="status"
          className="mx-5 mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {message}
        </p>
      )}
      {error ? (
        <p role="alert" className="p-5 text-sm text-rose-600">
          {error}
        </p>
      ) : loading ? (
        <ListSkeleton label="กำลังโหลดการชำระเงิน"/>
      ) : rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800">
              <tr>
                {[
                  "ผู้ใช้งาน / โรงเรียน",
                  "วันที่ส่ง",
                  "ยอดโอน",
                  "สถานะ",
                  "ตรวจสอบ",
                ].map((text) => (
                  <th key={text} className="px-5 py-3 font-medium">
                    {text}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((item) => (
                <tr key={`${item.uid}:${item.id}`}>
                  <td className="px-5 py-4">
                    <p className="font-semibold">
                      {item.displayName || item.email}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.schoolName}
                      <br />
                      {item.email}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-slate-500">
                    {date(item.submittedAt)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 font-semibold tabular-nums">
                    {money(item.amount)} บาท
                    {item.packageId==="annual_ai"&&<span className="mt-1 block text-xs text-violet-600">รายปี + AI · 12 เดือน</span>}
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass[item.status]}`}
                    >
                      {statusText[item.status]}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => open(item)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 px-3 py-2 font-semibold text-blue-600 dark:border-blue-900 dark:text-blue-300"
                    >
                      <Eye size={16} />
                      ดูสลิป
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="p-10 text-center text-sm text-slate-400">
          ไม่มีรายการชำระเงินในสถานะนี้
        </p>
      )}
      {selected &&
        createPortal(
          <ModalPortal><div
            className={`${localStorage.getItem("thaiteacher-theme") === "dark" ? "dark " : ""}fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 p-3 sm:p-6`}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="payment-review-title"
              className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white text-slate-800 shadow-2xl dark:bg-slate-900 dark:text-slate-100"
            >
              <header className="flex shrink-0 items-center justify-between border-b border-slate-200 p-4 dark:border-slate-800 sm:px-6">
                <h2 id="payment-review-title" className="font-bold">
                  ตรวจสอบสลิปและแพ็กเกจ
                </h2>
                <button
                  aria-label="ปิดการตรวจสอบ"
                  disabled={busy || analyzing}
                  onClick={() => setSelected(null)}
                  className="rounded-lg p-2"
                >
                  <X size={20} />
                </button>
              </header>
              <div className="grid min-h-0 gap-5 overflow-y-auto p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_300px]">
                <div className="grid min-h-64 place-items-center overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                  {slipLoading ? (
                    <Loader2 className="animate-pulse text-blue-600" />
                  ) : slipError ? (
                    <p role="alert" className="p-5 text-sm text-rose-600">
                      {slipError}
                    </p>
                  ) : slip?.type === "application/pdf" ? (
                    <iframe
                      src={slip.url}
                      title="สลิป PDF"
                      className="h-[55dvh] min-h-80 w-full"
                    />
                  ) : slip ? (
                    <img
                      src={slip.url}
                      alt="สลิปที่ผู้ใช้งานแนบ"
                      className="max-h-[65dvh] w-full object-contain"
                    />
                  ) : null}
                </div>
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold">
                      {selected.displayName || selected.email}
                    </h3>
                    <p className="break-words text-sm text-slate-500">
                      {selected.email}
                      <br />
                      {selected.schoolName}
                    </p>
                  </div>
                  <div className="rounded-xl bg-blue-50 p-4 dark:bg-blue-950/40">
                    <p className="text-sm text-slate-500">ยอดแจ้งชำระ</p>
                    <p className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-300">
                      {money(selected.amount)} บาท
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      ส่งเมื่อ {date(selected.submittedAt)}
                    </p>
                  </div>
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusClass[selected.status]}`}
                  >
                    {statusText[selected.status]}
                  </span>
                  {selected.reviewedAt && (
                    <p className="text-sm text-slate-500">
                      ตรวจเมื่อ {date(selected.reviewedAt)}
                      {selected.activatedUntil && (
                        <>
                          <br />
                          ใช้งานถึง {date(selected.activatedUntil)}
                        </>
                      )}
                      {selected.reviewNote && (
                        <>
                          <br />
                          หมายเหตุ: {selected.reviewNote}
                        </>
                      )}
                    </p>
                  )}
                  <div className="space-y-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
                    <h3 className="font-bold">Gemini ช่วยอ่านสลิป</h3>
                    <p className="text-xs leading-5 text-slate-500">
                      อ่านข้อมูลจากไฟล์ ไม่ใช่การยืนยันเงินเข้าจริง กรุณาตรวจบัญชีรับเงินก่อนอนุมัติ
                    </p>
                    {selected.analysis ? (
                      <>
                        <p className={selected.analysis.amountMatches
                          ? "font-semibold text-emerald-600 dark:text-emerald-300"
                          : "font-semibold text-amber-700 dark:text-amber-300"}>
                          {!selected.analysis.isSlip ? "ไม่พบสลิปโอนเงินที่อ่านได้ชัดเจน"
                            : selected.analysis.amountMatches ? "ยอดที่อ่านได้ตรงกับยอดแจ้งชำระ"
                            : "ยอดไม่ตรง หรืออ่านยอด/สกุลเงินไม่ได้"}
                        </p>
                        <dl className="space-y-2 break-words">
                          <div><dt className="text-slate-500">ยอดที่อ่านได้</dt><dd>{selected.analysis.amountSatang == null ? "อ่านไม่ได้" : `${money(selected.analysis.amountSatang / 100)} ${selected.analysis.currency || "(ไม่ทราบสกุลเงิน)"}`}</dd></div>
                          <div><dt className="text-slate-500">ผู้รับ</dt><dd>{selected.analysis.receiver || "อ่านไม่ได้"}</dd></div>
                          <div><dt className="text-slate-500">วันเวลาในสลิป</dt><dd>{selected.analysis.transferredAt || "อ่านไม่ได้"}</dd></div>
                          <div><dt className="text-slate-500">เลขอ้างอิง</dt><dd>{selected.analysis.reference || "อ่านไม่ได้"}</dd></div>
                        </dl>
                        {selected.analysis.notes && <p className="text-slate-500">{selected.analysis.notes}</p>}
                        <p className="text-xs text-slate-500">อ่านเมื่อ {date(selected.analysis.analyzedAt)}</p>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-slate-500">เมื่อกด ระบบจะส่งไฟล์สลิปให้ Google Gemini เพื่ออ่านข้อมูล</p>
                        <button type="button" disabled={analyzing || busy || slipLoading || !slip}
                          onClick={() => void analyze()}
                          className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-200 px-3 py-2 font-semibold text-blue-600 disabled:opacity-40 dark:border-blue-900 dark:text-blue-300">
                          {analyzing && <Loader2 size={16} className="animate-pulse" />}
                          {analyzing ? "กำลังอ่านสลิป…" : "ให้ Gemini อ่านสลิป"}
                        </button>
                      </>
                    )}
                    {analysisError && <p role="alert" className="text-rose-600">{analysisError}</p>}
                  </div>
                  {selected.status === "pending" && (
                    <>
                      <p className="text-sm leading-6 text-slate-500">
                        ตรวจยอด {selected.amount.toLocaleString("th-TH", {minimumFractionDigits:2})} บาทและการรับเงินจริงก่อนอนุมัติ ระบบต่ออายุ {selected.durationMonths||1}
                        เดือนจากวันหมดอายุเดิม หรือวันอนุมัติหากหมดสิทธิ์แล้ว
                      </p>
                      {!decision ? (
                        <div className="grid gap-2">
                          <button
                            type="button"
                            disabled={
                              analyzing || slipLoading || !slip || selected.amount <= 0
                            }
                            onClick={() => setDecision("approved")}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white"
                          >
                            <CheckCircle2 size={18} />
                            อนุมัติ {selected.durationMonths||1} เดือน{selected.packageId==="annual_ai"?" + AI":""}
                          </button>
                          <button
                            type="button"
                            disabled={analyzing}
                            onClick={() => setDecision("rejected")}
                            className="rounded-xl border border-rose-200 px-4 py-3 font-semibold text-rose-600 dark:border-rose-900"
                          >
                            ไม่อนุมัติ
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3 rounded-xl border border-blue-200 p-4 dark:border-blue-900">
                          <p className="font-semibold">
                            {decision === "approved"
                              ? `ยืนยันอนุมัติและต่ออายุ ${selected.durationMonths||1} เดือน${selected.packageId==="annual_ai"?" พร้อม AI":""}?`
                              : "ระบุเหตุผลที่ไม่อนุมัติ"}
                          </p>
                          <label className="grid gap-1.5 text-sm">
                            หมายเหตุ{" "}
                            {decision === "approved" ? "(ไม่บังคับ)" : "(จำเป็น)"}
                            <textarea
                              aria-label="หมายเหตุการตรวจสอบ"
                              value={reason}
                              disabled={busy}
                              maxLength={1000}
                              onChange={(event) =>
                                setReason(event.target.value)
                              }
                              rows={3}
                              className={input}
                            />
                          </label>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={
                                busy ||
                                (decision === "rejected" && !reason.trim())
                              }
                              onClick={() => void confirm()}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white"
                            >
                              {busy ? (
                                <Loader2 size={16} className="animate-pulse" />
                              ) : (
                                <Check size={16} />
                              )}
                              ยืนยัน
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setDecision(null);
                                setReviewError("");
                              }}
                              className="rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  {reviewError && (
                    <p role="alert" className="text-sm text-rose-600">
                      {reviewError}
                    </p>
                  )}
                </div>
              </div>
            </section>
          </div></ModalPortal>,
          document.body,
        )}
    </section>
  );
}
