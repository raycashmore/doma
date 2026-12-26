import { createFileRoute } from '@tanstack/react-router';

import { LoadError } from '@/components/LoadError';
import { NoticeDetail } from '@/home/components/NoticeDetail';

export const Route = createFileRoute('/notices/$noticeId')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Notice | Doma' }] }),
  component: NoticeRoute,
  errorComponent: ({ reset }) => <LoadError title="Notice details are unavailable right now" reset={reset} />
});

function NoticeRoute() {
  const { noticeId } = Route.useParams();
  return <NoticeDetail noticeId={noticeId} />;
}
