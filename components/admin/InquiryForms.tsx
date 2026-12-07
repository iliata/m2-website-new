"use client";

/**
 * Формите в картата на запитването. Проверката е на сървъра (lib/admin/inquiries/rules.ts); тук само се показват
 * нужните полета и грешките до тях. Всяка форма носи версията на записа: ако друг служител го е сменил междувременно,
 * сървърът отказва и тук се виждат двете стойности.
 */
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useId, useState, type FormEvent } from "react";
import { adminText, resultLabel, statusLabel } from "@/content/admin";
import { addNote, assignInquiry, changeStatus, setNextContact } from "@/lib/admin/actions";
import { idle, type ActionState } from "@/lib/admin/action-state";
import { resultKinds, type InquiryStatus } from "@/lib/admin/types";

const d = adminText.detail;
const e = adminText.errors;

function FieldError({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="ad-field-error">
      {text}
    </p>
  );
}

function Outcome({ state }: { state: ActionState }) {
  const router = useRouter();
  if (state.conflict)
    return (
      <div className="ad-conflict" role="alert">
        <p>{state.message}</p>
        <dl>
          <dt>{e.conflictMine}</dt>
          <dd>{state.conflict.mine}</dd>
          <dt>{e.conflictNow}</dt>
          <dd>{state.conflict.now}</dd>
        </dl>
        <button type="button" className="ad-btn ad-btn-quiet" onClick={() => router.refresh()}>
          {e.conflictReload}
        </button>
      </div>
    );
  if (state.status === "error" && state.message)
    return (
      <p role="alert" className="ad-field-error">
        {state.message}
      </p>
    );
  if (state.status === "ok")
    return (
      <p role="status" className="ad-saved">
        {state.message}
      </p>
    );
  return null;
}

/**
 * Изпращане без автоматичното изчистване на формата (React 19 нулира формата след `action`): при грешка
 * избраното и написаното остават, грешката стои до полето.
 */
function useFormAction(fn: (prev: ActionState, form: FormData) => Promise<ActionState>) {
  const [state, action, pending] = useActionState(fn, idle);
  const onSubmit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const submitter = (ev.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const data = new FormData(ev.currentTarget, submitter);
    startTransition(() => action(data));
  };
  return [state, onSubmit, pending] as const;
}

const errProps = (id: string, text?: string) => (text ? { "aria-invalid": true as const, "aria-describedby": id } : {});

interface Base {
  number: string;
  version: number;
}

export function StatusForm({ number, version, status, today }: Base & { status: InquiryStatus; today: string }) {
  const [state, onSubmit, pending] = useFormAction(changeStatus);
  const closed = status === "closed" || status === "dropped";
  const options: InquiryStatus[] = closed ? ["in_progress"] : (["in_progress", "waiting", "closed", "dropped"] as InquiryStatus[]).filter((s) => s !== status);
  const [to, setTo] = useState<InquiryStatus | "">(closed ? "in_progress" : "");
  const [result, setResult] = useState("");
  const id = useId();
  const err = state.errors ?? {};

  return (
    <form onSubmit={onSubmit} className="ad-form" noValidate>
      <input type="hidden" name="number" value={number} />
      <input type="hidden" name="version" value={version} />
      {closed ? (
        <>
          <input type="hidden" name="to" value="in_progress" />
          <p className="ad-muted">{d.reopenHint}</p>
        </>
      ) : (
        <div className="ad-field">
          <label htmlFor={`${id}-to`} className="ad-label">{d.newStatus}</label>
          <select id={`${id}-to`} name="to" className="ad-select" value={to} onChange={(ev) => setTo(ev.target.value as InquiryStatus)} {...errProps(`${id}-to-e`, err.status)}>
            <option value="">{d.choose}</option>
            {options.map((s) => (
              <option key={s} value={s}>{statusLabel[s]}</option>
            ))}
          </select>
          <FieldError id={`${id}-to-e`} text={err.status} />
        </div>
      )}

      {to === "waiting" && (
        <div className="ad-field">
          <label htmlFor={`${id}-date`} className="ad-label">{d.waitingDate}</label>
          <input id={`${id}-date`} name="nextContactOn" type="date" min={today} className="ad-input" {...errProps(`${id}-date-e`, err.nextContactOn)} aria-describedby={`${id}-date-h${err.nextContactOn ? ` ${id}-date-e` : ""}`} />
          <p id={`${id}-date-h`} className="ad-hint">{d.waitingDateHint}</p>
          <FieldError id={`${id}-date-e`} text={err.nextContactOn} />
        </div>
      )}

      {to === "closed" && (
        <>
          <fieldset className="ad-field ad-fieldset" {...errProps(`${id}-res-e`, err.result)}>
            <legend className="ad-label">{d.result}</legend>
            {resultKinds.map((k) => (
              <label key={k} className="ad-radio">
                <input type="radio" name="result" value={k} checked={result === k} onChange={() => setResult(k)} />
                {resultLabel[k]}
              </label>
            ))}
            <FieldError id={`${id}-res-e`} text={err.result} />
          </fieldset>
          {result === "other" && (
            <div className="ad-field">
              <label htmlFor={`${id}-rn`} className="ad-label">{d.resultNote}</label>
              <input id={`${id}-rn`} name="resultNote" className="ad-input" maxLength={500} {...errProps(`${id}-rn-e`, err.resultNote)} />
              <FieldError id={`${id}-rn-e`} text={err.resultNote} />
            </div>
          )}
        </>
      )}

      {to === "dropped" && (
        <div className="ad-field">
          <label htmlFor={`${id}-reason`} className="ad-label">{d.reason}</label>
          <input id={`${id}-reason`} name="reason" className="ad-input" maxLength={500} placeholder={d.reasonHint} {...errProps(`${id}-reason-e`, err.reason)} />
          <FieldError id={`${id}-reason-e`} text={err.reason} />
        </div>
      )}

      <button type="submit" className={closed ? "ad-btn ad-btn-quiet" : "ad-btn ad-btn-primary"} disabled={pending} aria-busy={pending}>
        {closed ? d.reopen : d.saveStatus}
      </button>
      <Outcome state={state.errors ? { status: "idle" } : state} />
    </form>
  );
}

