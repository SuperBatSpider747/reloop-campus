import { useEffect, useState } from 'react';

export function useCountdown(targetDate) {
  const calc = () => {
    if (!targetDate) return 0;
    return Math.max(0, Math.floor((new Date(targetDate).getTime() - Date.now()) / 1000));
  };

  const [seconds, setSeconds] = useState(calc);

  useEffect(() => {
    setSeconds(calc());
    if (!targetDate) return undefined;
    const id = setInterval(() => setSeconds(calc()), 1000);
    return () => clearInterval(id);
  }, [targetDate]);

  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  const formatted = hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;

  return { seconds, expired: seconds <= 0, formatted, hrs, mins, secs };
}
