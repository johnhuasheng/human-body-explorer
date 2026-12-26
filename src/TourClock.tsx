import { useEffect, useRef } from "react";
export default function TourClock({
  station,
  playing,
  onFinish,
}: {
  station: string;
  playing: boolean;
  onFinish: () => void;
}) {
  const bar = useRef<HTMLProgressElement>(null),
    elapsed = useRef(0),
    callback = useRef(onFinish);
  callback.current = onFinish;
  useEffect(() => {
    elapsed.current = 0;
    if (bar.current) bar.current.value = 0;
  }, [station]);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now(),
      frame = 0;
    function tick(now: number) {
      elapsed.current += now - last;
      last = now;
      if (bar.current) bar.current.value = Math.min(1, elapsed.current / 9000);
      if (elapsed.current >= 9000) {
        elapsed.current = 0;
        callback.current();
      } else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [station, playing]);
  return (
    <progress
      ref={bar}
      className="tour-clock"
      max="1"
      aria-label="站内播放进度 / Station progress"
    />
  );
}
