import type { Lot } from "@/lib/lots";

export function LotTitle({ lot }: { lot: Lot }) {
  const { title, strikeWord } = lot;

  if (title.endsWith("™")) {
    return (
      <>
        {title.slice(0, -1)}
        <span className="tm">™</span>
      </>
    );
  }

  if (strikeWord && title.includes(strikeWord)) {
    const idx = title.indexOf(strikeWord);
    const before = title.slice(0, idx);
    const after = title.slice(idx + strikeWord.length);
    return (
      <>
        {before}
        <span className="strike">{strikeWord}</span>
        {after}
      </>
    );
  }

  return <>{title}</>;
}
