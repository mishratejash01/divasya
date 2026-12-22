"use client";

import { useMemo, useRef, useState, type CSSProperties } from "react";
import { CaretLeft, CaretRight, Minus, Plus, Trash } from "@phosphor-icons/react";
import { useApp } from "../app-context";
import { cx } from "../ui";
import { PageHeader } from "../page-header";
import { Iconify } from "../iconify";
import { BottomSheet } from "../bottom-sheet/bottom-sheet";
import {
  IconMala, IconStar, IconWheel, IconLotus, IconFlower, IconJournal, IconComponent,
} from "../icons";
import {
  useShop, useCart, getCategories, getProducts, getShopConfig,
  money, discountPct, shippingFor,
  Product, ShopCategory, ShopConfig, CartApi, CartLine,
} from "@/lib/shop";
import { shareToWhatsApp } from "@/lib/share";
import { shortAbout } from "@/lib/share-text";
import s from "./shop.module.css";

const STORE_GRAD = "linear-gradient(135deg, #8A3B08 0%, #4E1F03 100%)";
const STORE_SHADOW = "rgba(78,31,3,0.30)";

/* Each category carries a mark. A product with no photograph shows its
   category's mark on the soft field, rather than a grey box or a broken image. */
const CAT_ICON: Record<string, IconComponent> = {
  rudraksha: IconMala, rashi: IconStar, mulank: IconWheel,
  bracelets: IconLotus, malas: IconMala, anklets: IconFlower, studio: IconJournal,
};
const markFor = (p: Product): IconComponent => CAT_ICON[p.category_id] ?? IconLotus;

function ProductMark({ product, size = 30, fit = "cover" }: { product: Product; size?: number; fit?: "cover" | "contain" }) {
  const Icon = markFor(product);
  const img = product.images?.[0];
  if (img) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={img} alt={product.name} className={cx("h-full w-full", fit === "contain" ? "object-contain" : "object-cover")} />;
  }
  return (
    <div className="grid h-full w-full place-items-center" style={{ background: "rgba(0,0,0,0.035)" }}>
      <Icon size={size} strokeWidth={1.4} className="text-[var(--bhagwa)]" />
    </div>
  );
}

/** Ask Cloudinary for a sized, auto-format copy of an untransformed upload. */
const cld = (url: string, w: number): string =>
  url.replace(/(res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/)/, `$1f_auto,q_auto,w_${w}/$2`);

/** Copy is written by people: keep the dot separator and "Govt" off the screen. */
const clean = (t: string): string => t.replace(/\s*·\s*/g, ", ").replace(/\bGovt\b\.?/gi, "Government");

/** A product photo, or its category mark when it has none. */
function Shot({ product, index = 0, w, size = 34, className }: {
  product: Product; index?: number; w: number; size?: number; className?: string;
}) {
  const img = product.images?.[index];
  if (img) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={cld(img, w)} alt={product.name} loading="lazy" decoding="async" className={className} />;
  }
  const Icon = markFor(product);
  return <span className={cx(s.mark, className)}><Icon size={size} strokeWidth={1.4} /></span>;
}

const countLabel = (n: number) => (n > 99 ? "99+" : String(n));

/* ------------------------------------------------------------- buy actions */
/* One set of cart actions for the grid and the product page. The cart lives in
   the database against a user id, so cart.add is a silent no-op when signed
   out: ask for sign-in at the tap instead of failing quietly. */
function useBuy(cart: CartApi) {
  const { go, haptic, user } = useApp();
  const [busy, setBusy] = useState<string | null>(null);

  const lineFor = (productId: string): CartLine | undefined =>
    cart.lines.find((l) => l.product.id === productId);

  const add = async (p: Product) => {
    haptic(10);
    if (!user) { go("signin"); return; }
    if (busy) return;
    setBusy(p.id);
    try { await cart.add(p.id, 1); } finally { setBusy(null); }
  };

  const step = async (line: CartLine, qty: number) => {
    haptic(6);
    if (busy) return;
    setBusy(line.product.id);
    try { await cart.setQty(line.id, qty); } finally { setBusy(null); }
  };

  // Buy now: put it in the cart (once) and go straight to checkout.
  const buyNow = async (p: Product) => {
    haptic(12);
    if (!user) { go("signin"); return; }
    if (busy) return;
    setBusy(p.id);
    try { if (!lineFor(p.id)) await cart.add(p.id, 1); } finally { setBusy(null); }
    go("checkout");
  };

  return { busy, lineFor, add, step, buyNow };
}

