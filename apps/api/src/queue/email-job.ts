// Contrato interno de los trabajos de la cola de emails.
// El token y el enlace van dentro del job porque el worker no puede (ni
// debe) re-consultar la fila: el job es la orden completa, congelada al
// momento de encolarse.
export type EmailJob =
  | {
      kind: 'invitation';
      to: string;
      organizationName: string;
      inviterName: string;
      token: string;
      acceptUrl: string;
    }
  | {
      kind: 'password-reset';
      to: string;
      userName: string;
      token: string;
      resetUrl: string;
    }
  | {
      kind: 'email-verification';
      to: string;
      userName: string;
      token: string;
      verifyUrl: string;
    };
