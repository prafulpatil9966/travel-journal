import { JournalEntryEditor } from "@/components/journal-entry-editor";

export default async function JournalEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JournalEntryEditor entryId={id} />;
}
