import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, NebulaClient, PublicDevice, toErrorMessage } from '@nebula/client';
import { DeviceCard } from './DeviceCard';
import { DeviceListState } from './DeviceListState';
import { ScreenView } from './ScreenView';
import { SettingsPanel } from './SettingsPanel';
import { StatusLine } from './StatusLine';
import { parseIntervalEnv } from './env';
import { ConnectionState, Notice } from './status.types';
import { useOccupationKeepalive } from './useOccupationKeepalive';

const DEVICE_POLL_INTERVAL_MS = parseIntervalEnv(
  import.meta.env.VITE_DEVICE_POLL_INTERVAL_MS,
  5_000,
);
// dev.sh가 실제 서버 포트를 VITE_SERVER_URL로 주입 (server/.env의 PORT와 일치) — 미주입 시 3000
const DEFAULT_SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3000';
const MIN_TOKEN_LENGTH = 24;

/** 점유 세션 (localStorage 보존 — 새로고침 시 유지) */
interface Occupation {
  readonly deviceId: string;
  readonly occupantId: string;
}

function loadStored(key: string): string {
  return localStorage.getItem(key) ?? '';
}

function loadStoredOccupation(): Occupation | null {
  // localStorage 손상 시 백지 화면 방지 — 파싱 실패는 세션 없음으로 처리
  try {
    const raw = localStorage.getItem('occupation');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Occupation>;
    if (typeof parsed.deviceId !== 'string' || typeof parsed.occupantId !== 'string') return null;
    return { deviceId: parsed.deviceId, occupantId: parsed.occupantId };
  } catch {
    localStorage.removeItem('occupation');
    return null;
  }
}

