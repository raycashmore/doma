import { Link } from '@tanstack/react-router';
import type { NavLinkProps } from '@repo/shell';

/** Moves between areas without reloading the page. */
export function AreaLink({ href, ...props }: NavLinkProps) {
  return <Link to={href} preload="intent" activeOptions={{ exact: true }} {...props} />;
}
