import type { Series, Tone, Variant } from "./types";

export function appearance(series: Series, variant: Variant): { tone?: Exclude<Tone, "white">; wood: boolean; stone: boolean } {
  const value = [variant.colorName, variant.name, series.attributes["Цвят"], series.attributes["Покритие"]].filter(Boolean).join(" ").toLowerCase();
  const wood = ["parquet", "hybrid"].includes(series.characteristics.material?.value ?? "")
    || /дъб|дърв|орех|бук\b|ясен|oak|rovere|walnut|wood|ash\b|noce/u.test(value);
  const stone = /мрамор|камен|calacatta|statuario|travertin|marble|terrazzo|carrara|stone/u.test(value);
  const measured = variant.tone?.confident ? variant.tone.value : undefined;
  if (measured) return { tone: measured === "white" ? "light" : measured, wood, stone };

  const named = [
    ["dark", /тъм(?:ен|на|но)|антарцит|антрацит|\b(?:dark|black|nero|anthracite|graphite|antracite)\b/u],
    ["light", /свет(?:ъл|ла|ло)|бял|бели|слонова кост|\b(?:white|ivory|light|bianco|blanco|cream|crema|sand)\b/u],
    ["grey", /сив(?:о|а|и)?|\b(?:grey|gray|grigio|gris)\b/u],
    ["natural", /топъл|меден|\b(?:honey|ambra|natural|caramel)\b/u],
  ] as const;
  const matches = named.filter(([, pattern]) => pattern.test(value));
  return { tone: matches.length === 1 ? matches[0][0] : undefined, wood, stone };
}

