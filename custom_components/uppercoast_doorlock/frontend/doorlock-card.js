import { LitElement, html, css } from 'https://esm.sh/lit@3.1.4';

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'doorlock-card',
  name: '虚拟门禁系统',
  description: '可视对讲门禁系统 Dashboard 卡片',
  preview: true,
});

let ICON_URL = '';
try {
  ICON_URL = new URL('assets/icon.png', import.meta.url).href;
} catch (e) {
  ICON_URL = '';
}

class DoorlockCard extends LitElement {
  static getConfigElement() {
    return document.createElement('doorlock-card-editor');
  }

  static getStubConfig(hass) {
    const states = hass?.states || {};
    const entity = Object.keys(states).find((entityId) => entityId === 'binary_sensor.vds_call_status')
      || Object.keys(states).find((entityId) => entityId.startsWith('binary_sensor.') && entityId.includes('vds'))
      || 'binary_sensor.vds_call_status';
    const cameraEntity = Object.keys(states).find((entityId) => entityId === 'camera.vds_video')
      || Object.keys(states).find((entityId) => entityId.startsWith('camera.') && entityId.includes('vds'))
      || 'camera.vds_video';

    return {
      type: 'custom:doorlock-card',
      entity,
      camera_entity: cameraEntity,
      intercom_icon: 'mdi:phone-in-talk-outline',
      intercom_name: '对讲',
      intercom_subtitle: '拨号与通话',
      monitor_icon: 'mdi:cctv',
      monitor_name: '监控',
      monitor_subtitle: '查看门口机',
      card_opacity: 0.88,
      popup_opacity: 0.96,
      control_opacity: 0.07,
    };
  }

  static get properties() {
    return {
      _hass: { type: Object, state: true },
      _config: { type: Object, state: true },
      _callActive: { type: Boolean, state: true },
      _callAnswered: { type: Boolean, state: true },
      _callPopupDismissed: { type: Boolean, state: true },
      _callMinimized: { type: Boolean, state: true },
      _displayName: { type: String, state: true },
      _targetIp: { type: String, state: true },
      _floorLabel: { type: String, state: true },
      _positionDetail: { type: String, state: true },
      _showCallPopup: { type: Boolean, state: true },
      _showIntercomPopup: { type: Boolean, state: true },
      _showCallHistory: { type: Boolean, state: true },
      _showMonitorSelector: { type: Boolean, state: true },
      _showMonitorVideo: { type: Boolean, state: true },
      _monitorTargetIp: { type: String, state: true },
      _devices: { type: Array, state: true },
      _buildingName: { type: String, state: true },
      _dialInput: { type: String, state: true },
      _callHistory: { type: Array, state: true },
      _entityMissing: { type: Boolean, state: true },
      _connectionStatus: { type: String, state: true },
      _deviceCount: { type: Number, state: true },
    };
  }

