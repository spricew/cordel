import { authFetch } from '@/lib/api';

type DownloadContext = {
  params: Promise<{
    orgSlug: string;
    teamSlug: string;
    taskId: string;
    attachmentId: string;
  }>;
};

/**
 * Proxy de descarga: el navegador no puede enviar el Bearer de la
 * sesión, así que el servidor de Next pide el archivo a la API y lo
 * retransmite con el nombre original. El aislamiento lo sigue
 * aplicando la API (TeamMember del equipo).
 */
export async function GET(_request: Request, { params }: DownloadContext) {
  const { orgSlug, teamSlug, taskId, attachmentId } = await params;

  const result = await authFetch(
    `/api/v1/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/tasks/${encodeURIComponent(taskId)}/attachments/${encodeURIComponent(attachmentId)}/download`,
  );

  if (!result.ok) {
    // Sin sesión no hay nada que reintentar; el resto es una caída.
    return result.reason === 'no-session'
      ? new Response('Sesión expirada', { status: 401 })
      : new Response('No disponible', { status: 503 });
  }

  if (!result.response.ok) {
    return new Response('No se pudo descargar el adjunto', {
      status: result.response.status,
    });
  }

  const headers = new Headers();
  headers.set(
    'Content-Type',
    result.response.headers.get('Content-Type') ?? 'application/octet-stream',
  );
  headers.set(
    'Content-Disposition',
    result.response.headers.get('Content-Disposition') ?? 'attachment',
  );
  headers.set('Cache-Control', 'private, no-store');
  headers.set('X-Content-Type-Options', 'nosniff');

  return new Response(result.response.body, { status: 200, headers });
}
