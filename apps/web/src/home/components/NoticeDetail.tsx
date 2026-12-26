import { Link } from '@tanstack/react-router';
import { ArrowLeft, Mail } from 'lucide-react';

import { dueLabel } from '../board';
import { useBoardStore } from '../useBoardStore';
import { NoticeFacts } from './NoticeFacts';
import type { ForwardedEmailNotice } from '../board';

export function NoticeDetail({ noticeId }: { noticeId: string }) {
  const { board, failed } = useBoardStore();
  const notice = board?.items.find(
    (item): item is ForwardedEmailNotice =>
      item.kind === 'sourceNotice' && item.sourceKind === 'forwardedEmail' && item.id === `emailNotice:${noticeId}`
  );

  return (
    <div className="home-page p-5 md:h-full md:overflow-y-auto">
      <div className="mx-auto max-w-[760px]">
        <Link className="home-notice-detail-back" to="/">
          <ArrowLeft size={17} aria-hidden="true" /> Back to noticeboard
        </Link>

        {notice ? (
          <article className="home-notice-detail-card" aria-labelledby={`${notice.id}-title`}>
            <div className="home-source-icon" aria-hidden="true">
              <Mail size={20} />
            </div>
            <p className="home-card-kicker">{notice.priority === 'high' ? 'High priority' : 'Forwarded email'}</p>
            <h2 id={`${notice.id}-title`}>{notice.title}</h2>
            <p className="home-notice-detail-body">{notice.detail}</p>
            {'dueDate' in notice && notice.dueState ? <p>{dueLabel(notice.dueState, notice.dueDate, '')}</p> : null}
            <NoticeFacts facts={notice.facts} />
          </article>
        ) : (
          <div className="home-notice-detail-state" role={failed ? 'alert' : 'status'}>
            {failed
              ? 'Notice details are unavailable right now.'
              : board
                ? 'This notice is no longer active.'
                : 'Loading notice…'}
          </div>
        )}
      </div>
    </div>
  );
}