  static get styles() {
    return css`
      :host {
        display: block;
        font-family: var(--primary-font-family, -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif);
        --vds-ha-card-bg: var(--ha-card-background, var(--card-background-color, #ffffff));
        --vds-ha-primary-text: var(--primary-text-color, #212121);
        --vds-ha-secondary-text: var(--secondary-text-color, #727272);
        --vds-ha-divider: var(--divider-color, rgba(0, 0, 0, 0.12));
        --vds-ha-primary: var(--primary-color, #03a9f4);
        --vds-ha-accent: var(--accent-color, var(--primary-color, #03a9f4));

      --vds-bg: var(--primary-background-color, #fafafa);
        --vds-surface: var(--vds-card-surface, color-mix(in srgb, var(--vds-ha-card-bg) calc(var(--vds-card-opacity, 0.88) * 100%), transparent));
        --vds-surface-strong: var(--vds-card-surface-strong, color-mix(in srgb, var(--vds-ha-card-bg) calc(var(--vds-popup-opacity, 0.96) * 100%), transparent));
        --vds-glass: var(--vds-control-surface, color-mix(in srgb, var(--vds-ha-primary-text) calc(var(--vds-control-opacity, 0.07) * 100%), transparent));
        --vds-glass-hover: var(--vds-control-surface-hover, color-mix(in srgb, var(--vds-ha-primary-text) calc(var(--vds-control-opacity, 0.12) * 130%), transparent));
        --vds-border: var(--vds-card-border, color-mix(in srgb, var(--vds-ha-divider) 70%, transparent));
        --vds-border-hover: var(--vds-card-border-hover, color-mix(in srgb, var(--vds-ha-primary) 42%, var(--vds-ha-divider)));
        --vds-text-primary: var(--vds-primary-text-color, var(--vds-ha-primary-text));
        --vds-text-secondary: var(--vds-secondary-text-color, var(--vds-ha-secondary-text));
        --vds-text-tertiary: var(--vds-tertiary-text-color, color-mix(in srgb, var(--vds-ha-secondary-text) 68%, transparent));
        --vds-blue: var(--vds-info-color, var(--vds-ha-primary));
        --vds-green: var(--vds-success-color, var(--success-color, #22c55e));
        --vds-red: var(--vds-error-color, var(--error-color, #ef4444));
        --vds-orange: var(--vds-warning-color, var(--warning-color, #f59e0b));
        --vds-yellow: var(--vds-accent-color, var(--vds-ha-accent));
        --vds-on-accent: var(--text-primary-color, #ffffff);
      }

      /* Card */
      .card {
        position: relative;
        background:
          radial-gradient(circle at 14% 0%, color-mix(in srgb, var(--vds-green) 16%, transparent), transparent 32%),
          linear-gradient(150deg, var(--vds-surface-strong), var(--vds-surface));
        backdrop-filter: blur(28px) saturate(150%);
        -webkit-backdrop-filter: blur(28px) saturate(150%);
        border: 1px solid var(--vds-border);
        border-radius: var(--ha-card-border-radius, 18px);
        overflow: hidden;
        color: var(--vds-text-primary);
        box-shadow: var(--ha-card-box-shadow, 0 18px 48px rgba(0, 0, 0, 0.18)), inset 0 1px 0 color-mix(in srgb, var(--vds-ha-card-bg) 18%, transparent);
      }

      /* Header */
      .card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 14px;
        padding: 16px 18px 12px;
        border-bottom: 1px solid var(--vds-border);
      }
      .card-title {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .card-title-icon {
        width: 36px;
        height: 36px;
        background: linear-gradient(135deg, var(--vds-green), color-mix(in srgb, var(--vds-green) 74%, var(--vds-blue)));
        border-radius: 11px;
        position: relative;
        overflow: hidden;
        font-size: 13px;
        font-weight: 700;
        color: var(--vds-on-accent);
        box-shadow: 0 10px 24px color-mix(in srgb, var(--vds-green) 26%, transparent);
      }
      .card-title-icon span {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
      }
      .card-title-icon img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        z-index: 2;
        border-radius: 12px;
      }
      .card-title-text {
        font-size: 16px;
        font-weight: 700;
        color: var(--vds-text-primary);
      }
      .card-title-sub {
        font-size: 12px;
        color: var(--vds-text-secondary);
        margin-top: 2px;
        font-weight: 400;
      }
      .status-badge {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 11px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 650;
        background: var(--vds-glass);
        border: 1px solid var(--vds-border);
        color: var(--vds-text-secondary);
        white-space: nowrap;
      }
      .status-badge.active {
        background: color-mix(in srgb, var(--vds-red) 14%, transparent);
        border-color: color-mix(in srgb, var(--vds-red) 28%, transparent);
        color: var(--vds-red);
      }
      .status-badge.online,
      .status-badge.answered {
        background: color-mix(in srgb, var(--vds-green) 14%, transparent);
        border-color: color-mix(in srgb, var(--vds-green) 28%, transparent);
        color: var(--vds-green);
      }
      .status-badge.offline {
        background: color-mix(in srgb, var(--vds-orange) 14%, transparent);
        border-color: color-mix(in srgb, var(--vds-orange) 28%, transparent);
        color: var(--vds-orange);
      }
      .status-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--vds-text-tertiary);
      }
      .status-badge.active .status-dot {
        background: var(--vds-red);
        animation: pulse 1.6s ease-in-out infinite;
      }
      .status-badge.online .status-dot,
      .status-badge.answered .status-dot {
        background: var(--vds-green);
      }
      .status-badge.offline .status-dot {
        background: var(--vds-orange);
      }
      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.4; }
      }

      /* Main buttons */
      .main-buttons {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
        padding: 14px 16px 16px;
      }
      .main-btn {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: flex-start;
        gap: 10px;
        min-width: 0;
        padding: 13px 12px;
        background: linear-gradient(180deg, color-mix(in srgb, var(--vds-ha-primary-text) 9%, transparent), color-mix(in srgb, var(--vds-ha-primary-text) 4%, transparent));
        border: 1px solid var(--vds-border);
        border-radius: 14px;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.32, 0.72, 0, 1);
        font-family: inherit;
        color: var(--vds-text-primary);
        min-height: 62px;
      }
      .main-btn:hover {
        background: var(--vds-glass-hover);
        border-color: var(--vds-border-hover);
        box-shadow: inset 0 1px 0 color-mix(in srgb, var(--vds-ha-card-bg) 18%, transparent);
      }
      .main-btn:active {
        transform: translateY(1px) scale(0.99);
        background: var(--vds-glass);
      }
      .main-btn-icon {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: color-mix(in srgb, var(--vds-blue) 14%, transparent);
        color: var(--vds-blue);
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 auto;
      }
      .main-btn-icon ha-icon {
        --mdc-icon-size: 19px;
      }
      .main-btn.monitor .main-btn-icon {
        background: color-mix(in srgb, var(--vds-green) 14%, transparent);
        color: var(--vds-green);
      }
      .main-btn.unlock .main-btn-icon {
        background: color-mix(in srgb, var(--vds-green) 14%, transparent);
        color: var(--vds-green);
      }
      .main-btn.hangup .main-btn-icon {
        background: color-mix(in srgb, var(--vds-red) 14%, transparent);
        color: var(--vds-red);
      }
      .main-btn-copy {
        min-width: 0;
        text-align: left;
      }
      .main-btn-label {
        display: block;
        font-size: 15px;
        font-weight: 700;
        color: var(--vds-text-primary);
        line-height: 1.15;
      }
      .main-btn-sub {
        display: block;
        margin-top: 3px;
        font-size: 11px;
        color: var(--vds-text-tertiary);
        line-height: 1.2;
      }
      .card-footer {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        padding: 0 18px 15px;
        color: var(--vds-text-tertiary);
        font-size: 11px;
      }
      .card-footer span {
        display: inline-flex;
        align-items: center;
        min-width: 0;
        white-space: nowrap;
      }
      .card-footer strong {
        color: var(--vds-text-secondary);
        font-weight: 650;
        margin-left: 4px;
      }
      @media (max-width: 420px) {
        .card-header {
          padding: 14px 14px 10px;
        }
        .main-buttons {
          padding: 12px 12px 14px;
        }
        .main-btn {
          padding: 12px 10px;
        }
        .main-btn-sub {
          display: none;
        }
        .card-footer {
          padding: 0 14px 14px;
        }
      }

      /* Page content */
      .page-content {
        padding: 0 0 16px;
      }

      /* Entity missing */
      .entity-missing {
        padding: 28px 20px;
        text-align: center;
        color: var(--vds-text-secondary);
      }
      .entity-missing-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--vds-orange);
        margin-bottom: 6px;
      }
      .entity-missing-desc {
        font-size: 13px;
        color: var(--vds-text-secondary);
        margin-bottom: 16px;
      }
      .entity-missing-desc code {
        background: var(--vds-glass);
        padding: 2px 6px;
        border-radius: 4px;
        font-size: 11px;
        color: var(--vds-text-primary);
      }
      .entity-missing-steps {
        text-align: left;
        background: var(--vds-glass);
        border: 1px solid var(--vds-border);
        border-radius: 14px;
        padding: 14px 16px;
        font-size: 12px;
        line-height: 1.8;
        color: var(--vds-text-secondary);
      }

      /* Dial pad */
      .dial-display {
        margin: 18px 16px 14px;
        padding: 14px 16px;
        text-align: center;
        font-size: 30px;
        font-weight: 600;
        color: var(--vds-text-primary);
        min-height: 42px;
        line-height: 42px;
        letter-spacing: 6px;
        font-variant-numeric: tabular-nums;
        background: color-mix(in srgb, var(--vds-ha-primary-text) 5%, transparent);
        border: 1px solid var(--vds-border);
        border-radius: 14px;
      }
      .intercom-dial-pad {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        padding: 0 16px 14px;
      }
      .intercom-dial-key {
        aspect-ratio: 1.9;
        background: var(--vds-glass);
        border: 1px solid var(--vds-border);
        border-radius: 12px;
        color: var(--vds-text-primary);
        font-size: 20px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: inherit;
        padding: 0;
      }
      .intercom-dial-key:hover {
        background: var(--vds-glass-hover);
        border-color: var(--vds-border-hover);
      }
      .intercom-dial-key:active {
        background: var(--vds-glass);
        transform: scale(0.96);
      }
      .intercom-dial-key.backspace {
        font-size: 13px;
        color: var(--vds-text-secondary);
        font-weight: 500;
      }
      .intercom-dial-key.property-center {
        font-size: 13px;
        font-weight: 500;
        color: var(--vds-text-secondary);
      }
      .dial-actions {
        padding: 0 16px 12px;
      }
      .dial-call-btn {
        width: 100%;
        padding: 16px;
        background: var(--vds-green);
        border: none;
        border-radius: 14px;
        color: var(--vds-on-accent);
        font-size: 15px;
        font-weight: 600;
        cursor: pointer;
        font-family: inherit;
        transition: all 0.15s;
        letter-spacing: 0.5px;
      }
      .dial-call-btn:hover {
        background: color-mix(in srgb, var(--vds-green) 88%, var(--vds-ha-card-bg));
      }
      .dial-call-btn:active {
        transform: scale(0.97);
        background: color-mix(in srgb, var(--vds-green) 82%, #000);
      }

      /* History toggle */
      .history-toggle {
        margin: 0 16px 14px;
        padding: 10px 12px;
        background: var(--vds-glass);
        border: 1px solid var(--vds-border);
        border-radius: 14px;
        color: var(--vds-text-secondary);
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        font-family: inherit;
        transition: all 0.15s;
      }
      .history-toggle:hover {
        background: var(--vds-glass-hover);
        color: var(--vds-text-primary);
      }

      /* Recent calls */
      .recent-calls {
        margin-top: 4px;
        padding: 0 16px;
      }
      .recent-calls-title {
        font-size: 11px;
        text-transform: uppercase;
        color: var(--vds-text-tertiary);
        margin-bottom: 10px;
        font-weight: 600;
        letter-spacing: 0.5px;
      }
      .call-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 14px;
        background: var(--vds-glass);
        border: 1px solid var(--vds-border);
        border-radius: 14px;
        margin-bottom: 8px;
        cursor: pointer;
        transition: all 0.15s;
      }
      .call-item:hover {
        background: var(--vds-glass-hover);
      }
      .call-item-indicator {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
      }
      .call-item-indicator.incoming { background: var(--vds-blue); }
      .call-item-indicator.outgoing { background: var(--vds-green); }
      .call-item-indicator.missed { background: var(--vds-red); }
      .call-item-info {
        flex: 1;
        min-width: 0;
      }
      .call-item-name {
        font-size: 14px;
        font-weight: 500;
        color: var(--vds-text-primary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .call-item-time {
        font-size: 11px;
        color: var(--vds-text-tertiary);
        margin-top: 2px;
      }
      .call-item-redial {
        padding: 6px 14px;
        border-radius: 100px;
        background: var(--vds-glass);
        border: 1px solid var(--vds-border);
        color: var(--vds-green);
        cursor: pointer;
        font-size: 12px;
        font-weight: 600;
        font-family: inherit;
        transition: all 0.15s;
      }
      .call-item-redial:hover {
        background: color-mix(in srgb, var(--vds-green) 15%, transparent);
        border-color: color-mix(in srgb, var(--vds-green) 30%, transparent);
      }

      /* Door grid */
      .door-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 10px;
        padding: 16px;
      }
      @media (max-width: 500px) {
        .door-grid { grid-template-columns: repeat(2, 1fr); }
      }

      /* Door item */
      .door-btn {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 16px 8px;
        background: var(--vds-glass);
        border: 1px solid var(--vds-border);
        border-radius: 16px;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.32, 0.72, 0, 1);
        gap: 6px;
        min-height: 90px;
      }
      .door-btn:hover {
        background: var(--vds-glass-hover);
        border-color: var(--vds-border-hover);
      }
      .door-btn:active {
        transform: scale(0.96);
        background: var(--vds-glass);
      }
      .door-btn.current-call {
        background: color-mix(in srgb, var(--vds-red) 12%, transparent);
        border-color: color-mix(in srgb, var(--vds-red) 30%, transparent);
      }
      .door-btn-num {
        font-size: 20px;
        font-weight: 600;
        color: var(--vds-text-primary);
      }
      .door-btn-name {
        font-size: 11px;
        font-weight: 500;
        color: var(--vds-text-secondary);
      }
      .door-btn-floor {
        font-size: 10px;
        color: var(--vds-text-tertiary);
        text-align: center;
        line-height: 1.2;
      }
      .door-btn.offline {
        opacity: 0.35;
        cursor: not-allowed;
      }
      .door-btn.offline:hover {
        transform: none;
        background: var(--vds-glass);
      }
      .door-btn-floor-strip {
        width: 100%;
        height: 2px;
        border-radius: 1px;
        margin-bottom: 4px;
      }
      .floor-1 { background: var(--vds-blue); }
      .floor-2 { background: var(--vds-ha-accent); }
      .floor-b1 { background: var(--vds-orange); }
      .floor-b2 { background: var(--vds-red); }

      /* Empty state */
      .empty-state {
        text-align: center;
        padding: 40px 20px;
        color: var(--vds-text-tertiary);
        font-size: 13px;
      }
      .empty-state-title {
        font-size: 15px;
        font-weight: 500;
        color: var(--vds-text-secondary);
        margin-bottom: 6px;
      }

      /* Popup overlay */
      .popup-overlay {
        position: fixed;
        inset: 0;
        background: color-mix(in srgb, var(--primary-background-color, #000) 68%, transparent);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        z-index: 9000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .popup {
        width: 100%;
        max-width: 400px;
        background: var(--vds-surface-strong);
        border: 1px solid var(--vds-border);
        border-radius: 18px;
        overflow: hidden;
        backdrop-filter: blur(34px) saturate(150%);
        -webkit-backdrop-filter: blur(34px) saturate(150%);
        box-shadow: 0 24px 80px color-mix(in srgb, #000 42%, transparent), inset 0 1px 0 color-mix(in srgb, var(--vds-ha-card-bg) 18%, transparent);
        animation: popupIn 0.35s cubic-bezier(0.32, 0.72, 0, 1);
      }
      .popup.call-popup {
        max-width: min(640px, calc(100vw - 40px));
      }
      .popup.intercom-popup {
        max-width: min(440px, calc(100vw - 32px));
      }
      @keyframes popupIn {
        from { opacity: 0; transform: scale(0.92) translateY(10px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
      .popup-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px 20px;
        background: color-mix(in srgb, var(--vds-red) 8%, transparent);
        border-bottom: 1px solid color-mix(in srgb, var(--vds-red) 15%, transparent);
      }
      .popup-header.answered {
        background: color-mix(in srgb, var(--vds-green) 8%, transparent);
        border-bottom-color: color-mix(in srgb, var(--vds-green) 15%, transparent);
      }
      .popup-header.intercom {
        background: color-mix(in srgb, var(--vds-blue) 8%, transparent);
        border-bottom-color: color-mix(in srgb, var(--vds-blue) 15%, transparent);
      }
      .popup-header-info {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .popup-calling-icon {
        width: 36px;
        height: 36px;
        background: color-mix(in srgb, var(--vds-red) 15%, transparent);
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        font-weight: 700;
        color: var(--vds-red);
        animation: pulse 1.6s ease-in-out infinite;
      }
      .popup-calling-icon ha-icon {
        --mdc-icon-size: 20px;
      }
      .popup-calling-icon.answered {
        background: color-mix(in srgb, var(--vds-green) 15%, transparent);
        color: var(--vds-green);
        animation: none;
      }
      .popup-calling-icon.intercom {
        background: color-mix(in srgb, var(--vds-blue) 18%, transparent);
        color: var(--vds-blue);
        animation: none;
      }
      .popup-calling-label {
        font-size: 11px;
        color: var(--vds-red);
        font-weight: 600;
        letter-spacing: 0.5px;
        text-transform: uppercase;
      }
      .popup-calling-label.answered {
        color: var(--vds-green);
      }
      .popup-device-name {
        font-size: 15px;
        font-weight: 600;
        color: var(--vds-text-primary);
        margin-top: 2px;
        letter-spacing: -0.2px;
      }
      .popup-device-location {
        font-size: 12px;
        color: var(--vds-text-tertiary);
        margin-top: 1px;
      }
      .popup-close {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: var(--vds-glass);
        border: 1px solid var(--vds-border);
        color: var(--vds-text-secondary);
        font-size: 15px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.15s;
        font-family: inherit;
        font-weight: 300;
      }
      .popup-close:hover {
        background: var(--vds-glass-hover);
        color: var(--vds-text-primary);
      }

      /* Video frame */
      .video-frame {
        width: 100%;
        aspect-ratio: 16 / 9;
        background: var(--vds-bg);
        position: relative;
        overflow: hidden;
      }
      .video-frame img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }
      .video-frame img[src=""] {
        display: none;
      }
      .call-popup .video-frame {
        aspect-ratio: 4 / 3;
      }
      .video-overlay {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        color: var(--vds-text-tertiary);
        font-size: 13px;
        background: color-mix(in srgb, var(--vds-bg) 55%, transparent);
      }
      .video-spinner {
        width: 24px;
        height: 24px;
        border: 2px solid color-mix(in srgb, var(--vds-text-secondary) 18%, transparent);
        border-top-color: var(--vds-text-secondary);
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }
      @keyframes spin {
        to { transform: rotate(360deg); }
      }

      /* Action buttons */
      .popup-actions {
        display: flex;
        gap: 12px;
        padding: 14px 16px 16px;
      }
      .popup-actions.two-btn {
        gap: 12px;
      }
      .popup-actions.three-btn {
        display: grid;
        grid-template-columns: 1.15fr 1fr 1fr;
      }
      .action-btn {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 14px 8px;
        border-radius: 14px;
        border: none;
        cursor: pointer;
        font-size: 13px;
        font-weight: 600;
        transition: all 0.15s;
        font-family: inherit;
        letter-spacing: -0.2px;
      }
      .action-btn:active {
        transform: scale(0.96);
      }
      .action-btn-label {
        font-size: 10px;
        font-weight: 500;
        opacity: 0.7;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      .action-btn.unlock {
        background: var(--vds-green);
        color: var(--vds-on-accent);
      }
      .action-btn.unlock:hover {
        background: color-mix(in srgb, var(--vds-green) 88%, var(--vds-ha-card-bg));
      }
      .action-btn.answer {
        background: var(--vds-blue);
        color: var(--vds-on-accent);
      }
      .action-btn.answer:hover {
        background: color-mix(in srgb, var(--vds-blue) 88%, var(--vds-ha-card-bg));
      }
      .action-btn.hangup {
        background: var(--vds-red);
        color: var(--vds-on-accent);
      }
      .action-btn.hangup:hover {
        background: color-mix(in srgb, var(--vds-red) 88%, var(--vds-ha-card-bg));
      }
      .action-btn.stop {
        background: var(--vds-red);
        color: var(--vds-on-accent);
      }
      .action-btn.stop:hover {
        background: color-mix(in srgb, var(--vds-red) 88%, var(--vds-ha-card-bg));
      }

      /* Call PiP (small window) */
      .call-pip {
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 260px;
        background: var(--vds-surface-strong);
        border: 1px solid var(--vds-border);
        border-radius: 18px;
        overflow: hidden;
        backdrop-filter: blur(40px) saturate(180%);
        -webkit-backdrop-filter: blur(40px) saturate(180%);
        box-shadow: 0 12px 40px color-mix(in srgb, #000 42%, transparent), inset 0 1px 0 color-mix(in srgb, var(--vds-ha-card-bg) 16%, transparent);
        z-index: 9000;
        cursor: default;
        animation: pipIn 0.3s cubic-bezier(0.32, 0.72, 0, 1);
        transition: transform 0.2s ease;
      }
      .call-pip:hover {
        transform: scale(1.02);
      }
      .call-pip:active {
        transform: scale(0.98);
      }
      @keyframes pipIn {
        from { opacity: 0; transform: translateY(20px) scale(0.9); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      .call-pip-header {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 12px;
        background: color-mix(in srgb, var(--vds-red) 10%, transparent);
        border-bottom: 1px solid color-mix(in srgb, var(--vds-red) 15%, transparent);
      }
      .call-pip-badge {
        font-size: 10px;
        font-weight: 700;
        padding: 3px 8px;
        border-radius: 6px;
        background: color-mix(in srgb, var(--vds-red) 20%, transparent);
        color: var(--vds-red);
        letter-spacing: 0.3px;
      }
      .call-pip-badge.answered {
        background: color-mix(in srgb, var(--vds-green) 20%, transparent);
        color: var(--vds-green);
      }
      .call-pip-name {
        flex: 1;
        font-size: 13px;
        font-weight: 600;
        color: var(--vds-text-primary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .call-pip-close {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: var(--vds-glass);
        border: 1px solid var(--vds-border);
        color: var(--vds-text-secondary);
        font-size: 16px;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.15s;
      }
      .call-pip-close:hover {
        background: var(--vds-glass-hover);
        color: var(--vds-text-primary);
      }
      .call-pip-video {
        width: 100%;
        aspect-ratio: 16 / 9;
        background: var(--vds-bg);
        position: relative;
        overflow: hidden;
        cursor: zoom-in;
      }
      .call-pip-video img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .call-pip-video img[src=""] {
        display: none;
      }
      .call-pip-placeholder {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--vds-text-secondary);
        font-size: 12px;
      }
      .call-pip-actions {
        display: flex;
        gap: 8px;
        padding: 10px 12px 12px;
      }
      .call-pip-actions .action-btn {
        padding: 10px 4px;
        font-size: 12px;
      }

      /* Monitor popup */
      .monitor-popup {
        position: fixed;
        inset: 0;
        background: color-mix(in srgb, var(--primary-background-color, #000) 78%, transparent);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        z-index: 9000;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .monitor-popup-content {
        width: 100%;
        max-width: 520px;
        background: var(--vds-surface-strong);
        border: 1px solid var(--vds-border);
        border-radius: 24px;
        overflow: hidden;
        backdrop-filter: blur(50px) saturate(180%);
        -webkit-backdrop-filter: blur(50px) saturate(180%);
        box-shadow: 0 24px 80px color-mix(in srgb, #000 48%, transparent), inset 0 1px 0 color-mix(in srgb, var(--vds-ha-card-bg) 18%, transparent);
        animation: popupIn 0.35s cubic-bezier(0.32, 0.72, 0, 1);
      }
      .monitor-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 14px 18px;
        background: color-mix(in srgb, var(--vds-blue) 8%, transparent);
        border-bottom: 1px solid color-mix(in srgb, var(--vds-blue) 15%, transparent);
      }
      .monitor-header-info {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .monitor-icon {
        width: 34px;
        height: 34px;
        background: color-mix(in srgb, var(--vds-blue) 12%, transparent);
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        font-weight: 700;
        color: var(--vds-blue);
      }
      .monitor-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--vds-text-primary);
        letter-spacing: -0.2px;
      }
      .monitor-subtitle {
        font-size: 12px;
        color: var(--vds-text-tertiary);
        margin-top: 1px;
      }
      .monitor-actions {
        display: flex;
        gap: 12px;
        padding: 14px 16px 16px;
      }

      @media (max-width: 600px) {
        .popup-overlay,
        .monitor-popup {
          align-items: center;
          justify-content: center;
          padding: 8px;
          min-height: 100dvh;
        }
        .popup.call-popup,
        .monitor-popup-content {
          max-width: none;
          width: 100%;
          border-radius: 24px;
        }
        .popup.call-popup {
          display: flex;
          flex-direction: column;
          max-height: calc(100dvh - 16px);
          overflow: hidden;
        }
        .popup-header,
        .monitor-header {
          padding: 14px 16px 12px;
          flex: 0 0 auto;
        }
        .popup-header-info {
          min-width: 0;
        }
        .popup-calling-icon {
          width: 42px;
          height: 42px;
          border-radius: 13px;
          font-size: 13px;
        }
        .popup-calling-label {
          font-size: 12px;
        }
        .popup-device-name {
          font-size: 18px;
          max-width: calc(100vw - 150px);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .popup-device-location {
          font-size: 13px;
          color: var(--vds-text-secondary);
        }
        .popup-close {
          width: 38px;
          height: 38px;
          font-size: 18px;
        }
        .call-popup .video-frame {
          flex: 0 0 auto;
          min-height: 0;
          aspect-ratio: 4 / 3;
        }
        .call-popup .video-frame img {
          object-fit: contain;
        }
        .popup-actions,
        .monitor-actions {
          flex: 0 0 auto;
          padding: 12px;
          padding-bottom: calc(14px + env(safe-area-inset-bottom));
        }
        .popup-actions.three-btn {
          grid-template-columns: 1fr 1fr 1fr;
          gap: 10px;
        }
        .action-btn {
          min-height: 62px;
          border-radius: 16px;
          font-size: 16px;
          font-weight: 750;
        }
        .call-pip {
          left: 12px;
          right: 12px;
          bottom: calc(12px + env(safe-area-inset-bottom));
          width: auto;
        }
        .call-pip:hover,
        .call-pip:active {
          transform: none;
        }
        .call-pip-video {
          aspect-ratio: 4 / 3;
        }
        .call-pip-actions .action-btn {
          min-height: 56px;
          font-size: 15px;
        }
      }

      @media (max-width: 380px) {
        .popup-actions.three-btn {
          grid-template-columns: 1fr;
        }
        .action-btn {
          min-height: 52px;
        }
      }
    `;
  }

