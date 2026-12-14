// Test entry only: never imported by an application route or the public UI barrel.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import "../../styles/globals.css";
import { Accordion, Badge, Button, Checkbox, Dialog, EmptyState, InlineError, InputField, Popover, SelectField, Sheet, Skeleton, TableRegion, TagsInput, TextareaField, Toggle } from "./index";

function Showcase() {
  const [dialog, setDialog] = useState(false); const [sheet, setSheet] = useState(false);
  const [tags, setTags] = useState<string[]>(["Python"]); const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(0); const [enabled, setEnabled] = useState(false); const [drop, setDrop] = useState("");
  return <main className="shell-container" style={{ paddingBlock: "2rem", maxWidth: "48rem" }}>
    <h1>Test-only primitive showcase</h1><p>Browser fixtures for local controls. No backend requests.</p>
    <Button onClick={() => setDialog(true)}>Open example dialog</Button>{" "}<Button onClick={() => setSheet(true)}>Open example sheet</Button>
    <Dialog open={dialog} onOpenChange={setDialog} title="Example dialog" description="Keyboard and cleanup test">
      <InputField label="Dialog note" /><Button onClick={() => setDialog(false)}>Confirm example</Button>
      <form method="dialog"><Button type="submit">Native form close</Button></form>
      {Array.from({ length: 24 }, (_, index) => <p key={index}>Long dialog content {index + 1}. Scrolling must preserve the open dialog.</p>)}
      <Button onClick={() => setDialog(false)}>Close at end</Button>
    </Dialog>
    <Sheet open={sheet} onOpenChange={setSheet} title="Example sheet" description="Natural scrolling and file drop test">
      <div className="ui-empty" data-testid="file-drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); setDrop(`${event.dataTransfer.files.length} synthetic file received`); }}>Drop a synthetic file here. Nothing is uploaded.</div>
      <p role="status">{drop}</p><InputField label="Sheet note" />
      {Array.from({ length: 24 }, (_, index) => <p key={index}>Long sheet content {index + 1}. There is no drag-to-dismiss handler.</p>)}
      <Button onClick={() => setSheet(false)}>Close sheet at end</Button>
    </Sheet>
    <InputField label="Example name" description="A descriptive hint." error="Example validation message." required />
    <TextareaField label="Example notes" description="Plain text only." />
    <SelectField label="Example choice" description="Use the native keyboard controls."><option value="one">One</option><option value="two">Two</option></SelectField>
    <Checkbox label="Example consent" /><Toggle label="Example setting" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
    <TagsInput label="Example skills" values={tags} onValuesChange={setTags} />
    <Button pending={pending} pendingLabel="Saving example…" onClick={() => setSaved(saved + 1)}>Save example</Button>{" "}
    <Button onClick={() => setPending(!pending)}>Toggle pending</Button>{" "}<Button disabled>Disabled example</Button>
    <p>Saved example count: {saved}</p><p role="status">{pending ? "Saving example…" : ""}</p>
    <Badge tone="success">Example ready</Badge>{" "}<Badge tone="warning">Example warning</Badge>
    <Accordion title="Example details"><p>Native disclosure content.</p><Button>Detail action</Button></Accordion>
    <Popover label="Example options"><InputField label="Popover note" /><Button>Popover action</Button></Popover>
    <Button>After popover</Button>
    <Skeleton label="Loading example content" /><InlineError>Example error feedback.</InlineError>
    <EmptyState title="No examples selected" action={<Button onClick={() => setTags([])}>Clear example tags</Button>}><p>Select an example to continue.</p></EmptyState>
    <TableRegion label="Example data"><table><caption>Wide example table</caption><thead><tr><th scope="col">Field</th><th scope="col">Value</th><th scope="col">Notes</th></tr></thead><tbody><tr><th scope="row">Sample</th><td>Illustrative</td><td>Not measured evidence</td></tr></tbody></table></TableRegion>
  </main>;
}
const target = document.getElementById("primitive-test-root");
if (!target) throw new Error("The private test harness must provide a mount point.");
const root = createRoot(target);
root.render(<Showcase />);
window.addEventListener("f04-test-unmount", () => root.unmount(), { once: true });
