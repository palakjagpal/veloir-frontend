import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Modal } from "react-responsive-modal";
import "react-responsive-modal/styles.css";
import "./Dialog.css";

/**
 * Single, shared replacement for window.confirm / window.prompt, built on
 * react-responsive-modal. Both helpers are promise based so call sites keep
 * the same shape they had with the native dialogs:
 *
 *   if (!(await confirmDialog({ message: "..." }))) return;      // true | false
 *   const reason = await promptDialog({ message: "..." });       // string | null
 *   if (reason === null) return;                                  // null = cancelled
 *
 * Plain strings are accepted too: confirmDialog("Are you sure?").
 */
const DialogContext = createContext(null);

const normalize = (input) =>
  typeof input === "string" ? { message: input } : input || {};

export function DialogProvider({ children }) {
  const [open, setOpen] = useState(false);
  // Kept after closing so the content does not vanish during the close animation.
  const [dialog, setDialog] = useState(null);
  const [value, setValue] = useState("");
  const pendingRef = useRef(null); // { resolve, cancelValue }
  const inputRef = useRef(null);
  const confirmButtonRef = useRef(null);

  const settle = useCallback((result) => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    setOpen(false);
    if (pending) pending.resolve(result);
  }, []);

  const cancel = useCallback(() => {
    const pending = pendingRef.current;
    settle(pending ? pending.cancelValue : false);
  }, [settle]);

  const show = useCallback((config, cancelValue) => {
    return new Promise((resolve) => {
      // A second request while one is open cancels the first.
      if (pendingRef.current) pendingRef.current.resolve(pendingRef.current.cancelValue);
      pendingRef.current = { resolve, cancelValue };
      setValue(config.defaultValue ?? "");
      setDialog(config);
      setOpen(true);
    });
  }, []);

  const confirmDialog = useCallback(
    (input) => {
      const options = normalize(input);
      return show(
        {
          kind: "confirm",
          title: options.title || "Please confirm",
          message: options.message || "",
          confirmLabel: options.confirmLabel || "Confirm",
          cancelLabel: options.cancelLabel || "Cancel",
          tone: options.tone || "default", // "default" | "danger"
        },
        false,
      );
    },
    [show],
  );

  const promptDialog = useCallback(
    (input) => {
      const options = normalize(input);
      return show(
        {
          kind: "prompt",
          title: options.title || "Enter details",
          message: options.message || "",
          defaultValue: options.defaultValue ?? "",
          placeholder: options.placeholder || "",
          confirmLabel: options.confirmLabel || "Submit",
          cancelLabel: options.cancelLabel || "Cancel",
          tone: options.tone || "default",
        },
        null, // same as window.prompt: cancelling resolves to null
      );
    },
    [show],
  );

  // Resolve a pending dialog as "cancelled" if the provider unmounts.
  useEffect(
    () => () => {
      if (pendingRef.current) pendingRef.current.resolve(pendingRef.current.cancelValue);
    },
    [],
  );

  const contextValue = useMemo(
    () => ({ confirmDialog, promptDialog }),
    [confirmDialog, promptDialog],
  );

  const isPrompt = dialog?.kind === "prompt";
  const isDanger = dialog?.tone === "danger";

  return (
    <DialogContext.Provider value={contextValue}>
      {children}
      <Modal
        open={open}
        onClose={cancel}
        center
        showCloseIcon={false}
        animationDuration={200}
        role="alertdialog"
        ariaLabelledby="veloir-dialog-title"
        ariaDescribedby="veloir-dialog-message"
        initialFocusRef={isPrompt ? inputRef : confirmButtonRef}
        classNames={{
          overlay: "veloir-dialog-overlay",
          modal: "dl-modal veloir-dialog",
        }}
      >
        {dialog ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              settle(isPrompt ? value : true);
            }}
          >
            <h2 id="veloir-dialog-title">{dialog.title}</h2>
            {dialog.message ? (
              <p id="veloir-dialog-message" className="dl-sub veloir-dialog-message">
                {dialog.message}
              </p>
            ) : null}
            {isPrompt ? (
              <div className="dl-field">
                <input
                  ref={inputRef}
                  type="text"
                  value={value}
                  placeholder={dialog.placeholder}
                  aria-label={dialog.message || dialog.title}
                  onChange={(event) => setValue(event.target.value)}
                />
              </div>
            ) : null}
            <div className="dl-modal-foot">
              <button type="button" className="btn btn-outline" onClick={cancel}>
                {dialog.cancelLabel}
              </button>
              <button
                type="submit"
                ref={confirmButtonRef}
                className={`btn ${isDanger ? "btn-danger" : "btn-mint"}`}
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error("useDialog must be used inside <DialogProvider>.");
  }
  return context;
}
