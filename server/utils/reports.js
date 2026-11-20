// Sprint report maths: burndown series and velocity summaries.
// Everything here is pure so it can be unit tested without a database.

const DAY = 86400000;
const MAX_DAYS = 120;

const utcDay = (value) => {
  const d = new Date(value);
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime();
};

const weigh = (unit) => (issue) => (unit === 'issues' ? 1 : issue.storyPoints || 0);

/**
 * Builds the burndown for one sprint.
 *   sprint: { startDate, endDate, startedAt?, committedPoints?, committedIssues? }
 *   issues: sprint members (epics excluded) with { storyPoints, status, completedAt?, sprintAddedAt?, updatedAt }
 *   asOf:   last moment to plot (now for active sprints, completion time for finished ones)
 */
export const buildBurndown = (sprint, issues, asOf = new Date()) => {
  const start = utcDay(sprint.startDate);
  const end = utcDay(sprint.endDate || sprint.startDate);
  const count = Math.min(Math.max(Math.round((end - start) / DAY) + 1, 1), MAX_DAYS);
  const startedAt = new Date(sprint.startedAt || sprint.startDate).getTime();
  const cutoff = new Date(asOf).getTime();

  // When did each issue join the sprint, and when was it finished (never earlier than joining)?
  const dated = issues.map((issue) => {
    const addedAt = new Date(issue.sprintAddedAt || startedAt).getTime();
    const finished = issue.status === 'done' ? issue.completedAt || issue.updatedAt : null;
    return {
      issue,
      addedAt,
      doneAt: finished ? Math.max(new Date(finished).getTime(), addedAt) : null,
    };
  });

  const series = (unit) => {
    const w = weigh(unit);
    const committedStored = unit === 'issues' ? sprint.committedIssues : sprint.committedPoints;
    const committed =
      committedStored ?? dated.filter((d) => d.addedAt <= startedAt).reduce((sum, d) => sum + w(d.issue), 0);

    const days = Array.from({ length: count }, (_, i) => {
      const dayStart = start + i * DAY;
      const dayEnd = dayStart + DAY - 1;
      const date = new Date(dayStart).toISOString().slice(0, 10);
      const ideal = count > 1 ? committed * (1 - i / (count - 1)) : committed;
      const scope = dated.filter((d) => d.addedAt <= dayEnd).reduce((sum, d) => sum + w(d.issue), 0);
      if (dayStart > cutoff) return { date, ideal, scope: null, remaining: null };
      const done = dated
        .filter((d) => d.addedAt <= dayEnd && d.doneAt !== null && d.doneAt <= dayEnd)
        .reduce((sum, d) => sum + w(d.issue), 0);
      return { date, ideal, scope, remaining: scope - done };
    });

    const total = dated.reduce((sum, d) => sum + w(d.issue), 0);
    const completed = dated.filter((d) => d.doneAt !== null).reduce((sum, d) => sum + w(d.issue), 0);
    return { unit, committed, scope: total, completed, remaining: total - completed, days };
  };

  return { points: series('points'), issues: series('issues') };
};

export const summarizeSprint = (issues) => ({
  totalPoints: issues.reduce((s, t) => s + (t.storyPoints || 0), 0),
  completedPoints: issues.filter((t) => t.status === 'done').reduce((s, t) => s + (t.storyPoints || 0), 0),
  totalIssues: issues.length,
  completedIssues: issues.filter((t) => t.status === 'done').length,
});

// Velocity: committed vs completed points for the most recent finished sprints, plus a rolling average.
export const buildVelocity = (completedSprints, { limit = 10, averageOver = 5 } = {}) => {
  const rows = completedSprints
    .filter((s) => s.report)
    .sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt))
    .slice(-limit)
    .map((s) => ({
      sprintId: s._id,
      name: s.name,
      completedAt: s.completedAt,
      committedPoints: s.committedPoints ?? s.report.totalPoints,
      completedPoints: s.report.completedPoints,
      committedIssues: s.committedIssues ?? s.report.totalIssues,
      completedIssues: s.report.completedIssues,
    }));
  const recent = rows.slice(-averageOver);
  const mean = (key) =>
    recent.length ? Math.round((recent.reduce((s, r) => s + r[key], 0) / recent.length) * 10) / 10 : 0;
  return {
    sprints: rows,
    averagePoints: mean('completedPoints'),
    averageIssues: mean('completedIssues'),
    averagedOver: recent.length,
  };
};
