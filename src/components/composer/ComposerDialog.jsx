import { useState } from "react";
import Dialog from "../ui/Dialog";
import Composer from "./Composer";
import { PlanningStatus, PlanQuestion, PlanResult } from "./PlanFeedback";
import { usePlanner } from "../../state/planner";

/** Tell K. something from anywhere (⌘K, the header, or the mobile tab bar). */
export default function ComposerDialog({ onClose, onViewCalendar }) {
  const planner = usePlanner();
  const [draft, setDraft] = useState("");

  // While K. waits for an answer, what's typed is the answer.
  async function handleSubmit(prompt) {
    setDraft("");
    if (planner.clarification) await planner.answer(prompt);
    else await planner.submit(prompt);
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
          answering={Boolean(planner.clarification)}
          autoFocus
          showExamples={!planner.result && !planner.error}
        />
        {planner.run && <PlanningStatus run={planner.run} />}
        {!planner.run && planner.clarification && (
          <PlanQuestion
            clarification={planner.clarification}
            onAnswer={planner.answer}
            onDismiss={planner.dismiss}
          />
        )}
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
