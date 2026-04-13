import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useRealtimeSessions } from "@/hooks/useRealtimeSessions";
import { TimerDisplay } from "@/components/TimerDisplay";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Monitor,
  User,
  Phone,
  Clock,
  DollarSign,
  CreditCard,
  MessageSquare,
  CheckCircle,
  XCircle,
  Hourglass,
  Gamepad2,
  PersonStanding,
  Car,
} from "lucide-react";

const slotTypes = [
  { id: "pc", name: "PC", icon: Monitor, count: 10 },
  { id: "vr", name: "VR", icon: PersonStanding, count: 1 },
  { id: "playstation", name: "PlayStation", icon: Gamepad2, count: 1 },
  { id: "racing", name: "Racing Simulator", icon: Car, count: 1 },
];

export default function AdminDashboard() {
  const { sessions, slots, loading, refetch } = useRealtimeSessions();
  const [fees, setFees] = useState<{ [key: string]: number }>({
    pc: 100,
    vr: 200,
    playstation: 150,
    racing: 250,
  });

  const handleFeeChange = (slotType: string, value: string) => {
    setFees((prev) => ({ ...prev, [slotType]: Number(value) }));
  };

  async function handleEndSession(sessionId: string, slotId: string) {
    await supabase.from("sessions").update({ status: "completed", end_time: new Date().toISOString() }).eq("id", sessionId);
    await supabase.from("slots").update({ status: "available" }).eq("id", slotId);
    refetch();
    toast.success("Session ended");
  }

  const calculateAmount = (startTime: string, endTime: string | null, slotType: string) => {
    if (!endTime) return 0;
    const start = new Date(startTime).getTime();
    const end = new Date(endTime).getTime();
    const elapsedMinutes = Math.max(0, Math.floor((end - start) / (1000 * 60)));
    const fee = fees[slotType] || 0;
    return (elapsedMinutes / 60) * fee;
  };

  const updateSessionDetails = async (sessionId: string, field: string, value: any) => {
    await supabase.from("sessions").update({ [field]: value }).eq("id", sessionId);
    refetch();
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-4">Admin Dashboard</h1>

      <div className="grid grid-cols-4 gap-4 mb-6">
        {slotTypes.map((type) => (
          <div key={type.id} className="flex items-center space-x-2">
            <type.icon />
            <span>{type.name} Fee (/hr):</span>
            <Input
              type="number"
              value={fees[type.id]}
              onChange={(e) => handleFeeChange(type.id, e.target.value)}
              className="w-24"
            />
          </div>
        ))}
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : (
        <div className="space-y-6">
          {slotTypes.map((type) => (
            <div key={type.id}>
              <h2 className="text-2xl font-semibold mb-2 flex items-center">
                <type.icon className="mr-2" /> {type.name} Slots
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {slots
                  .filter((slot) => slot.slot_type === type.id)
                  .map((slot) => {
                    const session = sessions.find(
                      (s) => s.slot_id === slot.id && s.status === "active"
                    );
                    return (
                      <div key={slot.id} className="border rounded-lg p-4">
                        <h3 className="font-bold text-lg">
                          Slot {slot.slot_number} - {session ? "Occupied" : "Available"}
                        </h3>
                        {session && (
                          <div className="space-y-2 mt-2">
                            <p><User className="inline-block mr-2" />{session.player_name}</p>
                            <p><Phone className="inline-block mr-2" />{session.phone_number}</p>
                            <p><Clock className="inline-block mr-2" />Start: {new Date(session.start_time!).toLocaleTimeString()}</p>
                            <div>
                              <p className="font-semibold">Total Time Played:</p>
                              <TimerDisplay startTime={session.start_time!} />
                            </div>
                            <p><DollarSign className="inline-block mr-2" />Amount: ₹{calculateAmount(session.start_time!, session.end_time, slot.slot_type).toFixed(2)}</p>
                            
                            <div className="flex items-center space-x-2">
                              <CreditCard />
                              <Select onValueChange={(value) => updateSessionDetails(session.id, 'payment_method', value)} defaultValue={session.payment_method || ""}>
                                <SelectTrigger><SelectValue placeholder="Payment Method" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="upi">UPI</SelectItem>
                                  <SelectItem value="card">Card</SelectItem>
                                  <SelectItem value="cash">Cash</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="flex items-center space-x-2">
                                <MessageSquare />
                                <Input placeholder="Narration" defaultValue={session.narration || ""} onBlur={(e) => updateSessionDetails(session.id, 'narration', e.target.value)} />
                            </div>

                            <div className="flex items-center space-x-2">
                                <Hourglass />
                                <Select onValueChange={(value) => updateSessionDetails(session.id, 'payment_status', value)} defaultValue={session.payment_status || "playing"}>
                                    <SelectTrigger><SelectValue placeholder="Payment Status" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="playing">Playing</SelectItem>
                                        <SelectItem value="completed">Completed</SelectItem>
                                        <SelectItem value="pending">Pending</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <Button onClick={() => handleEndSession(session.id, slot.id)} className="w-full mt-2">
                              End Session
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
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
