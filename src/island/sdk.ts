// Declarative notifications only. This SDK does not load code from third parties.
import { activityBus } from "./tools.mjs";
export type IslandEvent = {
  kind: "agent" | "build" | "action";
  title: string;
  status: "running" | "done" | "error";
  private?: boolean;
};
export function moduleChannel(
  grants: ReadonlyArray<IslandEvent["kind"]>,
  render: (events: IslandEvent[]) => void,
) {
  const bus = activityBus([...grants], render);
  return Object.freeze({
    publish: (event: IslandEvent) => bus.send(event),
    dispose: () => bus.dispose(),
  });
}
