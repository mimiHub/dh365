import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { Icon, cx } from '../ui';
import { FieldContext, useFieldControl } from './fieldContext';
import s from './Form.module.css';

/* ─────────────────────────────────────────────
 * 폼 조각 — <Field>가 label·도움말·오류를 그리고, 안에 넣은 입력칸에
 * id / aria-describedby / aria-invalid / required를 Context로 자동 연결.
 *
 *   <Field label="배너 제목" required help="40자 이내" error={errors.title}>
 *     <TextInput name="title" maxLength={40} />
 *   </Field>
 *
 * → 쓰는 쪽은 id를 짝맞출 필요가 없고, 스크린리더는 '배너 제목, 필수, 40자 이내'로 읽음
 * ───────────────────────────────────────────── */

interface FieldProps {
  label: string;
  children: ReactNode;
  required?: boolean;
  /** 입력 아래 회색 안내 */
  help?: ReactNode;
  /** 있으면 빨간 오류 문구 + 입력칸 빨간 테두리 */
  error?: string;
  /**
   * - stack : 라벨 위, 입력 아래 (기본 · 필터·좁은 칸)
   * - row   : 라벨 왼쪽 140px, 입력 오른쪽 (등록·수정 폼)
   */
  layout?: 'stack' | 'row';
  /** 라벨이 가리킬 입력이 여러 개일 때(라디오·체크박스 묶음) — fieldset/legend로 */
  group?: boolean;
  className?: string;
}

export function Field({ label, children, required = false, help, error, layout = 'stack', group, className }: FieldProps) {
  const id = useId();
  const helpId = help ? `${id}-help` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [errId, helpId].filter(Boolean).join(' ') || undefined;
  const Wrap = group ? 'fieldset' : 'div';

  return (
    <FieldContext.Provider value={{ id, describedBy, invalid: !!error, required }}>
      <Wrap className={cx(s.field, s[layout], className)} aria-describedby={group ? describedBy : undefined}>
        {group ? (
          <>
            {/* legend는 fieldset의 grid 배치에 참여하지 않아(브라우저 특수 렌더링) row 배치가 깨짐
                → 이름은 legend로 스크린리더에 주고, 눈에 보이는 라벨은 grid 칸에 따로 */}
            <legend className="sr-only">
              {label}
              {required && ' (필수)'}
            </legend>
            <span className={s.label} aria-hidden="true">
              {label}
              {required && <span className={s.req}> *</span>}
            </span>
          </>
        ) : (
          <label className={s.label} htmlFor={id}>
            {label}
            {required && (
              <span className={s.req} aria-hidden="true">
                {' '}
                *
              </span>
            )}
          </label>
        )}
        <div className={s.control}>
          {children}
          {error && (
            <p id={errId} className={s.error}>
              {error}
            </p>
          )}
          {help && (
            <p id={helpId} className={s.help}>
              {help}
            </p>
          )}
        </div>
      </Wrap>
    </FieldContext.Provider>
  );
}

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  const a = useFieldControl(rest);
  return <input {...rest} {...a} className={cx(s.input, className)} />;
}

