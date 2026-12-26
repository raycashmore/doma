import { ExternalLink, RefreshCw, Unplug } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { createNotificationClient } from '../notificationClient';
import type { LinkStatus, PairingLink } from '../notificationClient';

type PendingAction = 'create' | 'status' | 'unlink';

const NOT_LINKED: LinkStatus = { linked: false, pairingEnabled: true };

function formatExpiry(expiresAt: number) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(expiresAt));
}

/** `getToken` must be stable: a new one reloads the settings. */
export function TelegramSettings({ getToken }: { getToken: () => Promise<string | null> }) {
  const client = useMemo(() => createNotificationClient({ getToken }), [getToken]);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>('status');
  const [linkStatus, setLinkStatus] = useState<LinkStatus | null>(null);
  const [pairingLink, setPairingLink] = useState<PairingLink | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const status = await client.fetchLinkStatus();
      setLinkStatus(status);
      if (status.linked || !status.pairingEnabled) setPairingLink(null);
    } catch (caught) {
      setLinkStatus(null);
      setPairingLink(null);
      setError(caught instanceof Error ? caught.message : 'Could not load notification settings.');
    } finally {
      setPendingAction(null);
    }
  }, [client]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  function refreshStatus() {
    setPendingAction('status');
    setError(null);
    void loadStatus();
  }

  async function createPairingLink() {
    setPendingAction('create');
    setError(null);
    try {
      setPairingLink(await client.createPairingLink());
      setLinkStatus(NOT_LINKED);
    } catch (caught) {
      setPairingLink(null);
      setError(caught instanceof Error ? caught.message : 'Could not create a Telegram pairing link.');
    } finally {
      setPendingAction(null);
    }
  }

  async function unlink() {
    setPendingAction('unlink');
    setError(null);
    try {
      await client.unlinkTelegram();
      setPairingLink(null);
      setLinkStatus(NOT_LINKED);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not disconnect Telegram.');
    } finally {
      setPendingAction(null);
    }
  }

  const busy = pendingAction !== null;
  const unavailable = linkStatus?.pairingEnabled === false;

  function statusLabel() {
    if (pendingAction === 'status') return 'Loading settings';
    if (unavailable) return 'Unavailable outside production';
    if (linkStatus?.linked) return 'Connected';
    if (pairingLink) return 'Ready to pair';
    return error ? 'Pairing unavailable' : 'Not connected';
  }

  const errorMessage = error ? (
    <p role="alert" className="home-error-text">
      {error}
    </p>
  ) : null;

  function details() {
    if (pendingAction === 'status' && !linkStatus) {
      return <div className="home-settings-card home-muted">Loading Telegram settings…</div>;
    }
    if (unavailable) {
      return (
        <div className="home-settings-card home-muted">
          Telegram pairing and unlinking are disabled outside the production Doma app.
        </div>
      );
    }
    if (linkStatus?.linked) {
      return (
        <div className="home-settings-card home-settings-row">
          <div className="home-settings-icon">
            <Unplug size={28} aria-hidden="true" />
          </div>
          <div className="home-settings-copy">
            <h3>Telegram connected</h3>
            <p>Notifications will be delivered to the linked private Telegram chat.</p>
            {linkStatus.displayLabel ? <p>{`Linked account: @${linkStatus.displayLabel}`}</p> : null}
            {errorMessage}
            <div className="home-button-row">
              <button className="home-secondary-button" type="button" disabled={busy} onClick={refreshStatus}>
                <RefreshCw size={16} aria-hidden="true" /> Refresh status
              </button>
              <button className="home-primary-button" type="button" disabled={busy} onClick={() => void unlink()}>
                <Unplug size={16} aria-hidden="true" />
                {pendingAction === 'unlink' ? 'Disconnecting' : 'Disconnect Telegram'}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="home-settings-card home-settings-row">
        <div className="home-qr-frame">
          {pairingLink ? (
            <QRCodeSVG value={pairingLink.deepLink} size={176} level="M" />
          ) : (
            <span>No pairing code yet</span>
          )}
        </div>
        <div className="home-settings-copy">
          <h3>Telegram</h3>
          <p>Scan the code with your phone, or open Telegram on this device. Pairing links expire shortly.</p>
          {pairingLink ? <p>{`Expires around ${formatExpiry(pairingLink.expiresAt)}.`}</p> : null}
          {errorMessage}
          <div className="home-button-row">
            <button
              className="home-primary-button"
              type="button"
              disabled={busy}
              onClick={() => void createPairingLink()}
            >
              <RefreshCw size={16} aria-hidden="true" />
              {pendingAction === 'create' ? 'Creating' : pairingLink ? 'Refresh code' : 'Create code'}
            </button>
            <button className="home-secondary-button" type="button" disabled={busy} onClick={refreshStatus}>
              Refresh status
            </button>
            {pairingLink ? (
              <a className="home-secondary-button" href={pairingLink.deepLink} target="_blank" rel="noreferrer">
                <ExternalLink size={16} aria-hidden="true" /> Open Telegram
              </a>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="home-settings-panel" aria-busy={busy}>
      <header className="home-settings-heading">
        <p className="home-eyebrow">{statusLabel()}</p>
        <h2>Notification settings</h2>
        <p>Connect Telegram to receive household notifications selected by Doma’s delivery policies.</p>
      </header>
      {details()}
    </section>
  );
}
