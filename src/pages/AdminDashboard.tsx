import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useRealtimeSessions } from "@/hooks/useRealtimeSessions";
import { TimerDisplay } from "@/components/TimerDisplay";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { playTimeOverSound } from "@/lib/sounds";
import { Monitor, User, Phone, ArrowLeft, Shield, Download } from "lucide-react";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { sessions, slots, loading, refetch } = useRealtimeSessions();
  const notifiedRef = useRef<Set<string>>(new Set());
  const [timeOverPopup, setTimeOverPopup] = useState<{
    sessionId: string;
    slotNumber: number;
    playerName: string;
  } | null>(null);

  const handleTimeOver = useCallback(
    async (sessionId: string, slotNumber: number, playerName: string) => {
      if (notifiedRef.current.has(sessionId)) return;
      notifiedRef.current.add(sessionId);
      
      await supabase.from("sessions").update({ status: "time_over" }).eq("id", sessionId);
      playTimeOverSound();
      setTimeOverPopup({ sessionId, slotNumber, playerName });
      refetch();
    },
    [refetch]
  );

  async function handleContinue() {
    if (!timeOverPopup) return;
    // Reset to unlimited so timer continues
    await supabase
      .from("sessions")
      .update({ status: "active", duration_type: "unlimited" })
      .eq("id", timeOverPopup.sessionId);
    notifiedRef.current.delete(timeOverPopup.sessionId);
    setTimeOverPopup(null);
    refetch();
    toast.success(`PC ${timeOverPopup.slotNumber} session extended`);
  }

  async function handleEndSession(sessionId: string, slotId: string) {
    await supabase.from("sessions").update({ status: "completed" }).eq("id", sessionId);
    await supabase.from("slots").update({ status: "available" }).eq("id", slotId);
    notifiedRef.current.delete(sessionId);
    setTimeOverPopup(null);
    refetch();
    toast.success("Session ended");
  }

  // Check for already time_over sessions on load
  useEffect(() => {
    sessions.forEach((s) => {
      if (s.status === "time_over" && !notifiedRef.current.has(s.id)) {
        notifiedRef.current.add(s.id);
        if (!timeOverPopup) {
          setTimeOverPopup({
            sessionId: s.id,
            slotNumber: s.slot_number,
            playerName: s.players?.name || "Unknown",
          });
        }
      }
    });
  }, [sessions, timeOverPopup]);

  const getSessionForSlot = (slotNumber: number) =>
    sessions.find((s) => s.slot_number === slotNumber && (s.status === "active" || s.status === "time_over"));

  const formatDate = (isoDate: string) => {
    const date = new Date(isoDate);
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const formatDuration = (startTime: string) => {
    const start = new Date(startTime).getTime();
    const now = Date.now();
    const elapsedSec = Math.max(0, Math.floor((now - start) / 1000));
    const hours = Math.floor(elapsedSec / 3600);
    const minutes = Math.floor((elapsedSec % 3600) / 60);
    const seconds = elapsedSec % 60;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  const handleDownloadExcel = () => {
    if (sessions.length === 0) {
      toast.error("No logged-in players to export");
      return;
    }

    const headers = ["Name", "Phone Number", "Slot Number", "Date", "Duration"];
    const rows = sessions
      .filter((session) => session.status === "active" || session.status === "time_over")
      .map((session) => [
        session.players?.name || "",
        session.players?.phone || "",
        String(session.slot_number),
        formatDate(session.start_time),
        formatDuration(session.start_time),
      ]);

    const escapeCsv = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsv(cell)).join(","))
      .join("\n");

    // BOM helps Excel correctly open UTF-8 CSV files.
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    link.href = url;
    link.setAttribute("download", `logged-in-players-${timestamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success("Player details exported");
  };

  return (
    <div className="min-h-screen p-4 sm:p-6">
      {/* Time Over Popup */}
      {timeOverPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-fade-in">
          <div className="card-gaming p-8 max-w-sm w-full mx-4 text-center neon-border border animate-pulse-neon">
            <div className="text-6xl mb-4">⏰</div>
            <h2 className="font-display text-2xl font-bold text-destructive neon-text mb-2">
              TIME OVER!
            </h2>
            <p className="text-foreground text-lg mb-1">
              PC {timeOverPopup.slotNumber}
            </p>
            <p className="text-muted-foreground mb-6">
              Player: {timeOverPopup.playerName}
            </p>
            <div className="space-y-3">
              <Button
                onClick={handleContinue}
                className="w-full h-12 font-display uppercase tracking-wider bg-success hover:bg-success/90"
              >
                Continue Session
              </Button>
              <Button
                onClick={() => handleEndSession(timeOverPopup.sessionId, sessions.find(s => s.id === timeOverPopup.sessionId)?.slot_id || "")}
                variant="destructive"
                className="w-full h-12 font-display uppercase tracking-wider"
              >
                End Session
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center neon-glow">
              <Shield className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
                Admin <span className="text-primary neon-text">Dashboard</span>
              </h1>
              <p className="text-muted-foreground text-sm">Real-time gaming center monitor</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleDownloadExcel}
              className="border-primary/50 text-primary hover:bg-primary/10"
            >
              <Download className="w-4 h-4 mr-2" /> Download Excel
            </Button>
            <Button variant="ghost" onClick={() => navigate("/")} className="text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-5 h-5 mr-2" /> Back
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-8 animate-fade-in">
          {[
            { label: "Active", value: sessions.filter((s) => s.status === "active").length, color: "text-success" },
            { label: "Time Over", value: sessions.filter((s) => s.status === "time_over").length, color: "text-destructive" },
            { label: "Available", value: 10 - sessions.length, color: "text-muted-foreground" },
          ].map((stat) => (
            <div key={stat.label} className="card-gaming p-4 text-center border border-border">
              <div className={`font-display text-3xl font-bold ${stat.color}`}>{stat.value}</div>
              <div className="text-xs text-muted-foreground font-display uppercase tracking-wider">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Slot Grid */}
        {loading ? (
          <div className="text-center text-muted-foreground py-20 font-display">Loading...</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((slotNum) => {
              const session = getSessionForSlot(slotNum);
              const isActive = session?.status === "active";
              const isTimeOver = session?.status === "time_over";
              const isEmpty = !session;

              return (
                <div
                  key={slotNum}
                  className={`card-gaming p-5 border transition-all duration-300 animate-slide-up ${
                    isTimeOver
                      ? "border-destructive animate-pulse-neon"
                      : isActive
                      ? "border-success/50 green-glow"
                      : "border-border opacity-60"
                  }`}
                  style={{ animationDelay: `${slotNum * 50}ms` }}
                >
                  {/* Slot Header */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Monitor className={`w-5 h-5 ${
                        isTimeOver ? "text-destructive" : isActive ? "text-success" : "text-muted-foreground"
                      }`} />
                      <span className="font-display font-bold text-lg text-foreground">PC {slotNum}</span>
                    </div>
                    <span className={`text-xs font-display uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      isTimeOver
                        ? "bg-destructive/20 text-destructive"
                        : isActive
                        ? "bg-success/20 text-success"
                        : "bg-muted text-muted-foreground"
                    }`}>
                      {isTimeOver ? "Time Over" : isActive ? "Active" : "Empty"}
                    </span>
                  </div>

                  {session ? (
                    <>
                      {/* Player Info */}
                      <div className="space-y-2 mb-4">
                        <div className="flex items-center gap-2 text-sm">
                          <User className="w-4 h-4 text-muted-foreground" />
                          <span className="text-foreground truncate">{session.players?.name || "—"}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <Phone className="w-4 h-4 text-muted-foreground" />
                          <span className="text-muted-foreground">{session.players?.phone || "—"}</span>
                        </div>
                      </div>

                      {/* Timer */}
                      <div className="mb-4">
                        <TimerDisplay
                          startTime={session.start_time}
                          durationType={session.duration_type as "1hour" | "unlimited"}
                          status={session.status}
                          onTimeOver={() =>
                            handleTimeOver(session.id, session.slot_number, session.players?.name || "Unknown")
                          }
                        />
                      </div>

                      {/* End Session */}
                      <Button
                        onClick={() => handleEndSession(session.id, session.slot_id)}
                        variant="destructive"
                        size="sm"
                        className="w-full font-display uppercase tracking-wider text-xs"
                      >
                        End Session
                      </Button>
                    </>
                  ) : (
                    <div className="py-8 text-center text-muted-foreground">
                      <Monitor className="w-10 h-10 mx-auto mb-2 opacity-30" />
                      <p className="text-sm font-display">Waiting for player</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
