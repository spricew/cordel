import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from '../ui/Button';

describe('<Button />', () => {
  it('ejecuta onPress y expone el rol accesible', async () => {
    const onPress = jest.fn();
    await render(<Button label="Guardar" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('no responde mientras carga', async () => {
    const onPress = jest.fn();
    await render(<Button label="Guardar" onPress={onPress} loading />);

    const button = screen.getByRole('button', { name: 'Guardar' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeBusy();
  });

  it('no responde deshabilitado', async () => {
    const onPress = jest.fn();
    await render(<Button label="Eliminar" variant="danger" onPress={onPress} disabled />);

    await fireEvent.press(screen.getByRole('button', { name: 'Eliminar' }));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Eliminar' })).toBeDisabled();
  });
});
