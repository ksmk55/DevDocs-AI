import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProjectCard } from '../components/projects/ProjectCard';
import { INITIAL_PROJECTS } from '../mock/projects';

describe('ProjectCard keyboard interaction', () => {
  it.each(['Enter', ' '])('opens the project when %s is pressed', (key) => {
    const onOpen = vi.fn();

    render(
      <ProjectCard
        project={INITIAL_PROJECTS[0]}
        onOpen={onOpen}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    fireEvent.keyDown(screen.getByRole('button', { name: 'Open DevDocs Core API' }), { key });

    expect(onOpen).toHaveBeenCalledWith(INITIAL_PROJECTS[0].id);
  });
});
