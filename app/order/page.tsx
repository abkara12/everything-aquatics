"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { collection, doc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";

type OrderType = "qurbani" | "live";
type WeightOption = { label: string; price: number | null; stock?: number | null; isPOA?: boolean };
type Settings = { bookingsOpen: boolean; bookingCutoffDate: string; weightOptions: WeightOption[] };

const DEFAULTS: Settings = {
  bookingsOpen: true,
  bookingCutoffDate: "",
  weightOptions: [
    { label: "36–41 kg", price: 3100, stock: 90 },
    { label: "42–47 kg", price: 3650, stock: 130 },
    { label: "48–55 kg", price: 4200, stock: 30 },
    { label: "55+ kg", price: null, isPOA: true, stock: null },
  ],
};
const CUTS = ["Curry Packs", "Chops", "Ribs", "1 Whole Leg", "2 Whole Legs", "Distribution"];
const SERVICE_FEE = 500;
const DELIVERY_FEE = 100;

const zar = (n: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 }).format(n);
const isPOA = (o: WeightOption) => Boolean(o.isPOA || o.price === null);
const stockOf = (o: WeightOption) => (typeof o.stock === "number" ? Math.max(0, o.stock) : null);
const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

const card = "rounded-2xl border p-4 transition-colors";
const on = "border-[#c6a268] bg-[#c6a268]/10";
const off = "border-white/15 bg-white/[0.03]";
const gold = "rounded-full bg-[#c6a268] font-semibold text-[#161015] hover:bg-[#d8b67e] disabled:opacity-50";

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="border-t border-white/10 py-9">
      <h2 className="mb-5 flex items-center gap-3 text-2xl font-semibold">
        <span className="grid h-8 w-8 place-items-center rounded-full border border-[#c6a268] text-sm text-[#d8b67e]">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Field({ label, value, onChange, error, type = "text", auto, area }: {
  label: string; value: string; onChange: (v: string) => void;
  error?: string; type?: string; auto?: string; area?: boolean;
}) {
  const props = {
    value,
    autoComplete: auto,
    "aria-invalid": Boolean(error),
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    className: `mt-2 w-full rounded-xl border bg-white/[0.05] px-4 py-3 text-base outline-none focus:border-[#c6a268] ${error ? "border-red-400" : "border-white/15"}`,
  };
  return (
    <label className="block text-sm text-white/80">
      {label}
      {area ? <textarea rows={3} {...props} /> : <input type={type} {...props} />}
      {error && <span data-error className="mt-1 block text-red-300">{error}</span>}
    </label>
  );
}

