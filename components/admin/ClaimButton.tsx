"use client";

/** „Поеми“: само едно поемане успява; ако някой е бил по-бърз, тук пише кой */
import { useActionState } from "react";
import { claimInquiry } from "@/lib/admin/actions";
import { idle } from "@/lib/admin/action-state";

/**
 * `available: false` (вече е поето) показва само съобщението, ако има: компонентът остава на мястото си, за да не
 * изчезне „Вече е поето от …“, когато страницата се презареди с новия отговорник.
 */
export function ClaimButton({ number, label, big = false, available = true }: { number: string; label: string; big?: boolean; available?: boolean }) {
  const [state, action, pending] = useActionState(claimInquiry, idle);
  const msgId = `claim-${number}`;
  if (!available)
    return state.status === "error" ? (
      <p id={msgId} role="alert" className="ad-field-error">
        {state.message}
      </p>
    ) : null;
  return (
    <form action={action} className="ad-claim">
      <input type="hidden" name="number" value={number} />
      <button
        type="submit"
        className={big ? "ad-btn ad-btn-primary ad-btn-wide" : "ad-btn ad-btn-small"}
        disabled={pending}
        aria-busy={pending}
        aria-describedby={state.status === "error" ? msgId : undefined}
      >
        {label}
        {!big && <span className="sr-only"> {number}</span>}
      </button>
      {state.status === "error" && (
        <p id={msgId} role="alert" className="ad-field-error">
          {state.message}
        </p>
      )}
    </form>
  );
}