export function App() {
  // 적용된(연결된) 설정 — 입력 필드는 SettingsPanel의 draft, "연결" 클릭 시에만 여기로 커밋
  const [serverUrl, setServerUrl] = useState(loadStored('serverUrl') || DEFAULT_SERVER_URL);
  const [token, setToken] = useState(loadStored('token'));
  // 연결 시도와 연결 성공을 구분 — 첫 목록 응답 전에는 connecting (초록 표시 오탐 방지)
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [connectionNotice, setConnectionNotice] = useState('');
  // 작업 알림은 폴링과 수명이 다르다 — 5초 폴링이 점유 실패·만료 안내를 지우면 안 됨
  const [actionNotice, setActionNotice] = useState<Notice | null>(null);
  const [devices, setDevices] = useState<PublicDevice[]>([]);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [isListStale, setIsListStale] = useState(false);
  const [occupation, setOccupation] = useState<Occupation | null>(loadStoredOccupation);
  /** 요청 중인 기기 — 연속 클릭으로 점유 요청이 중복 발사되는 것 차단 */
  const [pendingDeviceId, setPendingDeviceId] = useState<string | null>(null);

  const api = useMemo(() => new NebulaClient({ baseUrl: serverUrl, token }), [serverUrl, token]);
  const isConnecting = connectionState === 'connecting';
  const isConnected = connectionState === 'connected';
  const isPolling = isConnecting || isConnected;

  useEffect(() => {
    if (occupation) {
      localStorage.setItem('occupation', JSON.stringify(occupation));
      return;
    }
    localStorage.removeItem('occupation');
  }, [occupation]);

  const showError = useCallback((message: string) => {
    setActionNotice({ message, tone: 'error' });
  }, []);

  const handleConnect = useCallback((nextServerUrl: string, nextToken: string) => {
    localStorage.setItem('serverUrl', nextServerUrl);
    localStorage.setItem('token', nextToken);
    setServerUrl(nextServerUrl);
    setToken(nextToken);
    setDevices([]);
    setHasLoadedOnce(false);
    setIsListStale(false);
    setActionNotice(null);
    setConnectionState('connecting');
    setConnectionNotice('연결 중…');
  }, []);

  const handleDisconnect = useCallback(() => {
    setConnectionState('idle');
    setDevices([]);
    setHasLoadedOnce(false);
    setIsListStale(false);
    // 연결 해제는 서버 연결만 끊는다 — 점유 세션은 그대로 남아 재연결 시 이어진다
    setConnectionNotice('연결 해제됨 (점유 세션은 유지됨)');
  }, []);

  // 기기 목록 폴링 — "연결" 상태일 때만 (자동 연결 안 함 — 명시적 버튼 필요)
  useEffect(() => {
    if (!isPolling) return;
    let isActive = true;

    async function poll(): Promise<void> {
      try {
        const list = await api.listDevices();
        if (!isActive) return;
        setDevices(list);
        setHasLoadedOnce(true);
        setIsListStale(false);
        // 첫 성공 응답에서만 연결됨으로 승격 — 요청 성공 전 초록 표시는 오탐
        setConnectionState('connected');
        setConnectionNotice(`연결됨 · ${serverUrl}`);
      } catch (error) {
        if (!isActive) return;
        // 이미 목록을 받아본 뒤라면 연결을 끊지 않고 "갱신 실패(옛 목록)"로만 표시
        setIsListStale(true);
        setConnectionState((current) => {
          if (current === 'connected') return 'connected';
          return 'error';
        });
        setConnectionNotice(`연결 실패: ${toErrorMessage(error)} — 주소·토큰 확인 후 다시 연결`);
      }
    }
    void poll();
    const timer = setInterval(() => void poll(), DEVICE_POLL_INTERVAL_MS);
    return () => {
      isActive = false;
      clearInterval(timer);
    };
  }, [api, isPolling, serverUrl]);

  const handleOccupy = useCallback(
    (deviceId: string) => {
      if (pendingDeviceId) return;
      setPendingDeviceId(deviceId);
      api
        .occupy({ deviceId })
        .then((result) => {
          setOccupation({ deviceId: result.device.id, occupantId: result.occupantId });
          setActionNotice(null);
        })
        .catch((error: unknown) => showError(`사용 시작 실패: ${toErrorMessage(error)}`))
        .finally(() => setPendingDeviceId(null));
    },
    [api, pendingDeviceId, showError],
  );

  // 안정 identity 필수 — 인라인 함수면 5초 폴링 리렌더마다 ScreenView의 effect가 재실행되어
  // 점유 기기에 스크린샷 명령이 주기적으로 재발행됨 (러너 메인 스레드 점유 → 헬스 오탐)
  const handleOccupationLost = useCallback(() => setOccupation(null), []);

  // 점유 sliding TTL 유지 — 30초마다 keepalive (연결 상태에서만; 활동 없으면 서버가 10분 후 회수)
  useOccupationKeepalive(api, isConnected ? occupation : null, handleOccupationLost, showError);

  const handleRelease = useCallback(() => {
    if (!occupation || pendingDeviceId) return;
    setPendingDeviceId(occupation.deviceId);
    api
      .release(occupation.deviceId, occupation.occupantId)
      .then(() => {
        setOccupation(null);
        setActionNotice(null);
      })
      .catch((error: unknown) => {
        // 서버가 점유를 모르는 경우만 세션 폐기 — 403(불일치)·404(기기 없음)·
        // 409(만료 회수 후 미점유). 일시 오류에 occupantId를 버리면 해제 수단이 사라짐
        if (
          error instanceof ApiError &&
          (error.status === 403 || error.status === 404 || error.status === 409)
        ) {
          setOccupation(null);
          setActionNotice({ message: '점유가 이미 무효라 세션을 정리했습니다', tone: 'info' });
          return;
        }
        showError(`사용 종료 실패 — 세션 유지됨, 다시 시도하세요: ${toErrorMessage(error)}`);
      })
      .finally(() => setPendingDeviceId(null));
  }, [api, occupation, pendingDeviceId, showError]);

  const occupiedDevice = devices.find((device) => device.id === occupation?.deviceId);

  return (
    <div className="app">
      <header className="header">
        <div className="logo">
          ☄️ Nebula <span>Console</span>
        </div>
        <div className="tagline">iOS · Android 디바이스 팜 — 보면서 조작하기</div>
      </header>

      <div className="body">
        <aside className="sidebar">
          <div className="device-list">
            <h2 className="section-title">기기 ({devices.length})</h2>
            <DeviceListState
              connectionState={connectionState}
              hasLoadedOnce={hasLoadedOnce}
              isStale={isListStale}
              deviceCount={devices.length}
            />
            {devices.map((device) => (
              <DeviceCard
                key={device.id}
                device={device}
                isMine={occupation?.deviceId === device.id}
                hasOtherOccupation={occupation !== null && occupation.deviceId !== device.id}
                isBusy={pendingDeviceId === device.id}
                isLocked={pendingDeviceId !== null && pendingDeviceId !== device.id}
                onOccupy={handleOccupy}
                onRelease={handleRelease}
              />
            ))}
          </div>
          <SettingsPanel
            initialServerUrl={serverUrl}
            initialToken={token}
            connectionState={connectionState}
            minTokenLength={MIN_TOKEN_LENGTH}
            onConnect={handleConnect}
            onDisconnect={handleDisconnect}
          />
        </aside>

        <main className="main">
          {isPolling && occupation && (
            <ScreenView
              key={occupation.deviceId}
              api={api}
              serverUrl={serverUrl}
              token={token}
              deviceId={occupation.deviceId}
              deviceName={occupiedDevice?.name ?? occupation.deviceId}
              platform={occupiedDevice?.platform ?? 'ios'}
              occupantId={occupation.occupantId}
              isReleasing={pendingDeviceId === occupation.deviceId}
              onError={showError}
              onOccupationLost={handleOccupationLost}
              onRelease={handleRelease}
            />
          )}
          {!isPolling && (
            <div className="placeholder">
              <div className="big">서버에 연결하세요</div>
              <div>왼쪽 &lsquo;연결 설정&rsquo;에서 주소·토큰 입력 후 &lsquo;연결&rsquo;을 누르세요</div>
            </div>
          )}
          {isPolling && !occupation && (
            <div className="placeholder">
              <div className="big">기기를 선택하면 화면이 여기 표시됩니다</div>
              <div>왼쪽 목록에서 &lsquo;사용 시작&rsquo;을 누르세요 — 사용 중에는 그 기기를 혼자 씁니다</div>
            </div>
          )}
        </main>
      </div>

      <StatusLine connectionNotice={connectionNotice} actionNotice={actionNotice} />
    </div>
  );
}
