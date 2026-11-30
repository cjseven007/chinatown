import { NextResponse } from "next/server";
import { hostCheck, requireUser, withErrors } from "@/lib/server";

/** Who am I? Used by the UI to show host-only things, and to explain why if not. */
export const GET = withErrors(async (req: Request) => {
  const user = await requireUser(req);
  const { isHost, reason } = hostCheck(user);
  return NextResponse.json(
    {
      uid: user.uid,
      email: user.email ?? null,
      isHost,
      reason: reason ?? null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
