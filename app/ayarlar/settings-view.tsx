"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ImageUp, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { inputCls, primaryBtn, secondaryBtn } from "@/components/modal";
import { changePassword, setGymLogo, updateGym, updateMyProfile, type ActionState } from "./actions";
import { useT } from "@/lib/i18n/client";
import ThemeToggle from "@/components/theme-toggle";
import ExportPanel from "./export-panel";
import type { MemberRow } from "@/app/uyeler/members-view";
import type { DuesRow } from "@/lib/dues-rows";

type Gym = { id: string; name: string; phone: string; logo: string };
type Mine = { name: string; phone: string; email: string; role: string };

const MAX_LOGO = 2 * 1024 * 1024;
const LOGO_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export default function SettingsView({
  isAdmin,
  gym,
  mine,
  exportData,
}: {
  isAdmin: boolean;
  gym: Gym;
  mine: Mine;
  exportData: { today: string; members: MemberRow[]; dues: DuesRow[] };
}) {
  const tx = useT();
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-10">
      <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{tx("Ayarlar")}</h1>
      <p className="mt-1 text-ash">{tx("Salonunun bilgileri ve kendi hesabın.")}</p>

      <div className="mt-8 space-y-6">
        <Section title={tx("Salon")} note={isAdmin ? undefined : tx("Salon bilgilerini sadece yönetici değiştirebilir.")}>
          <LogoField gym={gym} canEdit={isAdmin} />
          <GymForm gym={gym} canEdit={isAdmin} />
        </Section>

        <Section title={tx("Hesabım")}>
          <ProfileForm mine={mine} />
        </Section>

        <Section title={tx("Şifre")}>
          <PasswordForm />
        </Section>

        <Section title={tx("Dışa aktar")}>
          <ExportPanel {...exportData} />
        </Section>

        {/* Bilgisayarda tema üst çubukta, mobilde burada */}
        <div className="lg:hidden">
          <Section title={tx("Tema")}>
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-ash">{tx("Panelin açık ya da koyu görünümü.")}</p>
              <ThemeToggle variant="field" />
            </div>
          </Section>
        </div>
      </div>
    </main>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-coal p-5 sm:p-6">
      <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
      {note && <p className="mt-1 text-sm text-ash">{note}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ash">{hint}</span>}
    </label>
  );
}

function Status({ state, okText }: { state: ActionState; okText: string }) {
  if (state?.error) return <p role="alert" className="text-sm text-blaze">{state.error}</p>;
  if (state?.ok)
    return (
      <p role="status" className="flex items-center gap-1.5 text-sm text-ash">
        <Check size={16} className="text-blaze" /> {okText}
      </p>
    );
  return null;
}

