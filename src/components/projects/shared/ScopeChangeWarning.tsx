export function ScopeChangeWarning({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return <div role="note" className="mt-3 rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning">
    <p>A client questionnaire is open. Changing the scope makes its answers stale, and stale answers cannot be accepted. The questionnaire is not revoked automatically.</p>
    <label className="mt-2 flex gap-2"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />I understand the open questionnaire may become stale.</label>
  </div>;
}