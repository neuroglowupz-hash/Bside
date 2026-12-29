import { THEMES, type ThemeId } from "@/lib/types";

export function ThemeSwitcher({ value, onChange }: { value: ThemeId; onChange: (t: ThemeId) => void }) {
  return (
    <div className="themes" role="group" aria-label="Theme">
      {THEMES.map((t) => (
        <button key={t.id} type="button" className="theme-chip" aria-pressed={value === t.id} onClick={() => onChange(t.id)}>
          <span className="swatch" style={{ background: t.swatch }} />
          <span>{t.name}</span>
        </button>
      ))}
    </div>
  );
}
