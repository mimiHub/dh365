'use client';

import { useState, useTransition } from 'react';
import { useNavigate, useSearchParams } from '@/lib/router';
import { AdminShell, Alert, ConfirmDialog, PageHeader, Panel } from '@/components/admin';
import { Button, Icon } from '@/components/ui';
import { RichContent } from '@/components/page';
import type { AdminInquiry } from '@/lib/inquiry/adminTypes';
import { InquiryStatusChip } from '@/views/quote/InquiryStatusChip';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import { deleteInquiryAction } from './actions';
import { formatBytes, formatDateTime, type AdminBoard } from './boards';
import s from './AdminInquiry.module.css';

/**
 * 관리자 문의 상세 — /admin/quote/:id
 * 이 화면을 처음 열면 서버(page.tsx)가 상태를 '접수' → '확인중'으로 바꾼 뒤 넘겨 줌.
 * [답변달기/답변 수정] → 답변 편집 화면, [삭제] → 확인 창을 거쳐 삭제
 */
export function AdminInquiryDetailPage({ board, item, user }: { board: AdminBoard; item: AdminInquiry; user: string }) {
  const [, startLogout] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const saved = params.get('saved') === '1';

  const onDelete = () => {
    setConfirm(false);
    setError('');
    startDelete(async () => {
      // 성공하면 서버가 목록으로 보냄(redirect). 실패했을 때만 결과가 돌아옴
      const res = await deleteInquiryAction(board.key, item.id);
      if (res && !res.ok) setError(res.message);
    });
  };

  const info: [string, string][] = [
    ['업체명/이름', item.name],
    ['연락처', item.phone],
    ['이메일', item.email || '—'],
    ['설치지역', item.region],
    ['제품', item.products.join(', ') || '—'],
    ['설치 규격', item.size || '—'],
    ['등록일시', formatDateTime(item.createdAt)],
  ];
  const images = item.attachments.filter((f) => f.kind === 'image');
  const videos = item.attachments.filter((f) => f.kind === 'video');
  const answerPath = `${board.path}/${item.id}/answer`;

  return (
    <AdminShell menu={ADMIN_MENU} current={board.key} user={user} onLogout={() => startLogout(() => logout())}>
      <PageHeader
        breadcrumb={['문의 관리', board.title, `${item.id}번`]}
        title={item.title}
        desc={
          <span className={s.headMeta}>
            <InquiryStatusChip status={item.status} />
            <span>No. {item.id}</span>
          </span>
        }
        actions={
          <>
            <Button variant="secondary" size="sm" href={board.path}>목록</Button>
            <Button variant="danger" size="sm" onClick={() => setConfirm(true)} disabled={deleting}>
              <Icon name="trash" size={16} />
              {deleting ? '삭제 중…' : '삭제'}
            </Button>
            <Button variant="solid" size="sm" href={answerPath}>
              <Icon name="pencil" size={16} />
              {item.answer ? '답변 수정' : '답변달기'}
            </Button>
          </>
        }
      />

      {saved && (
        <Alert tone="success" onClose={() => navigate(`${board.path}/${item.id}`, { replace: true })}>
          답변을 저장했습니다. 고객이 비밀번호로 글을 열면 답변을 볼 수 있습니다.
        </Alert>
      )}
      {error && (
        <Alert tone="danger" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <div className={s.stack}>
        <Panel title="문의 정보">
          <dl className={s.info}>
            {info.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel title="문의 내용">
          {/* 고객 입력은 평문 — React가 문자로 바꿔 보여 줌. 줄바꿈만 살림(pre-line) */}
          <p className={s.message}>{item.message}</p>
        </Panel>

        <Panel title="첨부 파일" desc={item.attachments.length ? `${item.attachments.length}개 · 파일 이름을 누르면 내려받습니다.` : undefined}>
          {item.attachments.length === 0 ? (
            <p className={s.muted}>첨부 파일이 없습니다.</p>
          ) : (
            <>
              {images.length > 0 && (
                <ul className={s.thumbs} aria-label="첨부 이미지">
                  {images.map((f) => (
                    <li key={f.id}>
                      <a href={`/admin/files/${f.id}?view=1`} target="_blank" rel="noopener noreferrer" className={s.thumb} aria-label={`${f.name} 크게 보기 (새 창)`}>
                        {/* 관리자만 열리는 경로라 next/image 최적화를 쓰지 않음 */}
                        <img src={`/admin/files/${f.id}?view=1`} alt="" loading="lazy" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <ul className={s.files}>
                {[...images, ...videos].map((f) => (
                  <li key={f.id}>
                    <Icon name={f.kind === 'video' ? 'video' : 'image'} size={16} />
                    <a href={`/admin/files/${f.id}`} download>{f.name}</a>
                    <span className={s.muted}>{formatBytes(f.size)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel
          title="답변"
          desc={item.answeredAt ? `${formatDateTime(item.answeredAt)} 저장` : undefined}
          actions={
            <Button variant="secondary" size="sm" href={answerPath}>
              {item.answer ? '답변 수정' : '답변달기'}
            </Button>
          }
        >
          {item.answer ? <RichContent html={item.answer} /> : <p className={s.muted}>아직 답변이 없습니다.</p>}
        </Panel>
      </div>

      <ConfirmDialog
        open={confirm}
        tone="danger"
        title="문의를 삭제할까요?"
        message={
          <>
            {item.id}번 「{item.title}」 글과 첨부 파일 {item.attachments.length}개가 모두 삭제됩니다.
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
