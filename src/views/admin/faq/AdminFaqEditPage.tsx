'use client';

import { useState, useTransition } from 'react';
import { AdminShell, Alert, ConfirmDialog, Field, FormActions, PageHeader, Panel, RadioGroup, TextInput, Textarea } from '@/components/admin';
import { Button } from '@/components/ui';
import { FAQ_CATEGORIES, FAQ_MAX_ANSWER, FAQ_MAX_QUESTION, validateFaq, type AdminFaqRow, type FaqCategory, type FaqErrors } from '@/data/faq';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import { deleteFaqAction, saveFaqAction } from './actions';
import s from './AdminFaq.module.css';

/**
 * FAQ 등록·수정 — /admin/faq/new · /admin/faq/:id
 * item이 없으면 등록(새 글은 공개 상태), 있으면 수정 + [삭제]. 저장·삭제가 끝나면 서버가 목록으로 보냄
 */
export function AdminFaqEditPage({ item, user }: { item: AdminFaqRow | null; user: string }) {
  const [, startLogout] = useTransition();
  const [pending, startAction] = useTransition();
  const [category, setCategory] = useState<FaqCategory | ''>(item?.category ?? '');
  const [question, setQuestion] = useState(item?.q ?? '');
  const [answer, setAnswer] = useState(item?.a ?? '');
  const [errors, setErrors] = useState<FaqErrors>({});
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const editing = !!item;

  const save = () => {
    if (pending) return; // 저장 중 연속 클릭 무시
    const e = validateFaq({ category, question, answer });
    setErrors(e);
    setError('');
    if (Object.keys(e).length) {
      // 첫 오류 칸으로 포커스
      const first = (['category', 'question', 'answer'] as const).find((k) => e[k]);
      document.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    startAction(async () => {
      // 성공하면 서버가 목록으로 보냄(redirect). 실패했을 때만 결과가 돌아옴
      const res = await saveFaqAction(item?.id ?? null, { category, question, answer });
      if (res && !res.ok) {
        setError(res.message);
        if (res.errors) setErrors(res.errors);
      }
    });
  };

  const onDelete = () => {
    if (!item) return;
    setConfirm(false);
    startAction(async () => {
      const res = await deleteFaqAction(item.id);
      if (res && !res.ok) setError(res.message);
    });
  };

  return (
    <AdminShell menu={ADMIN_MENU} current="faq" user={user} onLogout={() => startLogout(() => logout())}>
      <PageHeader breadcrumb={['게시판 관리', 'FAQ', editing ? '수정' : '등록']} title={editing ? 'FAQ 수정' : 'FAQ 등록'} desc={editing && item.hidden ? '숨김 상태인 글입니다. 공개는 목록의 숨김 스위치로 바꿀 수 있습니다.' : undefined} />

      {error && (
        <Alert tone="danger" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <form
        className={s.form}
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          save();
        }}
      >
        <Panel>
          <div className={s.fields}>
            <Field label="분류" layout="row" required group error={errors.category}>
              <RadioGroup name="category" options={FAQ_CATEGORIES} value={category} onChange={(v) => setCategory(v as FaqCategory)} />
            </Field>
            <Field label="제목" layout="row" required error={errors.question} help={`${question.length} / ${FAQ_MAX_QUESTION}자`}>
              <TextInput name="question" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={FAQ_MAX_QUESTION} placeholder="질문을 입력하세요" disabled={pending} />
            </Field>
            <Field label="내용" layout="row" required error={errors.answer} help={`줄바꿈은 사이트에 그대로 보입니다. ${answer.length.toLocaleString()} / ${FAQ_MAX_ANSWER.toLocaleString()}자`}>
              <Textarea name="answer" rows={10} value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={FAQ_MAX_ANSWER} placeholder="답변을 입력하세요" disabled={pending} />
            </Field>
          </div>

          <div className={s.actionRow}>
            {editing && (
              <Button type="button" variant="danger" onClick={() => setConfirm(true)} disabled={pending}>
                삭제
              </Button>
            )}
            <FormActions>
              <Button variant="secondary" href="/admin/faq">
                취소
              </Button>
              <Button type="submit" variant="solid" disabled={pending} aria-busy={pending}>
                {pending ? '저장 중…' : editing ? '수정' : '등록'}
              </Button>
            </FormActions>
          </div>
        </Panel>
      </form>

      {editing && (
        <ConfirmDialog
          open={confirm}
          tone="danger"
          title="FAQ를 삭제할까요?"
          message={
            <>
              「{item.q}」 글이 삭제됩니다.
              <br />
              삭제하면 되돌릴 수 없습니다. 잠시 내리려면 숨김을 이용하세요.
            </>
          }
          confirmLabel="삭제"
          onConfirm={onDelete}
          onCancel={() => setConfirm(false)}
        />
      )}
    </AdminShell>
  );
}
