/** On/off switch. On is an `fg` fill (not `success`, which is reserved for bid/auction status). */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
  title,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Accessible name, e.g. the flag's name. */
  label: string;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span
        className={`relative inline-flex h-6 w-10 items-center rounded-full border transition-colors ${
          checked ? "border-fg bg-fg" : "border-line-strong bg-subtle"
        }`}
      >
        <span
          className={`absolute h-[18px] w-[18px] rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-transform duration-150 motion-reduce:transition-none ${
            checked ? "translate-x-[18px] bg-surface" : "translate-x-[2px] bg-surface"
          }`}
        />
      </span>
    </button>
  );
}
