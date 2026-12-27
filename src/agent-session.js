import { useSyncExternalStore } from "react";
let jobs = [];
const subscribers = new Set();
function subscribe(f) {
  subscribers.add(f);
  return () => subscribers.delete(f);
}
function record(fn) {
  jobs = fn(jobs);
  for (const f of subscribers) f();
}
export function useAgentJobs() {
  return [useSyncExternalStore(subscribe, () => jobs), record];
}
export function active(id) {
  return jobs.some((j) => j.id === id && j.active);
}
export function clearJobs(localOnly = false) {
  record((list) => (localOnly ? list.filter((j) => j.task === "GitHub") : []));
}
