'use client';

import { useState, useTransition } from 'react';
import { useNavigate, useSearchParams } from '@/lib/router';
import { AdminShell, Alert, ConfirmDialog, PageHeader, Panel, Switch } from '@/components/admin';
import { Button, Icon } from '@/components/ui';
import { AttachmentList, PostHeader, RichContent, StatusChip } from '@/components/page';
import { ADMIN_NOTICE_PATH, formatFileSize, formatNoticeDate, noticeFilePath, noticePath, type NoticeDetail } from '@/lib/notice/rules';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import { deleteNoticeAction, setNoticeFlagAction } from './actions';
import s from './AdminNotice.module.css';

type Flag = 'hidden' | 'pinned';

/**
 * 관리자 공지 상세 — /admin/notice/:id
 * 본문은 고객 상세(/notice/:id)와 같은 조각(PostHeader·RichContent·AttachmentList)으로 보여 줌.
 * [수정] → 편집 화면, [삭제] → 확인 창, 숨김·공지 스위치는 누르는 즉시 저장
 */
export function AdminNoticeDetailPage({ item, user }: { item: NoticeDetail; user: string }) {
  const [, startLogout] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [pending, startFlag] = useTransition();
  const [flags, setFlags] = useState({ hidden: item.hidden, pinned: item.pinned });
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const saved = params.get('saved');
  const here = `${ADMIN_NOTICE_PATH}/${item.id}`;

  const onDelete = () => {
    setConfirm(false);
    setError('');
    startDelete(async () => {
      // 성공하면 서버가 목록으로 보냄(redirect). 실패했을 때만 결과가 돌아옴
      const res = await deleteNoticeAction(item.id);
      if (res && !res.ok) setError(res.message);
    });
  };

  const toggle = (flag: Flag, on: boolean) => {
    const before = flags;
    setFlags({ ...flags, [flag]: on }); // 먼저 화면에 반영, 실패하면 되돌림
    setError('');
    setToast('');
    startFlag(async () => {
      const res = await setNoticeFlagAction(item.id, flag, on);
      if (res && !res.ok) {
        setFlags(before);
        setError(res.message);
      } else {
        setToast(flag === 'hidden' ? (on ? '고객 화면에서 숨겼습니다.' : '고객 화면에 다시 보입니다.') : on ? '목록 상단에 고정했습니다.' : '상단 고정을 풀었습니다.');
      }
    });
  };

  return (
    <AdminShell menu={ADMIN_MENU} current="notice" user={user} onLogout={() => startLogout(() => logout())}>
      <PageHeader
        breadcrumb={['게시판 관리', '공지사항', `${item.id}번`]}
        title="공지사항 상세"
        actions={
          <>
            <Button variant="secondary" size="sm" href={ADMIN_NOTICE_PATH}>목록</Button>
            <Button variant="danger" size="sm" onClick={() => setConfirm(true)} disabled={deleting}>
              <Icon name="trash" size={16} />
              {deleting ? '삭제 중…' : '삭제'}
            </Button>
            <Button variant="solid" size="sm" href={`${here}/edit`}>
              <Icon name="pencil" size={16} />
              수정
            </Button>
          </>
        }
      />

      {saved && (
        <Alert tone="success" onClose={() => navigate(here, { replace: true })}>
          {saved === 'new' ? '공지를 등록했습니다.' : '공지를 수정했습니다.'}
        </Alert>
      )}
      {toast && (
        <Alert tone="success" onClose={() => setToast('')}>
          {toast}
        </Alert>
      )}
      {error && (
        <Alert tone="danger" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <div className={s.stack}>
        <Panel title="노출 설정" desc="스위치를 누르면 바로 저장됩니다.">
          <div className={s.switches}>
            <div className={s.switchRow}>
              <Switch label="숨김" checked={flags.hidden} onChange={(v) => toggle('hidden', v)} disabled={pending} />
              <span className={s.muted}>켜면 고객 화면(목록·상세·메인)에 보이지 않습니다.</span>
            </div>
            <div className={s.switchRow}>
              <Switch label="공지" checked={flags.pinned} onChange={(v) => toggle('pinned', v)} disabled={pending} />
              <span className={s.muted}>켜면 목록 맨 위에 고정되고 번호 대신 「공지」가 표시됩니다.</span>
            </div>
          </div>
        </Panel>

        <Panel
          title="내용"
          actions={
            flags.hidden ? (
              <span className={s.hiddenTag}>고객 화면에서 숨김</span>
            ) : (
              <a href={noticePath(item.id)} target="_blank" rel="noopener noreferrer" className={s.siteLink}>
                고객 화면에서 보기 (새 창)
              </a>
            )
          }
        >
          <article aria-labelledby="post-title" className={s.post}>
            <PostHeader
              badges={flags.pinned ? <StatusChip solid>공지</StatusChip> : undefined}
              no={flags.pinned ? undefined : item.id}
              title={item.title}
              meta={[formatNoticeDate(item.createdAt), `조회 ${item.views.toLocaleString()}`]}
            />
            {item.html ? <RichContent html={item.html} className={s.body} /> : <p className={s.empty}>본문이 없습니다. [수정]에서 내용을 입력해 주세요.</p>}
            <AttachmentList items={item.attachments.map((f) => ({ name: f.name, size: formatFileSize(f.size), href: noticeFilePath(f.id) }))} />
          </article>
        </Panel>
      </div>

      <ConfirmDialog
        open={confirm}
        tone="danger"
        title="공지를 삭제할까요?"
        message={
          <>
            {item.id}번 「{item.title}」 글{item.attachments.length ? `과 첨부 파일 ${item.attachments.length}개가` : '이'} 모두 삭제됩니다.
            <br />
            삭제하면 되돌릴 수 없습니다.
          </>
        }
        confirmLabel="삭제"
        onConfirm={onDelete}
        onCancel={() => setConfirm(false)}
      />
    </AdminShell>
  );
}
