"use client";

import Image from "next/image";
import Link from "next/link";
import { Saira } from "next/font/google";
import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "./lib/firebase";

const saira = Saira({ subsets: ["latin"], weight: ["300", "400", "600", "800"] });
const CART_KEY = "ea_cart";

type Product = { id: string; name: string; price: number; image?: string; stock: number };
type CartItem = { id: string; qty: number };

const rand = (n: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(n);

const links = [
  ["Fish", "fish"],
  ["Plants", "plants"],
  ["Tanks", "tanks"],
  ["Equipment", "equipment"],
  ["Food", "food"],
  ["Decor", "decor"],
];

const tiles = [
  { slug: "fish", name: "Fish", image: "/hero.jpg", span: "col-span-2 md:row-span-2" },
  { slug: "plants", name: "Plants", image: "/plants.jpg", span: "" },
  { slug: "decor", name: "Decor", image: "/decor.jpg", span: "" },
];

const red = "bg-[#d5141b] hover:bg-[#ee2a31] transition-colors";

export default function Home() {
  const [menu, setMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [known, setKnown] = useState<Record<string, Product>>({});
  const [featured, setFeatured] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const remember = (list: Product[]) =>
    setKnown((k) => ({ ...k, ...Object.fromEntries(list.map((p) => [p.id, p])) }));

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (Array.isArray(saved)) setCart(saved);
    } catch {}

    getDocs(query(collection(db, "products"), where("featured", "==", true), limit(8)))
      .then((snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Product, "id">), id: d.id }));
        setFeatured(list);
        remember(list);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  // Load details for cart items that are not featured products.
  useEffect(() => {
    const missing = cart.filter((i) => !known[i.id]);
    if (!drawer || !missing.length) return;
    Promise.all(missing.map((i) => getDoc(doc(db, "products", i.id))))
      .then((snaps) =>
        remember(
          snaps.filter((s) => s.exists()).map((s) => ({ ...(s.data() as Omit<Product, "id">), id: s.id }))
        )
      )
      .catch(console.error);
  }, [drawer, cart, known]);

  function setQty(id: string, qty: number) {
    const stock = known[id]?.stock ?? Infinity;
    const q = Math.min(qty, stock);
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

  return (
    <main className={`${saira.className} min-h-screen overflow-x-hidden bg-black text-white`}>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/80 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center gap-6 px-5 lg:px-10">
          <Link href="/" className="flex shrink-0 items-center gap-3">
            <Image src="/logo.jpg" alt="Everything Aquatics" width={56} height={56} className="rounded-full" priority />
          </Link>
          <nav className="hidden gap-7 lg:flex">
            {links.map(([name, slug]) => (
              <Link key={slug} href={`/shop?category=${slug}`} className="text-white/70 hover:text-white">
                {name}
              </Link>
            ))}
          </nav>
          <form action="/shop" className="ml-auto hidden md:block">
            <input
              name="q"
              type="search"
              aria-label="Search products"
              placeholder="Search products"
              className="w-64 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm outline-none focus:border-[#ee2a31]"
            />
          </form>
          <button onClick={() => setDrawer(true)} className={`${red} ml-auto rounded-full px-5 py-2.5 font-semibold md:ml-0`}>
            Cart {count}
          </button>
          <button onClick={() => setMenu(!menu)} aria-expanded={menu} className="lg:hidden">
            {menu ? "Close" : "Menu"}
          </button>
        </div>
        {menu && (
          <nav className="grid grid-cols-2 border-t border-white/10 px-5 py-3 lg:hidden">
            {links.map(([name, slug]) => (
              <Link key={slug} href={`/shop?category=${slug}`} className="py-3 text-lg">
                {name}
              </Link>
            ))}
          </nav>
        )}
      </header>

      <section className="relative isolate flex min-h-[calc(100svh-80px)] flex-col justify-end lg:justify-center">
        <div className="relative -z-10 aspect-[1174/785] w-full lg:absolute lg:right-0 lg:top-1/2 lg:w-[68%] lg:max-w-[1100px] lg:-translate-y-1/2">
          <Image
            src="/hero.jpg"
            alt="Red angelfish among aquarium plants"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 68vw"
            className="object-cover [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_72%)]"
          />
        </div>
        <div className="mx-auto w-full max-w-[1440px] px-5 pb-14 lg:px-10 lg:pb-0">
          <h1 className="text-[clamp(3.2rem,9vw,8.5rem)] font-extrabold uppercase leading-[0.86] tracking-[-0.04em]">
            <span className="block">Everything</span>
            <span className="block text-[#e11b22]">Aquatics</span>
          </h1>
          <p className="mt-6 max-w-sm text-xl font-light text-white/80">
            Fish, plants and aquarium supplies. Order online.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/shop?category=fish" className={`${red} rounded-full px-9 py-4 font-semibold`}>
              Shop fish
            </Link>
            <Link href="/shop" className="rounded-full border border-white/30 px-9 py-4 font-semibold hover:bg-white hover:text-black">
              Shop everything
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-20 lg:px-10">
        <div className="grid auto-rows-[220px] grid-cols-2 gap-3 md:auto-rows-[300px] md:grid-cols-3">
          {tiles.map((t) => (
            <Link key={t.slug} href={`/shop?category=${t.slug}`} className={`group relative overflow-hidden rounded-2xl ${t.span}`}>
              <Image src={t.image} alt="" fill sizes="(max-width: 768px) 100vw, 66vw" className="object-cover transition duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
              <span className="absolute bottom-5 left-6 text-4xl font-extrabold uppercase md:text-5xl">{t.name}</span>
            </Link>
          ))}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {links.filter(([, s]) => !tiles.some((t) => t.slug === s)).map(([name, slug]) => (
            <Link key={slug} href={`/shop?category=${slug}`} className="rounded-2xl border border-white/10 bg-[#08150b] px-6 py-8 text-3xl font-extrabold uppercase hover:border-[#ee2a31]">
              {name}
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 pb-24 lg:px-10">
        <div className="flex items-end justify-between border-b border-white/15 pb-5">
          <h2 className="text-4xl font-extrabold uppercase md:text-6xl">Featured</h2>
          <Link href="/shop" className="text-[#ff4a50] hover:underline">View all</Link>
        </div>
        {!featured.length ? (
          <p role="status" className="py-16 text-center text-white/60">
            {status === "loading" ? "Loading products." : status === "error" ? "Products did not load. Refresh the page." : "No featured products yet."}
          </p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
            {featured.map((p) => (
              <article key={p.id} className="group flex flex-col">
                <Link href={`/product/${p.id}`}>
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-white/5">
                    <Image src={p.image || "/logo.jpg"} alt={p.name} fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover transition duration-700 group-hover:scale-105" />
                  </div>
                  <h3 className="mt-4 text-lg">{p.name}</h3>
                </Link>
                <p className="mb-3 text-2xl font-extrabold">{rand(p.price)}</p>
                <button
                  disabled={p.stock <= qtyOf(p.id)}
                  onClick={() => { setQty(p.id, qtyOf(p.id) + 1); setDrawer(true); }}
                  className="mt-auto rounded-full border border-white/25 py-3 font-semibold hover:bg-white hover:text-black disabled:pointer-events-none disabled:opacity-40"
                >
                  {p.stock <= 0 ? "Sold out" : p.stock <= qtyOf(p.id) ? "All in cart" : "Add to cart"}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="border-t border-white/10 px-5 py-10">
        <div className="mx-auto flex max-w-[1440px] flex-wrap justify-between gap-5 text-sm text-white/55">
          <p>© {new Date().getFullYear()} Everything Aquatics. Payments by PayFast.</p>
          <Link href="/login" className="hover:text-white">Staff sign in</Link>
          <a href="https://wa.me/27662385090" target="_blank" rel="noopener noreferrer" className="hover:text-white">
            Platform by AK Web Design
          </a>
        </div>
      </footer>

      {drawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button aria-label="Close cart" onClick={() => setDrawer(false)} className="flex-1 bg-black/70" />
          <aside role="dialog" aria-label="Cart" className="flex w-full max-w-md flex-col border-l border-white/10 bg-[#0b0b0b] p-6">
            <div className="flex justify-between">
              <h2 className="text-2xl font-extrabold uppercase">Your cart</h2>
              <button onClick={() => setDrawer(false)}>Close</button>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
              {!cart.length && <p className="text-white/60">Your cart is empty.</p>}
              {cart.map((i) => (
                <div key={i.id} className="flex justify-between gap-4 border-b border-white/10 py-4">
                  <div>
                    <p>{known[i.id]?.name ?? "Loading item"}</p>
                    <p className="font-semibold">{rand((known[i.id]?.price ?? 0) * i.qty)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button aria-label="Remove one" onClick={() => setQty(i.id, i.qty - 1)} className="h-9 w-9 rounded-full border border-white/20">−</button>
                    {i.qty}
                    <button aria-label="Add one" onClick={() => setQty(i.id, i.qty + 1)} className="h-9 w-9 rounded-full border border-white/20">+</button>
                  </div>
                </div>
              ))}
            </div>
            <p className="mb-4 flex justify-between text-xl font-extrabold">
              <span>Total</span>
              <span>{rand(total)}</span>
            </p>
            {cart.length > 0 && (
              <Link href="/checkout" className={`${red} rounded-full py-4 text-center font-semibold`}>
                Checkout
              </Link>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}