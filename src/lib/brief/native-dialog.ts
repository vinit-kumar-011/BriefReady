export type NativeDialogController = Pick<HTMLDialogElement, 'isConnected' | 'open' | 'showModal'>;

// Idempotent effect setup: safe when React Strict Mode replays effects in development.
// Deliberately has no close-on-cleanup companion; unmounting removes the dialog itself.
export function showNativeDialog(dialog: NativeDialogController | null) {
  if (dialog?.isConnected && !dialog.open) dialog.showModal();
}