/* ----------------------------------------------------------------- filters */
type Filters = { cat: string[]; price: string | null; off: number; best: boolean };
type Sort = "pop" | "asc" | "desc" | "off";
type Pane = "cat" | "price" | "off" | "more";

const NO_FILTERS: Filters = { cat: [], price: null, off: 0, best: false };
const PRICES: { v: string; label: string }[] = [
  { v: "0-799", label: "Under ₹800" },
  { v: "0-999", label: "Under ₹1,000" },
  { v: "1000-4999", label: "₹1,000 to ₹4,999" },
  { v: "5000-99999999", label: "₹5,000 and above" },
];
const OFFS = [30, 40, 50];
const SORTS: { v: Sort; label: string; chip: string }[] = [
  { v: "pop", label: "Popularity", chip: "Sort" },
  { v: "asc", label: "Price, low to high", chip: "Price ↑" },
  { v: "desc", label: "Price, high to low", chip: "Price ↓" },
  { v: "off", label: "Biggest discount", chip: "Discount" },
];
const PANES: { id: Pane; label: string }[] = [
  { id: "cat", label: "Category" },
  { id: "price", label: "Price" },
  { id: "off", label: "Discount" },
  { id: "more", label: "More" },
];

const offOf = (p: Product) => discountPct(p.price, p.mrp) ?? 0;

function matches(p: Product, f: Filters): boolean {
  if (f.cat.length && !f.cat.includes(p.category_id)) return false;
  if (f.price) {
    const [lo, hi] = f.price.split("-").map(Number);
    if (p.price < lo || p.price > hi) return false;
  }
  if (f.off && offOf(p) < f.off) return false;
  if (f.best && !p.is_bestseller) return false;
  return true;
}
const activeCount = (f: Filters) => f.cat.length + (f.price ? 1 : 0) + (f.off ? 1 : 0) + (f.best ? 1 : 0);
const productsLabel = (n: number) => (n === 1 ? `${n} product` : `${n} products`);

const SHEET_STYLE = { "--sheet-bg": "#FFFFFF", "--sheet-grab": "#D1D1D6", "--sheet-scrim": "rgba(0,0,0,.32)" } as CSSProperties;

