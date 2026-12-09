import 'server-only';

/**
 * 동시 업로드 용량 제한 — 첨부가 있는 요청은 처리하는 동안 파일 전체가 메모리에 올라가므로,
 * 서버 전체에서 '지금 처리 중인 요청 크기의 합'이 BUDGET을 넘지 않게 한다 (운영 서버 메모리 1GB).
 * 자리가 없으면 본문을 읽기 전에 바로 거절 → 큰 요청이 한꺼번에 몰려도 서버가 메모리 부족으로 꺼지지 않게.
 * 서버(Node 프로세스) 한 대 운영 전제. 가장 큰 요청(견적문의 약 77MB)도 혼자서는 들어갈 수 있는 크기로 정함
 */
const BUDGET = 100 * 1024 * 1024;

export const UPLOAD_BUSY_MESSAGE = '지금 올리는 파일이 많아 잠시 처리할 수 없습니다. 1~2분 뒤 다시 시도해 주세요.';

/** dev 서버의 코드 교체(HMR) 때 값이 초기화되지 않도록 전역에 둠 */
const store = globalThis as typeof globalThis & { __dhUploadInFlight?: number };

/**
 * 요청 크기(Content-Length)만큼 자리를 잡음 — 성공하면 자리를 돌려주는 함수, 자리가 없으면 null.
 * 돌려주는 함수는 처리가 끝나면 반드시(finally) 부른다. 여러 번 불러도 한 번만 반영
 */
export function reserveUpload(bytes: number): (() => void) | null {
  const used = store.__dhUploadInFlight ?? 0;
  // 처리 중인 것이 없으면 크기와 관계없이 받음 (앞 단계에서 요청별 상한을 이미 검사함)
  if (used > 0 && used + bytes > BUDGET) return null;
  store.__dhUploadInFlight = used + bytes;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    store.__dhUploadInFlight = Math.max(0, (store.__dhUploadInFlight ?? 0) - bytes);
  };
}
