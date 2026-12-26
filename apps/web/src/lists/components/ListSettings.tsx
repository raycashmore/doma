import { Trash2 } from 'lucide-react';

import { CategorisationSettings } from './CategorisationSettings';
import { DefaultListSetting } from './DefaultListSetting';
import { PropertiesSettings } from './PropertiesSettings';
import type { ListStore } from '../store/listStore';
import type { SaveAction } from '../useSaveAction';
import type { VisibleListItemsResult } from '../types';

type ListSettingsProps = {
  store: ListStore;
  data: VisibleListItemsResult;
  saves: SaveAction;
  onDeleteList: () => void;
};

export function ListSettings({ store, data, saves, onDeleteList }: ListSettingsProps) {
  const { error, run } = saves;
  const selectProperties = data.properties.filter((property) => property.type === 'select');
  const configured = selectProperties.find((property) => property.categorisationInstruction);

  return (
    <div>
      {error ? (
        <p
          role="alert"
          className="mb-5 border-l-2 border-warm-accent bg-warm-section-spend/50 px-3 py-2 text-sm text-warm-accent"
        >
          {error}
        </p>
      ) : null}
      <DefaultListSetting
        lists={store.lists ?? []}
        defaultPublicId={store.defaultList?.publicId ?? null}
        onChange={(publicId) => void run(() => store.setDefaultList({ publicId }), 'Unable to set default list.')}
      />
      {selectProperties.length ? (
        <CategorisationSettings
          // A change made elsewhere replaces the form's starting values.
          key={`${configured?._id}:${configured?.categorisationInstruction}`}
          selectProperties={selectProperties}
          configured={configured}
          onSave={(input) =>
            void run(() => store.setPropertyCategorisation(input), 'Unable to configure AI categorisation.')
          }
          onTurnOff={(propertyId) =>
            void run(() => store.clearPropertyCategorisation({ propertyId }), 'Unable to turn off AI categorisation.')
          }
        />
      ) : null}
      <PropertiesSettings store={store} listPublicId={data.list.publicId} properties={data.properties} run={run} />
      <button
        type="button"
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-full border border-warm-accent px-4 py-2 text-sm font-semibold text-warm-accent hover:bg-warm-section-spend"
        onClick={onDeleteList}
      >
        <Trash2 size={15} aria-hidden="true" />
        Delete list
      </button>
    </div>
  );
}
