import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import ConfirmDeleteModal, { matchesConfirmWord } from './ConfirmDeleteModal.jsx';

describe('matchesConfirmWord', () => {
  it('accepts the word regardless of case and surrounding spaces', () => {
    expect(matchesConfirmWord('confirm')).toBe(true);
    expect(matchesConfirmWord('  Confirm ')).toBe(true);
    expect(matchesConfirmWord('CONFIRM')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(matchesConfirmWord('')).toBe(false);
    expect(matchesConfirmWord('conf')).toBe(false);
    expect(matchesConfirmWord('confirmed')).toBe(false);
    expect(matchesConfirmWord('con firm')).toBe(false);
  });
});

describe('ConfirmDeleteModal', () => {
  const html = renderToString(
    <ConfirmDeleteModal title="Delete Demo?" actionLabel="Delete project" onConfirm={() => {}} onClose={() => {}}>
      <p>Everything goes.</p>
    </ConfirmDeleteModal>
  );

  it('asks the user to type the word and explains what will happen', () => {
    expect(html.replace(/<!-- -->/g, '')).toContain('Type <strong>confirm</strong> to continue');
    expect(html).toContain('Everything goes.');
    expect(html).toContain('Delete Demo?');
  });

  it('is centred on the screen rather than pinned to the top', () => {
    expect(html).toContain('modal-backdrop modal-backdrop-center');
  });

  it('keeps the delete button disabled until the word is typed', () => {
    expect(html).toMatch(/<button[^>]*class="btn-danger"[^>]*disabled/);
  });
});
