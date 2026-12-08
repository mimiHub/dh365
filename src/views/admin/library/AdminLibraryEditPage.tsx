'use client';

import { useEffect, useRef, useState, useTransition, type ChangeEvent } from 'react';
import { useNavigate } from '@/lib/router';
import { AdminShell, Field, Panel, RichEditor, HeadSwitch, TextInput, DetailActions, Toast } from '@/components/admin';
import { Button, Icon, cx } from '@/components/ui';
import { formatFileSize } from '@/lib/notice/rules';
import {
  ADMIN_LIBRARY_PATH,
  LIBRARY_ACCEPT,
  LIBRARY_FEATURES,
  LIBRARY_FILE_LABEL,
  LIBRARY_IMAGE_ACCEPT,
  LIBRARY_IMAGE_LABEL,
  LIBRARY_LIMITS,
  LIBRARY_MAX_FILES,
  LIBRARY_MAX_FILE_MB,
  LIBRARY_MAX_IMAGE_MB,
  LIBRARY_MAX_LINKS,
  adminLibraryListPath,
  isHttpUrl,
  libraryCategory,
  normalizeUrl,
  precheckLibraryFile,
  precheckLibraryImage,
  videoEmbed,
  type LibraryDetail,
  type LibraryImageResult,
  type LibraryKey,
  type LibraryNewsLink,
  type LibrarySaveResult,
} from '@/lib/library/rules';
import { logout } from '../actions';
import { ADMIN_MENU } from '../adminMenu';
import s from './AdminLibrary.module.css';

/** 화면에서 쓰는 링크 줄 — key는 줄 추가·삭제 때 입력칸이 섞이지 않게 */
type LinkRow = LibraryNewsLink & { key: number };

/**
 * 자료실 편집 — 목록의 [등록] → /admin/library/new?cat=분류 (새 글), 상세의 [수정] → /admin/library/:id/edit (기존 글).
 * 분류는 등록할 때 정해지고(목록에서 보던 탭) 바꾸지 않음. 분류마다 보이는 칸이 다름:
 * - 시방서·도면 / 관련법규 : 본문 + 첨부
 * - 보도자료 : 본문(이미지 넣기) + 신문기사 링크 + 첨부
 * - 동영상자료 : 동영상 주소 + 설명 본문
 * 첨부 용량 때문에 Server Action 대신 POST /api/admin/library로 보냄. 서버가 형식·내용을 다시 검사하고
 * 본문 HTML은 허용 태그(+이 사이트에 올린 이미지)만 남겨 저장한다 (에디터·브라우저 검사는 편의일 뿐)
 */
