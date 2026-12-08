'use client';

import { useEffect, useRef, useState, useTransition, type ChangeEvent } from 'react';
import { useNavigate } from '@/lib/router';
import { AdminShell, Field, Panel, RichEditor, HeadSwitch, TextInput, DetailActions, Toast } from '@/components/admin';
import { Button, Icon } from '@/components/ui';
import {
  ADMIN_NOTICE_PATH,
  NOTICE_ACCEPT,
  NOTICE_FILE_LABEL,
  NOTICE_LIMITS,
  NOTICE_MAX_FILES,
  NOTICE_MAX_FILE_MB,
  formatFileSize,
  precheckNoticeFile,
  type NoticeDetail,
  type NoticeSaveResult,
} from '@/lib/notice/rules';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import s from './AdminNotice.module.css';

/**
 * 공지 편집 — 목록의 [등록] → /admin/notice/new (새 글), 상세의 [수정] → /admin/notice/:id/edit (기존 글).
 * 첨부 용량 때문에 Server Action 대신 POST /api/admin/notice로 보냄. 서버가 형식·내용을 다시 검사하고
 * 본문 HTML은 허용 태그만 남겨 저장한다 (에디터·브라우저 검사는 편의일 뿐)
 */
export function AdminNoticeEditPage({ item, user }: { item?: NoticeDetail; user: string }) {
  const [, startLogout] = useTransition();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [title, setTitle] = useState(item?.title ?? '');
  const [html, setHtml] = useState(item?.html ?? '');
  const [hidden, setHidden] = useState(item?.hidden ?? false);
  const [pinned, setPinned] = useState(item?.pinned ?? false);
  const [removed, setRemoved] = useState<number[]>([]);
  const [added, setAdded] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const editing = !!item;
  const kept = (item?.attachments ?? []).filter((f) => !removed.includes(f.id));
  const fileCount = kept.length + added.length;
  const totalSize = kept.reduce((a, f) => a + f.size, 0) + added.reduce((a, f) => a + f.size, 0);
  // 파일을 새로 고르면 목록 상자 맨 아래(방금 추가한 파일)로 스크롤
  const addedCount = added.length;
  // 목록 상자 위·아래에 더 있는지 — 있으면 그쪽 가장자리를 흐리게
  const [edge, setEdge] = useState({ top: false, bottom: false });
  const updateEdge = () => {
    const el = listRef.current;
    if (!el) return;
    const top = el.scrollTop > 1;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    setEdge((e) => (e.top === top && e.bottom === bottom ? e : { top, bottom }));
  };
  useEffect(() => {
    const el = listRef.current;
    if (el && addedCount > 0) el.scrollTop = el.scrollHeight;
    updateEdge();
  }, [addedCount, fileCount]);
  const cancelTo = editing ? `${ADMIN_NOTICE_PATH}/${item.id}` : ADMIN_NOTICE_PATH;

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = ''; // 같은 파일을 다시 고를 수 있게
    for (const f of picked) {
      const msg = precheckNoticeFile(f.name, f.size);
      if (msg) return setError(`${f.name}: ${msg}`);
    }
    if (fileCount + picked.length > NOTICE_MAX_FILES) return setError(`첨부 파일은 ${NOTICE_MAX_FILES}개까지 올릴 수 있습니다.`);
    setError('');
    setAdded([...added, ...picked]);
  };

  const save = async () => {
    if (saving) return; // 저장 중 연속 클릭 무시
    if (!title.trim()) return setError('제목을 입력해 주세요.');
    if (!html.trim()) return setError('본문을 입력해 주세요.');
    setError('');
    setSaving(true);
    const fd = new FormData();
    if (item) fd.set('id', String(item.id));
    fd.set('title', title);
    fd.set('html', html);
    if (pinned) fd.set('pinned', '1');
    if (hidden) fd.set('hidden', '1');
    for (const id of removed) fd.append('removeFiles', String(id));
    for (const f of added) fd.append('files', f);
    try {
      const res = await fetch('/api/admin/notice', { method: 'POST', body: fd });
      const body = (await res.json().catch(() => null)) as NoticeSaveResult | null;
      if (res.status === 401) return navigate('/admin/login');
      if (!body?.ok) {
        setError(body?.message ?? '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        setSaving(false);
        return;
      }
      navigate(`${ADMIN_NOTICE_PATH}/${body.id}?saved=${editing ? '1' : 'new'}`, { replace: true });
    } catch {
      setError('네트워크 오류로 저장하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.');
      setSaving(false);
    }
  };

  return (
    <AdminShell
      menu={ADMIN_MENU}
      current="notice"
      user={user}
      onLogout={() => startLogout(() => logout())}
      title={editing ? '공지사항 수정' : '공지사항 등록'}
      crumb={['게시판 관리', '공지사항', ...(editing ? [`${item.id}번`, '수정'] : ['등록'])]}
    >
      {error && (
        <Toast tone="danger" onClose={() => setError('')}>
          {error}
        </Toast>
      )}

      <div className={s.stack}>
        <Panel
          title="기본 정보"
          actions={
            <>
              <HeadSwitch label="화면 노출" tip="끄면 고객 화면(목록·상세·메인)에 보이지 않습니다." checked={!hidden} onChange={(on) => setHidden(!on)} disabled={saving} />
              <HeadSwitch
                label="상단 고정"
                tip={hidden ? '화면 노출을 켜야 상단 고정을 쓸 수 있습니다.' : '켜면 목록 맨 위에 고정되고 번호 대신 「공지」가 표시됩니다.'}
                checked={pinned}
                onChange={setPinned}
                disabled={saving || hidden}
              />
            </>
          }
        >
          <div className={s.form}>
            <Field label="제목" required>
              <TextInput value={title} onChange={(e) => setTitle(e.target.value)} maxLength={NOTICE_LIMITS.title} placeholder="제목을 입력하세요" disabled={saving} />
            </Field>
          </div>
        </Panel>

        <Panel title="본문">
          <RichEditor label="공지 본문" initialHtml={item?.html ?? ''} onChange={setHtml} placeholder="공지 내용을 입력하세요" disabled={saving} />
        </Panel>

        <Panel
          title="첨부 파일"
          desc={`${NOTICE_FILE_LABEL} · 파일당 ${NOTICE_MAX_FILE_MB}MB, 최대 ${NOTICE_MAX_FILES}개 (${fileCount}/${NOTICE_MAX_FILES})`}
          actions={
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} disabled={saving || fileCount >= NOTICE_MAX_FILES}>
              <Icon name="upload" size={16} />
              파일 선택
            </Button>
          }
        >
          <input ref={fileRef} type="file" multiple accept={NOTICE_ACCEPT} onChange={onPick} className="sr-only" tabIndex={-1} aria-hidden="true" />
          {fileCount === 0 ? (
            <p className={s.muted}>첨부 파일이 없습니다.</p>
          ) : (
            <>
              <p className={s.fileSummary}>
                <strong>{fileCount}개</strong> · 총 {formatFileSize(totalSize)}
              </p>
              <div className={s.fileBox} data-top={edge.top || undefined} data-bottom={edge.bottom || undefined}>
                <ul ref={listRef} className={s.fileList} onScroll={updateEdge}>
                  {kept.map((f) => (
                    <li key={`k${f.id}`}>
                      <Icon name="clip" size={16} />
                      <span className={s.fileName}>{f.name}</span>
                      <span className={s.muted}>{formatFileSize(f.size)}</span>
                      <button type="button" className={s.fileRemove} onClick={() => setRemoved([...removed, f.id])} disabled={saving} aria-label={`${f.name} 첨부 삭제`}>
                        <Icon name="close" size={16} />
                      </button>
                    </li>
                  ))}
                  {added.map((f, i) => (
                    <li key={`a${i}-${f.name}`}>
                      <Icon name="clip" size={16} />
                      <span className={s.fileName}>{f.name}</span>
                      <span className={s.newTag}>새 파일</span>
                      <span className={s.muted}>{formatFileSize(f.size)}</span>
                      <button type="button" className={s.fileRemove} onClick={() => setAdded(added.filter((_, j) => j !== i))} disabled={saving} aria-label={`${f.name} 첨부 취소`}>
                        <Icon name="close" size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
          {removed.length > 0 && <p className={s.note}>삭제 표시한 첨부 {removed.length}개는 저장할 때 지워집니다.</p>}
        </Panel>

        <DetailActions>
          <Button variant="secondary" href={cancelTo}>
            취소
          </Button>
          <Button variant="solid" onClick={save} disabled={saving} aria-busy={saving}>
            {saving ? '저장 중…' : editing ? '수정' : '등록'}
          </Button>
        </DetailActions>
      </div>
    </AdminShell>
  );
}
