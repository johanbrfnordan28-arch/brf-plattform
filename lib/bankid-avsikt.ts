export type KvittensPersonal = {
  personalNamn: string[];
  personalByte: string;
  anvanderUnderentreprenor: boolean;
  underentreprenorNamn: string;
};

/** Vad en BankID-signering gäller. Sparas i den signerade state-kakan. */
export type SigneringsAvsikt =
  | { typ: "kund-avtal"; foreningId: string }
  | {
      typ: "drift-avtal";
      foreningId: string;
      token: string;
      part: "foretag" | "forening";
    }
  | ({ typ: "kvittens"; foreningId: string; token: string; punkter: string[] } & KvittensPersonal);

export function avsiktTillParams(a: SigneringsAvsikt): URLSearchParams {
  const params = new URLSearchParams({ signera: a.typ, foreningId: a.foreningId });
  if (a.typ !== "kund-avtal") params.set("token", a.token);
  if (a.typ === "drift-avtal") params.set("part", a.part);
  if (a.typ === "kvittens") {
    params.set("punkter", a.punkter.join(","));
    params.set("personal", a.personalNamn.join("\n"));
    params.set("byte", a.personalByte);
    if (a.anvanderUnderentreprenor) params.set("ue", a.underentreprenorNamn);
  }
  return params;
}

export function avsiktFranParams(p: URLSearchParams): SigneringsAvsikt | null {
  const typ = p.get("signera");
  const foreningId = p.get("foreningId") ?? "";
  const token = p.get("token") ?? "";
  if (!foreningId) return null;
  if (typ === "kund-avtal") return { typ, foreningId };
  if (!token) return null;
  if (typ === "drift-avtal") {
    const part = p.get("part");
    if (part !== "foretag" && part !== "forening") return null;
    return { typ, foreningId, token, part };
  }
  if (typ === "kvittens") {
    const punkter = (p.get("punkter") ?? "").split(",").filter(Boolean);
    // Längderna begränsas: avsikten sparas i en kaka, som inte får bli för stor.
    const personalNamn = (p.get("personal") ?? "")
      .split("\n")
      .filter(Boolean)
      .slice(0, 10)
      .map((n) => n.slice(0, 80));
    return {
      typ,
      foreningId,
      token,
      punkter,
      personalNamn,
      personalByte: (p.get("byte") ?? "").slice(0, 200),
      anvanderUnderentreprenor: p.has("ue"),
      underentreprenorNamn: (p.get("ue") ?? "").slice(0, 100),
    };
  }
  return null;
}
