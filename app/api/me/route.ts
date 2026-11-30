import { NextResponse } from "next/server";
import { isHostAccount, requireUser, withErrors } from "@/lib/server";

/** Who am I? Used by the UI to show host-only things (creating rooms). */
export const GET = withErrors(async (req: Request) => {
  const user = await requireUser(req);
  return NextResponse.json({ uid: user.uid, isHost: isHostAccount(user) });
});
