import ActivityPhotoLayoutModal from "./ActivityPhotoLayoutModal";
import { useState } from "react";
import {
  Plus,
  ImagePlus,
  ArrowUp,
  ArrowDown,
  Trash2,
  RefreshCw,
} from "lucide-react";
import {
  readActivityPhoto,
  centeredPhotoCell,
  photoLayout,
  type ActivityPhotoLayout,
  type ActivityPhoto,
} from "../const/activityPhotos";
import type { ProjectActivity } from "../const/projectModel";

type Props = {
  layouts?: Record<string, ActivityPhotoLayout>;
  onLayoutChange: (id: string, layout: ActivityPhotoLayout) => void;
  activities: ProjectActivity[];
  value?: Record<string, ActivityPhoto[]>;
  disabled: boolean;
  onChange: (v: Record<string, ActivityPhoto[]>) => void;
  onBusy: (busy: boolean) => void;
  projectName?: string;
};
export default function ActivityPhotoFields({
  activities,
  value = {},
  disabled,
  onChange,
  onBusy,
  projectName,
  layouts = {},
  onLayoutChange,
}: Props) {
  const [layoutActivity, setLayoutActivity] = useState<string>();
  const [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const change = (id: string, photos: ActivityPhoto[]) =>
    onChange({ ...value, [id]: photos });
  async function upload(
    activity: ProjectActivity,
    files: File[],
    replace?: number,
  ) {
    const photos = value[activity.id] || [];
    if (!files.length) return;
    setError("");
    if (
      (replace === undefined ||
        !photos.some((p, i) => (p.slot ?? i) === replace)) &&
      (files.length +
        photos.filter(
          (p, i) => (p.slot ?? i) < photoLayout(layouts[activity.id]).count,
        ).length >
        photoLayout(layouts[activity.id]).count ||
        files.length + photos.length > 6)
    ) {
      setError(
        photoLayout(layouts[activity.id]).count === 6
          ? "แต่ละกิจกรรมเพิ่มได้ไม่เกิน 6 ภาพ"
          : `กิจกรรมนี้ตั้งไว้ ${photoLayout(layouts[activity.id]).count} ภาพ กรุณาปรับจำนวนในจัดรูปแบบภาพก่อน`,
      );
      return;
    }
    setLoading(true);
    onBusy(true);
    try {
      const next: ActivityPhoto[] = [];
      for (const file of files) next.push(await readActivityPhoto(file));
      const existing =
        replace === undefined
          ? undefined
          : photos.find((p, i) => (p.slot ?? i) === replace);
      if (existing)
        change(
          activity.id,
          photos.map((p) =>
            p.id === existing.id
              ? { ...next[0], slot: replace, id: p.id, caption: p.caption }
              : p,
          ),
        );
      else {
        const list = photos.map((p, i) => ({ ...p, slot: p.slot ?? i }));
        for (const photo of next) {
          const slot =
            replace ??
            Array.from(
              { length: photoLayout(layouts[activity.id]).count },
              (_, i) => i,
            ).find((i) => !list.some((p) => p.slot === i))!;
          list.push({ ...photo, slot });
        }
        change(
          activity.id,
          list.sort((a, b) => a.slot - b.slot),
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "อ่านรูปไม่สำเร็จ");
    } finally {
      setLoading(false);
      onBusy(false);
    }
  }
  const fileInput = (
    activity: ProjectActivity,
    label: string,
    replace?: number,
    multiple = false,
  ) => (
    <input
      aria-label={label}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      multiple={multiple}
      className="hidden"
      disabled={
        disabled ||
        loading ||
        (replace === undefined &&
          ((value[activity.id] || []).filter(
            (p, i) => (p.slot ?? i) < photoLayout(layouts[activity.id]).count,
          ).length >= photoLayout(layouts[activity.id]).count ||
            (value[activity.id]?.length || 0) >= 6))
      }
      onChange={(event) => {
        const files = Array.from(event.target.files || []);
        event.target.value = "";
        void upload(activity, files, replace);
      }}
    />
  );
  const tool =
    "grid size-11 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 disabled:opacity-30 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";
  return (
    <fieldset data-tour="project-report-photos" disabled={disabled || loading} className="min-w-0 space-y-6">
      <legend className="px-1 font-semibold">ภาพกิจกรรม</legend>
      {error && (
        <p role="alert" className="text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {activities.map((activity) => {
        const photos = value[activity.id] || [],
          layout = photoLayout(layouts[activity.id]);
        const visibleCount = photos.filter(
          (p, i) => (p.slot ?? i) < layout.count,
        ).length;
        const ordered = photos
          .map((p, i) => ({ ...p, slot: p.slot ?? i }))
          .sort((a, b) => a.slot - b.slot);
        const move = (index: number, to: number) => {
          const list = [...ordered],
            slot = list[index].slot;
          list[index] = { ...list[index], slot: list[to].slot };
          list[to] = { ...list[to], slot };
          change(
            activity.id,
            list.sort((a, b) => a.slot - b.slot),
          );
        };
        return (
          <section
            key={activity.id}
            aria-label={`หน้าภาพ ${activity.name}`}
            data-activity-photo-paper
            className="min-w-0 overflow-hidden border border-slate-200 bg-white text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <header className="space-y-4 px-4 pt-6 sm:px-8 sm:pt-8">
              <div className="text-center">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white sm:text-2xl">
                  ภาพประกอบการรายงานโครงการ
                </h3>
                {projectName && (
                  <p className="mt-2 break-words text-sm text-slate-500 dark:text-slate-400">
                    {projectName}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-l-4 border-blue-800 dark:border-blue-400 pl-3">
                <h4 className="min-w-0 break-words font-semibold">
                  {activity.name}
                </h4>
                <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setLayoutActivity(activity.id)}
                    className="min-h-11 rounded-lg border border-blue-300 px-3 text-sm text-blue-700 dark:border-blue-700 dark:text-blue-300"
                  >
                    จัดรูปแบบภาพ
                  </button>
                  <label
                    className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-600 px-3 text-sm ${visibleCount >= layout.count || photos.length >= 6 ? "opacity-40" : "cursor-pointer hover:bg-blue-50 dark:hover:bg-slate-800"}`}
                  >
                    <ImagePlus size={17} />
                    เพิ่มหลายภาพ
                    {fileInput(
                      activity,
                      `เพิ่มภาพ ${activity.name}`,
                      undefined,
                      true,
                    )}
                  </label>
                </div>
              </div>
            </header>
            <div
              data-photo-slot-grid
              className="[--photo-gap:0.75rem] sm:[--photo-gap:1.25rem] grid grid-cols-2 gap-3 p-4 sm:gap-5 sm:p-8 min-[68.75rem]:grid-cols-3"
              style={
                layouts[activity.id]
                  ? {
                      gridTemplateColumns: `repeat(${layout.columns},minmax(0,1fr))`,
                    }
                  : undefined
              }
            >
              {Array.from({ length: layout.count }, (_, index) => {
                const photo = ordered.find((p) => p.slot === index),
                  order = ordered.findIndex((p) => p.slot === index);
                return (
                  <div
                    key={photo?.id || `empty-${index}`}
                    data-photo-slot
                    style={
                      layouts[activity.id]
                        ? centeredPhotoCell(
                            index,
                            layout.count,
                            layout.columns,
                            "var(--photo-gap)",
                          )
                        : undefined
                    }
                    className="min-w-0"
                  >
                    {photo ? (
                      <>
                        <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-600 dark:bg-slate-800">
                          <img
                            src={photo.src}
                            alt={`ภาพกิจกรรม ${index + 1}`}
                            className="h-full w-full object-contain"
                          />
                          <span className="absolute left-2 top-2 rounded bg-white/95 dark:bg-slate-900/95 px-2 py-1 text-xs text-slate-500 dark:text-slate-400">
                            {index + 1}
                          </span>
                        </div>
                        <textarea
                          aria-label={`คำบรรยาย ${activity.name} ภาพ ${index + 1}`}
                          placeholder="คำบรรยาย (ไม่บังคับ)"
                          maxLength={120}
                          rows={2}
                          value={photo.caption}
                          onChange={(e) =>
                            change(
                              activity.id,
                              photos.map((p) =>
                                p.id === photo.id
                                  ? { ...p, caption: e.target.value }
                                  : p,
                              ),
                            )
                          }
                          className="mt-2 w-full resize-y rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-700 placeholder:text-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                        />
                        <div className="flex flex-wrap justify-center gap-1">
                          <label
                            title="เปลี่ยนภาพ"
                            className={`${tool} cursor-pointer`}
                          >
                            <RefreshCw size={16} />
                            {fileInput(
                              activity,
                              `เปลี่ยนภาพ ${activity.name} ภาพ ${index + 1}`,
                              index,
                            )}
                          </label>
                          <button
                            type="button"
                            aria-label="ย้ายขึ้น"
                            title="ย้ายภาพก่อนหน้า"
                            className={tool}
                            disabled={order === 0}
                            onClick={() => move(order, order - 1)}
                          >
                            <ArrowUp size={16} />
                          </button>
                          <button
                            type="button"
                            aria-label="ย้ายลง"
                            title="ย้ายภาพถัดไป"
                            className={tool}
                            disabled={order === photos.length - 1}
                            onClick={() => move(order, order + 1)}
                          >
                            <ArrowDown size={16} />
                          </button>
                          <button
                            type="button"
                            aria-label="ลบภาพ"
                            title="ลบภาพ"
                            className={`${tool} hover:text-red-600`}
                            onClick={() =>
                              change(
                                activity.id,
                                photos.filter((p) => p.id !== photo.id),
                              )
                            }
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </>
                    ) : (
                      <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 dark:border-slate-600 dark:bg-slate-800 text-slate-400 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 dark:hover:border-blue-400 dark:hover:bg-slate-700 dark:hover:text-blue-300">
                        <Plus size={32} strokeWidth={1.4} />
                        <span className="text-xs">เพิ่มภาพ {index + 1}</span>
                        {fileInput(
                          activity,
                          `เพิ่มภาพ ${activity.name} ช่อง ${index + 1}`,
                          index,
                        )}
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      {layoutActivity && (
        <ActivityPhotoLayoutModal
          name={activities.find((a) => a.id === layoutActivity)?.name || ""}
          photos={value[layoutActivity] || []}
          value={layouts[layoutActivity]}
          onClose={() => setLayoutActivity(undefined)}
          onConfirm={(layout) => {
            const photos = value[layoutActivity] || [];
            change(
              layoutActivity,
              [...photos]
                .sort(
                  (a, b) =>
                    (a.slot ?? photos.indexOf(a)) -
                    (b.slot ?? photos.indexOf(b)),
                )
                .map((p, slot) => ({ ...p, slot })),
            );
            onLayoutChange(layoutActivity, layout);
            setLayoutActivity(undefined);
          }}
        />
      )}
      {!activities.length && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          เพิ่มกิจกรรมในโครงการก่อนเพิ่มภาพ
        </p>
      )}
      {loading && <p role="status">กำลังเตรียมภาพ…</p>}
    </fieldset>
  );
}
