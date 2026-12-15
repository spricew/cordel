/**
 * La API acepta adjuntos de hasta 5 MB. El límite vive aparte de las
 * Server Actions porque esos módulos solo pueden exportar funciones
 * async.
 */
export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
