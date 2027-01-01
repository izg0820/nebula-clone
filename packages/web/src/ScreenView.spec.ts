import { describe, expect, test, vi } from 'vitest';
import { createScreenSizeRequester, streamCloseOutcome, toStreamUrl } from './ScreenView';

describe('toStreamUrl', () => {
  test('http → ws 변환 + deviceId·token·occupantId 쿼리', () => {
    const url = toStreamUrl('http://localhost:3999', 'udid-1', 'tok', 'occ-1');

    expect(url).toBe('ws://localhost:3999/stream?deviceId=udid-1&token=tok&occupantId=occ-1');
  });

  test('https는 wss로', () => {
    const url = toStreamUrl('https://nebula.example.com', 'udid-1', 'tok', 'occ-1');
    expect(url).toMatch(/^wss:\/\//);
  });

  test('잘못된 서버 주소는 null — 입력 중 throw로 앱이 죽지 않게', () => {
    expect(toStreamUrl('', 'udid-1', 'tok', 'occ-1')).toBeNull();
    expect(toStreamUrl('localhos', 'udid-1', 'tok', 'occ-1')).toBeNull();
    expect(toStreamUrl('http:/', 'udid-1', 'tok', 'occ-1')).toBeNull();
  });
});

describe('streamCloseOutcome', () => {
  test('4408(점유 만료)·4403(비점유자)은 터미널 + 세션 정리', () => {
    expect(streamCloseOutcome(4408)?.isOccupationLost).toBe(true);
    expect(streamCloseOutcome(4403)?.isOccupationLost).toBe(true);
  });

  test('4401·4429는 터미널이지만 세션은 유지', () => {
    expect(streamCloseOutcome(4401)?.isOccupationLost).toBe(false);
    expect(streamCloseOutcome(4429)?.isOccupationLost).toBe(false);
  });

  test('일반 단선(1006 등)은 null — 백오프 재연결 대상', () => {
    expect(streamCloseOutcome(1006)).toBeNull();
    expect(streamCloseOutcome(1000)).toBeNull();
  });
});

describe('createScreenSizeRequester', () => {
  const SIZE = { width: 390, height: 844 };
  /** 대기 중인 프로미스 콜백 소진 */
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  test('첫 요청이 실패해도 다시 요청하면 크기 확보', async () => {
    const fetchSize = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(SIZE);
    const onSize = vi.fn();
    const onFailure = vi.fn();
    const requester = createScreenSizeRequester(fetchSize, onSize, onFailure);

    requester.request();
    await flush();
    expect(onFailure).toHaveBeenCalledTimes(1);
    expect(onSize).not.toHaveBeenCalled();

    requester.request();
    await flush();
    expect(onSize).toHaveBeenCalledWith(SIZE);
  });

  test('실패 후 스스로 재요청하지 않음 — 방치된 탭이 점유 TTL을 갱신하지 않게', async () => {
    vi.useFakeTimers();
    try {
      const fetchSize = vi.fn().mockRejectedValue(new Error('offline'));
      createScreenSizeRequester(fetchSize, vi.fn(), vi.fn()).request();

      await vi.advanceTimersByTimeAsync(60_000);

      expect(fetchSize).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  test('진행 중인 요청이 있으면 겹쳐 보내지 않음', async () => {
    let resolveFirst: (size: typeof SIZE) => void = () => undefined;
    const fetchSize = vi
      .fn()
      .mockReturnValueOnce(new Promise<typeof SIZE>((resolve) => (resolveFirst = resolve)));
    const onSize = vi.fn();
    const requester = createScreenSizeRequester(fetchSize, onSize, vi.fn());

    requester.request();
    requester.request();
    requester.request();
    expect(fetchSize).toHaveBeenCalledTimes(1);

    resolveFirst(SIZE);
    await flush();
    expect(onSize).toHaveBeenCalledTimes(1);
  });

  test('중단 후에는 진행 중 응답과 새 요청 모두 무시', async () => {
    let rejectFirst: (error: Error) => void = () => undefined;
    const fetchSize = vi
      .fn()
      .mockReturnValueOnce(new Promise<typeof SIZE>((_, reject) => (rejectFirst = reject)));
    const onSize = vi.fn();
    const onFailure = vi.fn();
    const requester = createScreenSizeRequester(fetchSize, onSize, onFailure);

    requester.request();
    requester.stop();
    rejectFirst(new Error('offline'));
    await flush();
    requester.request();

    expect(fetchSize).toHaveBeenCalledTimes(1);
    expect(onSize).not.toHaveBeenCalled();
    expect(onFailure).not.toHaveBeenCalled();
  });
});