  connectedCallback() {
    super.connectedCallback();
  }

  disconnectedCallback() {
    this._stopCameraRefresh();
    this._stopAudio();
    this._disconnectRealtime();
    super.disconnectedCallback();
  }

  updated(changedProperties) {
    if (changedProperties.has('_showCallPopup') || changedProperties.has('_showMonitorVideo')) {
      if (this._showCallPopup || this._showMonitorVideo) {
        this._updateCameraImage();
        this._startCameraRefresh();
      } else {
        this._stopCameraRefresh();
      }
    }
  }

  setConfig(config) {
    this._config = config || {};
    this._entityId = this._config.entity || 'binary_sensor.vds_call_status';
    this._cameraEntityId = this._config.camera_entity || 'camera.vds_video';
    this._dialInput = '';
    this._callHistory = [];
    this._showCallHistory = false;
    this._callAnswered = false;
    this._callPopupDismissed = false;
    this._showIntercomPopup = false;
    this._showMonitorSelector = false;
    this._showMonitorVideo = false;
    this._entityMissing = false;
    this._connectionStatus = 'unknown';
    this._deviceCount = 0;
    this._runtimeAudioId = 0;
  }

  _configValue(key, fallback) {
    const value = this._config?.[key];
    return value === undefined || value === null ? fallback : value;
  }

