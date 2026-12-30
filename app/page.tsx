"use client";

import Image from "next/image";
import Link from "next/link";
import { Saira } from "next/font/google";
import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, limit, query } from "firebase/firestore";
import { db } from "./lib/firebase";

const saira = Saira({ subsets: ["latin"], weight: ["300", "400", "600", "800"] });
const CART_KEY = "ea_cart";

// Fill these in with the client's real details. Empty items stay hidden.
const SHOP = {
  notice: "", // e.g. delivery days
  guarantee: "", // the live arrival policy, in the client's words
  whatsapp: "", // the shop's number, e.g. 27821234567
  faqs: [] as [string, string][], // [question, answer]
};

type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  image?: string;
  category?: string;
  featured?: boolean;
  compareAt?: number; // old price, for specials
};
type CartItem = { id: string; qty: number };

const rand = (n: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(n);

const categories = [
  { slug: "fish", name: "Fish", image: "/hero.jpg" },
  { slug: "plants", name: "Plants", image: "/plants.jpg" },
  { slug: "decor", name: "Decor", image: "/decor.jpg" },
  { slug: "tanks", name: "Tanks" },
  { slug: "equipment", name: "Equipment" },
  { slug: "food", name: "Food" },
];

const steps = [
  ["Choose", "Add fish, plants and supplies to your cart."],
  ["Pay", "Check out securely with PayFast."],
  ["Settle in", "Float the bag for 15 minutes. Then add tank water slowly."],
];

const red = "bg-[#c90f17] text-white hover:bg-[#a80c13] transition-colors";
const wrap = "mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10";
const h2 = "text-3xl font-extrabold tracking-tight md:text-5xl";

export default function Home() {
  const [menu, setMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [extra, setExtra] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [tab, setTab] = useState("featured");

  const known: Record<string, Product> = Object.fromEntries(
    [...extra, ...products].map((p) => [p.id, p])
  );

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (Array.isArray(saved)) setCart(saved);
    } catch {}

    getDocs(query(collection(db, "products"), limit(120)))
      .then((snap) => {
        setProducts(snap.docs.map((d) => ({ ...(d.data() as Omit<Product, "id">), id: d.id })));
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  // Load cart items that are not in the list above.
  useEffect(() => {
    if (!drawer || status === "loading") return;
    const missing = cart.filter((i) => !known[i.id]);
    if (!missing.length) return;
    Promise.all(missing.map((i) => getDoc(doc(db, "products", i.id))))
      .then((snaps) => {
        const found = snaps
          .filter((s) => s.exists())
          .map((s) => ({ ...(s.data() as Omit<Product, "id">), id: s.id }));
        if (found.length) setExtra((e) => [...e, ...found]);
      })
      .catch(console.error);
  }, [drawer, status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);

  function setQty(id: string, qty: number) {
    const q = Math.min(qty, known[id]?.stock ?? Infinity);
    const next =
      q <= 0
        ? cart.filter((i) => i.id !== id)
        : cart.some((i) => i.id === id)
        ? cart.map((i) => (i.id === id ? { id, qty: q } : i))
        : [...cart, { id, qty: q }];
    setCart(next);
    localStorage.setItem(CART_KEY, JSON.stringify(next));
  }

  const qtyOf = (id: string) => cart.find((i) => i.id === id)?.qty ?? 0;
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const total = cart.reduce((s, i) => s + i.qty * (known[i.id]?.price ?? 0), 0);

  const onSale = (p: Product) => (p.compareAt ?? 0) > p.price;
  const inTab = (t: string) =>
    products
      .filter((p) => (t === "featured" ? p.featured : t === "specials" ? onSale(p) : p.category === t))
      .sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0))
      .slice(0, 8);

  const tabs = [
    ["featured", "Featured"],
    ["specials", "Specials"],
    ...categories.map((c) => [c.slug, c.name]),
  ].filter(([id]) => id === "featured" || inTab(id).length);
  const shown = inTab(tab);

  const search = (className: string) => (
    <form action="/shop" role="search" className={className}>
      <input
        name="q"
        type="search"
        aria-label="Search products"
        placeholder="Search fish, plants and supplies"
        className="w-full rounded-full bg-white px-5 py-3 text-sm text-black outline-none focus:ring-2 focus:ring-[#c90f17]"
      />
    </form>
  );

  return (
    <main className={`${saira.className} min-h-screen overflow-x-clip bg-white text-neutral-950`}>
      {SHOP.notice && <p className="bg-[#c90f17] px-4 py-2 text-center text-sm text-white">{SHOP.notice}</p>}

      <header className="sticky top-0 z-40 bg-black text-white">
        <div className={`${wrap} flex h-20 items-center gap-4`}>
          <Link href="/" className="shrink-0">
            <Image src="/logo.jpg" alt="Everything Aquatics" width={56} height={56} className="rounded-full" priority />
          </Link>
          {search("mx-auto hidden w-full max-w-xl md:block")}
          <button onClick={() => setDrawer(true)} className={`${red} ml-auto shrink-0 rounded-full px-5 py-2.5 font-semibold`}>
            Cart ({count})
          </button>
          <button onClick={() => setMenu(!menu)} aria-expanded={menu} className="lg:hidden">
            {menu ? "Close" : "Menu"}
          </button>
        </div>
        {search("px-4 pb-3 md:hidden")}
        <nav className={`${menu ? "grid grid-cols-2" : "hidden"} border-t border-white/15 px-4 lg:flex lg:justify-center lg:gap-10`}>
          {categories.map((c) => (
            <Link key={c.slug} href={`/shop?category=${c.slug}`} className="py-3 font-semibold text-white/80 hover:text-white">
              {c.name}
            </Link>
          ))}
        </nav>
      </header>

      <section className="relative isolate flex min-h-[520px] items-end bg-black text-white md:h-[72svh] md:items-center">
        <Image src="/hero.jpg" alt="Red angelfish among aquarium plants" fill priority sizes="100vw" className="-z-10 object-cover object-right" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/60 to-transparent md:bg-gradient-to-r" />
        <div className={`${wrap} w-full py-12`}>
          <h1 className="max-w-2xl text-5xl font-extrabold leading-[0.95] tracking-tight md:text-7xl">
            Fish, plants and aquarium supplies
          </h1>
          <p className="mt-5 text-lg font-light text-white/85">Order online from Everything Aquatics.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/shop?category=fish" className={`${red} rounded-full px-8 py-4 font-semibold`}>Shop fish</Link>
            <Link href="/shop" className="rounded-full bg-white px-8 py-4 font-semibold text-black hover:bg-neutral-200">Shop everything</Link>
          </div>
        </div>
      </section>

      <section className={`${wrap} py-16`}>
        <h2 className={h2}>Shop by category</h2>
        <div className="mt-8 grid grid-cols-3 gap-x-3 gap-y-6 lg:grid-cols-6">
          {categories.map((c) => {
            const image = c.image || products.find((p) => p.category === c.slug && p.image)?.image || "/logo.jpg";
            return (
              <Link key={c.slug} href={`/shop?category=${c.slug}`} className="group text-center font-semibold">
                <span className="relative block aspect-square overflow-hidden rounded-full bg-black">
                  <Image src={image} alt="" fill sizes="(max-width: 1024px) 33vw, 16vw" className="object-cover transition-transform duration-500 group-hover:scale-110" />
                </span>
                <span className="mt-3 block">{c.name}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="bg-neutral-100 py-16">
        <div className={wrap}>
          <div className="flex items-end justify-between gap-4">
            <h2 className={h2}>In the shop</h2>
            <Link href="/shop" className="font-semibold text-[#c90f17] hover:underline">View all</Link>
          </div>
          <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
            {tabs.map(([id, name]) => (
              <button
                key={id}
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
                className={`shrink-0 rounded-full border px-5 py-2 font-semibold ${tab === id ? "border-black bg-black text-white" : "border-neutral-300 bg-white"}`}
              >
                {name}
              </button>
            ))}
          </div>
          {!shown.length ? (
            <p role="status" className="py-16 text-center text-neutral-600">
              {status === "loading" ? "Loading products." : status === "error" ? "Products did not load. Refresh the page." : "No featured products yet."}
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
              {shown.map((p) => (
                <article key={p.id} className="group flex flex-col rounded-2xl bg-white p-2 md:p-3">
                  <Link href={`/product/${p.id}`}>
                    <div className="relative aspect-square overflow-hidden rounded-xl bg-neutral-200">
                      <Image src={p.image || "/logo.jpg"} alt={p.name} fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                      {onSale(p) && <span className="absolute left-2 top-2 rounded-full bg-[#c90f17] px-3 py-1 text-xs font-semibold text-white">Special</span>}
                    </div>
                    <h3 className="mt-3 leading-snug">{p.name}</h3>
                  </Link>
                  <p className="mt-1 text-xl font-extrabold">
                    {rand(p.price)}
                    {onSale(p) && <s className="ml-2 text-sm font-normal text-neutral-500">{rand(p.compareAt!)}</s>}
                  </p>
                  <p className="mb-3 text-sm text-neutral-600">
                    {p.stock <= 0 ? "Sold out" : p.stock <= 3 ? `Only ${p.stock} left` : "In stock"}
                  </p>
                  <button
                    disabled={p.stock <= qtyOf(p.id)}
                    onClick={() => { setQty(p.id, qtyOf(p.id) + 1); setDrawer(true); }}
                    className={`${red} mt-auto rounded-full py-3 font-semibold disabled:pointer-events-none disabled:bg-neutral-300 disabled:text-neutral-600`}
                  >
                    {p.stock <= 0 ? "Sold out" : p.stock <= qtyOf(p.id) ? "All in cart" : "Add to cart"}
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className={`${wrap} py-16`}>
        <h2 className={h2}>How ordering works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {steps.map(([title, text], i) => (
            <li key={title} className="border-t-4 border-black pt-4">
              <h3 className="text-xl font-extrabold">{i + 1}. {title}</h3>
              <p className="mt-2 max-w-xs text-neutral-700">{text}</p>
            </li>
          ))}
        </ol>
        {SHOP.guarantee && (
          <p className="mt-10 rounded-2xl bg-black p-8 text-xl font-semibold text-white">{SHOP.guarantee}</p>
        )}
      </section>

      {SHOP.faqs.length > 0 && (
        <section className={`${wrap} pb-16`}>
          <h2 className={h2}>Questions</h2>
          <div className="mt-6 max-w-3xl">
            {SHOP.faqs.map(([question, answer]) => (
              <details key={question} className="border-b border-neutral-300 py-4">
                <summary className="cursor-pointer font-semibold">{question}</summary>
                <p className="mt-2 text-neutral-700">{answer}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <footer className="bg-black py-12 text-white/70">
        <div className={`${wrap} grid gap-8 md:grid-cols-3`}>
          <div>
            <p className="text-2xl font-extrabold text-white">Everything Aquatics</p>
            <p className="mt-2">Payments by PayFast.</p>
          </div>
          <nav className="grid grid-cols-2 gap-2">
            {categories.map((c) => (
              <Link key={c.slug} href={`/shop?category=${c.slug}`} className="hover:text-white">{c.name}</Link>
            ))}
          </nav>
          <div className="flex flex-col gap-2 md:items-end">
            {SHOP.whatsapp && <a href={`https://wa.me/${SHOP.whatsapp}`} target="_blank" rel="noopener noreferrer" className="hover:text-white">WhatsApp us</a>}
            <Link href="/login" className="hover:text-white">Staff sign in</Link>
            <a href="https://wa.me/27662385090" target="_blank" rel="noopener noreferrer" className="hover:text-white">Platform by AK Web Design</a>
            <p>© {new Date().getFullYear()} Everything Aquatics</p>
          </div>
        </div>
      </footer>

      {drawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button aria-label="Close cart" onClick={() => setDrawer(false)} className="flex-1 bg-black/60" />
          <aside role="dialog" aria-label="Cart" className="flex w-full max-w-md flex-col bg-white p-6">
            <div className="flex justify-between">
              <h2 className="text-2xl font-extrabold">Your cart</h2>
              <button onClick={() => setDrawer(false)}>Close</button>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
              {!cart.length && <p className="text-neutral-600">Your cart is empty.</p>}
              {cart.map((i) => (
                <div key={i.id} className="flex justify-between gap-4 border-b border-neutral-200 py-4">
                  <div>
                    <p>{known[i.id]?.name ?? "Loading item"}</p>
                    <p className="font-semibold">{rand((known[i.id]?.price ?? 0) * i.qty)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button aria-label="Remove one" onClick={() => setQty(i.id, i.qty - 1)} className="h-9 w-9 rounded-full border border-neutral-300">−</button>
                    {i.qty}
                    <button aria-label="Add one" onClick={() => setQty(i.id, i.qty + 1)} className="h-9 w-9 rounded-full border border-neutral-300">+</button>
                  </div>
                </div>
              ))}
            </div>
            <p className="mb-4 flex justify-between text-xl font-extrabold">
              <span>Total</span>
              <span>{rand(total)}</span>
            </p>
            {cart.length > 0 && (
              <Link href="/checkout" className={`${red} rounded-full py-4 text-center font-semibold`}>Checkout</Link>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}