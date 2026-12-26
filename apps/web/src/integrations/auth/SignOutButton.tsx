import { useClerk } from '@clerk/clerk-react';
import { LogOut } from 'lucide-react';

export function SignOutButton({ className }: { className: string }) {
  const clerk = useClerk();

  return (
    <button type="button" className={className} onClick={() => void clerk.signOut({ redirectUrl: '/' })}>
      <LogOut size={16} aria-hidden="true" /> Sign out
    </button>
  );
}
