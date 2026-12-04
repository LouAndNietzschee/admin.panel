"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, ChevronLeft, Loader2, Pencil, Trash2 } from "lucide-react";
import Modal, { primaryBtn, secondaryBtn } from "@/components/modal";
import { daysBetween, endTime, fmtDate, tl } from "@/lib/format";
import { deletePtPackage } from "../actions";
import { PackageEditDialog, ScheduleDialog, SessionDialog } from "../dialogs";
import { Progress } from "../tabs";
import { leftOf, plannableOf, statusLabel, type Coach, type PtPackage, type PtSession } from "../types";
import { useT } from "@/lib/i18n/client";

export default function PackageDetail({
  pkg,
  sessions,
  coaches,
  today,
  canDelete,
}: {
  pkg: PtPackage;
  sessions: PtSession[];
  coaches: Coach[];
  today: string;
  canDelete: boolean;
}) {
  const tx = useT();
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<PtSession | null>(null);

  const left = leftOf(pkg);
  const daysToExpire = pkg.expiresOn ? daysBetween(today, pkg.expiresOn) : null;
  const upcoming = sessions.filter((s) => s.status === "planned" && s.date >= today);
  const history = sessions.filter((s) => !(s.status === "planned" && s.date >= today)).reverse();

  const onDelete = async () => {
    setDeleting(true);
    const res = await deletePtPackage(pkg.id);
    if (res?.error) {
      setError(res.error);
      setDeleting(false);
      setDeleteOpen(false);
      return;
    }
    router.push("/pt?sekme=ogrenciler");
    router.refresh();
  };

  const row = (s: PtSession) => {
    const unmarked = s.status === "planned" && s.date < today;
    return (
      <li key={s.id}>
        <button onClick={() => setOpen(s)} className="flex w-full items-start gap-4 py-3.5 text-left hover:bg-iron/30">
          <div className="w-24 shrink-0">
            <p className="font-medium">{fmtDate(s.date)}</p>
            <p className="text-xs tabular-nums text-ash">{s.time}–{endTime(s.time, s.minutes)}</p>
          </div>
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-semibold ${s.status === "done" ? "" : unmarked ? "text-blaze" : s.status === "no_show" ? "text-ash" : "text-blaze"}`}>
              {unmarked ? tx("İşaretlenmedi") : tx(statusLabel[s.status])}
            </p>
            {s.note ? <p className="mt-0.5 whitespace-pre-line text-sm text-ash">{s.note}</p> : s.status === "done" ? <p className="mt-0.5 text-xs text-ash/70">{tx("Not eklenmedi")}</p> : null}
          </div>
        </button>
      </li>
    );
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-10">
      <Link href="/pt?sekme=ogrenciler" className="inline-flex items-center gap-1 text-sm font-medium text-ash hover:text-chalk">
        <ChevronLeft size={16} /> {tx("Özel dersler")}
      </Link>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ash">{tx("Özel ders paketi,")} {fmtDate(pkg.createdOn, { day: "numeric", month: "long", year: "numeric" })}</p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">
            <Link href={`/uyeler/${pkg.memberId}`} className="hover:text-chalk">{pkg.member}</Link>
          </h1>
          <p className="mt-1 text-ash">{pkg.coach ? tx("Antrenör: {0}", pkg.coach) : tx("Antrenör seçilmedi")}{pkg.note ? `. ${pkg.note}` : ""}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setEditOpen(true)} className={`${secondaryBtn} flex items-center gap-2`}>
            <Pencil size={15} /> {tx("Düzenle")}
          </button>
          <button onClick={() => setPlanOpen(true)} disabled={plannableOf(pkg) <= 0} className={primaryBtn}>
            <CalendarPlus size={16} /> {tx("Ders planla")}
          </button>
        </div>
      </div>

      {/* Özet */}
      <section className="mt-8 grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-coal sm:grid-cols-4">
        <div className="p-5">
          <p className="text-sm text-ash">{tx("Kalan ders")}</p>
          <p className={`mt-1 font-display text-4xl font-bold tabular-nums ${left <= 2 ? "text-blaze" : ""}`}>{left}</p>
          <p className="text-xs text-ash">{pkg.total} {tx("dersten")}</p>
        </div>
        <div className="border-l border-line p-5">
          <p className="text-sm text-ash">{tx("Planlı")}</p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums">{pkg.planned}</p>
          <p className="text-xs text-ash">{plannableOf(pkg)} {tx("ders daha planlanabilir")}</p>
        </div>
        <div className="border-t border-line p-5 sm:border-l sm:border-t-0">
          <p className="text-sm text-ash">{tx("Geçerlilik")}</p>
          <p className={`mt-1 font-display text-4xl font-bold tabular-nums ${daysToExpire !== null && daysToExpire <= 14 ? "text-blaze" : ""}`}>
            {daysToExpire === null ? "—" : daysToExpire < 0 ? tx("Doldu") : tx("{0} gün", daysToExpire)}
          </p>
          <p className="text-xs text-ash">{pkg.expiresOn ? tx("{0} tarihine kadar", fmtDate(pkg.expiresOn, { day: "numeric", month: "long" })) : tx("Süre sınırı yok")}</p>
        </div>
        <div className="border-l border-t border-line p-5 sm:border-t-0">
          <p className="text-sm text-ash">{tx("Ödeme")}</p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums">{tl(pkg.price)}</p>
          {pkg.paid ? (
            <p className="text-xs text-ash">{tx("Ödendi")}</p>
          ) : (
            <Link href="/aidatlar?liste=due" className="text-xs font-semibold text-blaze hover:underline">{tx("Ödenmedi, ödeme al")}</Link>
          )}
        </div>
      </section>

      <div className="mt-6 rounded-2xl border border-line bg-coal p-5">
        <Progress p={pkg} />
      </div>

      {error && <p role="alert" className="mt-6 rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-4 py-3 text-sm">{error}</p>}

      {/* Planlı dersler */}
      <section className="mt-6 rounded-2xl border border-line bg-coal px-5 pt-5 sm:px-7 sm:pt-6">
        <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Planlı dersler")}</h2>
        {upcoming.length === 0 ? (
          <p className="pb-6 pt-2 text-sm text-ash">{tx("Planlı ders yok.")}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">{upcoming.map(row)}</ul>
        )}
      </section>

      {/* Geçmiş */}
      <section className="mt-6 rounded-2xl border border-line bg-coal px-5 pt-5 sm:px-7 sm:pt-6">
        <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Ders geçmişi ve notlar")}</h2>
        {history.length === 0 ? (
          <p className="pb-6 pt-2 text-sm text-ash">{tx("Henüz yapılmış ders yok.")}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">{history.map(row)}</ul>
        )}
      </section>

      {canDelete && (
        <div className="mt-10 flex justify-end border-t border-line pt-6">
          <button onClick={() => setDeleteOpen(true)} className="flex items-center gap-1.5 text-sm font-medium text-ash hover:text-chalk">
            <Trash2 size={15} /> {tx("Paketi sil")}
          </button>
        </div>
      )}

      {editOpen && <PackageEditDialog pkg={pkg} coaches={coaches} onClose={() => setEditOpen(false)} />}
      {planOpen && <ScheduleDialog packages={[pkg]} pkgId={pkg.id} today={today} onClose={() => setPlanOpen(false)} />}
      {open && <SessionDialog key={open.id} session={open} today={today} onClose={() => setOpen(null)} />}

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title={tx("Paket silinsin mi?")}>
        <p className="text-sm text-ash">
          {tx("{0} için açılan paket, {1} ders kaydı ve {2} tutarındaki ödeme kaydı kalıcı olarak silinir. Yanlış açılmış paketler için kullan.", pkg.member, sessions.length, tl(pkg.price))}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button onClick={() => setDeleteOpen(false)} className={secondaryBtn}>{tx("Vazgeç")}</button>
          <button onClick={onDelete} disabled={deleting} className={primaryBtn}>
            {deleting && <Loader2 size={17} className="animate-spin" />} {tx("Paketi sil")}
          </button>
        </div>
      </Modal>
    </main>
  );
}
