'use client';

import { useEffect, useRef, useState, useTransition, type ChangeEvent, type DragEvent } from 'react';
import { useNavigate } from '@/lib/router';
import { AdminShell, Alert, ConfirmDialog, Field, PageHeader, Panel, Select, Sortable, Switch, TextInput } from '@/components/admin';
import { Button, Icon, cx } from '@/components/ui';
import {
  ADMIN_CASES_PATH,
  CASE_CATEGORIES,
  CASE_IMAGE_ACCEPT,
  CASE_IMAGE_LABEL,
  CASE_LIMITS,
  CASE_MAX_IMAGES,
  CASE_MAX_IMAGE_MB,
  casesPath,
  isCaseKey,
  precheckCaseImage,
  type CaseImageResult,
  type CaseItem,
} from '@/lib/cases/rules';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import { deleteCaseAction, saveCaseAction } from './actions';
import s from './AdminCases.module.css';

/** 화면의 사진 한 장 — 올리는 중이면 id가 없고 브라우저 미리보기(blob:)를 보여 줌 */
interface Photo {
  key: number;
  id?: number;
  src: string;
  name: string;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

const CATEGORY_OPTIONS = CASE_CATEGORIES.map((c) => ({ value: c.key, label: c.name }));

/**
 * 시공사례 등록·수정 — /admin/cases/new (?cat=보던 탭), /admin/cases/:id
 * 사진은 고르는 즉시 한 장씩 서버에 올리고(/api/admin/cases/image), 저장할 때는 화면 순서대로의 사진 번호만 보냄.
 * 사진 순서는 끌어다 놓기 또는 각 사진의 ◀ ▶ 버튼으로 바꿈. 첫 장이 목록 카드의 대표 사진
 */
export function AdminCaseEditPage({ item, category, user }: { item?: CaseItem; category?: string; user: string }) {
  const [, startLogout] = useTransition();
  const [saving, startSave] = useTransition();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const editing = !!item;

  const [cat, setCat] = useState<string>(item?.category ?? (isCaseKey(category) ? category : ''));
  const [title, setTitle] = useState(item?.title ?? '');
  const [hidden, setHidden] = useState(item?.hidden ?? false);
  const [photos, setPhotos] = useState<Photo[]>(() => (item?.images ?? []).map((im, i) => ({ key: nextKey.current++, id: im.id, src: im.src, name: `사진 ${i + 1}`, status: 'done' })));
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [dropping, setDropping] = useState(false);

  // 올리는 중 화면을 떠나도 미리보기 메모리 해제
  const blobs = useRef(new Set<string>());
  useEffect(() => {
    const set = blobs.current;
    return () => set.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const uploading = photos.some((p) => p.status === 'uploading');
  const done = photos.filter((p) => p.status === 'done');
  const busy = saving || uploading;
  const listTo = cat ? `${ADMIN_CASES_PATH}?cat=${cat}` : ADMIN_CASES_PATH;

  const patch = (key: number, next: Partial<Photo>) => setPhotos((list) => list.map((p) => (p.key === key ? { ...p, ...next } : p)));

  /** 사진 한 장 올리기 — 성공하면 서버 주소로 바꾸고 미리보기 해제 */
  const upload = async (key: number, file: File, preview: string) => {
    const fd = new FormData();
    fd.set('image', file);
    try {
      const res = await fetch('/api/admin/cases/image', { method: 'POST', body: fd });
      if (res.status === 401) return navigate('/admin/login');
      const body = (await res.json().catch(() => null)) as CaseImageResult | null;
      if (!body?.ok) return patch(key, { status: 'error', error: body?.message ?? (res.status === 413 ? `${CASE_MAX_IMAGE_MB}MB 이하의 사진만 올릴 수 있습니다.` : '사진을 올리지 못했습니다.') });
      patch(key, { status: 'done', id: body.id, src: body.src });
      URL.revokeObjectURL(preview);
      blobs.current.delete(preview);
    } catch {
      patch(key, { status: 'error', error: '네트워크 오류로 사진을 올리지 못했습니다.' });
    }
  };

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    const room = CASE_MAX_IMAGES - photos.filter((p) => p.status !== 'error').length;
    if (room <= 0) return setError(`사진은 ${CASE_MAX_IMAGES}장까지 올릴 수 있습니다.`);
    const bad = files.map((f) => [f, precheckCaseImage(f.name, f.size)] as const).filter(([, m]) => m);
    const ok = files.filter((f) => !precheckCaseImage(f.name, f.size)).slice(0, room);
    const msgs = bad.map(([f, m]) => `${f.name}: ${m}`);
    if (files.length - bad.length > room) msgs.push(`사진은 ${CASE_MAX_IMAGES}장까지 올릴 수 있어 ${files.length - bad.length - room}장은 빼고 올립니다.`);
    setError(msgs.join(' / '));

    const queued = ok.map((file) => {
      const preview = URL.createObjectURL(file);
      blobs.current.add(preview);
      return { file, preview, photo: { key: nextKey.current++, src: preview, name: file.name, status: 'uploading' } as Photo };
    });
    setPhotos((list) => [...list, ...queued.map((q) => q.photo)]);
    // 한 장씩 차례로 — 큰 사진 여러 장을 한꺼번에 보내 서버·회선이 막히지 않게
    for (const q of queued) await upload(q.photo.key, q.file, q.preview);
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // 같은 파일을 다시 고를 수 있게
    void addFiles(files);
  };

  // 바탕화면에서 사진 파일을 끌어다 놓기 (사진끼리 순서 바꾸기와는 구분 — 파일일 때만)
  const isFileDrag = (e: DragEvent) => Array.from(e.dataTransfer.types).includes('Files');
  const onDropFiles = (e: DragEvent) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    setDropping(false);
    if (!busy) void addFiles(Array.from(e.dataTransfer.files));
  };

  const remove = (p: Photo) => {
    if (p.src.startsWith('blob:')) {
      URL.revokeObjectURL(p.src);
      blobs.current.delete(p.src);
    }
    setPhotos((list) => list.filter((x) => x.key !== p.key));
  };

  const save = () => {
    if (busy) return;
    if (!isCaseKey(cat)) return setError('분류를 선택해 주세요.');
    if (!title.trim()) return setError('현장명을 입력해 주세요.');
    if (!done.length) return setError('사진을 한 장 이상 올려 주세요.');
    if (photos.some((p) => p.status === 'error')) return setError('올리지 못한 사진이 있습니다. 해당 사진을 지운 뒤 저장해 주세요.');
    setError('');
    startSave(async () => {
      const res = await saveCaseAction({ id: item?.id, category: cat, title, hidden, imageIds: done.map((p) => p.id!) });
      if (!res || !res.ok) return setError(res?.message ?? '저장하지 못했습니다.');
      navigate(`${ADMIN_CASES_PATH}?cat=${cat}&saved=${editing ? 'edit' : 'new'}`, { replace: true });
    });
  };

  const onDelete = () => {
    if (!item) return;
    setConfirm(false);
    startSave(async () => {
      const res = await deleteCaseAction(item.id);
      if (res && !res.ok) setError(res.message);
    });
  };

  return (
    <AdminShell menu={ADMIN_MENU} current="cases" user={user} onLogout={() => startLogout(() => logout())}>
      <PageHeader
        breadcrumb={['게시판 관리', '시공사례', editing ? `${item.id}번 수정` : '등록']}
        title={editing ? '시공사례 수정' : '시공사례 등록'}
        actions={
          editing && !item.hidden ? (
            <a className={s.siteLink} href={casesPath(item.category)} target="_blank" rel="noopener noreferrer">
              고객 화면에서 보기
            </a>
          ) : undefined
        }
      />

      {error && (
        <Alert tone="danger" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <div className={s.stack}>
        <Panel title="기본 정보">
          <div className={s.form}>
            <Field label="분류" required>
              <Select value={cat} onChange={(e) => setCat(e.target.value)} placeholder="분류 선택" options={CATEGORY_OPTIONS} disabled={saving} />
            </Field>
            <Field label="현장명" required>
              <TextInput value={title} onChange={(e) => setTitle(e.target.value)} maxLength={CASE_LIMITS.title} placeholder="예) 인천남동물류센터 하역장 스크린방화셔터" disabled={saving} />
            </Field>
            <div className={s.switchRow}>
              <Switch label="화면 노출" checked={!hidden} onChange={(on) => setHidden(!on)} disabled={saving} />
              <span className={s.muted}>끄면 고객 시공사례 목록과 메인 화면에 보이지 않습니다.</span>
            </div>
          </div>
        </Panel>

        <Panel
          title="현장 사진"
          desc={`${CASE_IMAGE_LABEL} · 한 장 ${CASE_MAX_IMAGE_MB}MB 이하, 최대 ${CASE_MAX_IMAGES}장 (${done.length}/${CASE_MAX_IMAGES}). 끌어다 놓거나 ◀ ▶ 버튼으로 순서를 바꿀 수 있고, 첫 장이 목록의 대표 사진입니다.`}
          actions={
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} disabled={busy || photos.length >= CASE_MAX_IMAGES}>
              <Icon name="upload" size={16} />
              사진 추가
            </Button>
          }
        >
          <input ref={fileRef} type="file" multiple accept={CASE_IMAGE_ACCEPT} onChange={onPick} className="sr-only" tabIndex={-1} aria-hidden="true" />
          <div
            className={cx(s.dropZone, dropping && s.dropping)}
            onDragOver={(e) => {
              if (!isFileDrag(e)) return;
              e.preventDefault();
              setDropping(true);
            }}
            onDragLeave={() => setDropping(false)}
            onDrop={onDropFiles}
          >
            {photos.length === 0 ? (
              <button type="button" className={s.emptyDrop} onClick={() => fileRef.current?.click()} disabled={busy}>
                <Icon name="upload" size={24} />
                <span className={s.emptyTitle}>사진을 끌어다 놓거나 눌러서 선택</span>
                <span className={s.muted}>여러 장을 한 번에 고를 수 있습니다.</span>
              </button>
            ) : (
              <Sortable
                layout="grid"
                label="현장 사진 순서"
                items={photos}
                itemKey={(p) => p.key}
                onChange={setPhotos}
                itemName={(p) => p.name}
                disabled={saving}
                renderItem={(p, t) => (
                  <figure className={cx(s.photo, p.status === 'error' && s.photoError)}>
                    <span className={s.photoThumb}>
                      <img src={p.src} alt={`${t.index + 1}번째 사진`} draggable={false} />
                      {t.index === 0 && <span className={s.cover}>대표</span>}
                      {p.status === 'uploading' && <span className={s.photoState}>올리는 중…</span>}
                      {p.status === 'error' && <span className={s.photoState}>{p.error}</span>}
                    </span>
                    <figcaption className={s.photoBar}>
                      <span className={s.photoNo}>{String(t.index + 1).padStart(2, '0')}</span>
                      <span className={s.photoTools}>
                        <button type="button" className={s.iconBtn} onClick={() => t.move(-1)} disabled={saving || t.isFirst} aria-label={`${t.index + 1}번째 사진을 앞으로`}>
                          <Icon name="left" size={16} />
                        </button>
                        <button type="button" className={s.iconBtn} onClick={() => t.move(1)} disabled={saving || t.isLast} aria-label={`${t.index + 1}번째 사진을 뒤로`}>
                          <Icon name="right" size={16} />
                        </button>
                        <button type="button" className={cx(s.iconBtn, s.danger)} onClick={() => remove(p)} disabled={saving} aria-label={`${t.index + 1}번째 사진 삭제`}>
                          <Icon name="close" size={16} />
                        </button>
                      </span>
                    </figcaption>
                  </figure>
                )}
              />
            )}
          </div>
          {editing && <p className={s.note}>지운 사진은 [수정]을 눌러 저장할 때 완전히 삭제됩니다.</p>}
        </Panel>

        <div className={s.editorActions}>
          {editing && (
            <Button variant="danger" className={s.deleteBtn} onClick={() => setConfirm(true)} disabled={busy}>
              삭제
            </Button>
          )}
          <Button variant="secondary" href={listTo}>
            취소
          </Button>
          <Button variant="solid" onClick={save} disabled={busy} aria-busy={busy}>
            {saving ? '저장 중…' : uploading ? '사진 올리는 중…' : editing ? '수정' : '등록'}
          </Button>
        </div>
      </div>

      {item && (
        <ConfirmDialog
          open={confirm}
          tone="danger"
          title="시공사례를 삭제할까요?"
          message={<>「{item.title}」 사례와 사진 {item.images.length}장이 모두 삭제되며 되돌릴 수 없습니다.</>}
          confirmLabel="삭제"
          onConfirm={onDelete}
          onCancel={() => setConfirm(false)}
        />
      )}
    </AdminShell>
  );
}
