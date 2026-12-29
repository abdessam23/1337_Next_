import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { readRecommendations } from "./recommendations";

export function useRecommendations(user, reload) {
  const owner = user?.role === "STUDENT" ? user.id : null;
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (owner === null) return;
    let active = true;
    api.recommendations().then(readRecommendations).then(data => {
      if (active) setResult({ ...data, owner, reload });
    }).catch(() => {
      if (active) setResult({ owner, reload, status: "error", matches: [] });
    });
    return () => { active = false; };
  }, [owner, reload]);
  if (owner === null) return { status: "guest", matches: [] };
  return result?.owner === owner && result.reload === reload ? result : { status: "loading", matches: [] };
}
