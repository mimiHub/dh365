import { useEffect, useState, type ReactNode } from 'react';
const logo = '/images/logo.png';
import { Icon, SmartLink, cx, type IconName } from '../ui';
import s from './AdminShell.module.css';

export interface AdminMenuItem {
  key: string;
  label: string;
  icon: IconName;
  /** 이동할 주소. 없으면 onSelect만 호출 (카탈로그 데모처럼 화면 안에서 바꿀 때) */
  href?: string;
  /** 오른쪽 숫자 배지 — 새 문의 수 등 */
  badge?: number;
  /** 하위 메뉴 — 있으면 이 항목은 묶음 제목(누르면 펼침·접힘)이 되고 href는 쓰지 않음. 하위 항목은 아이콘 없이 글자만 */
  children?: AdminMenuItem[];
}

interface Props {
  menu: AdminMenuItem[];
  /** 지금 화면의 메뉴 key */
  current: string;
  onSelect?: (key: string) => void;
  /** 위쪽 막대 오른쪽 — 로그인 사용자 이름 */
  user?: string;
  onLogout?: () => void;
  children: ReactNode;
  /**
   * - page  : 화면 전체 (실제 관리자 사이트)
   * - embed : 다른 페이지 안에 넣어 보여 줄 때 (카탈로그 미리보기) — 높이 고정·고정 위치 해제
   */
  mode?: 'page' | 'embed';
  /** 위쪽 막대 왼쪽에 놓을 화면 제목 — 주면 본문의 큰 제목(PageHeader) 없이 써서 표가 위로 올라옴 */
  title?: string;
  /** 위치 표시 — 위쪽 바 아래 띠. 마지막 칸이 지금 페이지 (예: ['문의 관리', '견적문의']). 없으면 띠 없음(대시보드) */
  crumb?: string[];
  /** 위치 띠 오른쪽 버튼 — 목록·삭제·고객 화면 보기 등 */
  actions?: ReactNode;
}

/**
 * 관리자 화면 틀 — 왼쪽 메뉴 + 위쪽 막대 + 본문.
 * 1024px 이하에서는 메뉴가 숨고 ☰ 버튼으로 엶 — 고객 사이트 모바일 메뉴와 같은 동작:
 * 네이비 면이 햄버거 자리에서 원으로 퍼지며 화면 전체를 덮고, 항목이 차례로 올라옴. ☰↔X 전환, ESC·항목 선택으로 닫기, 배경 스크롤 잠금
 */
