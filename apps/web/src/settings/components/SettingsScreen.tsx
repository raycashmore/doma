import { SignedInSettings } from './SignedInSettings';

import { FIXTURE_MODE } from '@/config/runtime';

export function SettingsScreen() {
  return (
    <div className="home-page p-5 md:h-full md:overflow-y-auto">
      {FIXTURE_MODE ? (
        <section className="home-settings-panel">
          <header className="home-settings-heading">
            <p className="home-eyebrow">Sign-in is off</p>
            <h2>Notification settings</h2>
            <p>Start Doma with a Clerk publishable key to connect or manage Telegram.</p>
          </header>
          <div className="home-settings-card home-muted">Telegram pairing is off while you use sample data.</div>
        </section>
      ) : (
        <SignedInSettings />
      )}
    </div>
  );
}
