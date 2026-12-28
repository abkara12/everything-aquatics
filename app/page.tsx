"use client";

import Image from "next/image";
import Link from "next/link";
import { Saira } from "next/font/google";
import { useEffect, useState } from "react";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "./lib/firebase";

const saira = Saira({ subsets: ["latin"], weight: ["400", "500", "600", "800"] });

const CART_KEY = "ea_cart";

type Product = {
  id: string;
  name: string;
  price: number; // Rands
  image?: string; // path in /public, e.g. /products/angelfish.jpg
  stock: number;
};

type CartItem = { id: string; qty: number };

// The cart and checkout pages must use this same key and shape.
function readCart(): CartItem[] {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

const rand = (n: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(n);

const categories = [
  { slug: "fish", name: "Fish", text: "Freshwater fish for every tank." },
  { slug: "plants", name: "Plants", text: "Live plants for aquascaping." },
  { slug: "tanks", name: "Tanks", text: "Aquariums and stands." },
  { slug: "equipment", name: "Equipment", text: "Filters, heaters and lights." },
  { slug: "food", name: "Food", text: "Daily and speciality feeds." },
  { slug: "decor", name: "Decor", text: "Wood, rock and substrate." },
];

const nav = [
  { href: "/shop", label: "Shop all" },
  { href: "/shop?category=fish", label: "Fish" },
  { href: "/shop?category=plants", label: "Plants" },
  { href: "/shop?category=equipment", label: "Equipment" },
];

const button =
  "inline-flex h-12 items-center justify-center rounded-md px-7 font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    setCart(readCart());

    async function load() {
      try {
        const snap = await getDocs(
          query(collection(db, "products"), where("featured", "==", true), limit(8))
        );
        setProducts(snap.docs.map((d) => ({ ...(d.data() as Omit<Product, "id">), id: d.id })));
        setStatus("ready");
      } catch (error) {
        console.error("Failed to load products:", error);
        setStatus("error");
      }
    }

    load();
  }, []);

  const qtyInCart = (id: string) => cart.find((i) => i.id === id)?.qty ?? 0;
  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);

  function addToCart(p: Product) {
    const current = readCart();
    const found = current.find((i) => i.id === p.id);
    if (found && found.qty >= p.stock) return;

    const next = found
      ? current.map((i) => (i.id === p.id ? { ...i, qty: i.qty + 1 } : i))
      : [...current, { id: p.id, qty: 1 }];

    localStorage.setItem(CART_KEY, JSON.stringify(next));
    setCart(next);
  }

  return (
    <main className={`${saira.className} min-h-screen overflow-x-hidden bg-black text-white`}>
      <header className="sticky top-0 z-50 border-b border-[#d5141b]/50 bg-black/95 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5">
          <Link href="/" className="flex items-center gap-3">
            <Image src="/logo.jpg" alt="Everything Aquatics" width={56} height={56} className="rounded-full" priority />
            <span className="hidden text-lg font-extrabold lowercase sm:block">
              everything <span className="text-[#ee2a31]">aquatics</span>
            </span>
          </Link>

          <nav className="hidden gap-8 md:flex">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="font-medium text-white/80 hover:text-white">
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/cart" className={`${button} !h-11 !px-4 bg-[#d5141b] hover:bg-[#b51016]`}>
              Cart ({cartCount})
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              className={`${button} !h-11 !px-4 border border-white/25 md:hidden`}
            >
              {menuOpen ? "Close" : "Menu"}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav className="border-t border-white/10 px-5 py-2 md:hidden">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="block py-3 text-lg font-medium">
                {n.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {/* HERO */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 lg:grid-cols-2 lg:py-20">
        <div className="order-2 text-center lg:order-1 lg:text-left">
          <h1 className="text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl">
            Fish, plants and everything for your tank.
          </h1>
          <p className="mx-auto mt-6 max-w-md text-lg text-white/70 lg:mx-0">
            Shop online. Pay securely with PayFast.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Link href="/shop?category=fish" className={`${button} bg-[#d5141b] hover:bg-[#b51016]`}>
              Shop fish
            </Link>
            <Link href="/shop" className={`${button} border border-white/30 hover:bg-white/10`}>
              Shop all products
            </Link>
          </div>
        </div>

        <div className="order-1 flex justify-center lg:order-2">
          <Image
            src="/logo.jpg"
            alt="Red angelfish in a planted aquarium"
            width={620}
            height={620}
            sizes="(max-width: 1024px) 90vw, 620px"
            className="h-auto w-full max-w-[620px] rounded-full shadow-[0_0_120px_rgba(213,20,27,0.35)]"
            priority
          />
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="border-y border-white/10 bg-[#07140a]">
        <div className="mx-auto max-w-7xl px-5 py-16">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Shop by category</h2>
          <div className="mt-8 grid grid-cols-2 gap-px bg-white/15 lg:grid-cols-3">
            {categories.map((c) => (
              <Link
                key={c.slug}
                href={`/shop?category=${c.slug}`}
                className="bg-[#07140a] p-5 transition hover:bg-[#d5141b] focus-visible:bg-[#d5141b] sm:p-8"
              >
                <span className="block text-2xl font-extrabold sm:text-3xl">{c.name}</span>
                <span className="mt-2 block text-sm text-white/70">{c.text}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED PRODUCTS */}
      <section className="mx-auto max-w-7xl px-5 py-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Featured</h2>
          <Link href="/shop" className="font-semibold text-[#ff4a50] hover:underline">
            View all
          </Link>
        </div>

        {status !== "ready" || products.length === 0 ? (
          <p role="status" className="mt-8 rounded-md border border-white/15 p-8 text-center text-white/70">
            {status === "loading" && "Loading products."}
            {status === "error" && "Products did not load. Refresh the page."}
            {status === "ready" && "No featured products yet. View all products."}
          </p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {products.map((p) => {
              const soldOut = p.stock <= 0;
              const maxed = !soldOut && qtyInCart(p.id) >= p.stock;
              return (
                <article key={p.id} className="flex flex-col">
                  <Link href={`/product/${p.id}`}>
                    <div className="relative aspect-square overflow-hidden rounded-lg bg-white/5">
                      <Image
                        src={p.image || "/logo.jpg"}
                        alt={p.name}
                        fill
                        sizes="(max-width: 1024px) 50vw, 25vw"
                        className="object-cover"
                      />
                    </div>
                    <h3 className="mt-3 font-semibold">{p.name}</h3>
                  </Link>
                  <p className="mb-3 mt-1 text-xl font-extrabold">{rand(p.price)}</p>
                  <button
                    type="button"
                    onClick={() => addToCart(p)}
                    disabled={soldOut || maxed}
                    className={`${button} mt-auto !h-11 !px-3 bg-white text-black hover:bg-[#d5141b] hover:text-white disabled:pointer-events-none disabled:opacity-40`}
                  >
                    {soldOut ? "Sold out" : maxed ? "All in cart" : "Add to cart"}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* HOW TO ORDER */}
      <section className="border-t border-white/10">
        <div className="mx-auto max-w-7xl px-5 py-16">
          <h2 className="text-3xl font-extrabold sm:text-4xl">How to order</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {[
              ["1. Choose", "Add fish and supplies to your cart."],
              ["2. Pay", "Check out securely with PayFast."],
              ["3. Receive", "We confirm your order and arrange handover."],
            ].map(([title, text]) => (
              <li key={title} className="border-l-4 border-[#d5141b] pl-5">
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="mt-2 text-white/70">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="border-t border-[#d5141b]/50">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 text-sm text-white/60 md:flex-row md:justify-between">
          <p>© {new Date().getFullYear()} Everything Aquatics</p>
          <div className="flex flex-wrap gap-6">
            <Link href="/shop" className="hover:text-white">Shop</Link>
            <Link href="/cart" className="hover:text-white">Cart</Link>
            <Link href="/login" className="hover:text-white">Staff sign in</Link>
          </div>
          <a href="https://wa.me/27662385090" target="_blank" rel="noopener noreferrer" className="hover:text-white">
            Platform by AK Web Design
          </a>
        </div>
      </footer>
    </main>
  );
}