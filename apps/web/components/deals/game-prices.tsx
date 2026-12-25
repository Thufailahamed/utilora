"use client";
// Live prices straight from CheapShark. Its terms ask for its own redirect
// links and forbid our affiliate codes, so nothing here goes through /out.
import { useState } from "react";
import { Search } from "lucide-react";
import { day } from "@/lib/deals/format";

const API = "https://www.cheapshark.com/api/1.0";
const usd = (v: string) => `$${Number(v).toFixed(2)}`;
interface Game {
  gameID: string;
  external: string;
  cheapest: string;
  thumb: string;
}
interface Detail {
  info: { title: string };
  cheapestPriceEver: { price: string; date: number };
  deals: {
    storeID: string;
    dealID: string;
    price: string;
    retailPrice: string;
    savings: string;
  }[];
}
async function ask<T>(path: string) {
  const r = await fetch(`${API}${path}`, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as T;
}
let stores: Promise<Record<string, string>> | null = null;
const storeNames = () =>
  (stores ??= ask<{ storeID: string; storeName: string }[]>("/stores").then(
    (s) => Object.fromEntries(s.map((x) => [x.storeID, x.storeName])),
  ));

export function LivePrices({
  gameId,
  auto = false,
}: {
  gameId: string;
  auto?: boolean;
}) {
  const [data, setData] = useState<{
    d: Detail;
    names: Record<string, string>;
  } | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const load = async () => {
    setState("busy");
    try {
      const [d, names] = await Promise.all([
        ask<Detail>(`/games?id=${encodeURIComponent(gameId)}`),
        storeNames(),
      ]);
      setData({ d, names });
      setState("idle");
    } catch {
      setState("failed");
    }
  };
  if (!data)
    return (
      <div className="dl-stack">
        <button
          type="button"
          className="button button-secondary"
          onClick={() => void load()}
          disabled={state === "busy"}
          autoFocus={auto}
        >
          {state === "busy" ? "Asking CheapShark…" : "Compare all stores now"}
        </button>
        {state === "failed" && (
          <p className="form-error" role="alert">
            CheapShark did not answer. Try again in a minute.
          </p>
        )}
      </div>
    );
  const { d, names } = data;
  return (
    <div className="dl-stack">
      <p>
        Lowest price CheapShark ever saw:{" "}
        <strong>{usd(d.cheapestPriceEver.price)}</strong> on{" "}
        {day(d.cheapestPriceEver.date * 1000)}.
      </p>
      <div className="dl-table" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Store</th>
              <th>Price</th>
              <th>Usual price</th>
              <th>Saving</th>
            </tr>
          </thead>
          <tbody>
            {[...d.deals]
              .sort((a, b) => Number(a.price) - Number(b.price))
              .map((x) => (
                <tr key={x.dealID}>
                  <td>
                    <a
                      href={`https://www.cheapshark.com/redirect?dealID=${x.dealID}`}
                      target="_blank"
                      rel="noopener nofollow"
                    >
                      {names[x.storeID] ?? "Store"}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </td>
                  <td>{usd(x.price)}</td>
                  <td>{usd(x.retailPrice)}</td>
                  <td>{Math.round(Number(x.savings)) || 0}%</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className="dl-muted">
        Prices in US dollars from{" "}
        <a href="https://www.cheapshark.com" target="_blank" rel="noopener">
          CheapShark
        </a>
        , read just now.
      </p>
    </div>
  );
}
export function GameSearch() {
  const [games, setGames] = useState<Game[] | null>(null);
  const [chosen, setChosen] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  return (
    <div className="dl-stack">
      <form
        className="dl-search dl-search-wide"
        role="search"
        onSubmit={async (e) => {
          e.preventDefault();
          const title = String(
            new FormData(e.currentTarget).get("title"),
          ).trim();
          if (title.length < 2) return;
          setState("busy");
          setChosen("");
          try {
            setGames(
              await ask<Game[]>(
                `/games?limit=20&title=${encodeURIComponent(title)}`,
              ),
            );
            setState("idle");
          } catch {
            setState("failed");
          }
        }}
      >
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          name="title"
          minLength={2}
          maxLength={80}
          required
          placeholder="Name of a PC game"
          aria-label="Name of a PC game"
        />
        <button
          className="button button-primary button-small"
          disabled={state === "busy"}
        >
          Find
        </button>
      </form>
      <p role="status">
        {state === "busy"
          ? "Asking CheapShark…"
          : state === "failed"
            ? "CheapShark did not answer. Try again in a minute."
            : games
              ? games.length
                ? `${games.length} games found.`
                : "No game with that name."
              : ""}
      </p>
      {games && games.length > 0 && (
        <ul className="dl-games">
          {games.map((g) => (
            <li key={g.gameID}>
              <button
                type="button"
                aria-expanded={chosen === g.gameID}
                onClick={() => setChosen(chosen === g.gameID ? "" : g.gameID)}
              >
                <strong>{g.external}</strong>
                <span>from {usd(g.cheapest)}</span>
              </button>
              {chosen === g.gameID && <LivePrices gameId={g.gameID} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
