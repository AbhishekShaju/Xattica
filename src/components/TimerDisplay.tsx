import { useEffect, useState } from "react";

interface TimerDisplayProps {
  startTime: string;
  durationType: "1hour" | "unlimited";
  status: string;
  onTimeOver?: () => void;
}

function formatTime(totalSeconds: number): string {
  const h = Math.floor(Math.abs(totalSeconds) / 3600);
  const m = Math.floor((Math.abs(totalSeconds) % 3600) / 60);
  const s = Math.abs(totalSeconds) % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function TimerDisplay({ startTime, durationType, status, onTimeOver }: TimerDisplayProps) {
  const [elapsed, setElapsed] = useState(0);
  const [firedTimeOver, setFiredTimeOver] = useState(false);

  useEffect(() => {
    if (status !== "active") return;
    const update = () => {
      const diff = Math.floor((Date.now() - new Date(startTime).getTime()) / 1000);
      setElapsed(diff);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startTime, status]);

  useEffect(() => {
    if (durationType === "1hour" && elapsed >= 3600 && !firedTimeOver && status === "active") {
      setFiredTimeOver(true);
      onTimeOver?.();
    }
  }, [elapsed, durationType, firedTimeOver, onTimeOver, status]);

  const isCountdown = durationType === "1hour";
  const remaining = isCountdown ? Math.max(3600 - elapsed, 0) : elapsed;
  const isOvertime = isCountdown && elapsed >= 3600;
  const isWarning = isCountdown && remaining <= 300 && remaining > 0;

  return (
    <div className={`font-display text-2xl sm:text-3xl tabular-nums tracking-wider ${
      status === "time_over" || isOvertime
        ? "text-destructive neon-text"
        : isWarning
        ? "text-warning"
        : "text-success"
    }`}>
      {isOvertime && status === "active" && <span className="text-sm mr-1">+</span>}
      {status === "time_over" ? "TIME OVER" : formatTime(isOvertime ? elapsed - 3600 : remaining)}
      <div className="text-xs text-muted-foreground font-body mt-1">
        {isCountdown ? (isOvertime ? "Overtime" : "Remaining") : "Elapsed"}
      </div>
    </div>
  );
}
