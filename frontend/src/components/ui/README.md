# F04 primitive usage

Import controls from `@/components/ui`; the barrel imports their shared CSS.
The root F03 theme supplies tokens and native-control styles. Do not import the
`primitives-showcase.test-support.tsx` entry from application code. Playwright
bundles that entry in memory and serves it only through a test-context route
interception. Production has no showcase route or activation switch.

```tsx
"use client";

import { useState } from "react";
import { Button, Dialog, InputField } from "@/components/ui";

export function Example() {
  const [open, setOpen] = useState(false);
  return <>
    <Button onClick={() => setOpen(true)}>Edit example</Button>
    <Dialog open={open} onOpenChange={setOpen} title="Edit example">
      <InputField label="Name" description="A short name." />
      <Button onClick={() => setOpen(false)}>Done</Button>
    </Dialog>
  </>;
}
```

- `Button` defaults to `type="button"`; set `type="submit"` explicitly for forms.
  `pending` disables interaction and uses `pendingLabel`. Native refs are supported.
- `InputField`, `TextareaField`, and `SelectField` associate their `label`,
  `description`, and `error`, preserve additional `aria-describedby` IDs, and expose
  native props/refs. `Checkbox` retains checkbox semantics; `Toggle` is a native
  checkbox with switch semantics, not a clickable decorative div.
- `TagsInput` is controlled through `values`/`onValuesChange`. Enter adds normalized,
  case-insensitive unique tags. Backspace with empty input first focuses the last
  removal button; Backspace/Delete on that button removes it. Composition events
  and key code 229 prevent accidental IME submission. Named removal buttons also
  work with touch and Enter/Space.
- `Dialog` and `Sheet` own native modal focus trapping, initial heading focus,
  Escape/Close requests, presence cleanup, return focus and reference-counted body
  scroll locks. Keep them mounted and drive `open`; let the component finish its
  exit. Native form-based close events also update controlled state. Forced owner
  unmount still releases the lock. An optional `returnFocusRef`
  selects a return target when the opener is not the correct destination; keep
  that target mounted and visible. Do not duplicate body-lock/focus effects in features.
- `Popover` is nonmodal and uses the native top layer. It handles opening focus,
  outside pointer, focus departure, Escape, explicit close and closing-state
  inertness. It does not lock body scroll or hijack wheel/touch gestures.
- `Accordion` is a native disclosure. `TableRegion` provides a labelled,
  keyboard-focusable horizontal scroll region; callers provide semantic table
  captions and headers. `Badge` is static, and `EmptyState` takes real optional
  actions supplied by the caller.
- `InlineError` uses alert semantics. `Skeleton` exposes one loading status and
  hides individual visual bars. Tags announce only add/remove/duplicate/selection
  outcomes. Features should expose a single meaningful request-status region,
  rather than announcing progress counters or every skeleton bar.

Motion durations/easing live in `src/lib/motion/presence.ts`. The presence hook
owns visual mounting only; business state and requests stay with the feature.
Exit timers are cancelled on reopen/unmount. Reduced-motion preference changes
are observed and cleanup still runs when animations are disabled. Closing dialogs
stay visible and modal until focus/scroll cleanup; closing popovers are inert.
There is no drag-to-dismiss behavior and no global drag/drop prevention.

Tests use native-dialog/popover doubles only in jsdom. Actual trapping, top-layer
behavior, touch scrolling and cleanup are verified separately in Chromium.
