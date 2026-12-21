import "../src/styles.css";
import "../src/refinement.css";
import "../src/workbench.css";
import "../src/productivity.css";
import "../src/minimal.css";
import "../src/browser-shell.css";
import "../src/dashboard.css";
import "../src/customization.css";
import "../src/integrations.css";
import "../src/surfaces-menu.css";
import "../src/preferences.css";
import "../src/visual-019.css";
import "../src/experience.css";
import "../src/life-tools.css";
import "../src/orbit.css";
import "../src/planner.css";
import "../src/finish.css";
import "../src/island/deck.css";

import React from "react";
import { createRoot } from "react-dom/client";
import { ActivityIsland } from "../src/activity-island.jsx";
const root = createRoot(document.querySelector("main"));
window.track = {
  title: "Noche",
  artist: "Grupo",
  duration: 180,
  eligible: true,
  time: 2,
  playing: true,
  rate: 1,
};
window.render = (privateMode = false, expanded = false) =>
  root.render(
    <ActivityIsland
      position="top"
      state={{
        settings: { notchShape: "edge" },
        tabs: [{ id: "a", audible: true, private: privateMode }],
        activeId: "a",
        organizer: {},
      }}
      music={{}}
      expanded={expanded}
      clock={new Date()}
      act={async () => window.track}
      onToggle={() => window.render(false, true)}
      onDismiss={() => window.render()}
    />,
  );
window.render(true);
