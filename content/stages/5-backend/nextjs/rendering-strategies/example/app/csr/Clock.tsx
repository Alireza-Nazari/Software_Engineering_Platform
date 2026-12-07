"use client";

import { useEffect, useState } from "react";

export default function Clock() {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/time")
      .then((response) => response.json())
      .then((data: { time: string }) => setTime(data.time));
  }, []);

  return <p data-marker="time">{time === null ? "Loading..." : `Fetched at ${time}`}</p>;
}
