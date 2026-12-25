import Link from "next/link";
import {
  homeHref,
  homePreview,
  type HomeBrief,
} from "@utilora/tool-registry/home";

/** Picture for hosted entries, or a plain card for links to other sites. */
export function HomeArt({
  item,
  eager,
  alt,
}: {
  item: HomeBrief;
  eager?: boolean;
  alt?: string;
}) {
  if (item.type === "external")
    return (
      <span className="hom-external">
        <small>{item.author}</small>
        <strong>{item.name}</strong>
        <em>Opens on the publisher&apos;s site</em>
      </span>
    );
  return (
    <img
      className={`grad-art hom-art${item.model ? " is-object" : ""}`}
      src={homePreview(item)}
      alt={alt ?? `${item.name}, ${item.kind.toLowerCase()}`}
      width={item.category === "materials" ? 512 : (item.width ?? 720)}
      height={item.category === "materials" ? 512 : (item.height ?? 540)}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      style={{ backgroundColor: item.colors[0] }}
    />
  );
}

export function HomeTiles({
  items,
  small,
}: {
  items: HomeBrief[];
  small?: boolean;
}) {
  return (
    <ul className={`grad-grid${small ? " hom-small" : " is-masonry"}`}>
      {items.map((r) => (
        <li key={`${r.category}/${r.id}`}>
          <Link href={homeHref(r)} prefetch={false}>
            <HomeArt item={r} alt="" />
            <span>{r.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
