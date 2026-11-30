/** True on a `pnpm convex` backend, which serves itself from this machine. */
export function isLocalDeployment() {
  return /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(process.env.CONVEX_CLOUD_URL ?? '');
}