function Toggle({ checked, onChange, title, note }: { checked: boolean; onChange: (v: boolean) => void; title: string; note: string }) {
  return (
    <label className={`${card} flex cursor-pointer gap-4 ${checked ? on : off}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 accent-[#c6a268]" />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="text-sm text-white/65">{note}</span>
      </span>
    </label>
  );
}

export default function OrderPage() {
  const [settings, setSettings] = useState(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [type, setType] = useState<OrderType>("qurbani");
  const [f, setF] = useState({ fullName: "", phone: "", email: "", area: "", address: "", notes: "" });
  const [qty, setQty] = useState<Record<string, number>>({});
  const [cuts, setCuts] = useState<Record<string, string[]>>({});
  const [liveQty, setLiveQty] = useState("1");
  const [addServices, setAddServices] = useState(false);
  const [delivery, setDelivery] = useState(false);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(
    () =>
      onSnapshot(
        doc(db, "settings", "qurbani"),
        (snap) => {
          setSettings({ ...DEFAULTS, ...(snap.data() as Partial<Settings> | undefined) });
          setLoaded(true);
        },
        (error) => {
          console.error("Settings load failed:", error);
          setLoaded(true);
        }
      ),
    []
  );

  const closed =
    !settings.bookingsOpen || (!!settings.bookingCutoffDate && settings.bookingCutoffDate < today());
  const qurbani = type === "qurbani";

  const breakdown = settings.weightOptions
    .filter((o) => qty[o.label] > 0)
    .map((o) => ({
      id: o.label,
      label: o.label,
      price: isPOA(o) ? null : o.price,
      isPOA: isPOA(o),
      quantity: qty[o.label],
      subtotal: isPOA(o) ? 0 : (o.price ?? 0) * qty[o.label],
    }));

  let n = 0;
  const sheep = !qurbani
    ? []
    : breakdown.flatMap((row) =>
        Array.from({ length: row.quantity }, () => {
          n += 1;
          return { sheepNo: n, weightLabel: row.label, cutPreferences: cuts[`${n}-${row.label}`] ?? [] };
        })
      );

  const hasCuts = sheep.some((s) => s.cutPreferences.length > 0);
  const services = qurbani && (addServices || hasCuts); // slicing needs the service package
  const quantity = qurbani ? sheep.length : Math.max(0, Math.floor(Number(liveQty) || 0));
  const hasPOA = qurbani && breakdown.some((r) => r.isPOA);
  const basePriceTotal = qurbani ? breakdown.reduce((s, r) => s + r.subtotal, 0) : 0;
  const servicesPerSheep = services ? SERVICE_FEE : 0;
  const deliveryPerSheep = delivery ? DELIVERY_FEE : 0;
  const servicesTotal = quantity * servicesPerSheep;
  const deliveryTotal = quantity * deliveryPerSheep;
  const totalPrice = basePriceTotal + servicesTotal + deliveryTotal;
  const pricingVisible = qurbani && totalPrice > 0 && !hasPOA;
  const totalText = !qurbani || hasPOA ? "To be confirmed" : zar(totalPrice);

  const set = (key: keyof typeof f) => (value: string) => {
    setF((p) => ({ ...p, [key]: value }));
    setErrors((p) => ({ ...p, [key]: "" }));
  };

  const toggleCut = (key: string, cut: string) =>
    setCuts((p) => {
      const list = p[key] ?? [];
      return { ...p, [key]: list.includes(cut) ? list.filter((c) => c !== cut) : [...list, cut] };
    });

  function validate() {
    const e: Record<string, string> = {};
    if (!f.fullName.trim()) e.fullName = "Enter your full name.";
    if (!f.phone.trim()) e.phone = "Enter your phone number.";
    if (delivery && !f.area.trim()) e.area = "Enter the delivery area.";
    if (delivery && !f.address.trim()) e.address = "Enter the delivery address.";
    if (qurbani && !quantity) e.sheep = "Add at least one sheep.";
    if (!qurbani && (!Number.isInteger(Number(liveQty)) || Number(liveQty) < 1)) e.live = "Enter how many sheep you need.";
    if (!agree) e.agree = "Confirm your details before submitting.";
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitError("");
    if (!validate()) {
      requestAnimationFrame(() =>
        document.querySelector("[data-error]")?.scrollIntoView({ behavior: "smooth", block: "center" })
      );
      return;
    }
    setSubmitting(true);
    try {
      const settingsRef = doc(db, "settings", "qurbani");
      const orderRef = doc(collection(db, "orders"));

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(settingsRef);
        const live: Settings = { ...DEFAULTS, ...(snap.data() as Partial<Settings> | undefined) };

        if (qurbani) {
          const weightOptions = live.weightOptions.map((o) => {
            const wanted = qty[o.label] || 0;
            const stock = stockOf(o);
            if (!wanted || (stock === null && isPOA(o))) return o;
            if (stock === null) throw new Error(`Stock has not been set for ${o.label}. Please contact us.`);
            if (wanted > stock) throw new Error(`${o.label} only has ${stock} left. Please reduce your quantity.`);
            return { ...o, stock: stock - wanted };
          });
          tx.update(settingsRef, { weightOptions, updatedAt: serverTimestamp() });
        }

        tx.set(orderRef, {
          orderType: type,
          fullName: f.fullName.trim(),
          phone: f.phone.trim(),
          email: f.email.trim(),
          quantity,
          preferredWeight: qurbani ? breakdown.map((r) => `${r.label} x${r.quantity}`).join(", ") : "",
          weightBreakdown: qurbani ? breakdown : [],
          sheepPreferences: sheep,
          cutPreferences: sheep.flatMap((s) => s.cutPreferences),
          liveQuantity: qurbani ? null : quantity,
          liveTotalKg: null,
          liveRatePerKg: null,
          livePricePerSheep: null,
          liveBaseTotal: 0,
          addServices: services,
          delivery,
          liveDelivery: !qurbani && delivery,
          deliveryArea: delivery ? f.area.trim() : "",
          deliveryAddress: delivery ? f.address.trim() : "",
          fullDistributionCut: false,
          selectedSheepTagNumbers: [],
          basePriceTotal,
          servicesPerSheep,
          servicesTotal,
          deliveryPerSheep,
          deliveryTotal,
          totalPrice,
          pricingVisible,
          pricingFinalized: pricingVisible,
          notes: f.notes.trim(),
          paymentStatus: "pending",
          slaughtered: false,
          sliced: false,
          delivered: false,
          cancelled: false,
          cancelReason: "",
          queueNumber: null,
          manualEntry: false,
          bookingYear: new Date().getFullYear(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      localStorage.setItem("northside_last_order_id", orderRef.id);
      localStorage.setItem(
        "northside_last_order_reference",
        `${qurbani ? "NQ" : "LS"}-${orderRef.id.slice(0, 8).toUpperCase()}`
      );
      window.location.replace(`/order/success/${orderRef.id}`);
    } catch (error) {
      console.error("Error saving order:", error);
      setSubmitError(error instanceof Error ? error.message : "Your booking did not save. Please try again.");
      setSubmitting(false);
    }
  }

  const lines: [string, string][] = [
    ...(qurbani
      ? breakdown.map((r): [string, string] => [`${r.quantity} × ${r.label}`, r.isPOA ? "POA" : zar(r.subtotal)])
      : [[`${quantity} live sheep`, "Price to be confirmed"] as [string, string]]),
    ...(services ? [["Service package", zar(servicesTotal)] as [string, string]] : []),
    ...(delivery ? [["Delivery", zar(deliveryTotal)] as [string, string]] : []),
  ];
  const button = submitting ? "Submitting" : qurbani ? "Book qurbani" : "Order live sheep";

  return (
    <main className="min-h-screen overflow-x-clip bg-[#0f0a0f] pb-28 text-white lg:pb-0">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-3 font-semibold">
            <Image src="/logo4.png" alt="" width={52} height={52} priority />
            Northside Qurbani
          </Link>
          <Link href="/" className="text-sm text-white/70 hover:text-white">Back home</Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5">
        {!loaded ? (
          <p role="status" className="py-32 text-center text-white/60">Loading the booking form.</p>
        ) : closed ? (
          <div className="py-32 text-center">
            <h1 className="text-4xl font-semibold">Bookings are closed</h1>
            <p className="mt-4 text-white/70">Contact the team if you need help.</p>
          </div>
        ) : (
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px]">
            <form id="order" onSubmit={submit} noValidate>
              <div className="py-10">
                <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Book your qurbani</h1>
                <div className="mt-7 grid grid-cols-2 gap-3">
                  {([["qurbani", "Qurbani service", "Choose by weight. Add processing and delivery."],
                    ["live", "Live sheep", "We confirm the price with you."]] as const).map(([id, title, note]) => (
                    <button key={id} type="button" aria-pressed={type === id} onClick={() => setType(id)} className={`${card} text-left ${type === id ? on : off}`}>
                      <span className="block font-semibold">{title}</span>
                      <span className="mt-1 block text-sm text-white/65">{note}</span>
                    </button>
                  ))}
                </div>
              </div>

              <Section n={1} title="Your sheep">
                {qurbani ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {settings.weightOptions.map((o) => {
                      const count = qty[o.label] || 0;
                      const stock = stockOf(o);
                      const soldOut = stock === 0;
                      const change = (d: number) => {
                        setQty((p) => ({ ...p, [o.label]: Math.max(0, (p[o.label] || 0) + d) }));
                        setErrors((p) => ({ ...p, sheep: "" }));
                      };
                      return (
                        <div key={o.label} className={`${card} ${count ? on : off} ${soldOut ? "opacity-50" : ""}`}>
                          <p className="text-white/70">{o.label}</p>
                          <p className="text-3xl font-semibold">{isPOA(o) ? "POA" : zar(o.price!)}</p>
                          <p className="text-sm text-[#d8b67e]">
                            {soldOut ? "Sold out" : stock === null ? "Available" : `${stock} left`}
                          </p>
                          <div className="mt-4 flex items-center justify-between">
                            <button type="button" aria-label={`Remove one ${o.label}`} disabled={!count} onClick={() => change(-1)} className="h-11 w-11 rounded-full border border-white/20 text-xl disabled:opacity-30">−</button>
                            <span aria-live="polite" className="text-xl font-semibold">{count}</span>
                            <button type="button" aria-label={`Add one ${o.label}`} disabled={stock !== null && count >= stock} onClick={() => change(1)} className={`${gold} h-11 w-11 text-xl`}>+</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <Field label="Number of live sheep" type="number" value={liveQty} onChange={setLiveQty} error={errors.live} />
                )}
                {errors.sheep && <p data-error className="mt-3 text-sm text-red-300">{errors.sheep}</p>}

                {sheep.length > 0 && (
                  <div className="mt-8">
                    <h3 className="font-semibold">Slicing</h3>
                    <p className="text-sm text-white/65">Choosing a cut adds the service package.</p>
                    {sheep.map((s) => {
                      const key = `${s.sheepNo}-${s.weightLabel}`;
                      return (
                        <fieldset key={key} className="mt-4">
                          <legend className="text-sm text-white/80">Sheep {s.sheepNo}, {s.weightLabel}</legend>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {CUTS.map((cut) => (
                              <button key={cut} type="button" aria-pressed={s.cutPreferences.includes(cut)} onClick={() => toggleCut(key, cut)} className={`rounded-full border px-4 py-2 text-sm ${s.cutPreferences.includes(cut) ? "border-[#c6a268] bg-[#c6a268] text-[#161015]" : off}`}>
                                {cut}
                              </button>
                            ))}
                          </div>
                        </fieldset>
                      );
                    })}
                  </div>
                )}
              </Section>

              <Section n={2} title="Services">
                <div className="grid gap-3">
                  {qurbani && (
                    <Toggle checked={services} onChange={setAddServices} title={`Service package, ${zar(SERVICE_FEE)} per sheep`} note="Skinning, cleaning, storage, slicing and packaging." />
                  )}
                  <Toggle checked={delivery} onChange={setDelivery} title={`Delivery, ${zar(DELIVERY_FEE)} per sheep`} note="To your address." />
                  {delivery && (
                    <>
                      <Field label="Delivery area" value={f.area} onChange={set("area")} error={errors.area} />
                      <Field label="Delivery address" area auto="street-address" value={f.address} onChange={set("address")} error={errors.address} />
                    </>
                  )}
                </div>
              </Section>

              <Section n={3} title="Your details">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Field label="Full name" auto="name" value={f.fullName} onChange={set("fullName")} error={errors.fullName} />
                  </div>
                  <Field label="Phone number" type="tel" auto="tel" value={f.phone} onChange={set("phone")} error={errors.phone} />
                  <Field label="Email (optional)" type="email" auto="email" value={f.email} onChange={set("email")} />
                  <div className="sm:col-span-2">
                    <Field label="Notes (optional)" area value={f.notes} onChange={set("notes")} />
                  </div>
                </div>
                <div className="mt-6">
                  <Toggle checked={agree} onChange={setAgree} title="My details are correct" note="Please check them before you submit." />
                  {errors.agree && <p data-error className="mt-2 text-sm text-red-300">{errors.agree}</p>}
                </div>
                {submitError && <p role="alert" className="mt-4 rounded-xl bg-red-500/15 p-4 text-red-200">{submitError}</p>}
              </Section>
            </form>

            <aside className="hidden lg:block">
              <div className="sticky top-6 mt-10 rounded-3xl bg-[#f7f1e6] p-7 text-[#161015]">
                <h2 className="text-xl font-semibold">Your booking</h2>
                <div className="mt-4 max-h-[40vh] overflow-y-auto">
                  {!quantity && <p className="text-black/60">Add a sheep to see your total.</p>}
                  {quantity > 0 && lines.map(([label, value]) => (
                    <p key={label} className="flex justify-between gap-4 border-b border-black/10 py-3">
                      <span>{label}</span>
                      <span className="text-right font-semibold">{value}</span>
                    </p>
                  ))}
                </div>
                <p className="mt-5 text-sm text-black/60">Total</p>
                <p className="text-3xl font-semibold">{totalText}</p>
                <button type="submit" form="order" disabled={submitting} className="mt-5 w-full rounded-full bg-[#161015] py-4 font-semibold text-white disabled:opacity-50">{button}</button>
              </div>
            </aside>

            <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-white/15 bg-[#161015] px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
              <div>
                <p className="text-xs text-white/60">{quantity} sheep</p>
                <p className="text-xl font-semibold">{totalText}</p>
              </div>
              <button type="submit" form="order" disabled={submitting} className={`${gold} px-7 py-3`}>{button}</button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}