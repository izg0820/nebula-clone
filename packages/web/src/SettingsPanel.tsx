import { useId, useState } from 'react';
import { ConnectionState, connectionDotClass, connectionLabel } from './status.types';

interface SettingsPanelProps {
  readonly initialServerUrl: string;
  readonly initialToken: string;
  readonly connectionState: ConnectionState;
  readonly minTokenLength: number;
  readonly onConnect: (serverUrl: string, token: string) => void;
  readonly onDisconnect: () => void;
}

interface FieldErrors {
  readonly serverUrl?: string;
  readonly token?: string;
}

/** 입력값 검증 — 오류는 필드 옆에 붙여야 어디를 고칠지 알 수 있다 */
export function validateSettings(
  serverUrl: string,
  token: string,
  minTokenLength: number,
): FieldErrors {
  const errors: { serverUrl?: string; token?: string } = {};
  const trimmed = serverUrl.trim();

  if (trimmed.length === 0) errors.serverUrl = '서버 주소를 입력하세요';
  if (trimmed.length > 0 && !isHttpUrl(trimmed)) {
    errors.serverUrl = 'http:// 또는 https:// 로 시작하는 주소를 입력하세요';
  }
  if (token.length < minTokenLength) {
    errors.token = `토큰은 ${minTokenLength}자 이상이어야 합니다 (현재 ${token.length}자)`;
  }
  return errors;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function hasError(errors: FieldErrors): boolean {
  return errors.serverUrl !== undefined || errors.token !== undefined;
}

/** 오류 있는 입력만 invalid 클래스 (프로젝트 규칙상 삼항 미사용) */
function inputClass(error: string | undefined): string {
  if (error) return 'input invalid';
  return 'input';
}

function errorId(fieldId: string, error: string | undefined): string | undefined {
  if (error) return `${fieldId}-error`;
  return undefined;
}

function connectLabel(isConnecting: boolean): string {
  if (isConnecting) return '연결 중…';
  return '연결';
}

/**
 * 서버 주소·토큰 설정 + 명시적 연결 버튼 — 입력은 draft로만 두고 '연결' 클릭 시에만 적용.
 * (자동 연결 금지 — 잘못된 주소로 폴링이 계속 쏘이는 것 방지)
 */
export function SettingsPanel({
  initialServerUrl,
  initialToken,
  connectionState,
  minTokenLength,
  onConnect,
  onDisconnect,
}: SettingsPanelProps) {
  const [serverUrl, setServerUrl] = useState(initialServerUrl);
  const [token, setToken] = useState(initialToken);
  // 입력 중 빨간 글씨가 깜빡이지 않도록 제출 이후에만 오류 노출
  const [errors, setErrors] = useState<FieldErrors>({});
  const urlFieldId = useId();
  const tokenFieldId = useId();

  const isConnecting = connectionState === 'connecting';
  const isConnected = connectionState === 'connected';
  const isLocked = isConnected || isConnecting;

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    if (isLocked) return;
    const nextErrors = validateSettings(serverUrl, token, minTokenLength);
    setErrors(nextErrors);
    if (hasError(nextErrors)) return;
    onConnect(serverUrl.trim(), token);
  };

  return (
    <form className="settings" onSubmit={submit} noValidate>
      <h2 className="section-title">
        연결 설정
        <span className={`conn-dot ${connectionDotClass(connectionState)}`} />
        <span className="conn-label">{connectionLabel(connectionState)}</span>
      </h2>

      <div className="field">
        <label htmlFor={urlFieldId}>서버 주소</label>
        <input
          id={urlFieldId}
          className={inputClass(errors.serverUrl)}
          value={serverUrl}
          disabled={isLocked}
          autoComplete="url"
          aria-invalid={errors.serverUrl !== undefined}
          aria-describedby={errorId(urlFieldId, errors.serverUrl)}
          onChange={(event) => setServerUrl(event.target.value)}
        />
        {errors.serverUrl && (
          <p className="field-error" id={`${urlFieldId}-error`}>
            {errors.serverUrl}
          </p>
        )}
      </div>

      <div className="field">
        <label htmlFor={tokenFieldId}>클라이언트 토큰</label>
        <input
          id={tokenFieldId}
          className={inputClass(errors.token)}
          type="password"
          value={token}
          disabled={isLocked}
          autoComplete="current-password"
          placeholder={`${minTokenLength}자 이상`}
          aria-invalid={errors.token !== undefined}
          aria-describedby={errorId(tokenFieldId, errors.token)}
          onChange={(event) => setToken(event.target.value)}
        />
        {errors.token && (
          <p className="field-error" id={`${tokenFieldId}-error`}>
            {errors.token}
          </p>
        )}
      </div>

      {!isConnected && (
        <button className="btn primary" type="submit" disabled={isConnecting}>
          {connectLabel(isConnecting)}
        </button>
      )}
      {isConnected && (
        <>
          <button className="btn" type="button" onClick={onDisconnect}>
            연결 해제
          </button>
          <p className="field-hint">연결만 끊습니다 — 사용 중인 기기는 그대로 유지됩니다</p>
        </>
      )}
    </form>
  );
}
