import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Gamepad2 } from "lucide-react";

export default function PlayerLogin() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const isAdminLogin = (trimmedName: string, trimmedPhone: string) =>
    trimmedName.toLowerCase() === "admin" && trimmedPhone === "1000";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    if (!trimmedName || !trimmedPhone) {
      toast.error("Please enter your name and phone number");
      return;
    }

    if (isAdminLogin(trimmedName, trimmedPhone)) {
      localStorage.removeItem("playerId");
      localStorage.setItem("adminName", trimmedName);
      toast.success("Welcome, Admin!");
      navigate("/admin");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(trimmedPhone)) {
      toast.error("Please enter a valid 10-digit phone number starting with 6, 7, 8, or 9");
      return;
    }

    setLoading(true);
    try {
      // Check if player exists
      const { data: existing } = await supabase
        .from("players")
        .select("*")
        .eq("phone", trimmedPhone)
        .maybeSingle();

      let playerId: string;
      if (existing) {
        playerId = existing.id;
        // Update name if different
        if (existing.name !== trimmedName) {
          await supabase.from("players").update({ name: trimmedName }).eq("id", playerId);
        }
      } else {
        const { data: newPlayer, error } = await supabase
          .from("players")
          .insert({ name: trimmedName, phone: trimmedPhone })
          .select()
          .single();
        if (error) throw error;
        playerId = newPlayer.id;
      }

      localStorage.setItem("playerId", playerId);
      localStorage.setItem("playerName", trimmedName);
      toast.success(`Welcome, ${trimmedName}!`);
      navigate("/dashboard");
    } catch (err: any) {
      toast.error(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 neon-glow mb-4">
            <Gamepad2 className="w-10 h-10 text-primary" />
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold neon-text text-primary">
            GAME ZONE
          </h1>
          <p className="text-muted-foreground mt-2 text-lg">Enter your details to start gaming</p>
        </div>

        <form onSubmit={handleLogin} className="card-gaming p-6 sm:p-8 space-y-5 neon-border border">
          <div>
            <label className="text-sm font-display text-muted-foreground uppercase tracking-wider mb-2 block">
              Player Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="bg-secondary border-border text-foreground h-12 text-lg font-body"
              maxLength={50}
            />
          </div>
          <div>
            <label className="text-sm font-display text-muted-foreground uppercase tracking-wider mb-2 block">
              Phone Number
            </label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
              placeholder="Enter your phone number"
              className="bg-secondary border-border text-foreground h-12 text-lg font-body"
              maxLength={10}
            />
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="w-full h-12 text-lg font-display uppercase tracking-wider bg-primary hover:bg-primary/90 neon-glow"
          >
            {loading ? "Logging in..." : "Enter Arena"}
          </Button>
        </form>
      </div>
    </div>
  );
}