export function Textarea({ className, rows = 6, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const a = useFieldControl(rest);
  return <textarea rows={rows} {...rest} {...a} className={cx(s.input, s.textarea, className)} />;
}

export interface Option {
  value: string;
  label: string;
  /** Select에서만 — 항목 오른쪽 작은 건수 배지 */
  count?: number;
}

const LIST_MAX = 400; // 목록 최대 높이(px)

/** 고른 값이 바뀔 때 — 기본 select의 onChange처럼 e.target.value로 읽음 (기존 코드 그대로 쓰도록) */
export type SelectChange = { target: { value: string; name?: string } };

/**
 * 직접 그린 드롭다운 — 브라우저 기본 선택창은 기기·미리보기마다 위치와 크기가 달라서, 목록을 늘 칸 바로 아래 같은 폭으로 엶.
 * 키보드: ↑↓ 이동 · Enter/Space 고르기 · Esc 닫기 · Home/End · 글자 입력으로 바로 찾기. 바깥을 누르면 닫힘.
 * name을 주면 숨은 input으로 폼 전송(FormData)에도 그대로 실림.
 */
export function Select({
  options,
  placeholder,
  className,
  value,
  defaultValue,
  onChange,
  name,
  disabled,
  id,
  required,
  lead,
  'aria-label': ariaLabel,
}: {
  options: Option[];
  placeholder?: string;
  className?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (e: SelectChange) => void;
  name?: string;
  disabled?: boolean;
  id?: string;
  required?: boolean;
  /** 칸 안 앞쪽의 작은 이름표 — Field 없이 쓸 때 (예: "분류 | 전체") */
  lead?: string;
  'aria-label'?: string;
}) {
  const a = useFieldControl({ id, required });
  const listId = useId();
  const [inner, setInner] = useState(defaultValue ?? '');
  const cur = value ?? inner;
  const items: Option[] = placeholder ? [{ value: '', label: placeholder }, ...options] : options;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const picked = items.find((o) => o.value === cur);
  const [pos, setPos] = useState<CSSProperties | null>(null);

  // 목록은 body에 띄워서(포털) 카드의 overflow에 잘리지 않게 — 칸 바로 아래 같은 폭, 아래 자리가 모자라면 위로
  useLayoutEffect(() => {
    if (!open) return setPos(null);
    const place = () => {
      const btn = btnRef.current;
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      const gap = 4;
      const want = Math.min(LIST_MAX, items.length * 46 + 18);
      const below = window.innerHeight - r.bottom - gap - 8;
      const above = r.top - gap - 8;
      const up = below < want && above > below;
      const maxHeight = Math.min(LIST_MAX, up ? above : below);
      setPos(up ? { left: r.left, width: r.width, bottom: window.innerHeight - r.top + gap, maxHeight } : { left: r.left, width: r.width, top: r.bottom + gap, maxHeight });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, items.length]);

  const show = () => {
    if (disabled) return;
    setActive(
      Math.max(
        0,
        items.findIndex((o) => o.value === cur),
      ),
    );
    setOpen(true);
  };
  const choose = (v: string) => {
    if (value === undefined) setInner(v);
    if (v !== cur) onChange?.({ target: { value: v, name } });
    setOpen(false);
    btnRef.current?.focus();
  };

  // 바깥을 누르면 닫기
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !wrapRef.current?.contains(e.target as Node) && !listRef.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  // 키보드로 옮긴 항목이 목록 상자 밖이면 보이게
  useEffect(() => {
    if (open) (listRef.current?.children[active] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = items.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === 'Escape' || e.key === 'Tab') return setOpen(false);
    const move: Record<string, number> = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (e.key in move) {
      e.preventDefault();
      return setActive(move[e.key]);
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      return choose(items[active].value);
    }
    // 글자를 치면 그 글자로 시작하는 다음 항목으로
    if (e.key.length === 1) {
      const n = items.findIndex((o, i) => i > active && o.label.startsWith(e.key));
      const m = n >= 0 ? n : items.findIndex((o) => o.label.startsWith(e.key));
      if (m >= 0) setActive(m);
    }
  };

  return (
    <div ref={wrapRef} className={cx(s.selectWrap, className)}>
      {name && <input type="hidden" name={name} value={cur} />}
      <button
        ref={btnRef}
        type="button"
        {...a}
        className={cx(s.input, s.select, !picked?.value && s.selectEmpty)}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
      >
        {lead && <span className={s.selectLead}>{lead}</span>}
        <span className={s.selectText}>{picked?.label ?? placeholder ?? ''}</span>
        {picked?.count !== undefined && <span className={s.selectCount}>{picked.count}</span>}
        <span className={s.selectChevron} aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <ul ref={listRef} id={listId} role="listbox" className={s.selectList} style={pos ?? { visibility: 'hidden' }}>
            {items.map((o, i) => (
              <li
                key={o.value || '__empty'}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o.value === cur}
                className={cx(s.selectOption, i === active && s.selectActive, o.value === cur && s.selectOn, !o.value && s.selectEmpty)}
                onPointerEnter={() => setActive(i)}
                onPointerDown={(e) => e.preventDefault()} // 버튼 포커스 유지
                onClick={() => choose(o.value)}
              >
                {o.label}
                {o.count !== undefined && <span className={s.selectCount}>{o.count}</span>}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}

/** 체크박스 하나 — 글자까지 눌리도록 label로 감쌈 */
export function Checkbox({ label, className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: ReactNode }) {
  return (
    <label className={cx(s.check, className)}>
      <input type="checkbox" {...rest} />
      <span>{label}</span>
    </label>
  );
}

/** 라디오 묶음 — <Field group>안에 넣으면 legend가 묶음 이름이 됨 */
export function RadioGroup({
  name,
  options,
  value,
  defaultValue,
  onChange,
  inline = true,
}: {
  name: string;
  options: Option[];
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  inline?: boolean;
}) {
  return (
    <div className={cx(s.choices, inline && s.inline)}>
      {options.map((o) => (
        <label key={o.value} className={s.check}>
          <input
            type="radio"
            name={name}
            value={o.value}
            {...(value !== undefined ? { checked: value === o.value } : { defaultChecked: defaultValue === o.value })}
            onChange={() => onChange?.(o.value)}
          />
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  );
}

/**
 * 켜고 끄기 — 노출 여부처럼 '바로 적용되는' 설정. role="switch"라 스크린리더가 '켜짐/꺼짐'으로 읽음
 * (저장 버튼을 눌러야 적용되는 값이면 Checkbox가 맞음)
 */
export function Switch({ checked, onChange, label, hideLabel, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hideLabel?: boolean; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={s.switch} onClick={() => onChange(!checked)} disabled={disabled}>
      <span className={s.track} aria-hidden="true">
        <span className={s.thumb} />
      </span>
      <span className={cx(hideLabel && 'sr-only')}>{label}</span>
    </button>
  );
}

/** SettingSwitch 여러 줄을 감싸는 연회색 묶음 상자 — 카드 제목·설명과 설정 영역을 구분 */
export function SettingGroup({ children }: { children: ReactNode }) {
  return <div className={s.settingGroup}>{children}</div>;
}

/**
 * 설정 한 줄 — 왼쪽에 이름·설명, 오른쪽 끝에 스위치 (휴대폰 설정 앱 목록처럼). 이름을 눌러도 켜고 끔.
 * 여러 줄이면 그대로 이어 놓기 — 줄 사이에 옅은 구분선
 */
export function SettingSwitch({ label, desc, checked, onChange, disabled }: { label: string; desc?: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className={cx(s.setting, disabled && s.settingOff)}>
      <div className={s.settingText}>
        <label htmlFor={id} className={s.settingLabel}>
          {label}
        </label>
        {desc && (
          <span id={`${id}-desc`} className={s.settingDesc}>
            {desc}
          </span>
        )}
      </div>
      <button id={id} type="button" role="switch" aria-checked={checked} aria-describedby={desc ? `${id}-desc` : undefined} className={s.switch} onClick={() => onChange(!checked)} disabled={disabled}>
        <span className={s.track} aria-hidden="true">
          <span className={s.thumb} />
        </span>
      </button>
    </div>
  );
}

/**
 * 상자 제목 줄 오른쪽에 두는 스위치 — [스위치·이름] + ⓘ. 설명은 ⓘ에 마우스를 올리거나 키보드로 스위치에 가면 말풍선으로 보임
 * (스크린리더는 aria-describedby로 바로 읽음). 여러 개면 나란히 놓기
 */
export function HeadSwitch({ tip, ...rest }: { checked: boolean; onChange: (v: boolean) => void; label: string; tip: string; disabled?: boolean }) {
  const id = useId();
  return (
    <span className={s.headSwitch}>
      <span aria-describedby={id} className={s.headSwitchBox}>
        <Switch {...rest} />
      </span>
      <span className={s.tipIcon} aria-hidden="true" data-tip={tip}>
        <Icon name="info" size={16} />
      </span>
      <span id={id} className="sr-only">
        {tip}
      </span>
    </span>
  );
}

/** 폼 아래 버튼 줄 — [취소] [저장] 오른쪽 정렬 */
export function FormActions({ children }: { children: ReactNode }) {
  return <div className={s.actions}>{children}</div>;
}

/**
 * 상세·등록·수정 화면 맨 아래 버튼 줄 — 일반 게시판처럼 본문을 다 본 뒤에 [삭제] … [목록|취소] [수정|저장].
 * 삭제(DeleteButton)는 왼쪽 끝, 나머지는 오른쪽. 모바일은 나머지 두 버튼이 꽉 찬 폭으로 반씩 나누고 삭제는 그 아래 가운데.
 */
export function DetailActions({ children }: { children: ReactNode }) {
  return <div className={s.detailActions}>{children}</div>;
}
