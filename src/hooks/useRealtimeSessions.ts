import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type Session = Tables<"sessions"> & { players?: Tables<"players"> | null };
type Slot = Tables<"slots">;

export function useRealtimeSessions() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    const [sessionsRes, slotsRes] = await Promise.all([
      supabase
        .from("sessions")
        .select("*, players(*)")
        .in("status", ["active", "time_over"])
        .order("slot_number"),
      supabase.from("slots").select("*").order("slot_number"),
    ]);
    if (sessionsRes.data) setSessions(sessionsRes.data as Session[]);
    if (slotsRes.data) setSlots(slotsRes.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();

    const channel = supabase
      .channel("realtime-gaming")
      .on("postgres_changes", { event: "*", schema: "public", table: "sessions" }, () => fetchAll())
      .on("postgres_changes", { event: "*", schema: "public", table: "slots" }, () => fetchAll())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAll]);

  return { sessions, slots, loading, refetch: fetchAll };
}
