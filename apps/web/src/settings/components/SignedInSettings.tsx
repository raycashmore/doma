import { useAuth } from '@clerk/clerk-react';

import { AccountSettings } from './AccountSettings';
import { TelegramSettings } from './TelegramSettings';

export function SignedInSettings() {
  const { getToken } = useAuth();

  return (
    <>
      <TelegramSettings getToken={getToken} />
      <AccountSettings />
    </>
  );
}
