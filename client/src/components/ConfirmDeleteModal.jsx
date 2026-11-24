import React, { useEffect, useRef, useState } from 'react';

export const CONFIRM_WORD = 'confirm';

// Case-insensitive, ignores surrounding spaces: " Confirm " counts.
export const matchesConfirmWord = (input, word = CONFIRM_WORD) => input.trim().toLowerCase() === word;

// Destructive actions must be confirmed by typing a word, so they cannot be triggered by a stray click.
// `onConfirm` may reject; the message is shown in the dialog and the dialog stays open.
const ConfirmDeleteModal = ({ title, children, actionLabel = 'Delete', onConfirm, onClose }) => {
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const inputRef = useRef(null);
  const ready = matchesConfirmWord(typed);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && !working && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, working]);

  const submit = async (e) => {
    e.preventDefault();
    if (!ready || working) return;
    setWorking(true);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err.message);
      setWorking(false);
    }
  };

  return (
    <div className="modal-backdrop modal-backdrop-center" onMouseDown={(e) => e.target === e.currentTarget && !working && onClose()}>
      <form className="modal confirm-modal" onSubmit={submit} role="alertdialog" aria-label={title}>
        <h2 className="danger-title">{title}</h2>
        {error && <p className="error">{error}</p>}
        <div className="confirm-body">{children}</div>
        <label>
          Type <strong>{CONFIRM_WORD}</strong> to continue
          <input
            ref={inputRef}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            placeholder={CONFIRM_WORD}
          />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn-subtle" onClick={onClose} disabled={working}>Cancel</button>
          <button type="submit" className="btn-danger" disabled={!ready || working}>
            {working ? 'Deleting…' : actionLabel}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ConfirmDeleteModal;
