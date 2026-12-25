"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { UserRound } from "lucide-react";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/primitives";
import { dealsApi, messageFor } from "@/lib/deals/client";
import { Head } from "./look";
import { useDeals } from "./provider";

/** Loads member data again whenever `reload` runs. */
export function useMember<T>(path: string) {
  const { me } = useDeals();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const signedIn = Boolean(me);
  const reload = useCallback(async () => {
    try {
      setData(await dealsApi<T>(path));
      setError("");
    } catch (e) {
      setError(messageFor(e));
    }
  }, [path]);
  useEffect(() => {
    if (signedIn) void reload();
  }, [signedIn, reload]);
  return { data, error, reload };
}
/** Page frame for areas that need a profile. */
export function Gate({
  title,
  intro,
  error,
  loading,
  retry,
  children,
}: {
  title: string;
  intro: string;
  error?: string;
  loading?: boolean;
  retry?(): void;
  children: ReactNode;
}) {
  const { me, ready, openJoin } = useDeals();
  return (
    <>
      <Head title={title}>
        <p>{intro}</p>
      </Head>
      {!ready ? (
        <Skeleton lines={4} />
      ) : !me ? (
        <EmptyState
          icon={<UserRound size={26} />}
          title="You need a profile for this"
          description="It takes one name. No email address and no password."
          actions={
            <button
              type="button"
              className="button button-primary"
              onClick={openJoin}
            >
              Make a profile or sign in
            </button>
          }
        />
      ) : error ? (
        <ErrorState
          description={error}
          action={
            retry && (
              <button
                type="button"
                className="button button-secondary"
                onClick={retry}
              >
                Try again
              </button>
            )
          }
        />
      ) : loading ? (
        <Skeleton lines={6} />
      ) : (
        children
      )}
    </>
  );
}
