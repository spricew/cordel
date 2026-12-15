'use client';

import {
  IconDownload,
  IconFile,
  IconPaperclip,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import type { Attachment, TeamMemberWithUser } from '@cordel/types';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, useTransition, type ChangeEvent } from 'react';

import { Button } from '@components/ui/Button';

import { deleteAttachmentAction, uploadAttachmentAction } from '@/actions/attachmentActions';
import { ATTACHMENT_MAX_BYTES } from '@/lib/attachments/limits';
import { formatShortDate } from '@/lib/organizations/presentation';

type TaskAttachmentsProps = {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
  attachments: Attachment[] | null;
  members: TeamMemberWithUser[];
  currentUserId: string;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;

  const kiloBytes = bytes / 1024;
  if (kiloBytes < 1024) {
    return `${new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 }).format(kiloBytes)} KB`;
  }

  const megaBytes = kiloBytes / 1024;
  return `${new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 }).format(megaBytes)} MB`;
}

export function TaskAttachments({
  orgSlug,
  teamSlug,
  taskId,
  attachments,
  members,
  currentUserId,
}: TaskAttachmentsProps) {
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const uploaderNames = new Map(members.map((member) => [member.userId, member.user.name]));
  const total = attachments?.length ?? 0;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (file === undefined) return;

    if (file.size === 0) {
      setError('El archivo está vacío.');
      return;
    }

    if (file.size > ATTACHMENT_MAX_BYTES) {
      setError('El archivo supera el límite de 5 MB.');
      return;
    }

    const formData = new FormData();
    formData.set('orgSlug', orgSlug);
    formData.set('teamSlug', teamSlug);
    formData.set('taskId', taskId);
    formData.set('file', file);

    setError(undefined);

    startTransition(async () => {
      const result = await uploadAttachmentAction(formData);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos subir el archivo.');
        return;
      }

      router.refresh();
    });
  }

  function handleDelete(attachment: Attachment) {
    setError(undefined);

    startTransition(async () => {
      const result = await deleteAttachmentAction({
        orgSlug,
        teamSlug,
        taskId,
        attachmentId: attachment.id,
      });

      setConfirmingDeleteId(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos eliminar el adjunto.');
        return;
      }

      router.refresh();
    });
  }

  return (
    <section className="rounded-lg border border-border bg-panel p-space-lg">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded-full bg-tertiary-fixed/60 text-tertiary"
          >
            <IconPaperclip className="size-4.5" stroke={1.75} />
          </span>
          <div>
            <h2 className="text-headline-sm text-primary">Adjuntos</h2>
            <p className="text-data-sm text-muted">
              {total === 0 ? 'Sin archivos' : `${total} ${total === 1 ? 'archivo' : 'archivos'}`}
            </p>
          </div>
        </div>

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={handleFileChange}
          disabled={isPending}
        />
        <Button
          variant="secondary"
          size="md"
          className="min-h-8 px-3 text-label-sm"
          onClick={() => inputRef.current?.click()}
          loading={isPending}
        >
          <IconUpload aria-hidden="true" className="size-3.5" stroke={1.75} />
          Subir
        </Button>
      </header>

      <p className="mt-2 text-data-sm text-text-subtle">Máximo 5 MB por archivo.</p>

      {error !== undefined ? (
        <p
          role="alert"
          className="mt-3 rounded-md border border-error/20 bg-error-container/60 px-3 py-2 text-body-sm text-on-error-container"
        >
          {error}
        </p>
      ) : null}

      {attachments === null ? (
        <p className="mt-4 rounded-md border border-border-subtle bg-surface-container-low/50 px-3 py-4 text-body-sm text-muted">
          No pudimos cargar los adjuntos. Recarga la página para reintentarlo.
        </p>
      ) : attachments.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-md border border-border-subtle bg-surface-container-low/40 px-4 py-7 text-center">
          <IconFile aria-hidden="true" className="size-6 text-muted" stroke={1.5} />
          <p className="text-label-md text-primary">Aún no hay adjuntos</p>
          <p className="max-w-56 text-body-sm text-muted">
            Sube documentos, capturas o referencias que acompañen la tarea.
          </p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {attachments.map((attachment) => {
            const isOwn = attachment.uploadedById === currentUserId;
            const uploader = uploaderNames.get(attachment.uploadedById) ?? 'Miembro del equipo';
            const isConfirmingDelete = confirmingDeleteId === attachment.id;
            const downloadHref = `/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/tasks/${encodeURIComponent(taskId)}/attachments/${encodeURIComponent(attachment.id)}/download`;

            return (
              <li
                key={attachment.id}
                className="flex items-center gap-2.5 rounded-md border border-border bg-surface-container-low/30 px-3 py-2.5"
              >
                <IconFile
                  aria-hidden="true"
                  className="size-4.5 shrink-0 text-muted"
                  stroke={1.5}
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <a
                    href={downloadHref}
                    download={attachment.fileName}
                    className="truncate rounded-sm text-label-md text-primary transition-colors hover:text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                  >
                    {attachment.fileName}
                  </a>
                  <span className="text-data-sm text-muted">
                    {formatBytes(attachment.sizeBytes)} · {uploader} ·{' '}
                    {formatShortDate(attachment.createdAt)}
                  </span>
                </div>

                <a
                  href={downloadHref}
                  download={attachment.fileName}
                  aria-label={`Descargar ${attachment.fileName}`}
                  className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-hover-muted hover:text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                >
                  <IconDownload aria-hidden="true" className="size-4" stroke={1.75} />
                </a>

                {isOwn ? (
                  isConfirmingDelete ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="secondary"
                        size="md"
                        className="min-h-7 px-2 text-label-sm"
                        onClick={() => setConfirmingDeleteId(null)}
                        disabled={isPending}
                      >
                        Cancelar
                      </Button>
                      <Button
                        size="md"
                        className="min-h-7 px-2 text-label-sm"
                        onClick={() => handleDelete(attachment)}
                        loading={isPending}
                      >
                        Eliminar
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="ghost"
                      size="md"
                      aria-label={`Eliminar ${attachment.fileName}`}
                      className="min-h-8 min-w-8 shrink-0 px-1.5 hover:text-error"
                      onClick={() => setConfirmingDeleteId(attachment.id)}
                      disabled={isPending}
                    >
                      <IconTrash aria-hidden="true" className="size-4" stroke={1.75} />
                    </Button>
                  )
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
