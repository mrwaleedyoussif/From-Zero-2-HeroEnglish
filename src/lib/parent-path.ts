/** Addresses that are only folders: they have no page of their own, so "up" passes over them. */
const NO_PAGE = [
  /^\/student\/units$/,
  /^\/student\/map\/(tests|adaptive)$/,
  /^\/owner\/classes(\/[^/]+)?$/,
  /^\/placement\/result$/,
  /^\/(departments|reports)$/,
];

/** The page one level above this address; undefined at the top. */
export function parentOf(path: string) {
  let parts = path.split("/").filter(Boolean);
  if (parts.length < 2) return undefined;
  do parts = parts.slice(0, -1);
  while (parts.length && NO_PAGE.some((r) => r.test(`/${parts.join("/")}`)));
  return `/${parts.join("/")}`;
}
