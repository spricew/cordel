/**
 * La API responde con mensajes concretos (p. ej. un ciclo de
 * dependencias). Se prefieren al mensaje genérico del cliente.
 */
export async function readApiMessage(response: Response): Promise<string | undefined> {
  try {
    const payload: unknown = await response.json();

    if (typeof payload !== 'object' || payload === null) return undefined;

    const message = (payload as { message?: unknown }).message;

    if (typeof message === 'string' && message.trim() !== '') {
      return message;
    }

    if (Array.isArray(message)) {
      const parts = message.filter((part): part is string => typeof part === 'string');
      if (parts.length > 0) return parts.join(' ');
    }
  } catch {
    return undefined;
  }

  return undefined;
}
