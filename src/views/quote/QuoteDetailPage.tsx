'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from '@/lib/router';
import type { InquiryDetail, InquiryListItem } from '@/lib/inquiry/rules';
import type { Board } from './boards';
import { Button, Icon, cx } from '../../components/ui';
import { AttachmentList, PostHeader, RichContent, SubHero } from '../../components/page';
import { InquiryStatusChip } from './InquiryStatusChip';
import { openInquiryAction } from './actions';
import s from './QuoteDetail.module.css';

/**
 * 문의 상세 — /quote/:id · /design/:id
 * 서버(page.tsx)가 DB에서 찾은 글의 요약(제목·가린 글쓴이·상태)만 받아 비밀번호 화면을 그림.
 * 비밀번호를 서버로 보내 맞을 때만 글 내용을 받아 옴 → 화면 코드·페이지 소스에는 글 내용이 없음.
 * 받은 내용은 이 화면의 state에만 둠 (새로고침·다시 방문하면 비밀번호를 다시 물음)
 * 관리자로 로그인했으면 서버가 adminDetail로 글 내용을 함께 넘겨 비밀번호 없이 바로 보여 줌
 */
export function QuoteDetailPage({ board, item, adminDetail }: { board: Board; item: InquiryListItem; adminDetail?: InquiryDetail }) {
  const location = useLocation();
  // 목록에서 왔으면 보던 검색·페이지로, 주소로 바로 왔으면 목록 첫 페이지로
  const backTo = (location.state as { from?: string } | null)?.from ?? board.path;
  const [detail, setDetail] = useState<InquiryDetail | null>(adminDetail ?? null);

  return (
    <>
      <SubHero en={board.en} title={board.title} desc={board.desc} image={board.hero?.image} position={board.hero?.position} sub="상세" />
      <div className={cx('container', s.body)}>
        {detail ? <Post item={item} detail={detail} backTo={backTo} adminPath={adminDetail ? `/admin/${board.key}/${item.id}` : undefined} /> : <Gate board={board} item={item} backTo={backTo} onOpen={setDetail} />}
      </div>
    </>
  );
}

/** 비밀번호 확인 — 서버에서 확인 (틀린 횟수 제한은 서버가 관리) */
function Gate({ board, item, backTo, onOpen }: { board: Board; item: InquiryListItem; backTo: string; onOpen: (d: InquiryDetail) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const pw = String(new FormData(e.currentTarget).get('password') ?? '');
    if (!pw) {
      setError('비밀번호를 입력해 주세요.');
      input.current?.focus();
      return;
    }
    setPending(true);
    try {
      const res = await openInquiryAction(board.key, item.id, pw);
      if (res.ok) return onOpen(res.detail);
      setError(res.message);
      input.current?.select(); // 틀린 값을 전체 선택 → 바로 다시 입력
    } catch {
      setError('네트워크 오류로 확인하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setPending(false);
    }
  };

  return (
    <section className={s.gate} aria-labelledby="gate-title">
      <span className={s.gateIcon} aria-hidden="true">
        <Icon name="lock" size={28} />
      </span>
      <h2 id="gate-title" className={s.gateTitle}>비밀글입니다</h2>
      <p className={s.gateDesc}>글을 쓸 때 입력한 비밀번호를 입력해 주세요.</p>

      <dl className={s.gatePost}>
        <div>
          <dt>제목</dt>
          <dd>{item.title}</dd>
        </div>
        <div>
          <dt>글쓴이</dt>
          <dd>{item.author}</dd>
        </div>
      </dl>

      <form className={s.gateForm} onSubmit={onSubmit} noValidate>
        <label htmlFor="gate-pw" className="sr-only">비밀번호</label>
        <input
          ref={input}
          id="gate-pw"
          name="password"
          type="password"
          maxLength={64}
          autoComplete="current-password"
          autoFocus
          placeholder="비밀번호"
          className={s.gateInput}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'gate-err' : undefined}
          onChange={() => error && setError('')}
        />
        <Button type="submit" className={s.gateBtn} disabled={pending} aria-busy={pending}>
          {pending ? '확인 중…' : '확인'}
        </Button>
      </form>
      {error && (
        <p id="gate-err" className={s.gateError} role="alert">
          {error}
        </p>
      )}

      <Link to={backTo} className={s.back}>목록으로</Link>
    </section>
  );
}

const dateOf = (ms: number) => new Date(ms).toLocaleDateString('ko-KR');

/** 글 내용 + 답변 — 고객 입력은 모두 React가 문자로 바꿔(이스케이프) 보여 줌 */
function Post({ item, detail: d, backTo, adminPath }: { item: InquiryListItem; detail: InquiryDetail; backTo: string; adminPath?: string }) {
  const rows: [string, string][] = [
    ['업체명/이름', d.name],
    ['연락처', d.phone],
    ['이메일', d.email || '—'],
    ['설치지역', d.region],
    ['제품', d.products.join(', ') || '—'],
    ['설치 규격', d.size || '—'],
  ];

  return (
    <article className={s.post} aria-labelledby="post-title">
      <PostHeader badges={<InquiryStatusChip status={item.status} />} no={item.id} title={item.title} meta={[`글쓴이 ${item.author}`]} />

      <dl className={s.info}>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div>
          <dt>첨부자료</dt>
          <dd>{d.files.length ? <AttachmentList items={d.files.map((name) => ({ name }))} /> : '—'}</dd>
        </div>
        <div>
          <dt>동영상</dt>
          <dd>{d.video ? <AttachmentList label="동영상" items={[{ name: d.video, kind: 'video' }]} /> : '—'}</dd>
        </div>
      </dl>

      <section className={s.content} aria-label="문의 내용">
        <h3 className={s.contentTitle}>문의 내용</h3>
        {/* pre-line: 글쓴이가 넣은 줄바꿈을 그대로 보여 줌 (HTML로 넣지 않아 안전) */}
        <p className={s.contentBody}>{d.message}</p>
      </section>

      {d.answer ? (
        <section className={s.answer} aria-labelledby="answer-title">
          <h3 id="answer-title" className={s.answerTitle}>
            <span className={s.answerBadge}>답변</span>
            (주)대한방화 담당자{d.answer.at ? ` · ${dateOf(d.answer.at)}` : ''}
          </h3>
          {/* 답변은 관리자 에디터 HTML — 서버에서 허용 태그만 남긴 값 (inquiryRead.ts) */}
          <RichContent html={d.answer.body} />
        </section>
      ) : (
        <p className={s.waiting}>
          {item.status === 'checking' ? '담당자가 내용을 확인하고 있습니다.' : '문의가 접수되었습니다. 담당자가 확인한 뒤 답변을 드립니다.'} 답변이 등록되면 남겨 주신 연락처로도 안내해 드립니다.
        </p>
      )}

      <div className={s.actions}>
        <Button href={backTo} variant="secondary">목록으로</Button>
        {/* 관리자로 로그인해 비밀번호 없이 연 경우 — 관리자 화면(답변 작성)으로 바로 */}
        {adminPath && <Button href={adminPath}>관리자 화면에서 보기</Button>}
      </div>
    </article>
  );
}
