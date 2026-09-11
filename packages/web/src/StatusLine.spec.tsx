import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { StatusLine } from './StatusLine';

describe('StatusLine', () => {
  afterEach(cleanup);

  test('연결 상태와 작업 알림을 함께 표시 (폴링이 작업 알림을 덮지 않음)', () => {
    render(
      <StatusLine
        connectionNotice="연결됨 · http://localhost:3000"
        actionNotice={{ message: '사용 시작 실패: 409', tone: 'error' }}
      />,
    );

    expect(screen.getByText('연결됨 · http://localhost:3000')).toBeTruthy();
    expect(screen.getByText('사용 시작 실패: 409')).toBeTruthy();
  });

  test('오류와 정보는 다른 클래스 — 전부 빨강이면 오류가 묻힘', () => {
    const { container } = render(
      <StatusLine connectionNotice="" actionNotice={{ message: '정리했습니다', tone: 'info' }} />,
    );

    expect(container.querySelector('.notice.info')).toBeTruthy();
    expect(container.querySelector('.notice.error')).toBeNull();
  });

  test('상태 영역은 스크린리더에 알림으로 전달 (포커스 이동 없음)', () => {
    const { container } = render(<StatusLine connectionNotice="연결 중…" actionNotice={null} />);
    const line = container.querySelector('.status-line');

    expect(line?.getAttribute('role')).toBe('status');
    expect(line?.getAttribute('aria-live')).toBe('polite');
  });
});
