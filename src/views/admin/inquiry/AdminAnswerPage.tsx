'use client';

import { useState, useTransition } from 'react';
import { AdminShell, PageHeader, Panel, RichEditor, DetailActions, Toast } from '@/components/admin';
import { Button } from '@/components/ui';
import type { AdminInquiry } from '@/lib/inquiry/adminTypes';
import { InquiryStatusChip } from '@/views/quote/InquiryStatusChip';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import { saveAnswerAction } from './actions';
import type { AdminBoard } from './boards';
import s from './AdminInquiry.module.css';

/**
 * 답변 편집 — /admin/quote/:id/answer
 * 처음 답변: [답변 저장] [취소] / 이미 답변이 있으면 기존 내용을 불러와 [답변 수정] [취소].
 * 저장하면 서버가 허용 태그만 남겨 저장하고 상태를 '답변완료'로 바꾼 뒤 상세로 보냄
 */
export function AdminAnswerPage({ board, item, user }: { board: AdminBoard; item: AdminInquiry; user: string }) {
  const [, startLogout] = useTransition();
  const [saving, startSave] = useTransition();
  const [html, setHtml] = useState(item.answer ?? '');
  const [error, setError] = useState('');
  const editing = !!item.answer;
  const detailPath = `${board.path}/${item.id}`;

  const save = () => {
    if (saving) return; // 저장 중 연속 클릭 무시
    if (!html.trim()) return setError('답변 내용을 입력해 주세요.');
    setError('');
    startSave(async () => {
      // 성공하면 서버가 상세로 보냄(redirect). 실패했을 때만 결과가 돌아옴
      const res = await saveAnswerAction(board.key, item.id, html);
      if (res && !res.ok) setError(res.message);
    });
  };

  return (
    <AdminShell
      menu={ADMIN_MENU}
      current={board.key}
      user={user}
      onLogout={() => startLogout(() => logout())}
      title={editing ? '답변 수정' : '답변달기'}
      crumb={['문의 관리', board.title, `${item.id}번`, editing ? '답변 수정' : '답변달기']}
    >
      <PageHeader
        desc={
          <span className={s.headMeta}>
            <InquiryStatusChip status={item.status} />
            <span>{item.title}</span>
          </span>
        }
      />

      {error && (
        <Toast tone="danger" onClose={() => setError('')}>
          {error}
        </Toast>
      )}

      <div className={s.stack}>
        <Panel title="문의 내용" desc={`${item.name} · ${item.phone}`}>
          <p className={s.question}>{item.message}</p>
        </Panel>

        <Panel title="답변" desc="고객이 비밀번호로 글을 열면 이 답변이 보입니다.">
          <RichEditor label="답변 내용" initialHtml={item.answer ?? ''} onChange={setHtml} placeholder="답변 내용을 입력하세요" disabled={saving} />
          <DetailActions>
            <Button variant="secondary" href={detailPath}>
              취소
            </Button>
            <Button variant="solid" onClick={save} disabled={saving} aria-busy={saving}>
              {saving ? '저장 중…' : editing ? '답변 수정' : '답변 저장'}
            </Button>
          </DetailActions>
        </Panel>
      </div>
    </AdminShell>
  );
}