export function AssigneeForm({ number, version, assigneeId, staff }: Base & { assigneeId: string | null; staff: { id: string; name: string }[] }) {
  const [state, onSubmit, pending] = useFormAction(assignInquiry);
  const id = useId();
  const err = state.errors ?? {};
  return (
    <form onSubmit={onSubmit} className="ad-form ad-form-inline">
      <input type="hidden" name="number" value={number} />
      <input type="hidden" name="version" value={version} />
      <div className="ad-field">
        <label htmlFor={`${id}-a`} className="ad-label">{d.assignee}</label>
        <select id={`${id}-a`} name="assigneeId" className="ad-select" defaultValue={assigneeId ?? ""} {...errProps(`${id}-a-e`, err.assignee)}>
          {!assigneeId && <option value="">{d.nobody}</option>}
          {staff.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <FieldError id={`${id}-a-e`} text={err.assignee} />
      </div>
      <button type="submit" className="ad-btn ad-btn-quiet" disabled={pending} aria-busy={pending}>
        {d.saveAssignee}
      </button>
      <Outcome state={state.errors ? { status: "idle" } : state} />
    </form>
  );
}

export function NextContactForm({ number, version, nextContactOn, today, canClear }: Base & { nextContactOn: string | null; today: string; canClear: boolean }) {
  const [state, onSubmit, pending] = useFormAction(setNextContact);
  const id = useId();
  const err = state.errors ?? {};
  return (
    <form onSubmit={onSubmit} className="ad-form ad-form-inline">
      <input type="hidden" name="number" value={number} />
      <input type="hidden" name="version" value={version} />
      <div className="ad-field">
        <label htmlFor={`${id}-n`} className="ad-label">{d.nextContact}</label>
        <input id={`${id}-n`} name="nextContactOn" type="date" min={today} defaultValue={nextContactOn ?? ""} className="ad-input" {...errProps(`${id}-n-e`, err.nextContactOn)} />
        <FieldError id={`${id}-n-e`} text={err.nextContactOn} />
      </div>
      <div className="ad-form-buttons">
        <button type="submit" className="ad-btn ad-btn-quiet" disabled={pending} aria-busy={pending}>
          {d.setDate}
        </button>
        {nextContactOn && canClear && (
          <button type="submit" name="clear" value="1" className="ad-link-btn" disabled={pending}>
            {d.clearDate}
          </button>
        )}
      </div>
      <Outcome state={state.errors ? { status: "idle" } : state} />
    </form>
  );
}

export function NoteForm({ number }: { number: string }) {
  const [state, onSubmit, pending] = useFormAction(addNote);
  const id = useId();
  const err = state.errors ?? {};
  return (
    // key: след запис формата се изчиства
    <form key={state.status === "ok" ? state.at : "note"} onSubmit={onSubmit} className="ad-form">
      <input type="hidden" name="number" value={number} />
      <div className="ad-field">
        <label htmlFor={`${id}-t`} className="ad-label">{d.noteLabel}</label>
        <textarea id={`${id}-t`} name="text" rows={3} maxLength={2000} className="ad-input ad-textarea" aria-describedby={`${id}-h${err.text ? ` ${id}-e` : ""}`} aria-invalid={err.text ? true : undefined} />
        <p id={`${id}-h`} className="ad-hint">{d.noteHint}</p>
        <FieldError id={`${id}-e`} text={err.text} />
      </div>
      <button type="submit" className="ad-btn ad-btn-quiet" disabled={pending} aria-busy={pending}>
        {d.addNote}
      </button>
      <Outcome state={state.errors ? { status: "idle" } : state} />
    </form>
  );
}
