"use client";
/**
 * Сърце: запазва продукта в „Моята стая“ (Фаза 4, решение 8). На картите е кръгче върху снимката,
 * на страницата на продукта — бутон с надпис.
 */
import { HeartIcon } from "@/components/icons";
import { myRoomText } from "@/content/my-room";
import { myRoom, useMyRoom, type SavedProduct } from "@/lib/my-room";

export function HeartButton({ product, variant = "float" }: { product: SavedProduct; variant?: "float" | "button" }) {
  const { products } = useMyRoom();
  const saved = products.some((p) => p.variantId === product.variantId);
  const label = saved ? myRoomText.heart.remove : myRoomText.heart.add;
  const icon = <HeartIcon className={`size-icon flex-none ${saved ? "fill-current text-wine" : ""}`} />;
  const onClick = () => myRoom.toggle(product);
  if (variant === "button")
    return (
      <button type="button" className="btn btn-o w-full" aria-pressed={saved} onClick={onClick}>
        {icon} {saved ? myRoomText.heart.saved : myRoomText.heart.add}
      </button>
    );
  return (
    <button type="button" className="heart" aria-pressed={saved} aria-label={`${label}: ${product.name}`} title={label} onClick={onClick}>
      {icon}
    </button>
  );
}

/** Сърцето в горната лента с броя на запазените неща */
export function MyRoomCount() {
  const { products, pictures } = useMyRoom();
  const n = products.length + pictures.length;
  if (!n) return null;
  return <span className="count-dot">{n > 99 ? "99+" : n}</span>;
}
