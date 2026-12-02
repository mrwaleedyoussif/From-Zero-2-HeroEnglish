import "server-only";
import { unstable_cache } from "next/cache";
import { getStorage } from "./index";
import { DRIVE_ROOT } from "./layout";
import { StorageNotConnectedError } from "./types";

/** ok = Drive answers; refused = Google no longer accepts the connection (it must be made again). */
export type DriveHealth = "ok" | "notConnected" | "refused";

/** One small question to Drive, asked now. Trouble that may pass (a timeout) counts as ok. */
export async function checkDrive(): Promise<DriveHealth> {
  try {
    await (await getStorage()).findChild("root", DRIVE_ROOT, "folder");
    return "ok";
  } catch (e) {
    if (e instanceof StorageNotConnectedError) return "notConnected";
    const said = `${e instanceof Error ? e.message : e} ${
      e instanceof Error && e.cause instanceof Error ? e.cause.message : ""
    }`;
    // Google's words for a connection it has ended or will not honour.
    return /invalid_grant|invalid_client|unauthorized_client|invalid credentials/i.test(said)
      ? "refused"
      : "ok";
  }
}

export const DRIVE_HEALTH_TAG = "drive-health";

/** The same answer, kept for ten minutes so pages do not ask Drive on every visit. */
export const driveHealth = unstable_cache(checkDrive, [DRIVE_HEALTH_TAG], {
  revalidate: 600,
  tags: [DRIVE_HEALTH_TAG],
});
