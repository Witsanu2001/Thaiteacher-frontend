import {ListSkeleton} from "../../../shared/components/LoadingSkeleton";
import {LoadingSkeleton as Loader2} from "../../../shared/components/LoadingSkeleton";
import { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  ExternalLink,
  
  RefreshCcw,
  RotateCcw,
  Server,
} from "lucide-react";
import {
  deploymentError,
  getBackendDeployments,
  rollbackBackend,
  type BackendDeploymentState,
} from "../../../config/services/deployments.service";
import { toast } from "../../../shared/funtion/toastStore";

const services = [
  "thaiteacher-school",
  "thaiteacher-users",
  "thaiteacher-payment",
  "thaiteacher-system",
  "thaiteacher-ai",
  "thaiteacher-customer",
  "thaiteacher-gateway",
];
const date = (value: string) =>
  new Date(value).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" });
export default function BackendDeploymentPanel({ user }: { user: User }) {
  const [service, setService] = useState(services[0]);
  const [state, setState] = useState<BackendDeploymentState>();
  const [revision, setRevision] = useState("");
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const next = await getBackendDeployments(user, service);
      setState(next);
      setRevision("");
    } catch (reason) {
      setState(undefined);
      setError(deploymentError(reason));
    } finally {
      setLoading(false);
    }
  }, [user, service]);
  useEffect(() => {
    let active = true;
    void getBackendDeployments(user, service)
      .then((next) => {
        if (active) setState(next);
      })
      .catch((reason) => {
        if (active) setError(deploymentError(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, service]);
  const changeService = (next: string) => {
    setLoading(true);
    setState(undefined);
    setRevision("");
    setError("");
    setNotice("");
    setService(next);
  };
  const rollback = async () => {
    if (!state || !revision || busy || loading) return;
    const warning =
      service === "thaiteacher-system" || service === "thaiteacher-gateway"
        ? " หากรุ่นเก่าไม่รองรับหน้าจัดการนี้ อาจต้องกู้คืนผ่าน Cloud Run Console"
        : "";
    if (
      !window.confirm(
        `ย้อน ${service} จาก ${state.activeRevision} ไป ${revision} ใช่ไหม? ระบบจะตรวจสุขภาพรุ่นเก่าก่อนสลับ traffic และไม่ย้อนข้อมูลในฐานข้อมูล${warning}`,
      )
    )
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await rollbackBackend(user, state, revision);
      if (result.rolledBack) {
        setNotice(`ย้อน ${service} ไป ${revision} แล้ว`);
        toast.success("ย้อน backend สำเร็จ");
      } else {
        setNotice(
          "ยังยืนยันผลไม่ได้ Cloud Run อาจกำลังทำรายการอยู่ กรุณาโหลดสถานะก่อนสั่งซ้ำ (ระบบพักคำสั่งซ้ำไว้สูงสุด 2 นาที)",
        );
        toast.info("กรุณาตรวจสถานะ Cloud Run ก่อนทำรายการซ้ำ");
      }
      await load();
    } catch (reason) {
      setError(deploymentError(reason));
      toast.error(deploymentError(reason));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Server className="text-blue-500" />
            Deploy และการกู้คืนหลังบ้าน
          </h2>
        </div>
        <button
          type="button"
          disabled={busy || loading}
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm disabled:opacity-40"
        >
          <RefreshCcw size={16} />
          โหลดสถานะล่าสุด
        </button>
      </header>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-semibold">
          Service
          <select
            value={service}
            disabled={busy}
            onChange={(e) => changeService(e.target.value)}
            className="mt-2 block w-full rounded-xl border border-slate-300 bg-white p-3 dark:border-slate-700 dark:bg-slate-800"
          >
            {services.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Revision ที่รับผู้ใช้ปัจจุบัน
          <p className="rounded-xl bg-slate-50 mt-2 p-3 dark:bg-slate-800">
            {state?.activeRevision || "—"}
          </p>
        </label>
      </div>
      {loading && (
        <ListSkeleton label="กำลังโหลด revision…"/>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-900 dark:bg-blue-950 dark:text-blue-200"
        >
          {notice}
        </p>
      )}
      {state && (
        <div className="mt-4">
          <label className="text-sm font-semibold">
            ย้อนกลับไปยัง revision
            <select
              disabled={busy || loading || state.reconciling}
              value={revision}
              onChange={(e) => setRevision(e.target.value)}
              className="mt-2 block w-full rounded-xl border border-slate-300 bg-white p-3 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">เลือกรุ่นก่อนหน้า</option>
              {state.revisions
                .filter((item) => item.canRollback)
                .map((item) => (
                  <option key={item.revision} value={item.revision}>
                    {item.revision} · {date(item.createdAt)}
                  </option>
                ))}
            </select>
          </label>
          {state.reconciling && (
            <p className="mt-2 text-sm text-amber-600">
              Cloud Run กำลังปรับรุ่น กรุณารอแล้วโหลดสถานะล่าสุด
            </p>
          )}
          {!state.reconciling &&
            !state.revisions.some((item) => item.canRollback) && (
              <p className="mt-2 text-sm text-slate-500">
                ไม่มี revision เก่าที่พร้อมย้อนกลับ หรือ service กำลังแบ่ง
                traffic หลายรุ่น
              </p>
            )}
          <button
            type="button"
            disabled={busy || loading || !revision || state.reconciling}
            onClick={() => void rollback()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white disabled:opacity-40"
          >
            {busy ? (
              <Loader2 size={17} className="animate-pulse" />
            ) : (
              <RotateCcw size={17} />
            )}
            ย้อน backend ไปยังรุ่นที่เลือก
          </button>
        </div>
      )}
      <a
        href={`https://console.cloud.google.com/run/detail/asia-southeast1/${service}/revisions?project=thaiteacher-app`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex items-center gap-1 text-sm text-blue-600 underline dark:text-blue-300"
      >
        <ExternalLink size={14} />
        เปิด Cloud Run Console
      </a>
    </section>
  );
}
