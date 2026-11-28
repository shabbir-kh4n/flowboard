import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';
import IssueView from './IssueView.jsx';
import IssueRow from './IssueRow.jsx';
import Board from './Board.jsx';
import StatusLozenge from './StatusLozenge.jsx';
import { ancestorsOf, childrenOf, issuePath, normalizeLabel, isValidLabel, labelsIn } from '../utils/issue.js';

const me = { _id: 'u1', name: 'Olivia Ray', email: 'o@x.com' };
const project = { _id: 'p1', name: 'Demo', key: 'DEMO', myRole: 'admin' };
const tasks = [
  { _id: 'e1', type: 'epic', key: 'DEMO-1', title: 'Foundation', status: 'in-progress', priority: 'high', description: 'Epic text' },
  { _id: 's1', type: 'story', key: 'DEMO-2', title: 'Checkout flow', status: 'in-progress', priority: 'medium', parent: 'e1', description: 'Let customers pay.\n- Handles errors', assignee: me, storyPoints: 8 },
  { _id: 'c1', type: 'subtask', key: 'DEMO-3', title: 'Payment form', status: 'done', priority: 'low', parent: 's1', assignee: me },
  { _id: 'c2', type: 'subtask', key: 'DEMO-4', title: 'Error states', status: 'todo', priority: 'low', parent: 's1' },
];
const byId = new Map(tasks.map((t) => [t._id, t]));
const noop = async () => {};
const strip = (html) => html.replace(/<!-- -->/g, '');

const view = (taskId, extra = {}) =>
  strip(
    renderToString(
      <StaticRouter location="/">
        <IssueView
          project={project}
          task={tasks.find((t) => t._id === taskId)}
          tasks={tasks}
          members={[{ user: me, role: 'admin' }]}
          sprints={[]}
          comments={[]}
          canEdit
          onUpdate={noop}
          onRemove={noop}
          onCreate={noop}
          onAddComment={noop}
          onDeleteComment={noop}
          {...extra}
        />
      </StaticRouter>
    )
  );

describe('hierarchy helpers', () => {
  it('lists ancestors top-down', () => {
    expect(ancestorsOf(tasks[2], byId).map((t) => t.key)).toEqual(['DEMO-1', 'DEMO-2']);
    expect(ancestorsOf(tasks[1], byId).map((t) => t.key)).toEqual(['DEMO-1']);
    expect(ancestorsOf(tasks[0], byId)).toEqual([]);
  });

  it('survives a parent cycle', () => {
    const a = { _id: 'a', parent: 'b' };
    const b = { _id: 'b', parent: 'a' };
    expect(ancestorsOf(a, new Map([['a', a], ['b', b]])).map((t) => t._id)).toEqual(['b']);
  });

  it('finds children and builds issue paths', () => {
    expect(childrenOf(tasks[1], tasks).map((t) => t.key)).toEqual(['DEMO-3', 'DEMO-4']);
    expect(issuePath('p1', 'DEMO-2')).toBe('/projects/p1/browse/DEMO-2');
  });
});

describe('IssueView (full page)', () => {
  it('shows a breadcrumb through every parent, each one a link', () => {
    const html = view('c1');
    expect(html).toContain('href="/projects/p1"');
    expect(html).toContain('href="/projects/p1/browse/DEMO-1"');
    expect(html).toContain('href="/projects/p1/browse/DEMO-2"');
    // Current issue is plain text, not a link.
    expect(html).not.toContain('href="/projects/p1/browse/DEMO-3"');
    expect(html.indexOf('DEMO-1')).toBeLessThan(html.indexOf('DEMO-2'));
  });

  it('shows the description and the coloured status control', () => {
    const html = view('s1');
    expect(html).toContain('Let customers pay.');
    expect(html).toContain('status-select status-in-progress');
  });

  it('lists sub-tasks of a story with progress and an add button', () => {
    const html = view('s1');
    expect(html).toContain('<h3>Sub-tasks</h3>');
    expect(html).toContain('Payment form');
    expect(html).toContain('Error states');
    expect(html).toContain('1 of 2 done');
    expect(html).toContain('+ Add sub-task');
  });

  it('lists an epic child issues (stories) and offers to add more', () => {
    const html = view('e1');
    expect(html).toContain('Child issues');
    expect(html).toContain('Checkout flow');
    expect(html).toContain('+ Add child issue');
  });

  it('has no child section on a sub-task and goes read-only for viewers', () => {
    expect(view('c1')).not.toContain('<h3>Sub-tasks</h3>');
    const html = view('s1', { canEdit: false });
    expect(html).not.toContain('+ Add sub-task');
    expect(html).toContain('disabled');
  });
});