function LogoField({ gym, canEdit }: { gym: Gym; canEdit: boolean }) {
  const tx = useT();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  function upload(file: File) {
    setError("");
    const ext = LOGO_TYPES[file.type];
    if (!ext) return setError(tx("Logo PNG, JPG ya da WEBP olmalı."));
    if (file.size > MAX_LOGO) return setError(tx("Logo en fazla 2 MB olabilir."));

    start(async () => {
      const supabase = createClient();
      // Her yüklemede yeni dosya adı: tarayıcı eski logoyu önbellekten göstermesin
      const path = `${gym.id}/logo-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("gym-logos").upload(path, file, { contentType: file.type });
      if (upErr) return setError(tx("Yüklenemedi: {0}", upErr.message));

      const { data } = supabase.storage.from("gym-logos").getPublicUrl(path);
      const res = await setGymLogo(gym.id, data.publicUrl);
      if (res?.error) return setError(res.error);

      // Eski logo dosyalarını temizle
      const { data: files } = await supabase.storage.from("gym-logos").list(gym.id);
      const old = (files ?? []).map((f) => `${gym.id}/${f.name}`).filter((p) => p !== path);
      if (old.length) await supabase.storage.from("gym-logos").remove(old);
      router.refresh();
    });
  }

  function remove() {
    setError("");
    start(async () => {
      const res = await setGymLogo(gym.id, null);
      if (res?.error) return setError(res.error);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-4">
      <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-ink">
        {gym.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={gym.logo} alt={tx("Salon logosu")} className="h-full w-full object-contain" />
        ) : (
          <span className="font-display text-3xl font-bold text-ash">{gym.name.slice(0, 1).toUpperCase() || "?"}</span>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium">{tx("Logo")}</p>
        <p className="text-xs text-ash">{tx("Kare bir görsel en iyi durur. PNG, JPG ya da WEBP, en fazla 2 MB.")}</p>
        {canEdit && (
          <div className="mt-2.5 flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = "";
              }}
            />
            <button type="button" disabled={pending} onClick={() => fileRef.current?.click()} className={`${secondaryBtn} flex h-9 items-center gap-2 px-3.5`}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <ImageUp size={16} />}
              {gym.logo ? tx("Logoyu değiştir") : tx("Logo yükle")}
            </button>
            {gym.logo && (
              <button type="button" disabled={pending} onClick={remove} className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-ash hover:bg-iron hover:text-chalk">
                <Trash2 size={16} /> {tx("Kaldır")}
              </button>
            )}
          </div>
        )}
        {error && <p role="alert" className="mt-2 text-sm text-blaze">{error}</p>}
      </div>
    </div>
  );
}

function GymForm({ gym, canEdit }: { gym: Gym; canEdit: boolean }) {
  const tx = useT();
  const [state, action, pending] = useActionState<ActionState, FormData>(updateGym, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={gym.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx("Salon adı")} hint={tx("Menünün üstünde görünür.")}>
          <input name="name" defaultValue={gym.name} required maxLength={60} disabled={!canEdit} className={`${inputCls} disabled:opacity-60`} />
        </Field>
        <Field label={tx("Telefon")}>
          <input name="phone" type="tel" defaultValue={gym.phone} placeholder="0532 123 45 67" disabled={!canEdit} className={`${inputCls} disabled:opacity-60`} />
        </Field>
      </div>
      {canEdit && (
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={pending} className={primaryBtn}>
            {pending && <Loader2 size={16} className="animate-spin" />} {tx("Salonu kaydet")}
          </button>
          <Status state={state} okText={tx("Salon bilgileri kaydedildi.")} />
        </div>
      )}
    </form>
  );
}

function ProfileForm({ mine }: { mine: Mine }) {
  const tx = useT();
  const [state, action, pending] = useActionState<ActionState, FormData>(updateMyProfile, undefined);
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx("Adın soyadın")}>
          <input name="full_name" defaultValue={mine.name} required className={inputCls} />
        </Field>
        <Field label={tx("Telefonun")}>
          <input name="phone" type="tel" defaultValue={mine.phone} placeholder="0532 123 45 67" className={inputCls} />
        </Field>
      </div>
      <p className="text-sm text-ash">
        {mine.email} · {tx(mine.role)}{tx(". E-posta adresini değiştirmek için bizimle iletişime geç.")}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className={primaryBtn}>
          {pending && <Loader2 size={16} className="animate-spin" />} {tx("Bilgilerimi kaydet")}
        </button>
        <Status state={state} okText={tx("Bilgilerin kaydedildi.")} />
      </div>
    </form>
  );
}

function PasswordForm() {
  const tx = useT();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const res = await changePassword(prev, fd);
    if (res?.ok) formRef.current?.reset();
    return res;
  }, undefined);

  return (
    <form ref={formRef} action={action} className="space-y-4">
      <Field label={tx("Mevcut şifre")}>
        <input name="current" type="password" autoComplete="current-password" required className={`${inputCls} sm:max-w-xs`} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tx("Yeni şifre")} hint={tx("En az 8 karakter.")}>
          <input name="password" type="password" autoComplete="new-password" required minLength={8} className={inputCls} />
        </Field>
        <Field label={tx("Yeni şifre (tekrar)")}>
          <input name="confirm" type="password" autoComplete="new-password" required minLength={8} className={inputCls} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className={primaryBtn}>
          {pending && <Loader2 size={16} className="animate-spin" />} {tx("Şifreyi değiştir")}
        </button>
        <Status state={state} okText={tx("Şifren değiştirildi.")} />
      </div>
    </form>
  );
}
