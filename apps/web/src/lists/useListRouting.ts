import { useNavigate, useParams } from '@tanstack/react-router';
import { useEffect } from 'react';

import { readLastListPublicId, writeLastListPublicId } from './lastList';
import type { ListStore } from './store/listStore';

/**
 * Keeps the address in step with the lists: /lists opens the last list used here, and an old or missing
 * name in a link is replaced with the current one.
 */
export function useListRouting({ lists, selected }: ListStore, publicId: string | null) {
  const navigate = useNavigate();
  const slugInAddress = useParams({ strict: false, select: (params) => params.slug });

  const openPublicId = selected?.list.publicId;
  const openSlug = selected?.list.slug;

  useEffect(() => {
    if (publicId || !lists?.length) return;
    const lastPublicId = readLastListPublicId();
    const target = lists.find((list) => list.publicId === lastPublicId) ?? lists[0];
    void navigate({
      to: '/lists/l/$publicId/{-$slug}',
      params: { publicId: target.publicId, slug: target.slug },
      replace: true
    });
  }, [publicId, lists, navigate]);

  useEffect(() => {
    if (!openPublicId) return;
    writeLastListPublicId(openPublicId);
    // The data can briefly belong to the previous list while the address changes.
    if (openPublicId !== publicId || openSlug === slugInAddress) return;
    void navigate({
      to: '/lists/l/$publicId/{-$slug}',
      params: { publicId: openPublicId, slug: openSlug },
      search: true,
      hash: true,
      replace: true,
      resetScroll: false
    });
  }, [openPublicId, openSlug, publicId, slugInAddress, navigate]);
}
