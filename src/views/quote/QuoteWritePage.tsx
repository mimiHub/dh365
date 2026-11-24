'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { COMPANY } from '../../data/site';
import { Button, Icon, cx } from '../../components/ui';
import { SubHero } from '../../components/page';
import type { Board } from './boards';
import { Contact } from '../../sections/Contact';
import {
  FIELD_ORDER,
  IMAGE_ACCEPT,
  LIMITS,
  MAX_FILES,
  MAX_FILE_MB,
  MAX_VIDEO_MB,
  PHONE_PREFIX,
  PRODUCT_LABELS,
  SIDO,
  SNIFF_BYTES,
  VIDEO_ACCEPT,
  checkFile,
  sanitizeText,
  validateInquiry,
  type Errors,
  type Field,
  type ProductKey,
  type SubmitResult,
} from '@/lib/inquiry/rules';
const screenImg = '/images/product-screen-shutter.png';
const steelImg = '/images/product-steel-shutter.png';
const aluminumImg = '/images/card-aluminum-shutter.jpg';
const speedImg = '/images/product-speed-door-red.jpg';
const overheadImg = '/images/product-overhead-door.jpg';
import s from './QuoteWrite.module.css';

// 제품 선택지 — 제품소개 5분류 + 기타 (값·이름은 서버와 같은 목록 PRODUCT_LABELS)
const PRODUCT_IMG: Record<ProductKey, string | undefined> = {
  screen: screenImg,
  steel: steelImg,
  aluminum: aluminumImg,
  'speed-door': speedImg,
  'overhead-door': overheadImg,
  etc: undefined,
};
const PRODUCTS = (Object.keys(PRODUCT_LABELS) as ProductKey[]).map((value) => ({ value, label: PRODUCT_LABELS[value], img: PRODUCT_IMG[value] }));

const MAX_MESSAGE = LIMITS.message;

/** 파일 앞부분을 읽어 형식 확인 (브라우저 1차 검사 — 서버에서 다시 확인함) */
async function inspect(file: File, slot: 'image' | 'video') {
  const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
  return checkFile(file.name, file.size, head, slot);
}

/**
 * 문의 글쓰기 — /quote/write · /design/write (폼은 같고 이름·주소만 board에서)
 * 입력칸 대부분은 '비제어'(브라우저가 값을 들고 있음) → 제출할 때 FormData로 한 번에 읽음.
 * 화면에 실시간으로 반영해야 하는 것(글자 수, 첨부 파일 목록, 오류 메시지)만 state로 관리.
 * 보안: 입력 검사·첨부 형식 검사는 rules.ts(서버와 공용), 실제 차단은 서버(/api/quote) — docs/security-guide.md
 */
