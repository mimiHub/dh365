'use client';

import { useState, useTransition } from 'react';
import { useNavigate, useSearchParams } from '@/lib/router';
import { AdminShell, Alert, ConfirmDialog, PageHeader, Panel, Switch } from '@/components/admin';
import { Button, Icon } from '@/components/ui';
import { PostHeader, StatusChip } from '@/components/page';
import { formatNoticeDate } from '@/lib/notice/rules';
import { ADMIN_LIBRARY_PATH, adminLibraryListPath, libraryCategory, libraryPath, type LibraryDetail } from '@/lib/library/rules';
import { LibraryContent } from '@/views/library/LibraryContent';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import { deleteLibraryAction, setLibraryHiddenAction } from './actions';
import s from './AdminLibrary.module.css';

/**
 * 관리자 자료실 상세 — /admin/library/:id
 * 내용은 고객 상세(/library/:category/:id)와 같은 조각(PostHeader·LibraryContent)으로 보여 줌.
 * [수정] → 편집 화면, [삭제] → 확인 창, 숨김 스위치는 누르는 즉시 저장
 */
export function AdminLibraryDetailPage({ item, user }: { item: LibraryDetail; user: string }) {
  const [, startLogout] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [pending, startFlag] = useTransition();
  const [hidden, setHidden] = useState(item.hidden);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const saved = params.get('saved');
  const here = `${ADMIN_LIBRARY_PATH}/${item.id}`;
  const cat = libraryCategory(item.category);
  const fileCount = item.attachments.length;

  const onDelete = () => {
    setConfirm(false);
    setError('');
    startDelete(async () => {
      // 성공하면 서버가 목록으로 보냄(redirect). 실패했을 때만 결과가 돌아옴
      const res = await deleteLibraryAction(item.id);
      if (res && !res.ok) setError(res.message);
    });
  };

  const toggle = (on: boolean) => {
    setHidden(on); // 먼저 화면에 반영, 실패하면 되돌림
    setError('');
    setToast('');
    startFlag(async () => {
      const res = await setLibraryHiddenAction(item.id, on);
      if (res && !res.ok) {
        setHidden(!on);
        setError(res.message);
      } else {
        setToast(on ? '고객 화면에서 숨겼습니다.' : '고객 화면에 다시 보입니다.');
      }
    });
  };

  return (
    <AdminShell menu={ADMIN_MENU} current="library" user={user} onLogout={() => startLogout(() => logout())}>
      <PageHeader
        breadcrumb={['게시판 관리', '자료실', cat.name, `${item.id}번`]}
        title="자료실 상세"
        actions={
          <>
            <Button variant="secondary" size="sm" href={adminLibraryListPath(item.category)}>목록</Button>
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
          {saved === 'new' ? '자료를 등록했습니다.' : '자료를 수정했습니다.'}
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
          <div className={s.switchRow}>
            <Switch label="숨김" checked={hidden} onChange={toggle} disabled={pending} />
            <span className={s.muted}>켜면 고객 자료실(목록·상세)에 보이지 않습니다.</span>
          </div>
        </Panel>

        <Panel
          title="내용"
          actions={
            hidden ? (
              <span className={s.hiddenTag}>고객 화면에서 숨김</span>
            ) : (
              <a href={libraryPath(item.category, item.id)} target="_blank" rel="noopener noreferrer" className={s.siteLink}>
                고객 화면에서 보기 (새 창)
              </a>
            )
          }
        >
          <article aria-labelledby="post-title" className={s.post}>
            <PostHeader
              badges={<StatusChip done>{cat.name}</StatusChip>}
              no={item.id}
              title={item.title}
              meta={[formatNoticeDate(item.createdAt), `조회 ${item.views.toLocaleString()}`]}
            />
            <LibraryContent item={item} emptyText="내용이 없습니다. [수정]에서 본문이나 첨부 파일을 넣어 주세요." />
          </article>
        </Panel>
      </div>

      <ConfirmDialog
        open={confirm}
        tone="danger"
        title="자료를 삭제할까요?"
        message={
          <>
            {item.id}번 「{item.title}」 글{fileCount ? `과 첨부 파일 ${fileCount}개가` : '이'} 모두 삭제됩니다.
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
