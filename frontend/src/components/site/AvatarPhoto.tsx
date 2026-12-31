/** Covers the initials of a round, `relative` avatar. If the picture cannot load, they show again. */
export function AvatarPhoto({ url }: { url: string | null | undefined }) {
  if (!url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- uploaded files live on storage, not in /public
    <img
      key={url}
      src={url}
      alt=""
      onError={(event) => {
        event.currentTarget.style.display = "none";
      }}
      className="absolute inset-0 size-full rounded-full bg-white object-cover"
    />
  );
}