  _configNumber(key, fallback, min, max) {
    const value = Number(this._config?.[key]);
    if (!Number.isFinite(value)) return fallback;
    return Math.min(max, Math.max(min, value));
  }

  _themeStyleVars() {
    const cardOpacity = this._configNumber('card_opacity', 0.88, 0.35, 1);
    const popupOpacity = this._configNumber('popup_opacity', 0.96, 0.35, 1);
    const controlOpacity = this._configNumber('control_opacity', 0.07, 0.02, 0.28);
    return [
      `--vds-card-opacity:${cardOpacity}`,
      `--vds-popup-opacity:${popupOpacity}`,
      `--vds-control-opacity:${controlOpacity}`,
    ].join(';');
  }

  set hass(hass) {
    this._hass = hass;
    this._loadState();
    this._connectRealtime();
  }

  _loadState() {
    if (!this._hass) return;
    const entityId = this._entityId || 'binary_sensor.vds_call_status';
    const state = this._hass.states[entityId];
    if (!state) {
      console.warn('[DoorlockCard] 未找到实体:', entityId);
      this._entityMissing = true;
      return;
    }
    this._entityMissing = false;

    const a = state.attributes || {};
    const wasActive = this._callActive;

    this._callActive = state.state === 'on';

    if (this._callActive) {
      this._displayName = a.display_name || '';
      this._targetIp = a.target_ip || '';
      this._floorLabel = a.floor_label || '';
      this._positionDetail = a.position_detail || '';

      if (!wasActive) {
        // 新的呼入开始
        this._callAnswered = false;
        this._callPopupDismissed = false;
        this._callMinimized = this._shouldMinimizeNewCall();
        this._showCallPopup = true;
        this._showMonitorSelector = false;
        this._showMonitorVideo = false;
        this._showIntercomPopup = false;
      } else if (!this._callPopupDismissed && !this._showMonitorSelector && !this._showMonitorVideo && !this._showIntercomPopup) {
        // 呼叫仍在进行，且用户没有手动关闭
        this._showCallPopup = true;
      }
    } else {
      // 呼叫结束
      if (wasActive && !this._callAnswered) {
        this._addToHistory({
          type: 'missed',
          name: this._displayName || '未知',
          number: '',
          time: new Date().toLocaleString('zh-CN'),
        });
      }
      this._callAnswered = false;
      this._callPopupDismissed = false;
      this._showCallPopup = false;
      this._stopAudio();
    }

    this._buildingName = a.building_name || '虚拟门禁';
    this._devices = a.devices || [];
    this._deviceCount = Number(a.device_count ?? this._devices.length ?? 0);
    this._connectionStatus = a.connection_status || 'unknown';
    this._runtimeAudioId = Number(a.audio_id || 0);

    // 调试日志：在浏览器开发者工具 Console 中查看
    console.debug('[DoorlockCard] 状态更新:', {
      connection: a.connection_status,
      apiUrl: a.api_url,
      deviceCount: a.device_count,
      devices: this._devices,
    });
  }

  /* =============== Camera / Video =============== */

