import { Button, EmptyState, useDialog } from "hexium";
import { Page } from "../Page";

export function Home() {
  const dialog = useDialog();
  return (
    <Page title="Home" about="What this app shows first.">
      <EmptyState
        icon="inbox"
        title="Nothing here yet"
        actions={<Button variant="primary" icon="plus" onClick={() => void dialog.prompt("Name")}>New item</Button>}
      >
        Say what goes here and how to add the first one.
      </EmptyState>
    </Page>
  );
}
