import { useRef } from "react";
import { FolderOpen, Trash2, Upload, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Analysis } from "@/lib/analysis/types";
import { percent } from "./sentiment-ui";

interface Props {
  items: Analysis[] | null;
  error: string | null;
  onOpen: (a: Analysis) => void;
  onDelete: (a: Analysis) => void;
  onRestore: (file: File) => void;
}

export function SavedList({ items, error, onOpen, onDelete, onRestore }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <section className="panel p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Saved analyses</p>
          <h2 className="mt-1 text-xl font-semibold">On this device</h2>
        </div>
        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
          <Upload /> Restore from JSON
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onRestore(file);
            e.target.value = "";
          }}
        />
      </div>

      {error ? (
        <p className="mt-4 text-sm text-destructive">{error}</p>
      ) : items === null ? (
        <p className="mt-4 text-sm text-muted-foreground">Loading…</p>
      ) : items.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No saved analyses yet.</p>
      ) : (
        <ul className="mt-4 divide-y">
          {items.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{a.name}</p>
                <p className="text-xs text-muted-foreground">
                  {a.summary.total} reviews · {percent(a.summary.counts.positive, a.summary.total)} positive ·{" "}
                  {new Date(a.updatedAt).toLocaleDateString()}
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => onOpen(a)}>
                <FolderOpen /> Open
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="icon" variant="ghost" aria-label={`Delete ${a.name}`}>
                    <Trash2 />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete “{a.name}”?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This removes the saved analysis from this browser. Export a JSON backup first if you may need it later.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => onDelete(a)}>Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 flex gap-2 border-t pt-4 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Saved analyses live only in this browser on this device. They can be lost if you clear browsing
        data or use private browsing. Use “Export → JSON backup” to keep a copy.
      </p>
    </section>
  );
}
