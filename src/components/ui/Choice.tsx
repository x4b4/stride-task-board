interface ChoiceProps<T extends string> {
  name: string
  value: T
  options: Record<T, string>
  onChange: (value: T) => void
}

/** A small labeled menu for how a view is laid out. */
export function Choice<T extends string>({ name, value, options, onChange }: ChoiceProps<T>) {
  return (
    <label className="flex items-center gap-2 text-[13px] whitespace-nowrap text-ink-3">
      {name}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-8 rounded-lg bg-surface px-2 text-[13px] font-medium text-ink shadow-card"
      >
        {(Object.entries(options) as [T, string][]).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}
