'use client';

import { useState, type ReactNode } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Button, cx } from '../ui';
import { Modal } from './Modal';
import { TextInput } from './Form';
import rich from '../page/RichContent.module.css';
import s from './RichEditor.module.css';

interface Props {
  /** 처음 내용 (HTML) — 수정할 때 기존 답변 */
  initialHtml?: string;
  /** 내용이 바뀔 때마다 HTML */
  onChange: (html: string) => void;
  /** 입력칸 이름 (스크린리더) */
  label: string;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * 관리자 에디터 — Tiptap(기본 서식: 굵게·기울임·밑줄·취소선·제목·목록·인용·링크).
 * 여기서 만든 HTML은 서버에서 허용 태그만 남기고 저장한다 (sanitizeAnswerHtml). 에디터의 제한은 편의일 뿐 보안 장치가 아님.
 * 입력칸 모양은 고객 화면 출력(RichContent)과 같은 CSS를 써서 '보이는 대로' 저장되게 함
 */
export function RichEditor({ initialHtml = '', onChange, label, placeholder = '내용을 입력하세요', disabled = false }: Props) {
  const [linkOpen, setLinkOpen] = useState(false);
  const editor = useEditor({
    immediatelyRender: false, // 서버 렌더와 브라우저 첫 화면이 어긋나지 않게 브라우저에서만 그림 (Next 권장 설정)
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: { openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto', 'tel'], defaultProtocol: 'https' },
      }),
    ],
    content: initialHtml,
    editorProps: {
      attributes: { class: cx(rich.rich, s.content), role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, 'data-placeholder': placeholder },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
  });

  return (
    <div className={cx(s.editor, disabled && s.disabled)}>
      {editor ? <Toolbar editor={editor} onLink={() => setLinkOpen(true)} /> : <div className={s.toolbar} aria-hidden="true" />}
      <EditorContent editor={editor} className={s.area} />
      {editor && <LinkDialog open={linkOpen} editor={editor} onClose={() => setLinkOpen(false)} />}
    </div>
  );
}

function Toolbar({ editor, onLink }: { editor: Editor; onLink: () => void }) {
  // 커서 위치의 서식 상태 — 바뀔 때만 다시 그림
  const st = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      link: e.isActive('link'),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();

  return (
    <div className={s.toolbar} role="toolbar" aria-label="서식">
      <Tool label="굵게" active={st.bold} onClick={() => c().toggleBold().run()}><b>B</b></Tool>
      <Tool label="기울임" active={st.italic} onClick={() => c().toggleItalic().run()}><i>I</i></Tool>
      <Tool label="밑줄" active={st.underline} onClick={() => c().toggleUnderline().run()}><u>U</u></Tool>
      <Tool label="취소선" active={st.strike} onClick={() => c().toggleStrike().run()}><s>S</s></Tool>
      <span className={s.sep} aria-hidden="true" />
      <Tool label="큰 제목" active={st.h2} onClick={() => c().toggleHeading({ level: 2 }).run()}>H2</Tool>
      <Tool label="작은 제목" active={st.h3} onClick={() => c().toggleHeading({ level: 3 }).run()}>H3</Tool>
      <span className={s.sep} aria-hidden="true" />
      <Tool label="글머리 목록" active={st.bullet} onClick={() => c().toggleBulletList().run()}>• 목록</Tool>
      <Tool label="번호 목록" active={st.ordered} onClick={() => c().toggleOrderedList().run()}>1. 목록</Tool>
      <Tool label="인용" active={st.quote} onClick={() => c().toggleBlockquote().run()}>“ 인용</Tool>
      <Tool label={st.link ? '링크 수정' : '링크'} active={st.link} onClick={onLink}>링크</Tool>
      <span className={s.sep} aria-hidden="true" />
      <Tool label="실행 취소" disabled={!st.undo} onClick={() => c().undo().run()}>↶</Tool>
      <Tool label="다시 실행" disabled={!st.redo} onClick={() => c().redo().run()}>↷</Tool>
    </div>
  );
}

function Tool({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={cx(s.tool, active && s.on)} aria-label={label} title={label} aria-pressed={active === undefined ? undefined : active} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

/** 링크 넣기·고치기·빼기 — 브라우저 prompt 대신 모달 */
function LinkDialog({ open, editor, onClose }: { open: boolean; editor: Editor; onClose: () => void }) {
  const current = (editor.getAttributes('link').href as string | undefined) ?? '';
  const [error, setError] = useState('');

  const apply = (form: HTMLFormElement) => {
    const raw = String(new FormData(form).get('href') ?? '').trim();
    if (!raw) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return onClose();
    }
    const href = /^(https?:|mailto:|tel:)/i.test(raw) ? raw : `https://${raw}`;
    // 서버에서도 거르지만, 여기서도 http·https·메일·전화만
    if (!/^(https?:\/\/[^\s]+|mailto:[^\s]+|tel:[\d+\-() ]+)$/i.test(href)) return setError('http(s) 주소, mailto:, tel: 형식만 넣을 수 있습니다.');
    const chain = editor.chain().focus().extendMarkRange('link');
    // 선택한 글자가 없으면 주소 자체를 글자로 넣음
    if (editor.state.selection.empty && !editor.isActive('link')) chain.insertContent({ type: 'text', text: raw, marks: [{ type: 'link', attrs: { href } }] }).run();
    else chain.setLink({ href }).run();
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="링크" size="sm">
      {/* key: 열 때마다 현재 링크 값으로 입력칸을 새로 */}
      <form
        key={String(open)}
        onSubmit={(e) => {
          e.preventDefault();
          apply(e.currentTarget);
        }}
        className={s.linkForm}
      >
        <label htmlFor="rich-link" className={s.linkLabel}>주소 (비우고 적용하면 링크 해제)</label>
        <TextInput id="rich-link" name="href" defaultValue={current} placeholder="https://" autoFocus onChange={() => error && setError('')} aria-invalid={error ? true : undefined} />
        {error && <p className={s.linkError} role="alert">{error}</p>}
        <div className={s.linkActions}>
          <Button variant="secondary" size="sm" onClick={onClose}>취소</Button>
          <Button type="submit" variant="solid" size="sm">적용</Button>
        </div>
      </form>
    </Modal>
  );
}
