"use client";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { dealsApi, messageFor } from "@/lib/deals/client";
import type { Me } from "@/lib/deals/types";
import { useToast } from "@/components/ui/toast";
import { JoinDialog } from "./join";

const COUNTRY = "utilora.deals.country";
/** Pages whose lists change with the country. */
export const LISTS = /^\/deals($|\/(browse|free|category\/|store\/|search))/;
interface State {
  me: Me | null;
  ready: boolean;
  country: string;
  setCountry(code: string): void;
  reload(): Promise<void>;
  /** Runs the work, or first asks the visitor to make a profile. */
  withProfile(work: () => Promise<unknown>): Promise<boolean>;
  openJoin(): void;
}
const Context = createContext<State | null>(null);
export function useDeals() {
  const state = useContext(Context);
  if (!state) throw new Error("useDeals needs DealsProvider");
  return state;
}
export function DealsProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [country, setLocal] = useState("");
  const [joining, setJoining] = useState(false);
  const { notify } = useToast();
  const router = useRouter();
  const path = usePathname();

  const reload = useCallback(async () => {
    const { member } = await dealsApi<{ member: Me | null }>(
      "/member/me",
    ).catch(() => ({ member: null }));
    setMe(member);
    setReady(true);
  }, []);
  useEffect(() => void reload(), [reload]);

  const go = useCallback(
    (code: string) => {
      const url = new URL(window.location.href);
      if ((url.searchParams.get("country") ?? "") === code) return;
      if (code) url.searchParams.set("country", code);
      else url.searchParams.delete("country");
      url.searchParams.delete("page");
      router.replace(`${url.pathname}${url.search}`, { scroll: false });
    },
    [router],
  );
  // The country in the address wins; otherwise the remembered one is applied.
  useEffect(() => {
    const url = new URL(window.location.href);
    const given = url.searchParams.get("country");
    let saved = "";
    try {
      saved = localStorage.getItem(COUNTRY) ?? "";
    } catch {}
    const code = given ?? saved;
    if (!/^([A-Z]{2})?$/.test(code)) return;
    setLocal(code);
    if (!given && code && LISTS.test(path)) go(code);
  }, [path, go]);

  const setCountry = useCallback(
    (code: string) => {
      setLocal(code);
      try {
        localStorage.setItem(COUNTRY, code);
      } catch {}
      if (LISTS.test(window.location.pathname)) go(code);
      if (me)
        void dealsApi("/member/prefs", { country: code || null }).catch(
          () => {},
        );
    },
    [go, me],
  );
  const openJoin = useCallback(() => setJoining(true), []);
  const withProfile = useCallback(
    async (work: () => Promise<unknown>) => {
      if (!me) {
        setJoining(true);
        return false;
      }
      try {
        await work();
        return true;
      } catch (error) {
        notify(messageFor(error), "error");
        return false;
      }
    },
    [me, notify],
  );
  const value = useMemo(
    () => ({ me, ready, country, setCountry, reload, withProfile, openJoin }),
    [me, ready, country, setCountry, reload, withProfile, openJoin],
  );
  return (
    <Context.Provider value={value}>
      {children}
      <JoinDialog
        open={joining}
        onClose={() => setJoining(false)}
        onDone={reload}
      />
    </Context.Provider>
  );
}