export function QuoteWritePage({ board }: { board: Board }) {
  const formRef = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState('');
  const [video, setVideo] = useState<File | null>(null);
  const [videoError, setVideoError] = useState('');
  const [msgLen, setMsgLen] = useState(0);
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState('');
  // 연속 클릭 방지 — state는 다음 그리기 전까지 안 바뀌므로 ref로 즉시 막고, state로 버튼 모양을 바꿈
  const sending = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [captcha, setCaptcha] = useState<{ id: string; image: string } | null>(null);
  const [captchaError, setCaptchaError] = useState('');
  const captchaInput = useRef<HTMLInputElement>(null);

  const loadCaptcha = useCallback(async () => {
    setCaptchaError('');
    if (captchaInput.current) captchaInput.current.value = '';
    try {
      const res = await fetch('/api/quote/captcha', { cache: 'no-store' });
      const data = (await res.json()) as { id?: string; image?: string; message?: string };
      if (!res.ok || !data.id || !data.image) throw new Error(data.message);
      setCaptcha({ id: data.id, image: data.image });
    } catch (err) {
      setCaptcha(null);
      setCaptchaError(err instanceof Error && err.message ? err.message : '자동입력 방지 문자를 불러오지 못했습니다. 새로고침을 눌러 주세요.');
    }
  }, []);

  useEffect(() => {
    // 화면이 열릴 때 캡차 발급 (서버와 맞추는 effect — 응답이 오면 state 갱신)
    void loadCaptcha();
  }, [loadCaptcha]);

  const focusField = (form: HTMLFormElement, field: Field) => {
    form.querySelector<HTMLElement>(`[name="${field === 'size' ? 'width' : field}"]`)?.focus();
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending.current) return; // 처리 중에 다시 누르면 무시
    const form = e.currentTarget;
    const fd = new FormData(form);
    const errs = validateInquiry(fd);
    setErrors(errs);
    setFormError('');
    const first = FIELD_ORDER.find((k) => errs[k]);
    if (first) {
      // 첫 오류 칸으로 포커스 — 화면을 보는 사람은 위치를, 스크린리더 사용자는 오류 문구(aria-describedby)를 바로 알 수 있게
      focusField(form, first);
      return;
    }
    if (!captcha) {
      setErrors({ captcha: '자동입력 방지 문자를 다시 불러와 주세요.' });
      return;
    }

    // 글 칸은 보내기 전에 한 번 정리 (서버에서도 다시 정리함)
    for (const k of ['name', 'sigungu', 'message'] as const) fd.set(k, sanitizeText(String(fd.get(k) ?? ''), { multiline: k === 'message' }));
    fd.set('board', board.key);
    fd.set('captchaId', captcha.id);
    // 첨부 파일은 '등록'을 누른 이 시점에 함께 업로드
    files.forEach((f) => fd.append('files', f));
    if (video) fd.append('video', video);

    sending.current = true;
    setSubmitting(true);
    try {
      const res = await fetch('/api/quote', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => null)) as SubmitResult | null;
      if (data?.ok) {
        setDone(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const message = data?.message ?? '일시적인 오류로 등록하지 못했습니다. 잠시 후 다시 시도해 주세요.';
      if (data?.errors) setErrors(data.errors);
      setFormError(message);
      // 캡차는 한 번 쓰면 사라지므로 실패하면 새로 받음
      await loadCaptcha();
      const firstErr = data?.errors && FIELD_ORDER.find((k) => data.errors?.[k]);
      if (firstErr) focusField(form, firstErr);
    } catch {
      setFormError('네트워크 오류로 등록하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.');
      await loadCaptcha();
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  };

  // 고친 칸의 오류는 바로 지움 (다시 제출할 때까지 빨간 문구가 남아 있지 않게) — change 이벤트는 form까지 올라오므로(버블링) 한 곳에서 처리
  const onChange = (e: FormEvent<HTMLFormElement>) => {
    const raw = (e.target as HTMLInputElement).name;
    const name = (['width', 'height', 'qty'].includes(raw) ? 'size' : raw === 'phonePrefix' ? 'phone' : raw) as Field;
    if (!errors[name]) return;
    setErrors((prev) => {
      const next = { ...prev }; // state는 직접 고치지 않고 복사본을 고쳐서 새 객체로 교체
      delete next[name];
      return next;
    });
  };

  // 첨부자료 — JPG·PNG·GIF만. 확장자와 파일 앞부분 서명을 함께 확인 (확장자만 바꾼 파일 차단)
  const addFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = ''; // 같은 파일을 지웠다가 다시 고를 수 있게 비움
    const ok: File[] = [];
    const rejected: string[] = [];
    for (const f of picked) {
      const r = await inspect(f, 'image');
      if ('error' in r) rejected.push(`${f.name} — ${r.error}`);
      else ok.push(f);
    }
    const next = [...files, ...ok].slice(0, MAX_FILES);
    setFiles(next);
    setFileError(rejected.length ? `첨부하지 못한 파일: ${rejected.join(' / ')}` : files.length + ok.length > MAX_FILES ? `파일은 최대 ${MAX_FILES}개까지 첨부할 수 있습니다.` : '');
  };

  const removeFile = (i: number) => setFiles((fs) => fs.filter((_, j) => j !== i));

  // 동영상 — 현장 셔터 작동 영상 등 MP4 1개. 사진과 용량 기준이 달라 칸을 따로 둠
  const pickVideo = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const r = await inspect(f, 'video');
    if ('error' in r) return setVideoError(r.error);
    setVideo(f);
    setVideoError('');
  };

  const err = (k: Field) =>
    errors[k] ? (
      <p id={`err-${k}`} className={s.error}>
        {errors[k]}
      </p>
    ) : null;
  // 오류가 있을 때만 aria-invalid + 오류 문구 연결
  const a11y = (k: Field, hint?: string) => ({
    'aria-invalid': errors[k] ? true : undefined,
    'aria-describedby': [errors[k] && `err-${k}`, hint].filter(Boolean).join(' ') || undefined,
  });

  return (
    <>
      <SubHero en={board.en} title={board.title} desc={board.desc} image={board.hero?.image} position={board.hero?.position} sub="글쓰기" />

      <div className={cx('container', s.body)}>

        {done ? (
          <div className={s.done} role="status">
            <span className={s.doneIcon} aria-hidden="true">
              <Icon name="check" size={36} strokeWidth={2} />
            </span>
            <h2 className={s.doneTitle}>{board.title}가 접수되었습니다</h2>
            <p className={s.doneDesc}>담당자가 내용을 검토한 뒤 남겨 주신 연락처로 안내해 드리겠습니다.<br />급하신 경우 {COMPANY.tel}로 전화 주세요.</p>
            <Button href={board.path} variant="secondary">목록으로</Button>
          </div>
        ) : (
          <form ref={formRef} className={s.form} onSubmit={onSubmit} onChange={onChange} noValidate aria-labelledby="quote-form-title">
            <div className={s.formHead}>
              <h2 id="quote-form-title" className={s.formTitle}>{board.title} 작성</h2>
              <p className={s.required}>
                <span className={s.star} aria-hidden="true">*</span> 표시는 필수 입력입니다
              </p>
            </div>

            {/* 한 줄 = 라벨 | 입력. 라벨-입력 연결은 htmlFor/id, 여러 칸 묶음은 fieldset/legend */}
            <div className={s.row}>
              <label htmlFor="q-name" className={s.label}>
                업체명/이름<Req />
              </label>
              <div className={s.field}>
                <input id="q-name" name="name" maxLength={LIMITS.name} autoComplete="organization" placeholder="업체명 또는 담당자 이름" className={s.input} {...a11y('name')} />
                {err('name')}
              </div>
            </div>

            <fieldset className={s.row}>
              <legend className={s.label}>
                연락처<Req />
              </legend>
              <div className={s.field}>
                <div className={s.split}>
                  <label htmlFor="q-phone-prefix" className="sr-only">앞자리</label>
                  <select id="q-phone-prefix" name="phonePrefix" className={cx(s.input, s.select, s.prefix)} defaultValue="010">
                    {PHONE_PREFIX.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                  <label htmlFor="q-phone" className="sr-only">나머지 번호</label>
                  <input id="q-phone" name="phone" type="tel" inputMode="numeric" maxLength={9} autoComplete="tel-local" placeholder="‘-’ 없이 숫자만 입력" className={s.input} {...a11y('phone')} />
                </div>
                {err('phone')}
              </div>
            </fieldset>

            <div className={s.row}>
              <label htmlFor="q-email" className={s.label}>이메일</label>
              <div className={s.field}>
                <input id="q-email" name="email" type="email" maxLength={LIMITS.email} autoComplete="email" placeholder="example@company.com" className={s.input} {...a11y('email', 'hint-email')} />
                <p id="hint-email" className={s.hint}>{board.emailHint}</p>
                {err('email')}
              </div>
            </div>

            <fieldset className={s.row}>
              <legend className={s.label}>
                설치지역<Req />
              </legend>
              <div className={s.field}>
                <div className={s.split2}>
                  <label htmlFor="q-sido" className="sr-only">시·도</label>
                  <select id="q-sido" name="sido" className={cx(s.input, s.select)} defaultValue="" {...a11y('sido')}>
                    <option value="" disabled>시·도 선택</option>
                    {SIDO.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  <label htmlFor="q-sigungu" className="sr-only">시·군·구</label>
                  <input id="q-sigungu" name="sigungu" maxLength={LIMITS.sigungu} placeholder="시·군·구 (예: 과천시)" className={s.input} />
                </div>
                {err('sido')}
              </div>
            </fieldset>

            <fieldset className={s.row} {...(errors.products ? { 'aria-describedby': 'err-products' } : {})}>
              <legend className={s.label}>
                제품선택<Req />
                <span className={s.labelSub}>복수 선택 가능</span>
              </legend>
              <div className={s.field}>
                {/* 진짜 체크박스를 카드 안에 두고 모양만 바꿈 → 키보드(Tab·Space)·스크린리더가 그대로 동작 */}
                <ul className={s.products}>
                  {PRODUCTS.map((p) => (
                    <li key={p.value}>
                      <label className={s.product}>
                        <input type="checkbox" name="products" value={p.value} className={s.productCheck} />
                        <span className={cx(s.productImg, !p.img && s.productEtc)}>
                          {p.img ? (
                            <img src={p.img} alt="" />
                          ) : (
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                              <circle cx="5" cy="12" r="1.2" />
                              <circle cx="12" cy="12" r="1.2" />
                              <circle cx="19" cy="12" r="1.2" />
                            </svg>
                          )}
                          <span className={s.productTick} aria-hidden="true">
                            <Icon name="check" size={14} strokeWidth={3} />
                          </span>
                        </span>
                        <span className={s.productName}>{p.label}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                {err('products')}
              </div>
            </fieldset>

            <fieldset className={s.row}>
              <legend className={s.label}>
                설치 규격
                <span className={s.labelSub}>아시는 만큼만</span>
              </legend>
              <div className={s.field}>
                <div className={s.size}>
                  <label className={s.unit}>
                    <span className="sr-only">폭</span>
                    <input name="width" inputMode="numeric" maxLength={LIMITS.size} placeholder="폭" className={s.input} {...a11y('size')} />
                    <span aria-hidden="true">mm</span>
                  </label>
                  <span className={s.times} aria-hidden="true">×</span>
                  <label className={s.unit}>
                    <span className="sr-only">높이</span>
                    <input name="height" inputMode="numeric" maxLength={LIMITS.size} placeholder="높이" className={s.input} {...a11y('size')} />
                    <span aria-hidden="true">mm</span>
                  </label>
                  <label className={cx(s.unit, s.qty)}>
                    <span className="sr-only">수량</span>
                    <input name="qty" type="number" min={1} max={LIMITS.qty} inputMode="numeric" placeholder="수량" className={s.input} {...a11y('size')} />
                    <span aria-hidden="true">개소</span>
                  </label>
                </div>
                <p className={s.hint}>규격을 모르시면 비워 두셔도 됩니다. 현장 확인 후 안내해 드립니다.</p>
                {err('size')}
              </div>
            </fieldset>

            <div className={s.row}>
              <span className={s.label} id="files-label">첨부자료</span>
              <div className={s.field}>
                <div className={s.fileBox}>
                  {/* 실제 file input은 숨기고 label이 버튼 역할 — 모양을 자유롭게 바꾸는 표준 방법 */}
                  <input ref={fileInput} id="q-files" type="file" multiple accept={IMAGE_ACCEPT} className="sr-only" onChange={addFiles} aria-describedby="hint-files" disabled={files.length >= MAX_FILES} />
                  <label htmlFor="q-files" className={cx(s.fileBtn, files.length >= MAX_FILES && s.fileBtnOff)}>
                    <Icon name="clip" />
                    파일 선택
                  </label>
                  <span id="hint-files" className={s.fileHint}>
                    JPG·PNG·GIF 이미지 · 최대 {MAX_FILES}개, 개당 {MAX_FILE_MB}MB
                  </span>
                </div>
                {files.length > 0 && (
                  <ul className={s.fileList} aria-label="첨부한 파일">
                    {files.map((f, i) => (
                      <li key={`${f.name}-${i}`} className={s.fileItem}>
                        <span className={s.fileName}>{f.name}</span>
                        <span className={s.fileSize}>{(f.size / 1024 / 1024).toFixed(1)}MB</span>
                        <button type="button" className={s.fileRemove} onClick={() => removeFile(i)} aria-label={`${f.name} 삭제`}>
                          <Icon name="close" size={14} strokeWidth={2.2} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {fileError && <p className={s.error} role="alert">{fileError}</p>}
              </div>
            </div>

            <div className={s.row}>
              <span className={s.label}>동영상 첨부</span>
              <div className={s.field}>
                {video ? (
                  // 고른 뒤에는 버튼 대신 파일 줄 — 1개만이라 바꾸려면 지우고 다시 고름
                  <ul className={s.fileList} aria-label="첨부한 동영상">
                    <li className={s.fileItem}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="5" width="13" height="14" rx="2" />
                        <path d="m16 10 5-3v10l-5-3" />
                      </svg>
                      <span className={s.fileName}>{video.name}</span>
                      <span className={s.fileSize}>{(video.size / 1024 / 1024).toFixed(1)}MB</span>
                      <button type="button" className={s.fileRemove} onClick={() => setVideo(null)} aria-label={`${video.name} 삭제`}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                          <path d="M6 6l12 12M18 6 6 18" />
                        </svg>
                      </button>
                    </li>
                  </ul>
                ) : (
                  <div className={s.fileBox}>
                    <input id="q-video" type="file" accept={VIDEO_ACCEPT} className="sr-only" onChange={pickVideo} aria-describedby="hint-video" />
                    <label htmlFor="q-video" className={s.fileBtn}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="5" width="13" height="14" rx="2" />
                        <path d="m16 10 5-3v10l-5-3" />
                      </svg>
                      동영상 선택
                    </label>
                    <span id="hint-video" className={s.fileHint}>
                      MP4 영상 1개 · {MAX_VIDEO_MB}MB 이하
                    </span>
                  </div>
                )}
                {videoError && <p className={s.error} role="alert">{videoError}</p>}
              </div>
            </div>

            <div className={s.row}>
              <label htmlFor="q-message" className={s.label}>
                문의사항<Req />
              </label>
              <div className={s.field}>
                <textarea
                  id="q-message"
                  name="message"
                  rows={6}
                  maxLength={MAX_MESSAGE}
                  placeholder={'설치 장소(용도), 희망 일정, 기존 셔터 교체 여부 등을 적어 주세요.'}
                  className={cx(s.input, s.textarea)}
                  onChange={(e) => setMsgLen(e.target.value.length)}
                  {...a11y('message', 'hint-message')}
                />
                <p id="hint-message" className={s.counter} aria-live="polite">
                  {msgLen.toLocaleString()} / {MAX_MESSAGE.toLocaleString()}
                </p>
                {err('message')}
              </div>
            </div>

            <div className={s.row}>
              <label htmlFor="q-password" className={s.label}>
                비밀번호<Req />
              </label>
              <div className={s.field}>
                <input id="q-password" name="password" type="password" maxLength={LIMITS.passwordMax} autoComplete="new-password" placeholder="4자 이상" className={cx(s.input, s.short)} {...a11y('password', 'hint-password')} />
                <p id="hint-password" className={s.hint}>비밀글로 등록됩니다. 글을 확인·수정할 때 필요합니다.</p>
                {err('password')}
              </div>
            </div>

            <div className={s.row}>
              <label htmlFor="q-captcha" className={s.label}>
                자동입력 방지<Req />
              </label>
              <div className={s.field}>
                <div className={s.captcha}>
                  <span className={s.captchaImg}>
                    {/* 그림 속 문자는 일부러 읽기 어렵게 만든 것 — 대체 텍스트로 정답을 알려 주면 봇도 읽으므로 설명만 둠 */}
                    {captcha ? <img src={captcha.image} width={180} height={60} alt="자동입력 방지 문자 그림" /> : <span className={s.captchaEmpty}>불러오는 중…</span>}
                  </span>
                  <button type="button" className={s.captchaRefresh} onClick={() => void loadCaptcha()} disabled={submitting}>
                    새로고침
                  </button>
                  <input
                    ref={captchaInput}
                    id="q-captcha"
                    name="captcha"
                    maxLength={LIMITS.captcha}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder="그림의 문자 입력"
                    className={cx(s.input, s.captchaInput)}
                    {...a11y('captcha', 'hint-captcha')}
                  />
                </div>
                <p id="hint-captcha" className={s.hint}>
                  그림에 보이는 영문·숫자 5자를 입력해 주세요 (대소문자 구분 없음). 그림이 잘 보이지 않으면 새로고침을 누르거나 대표번호({COMPANY.tel})로 문의해 주세요.
                </p>
                {captchaError && <p className={s.error} role="alert">{captchaError}</p>}
                {err('captcha')}
              </div>
            </div>

            {/* 허니팟 — 사람에게는 보이지 않고(화면·스크린리더·Tab 모두 제외) 자동 입력 봇만 채우는 칸. 서버는 이 칸이 채워지면 저장하지 않음 */}
            <div className={s.trap} aria-hidden="true">
              <label>
                홈페이지
                <input name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
              </label>
            </div>

            {/* 개인정보 동의 — 전문은 접었다 펴기(details/summary: JS 없이 동작하는 기본 아코디언) */}
            <div className={s.agreeBox}>
              <label className={s.agree}>
                <input type="checkbox" name="agree" className={s.agreeCheck} {...a11y('agree')} />
                <span>
                  개인정보 수집·이용에 동의합니다<Req />
                </span>
              </label>
              <details className={s.policy}>
                <summary>내용 보기</summary>
                {/* [가안] 실제 문구는 회사 개인정보처리방침에 맞춰 확인 필요 */}
                <dl>
                  <dt>수집 항목</dt>
                  <dd>업체명/이름, 연락처, 이메일, 설치지역, 첨부자료</dd>
                  <dt>이용 목적</dt>
                  <dd>{board.purpose}</dd>
                  <dt>보유 기간</dt>
                  <dd>상담 완료 후 1년 (관계 법령에 따라 보존이 필요한 경우 그 기간)</dd>
                </dl>
                <p>동의를 거부하실 수 있으나, 거부 시 {board.title} 접수가 어렵습니다.</p>
              </details>
              {err('agree')}
            </div>

            {formError && (
              <p className={cx(s.error, s.formError)} role="alert">
                {formError}
              </p>
            )}

            <div className={s.submitRow}>
              <Button href={board.path} variant="secondary" size="lg">취소</Button>
              <Button type="submit" size="lg" arrow disabled={submitting} aria-busy={submitting}>
                {submitting ? '등록 중…' : `${board.title} 등록`}
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* 견적상담 — 제품소개 하단과 같은 섹션 (대표번호 + 문의 카드 3열) */}
      <Contact />
    </>
  );
}

function Req() {
  return (
    <>
      <span className={s.star} aria-hidden="true">*</span>
      <span className="sr-only">(필수)</span>
    </>
  );
}
