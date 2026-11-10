/**
 * Settings → Appearance and reading: theme, reading font, text size and reading width, with a
 * live sample. Preferences live in localStorage via src/lib/prefs (applied before first paint).
 * Owner: data.
 */
import { useEffect, useId, useState } from 'react';
import { getReadingPrefs, getThemePref, onPrefsChange, setReadingPrefs, setThemePref, type ReadingPrefs, type ThemePref } from '../../../lib/prefs';
import '../data.css';
import '../data-pages.css';

interface Option<T extends string> {
  value: T;
  label: string;
}

function Segmented<T extends string>({ name, legend, hint, value, options, onChange }: { name: string; legend: string; hint?: string; value: T | null; options: Option<T>[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <fieldset className="ds-field">
      <legend className="label">{legend}</legend>
      {hint && (
        <p className="hint ds-field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <div className="segmented" aria-describedby={hint ? `${id}-hint` : undefined}>
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function AppearanceSettings() {
  const [theme, setTheme] = useState<ThemePref | null>(null);
  const [reading, setReading] = useState<ReadingPrefs | null>(null);

  useEffect(() => {
    const sync = () => {
      setTheme(getThemePref());
      setReading(getReadingPrefs());
    };
    sync();
    return onPrefsChange(sync);
  }, []);

  const update = (patch: Partial<ReadingPrefs>) => setReading(setReadingPrefs(patch));

  return (
    <div className="ds-stack">
      <Segmented
        name="theme"
        legend="Theme"
        hint="System follows your operating system and switches automatically."
        value={theme}
        options={[
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
          { value: 'system', label: 'System' },
        ]}
        onChange={(v) => {
          setThemePref(v);
          setTheme(v);
        }}
      />
      <div className="ds-row-3">
        <Segmented
          name="reading-font"
          legend="Lesson font"
          value={reading?.font ?? null}
          options={[
            { value: 'sans', label: 'Sans' },
            { value: 'serif', label: 'Serif' },
          ]}
          onChange={(font) => update({ font })}
        />
        <Segmented
          name="reading-size"
          legend="Text size"
          value={reading?.size ?? null}
          options={[
            { value: 's', label: 'S' },
            { value: 'm', label: 'M' },
            { value: 'l', label: 'L' },
            { value: 'xl', label: 'XL' },
          ]}
          onChange={(size) => update({ size })}
        />
        <Segmented
          name="reading-width"
          legend="Reading width"
          value={reading?.width ?? null}
          options={[
            { value: 'narrow', label: 'Narrow' },
            { value: 'normal', label: 'Normal' },
            { value: 'wide', label: 'Wide' },
          ]}
          onChange={(width) => update({ width })}
        />
      </div>
      <div className="ds-sample" aria-label="Reading preview">
        <p className="eyebrow">Preview</p>
        <div className="prose ds-sample-prose">
          <p>
            A name in Python is a label bound to an object. Assigning <code>b = a</code> binds a second label to the <em>same</em> object, so mutating it through either name changes what both see.
          </p>
        </div>
      </div>
    </div>
  );
}
