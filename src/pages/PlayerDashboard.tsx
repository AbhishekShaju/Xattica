import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TimerDisplay } from "@/components/TimerDisplay";
import { toast } from "sonner";
import { Monitor, Clock, Infinity, Gamepad2, PersonStanding, Car } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Slot = Tables<"slots">;
type Session = Tables<"sessions">;

const slotTypes = [
  { id: "pc", name: "PC", icon: Monitor },
  { id: "vr", name: "VR", icon: PersonStanding },
  { id: "playstation", name: "PlayStation", icon: Gamepad2 },
  { id: "racing", name: "Racing Simulator", icon: Car },
];

export default function PlayerDashboard() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(false);
  const [playerName, setPlayerName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    const [slotsRes, sessionRes] = await Promise.all([
      supabase.from("slots").select("*").order("slot_number"),
      supabase
        .from("sessions")
        .select("*")
        .eq("player_name", playerName)
        .in("status", ["active", "time_over"])
        .maybeSingle(),
    ]);
    if (slotsRes.data) setSlots(slotsRes.data);
    if (sessionRes.data) setActiveSession(sessionRes.data);
  }

  async function startSession() {
    if (!selectedSlot || !playerName || !phoneNumber) return;
    setLoading(true);
    try {
      const slot = slots.find((s) => s.slot_number === selectedSlot);
      if (!slot || slot.status === "occupied") {
        toast.error("This slot is already occupied!");
        await fetchData();
        setLoading(false);
        return;
      }

      // Update slot status
      await supabase.from("slots").update({ status: "occupied" }).eq("id", slot.id);

      // Create session
      const { data, error } = await supabase
        .from("sessions")
        .insert({
          player_name: playerName,
          phone_number: phoneNumber,
          slot_id: slot.id,
          slot_number: selectedSlot,
          duration_type: "unlimited",
        })
        .select()
        .single();

      if (error) throw error;
      setActiveSession(data);
      toast.success(`Session started on ${slot.slot_type} ${selectedSlot}!`);
    } catch (err: any) {
      toast.error(err.message || "Failed to start session");
    } finally {
      setLoading(false);
    }
  }

  async function endSession() {
    if (!activeSession) return;
    setLoading(true);
    try {
      await supabase.from("sessions").update({ status: "completed" }).eq("id", activeSession.id);
      await supabase.from("slots").update({ status: "available" }).eq("id", activeSession.slot_id);
      setActiveSession(null);
      setSelectedSlot(null);
      setPlayerName("");
      setPhoneNumber("");
      toast.success("Session ended!");
      await fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to end session");
    } finally {
      setLoading(false);
    }
  }

  const isReady = playerName && phoneNumber && selectedSlot;

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-4">Player Dashboard</h1>
      {!activeSession ? (
        <div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <Input
              placeholder="Enter your name"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
            />
            <Input
              placeholder="Enter your phone number"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
          </div>
          <div className="space-y-4">
            {slotTypes.map((type) => (
              <div key={type.id}>
                <h2 className="text-2xl font-semibold mb-2 flex items-center">
                  <type.icon className="mr-2" /> {type.name}
                </h2>
                <div className="grid grid-cols-5 gap-4">
                  {slots
                    .filter((slot) => slot.slot_type === type.id)
                    .map((slot) => (
                      <Button
                        key={slot.id}
                        variant={selectedSlot === slot.slot_number ? "default" : "outline"}
                        onClick={() => setSelectedSlot(slot.slot_number)}
                        disabled={slot.status === "occupied"}
                        className="h-20 text-xl"
                      >
                        {slot.slot_number}
                      </Button>
                    ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 text-center">
            <Button onClick={startSession} disabled={!isReady || loading} size="lg">
              {loading ? "Starting..." : "READY"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-2">
            Session Active on {slots.find(s => s.id === activeSession.slot_id)?.slot_type} {activeSession.slot_number}
          </h2>
          <TimerDisplay startTime={activeSession.start_time!} />
          <p className="text-lg mt-2">
            Start Time: {new Date(activeSession.start_time!).toLocaleTimeString()}
          </p>
          <Button onClick={endSession} disabled={loading} className="mt-4">
            {loading ? "Ending..." : "End Session"}
          </Button>
        </div>
      )}
    </div>
  );
}
    localStorage.removeItem("playerName");
    navigate("/");
  }

  // Active session view
  if (activeSession) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md animate-fade-in">
          <div className="card-gaming p-6 sm:p-8 neon-border border text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-xl bg-success/10 green-glow mb-4">
              <Monitor className="w-8 h-8 text-success" />
            </div>
            <h2 className="font-display text-2xl font-bold text-foreground mb-1">
              PC {activeSession.slot_number}
            </h2>
            <p className="text-muted-foreground mb-6">Player: {playerName}</p>
            
            <div className="mb-8">
              <TimerDisplay
                startTime={activeSession.start_time}
                durationType={activeSession.duration_type as "1hour" | "unlimited"}
                status={activeSession.status}
              />
            </div>

            <div className="inline-block px-4 py-1.5 rounded-full text-sm font-display uppercase tracking-wider mb-6 bg-success/10 text-success border border-success/30">
              {activeSession.duration_type === "1hour" ? "1 Hour Session" : "Unlimited Session"}
            </div>

            <Button
              onClick={endSession}
              disabled={loading}
              variant="destructive"
              className="w-full h-12 font-display uppercase tracking-wider"
            >
              End Session
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 sm:p-6">
      <div className="max-w-4xl mx-auto animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
              Welcome, <span className="text-primary neon-text">{playerName}</span>
            </h1>
            <p className="text-muted-foreground mt-1">Select your PC and start gaming</p>
          </div>
          <Button variant="ghost" onClick={logout} className="text-muted-foreground hover:text-foreground">
            <LogOut className="w-5 h-5" />
          </Button>
        </div>

        {/* Slot Selection */}
        <div className="mb-8">
          <h2 className="font-display text-sm uppercase tracking-wider text-muted-foreground mb-4">
            Choose Your PC Slot
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {slots.map((slot) => {
              const isOccupied = slot.status === "occupied";
              const isSelected = selectedSlot === slot.slot_number;
              return (
                <button
                  key={slot.id}
                  disabled={isOccupied}
                  onClick={() => setSelectedSlot(slot.slot_number)}
                  className={`card-gaming p-4 text-center transition-all duration-200 border ${
                    isOccupied
                      ? "opacity-40 cursor-not-allowed border-border"
                      : isSelected
                      ? "neon-border neon-glow-strong scale-105"
                      : "border-border hover:border-primary/50 hover:neon-glow"
                  }`}
                >
                  <Monitor className={`w-6 h-6 mx-auto mb-2 ${
                    isOccupied ? "text-destructive" : isSelected ? "text-primary" : "text-muted-foreground"
                  }`} />
                  <span className={`font-display text-lg font-bold ${
                    isSelected ? "text-primary" : "text-foreground"
                  }`}>
                    PC {slot.slot_number}
                  </span>
                  <div className={`text-xs mt-1 font-display uppercase ${
                    isOccupied ? "text-destructive" : "text-success"
                  }`}>
                    {isOccupied ? "In Use" : "Available"}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Duration Selection */}
        {selectedSlot && (
          <div className="mb-8 animate-slide-up">
            <h2 className="font-display text-sm uppercase tracking-wider text-muted-foreground mb-4">
              Select Duration
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => setDurationType("1hour")}
                className={`card-gaming p-5 text-center transition-all duration-200 border ${
                  durationType === "1hour" ? "neon-border neon-glow" : "border-border hover:border-primary/50"
                }`}
              >
                <Clock className={`w-8 h-8 mx-auto mb-2 ${
                  durationType === "1hour" ? "text-primary" : "text-muted-foreground"
                }`} />
                <span className="font-display text-lg font-bold block text-foreground">1 Hour</span>
                <span className="text-sm text-muted-foreground">Countdown timer</span>
              </button>
              <button
                onClick={() => setDurationType("unlimited")}
                className={`card-gaming p-5 text-center transition-all duration-200 border ${
                  durationType === "unlimited" ? "neon-border neon-glow" : "border-border hover:border-primary/50"
                }`}
              >
                <Infinity className={`w-8 h-8 mx-auto mb-2 ${
                  durationType === "unlimited" ? "text-primary" : "text-muted-foreground"
                }`} />
                <span className="font-display text-lg font-bold block text-foreground">Unlimited</span>
                <span className="text-sm text-muted-foreground">Count-up timer</span>
              </button>
            </div>
          </div>
        )}

        {/* Start Button */}
        {selectedSlot && (
          <div className="animate-slide-up">
            <Button
              onClick={startSession}
              disabled={loading}
              className="w-full h-14 text-xl font-display uppercase tracking-widest bg-primary hover:bg-primary/90 neon-glow-strong animate-pulse-neon"
            >
              {loading ? "Starting..." : `Start on PC ${selectedSlot}`}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
