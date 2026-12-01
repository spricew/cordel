import { fireEvent, render, screen } from '@testing-library/react-native';

import { task, teamMember } from '@/test-utils/fixtures';

import { TaskRow } from '../TaskRow';

describe('<TaskRow />', () => {
  it('muestra estado, prioridad y "Tú" cuando la tarea es propia', async () => {
    await render(
      <TaskRow
        task={task}
        members={[teamMember]}
        currentUserId={teamMember.userId}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText('Revisar maquetas')).toBeOnTheScreen();
    expect(screen.getByText('En curso')).toBeOnTheScreen();
    expect(screen.getByText('Alta')).toBeOnTheScreen();
    expect(screen.getByText('Tú')).toBeOnTheScreen();
  });

  it('muestra el nombre del responsable o "Sin responsable"', async () => {
    const { rerender } = await render(
      <TaskRow task={task} members={[teamMember]} currentUserId="otra" onPress={jest.fn()} />,
    );
    expect(screen.getByText('Ana López')).toBeOnTheScreen();

    await rerender(
      <TaskRow
        task={{ ...task, assigneeId: null }}
        members={[]}
        currentUserId="otra"
        onPress={jest.fn()}
      />,
    );
    expect(screen.getByText('Sin responsable')).toBeOnTheScreen();
  });

  it('abre la tarea al tocarla', async () => {
    const onPress = jest.fn();
    await render(<TaskRow task={task} members={[]} currentUserId={undefined} onPress={onPress} />);

    await fireEvent.press(screen.getByLabelText('Abrir tarea Revisar maquetas'));

    expect(onPress).toHaveBeenCalled();
  });
});