export function AdminShell({ menu, current, onSelect, user, onLogout, children, mode = 'page', title, crumb, actions }: Props) {
  const [open, setOpen] = useState(false);
  // 펼친 묶음 — 처음에는 지금 페이지가 속한 묶음만 펼침
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => Object.fromEntries(menu.filter((m) => m.children?.some((c) => c.key === current)).map((m) => [m.key, true])));

  // 메뉴 한 줄(링크 또는 버튼). sub = 묶음 안 하위 항목(아이콘 없이 글자만)
  const link = (m: AdminMenuItem, sub: boolean) => {
    const on = m.key === current;
    const cls = cx(s.menuItem, sub && s.subItem, on && s.on);
    const inner = (
      <>
        {!sub && <Icon name={m.icon} size={18} />}
        <span className={s.menuLabel}>{m.label}</span>
        {!!m.badge && (
          <span className={s.badge}>
            {m.badge}
            <span className="sr-only">건 새로 들어옴</span>
          </span>
        )}
      </>
    );
    const pick = () => {
      onSelect?.(m.key);
      setOpen(false);
    };
    return m.href ? (
      <SmartLink href={m.href} className={cls} aria-current={on ? 'page' : undefined} onClick={pick}>
        {inner}
      </SmartLink>
    ) : (
      <button type="button" className={cls} aria-current={on ? 'page' : undefined} onClick={pick}>
        {inner}
      </button>
    );
  };

  // 모바일 메뉴가 열려 있으면 배경 스크롤 잠금 + ESC로 닫기 (고객 사이트 모바일 메뉴와 같은 동작)
  useEffect(() => {
    if (!open || mode === 'embed') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, mode]);

  return (
    <div className={cx(s.shell, s[mode], open && s.open)}>
      <aside id="admin-side" className={s.side} aria-label="관리자 메뉴">
        <div className={s.brand}>
          <img src={logo} alt="대한방화" className={s.logo} />
          <span className={s.brandTag}>ADMIN</span>
        </div>
        <nav>
          <ul className={s.menu}>
            {menu.map((m, i) => {
              if (!m.children) {
                return (
                  <li key={m.key} style={{ ['--i' as string]: i }}>
                    {link(m, false)}
                  </li>
                );
              }
              const expanded = !!openGroups[m.key];
              const active = m.children.some((c) => c.key === current);
              const sum = m.children.reduce((a, c) => a + (c.badge ?? 0), 0);
              return (
                <li key={m.key} style={{ ['--i' as string]: i }}>
                  <button type="button" className={cx(s.menuItem, active && s.groupOn)} aria-expanded={expanded} aria-controls={`admin-group-${m.key}`} onClick={() => setOpenGroups((g) => ({ ...g, [m.key]: !g[m.key] }))}>
                    <Icon name={m.icon} size={18} />
                    <span className={s.menuLabel}>{m.label}</span>
                    {!expanded && sum > 0 && (
                      <span className={s.badge}>
                        {sum}
                        <span className="sr-only">건 새로 들어옴</span>
                      </span>
                    )}
                    <svg className={s.chev} width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <path d="M3.5 5.25 7 8.75l3.5-3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <div className={s.subWrap} data-open={expanded || undefined}>
                    <ul id={`admin-group-${m.key}`} className={s.subMenu}>
                      {m.children.map((c) => (
                        <li key={c.key}>{link(c, true)}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
      {/* 서랍이 열렸을 때 뒤를 덮는 막 — 누르면 닫힘 */}
      <div className={s.scrim} aria-hidden="true" onClick={() => setOpen(false)} />

      <div className={s.main}>
        <header className={s.top}>
          <button type="button" className={s.menuBtn} aria-label={open ? '메뉴 닫기' : '메뉴 열기'} aria-expanded={open} aria-controls="admin-side" onClick={() => setOpen((v) => !v)}>
            {/* 고객 사이트 햄버거와 같은 SVG — 열리면 세 줄이 X로 바뀜 */}
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <rect className={s.l1} x="3" y="5" width="18" height="2" rx="1" />
              <rect className={s.l2} x="3" y="11" width="18" height="2" rx="1" />
              <rect className={s.l3} x="3" y="17" width="18" height="2" rx="1" />
            </svg>
          </button>
          {title && <h1 className={s.topH1}>{title}</h1>}
          <div className={s.topRight}>
            {user && (
              <span className={s.user} title={`관리자 ${user}`}>
                {/* 아이디 첫 글자 동그라미 */}
                <span className={s.avatar} aria-hidden="true">
                  {user.charAt(0).toUpperCase()}
                </span>
                <span className={s.userText}>
                  <span className={s.userRole}>관리자</span>
                  <span className={s.userId}>{user}</span>
                </span>
              </span>
            )}
            {onLogout && (
              <button type="button" className={s.logout} onClick={onLogout} aria-label="로그아웃">
                <Icon name="logout" size={18} />
                <span className={s.logoutText}>로그아웃</span>
              </button>
            )}
          </div>
        </header>
        {/* 위치 표시 — 위쪽 바 아래 전체 폭 띠로 따로 나눔. 마지막 칸(지금 페이지)은 블루, 오른쪽엔 화면 버튼 */}
        {(!!crumb?.length || actions) && (
          <div className={s.sub}>
            <nav aria-label="현재 위치">
              <ol className={s.crumb}>
                {(crumb ?? []).map((c, i, all) => (
                  <li key={`${i}-${c}`} aria-current={i === all.length - 1 ? 'page' : undefined}>
                    {c}
                  </li>
                ))}
              </ol>
            </nav>
            {actions && <div className={s.subActions}>{actions}</div>}
          </div>
        )}
        <main className={s.content}>
          {children}
        </main>
      </div>
    </div>
  );
}
