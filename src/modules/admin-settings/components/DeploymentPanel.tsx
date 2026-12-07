import {ListSkeleton} from "../../../shared/components/LoadingSkeleton";
import {LoadingSkeleton as Loader2} from "../../../shared/components/LoadingSkeleton";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import BackendDeploymentPanel from "./BackendDeploymentPanel";
import {
  CloudUpload,
  
  RefreshCcw,
  RotateCcw,
  ExternalLink,
} from "lucide-react";
import {
  deploymentError,
  getDeployments,
  rollbackDeployment,
  type DeploymentState,
} from "../../../config/services/deployments.service";
const time = (value: string) =>
  new Date(value).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" });
const version = (value?: string) => value?.split("/").at(-1) || "—";
export default function DeploymentPanel({ user }: { user: User }) {
  const [state, setState] = useState<DeploymentState>();
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      setState(await getDeployments(user));
    } catch (reason) {
      setError(deploymentError(reason));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    let active = true;
    void getDeployments(user)
      .then((value) => {
        if (active) setState(value);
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
  }, [user]);
  const rollback = async () => {
    if (!state?.current || !state.previous || busy) return;
    if (
      !window.confirm(
        `ย้อนหน้าบ้านจากรุ่น ${version(state.current.version.name)} กลับรุ่น ${version(state.previous.version.name)} ใช่ไหม? ข้อมูลการเงินและ backend จะไม่ถูกย้อนตาม`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await rollbackDeployment(user, state.current, state.previous);
      window.location.reload();
    } catch (reason) {
      setError(deploymentError(reason));
      setBusy(false);
    }
  };
  return (
    <><section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <CloudUpload className="text-blue-500" />
            Deploy และการกู้คืนหน้าบ้าน
          </h2>
        </div>
        <button
          type="button"
          disabled={loading || busy}
          onClick={() => void refresh()}
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm disabled:opacity-40"
        >
          <RefreshCcw size={16} />
          โหลดสถานะล่าสุด
        </button>
      </header>
      {loading && (
        <ListSkeleton label="กำลังโหลดรุ่นที่เผยแพร่…"/>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {state && (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <p className="text-sm text-slate-500">รุ่นปัจจุบัน</p>
              <strong className="break-all">
                {version(state.current?.version.name)}
              </strong>
              <p className="mt-1 text-xs text-slate-500">
                {state.current
                  ? time(state.current.releaseTime)
                  : "ยังไม่มีรุ่น"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <p className="text-sm text-slate-500">
                รุ่นก่อนหน้าที่พร้อมย้อนกลับ
              </p>
              <strong className="break-all">
                {version(state.previous?.version.name)}
              </strong>
              <p className="mt-1 text-xs text-slate-500">
                {state.previous
                  ? time(state.previous.releaseTime)
                  : "ยังไม่มีรุ่นที่ย้อนกลับได้"}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy || loading || !state.current || !state.previous}
            onClick={() => void rollback()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white disabled:opacity-40"
          >
            {busy ? (
              <Loader2 size={17} className="animate-pulse" />
            ) : (
              <RotateCcw size={17} />
            )}
            ย้อนกลับรุ่นก่อนหน้า
          </button>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-96 text-left text-sm">
              <thead>
                <tr className="border-b dark:border-slate-700">
                  <th className="p-2">รุ่น</th>
                  <th className="p-2">เผยแพร่เมื่อ</th>
                  <th className="p-2">รายละเอียด</th>
                </tr>
              </thead>
              <tbody>
                {state.releases.slice(0, 10).map((release) => (
                  <tr
                    key={release.name}
                    className="border-b dark:border-slate-800"
                  >
                    <td className="p-2 font-mono text-xs">
                      {version(release.version.name)}
                    </td>
                    <td className="whitespace-nowrap p-2 text-xs">
                      {time(release.releaseTime)}
                    </td>
                    <td className="max-w-md break-words p-2 text-xs">
                      {release.message || "Deploy"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <a
        href="https://console.firebase.google.com/project/thaiteacher-app/hosting"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-1 text-sm text-blue-600 underline dark:text-blue-300"
      >
        <ExternalLink size={14} />
        เปิด Firebase Console สำหรับกู้คืนจากภายนอกเว็บ
      </a>
    </section><BackendDeploymentPanel key={user.uid} user={user}/></>
  );
}