  async _connectRealtime() {
    if (!this._hass || this._wsConnecting || this._wsConnected) return;

    this._wsConnecting = true;
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
    let signedPath;
    try {
      const token = this._getAuthToken();
      const resp = await fetch('/api/uppercoast_doorlock/ws_path', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.path) throw new Error(data.error || 'failed_to_sign_ws_path');
      signedPath = data.path;
    } catch (e) {
      this._wsConnecting = false;
      this._wsUnavailable = true;
      this._scheduleRealtimeReconnect();
      return;
    }

    const url = `${scheme}://${window.location.host}${signedPath}`;
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';
    this._realtimeWs = ws;

    ws.onopen = () => {
      this._wsConnecting = false;
      this._wsConnected = true;
      this._wsUnavailable = false;
      this._wsReconnectDelay = 1000;
      this._stopCameraRefresh();
      if (this._audioPollInterval) {
        clearInterval(this._audioPollInterval);
        this._audioPollInterval = null;
      }
    };

    ws.onmessage = (event) => this._handleRealtimeMessage(event);
    ws.onerror = () => {
      this._wsUnavailable = true;
      ws.close();
    };
    ws.onclose = () => {
      this._wsConnecting = false;
      this._wsConnected = false;
      if (this.isConnected) {
        this._scheduleRealtimeReconnect();
      }
    };
  }

  _scheduleRealtimeReconnect() {
    if (this._wsReconnectTimer) return;

    const delay = this._wsReconnectDelay || 1000;
    this._wsReconnectDelay = Math.min(delay * 1.5, 10000);
    this._wsReconnectTimer = setTimeout(() => {
      this._wsReconnectTimer = null;
      this._connectRealtime();
    }, delay);
  }

  _disconnectRealtime() {
    this._wsConnecting = false;
    this._wsConnected = false;
    if (this._wsReconnectTimer) {
      clearTimeout(this._wsReconnectTimer);
      this._wsReconnectTimer = null;
    }
    if (this._realtimeWs) {
      this._realtimeWs.close();
      this._realtimeWs = null;
    }
  }

  _handleRealtimeMessage(event) {
    if (event.data instanceof ArrayBuffer) {
      this._handleRealtimeBinary(event.data);
      return;
    }

    if (event.data instanceof Blob) {
      event.data.arrayBuffer().then((buffer) => this._handleRealtimeBinary(buffer));
      return;
    }

    let data;
    try {
      data = JSON.parse(event.data);
    } catch (e) {
      return;
    }

    if (data.type === 'frame' && data.jpeg) {
      this._setCameraImage(`data:image/jpeg;base64,${data.jpeg}`);
      return;
    }

    if (data.type === 'audio' && data.pcm) {
      this._audioLastId = Math.max(this._audioLastId || 0, data.id || 0);
      this._queueAudio(data.pcm);
    }
  }

  _handleRealtimeBinary(buffer) {
    if (!buffer || buffer.byteLength < 8) return;

    const bytes = new Uint8Array(buffer);
    const type = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    const id = new DataView(buffer).getUint32(4, false);
    const payload = bytes.slice(8);

    if (type === 'VDSF') {
      this._cameraLastFrameId = id;
      this._setCameraBytes(payload);
      return;
    }

    if (type === 'VDSA') {
      this._audioLastId = Math.max(this._audioLastId || 0, id);
      this._queueAudioBytes(payload);
    }
  }

  _startCameraRefresh() {
    if (this._wsConnected) return;
    if (this._cameraInterval) return;
    this._cameraInterval = setInterval(() => this._updateCameraImage(), 500);
  }

  _stopCameraRefresh() {
    if (this._cameraInterval) {
      clearInterval(this._cameraInterval);
      this._cameraInterval = null;
    }
  }

  _updateCameraImage() {
    const cameraEntityId = this._cameraEntityId || 'camera.vds_video';
    const cameraState = this._hass?.states[cameraEntityId];
    if (!cameraState || cameraState.state !== 'on') {
      this._setCameraImage('');
      return;
    }
    const entityPicture = cameraState.attributes.entity_picture;
    if (!entityPicture) {
      this._setCameraImage('');
      return;
    }
    this._setCameraImage(entityPicture + (entityPicture.includes('?') ? '&' : '?') + '_t=' + Date.now());
  }

  _setCameraBytes(bytes) {
    if (!bytes || !bytes.length) return;
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    if (this._cameraObjectUrl && this._cameraObjectUrl !== url) {
      this._cameraRevokeQueue = this._cameraRevokeQueue || [];
      this._cameraRevokeQueue.push(this._cameraObjectUrl);
    }
    this._cameraObjectUrl = url;
    this._setCameraImage(url);
  }

  _setCameraImage(url) {
    if (this._cameraObjectUrl && url !== this._cameraObjectUrl) {
      URL.revokeObjectURL(this._cameraObjectUrl);
      this._cameraObjectUrl = '';
    }
    this._cameraUrl = url || '';
    this._pendingCameraUrl = this._cameraUrl;
    if (this._cameraFramePending) return;

    this._cameraFramePending = true;
    requestAnimationFrame(() => {
      this._cameraFramePending = false;
      const currentUrl = this._pendingCameraUrl || '';
      const root = this.shadowRoot;
      if (!root) return;

      root.querySelectorAll('img.realtime-video').forEach((img) => {
        if (img.getAttribute('src') !== currentUrl) {
          img.setAttribute('src', currentUrl);
        }
      });
      root.querySelectorAll('.video-overlay, .call-pip-placeholder').forEach((overlay) => {
        overlay.style.display = currentUrl ? 'none' : '';
      });
      const revokeQueue = this._cameraRevokeQueue || [];
      this._cameraRevokeQueue = [];
      revokeQueue.forEach((objectUrl) => {
        if (objectUrl !== currentUrl) URL.revokeObjectURL(objectUrl);
      });
    });
  }

  /* =============== Audio =============== */

  _initAudio() {
    if (this._audioCtx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      console.warn('[DoorlockCard] AudioContext is unavailable on this client.');
      return;
    }
    this._audioCtx = new AudioContextClass();
    this._audioQueue = [];
    this._audioNextTime = this._audioCtx.currentTime + 0.12;
  }

  _startAudio(targetIp) {
    if (!targetIp) return;
    this._stopAudio();
    this._initAudio();
    if (!this._audioCtx) return;
    if (this._audioCtx.state === 'suspended') {
      this._audioCtx.resume();
    }
    this._audioLastId = Math.max(this._audioLastId || 0, this._runtimeAudioId || 0);
    this._audioQueue = [];
    this._audioNextTime = this._audioCtx.currentTime + 0.12;
    this._startMicrophone(targetIp);
    if (!this._wsConnected) {
      this._audioPollInterval = setInterval(() => this._pollAudio(targetIp), 50);
    }
  }

  _stopAudio() {
    if (this._audioPollInterval) {
      clearInterval(this._audioPollInterval);
      this._audioPollInterval = null;
    }
    this._stopMicrophone();
    this._audioQueue = [];
    this._audioNextTime = 0;
  }

