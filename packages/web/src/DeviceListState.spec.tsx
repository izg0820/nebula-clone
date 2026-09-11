import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { DeviceListState } from './DeviceListState';

type Props = Parameters<typeof DeviceListState>[0];

function renderState(overrides: Partial<Props> = {}) {
  const props: Props = {
    connectionState: 'connected',
    hasLoadedOnce: true,
    isStale: false,
    deviceCount: 1,
    ...overrides,
  };
  return render(<DeviceListState {...props} />);
}

describe('DeviceListState', () => {
  afterEach(cleanup);

  test('미연결은 연결 안내', () => {
    renderState({ connectionState: 'idle', hasLoadedOnce: false, deviceCount: 0 });
    expect(screen.getByText(/연결.*버튼/)).toBeTruthy();
  });

  test('첫 응답 전에는 불러오는 중 — 등록 기기 없음으로 표시하지 않음', () => {
    renderState({ connectionState: 'connecting', hasLoadedOnce: false, deviceCount: 0 });
    expect(screen.getByText('기기 목록 불러오는 중…')).toBeTruthy();
    expect(screen.queryByText(/등록된 기기 없음/)).toBeNull();
  });

  test('연결 실패는 빈 목록과 다른 문구', () => {
    renderState({ connectionState: 'error', hasLoadedOnce: false, deviceCount: 0 });
    expect(screen.getByText(/불러오지 못했습니다/)).toBeTruthy();
    expect(screen.queryByText(/등록된 기기 없음/)).toBeNull();
  });

  test('갱신 실패는 옛 목록임을 명시', () => {
    renderState({ isStale: true, deviceCount: 2 });
    expect(screen.getByText(/마지막으로 받은 목록/)).toBeTruthy();
  });

  test('정상 빈 목록은 Agent 대기 안내', () => {
    renderState({ deviceCount: 0 });
    expect(screen.getByText(/등록된 기기 없음/)).toBeTruthy();
  });

  test('정상 목록이 있으면 상태 문구 없음', () => {
    const { container } = renderState({ deviceCount: 3 });
    expect(container.textContent).toBe('');
  });
});
