import { render, screen } from '@testing-library/react-native';

import { OfflineBanner } from '../layout/OfflineBanner';

describe('<OfflineBanner />', () => {
  it('no se muestra con conexión', async () => {
    await render(<OfflineBanner visible={false} lastSyncedAt={null} />);
    expect(screen.queryByText(/Sin conexión/)).toBeNull();
  });

  it('avisa que los datos vienen de la caché', async () => {
    await render(<OfflineBanner visible lastSyncedAt={Date.UTC(2026, 11, 1, 18, 30)} />);
    expect(screen.getByText(/Sin conexión\. Mostrando datos guardados el/)).toBeOnTheScreen();
  });
});
