"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Saira } from "next/font/google";
import { Suspense, useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../lib/firebase";

const saira = Saira({ subsets: ["latin"], weight: ["400", "600", "800"] });
const CART_KEY = "ea_cart";

type Product = { id: string; name: string; price: number; stock: number; image?: string; category?: string };
type CartItem = { id: string; qty: number };

const categories = ["fish", "plants", "tanks", "equipment", "food", "decor"];
const rand = (n: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(n);

function Shop() {
  const router = useRouter();
  const params = useSearchParams();
  const category = params.get("category") || "";
  const search = params.get("q") || "";

  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (Array.isArray(saved)) setCart(saved);
    } catch {}

    getDocs(collection(db, "products"))
      .then((snap) => {
        setProducts(snap.docs.map((d) => ({ ...(d.data() as Omit<Product, "id">), id: d.id })));
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  const qtyOf = (id: string) => cart.find((i) => i.id === id)?.qty ?? 0;

  function setQty(id: string, qty: number) {
    const rest = cart.filter((i) => i.id !== id);
    const next =
      qty <= 0
        ? rest
        : cart.some((i) => i.id === id)
        ? cart.map((i) => (i.id === id ? { id, qty } : i))
        : [...cart, { id, qty }];
    setCart(next);
    localStorage.setItem(CART_KEY, JSON.stringify(next));
  }

  const shown = products.filter(
    (p) =>
      (!category || p.category === category) &&
      p.name.toLowerCase().includes(search.toLowerCase())
  );
  const lines = cart.flatMap((i) => {
    const p = products.find((x) => x.id === i.id);
    return p ? [{ ...p, qty: i.qty }] : [];
  });
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0);

  function go(nextCategory: string, q: string) {
    const url = new URLSearchParams();
    if (nextCategory) url.set("category", nextCategory);
    if (q) url.set("q", q);
    router.replace(`/shop?${url}`, { scroll: false });
  }

  return (
    <main className={`${saira.className} min-h-screen bg-neutral-100 pb-32 text-neutral-950`}>
      <header className="bg-black text-white">
        <div className="mx-auto flex max-w-[1320px] items-center gap-4 px-4 py-3">
          <Link href="/">
            <Image src="/logo.jpg" alt="Home" width={56} height={56} className="rounded-full" />
          </Link>
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search products"
            value={search}
            onChange={(e) => go(category, e.target.value)}
            className="ml-auto w-full max-w-md rounded-full bg-white px-5 py-3 text-sm text-black"
          />
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-4 py-8">
        <h1 className="text-4xl font-extrabold capitalize">{category || "All products"}</h1>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
          {["", ...categories].map((c) => (
            <button
              key={c}
              onClick={() => go(c, search)}
              aria-pressed={category === c}
              className={`shrink-0 rounded-full border px-5 py-2 font-semibold capitalize ${
                category === c ? "border-black bg-black text-white" : "border-neutral-300 bg-white"
              }`}
            >
              {c || "All"}
            </button>
          ))}
        </div>

        {!shown.length ? (
          <p role="status" className="py-20 text-center text-neutral-600">
            {status === "loading" ? "Loading products." : status === "error" ? "Products did not load. Refresh the page." : "No products found."}
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
            {shown.map((p) => (
              <article key={p.id} className="flex flex-col rounded-2xl bg-white p-3">
                <div className="relative aspect-square overflow-hidden rounded-xl bg-neutral-200">
                  <Image src={p.image || "/logo.jpg"} alt={p.name} fill sizes="(max-width: 1024px) 50vw, 25vw" className="object-cover" />
                </div>
                <h2 className="mt-3">{p.name}</h2>
                <p className="mb-3 text-xl font-extrabold">{rand(p.price)}</p>
                <button
                  disabled={p.stock <= qtyOf(p.id)}
                  onClick={() => setQty(p.id, qtyOf(p.id) + 1)}
                  className="mt-auto rounded-full bg-[#c90f17] py-3 font-semibold text-white disabled:bg-neutral-300 disabled:text-neutral-600"
                >
                  {p.stock <= 0 ? "Sold out" : p.stock <= qtyOf(p.id) ? "All in cart" : "Add to cart"}
                </button>
              </article>
            ))}
          </div>
        )}
      </div>

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 bg-black p-4 text-white">
          <div className="mx-auto max-w-2xl">
            {open && (
              <ul className="mb-3 max-h-[50vh] overflow-y-auto">
                {lines.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 border-b border-white/15 py-3">
                    <span className="flex-1">{l.name}</span>
                    <button aria-label="Remove one" onClick={() => setQty(l.id, l.qty - 1)} className="h-9 w-9 rounded-full border border-white/30">−</button>
                    <span>{l.qty}</span>
                    <button aria-label="Add one" disabled={l.qty >= l.stock} onClick={() => setQty(l.id, l.qty + 1)} className="h-9 w-9 rounded-full border border-white/30 disabled:opacity-40">+</button>
                  </li>
                ))}
              </ul>
            )}
            <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full justify-between rounded-full bg-[#c90f17] px-6 py-4 font-semibold">
              <span>{open ? "Hide cart" : "View cart"} ({count})</span>
              <span>{rand(total)}</span>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default function ShopPage() {
  return (
    <Suspense>
      <Shop />
    </Suspense>
  );
}