export function AdminLibraryEditPage({ item, category, user }: { item?: LibraryDetail; category: LibraryKey; user: string }) {
  const [, startLogout] = useTransition();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const nextKey = useRef(0);
  const cat = libraryCategory(item?.category ?? category);
  const feat = LIBRARY_FEATURES[cat.key];

  const [title, setTitle] = useState(item?.title ?? '');
  const [html, setHtml] = useState(item?.html ?? '');
  const [hidden, setHidden] = useState(item?.hidden ?? false);
  const [videoUrl, setVideoUrl] = useState(item?.videoUrl ?? '');
  const [links, setLinks] = useState<LinkRow[]>(() => (item?.links ?? []).map((l) => ({ ...l, key: nextKey.current++ })));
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
  const cancelTo = editing ? `${ADMIN_LIBRARY_PATH}/${item.id}` : adminLibraryListPath(cat.key);

  // 동영상 주소 안내 — 유튜브·비메오면 페이지 안에서 재생, 그 밖은 링크
  const videoNorm = normalizeUrl(videoUrl);
  const videoHint = !videoNorm
    ? '유튜브·비메오 주소는 페이지 안에서 재생되고, 그 밖의 사이트는 「영상 보러 가기」 링크로 연결됩니다.'
    : !isHttpUrl(videoNorm)
      ? '주소 형식이 올바르지 않습니다.'
      : videoEmbed(videoNorm)
        ? `${videoEmbed(videoNorm)!.provider === 'youtube' ? '유튜브' : '비메오'} 영상 — 페이지 안에서 재생됩니다.`
        : '유튜브·비메오가 아닌 주소 — 「영상 보러 가기」 링크로 연결됩니다.';

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = ''; // 같은 파일을 다시 고를 수 있게
    for (const f of picked) {
      const msg = precheckLibraryFile(f.name, f.size);
      if (msg) return setError(`${f.name}: ${msg}`);
    }
    if (fileCount + picked.length > LIBRARY_MAX_FILES) return setError(`첨부 파일은 ${LIBRARY_MAX_FILES}개까지 올릴 수 있습니다.`);
    setError('');
    setAdded([...added, ...picked]);
  };

  /** 본문 이미지 — 고르는 즉시 서버에 올리고 주소를 받아 본문에 넣음 */
  const uploadImage = async (file: File): Promise<{ src: string } | { error: string }> => {
    const pre = precheckLibraryImage(file.name, file.size);
    if (pre) return { error: `${file.name}: ${pre}` };
    const fd = new FormData();
    fd.set('image', file);
    try {
      const res = await fetch('/api/admin/library/image', { method: 'POST', body: fd });
      if (res.status === 401) {
        navigate('/admin/login');
        return { error: '로그인이 필요합니다.' };
      }
      const body = (await res.json().catch(() => null)) as LibraryImageResult | null;
      if (!body?.ok) return { error: body?.message ?? '이미지를 올리지 못했습니다. 잠시 후 다시 시도해 주세요.' };
      setError('');
      return { src: body.src };
    } catch {
      return { error: '네트워크 오류로 이미지를 올리지 못했습니다.' };
    }
  };

  const setLink = (key: number, patch: Partial<LibraryNewsLink>) => setLinks(links.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const save = async () => {
    if (saving) return; // 저장 중 연속 클릭 무시
    if (!title.trim()) return setError('제목을 입력해 주세요.');
    if (feat.video && !videoUrl.trim()) return setError('동영상 주소를 입력해 주세요.');
    for (const [i, l] of links.entries()) {
      if (!l.title.trim() && !l.url.trim()) continue;
      if (!l.title.trim()) return setError(`${i + 1}번째 기사 링크의 제목을 입력해 주세요.`);
      if (!isHttpUrl(normalizeUrl(l.url))) return setError(`${i + 1}번째 기사 링크 주소가 올바르지 않습니다.`);
    }
    setError('');
    setSaving(true);
    const fd = new FormData();
    if (item) fd.set('id', String(item.id));
    else fd.set('category', cat.key);
    fd.set('title', title);
    fd.set('html', html);
    if (hidden) fd.set('hidden', '1');
    if (feat.video) fd.set('videoUrl', videoUrl);
    if (feat.links) {
      for (const l of links) {
        fd.append('linkTitle', l.title);
        fd.append('linkUrl', l.url);
      }
    }
    for (const id of removed) fd.append('removeFiles', String(id));
    for (const f of added) fd.append('files', f);
    try {
      const res = await fetch('/api/admin/library', { method: 'POST', body: fd });
      const body = (await res.json().catch(() => null)) as LibrarySaveResult | null;
      if (res.status === 401) return navigate('/admin/login');
      if (!body?.ok) {
        setError(body?.message ?? (res.status === 413 ? '첨부 파일 용량이 너무 큽니다.' : '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
        setSaving(false);
        return;
      }
      navigate(`${ADMIN_LIBRARY_PATH}/${body.id}?saved=${editing ? '1' : 'new'}`, { replace: true });
    } catch {
      setError('네트워크 오류로 저장하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.');
      setSaving(false);
    }
  };

  return (
    <AdminShell
      menu={ADMIN_MENU}
      current="library"
      user={user}
      onLogout={() => startLogout(() => logout())}
      title={editing ? '자료 수정' : '자료 등록'}
      crumb={['게시판 관리', '자료실', cat.name, ...(editing ? [`${item.id}번`, '수정'] : ['등록'])]}
    >
      {error && (
        <Toast tone="danger" onClose={() => setError('')}>
          {error}
        </Toast>
      )}

      <div className={s.stack}>
        <Panel title="기본 정보" actions={<HeadSwitch label="화면 노출" tip="끄면 고객 자료실(목록·상세)에 보이지 않습니다." checked={!hidden} onChange={(on) => setHidden(!on)} disabled={saving} />}>
          <div className={s.form}>
            <Field label="분류" help={editing ? '등록한 뒤에는 분류를 바꿀 수 없습니다.' : '목록에서 보던 탭으로 등록됩니다. 다른 분류는 목록에서 탭을 바꾼 뒤 등록하세요.'}>
              <p className={s.catValue}>{cat.name}</p>
            </Field>
            <Field label="제목" required>
              <TextInput value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LIBRARY_LIMITS.title} placeholder="제목을 입력하세요" disabled={saving} />
            </Field>
          </div>
        </Panel>

        {feat.video && (
          <Panel title="동영상">
            <Field label="동영상 주소" required>
              <TextInput
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                maxLength={LIBRARY_LIMITS.url}
                placeholder="https://www.youtube.com/watch?v=…"
                inputMode="url"
                disabled={saving}
              />
            </Field>
            <p className={cx(s.videoHint, videoNorm && videoEmbed(videoNorm) && s.ok)}>{videoHint}</p>
          </Panel>
        )}

        <Panel title={feat.video ? '설명' : '본문'} desc={feat.images ? `툴바의 [이미지]로 본문에 사진을 넣을 수 있습니다 (${LIBRARY_IMAGE_LABEL} · ${LIBRARY_MAX_IMAGE_MB}MB 이하).` : undefined}>
          <RichEditor
            label={feat.video ? '동영상 설명' : '자료 본문'}
            initialHtml={item?.html ?? ''}
            onChange={setHtml}
            placeholder={feat.video ? '영상 설명을 입력하세요 (선택)' : '내용을 입력하세요'}
            disabled={saving}
            image={feat.images ? { accept: LIBRARY_IMAGE_ACCEPT, upload: uploadImage, onError: setError } : undefined}
          />
        </Panel>

        {feat.links && (
          <Panel
            title="신문기사 링크"
            desc={`상세 화면 「관련 기사」에 표시되고, 누르면 새 창으로 열립니다. 최대 ${LIBRARY_MAX_LINKS}개 (${links.length}/${LIBRARY_MAX_LINKS})`}
            actions={
              <Button variant="secondary" size="sm" onClick={() => setLinks([...links, { title: '', url: '', key: nextKey.current++ }])} disabled={saving || links.length >= LIBRARY_MAX_LINKS}>
                <Icon name="plus" size={16} />
                링크 추가
              </Button>
            }
          >
            {links.length === 0 ? (
              <p className={s.muted}>등록된 기사 링크가 없습니다.</p>
            ) : (
              <ul className={s.linkRows}>
                {links.map((l, i) => (
                  <li key={l.key} className={s.linkRow}>
                    <Field label={`기사 제목 ${i + 1}`}>
                      <TextInput value={l.title} onChange={(e) => setLink(l.key, { title: e.target.value })} maxLength={LIBRARY_LIMITS.linkTitle} placeholder="신문기사 제목" disabled={saving} />
                    </Field>
                    <Field label={`기사 주소 ${i + 1}`}>
                      <TextInput value={l.url} onChange={(e) => setLink(l.key, { url: e.target.value })} maxLength={LIBRARY_LIMITS.url} placeholder="https://" inputMode="url" disabled={saving} />
                    </Field>
                    <button type="button" className={s.iconBtn} onClick={() => setLinks(links.filter((x) => x.key !== l.key))} disabled={saving} aria-label={`${i + 1}번째 기사 링크 삭제`}>
                      <Icon name="close" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {feat.files && (
          <Panel
            title="첨부 파일"
            desc={`${LIBRARY_FILE_LABEL} · 파일당 ${LIBRARY_MAX_FILE_MB}MB, 최대 ${LIBRARY_MAX_FILES}개 (${fileCount}/${LIBRARY_MAX_FILES})`}
            actions={
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} disabled={saving || fileCount >= LIBRARY_MAX_FILES}>
                <Icon name="upload" size={16} />
                파일 선택
              </Button>
            }
          >
            <input ref={fileRef} type="file" multiple accept={LIBRARY_ACCEPT} onChange={onPick} className="sr-only" tabIndex={-1} aria-hidden="true" />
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
                        <button type="button" className={s.iconBtn} onClick={() => setRemoved([...removed, f.id])} disabled={saving} aria-label={`${f.name} 첨부 삭제`}>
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
                        <button type="button" className={s.iconBtn} onClick={() => setAdded(added.filter((_, j) => j !== i))} disabled={saving} aria-label={`${f.name} 첨부 취소`}>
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
        )}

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
