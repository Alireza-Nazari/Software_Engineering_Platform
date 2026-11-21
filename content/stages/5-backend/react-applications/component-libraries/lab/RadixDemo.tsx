import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { SourceButton } from "./SourceButton";

export function RadixDemo() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState("No change");
  return (
    <section aria-label="Radix example">
      <h2>Radix Primitives</h2>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <SourceButton>Change plan</SourceButton>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="panel">
            <Dialog.Title>Use the team plan?</Dialog.Title>
            <Dialog.Description>
              This practice example changes only the message on this page.
            </Dialog.Description>
            <Dialog.Close asChild>
              <SourceButton>Cancel</SourceButton>
            </Dialog.Close>
            <SourceButton onClick={() => {
              setResult("Team plan selected");
              setOpen(false);
            }}>Confirm</SourceButton>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <p role="status">{result}</p>
    </section>
  );
}
