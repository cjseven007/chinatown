"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ClipboardPaste, Search, X } from "lucide-react";
import { toast } from "sonner";
import { parseLinkInput } from "@/lib/room-link";
import { cn } from "@/lib/utils";
import { IconButton } from "@/components/ui/button";

/**
 * Material 3 search bar: paste an invite link (or room code) and jump to the room.
 * `segment` = the URL path before the room id ("room" for gift exchange, "split/r" for budget split).
 */
export function RoomSearch({ segment = "room" }: { segment?: string }) {
  const parseRoomInput = (raw: string) => parseLinkInput(raw, segment);
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function open(raw = value) {
    const id = parseRoomInput(raw);
    if (!id) {
      setError(`That doesn't look like an invite link. It should contain /${segment}/…`);
      return;
    }
    setError(null);
    router.push(`/${segment}/${id}`);
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      setValue(text);
      if (parseRoomInput(text)) open(text);
      else setError("The clipboard doesn't contain an invite link.");
    } catch {
      // Firefox / denied permission: fall back to manual paste.
      toast("Couldn't read the clipboard. Paste the link with Ctrl+V or long-press instead.");
    }
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        open();
      }}
      className="flex w-full flex-col gap-1"
    >
      <div
        className={cn(
          "flex h-14 items-center gap-1 rounded-full bg-surface-container-high pl-4 pr-1 transition-shadow focus-within:shadow-elevation-1",
          error && "outline-2 outline-error",
        )}
      >
        <Search className="size-6 shrink-0 text-on-surface-variant" aria-hidden />
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          placeholder="Paste an invite link"
          aria-label="Invite link or room code"
          aria-invalid={!!error}
          aria-describedby={error ? "room-search-error" : undefined}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          className="h-full min-w-0 flex-1 bg-transparent px-2 body-large text-on-surface outline-none placeholder:text-on-surface-variant focus-visible:outline-none"
        />
        {value ? (
          <>
            <IconButton aria-label="Clear" onClick={() => (setValue(""), setError(null))}>
              <X />
            </IconButton>
            <IconButton aria-label="Open room" variant="filled" type="submit">
              <ArrowRight />
            </IconButton>
          </>
        ) : (
          <IconButton aria-label="Paste from clipboard" title="Paste from clipboard" onClick={pasteFromClipboard}>
            <ClipboardPaste />
          </IconButton>
        )}
      </div>
      {error && (
        <p id="room-search-error" role="alert" className="px-4 body-small text-error">
          {error}
        </p>
      )}
    </form>
  );
}