/* ------------------------------------------------------------------ shop */
export function ShopScreen() {
  const { screen, back, go, haptic } = useApp();
  const cats = useShop<ShopCategory[]>(getCategories, []);
  const products = useShop<Product[]>(getProducts, []);
  const cfg = useShop<ShopConfig | null>(getShopConfig, null);
  const cart = useCart();
  const buy = useBuy(cart);

  // The hub opens the store on a shelf: "best", a category id, or everything.
  const [f, setF] = useState<Filters>(() => {
    const c = screen.params?.cat as string | undefined;
    if (!c || c === "all") return NO_FILTERS;
    if (c === "best") return { ...NO_FILTERS, best: true };
    return { ...NO_FILTERS, cat: [c] };
  });
  const [sort, setSort] = useState<Sort>("pop");
  const [sheet, setSheet] = useState<"filter" | "sort" | null>(null);
  const [draft, setDraft] = useState<Filters>(NO_FILTERS);
  const [pane, setPane] = useState<Pane>("cat");

  const shown = useMemo(() => {
    const list = products.filter((p) => matches(p, f));
    if (sort === "asc") return [...list].sort((a, b) => a.price - b.price);
    if (sort === "desc") return [...list].sort((a, b) => b.price - a.price);
    if (sort === "off") return [...list].sort((a, b) => offOf(b) - offOf(a));
    return list;
  }, [products, f, sort]);

  const catCount = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of products) m[p.category_id] = (m[p.category_id] ?? 0) + 1;
    return m;
  }, [products]);

  const n = activeCount(f);
  const draftShown = products.filter((p) => matches(p, draft)).length;
  const sortChip = SORTS.find((x) => x.v === sort)?.chip ?? "Sort";

  const toggleCat = (x: Filters, id: string): Filters =>
    ({ ...x, cat: x.cat.includes(id) ? x.cat.filter((c) => c !== id) : [...x.cat, id] });

  const quick = (fn: (x: Filters) => Filters) => { haptic(4); setF(fn); };
  const openFilters = () => { haptic(6); setDraft(f); setSheet("filter"); };
  const clearAll = () => { haptic(6); setDraft(NO_FILTERS); setF(NO_FILTERS); };
  const paneHas: Record<Pane, boolean> = {
    cat: draft.cat.length > 0, price: !!draft.price, off: draft.off > 0, more: draft.best,
  };

  const freeAbove = cfg?.shipping.free_above ?? 0;
  const shipLine = cfg
    ? (freeAbove > 0 ? `Free delivery on orders above ${money(freeAbove)}` : "Free delivery on every order")
    : null;

  return (
    <div className={s.screen}>
      <div className={s.head}>
        <button onClick={back} aria-label="Back" className={s.back}><CaretLeft size={22} weight="bold" /></button>
        <div className={s.title}>Store</div>
        <button
          onClick={() => { haptic(6); go("cart"); }}
          aria-label={cart.count > 0 ? (cart.count === 1 ? `Cart, ${cart.count} item` : `Cart, ${cart.count} items`) : "Cart"}
          className={s.cart}
        >
          <Iconify icon="solar:cart-large-2-linear" width={24} />
          {cart.count > 0 && <i className={s.count}>{countLabel(cart.count)}</i>}
        </button>
      </div>

      <div className={cx(s.chips, "no-scrollbar")}>
        <button className={cx(s.chip, n > 0 && s.on)} onClick={openFilters}>
          <Iconify icon="solar:tuning-2-linear" width={16} />Filters
          {n > 0 && <i className={s.fcount}>{n}</i>}
        </button>
        <button className={cx(s.chip, sort !== "pop" && s.on)} onClick={() => { haptic(6); setSheet("sort"); }}>
          <Iconify icon="solar:sort-vertical-linear" width={16} />{sortChip}
        </button>
        <span className={s.vsep} />
        <button className={cx(s.chip, f.best && s.on)} onClick={() => quick((x) => ({ ...x, best: !x.best }))}>Bestseller</button>
        <button
          className={cx(s.chip, f.price === "0-999" && s.on)}
          onClick={() => quick((x) => ({ ...x, price: x.price === "0-999" ? null : "0-999" }))}
        >
          Under ₹999
        </button>
        <button className={cx(s.chip, f.off === 50 && s.on)} onClick={() => quick((x) => ({ ...x, off: x.off === 50 ? 0 : 50 }))}>
          50% off or more
        </button>
        {cats.map((c) => (
          <button key={c.id} className={cx(s.chip, f.cat.includes(c.id) && s.on)} onClick={() => quick((x) => toggleCat(x, c.id))}>
            {clean(c.name)}
          </button>
        ))}
      </div>

      <div className={cx(s.scroll, "no-scrollbar")}>
        {shown.length > 0 ? (
          <div className={s.grid}>
            {shown.map((p) => {
              const line = buy.lineFor(p.id);
              const off = discountPct(p.price, p.mrp);
              const open = () => { haptic(6); go("product", { slug: p.slug }); };
              return (
                <div key={p.id} className={s.card}>
                  <button className={s.open} onClick={open}>
                    <div className={s.img}>
                      {p.is_bestseller && <span className={s.tag}>Bestseller</span>}
                      <Shot product={p} w={600} />
                    </div>
                    <div className={s.name}>{clean(p.name)}</div>
                  </button>
                  <div className={s.price}>
                    <b>{money(p.price)}</b>
                    {off && p.mrp ? <><s>{money(p.mrp)}</s><em>{off}% off</em></> : null}
                  </div>
                  <div className={s.actions}>
                    {line ? (
                      <div className={s.step}>
                        <button
                          onClick={() => buy.step(line, line.qty - 1)}
                          aria-label={line.qty === 1 ? "Remove from cart" : "One fewer"}
                        >
                          {line.qty === 1 ? <Iconify icon="solar:trash-bin-minimalistic-linear" width={16} /> : "−"}
                        </button>
                        <span>{line.qty}</span>
                        <button onClick={() => buy.step(line, line.qty + 1)} aria-label="One more">+</button>
                      </div>
                    ) : (
                      <button className={s.add} onClick={() => buy.add(p)} disabled={buy.busy === p.id}>
                        <Iconify icon="solar:cart-large-2-linear" width={16} />Add
                      </button>
                    )}
                    <button className={s.buy} onClick={() => buy.buyNow(p)}>Buy now</button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : products.length > 0 ? (
          <div className={s.empty}>
            No products match these filters.
            <button onClick={clearAll}>Clear filters</button>
          </div>
        ) : (
          <div className={s.empty}>Opening the store…</div>
        )}

        {shipLine && shown.length > 0 && (
          <div className={s.ship}>
            <Iconify icon="solar:delivery-linear" width={15} /> {shipLine}
          </div>
        )}
      </div>

      {/* Sort sheet: picking one applies it and closes */}
      <BottomSheet open={sheet === "sort"} onClose={() => setSheet(null)} className={s.sheet} style={SHEET_STYLE}>
        <div className={s.shTitle}>Sort by</div>
        {SORTS.map((o) => (
          <label key={o.v} className={s.radio}>
            <input
              type="radio" name="shop-sort" value={o.v} checked={sort === o.v}
              onChange={() => { haptic(4); setSort(o.v); setSheet(null); }}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </BottomSheet>

      {/* Filter sheet: groups on the left, options on the right. It edits a
          draft; "Show N products" commits it. */}
      <BottomSheet open={sheet === "filter"} onClose={() => setSheet(null)} className={cx(s.sheet, s.sheetTall)} style={SHEET_STYLE}>
        <div className={s.shTop}>
          <div className={s.shTitle}>Filters</div>
          <button className={s.shClear} onClick={clearAll}>Clear all</button>
        </div>
        <div className={s.split}>
          <div className={cx(s.tabs, "no-scrollbar")}>
            {PANES.map((t) => (
              <button
                key={t.id}
                className={cx(pane === t.id && s.on, paneHas[t.id] && s.has)}
                onClick={() => { haptic(4); setPane(t.id); }}
              >
                {t.label}<i />
              </button>
            ))}
          </div>
          <div className={cx(s.panes, "no-scrollbar")}>
            {pane === "cat" && cats.map((c) => (
              <label key={c.id} className={s.check}>
                <input type="checkbox" checked={draft.cat.includes(c.id)} onChange={() => setDraft((x) => toggleCat(x, c.id))} />
                <span>{clean(c.name)}</span><em>{catCount[c.id] ?? 0}</em>
              </label>
            ))}
            {/* a tapped option that was already on turns off, so a band can be cleared */}
            {pane === "price" && PRICES.map((o) => (
              <label key={o.v} className={s.check}>
                <input
                  type="radio" name="shop-price" checked={draft.price === o.v} onChange={() => {}}
                  onClick={() => setDraft((x) => ({ ...x, price: x.price === o.v ? null : o.v }))}
                />
                <span>{o.label}</span>
              </label>
            ))}
            {pane === "off" && OFFS.map((v) => (
              <label key={v} className={s.check}>
                <input
                  type="radio" name="shop-off" checked={draft.off === v} onChange={() => {}}
                  onClick={() => setDraft((x) => ({ ...x, off: x.off === v ? 0 : v }))}
                />
                <span>{v}% or more</span>
              </label>
            ))}
            {pane === "more" && (
              <label className={s.check}>
                <input type="checkbox" checked={draft.best} onChange={() => setDraft((x) => ({ ...x, best: !x.best }))} />
                <span>Bestsellers only</span>
              </label>
            )}
          </div>
        </div>
        <div className={s.shFoot}>
          <button className={s.apply} onClick={() => { haptic(8); setF(draft); setSheet(null); }}>
            Show {productsLabel(draftShown)}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}

/* --------------------------------------------------------------- product */
export function ProductScreen() {
  const { screen, back } = useApp();
  const slug = (screen.params?.slug as string) || "";
  const products = useShop<Product[]>(getProducts, []);
  const cfg = useShop<ShopConfig | null>(getShopConfig, null);
  const cart = useCart();

  const p = products.find((x) => x.slug === slug);

  if (!p) {
    return (
      <div className={s.screen}>
        <div className={s.top}>
          <button onClick={back} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
        </div>
        <div className={s.notice}>{products.length ? "This item is no longer listed." : "Loading…"}</div>
      </div>
    );
  }

  // Keyed by product, so a tap in "You may also like" opens at the top with
  // the first photo.
  return <ProductView key={p.id} p={p} products={products} cfg={cfg} cart={cart} />;
}

function ProductView({ p, products, cfg, cart }: {
  p: Product; products: Product[]; cfg: ShopConfig | null; cart: CartApi;
}) {
  const { back, go, haptic } = useApp();
  const buy = useBuy(cart);
  const [idx, setIdx] = useState(0);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [titled, setTitled] = useState(false);
  const slidesRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const images = p.images ?? [];
  const off = discountPct(p.price, p.mrp);
  const line = buy.lineFor(p.id);
  const name = clean(p.name);
  const about = p.description ? clean(p.description) : "";

  const also = useMemo(() => {
    const others = products.filter((x) => x.id !== p.id);
    return [
      ...others.filter((x) => x.category_id === p.category_id),
      ...others.filter((x) => x.category_id !== p.category_id),
    ].slice(0, 8);
  }, [products, p]);

  const share = () => {
    haptic(8);
    const price = off ? `${money(p.price)} (${off}% off)` : money(p.price);
    shareToWhatsApp(`${name}\n${price}${about ? `\n\n${shortAbout(about)}` : ""}`);
  };

  const freeAbove = cfg?.shipping.free_above ?? 0;
  const delivery: { title: string; sub: string } = p.is_digital
    ? { title: "Delivered to your account", sub: "As soon as the payment clears." }
    : cfg && freeAbove > 0
      ? {
          title: `Free delivery above ${money(freeAbove)}`,
          sub: `Else ${money(cfg.shipping.flat_fee)}. ${clean(cfg.copy.shipping_note)}`,
        }
      : { title: "Free delivery", sub: clean(cfg?.copy.shipping_note || "Ships across India.") };

  return (
    <div className={s.screen}>
      <div className={cx(s.top, titled && s.titled)}>
        <button onClick={back} aria-label="Back"><CaretLeft size={20} weight="bold" /></button>
        <span className={s.topTitle}>{name}</span>
        <button onClick={share} aria-label="Share on WhatsApp"><Iconify icon="solar:share-linear" width={20} /></button>
        <button
          onClick={() => { haptic(6); go("cart"); }}
          aria-label={cart.count > 0 ? (cart.count === 1 ? `Cart, ${cart.count} item` : `Cart, ${cart.count} items`) : "Cart"}
        >
          <Iconify icon="solar:cart-large-2-linear" width={20} />
          {cart.count > 0 && <i className={s.count}>{countLabel(cart.count)}</i>}
        </button>
      </div>

      <div
        className={cx(s.pdScroll, "no-scrollbar")}
        onScroll={(e) => {
          const t = titleRef.current;
          if (t) setTitled(e.currentTarget.scrollTop > t.offsetTop + t.offsetHeight);
        }}
      >
        <div className={s.pdInner}>
          <div className={s.gallery}>
            <div
              ref={slidesRef}
              className={cx(s.slides, "no-scrollbar")}
              onScroll={(e) => {
                const el = e.currentTarget;
                if (el.clientWidth) setIdx(Math.round(el.scrollLeft / el.clientWidth));
              }}
            >
              {images.length > 0
                ? images.map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={src + i} src={cld(src, 800)} alt={i === 0 ? name : ""} loading={i === 0 ? "eager" : "lazy"} decoding="async" />
                  ))
                : <Shot product={p} w={800} size={64} className={s.slideMark} />}
            </div>
            {images.length > 1 && <span className={s.counter}>{idx + 1} / {images.length}</span>}
          </div>

          {images.length > 1 && (
            <div className={cx(s.thumbs, "no-scrollbar")}>
              {images.map((src, j) => (
                <button
                  key={src + j}
                  className={cx(idx === j && s.on)}
                  aria-label={`Photo ${j + 1}`}
                  onClick={() => {
                    haptic(4);
                    const el = slidesRef.current;
                    if (el) el.scrollTo({ left: j * el.clientWidth, behavior: "smooth" });
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={cld(src, 160)} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          )}

          <div className={s.body}>
            {p.is_bestseller && <span className={cx(s.tag, s.tagStatic)}>Bestseller</span>}
            <h1 ref={titleRef} className={s.pdTitle}>{name}</h1>
            {p.subtitle && <div className={s.pdSub}>{clean(p.subtitle)}</div>}

            {off && p.mrp ? (
              <>
                <div className={s.special}>Special price</div>
                <div className={s.pdPrice}>
                  <em><Iconify icon="ph:arrow-down-bold" width={14} />{off}%</em>
                  <s>{money(p.mrp)}</s>
                  <b>{money(p.price)}</b>
                </div>
              </>
            ) : (
              <div className={cx(s.pdPrice, s.noSpecial)}><b>{money(p.price)}</b></div>
            )}
            <div className={s.tax}>Inclusive of all taxes</div>
            {off && p.mrp ? (
              <div className={s.save}>
                <Iconify icon="solar:tag-price-bold" width={16} />
                <span>You save <b>{money(p.mrp - p.price)}</b> on this item</span>
              </div>
            ) : null}

            <div className={s.list}>
              {(p.badges ?? []).map((b) => (
                <div key={b} className={s.li}>
                  <span className={cx(s.ic, s.icGood)}><Iconify icon="solar:verified-check-bold" width={18} /></span>
                  <div><b>{clean(b)}</b></div>
                </div>
              ))}
              <div className={s.li}>
                <span className={s.ic}><Iconify icon="solar:box-minimalistic-bold" width={18} /></span>
                <div><b>{delivery.title}</b><small>{delivery.sub}</small></div>
              </div>
              <div className={s.li}>
                <span className={s.ic}><Iconify icon="solar:shield-check-bold" width={18} /></span>
                <div><b>Secure payment</b><small>UPI, cards and netbanking via Razorpay</small></div>
              </div>
            </div>

            {about && (
              <>
                <h2 className={s.h2}>About this product</h2>
                <p className={cx(s.p, !aboutOpen && s.clamp)}>{about}</p>
                {about.length > 160 && (
                  <button className={s.more} onClick={() => { haptic(4); setAboutOpen((o) => !o); }}>
                    {aboutOpen ? "Show less" : "Read more"}
                  </button>
                )}
              </>
            )}

            {also.length > 0 && (
              <>
                <h2 className={s.h2}>You may also like</h2>
                <div className={cx(s.also, "no-scrollbar")}>
                  {also.map((x) => (
                    <button key={x.id} className={s.mini} onClick={() => { haptic(6); go("product", { slug: x.slug }); }}>
                      <div className={s.miniImg}><Shot product={x} w={400} size={28} /></div>
                      <div className={s.miniName}>{clean(x.name)}</div>
                      <div className={s.miniPrice}>
                        <b>{money(x.price)}</b>
                        {x.mrp && x.mrp > x.price ? <s>{money(x.mrp)}</s> : null}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Buy bar, pinned above the tab bar. */}
      <div className={cx(s.bar, "above-tabbar")}>
        {line ? (
          <div className={s.pdStep}>
            <button onClick={() => buy.step(line, line.qty - 1)} aria-label={line.qty === 1 ? "Remove from cart" : "One fewer"}>
              {line.qty === 1 ? <Iconify icon="solar:trash-bin-minimalistic-linear" width={18} /> : "−"}
            </button>
            <span>{line.qty}</span>
            <button onClick={() => buy.step(line, line.qty + 1)} aria-label="One more">+</button>
          </div>
        ) : (
          <button className={s.pdAdd} onClick={() => buy.add(p)} disabled={buy.busy === p.id}>
            <Iconify icon="solar:cart-large-2-linear" width={19} />Add to cart
          </button>
        )}
        <button className={s.pdBuy} onClick={() => buy.buyNow(p)}>Buy now</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ cart */
export function CartScreen() {
  const { back, go, haptic } = useApp();
  const cart = useCart();
  const cfg = useShop<ShopConfig | null>(getShopConfig, null);

  const shipping = cfg ? shippingFor(cart.subtotal, cfg) : 0;
  const total = cart.subtotal + shipping;

  return (
    <div className="h-full overflow-y-auto no-scrollbar screen-bottom">
      <PageHeader title="Your cart" onBack={back} gradient={STORE_GRAD} shadow={STORE_SHADOW} />

      {cart.lines.length === 0 ? (
        <div className="gutter pt-6">
          <div className="flex flex-col items-center rounded-2xl surface p-6 text-center">
            {!cart.loading && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/spot/cart.webp" alt="" className="mb-3 h-28 w-28 object-contain" />
            )}
            <div className="text-[12.5px] text-ink">{cart.loading ? "Loading…" : "Your cart is empty."}</div>
            {!cart.loading && (
              <button onClick={() => go("shop")} className="mt-3 rounded-full px-4 py-2 text-[11.5px] btn-saffron">
                Browse the store
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="gutter pt-2">
            <section className="overflow-hidden rounded-2xl surface">
              {cart.lines.map((l, i) => (
                <div
                  key={l.id}
                  className="flex items-center gap-2.5 p-2.5"
                  style={{ borderTop: i ? "1px solid var(--line)" : undefined }}
                >
                  <button
                    onClick={() => go("product", { slug: l.product.slug })}
                    className="h-14 w-14 shrink-0 overflow-hidden rounded-[6px]"
                  >
                    <ProductMark product={l.product} size={22} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-[11.5px] leading-tight text-ink">{l.product.name}</div>
                    <div className="mt-0.5 tnum text-[11px] text-muted">{money(l.product.price)}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => { haptic(4); cart.setQty(l.id, l.qty - 1); }}
                      className="grid h-7 w-7 place-items-center rounded-[4px]"
                      style={{ background: "var(--surface-2)" }}
                      aria-label="One fewer"
                    >
                      {l.qty === 1 ? <Trash size={12} className="text-ink" /> : <Minus size={12} className="text-ink" />}
                    </button>
                    <span className="tnum w-5 text-center text-[12px] text-ink">{l.qty}</span>
                    <button
                      onClick={() => { haptic(4); cart.setQty(l.id, l.qty + 1); }}
                      className="grid h-7 w-7 place-items-center rounded-[4px]"
                      style={{ background: "var(--surface-2)" }}
                      aria-label="One more"
                    >
                      <Plus size={12} className="text-ink" />
                    </button>
                  </div>
                </div>
              ))}
            </section>
          </div>

          {/* bill */}
          <div className="gutter pt-1.5">
            <section className="rounded-2xl surface p-2.5">
              <h3 className="section-title mb-1.5">Bill</h3>
              <div className="rounded-[6px] p-2.5" style={{ background: "var(--surface-2)" }}>
                {[
                  ["Items", money(cart.subtotal)],
                  ["Delivery", shipping === 0 ? "Free" : money(shipping)],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between py-0.5 text-[11.5px]">
                    <span className="text-muted">{k}</span>
                    <span className="tnum text-ink">{v}</span>
                  </div>
                ))}
                <div className="mt-1.5 flex items-center justify-between border-t pt-1.5" style={{ borderColor: "var(--line)" }}>
                  <span className="text-[12px] text-ink">To pay</span>
                  <span className="tnum text-[15px] text-ink">{money(total)}</span>
                </div>
              </div>
              {cfg && shipping > 0 && (
                <div className="mt-1.5 text-[10.5px] text-[var(--muted-2)]">
                  Add {money(cfg.shipping.free_above - cart.subtotal)} more for free delivery.
                </div>
              )}
            </section>
          </div>

          <div className="gutter pt-2.5">
            <button
              onClick={() => { haptic(10); go("checkout"); }}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl py-3 text-[12.5px] btn-saffron"
            >
              Checkout, {money(total)} <CaretRight size={13} weight="bold" />
            </button>
            <div className="mt-2 text-center text-[10px] text-muted">UPI, cards and netbanking, secured by Razorpay</div>
          </div>
        </>
      )}
    </div>
  );
}
