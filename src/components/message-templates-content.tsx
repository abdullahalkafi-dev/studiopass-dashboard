"use client";

import { useState } from "react";
import { toast } from "sonner";
import { errorText } from "@/components/messages/parts";
import { TablePagination } from "@/components/shared/table-pagination";
import { DialogCancel, DialogConfirm, Field, RequiredNote, TextArea, VaDialog } from "@/components/va/dialog";
import { PageTools } from "@/components/va/page-frame";
import { EmptyRow, IconAction, RowActions, StateBadge, TableWrap } from "@/components/va/pieces";
import { PrimaryAction, SearchBox } from "@/components/va/toolbar";
import { useCreateTemplateMutation, useDeleteTemplateMutation, useGetTemplatesQuery, useUpdateTemplateMutation } from "@/features/template/templateApi";
import { useTimezone } from "@/hooks/use-timezone";
import { tableDate } from "@/utils/table-format";

interface Template {
  _id: string;
  text: string;
  isActive: boolean;
  createdAt: string;
}

const PER_PAGE = 10;
const MAX = 1600;

function TemplateDialog({ template, onClose }: { template?: Template; onClose: () => void }) {
  const [text, setText] = useState(template?.text ?? "");
  const [error, setError] = useState("");
  const [createTemplate, { isLoading: creating }] = useCreateTemplateMutation();
  const [updateTemplate, { isLoading: updating }] = useUpdateTemplateMutation();
  return (
    <VaDialog
      title={template ? "Edit template" : "Add template"}
      onClose={onClose}
      onSubmit={async (e) => {
        e.preventDefault();
        const value = text.trim();
        if (!value) {
          setError("Write the reply text.");
          return;
        }
        try {
          if (template) await updateTemplate({ id: template._id, text: value }).unwrap();
          else await createTemplate({ text: value }).unwrap();
          toast.success(template ? "Template saved." : "Template added.");
          onClose();
        } catch (err) {
          setError(errorText(err, "The template was not saved. Please try again."));
        }
      }}
      footer={
        <>
          <DialogCancel onClick={onClose} />
          <DialogConfirm type="submit" loading={creating || updating}>Save</DialogConfirm>
        </>
      }
    >
      <RequiredNote />
      <Field label="Reply" required error={error} hint={`${text.length} of ${MAX} characters`}>
        <TextArea data-autofocus rows={5} maxLength={MAX} value={text} onChange={(e) => { setText(e.target.value); setError(""); }} aria-invalid={!!error} placeholder="Thank you for your message! We will get back to you soon." />
      </Field>
    </VaDialog>
  );
}

function DeleteDialog({ template, onClose }: { template: Template; onClose: () => void }) {
  const [deleteTemplate, { isLoading }] = useDeleteTemplateMutation();
  const remove = async () => {
    try {
      await deleteTemplate(template._id).unwrap();
      toast.success("Template deleted.");
      onClose();
    } catch (err) {
      toast.error(errorText(err, "The template was not deleted. Please try again."));
    }
  };
  return (
    <VaDialog
      title="Delete template"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <DialogCancel onClick={onClose} />
          <DialogConfirm tone="danger" loading={isLoading} onClick={remove}>Delete</DialogConfirm>
        </>
      }
    >
      <p className="text-sm">Presenters can no longer reply with this template. You can&apos;t undo this.</p>
      <p className="line-clamp-4 rounded-lg bg-tint px-3 py-2.5 text-[13px] [overflow-wrap:anywhere]">{template.text}</p>
    </VaDialog>
  );
}

export default function MessageTemplatesContent() {
  const timezone = useTimezone();
  const { data, isLoading, isError, isFetching } = useGetTemplatesQuery({});
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Template | "new" | null>(null);
  const [deleting, setDeleting] = useState<Template | null>(null);

  const templates: Template[] = data?.data ?? [];
  const found = templates.filter((t) => t.text.toLowerCase().includes(search.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const at = Math.min(page, pages);
  const rows = found.slice((at - 1) * PER_PAGE, at * PER_PAGE);

  return (
    <>
      <PageTools>
        <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <PrimaryAction onClick={() => setEditing("new")}>Add Template</PrimaryAction>
      </PageTools>

      <TableWrap stickyActions>
        <table className="min-w-[640px]" aria-busy={isFetching}>
          <thead>
            <tr>
              <th className="w-[72px]">S/N</th>
              <th>Reply</th>
              <th className="w-[180px]">Created date</th>
              <th className="w-[130px]">Status</th>
              <th className="w-[120px]">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => (
              <tr key={t._id}>
                <td>{(at - 1) * PER_PAGE + i + 1}</td>
                <td><span className="line-clamp-2 [overflow-wrap:anywhere]">{t.text}</span></td>
                <td className="whitespace-nowrap">{tableDate(t.createdAt, timezone)}</td>
                <td><StateBadge on={t.isActive !== false}>{t.isActive !== false ? "Active" : "Inactive"}</StateBadge></td>
                <td>
                  <RowActions>
                    <IconAction kind="edit" label="Edit template" onClick={() => setEditing(t)} />
                    <IconAction kind="delete" label="Delete template" onClick={() => setDeleting(t)} />
                  </RowActions>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={5}>
                {isLoading ? "Loading templates…" : isError ? "Templates could not be loaded. Please try again." : templates.length ? "No templates match this search." : "No templates yet. Add one so presenters can reply to listeners."}
              </EmptyRow>
            )}
          </tbody>
        </table>
      </TableWrap>
      <TablePagination pg={at} totalPages={pages} totalItems={found.length} itemLabel="templates" setPg={setPage} shown={rows.length} />

      {editing && <TemplateDialog template={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteDialog template={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}
