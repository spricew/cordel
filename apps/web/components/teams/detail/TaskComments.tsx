'use client';

import { IconMessageCircle, IconPencil, IconSend, IconTrash } from '@tabler/icons-react';
import type { Comment, TeamMemberWithUser } from '@cordel/types';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition, type FormEvent } from 'react';

import { Button } from '@components/ui/Button';

import {
  createCommentAction,
  deleteCommentAction,
  updateCommentAction,
} from '@/actions/commentActions';
import {
  AVATAR_TONES,
  accentFor,
  formatDateTime,
  getInitials,
} from '@/lib/organizations/presentation';

const BODY_MAX_LENGTH = 2000;

type PendingAction = 'create' | 'update' | 'delete' | null;

type TaskCommentsProps = {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
  comments: Comment[] | null;
  members: TeamMemberWithUser[];
  currentUserId: string;
};

export function TaskComments({
  orgSlug,
  teamSlug,
  taskId,
  comments,
  members,
  currentUserId,
}: TaskCommentsProps) {
  const router = useRouter();
  const composerId = useId();
  const [body, setBody] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState('');
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const authorNames = new Map(members.map((member) => [member.userId, member.user.name]));
  const total = comments?.length ?? 0;

  function authorName(authorId: string): string {
    return authorNames.get(authorId) ?? 'Miembro del equipo';
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = body.trim();
    if (trimmed.length === 0) {
      setError('Escribe un comentario antes de enviarlo.');
      return;
    }

    setError(undefined);
    setPendingAction('create');

    startTransition(async () => {
      const result = await createCommentAction({ orgSlug, teamSlug, taskId, body: trimmed });

      setPendingAction(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos publicar el comentario.');
        return;
      }

      setBody('');
      router.refresh();
    });
  }

  function handleUpdate(comment: Comment) {
    const trimmed = editingBody.trim();
    if (trimmed.length === 0) {
      setError('El comentario no puede quedar vacío.');
      return;
    }

    setError(undefined);
    setPendingAction('update');

    startTransition(async () => {
      const result = await updateCommentAction({
        orgSlug,
        teamSlug,
        taskId,
        commentId: comment.id,
        body: trimmed,
      });

      setPendingAction(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos guardar el comentario.');
        return;
      }

      setEditingId(null);
      setEditingBody('');
      router.refresh();
    });
  }

  function handleDelete(comment: Comment) {
    setError(undefined);
    setPendingAction('delete');

    startTransition(async () => {
      const result = await deleteCommentAction({
        orgSlug,
        teamSlug,
        taskId,
        commentId: comment.id,
      });

      setPendingAction(null);
      setConfirmingDeleteId(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos eliminar el comentario.');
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
            className="grid size-9 place-items-center rounded-full bg-secondary-container/60 text-secondary"
          >
            <IconMessageCircle className="size-4.5" stroke={1.75} />
          </span>
          <div>
            <h2 className="text-headline-sm text-primary">Comentarios</h2>
            <p className="text-data-sm text-muted">
              {total === 0 ? 'Sin comentarios' : `${total} ${total === 1 ? 'comentario' : 'comentarios'}`}
            </p>
          </div>
        </div>
      </header>

      {error !== undefined ? (
        <p
          role="alert"
          className="mt-4 rounded-md border border-error/20 bg-error-container/60 px-3 py-2 text-body-sm text-on-error-container"
        >
          {error}
        </p>
      ) : null}

      {comments === null ? (
        <p className="mt-5 rounded-md border border-border-subtle bg-surface-container-low/50 px-3 py-4 text-body-sm text-muted">
          No pudimos cargar los comentarios. Recarga la página para reintentarlo.
        </p>
      ) : (
        <>
          <form onSubmit={handleCreate} className="mt-5 flex flex-col gap-2">
            <label htmlFor={composerId} className="sr-only">
              Escribe un comentario
            </label>
            <textarea
              id={composerId}
              value={body}
              maxLength={BODY_MAX_LENGTH}
              onChange={(event) => {
                setBody(event.target.value);
                setError(undefined);
              }}
              placeholder="Comparte un avance, una duda o una decisión…"
              className="min-h-20 w-full resize-y rounded-md border border-input-border bg-panel px-3.5 py-2.5 text-body-md text-on-surface outline-none transition-colors focus-visible:border-action/70"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-data-sm text-text-subtle">
                {body.length}/{BODY_MAX_LENGTH}
              </span>
              <Button
                type="submit"
                size="md"
                disabled={body.trim().length === 0}
                loading={isPending && pendingAction === 'create'}
              >
                <IconSend aria-hidden="true" className="size-4" stroke={1.75} />
                Comentar
              </Button>
            </div>
          </form>

          {total === 0 ? (
            <div className="mt-5 flex flex-col items-center gap-2 rounded-md border border-border-subtle bg-surface-container-low/40 px-6 py-8 text-center">
              <p className="text-label-md text-primary">Todavía no hay comentarios</p>
              <p className="max-w-sm text-body-sm text-muted">
                Abre la conversación con el primer avance o con las dudas que necesiten respuesta.
              </p>
            </div>
          ) : (
            <ul className="mt-6 flex flex-col gap-4 border-t border-border-subtle pt-5">
              {comments.map((comment) => {
                const isOwn = comment.authorId === currentUserId;
                const isEditing = editingId === comment.id;
                const isConfirmingDelete = confirmingDeleteId === comment.id;
                const tone = AVATAR_TONES[accentFor(comment.authorId)];
                const name = authorName(comment.authorId);
                const isCommentPending = isPending;

                return (
                  <li key={comment.id} className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={`grid size-9 shrink-0 place-items-center rounded-full text-data-sm font-semibold ${tone}`}
                    >
                      {getInitials(name)}
                    </span>

                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-label-md text-primary">{name}</span>
                        <time dateTime={comment.createdAt} className="text-data-sm text-text-subtle">
                          {formatDateTime(comment.createdAt)}
                        </time>
                        {comment.updatedAt !== comment.createdAt ? (
                          <span className="text-data-sm text-text-subtle">editado</span>
                        ) : null}
                      </div>

                      {isEditing ? (
                        <div className="flex flex-col gap-2">
                          <label htmlFor={`edit-comment-${comment.id}`} className="sr-only">
                            Editar comentario
                          </label>
                          <textarea
                            id={`edit-comment-${comment.id}`}
                            value={editingBody}
                            maxLength={BODY_MAX_LENGTH}
                            onChange={(event) => setEditingBody(event.target.value)}
                            className="min-h-20 w-full resize-y rounded-md border border-input-border bg-panel px-3.5 py-2.5 text-body-md text-on-surface outline-none transition-colors focus-visible:border-action/70"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="md"
                              className="min-h-8 px-3 text-label-sm"
                              onClick={() => handleUpdate(comment)}
                              loading={isPending && pendingAction === 'update'}
                            >
                              Guardar
                            </Button>
                            <Button
                              variant="secondary"
                              size="md"
                              className="min-h-8 px-3 text-label-sm"
                              onClick={() => {
                                setEditingId(null);
                                setEditingBody('');
                              }}
                              disabled={isPending}
                            >
                              Cancelar
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap text-body-md text-on-surface">
                          {comment.body}
                        </p>
                      )}

                      {isOwn && !isEditing ? (
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          {isConfirmingDelete ? (
                            <>
                              <span className="text-data-sm text-muted">¿Eliminar comentario?</span>
                              <Button
                                variant="secondary"
                                size="md"
                                className="min-h-7 px-2.5 text-label-sm"
                                onClick={() => setConfirmingDeleteId(null)}
                                disabled={isCommentPending}
                              >
                                Cancelar
                              </Button>
                              <Button
                                size="md"
                                className="min-h-7 px-2.5 text-label-sm"
                                onClick={() => handleDelete(comment)}
                                loading={isPending && pendingAction === 'delete'}
                              >
                                Eliminar
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                variant="ghost"
                                size="md"
                                className="min-h-7 px-2 text-label-sm"
                                onClick={() => {
                                  setEditingId(comment.id);
                                  setEditingBody(comment.body);
                                  setError(undefined);
                                }}
                                disabled={isCommentPending}
                              >
                                <IconPencil aria-hidden="true" className="size-3.5" stroke={1.75} />
                                Editar
                              </Button>
                              <Button
                                variant="ghost"
                                size="md"
                                className="min-h-7 px-2 text-label-sm hover:text-error"
                                onClick={() => setConfirmingDeleteId(comment.id)}
                                disabled={isCommentPending}
                              >
                                <IconTrash aria-hidden="true" className="size-3.5" stroke={1.75} />
                                Eliminar
                              </Button>
                            </>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