  async _pollAudio(targetIp) {
    if (!this._hass || !targetIp) return;
    const token = this._getAuthToken();
    if (!token) return;
    try {
      const resp = await fetch(`/api/uppercoast_doorlock/audio?since=${this._audioLastId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (!data.ok) return;
      if (data.chunks && data.chunks.length > 0) {
        for (const chunk of data.chunks) {
          this._audioLastId = Math.max(this._audioLastId, chunk.id);
          this._queueAudio(chunk.pcm);
        }
      }
    } catch (e) {
      // ignore network errors
    }
  }

  _queueAudio(base64Pcm) {
    if (!this._callAnswered) return;
    try {
      const binary = atob(base64Pcm);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      this._queueAudioBytes(bytes);
    } catch (e) {
      console.error('[DoorlockCard] Audio decode error:', e);
    }
  }

  _queueAudioBytes(bytes) {
    if (!this._callAnswered) return;
    try {
      const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
      const float32 = new Float32Array(int16.length);
      for (let i = 0; i < int16.length; i++) {
        float32[i] = int16[i] / 32768;
      }
      this._scheduleAudio(float32);
    } catch (e) {
      console.error('[DoorlockCard] Audio decode error:', e);
    }
  }

  _scheduleAudio(samples) {
    if (!this._audioCtx) this._initAudio();
    const buffer = this._audioCtx.createBuffer(1, samples.length, 8000);
    buffer.copyToChannel(samples, 0);

    const source = this._audioCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(this._audioCtx.destination);

    const now = this._audioCtx.currentTime;
    if (!this._audioNextTime || this._audioNextTime < now + 0.08) {
      this._audioNextTime = now + 0.08;
    }
    source.start(this._audioNextTime);
    this._audioNextTime += buffer.duration;
  }

  async _startMicrophone(targetIp) {
    if (!navigator.mediaDevices?.getUserMedia) {
      console.warn('[DoorlockCard] Microphone is unavailable. Use HTTPS or the Home Assistant app for two-way audio.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this._micStream = stream;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        stream.getTracks().forEach((t) => t.stop());
        this._micStream = null;
        console.warn('[DoorlockCard] AudioContext is unavailable for microphone capture.');
        return;
      }
      this._micCtx = new AudioContextClass();
      if (this._micCtx.state === 'suspended') {
        await this._micCtx.resume();
      }
      const source = this._micCtx.createMediaStreamSource(stream);
      this._micProcessor = this._micCtx.createScriptProcessor(4096, 1, 1);
      this._micProcessor.onaudioprocess = (e) => this._onAudioProcess(e, targetIp);
      source.connect(this._micProcessor);
      this._micProcessor.connect(this._micCtx.destination);
    } catch (e) {
      console.warn('[DoorlockCard] Microphone access denied:', e);
    }
  }

  _stopMicrophone() {
    if (this._micProcessor) {
      this._micProcessor.disconnect();
      this._micProcessor = null;
    }
    if (this._micStream) {
      this._micStream.getTracks().forEach((t) => t.stop());
      this._micStream = null;
    }
    if (this._micCtx) {
      this._micCtx.close();
      this._micCtx = null;
    }
  }

  _onAudioProcess(event, targetIp) {
    const input = event.inputBuffer.getChannelData(0);
    const sampleRate = this._micCtx.sampleRate;
    const ratio = sampleRate / 8000;
    const outputLength = Math.floor(input.length / ratio);
    const output = new Float32Array(outputLength);
    for (let i = 0; i < outputLength; i++) {
      output[i] = input[Math.floor(i * ratio)];
    }
    const int16 = new Int16Array(output.length);
    for (let i = 0; i < output.length; i++) {
      const s = Math.max(-1, Math.min(1, output[i]));
      int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    const uint8 = new Uint8Array(int16.buffer);
    let binary = '';
    for (let i = 0; i < uint8.length; i++) {
      binary += String.fromCharCode(uint8[i]);
    }
    const pcmBase64 = btoa(binary);
    this._sendAudioChunk(targetIp, pcmBase64);
  }

  async _sendAudioChunk(targetIp, pcmBase64) {
    if (this._wsConnected && this._realtimeWs?.readyState === WebSocket.OPEN) {
      this._realtimeWs.send(JSON.stringify({
        type: 'audio',
        target_ip: targetIp,
        pcm: pcmBase64,
      }));
      return;
    }

    const token = this._getAuthToken();
    if (!token || !targetIp) return;
    try {
      await fetch('/api/uppercoast_doorlock/audio', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ target_ip: targetIp, pcm: pcmBase64 }),
      });
    } catch (e) {
      // ignore network errors
    }
  }

  _getAuthToken() {
    try {
      return this._hass.auth.data.access_token;
    } catch (e) {
      return '';
    }
  }

  /* =============== Helpers =============== */

  _getDoors() {
    return this._devices || [];
  }

  _shouldMinimizeNewCall() {
    return window.matchMedia?.('(min-width: 700px) and (pointer: fine)').matches ?? true;
  }

  _getFloorColor(floorLabel) {
    if (!floorLabel) return 'floor-1';
    if (floorLabel.includes('1层') && !floorLabel.includes('-')) return 'floor-1';
    if (floorLabel.includes('2层')) return 'floor-2';
    if (floorLabel.includes('-1层')) return 'floor-b1';
    if (floorLabel.includes('-2层')) return 'floor-b2';
    return 'floor-1';
  }

  _getDoorStatus(targetIp) {
    if (!targetIp || !this._hass) return 'offline';
    const cameraEntityId = this._cameraEntityId || 'camera.vds_video';
    const cameraState = this._hass.states[cameraEntityId];
    if (!cameraState) return 'offline';
    if (this._targetIp === targetIp && this._callActive) return 'current-call';
    return 'online';
  }

  _callService(service, data = {}) {
    if (!this._hass) return;
    this._hass.callService('uppercoast_doorlock', service, data);
  }

  /* =============== Call Actions =============== */

  _answerCall() {
    this._callAnswered = true;
    this._callService('answer', { target_ip: this._targetIp });
    this._startAudio(this._targetIp);
  }

  _hangupCall() {
    this._callService('hangup', { target_ip: this._targetIp });
    this._callAnswered = false;
    this._stopAudio();
    this._addToHistory({
      type: 'incoming',
      name: this._displayName || '未知',
      number: '',
      time: new Date().toLocaleString('zh-CN'),
    });
    this._showCallPopup = false;
  }

  _unlockDoor() {
    if (!this._callActive) return;
    this._callService('unlock', { target_ip: this._targetIp });
  }

  _dismissCallPopup() {
    this._showCallPopup = false;
    this._callPopupDismissed = true;
    this._callMinimized = false;
  }

  _expandCallPopup() {
    this._callMinimized = false;
  }

  /* =============== Monitor Actions =============== */

  _openMonitorSelector() {
    this._showMonitorSelector = true;
    this._showMonitorVideo = false;
    this._showCallPopup = false;
    this._showIntercomPopup = false;
  }

  _startMonitor(targetIp) {
    this._monitorTargetIp = targetIp;
    this._showMonitorSelector = false;
    this._showMonitorVideo = true;
    this._callService('monitor_start', { target_ip: targetIp });
    this._startAudio(targetIp);
  }

  _stopMonitor() {
    this._stopAudio();
    if (this._monitorTargetIp) {
      this._callService('monitor_stop', { target_ip: this._monitorTargetIp });
    }
    this._showMonitorVideo = false;
    this._showMonitorSelector = true;
    this._monitorTargetIp = '';
  }

  /* =============== Dial Actions =============== */

  _dial(key) {
    if (this._dialInput.length >= 4) return;
    this._dialInput += key;
  }

  _dialBackspace() {
    this._dialInput = this._dialInput.slice(0, -1);
  }

  _dialClear() {
    this._dialInput = '';
  }

  _makeCall() {
    const number = this._dialInput.trim();
    if (!number) return;

    // TODO: 需要 Addon 提供 /api/dial 端点用于呼叫其他房号
    // this._callService('dial', { number: number });

    this._addToHistory({
      type: 'outgoing',
      name: `房号 ${number}`,
      number: number,
      time: new Date().toLocaleString('zh-CN'),
    });

    this._dialInput = '';
  }

  _callPropertyCenter() {
    // TODO: 需要 Addon 提供物业中心机呼叫端点
    // this._callService('dial', { target: 'property_center' });

    this._addToHistory({
      type: 'outgoing',
      name: '物业中心',
      number: '物业中心',
      time: new Date().toLocaleString('zh-CN'),
    });
  }

  _addToHistory(entry) {
    if (!this._callHistory) this._callHistory = [];
    this._callHistory = [entry, ...this._callHistory].slice(0, 50);
  }

  /* =============== Render =============== */

  render() {
    const buildingName = this._buildingName || '虚拟门禁';

    if (this._entityMissing) {
      return html`
        <div class="card">
          ${this._renderHeader(buildingName)}
          <div class="entity-missing">
            <div class="entity-missing-title">Integration 未就绪</div>
            <div class="entity-missing-desc">
              未找到实体 <code>binary_sensor.vds_call_status</code>
            </div>
            <div class="entity-missing-steps">
              <div>1. 确认 Addon 已启动且日志显示「已加载门口机」</div>
              <div>2. 在 <b>设置 → 设备与服务</b> 中添加「虚拟门禁系统」Integration</div>
              <div>3. Host 必须填 <b>HA 主机的实际 IP</b>（不能填 localhost）</div>
              <div>4. 配置完成后重载 Integration 或重启 HA</div>
            </div>
          </div>
        </div>
      `;
    }

    return html`
      <div class="card" style=${this._themeStyleVars()}>
        ${this._renderHeader(buildingName)}
        ${this._renderMainButtons()}
        ${this._renderFooter()}
      </div>
      ${this._showIntercomPopup ? this._renderIntercomPopup() : ''}
      ${this._showMonitorSelector ? this._renderMonitorSelector() : ''}
      ${this._showMonitorVideo ? this._renderMonitorVideoPopup() : ''}
      ${this._showCallPopup ? this._renderCallPopup() : ''}
    `;
  }

  _renderHeader(buildingName) {
    const isConnected = this._connectionStatus !== 'disconnected';
    const statusText = this._callActive
      ? (this._callAnswered ? '通话中' : '呼叫中')
      : (isConnected ? '在线' : '离线');
    const statusClass = this._callActive
      ? (this._callAnswered ? 'answered' : 'active')
      : (isConnected ? 'online' : 'offline');

    return html`
      <div class="card-header">
        <div class="card-title">
          <div class="card-title-icon">
            ${ICON_URL ? html`<img src="${ICON_URL}" alt="" @error=${(e) => { e.target.style.display='none'; }}>` : ''}
            <span>门禁</span>
          </div>
          <div>
            <div class="card-title-text">虚拟门禁</div>
            <div class="card-title-sub">${buildingName}</div>
          </div>
        </div>
        <div class="status-badge ${statusClass}">
          <div class="status-dot"></div>
          ${statusText}
        </div>
      </div>
    `;
  }

  _renderMainButtons() {
    if (this._callActive) {
      return html`
        <div class="main-buttons">
          <button class="main-btn unlock" @click=${this._unlockDoor}>
            <span class="main-btn-icon"><ha-icon icon="mdi:lock-open-outline"></ha-icon></span>
            <span class="main-btn-copy">
              <span class="main-btn-label">开锁</span>
              <span class="main-btn-sub">打开当前门口机</span>
            </span>
          </button>
          <button class="main-btn hangup" @click=${this._hangupCall}>
            <span class="main-btn-icon"><ha-icon icon="mdi:phone-hangup"></ha-icon></span>
            <span class="main-btn-copy">
              <span class="main-btn-label">挂断</span>
              <span class="main-btn-sub">${this._callAnswered ? '结束通话' : '拒绝呼叫'}</span>
            </span>
          </button>
        </div>
      `;
    }

    return html`
      <div class="main-buttons">
        <button class="main-btn" @click=${() => { this._showIntercomPopup = true; }}>
          <span class="main-btn-icon"><ha-icon icon=${this._configValue('intercom_icon', 'mdi:phone-in-talk-outline')}></ha-icon></span>
          <span class="main-btn-copy">
            <span class="main-btn-label">${this._configValue('intercom_name', '对讲')}</span>
            <span class="main-btn-sub">${this._configValue('intercom_subtitle', '拨号与通话')}</span>
          </span>
        </button>
        <button class="main-btn monitor" @click=${this._openMonitorSelector}>
          <span class="main-btn-icon"><ha-icon icon=${this._configValue('monitor_icon', 'mdi:cctv')}></ha-icon></span>
          <span class="main-btn-copy">
            <span class="main-btn-label">${this._configValue('monitor_name', '监控')}</span>
            <span class="main-btn-sub">${this._configValue('monitor_subtitle', '查看门口机')}</span>
          </span>
        </button>
      </div>
    `;
  }

  _renderFooter() {
    const count = this._deviceCount || (Array.isArray(this._devices) ? this._devices.length : 0);
    const activeText = this._callActive ? (this._displayName || '呼叫中') : '无活动呼叫';
    const connectionText = this._connectionStatus === 'disconnected' ? '后端未连接' : '后端已连接';

    return html`
      <div class="card-footer">
        <span>门口机 <strong>${count ? `${count} 台` : '—'}</strong></span>
        <span>${connectionText} · ${activeText}</span>
      </div>
    `;
  }

  /* =============== Intercom Popup =============== */

  _renderIntercomPopup() {
    const recentCalls = (this._callHistory || []).slice(0, 5);
    const typeMap = {
      incoming: '呼入',
      outgoing: '呼出',
      missed: '未接',
    };

    return html`
      <div class="popup-overlay" style=${this._themeStyleVars()} @click=${(e) => { if (e.target === e.currentTarget) this._showIntercomPopup = false; }}>
        <div class="popup intercom-popup">
          <div class="popup-header intercom">
            <div class="popup-header-info">
              <div class="popup-calling-icon intercom">
                <ha-icon icon=${this._configValue('intercom_icon', 'mdi:phone-in-talk-outline')}></ha-icon>
              </div>
              <div>
                <div class="popup-device-name">${this._configValue('intercom_name', '对讲')}</div>
                <div class="popup-device-location">${this._buildingName || '虚拟门禁'}</div>
              </div>
            </div>
            <button class="popup-close" @click=${() => this._showIntercomPopup = false}>×</button>
          </div>

          <div class="page-content">
            <div class="dial-display">${this._dialInput || ' '}</div>
            <div class="intercom-dial-pad">
              ${['1','2','3','4','5','6','7','8','9'].map(key => html`
                <button class="intercom-dial-key" @click=${() => this._dial(key)}>${key}</button>
              `)}
              <button class="intercom-dial-key property-center" @click=${this._callPropertyCenter} title="物业中心机">物业</button>
              <button class="intercom-dial-key" @click=${() => this._dial('0')}>0</button>
              <button class="intercom-dial-key backspace" @click=${this._dialBackspace}>删除</button>
            </div>
            <div class="dial-actions">
              <button class="dial-call-btn" @click=${this._makeCall}>呼叫</button>
            </div>

            <button class="history-toggle" @click=${() => this._showCallHistory = !this._showCallHistory}>
              <span>${this._showCallHistory ? '▾' : '▸'}</span>
              ${this._showCallHistory ? '隐藏通话记录' : '显示通话记录'}
            </button>

            ${this._showCallHistory && recentCalls.length > 0 ? html`
              <div class="recent-calls">
                <div class="recent-calls-title">最近通话</div>
                ${recentCalls.map((call) => {
                  const cls = call.type || 'incoming';
                  const canRedial = call.number && call.number !== '物业中心';
                  return html`
                    <div class="call-item" @click=${() => {
                      if (canRedial) this._dialInput = call.number;
                    }}>
                      <div class="call-item-indicator ${cls}"></div>
                      <div class="call-item-info">
                        <div class="call-item-name">${call.name}</div>
                        <div class="call-item-time">${typeMap[call.type] || '呼入'} · ${call.time}</div>
                      </div>
                      ${canRedial ? html`
                        <button class="call-item-redial" @click=${(e) => {
                          e.stopPropagation();
                          this._dialInput = call.number;
                          this._makeCall();
                        }}>重拨</button>
                      ` : ''}
                    </div>
                  `;
                })}
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  /* =============== Monitor Selector =============== */

  _renderMonitorSelector() {
    const doors = this._getDoors();

    return html`
      <div class="popup-overlay" style=${this._themeStyleVars()} @click=${(e) => { if (e.target === e.currentTarget) this._showMonitorSelector = false; }}>
        <div class="popup" style="max-width:520px;">
          <div class="monitor-header">
            <div class="monitor-header-info">
              <div class="monitor-icon">监控</div>
              <div>
                <div class="monitor-title">选择监控号机</div>
                <div class="monitor-subtitle">${this._buildingName || '虚拟门禁'}</div>
              </div>
            </div>
            <button class="popup-close" @click=${() => this._showMonitorSelector = false}>×</button>
          </div>

          ${!doors.length ? html`
            <div class="empty-state">
              <div class="empty-state-title">暂无门口机数据</div>
              <div style="font-size:11px;margin-top:8px;line-height:1.6;">
                1. 确认 Addon 已启动<br/>
                2. 检查 Integration 配置的 host/port 是否正确<br/>
                3. 在浏览器 F12 → Console 查看调试信息
              </div>
            </div>
          ` : html`
            <div class="door-grid">
              ${doors.map((door) => {
                const status = this._getDoorStatus(door.target_ip);
                const isCurrentCall = status === 'current-call';
                const displayName = door.display_name || door.name || '';
                return html`
                  <div
                    class="door-btn ${status === 'offline' ? 'offline' : ''} ${isCurrentCall ? 'current-call' : ''}"
                    @click=${() => { if (status !== 'offline') this._startMonitor(door.target_ip); }}
                  >
                    <div class="door-btn-floor-strip ${this._getFloorColor(door.floor_label)}"></div>
                    <div class="door-btn-num">${displayName}</div>
                    <div class="door-btn-floor">${door.floor_label || ''}</div>
                  </div>
                `;
              })}
            </div>
          `}
        </div>
      </div>
    `;
  }



  /* =============== Call Popup =============== */

  _renderCallPopup() {
    const callActions = this._callAnswered
      ? html`
        <div class="popup-actions two-btn">
          <button class="action-btn unlock" @click=${this._unlockDoor}>
            解锁
          </button>
          <button class="action-btn hangup" @click=${this._hangupCall}>
            挂断
          </button>
        </div>`
      : html`
        <div class="popup-actions three-btn">
          <button class="action-btn answer" @click=${this._answerCall}>
            接听
          </button>
          <button class="action-btn unlock" @click=${this._unlockDoor}>
            解锁
          </button>
        <button class="action-btn hangup" @click=${this._hangupCall}>
            挂断
          </button>
        </div>`;

    const headerClass = this._callAnswered ? 'answered' : '';
    const iconClass = this._callAnswered ? 'answered' : '';
    const labelClass = this._callAnswered ? 'answered' : '';
    const labelText = this._callAnswered ? '通话中' : '呼入中';

    // 小窗模式（右下角画中画）
    if (this._callMinimized) {
    return html`
        <div class="call-pip" style=${this._themeStyleVars()}>
          <div class="call-pip-header">
            <span class="call-pip-badge ${iconClass}">${labelText}</span>
            <span class="call-pip-name">${this._displayName}</span>
            <button class="call-pip-close" @click=${(e) => { e.stopPropagation(); this._dismissCallPopup(); }}>×</button>
          </div>
          <div class="call-pip-video" @click=${this._expandCallPopup} title="点击放大">
            <img class="realtime-video" src="${this._cameraUrl || ''}" alt="门禁视频" />
            <div class="call-pip-placeholder" style="${this._cameraUrl ? 'display:none' : ''}">加载中...</div>
          </div>
          <div class="call-pip-actions">
            <button class="action-btn unlock" @click=${(e) => { e.stopPropagation(); this._unlockDoor(); }}>
              解锁
            </button>
            ${this._callAnswered
              ? html`
                <button class="action-btn hangup" @click=${(e) => { e.stopPropagation(); this._hangupCall(); }}>
                  挂断
                </button>`
              : html`
                <button class="action-btn answer" @click=${(e) => { e.stopPropagation(); this._answerCall(); }}>
                  接听
                </button>`}
          </div>
        </div>
      `;
    }

    // 全屏弹窗模式
    return html`
      <div class="popup-overlay" style=${this._themeStyleVars()} @click=${(e) => { if (e.target === e.currentTarget) this._dismissCallPopup(); }}>
        <div class="popup call-popup">
          <div class="popup-header ${headerClass}">
            <div class="popup-header-info">
              <div class="popup-calling-icon ${iconClass}">${this._callAnswered ? '通话' : '呼入'}</div>
              <div>
                <div class="popup-calling-label ${labelClass}">${labelText}</div>
                <div class="popup-device-name">${this._displayName}</div>
                <div class="popup-device-location">${this._floorLabel || ''}</div>
              </div>
            </div>
            <button class="popup-close" @click=${this._dismissCallPopup}>×</button>
          </div>

          <div class="video-frame">
            <img class="realtime-video" src="${this._cameraUrl || ''}" alt="门禁视频" />
            <div class="video-overlay" style="${this._cameraUrl ? 'display:none' : ''}">
              <div class="video-spinner"></div>
              正在加载视频...
            </div>
          </div>

          ${callActions}
        </div>
      </div>
    `;
  }

  /* =============== Monitor Video Popup =============== */

  _renderMonitorVideoPopup() {
    const door = this._getDoors().find(d => d.target_ip === this._monitorTargetIp) || {};
    const displayName = door.display_name || door.name || '监控中';

    return html`
      <div class="monitor-popup" style=${this._themeStyleVars()} @click=${(e) => { if (e.target === e.currentTarget) this._stopMonitor(); }}>
        <div class="monitor-popup-content">
          <div class="monitor-header">
            <div class="monitor-header-info">
              <div class="monitor-icon">监控</div>
              <div>
                <div class="monitor-title">${displayName}</div>
                <div class="monitor-subtitle">${door.floor_label || ''} · ${door.position_detail || ''}</div>
              </div>
            </div>
            <button class="popup-close" @click=${this._stopMonitor}>×</button>
          </div>

          <div class="video-frame">
            <img class="realtime-video" src="${this._cameraUrl || ''}" alt="监控画面" />
            <div class="video-overlay" style="${this._cameraUrl ? 'display:none' : ''}">
              <div class="video-spinner"></div>
              正在加载视频...
            </div>
          </div>

          <div class="monitor-actions">
            <button class="action-btn stop" @click=${this._stopMonitor}>
              停止监控
            </button>
          </div>
        </div>
      </div>
    `;
  }
}

class DoorlockCardEditor extends LitElement {
  static get properties() {
    return {
      hass: { type: Object },
      _config: { type: Object, state: true },
    };
  }

  static get styles() {
    return css`
      .editor {
        display: grid;
        gap: 16px;
      }
      .field {
        display: grid;
        gap: 6px;
      }
      label {
        color: var(--primary-text-color);
        font-size: 14px;
        font-weight: 500;
      }
      .hint {
        color: var(--secondary-text-color);
        font-size: 12px;
        line-height: 1.45;
      }
      ha-entity-picker,
      input {
        width: 100%;
      }
      input {
        box-sizing: border-box;
        min-height: 40px;
        padding: 8px 12px;
        border-radius: 4px;
        border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.24));
        background: var(--mdc-text-field-fill-color, var(--card-background-color, transparent));
        color: var(--primary-text-color);
        font: inherit;
        outline: none;
      }
      input:focus {
        border-color: var(--primary-color);
        box-shadow: 0 0 0 1px var(--primary-color);
      }
    `;
  }

  setConfig(config) {
    this._config = {
      type: 'custom:doorlock-card',
      entity: 'binary_sensor.vds_call_status',
      camera_entity: 'camera.vds_video',
      intercom_icon: 'mdi:phone-in-talk-outline',
      intercom_name: '对讲',
      intercom_subtitle: '拨号与通话',
      monitor_icon: 'mdi:cctv',
      monitor_name: '监控',
      monitor_subtitle: '查看门口机',
      card_opacity: 0.88,
      popup_opacity: 0.96,
      control_opacity: 0.07,
      ...(config || {}),
    };
  }

  render() {
    if (!this._config || !this.hass) return html``;

    return html`
      <div class="editor">
        <div class="field">
          <label>门禁呼叫状态实体</label>
          <ha-entity-picker
            .hass=${this.hass}
            .value=${this._config.entity || ''}
            .includeDomains=${['binary_sensor']}
            allow-custom-entity
            @value-changed=${(ev) => this._valueChanged('entity', ev.detail.value)}
          ></ha-entity-picker>
          <div class="hint">默认是 binary_sensor.vds_call_status，卡片会从它读取呼叫状态、楼栋、门口机列表和当前呼叫号机。</div>
        </div>

        <div class="field">
          <label>门禁视频摄像头实体</label>
          <ha-entity-picker
            .hass=${this.hass}
            .value=${this._config.camera_entity || ''}
            .includeDomains=${['camera']}
            allow-custom-entity
            @value-changed=${(ev) => this._valueChanged('camera_entity', ev.detail.value)}
          ></ha-entity-picker>
          <div class="hint">默认是 camera.vds_video，用于呼叫弹窗、PiP 小窗和主动监控画面。</div>
        </div>

        <div class="field">
          <label>对讲图标</label>
          <input
            value=${this._config.intercom_icon || 'mdi:phone-in-talk-outline'}
            @input=${(ev) => this._valueChanged('intercom_icon', ev.target.value)}
          />
          <div class="hint">填写 Material Design Icons 名称，例如 mdi:phone-in-talk-outline。</div>
        </div>

        <div class="field">
          <label>对讲名称</label>
          <input
            value=${this._config.intercom_name || ''}
            @input=${(ev) => this._valueChanged('intercom_name', ev.target.value)}
          />
        </div>

        <div class="field">
          <label>对讲副标题</label>
          <input
            value=${this._config.intercom_subtitle || ''}
            @input=${(ev) => this._valueChanged('intercom_subtitle', ev.target.value)}
          />
        </div>

        <div class="field">
          <label>监控图标</label>
          <input
            value=${this._config.monitor_icon || 'mdi:cctv'}
            @input=${(ev) => this._valueChanged('monitor_icon', ev.target.value)}
          />
          <div class="hint">填写 Material Design Icons 名称，例如 mdi:cctv。</div>
        </div>

        <div class="field">
          <label>监控名称</label>
          <input
            value=${this._config.monitor_name || ''}
            @input=${(ev) => this._valueChanged('monitor_name', ev.target.value)}
          />
        </div>

        <div class="field">
          <label>监控副标题</label>
          <input
            value=${this._config.monitor_subtitle || ''}
            @input=${(ev) => this._valueChanged('monitor_subtitle', ev.target.value)}
          />
        </div>

        <div class="field">
          <label>主卡片透明度</label>
          <input
            type="number"
            min="0.35"
            max="1"
            step="0.01"
            value=${String(this._config.card_opacity ?? 0.88)}
            @input=${(ev) => this._numberChanged('card_opacity', ev.target.value)}
          />
          <div class="hint">范围 0.35 - 1，数值越小越透明。</div>
        </div>

        <div class="field">
          <label>弹窗透明度</label>
          <input
            type="number"
            min="0.35"
            max="1"
            step="0.01"
            value=${String(this._config.popup_opacity ?? 0.96)}
            @input=${(ev) => this._numberChanged('popup_opacity', ev.target.value)}
          />
        </div>

        <div class="field">
          <label>按钮底色透明度</label>
          <input
            type="number"
            min="0.02"
            max="0.28"
            step="0.01"
            value=${String(this._config.control_opacity ?? 0.07)}
            @input=${(ev) => this._numberChanged('control_opacity', ev.target.value)}
          />
        </div>
      </div>
    `;
  }

  _numberChanged(key, rawValue) {
    const value = Number(rawValue);
    if (!Number.isFinite(value)) return;
    this._valueChanged(key, value);
  }

  _valueChanged(key, value) {
    const config = { ...(this._config || {}) };
    if (value === undefined || value === null) {
      delete config[key];
    } else {
      config[key] = value;
    }
    this._config = config;
    this.dispatchEvent(new CustomEvent('config-changed', {
      detail: { config },
      bubbles: true,
      composed: true,
    }));
  }
}

if (!customElements.get('doorlock-card')) {
  customElements.define('doorlock-card', DoorlockCard);
}

if (!customElements.get('doorlock-card-editor')) {
  customElements.define('doorlock-card-editor', DoorlockCardEditor);
}
