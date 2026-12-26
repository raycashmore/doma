import { fieldClassName } from '../fieldClassName';
import type { VisibleListProperty } from '../types';

type PropertyValueInputProps = {
  property: VisibleListProperty;
  draft: string;
  onChange: (draft: string) => void;
};

export function PropertyValueInput({ property, draft, onChange }: PropertyValueInputProps) {
  switch (property.type) {
    case 'text':
      return (
        <textarea
          autoFocus
          aria-label={property.name}
          rows={3}
          value={draft}
          placeholder={`Add ${property.name.toLowerCase()}`}
          className={fieldClassName}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    case 'number':
      return (
        <input
          autoFocus
          type="number"
          step="any"
          aria-label={property.name}
          value={draft}
          placeholder="0"
          className={fieldClassName}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    case 'date':
      return (
        <input
          autoFocus
          type="date"
          aria-label={property.name}
          value={draft}
          className={fieldClassName}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    case 'select':
      return (
        <select
          autoFocus
          aria-label={property.name}
          value={draft}
          className={fieldClassName}
          onChange={(event) => onChange(event.target.value)}
        >
          {property.options?.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      );
    case 'checkbox':
      return (
        <label className={`flex items-center justify-between ${fieldClassName}`}>
          Checked
          <input
            autoFocus
            type="checkbox"
            className="h-4 w-4"
            checked={draft === 'true'}
            onChange={(event) => onChange(`${event.target.checked}`)}
          />
        </label>
      );
  }
}
