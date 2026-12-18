"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, uid } from "@/lib/client/api";
import { COLLECTIONS, type CollectionMap, type CollectionName, type FileItem } from "@/lib/types";

type Data = { [K in CollectionName]: CollectionMap[K][] };

export interface ServerStatus {
  aiConfigured: boolean;
  model: string;
  storage: "blobs" | "sqlite";
  maxUploadBytes: number;
}

export type FileMeta = FileItem & { textLength?: number };

interface StoreValue {
  data: Data;
  loaded: boolean;
  offline: boolean;
  status: ServerStatus | null;
  refresh: () => Promise<void>;
  /** Creates or updates an item (optimistic). Missing id/createdAt are filled in. */
  save: <K extends CollectionName>(col: K, item: Omit<CollectionMap[K], "id" | "createdAt" | "updatedAt"> & { id?: string; createdAt?: number }) => Promise<CollectionMap[K]>;
  remove: (col: CollectionName, id: string) => Promise<void>;
  /** Puts an item that the server already saved (e.g. AI results, uploads) into local state. */
  put: <K extends CollectionName>(col: K, item: CollectionMap[K]) => void;
}

const empty = (): Data => Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as Data;

const Ctx = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(empty);
  const [loaded, setLoaded] = useState(false);
  const [offline, setOffline] = useState(false);
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const pending = useRef(0);

  const refresh = useCallback(async () => {
    if (pending.current > 0) return; // don't overwrite optimistic changes in flight
    try {
      const d = await api<Data>("/api/data");
      setData({ ...empty(), ...d });
      setOffline(false);
    } catch (e) {
      if ((e as { status?: number }).status !== 401) setOffline(true);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    api<ServerStatus>("/api/status").then(setStatus).catch(() => undefined);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 20000);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  const put = useCallback(<K extends CollectionName>(col: K, item: CollectionMap[K]) => {
    setData((d) => {
      const list = d[col] as CollectionMap[K][];
      const idx = list.findIndex((i) => i.id === item.id);
      const next = idx >= 0 ? list.map((i) => (i.id === item.id ? item : i)) : [item, ...list];
      return { ...d, [col]: next };
    });
  }, []);

  const save = useCallback<StoreValue["save"]>(
    async (col, partial) => {
      const now = Date.now();
      const item = { ...partial, id: partial.id || uid(), createdAt: partial.createdAt || now, updatedAt: now } as CollectionMap[typeof col];
      put(col, item);
      pending.current++;
      try {
        const body = col === "files" ? { ...item, text: undefined } : item;
        const saved = await api<CollectionMap[typeof col]>(`/api/data/${col}/${item.id}`, { method: "PUT", json: body });
        setOffline(false);
        if (col === "files") put(col, { ...saved, text: "" } as CollectionMap[typeof col]);
        return saved;
      } catch (e) {
        if ((e as { code?: string }).code === "network") setOffline(true);
        throw e;
      } finally {
        pending.current--;
      }
    },
    [put],
  );

  const remove = useCallback(async (col: CollectionName, id: string) => {
    setData((d) => ({ ...d, [col]: (d[col] as { id: string }[]).filter((i) => i.id !== id) }));
    pending.current++;
    try {
      await api(`/api/data/${col}/${id}`, { method: "DELETE" });
    } finally {
      pending.current--;
    }
  }, []);

  const value = useMemo(() => ({ data, loaded, offline, status, refresh, save, remove, put }), [data, loaded, offline, status, refresh, save, remove, put]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore outside provider");
  return v;
}
