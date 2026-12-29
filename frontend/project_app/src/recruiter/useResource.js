import { useEffect, useState } from "react";

export function useResource(load) {
  const [attempt, retry] = useState(0);
  const [state, setState] = useState({ load: null, attempt: -1, data: null, error: null });
  useEffect(() => {
    let active = true;
    Promise.resolve().then(load).then(data => {
      if (active) setState({ load, attempt, data, error: null });
    }).catch(error => { if (active) setState({ load, attempt, data: null, error }); });
    return () => { active = false; };
  }, [load, attempt]);
  const ready = state.load === load && state.attempt === attempt;
  return { loading: !ready, data: ready ? state.data : null, error: ready ? state.error : null, retry: () => retry(value => value + 1) };
}
