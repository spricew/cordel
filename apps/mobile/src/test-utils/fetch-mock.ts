export interface MockResponse {
  status: number;
  body?: unknown;
}

export interface RecordedRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
}

type Handler = (request: RecordedRequest) => MockResponse;

/*
 * Reemplaza fetch con rutas "MÉTODO /ruta" relativas a /api/v1. Guarda
 * cada petición para poder revisar cabeceras y cuerpo. Una ruta sin
 * handler responde como si no hubiera red.
 */
export function mockFetch(routes: Record<string, Handler | MockResponse>) {
  const requests: RecordedRequest[] = [];

  const fetchMock = jest.fn(async (input: string, init: RequestInit = {}) => {
    const url = String(input);
    const method = init.method ?? 'GET';
    const path = url.replace(/^https?:\/\/[^/]+\/api\/v1/, '');
    const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    const request: RecordedRequest = {
      method,
      url,
      headers: (init.headers ?? {}) as Record<string, string>,
      body,
    };
    requests.push(request);

    const route = routes[`${method} ${path}`];
    if (route === undefined) throw new TypeError('Network request failed');

    const response = typeof route === 'function' ? route(request) : route;
    const text = response.body === undefined ? '' : JSON.stringify(response.body);
    return {
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      text: () => Promise.resolve(text),
    } as Response;
  });

  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return { fetchMock, requests };
}
