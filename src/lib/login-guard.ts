/**
 * Gioi han dang nhap sai (SPEC-WEB Muc 3, OWASP A07): dem so lan dang nhap
 * SAI theo ten dang nhap trong mot cua so thoi gian; dat nguong thi KHOA TAM
 * THOI tai khoan do (ke ca dang nhap dung mat khau cung bi tu choi cho toi
 * khi het khoa). Dang nhap dung xoa sach bo dem. Trang thai giu trong bo nho
 * cua tien trinh may chu — du cho quy mo 2 tai khoan; nguong va cua so la
 * hang so ky thuat, khong phai tham so nghiep vu.
 */
export const LOGIN_MAX_FAILURES = 10;
export const LOGIN_WINDOW_MS = 5 * 60 * 1000;
export const LOGIN_LOCK_MS = 5 * 60 * 1000;

type Rec = { failures: number; windowStart: number; lockedUntil: number };
const store = new Map<string, Rec>();

export function isLoginLocked(key: string, now = Date.now()): boolean {
  const rec = store.get(key);
  return !!rec && rec.lockedUntil > now;
}

export function recordLoginFailure(key: string, now = Date.now()): void {
  const rec = store.get(key);
  if (rec && rec.lockedUntil > now) return; // dang khoa: khong keo dai khoa
  if (!rec || now - rec.windowStart > LOGIN_WINDOW_MS) {
    store.set(key, { failures: 1, windowStart: now, lockedUntil: 0 });
    return;
  }
  rec.failures += 1;
  if (rec.failures >= LOGIN_MAX_FAILURES) rec.lockedUntil = now + LOGIN_LOCK_MS;
}

export function clearLoginFailures(key: string): void {
  store.delete(key);
}

/** Chi dung trong test. */
export function resetLoginGuard(): void {
  store.clear();
}
