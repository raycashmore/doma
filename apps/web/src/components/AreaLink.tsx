import { Link } from '@tanstack/react-router';
import type { NavLinkProps } from '@repo/shell';

const AREAS_HERE = ['/budget', '/lists', '/meals', '/schedule'];

/** Navigation inside this app keeps the page. An area that has not moved here yet needs a full load. */
export function AreaLink({ href, ...props }: NavLinkProps) {
  if (!AREAS_HERE.includes(href)) return <a href={href} {...props} />;
  return <Link to={href} preload="intent" activeOptions={{ exact: true }} {...props} />;
}
