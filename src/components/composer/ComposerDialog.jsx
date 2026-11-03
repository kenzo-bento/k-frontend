import { useState } from "react";
import Dialog from "../ui/Dialog";
import Composer from "./Composer";
import { PlanningStatus, PlanResult } from "./PlanFeedback";
import { usePlanner } from "../../state/planner";

/** Tell K. something from anywhere (⌘K, the header, or the mobile tab bar). */
export default function ComposerDialog({ onClose, onViewCalendar }) {
  const planner = usePlanner();
  const [draft, setDraft] = useState("");

  async function handleSubmit(prompt) {
    setDraft("");
    await planner.submit(prompt);
  }

  return (
    <Dialog title="Tell K." onClose={onClose} width={620} variant="center">
      <div className="composer-dialog">
        <Composer
          id="composer-dialog"
          value={draft}
          onChange={setDraft}
          onSubmit={handleSubmit}
          busy={Boolean(planner.run)}
          autoFocus
          showExamples={!planner.result && !planner.error}
        />
        {planner.run && <PlanningStatus run={planner.run} />}
        {!planner.run && (planner.result || planner.error) && (
          <PlanResult
            result={planner.result}
            error={planner.error}
            onDismiss={planner.dismiss}
            onEdit={(prompt) => {
              planner.dismiss();
              setDraft(prompt);
            }}
            onViewCalendar={
              onViewCalendar &&
              (() => {
                onViewCalendar();
                onClose();
              })
            }
          />
        )}
      </div>
    </Dialog>
  );
}
