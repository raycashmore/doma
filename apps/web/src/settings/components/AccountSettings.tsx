import { SignOutButton } from '@/integrations/auth/SignOutButton';

export function AccountSettings() {
  return (
    <section className="home-settings-panel home-account-settings-panel" aria-labelledby="account-settings-heading">
      <div className="home-settings-card home-account-settings-card">
        <div className="home-settings-copy">
          <h2 id="account-settings-heading">Account</h2>
          <p>Sign out of Doma on this device.</p>
        </div>
        <SignOutButton className="home-secondary-button" />
      </div>
    </section>
  );
}