describe('IssueRow and status colours', () => {
  it('collapses sub-tasks behind a chevron with a done count', () => {
    const html = strip(renderToString(<IssueRow task={tasks[1]} subs={[tasks[2], tasks[3]]} onOpen={() => {}} />));
    expect(html).toContain('aria-label="Show sub-tasks"');
    expect(html).toContain('1/2');
    expect(html).not.toContain('Payment form');
  });

  it('labels every status with its own colour class', () => {
    const labels = { todo: 'To Do', 'in-progress': 'In Progress', review: 'In Review', done: 'Done' };
    for (const [status, label] of Object.entries(labels)) {
      const html = renderToString(<StatusLozenge status={status} />);
      expect(html).toContain(`status-${status}`);
      expect(html).toContain(label);
    }
  });

  it('tags board columns and cards with their status so CSS can colour them', () => {
    const html = renderToString(<Board tasks={tasks.slice(1)} allTasks={tasks} canEdit onUpdate={() => {}} onOpen={() => {}} onCreate={() => {}} />);
    for (const status of ['todo', 'in-progress', 'review', 'done']) expect(html).toContain(`data-status="${status}"`);
    expect(strip(html)).toContain('In Review');
  });
});


describe('labels and reporter on the issue page', () => {
  const labelled = tasks.map((t) => (t._id === 's1' ? { ...t, tags: ['backend', 'privacy'], reporter: me } : t));
  const render = (canEdit) =>
    strip(
      renderToString(
        <StaticRouter location="/">
          <IssueView
            project={project}
            task={labelled.find((t) => t._id === 's1')}
            tasks={labelled}
            members={[{ user: me, role: 'admin' }, { user: { _id: 'u2', name: 'Mina Das' }, role: 'member' }]}
            sprints={[]}
            comments={[]}
            canEdit={canEdit}
            onUpdate={noop}
            onRemove={noop}
            onCreate={noop}
            onAddComment={noop}
            onDeleteComment={noop}
          />
        </StaticRouter>
      )
    );

  it('lets editors remove labels and add new ones', () => {
    const html = render(true);
    expect(html).toContain('>backend<');
    expect(html).toContain('aria-label="Remove label privacy"');
    expect(html).toContain('aria-label="Add a label"');
    // Layout: the text field comes first, the chosen labels sit below it.
    expect(html.indexOf('aria-label="Add a label"')).toBeLessThan(html.indexOf('class="tags"'));
    // Suggestions are a styled list, not the browser's native datalist popup.
    expect(html).not.toContain('<datalist');
  });

  it('shows labels read-only to viewers', () => {
    const html = render(false);
    expect(html).toContain('>privacy<');
    expect(html).not.toContain('Remove label');
    expect(html).not.toContain('aria-label="Add a label"');
  });

  it('makes the reporter a dropdown of teammates that editors can change', () => {
    const html = render(true);
    expect(html).toMatch(/Reporter\s*<select[^>]*>/);
    expect(html).toContain('Mina Das');
    expect(render(false)).toMatch(/Reporter\s*<select[^>]*disabled/);
  });
});

describe('label helpers', () => {
  it('normalizes free text into a valid label', () => {
    expect(normalizeLabel('  Front End ')).toBe('front-end');
    expect(normalizeLabel('Needs_Review!')).toBe('needs-review');
    expect(normalizeLabel('--a--b--')).toBe('a-b');
    expect(normalizeLabel('x'.repeat(40))).toHaveLength(24);
    expect(normalizeLabel('???')).toBe('');
    expect(isValidLabel('ok')).toBe(true);
    expect(isValidLabel('a')).toBe(false);
  });

  it('lists the labels in use, most used first', () => {
    expect(
      labelsIn([{ tags: ['a1', 'b2'] }, { tags: ['b2'] }, { tags: ['c3', 'b2', 'a1'] }, {}])
    ).toEqual(['b2', 'a1', 'c3']);
  });
});
