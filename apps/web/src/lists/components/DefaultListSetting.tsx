import { fieldClassName } from '../fieldClassName';
import type { VisibleList } from '../types';

type DefaultListSettingProps = {
  lists: Array<VisibleList>;
  defaultPublicId: string | null;
  onChange: (publicId: string) => void;
};

export function DefaultListSetting({ lists, defaultPublicId, onChange }: DefaultListSettingProps) {
  const groups = [
    { label: 'Personal lists', lists: lists.filter((list) => list.visibility === 'personal') },
    { label: 'Shared lists', lists: lists.filter((list) => list.visibility === 'shared') }
  ].filter((group) => group.lists.length);

  return (
    <section className="border-b border-warm-border pb-5">
      <label>
        <span className="text-sm font-semibold">Default list</span>
        <span className="mb-3 mt-1 block text-xs leading-5 text-warm-text-secondary">
          When a Telegram message names no list, captures land on your default list.
        </span>
        <select
          aria-label="Default list"
          value={defaultPublicId ?? ''}
          className={fieldClassName}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="" disabled>
            No default list
          </option>
          {groups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.lists.map((list) => (
                <option key={list.publicId} value={list.publicId}>
                  {list.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
    </section>
  );
}
