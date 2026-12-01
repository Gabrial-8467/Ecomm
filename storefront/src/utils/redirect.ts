/**
 * Normalizes a post-auth redirect target to a safe internal path.
 */
export const getSafeRedirect = (redirectParam: string | null): string => {
  if (!redirectParam) return '/';
  if (redirectParam.startsWith('/') && !redirectParam.startsWith('//')) {
    return redirectParam;
  }
  return '/';
};
