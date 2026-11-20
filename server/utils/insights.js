// Delivery intelligence: forecasts, sprint health, workload, flow metrics, dependencies,
// stand-up and retro summaries, and board time travel. All functions are pure so they can be tested
// without a database. Issues are plain objects (ids as strings).

const DAY = 86400000;
const WEEK = 7 * DAY;

const ms = (d) => new Date(d).getTime();
const isoDay = (d) => new Date(d).toISOString().slice(0, 10);
const round = (n, digits = 1) => Math.round(n * 10 ** digits) / 10 ** digits;

// Stories, tasks and bugs are the unit of delivery; epics are containers and sub-tasks are steps.
export const isLeaf = (i) => i.type !== 'epic' && i.type !== 'subtask';

export const percentile = (sorted, p) => {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
};

// Small deterministic generator so a forecast does not jump around on every page load.
export const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* ---------- 1. Forecast ---------- */

// Items finished per week for the last `weeks` weeks, oldest first (including empty weeks).
export const weeklyThroughput = (issues, now = new Date(), weeks = 12) => {
  const end = ms(now);
  const counts = Array.from({ length: weeks }, () => 0);
  issues.filter((i) => isLeaf(i) && i.status === 'done' && i.completedAt).forEach((i) => {
    const age = Math.floor((end - ms(i.completedAt)) / WEEK);
    if (age >= 0 && age < weeks) counts[weeks - 1 - age] += 1;
  });
  // Drop weeks before the team delivered anything, so a young project is not penalised.
  const first = counts.findIndex((c) => c > 0);
  return first === -1 ? [] : counts.slice(first);
};

// Monte Carlo: how many weeks until `remaining` items are done, resampling real weekly throughput.
export const simulateWeeks = (samples, remaining, { runs = 2000, rng = Math.random, cap = 260 } = {}) => {
  if (remaining <= 0) return Array.from({ length: runs }, () => 0);
  const results = [];
  for (let r = 0; r < runs; r += 1) {
    let left = remaining;
    let weeks = 0;
    while (left > 0 && weeks < cap) {
      left -= samples[Math.floor(rng() * samples.length)];
      weeks += 1;
    }
    results.push(weeks);
  }
  return results.sort((a, b) => a - b);
};

const forecastTarget = (label, key, items, samples, now) => {
  const remaining = items.filter((i) => i.status !== 'done').length;
  const total = items.length;
  const weeks = simulateWeeks(samples, remaining, { rng: mulberry32(remaining * 7919 + total) });
  const at = (p) => {
    const w = percentile(weeks, p);
    return { weeks: w, date: new Date(ms(now) + w * WEEK).toISOString() };
  };
  return { label, key, total, done: total - remaining, remaining, p50: at(50), p85: at(85), p95: at(95) };
};

export const buildForecast = (issues, now = new Date()) => {
  const samples = weeklyThroughput(issues, now);
  const total = samples.reduce((a, b) => a + b, 0);
  if (samples.length < 2 || total < 3) {
    return { ready: false, reason: 'Finish a few more issues over a couple of weeks and a forecast will appear.' };
  }
  const leaves = issues.filter(isLeaf);
  const average = total / samples.length;
  const byEpic = new Map();
  leaves.forEach((i) => i.parent && byEpic.set(i.parent, [...(byEpic.get(i.parent) || []), i]));
  const epics = issues
    .filter((i) => i.type === 'epic')
    .map((e) => ({ epic: e, items: byEpic.get(e._id) || [] }))
    .filter(({ items }) => items.some((i) => i.status !== 'done'))
    .map(({ epic, items }) => forecastTarget(epic.title, epic.key, items, samples, now));
  return {
    ready: true,
    throughput: { weeks: samples, average: round(average, 1) },
    project: forecastTarget('Whole backlog', null, leaves, samples, now),
    epics: epics.sort((a, b) => a.p85.weeks - b.p85.weeks),
  };
};

/* ---------- 2. Sprint health ---------- */

const openBlockers = (issue, byId) =>
  (issue.blockedBy || []).map((id) => byId.get(String(id))).filter((b) => b && b.status !== 'done');

// Days since the issue last changed status (or was touched, for issues with no audit trail).
export const idleDays = (issue, now) => {
  const moves = (issue.history || []).filter((h) => h.field === 'status').map((h) => ms(h.at));
  const last = moves.length ? Math.max(...moves) : ms(issue.updatedAt || issue.createdAt);
  return Math.max(0, (ms(now) - last) / DAY);
};

export const buildHealth = (sprint, issues, now = new Date(), allIssues = issues) => {
  const byId = new Map(allIssues.map((i) => [String(i._id), i]));
  const work = issues.filter((i) => i.type !== 'epic');
  const usePoints = work.some((i) => i.storyPoints);
  const weight = (i) => (usePoints ? i.storyPoints || 0 : 1);
  const scope = work.reduce((s, i) => s + weight(i), 0);
  const done = work.filter((i) => i.status === 'done').reduce((s, i) => s + weight(i), 0);

  const start = ms(sprint.startDate);
  const end = ms(sprint.endDate);
  const elapsed = end > start ? Math.min(1, Math.max(0, (ms(now) - start) / (end - start))) : 0;
  const actual = scope ? done / scope : 0;
  const factors = [];
  const warnings = [];

  const gap = Math.max(0, elapsed - actual);
  const pacePenalty = Math.min(40, Math.round(gap * 80));
  factors.push({ id: 'pace', label: 'Pace vs plan', penalty: pacePenalty, max: 40, detail: `${Math.round(actual * 100)}% done at ${Math.round(elapsed * 100)}% of the time` });
  if (pacePenalty >= 12) warnings.push(`Behind plan: ${Math.round(actual * 100)}% done with ${Math.round(elapsed * 100)}% of the sprint gone.`);

  const committed = usePoints ? sprint.committedPoints : sprint.committedIssues;
  const growth = committed ? (scope - committed) / committed : 0;
  const creepPenalty = Math.min(20, Math.max(0, Math.round(growth * 50)));
  factors.push({ id: 'scope', label: 'Scope creep', penalty: creepPenalty, max: 20, detail: committed ? `${growth >= 0 ? '+' : ''}${Math.round(growth * 100)}% since the sprint started` : 'No commitment recorded' });
  if (creepPenalty >= 6) warnings.push(`Scope grew ${Math.round(growth * 100)}% after the sprint started.`);

  const stuck = work
    .filter((i) => ['in-progress', 'review'].includes(i.status) && idleDays(i, now) >= 4)
    .map((i) => ({ _id: i._id, key: i.key, title: i.title, status: i.status, days: Math.floor(idleDays(i, now)) }))
    .sort((a, b) => b.days - a.days);
  const stuckPenalty = Math.min(20, stuck.length * 4);
  factors.push({ id: 'stuck', label: 'Stuck work', penalty: stuckPenalty, max: 20, detail: `${stuck.length} issue${stuck.length === 1 ? '' : 's'} idle 4+ days` });
  stuck.slice(0, 3).forEach((s) => warnings.push(`${s.key} has sat in ${s.status === 'review' ? 'Review' : 'In progress'} for ${s.days} days.`));

  const open = work.filter((i) => i.status !== 'done');
  const blocked = open.filter((i) => openBlockers(i, byId).length);
  const blockedPenalty = Math.min(10, blocked.length * 3);
  factors.push({ id: 'blocked', label: 'Blocked work', penalty: blockedPenalty, max: 10, detail: `${blocked.length} blocked by unfinished issues` });
  blocked.slice(0, 2).forEach((b) => warnings.push(`${b.key} is blocked by ${openBlockers(b, byId).map((x) => x.key).join(', ')}.`));

  const unowned = open.filter((i) => !i.assignee);
  const unownedPenalty = Math.min(10, unowned.length * 2);
  factors.push({ id: 'owner', label: 'Unassigned work', penalty: unownedPenalty, max: 10, detail: `${unowned.length} open issue${unowned.length === 1 ? '' : 's'} with no assignee` });
  if (unowned.length >= 3) warnings.push(`${unowned.length} open issues have no assignee.`);

  const penalty = factors.reduce((s, f) => s + f.penalty, 0);
  const score = Math.max(0, 100 - penalty);
  const level = score >= 75 ? 'healthy' : score >= 50 ? 'at-risk' : 'critical';
  return { score, level, factors, warnings, scope, done, elapsed: round(elapsed, 2) };
};

/* ---------- 4. Workload ---------- */

const PRIORITY_RANK = { low: 0, medium: 1, high: 2, urgent: 3 };

export const buildWorkload = (issues, members, now = new Date()) => {
  const open = issues.filter((i) => isLeaf(i) && i.status !== 'done');
  const recentDone = issues.filter((i) => isLeaf(i) && i.status === 'done' && i.completedAt && ms(now) - ms(i.completedAt) <= 14 * DAY);
  const people = members.map((m) => {
    const mine = open.filter((i) => i.assignee === m._id);
    const points = mine.reduce((s, i) => s + (i.storyPoints || 0), 0);
    const wip = mine.filter((i) => ['in-progress', 'review'].includes(i.status)).length;
    const overdue = mine.filter((i) => i.dueDate && ms(i.dueDate) < ms(now)).length;
    const finished = recentDone.filter((i) => i.assignee === m._id);
    return {
      user: { _id: m._id, name: m.name },
      openIssues: mine.length,
      openPoints: points,
      wip,
      overdue,
      donePoints14d: finished.reduce((s, i) => s + (i.storyPoints || 0), 0),
      load: points + overdue * 3 + Math.max(0, wip - 2) * 2,
      issues: mine.map((i) => i._id),
    };
  });
  const loads = people.filter((p) => p.openIssues > 0).map((p) => p.load);
  const average = loads.length ? loads.reduce((a, b) => a + b, 0) / loads.length : 0;
  people.forEach((p) => {
    p.status = average && p.load > average * 1.5 && p.load >= 8 ? 'overloaded' : p.load < average * 0.5 ? 'light' : 'balanced';
  });

  // Suggest moving a not-yet-started issue from the busiest person to the lightest one.
  const suggestions = [];
  const sorted = [...people].sort((a, b) => b.load - a.load);
  const heavy = sorted.filter((p) => p.status === 'overloaded');
  const light = [...sorted].reverse().filter((p) => p.status !== 'overloaded');
  const taken = new Set();
  heavy.forEach((h, idx) => {
    const target = light[idx % Math.max(1, light.length)];
    if (!target) return;
    const candidates = open
      .filter((i) => i.assignee === h.user._id && i.status === 'todo' && !taken.has(i._id))
      .sort((a, b) => (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1) || (b.storyPoints || 0) - (a.storyPoints || 0));
    const pick = candidates[0];
    if (pick) {
      taken.add(pick._id);
      suggestions.push({
        issue: { _id: pick._id, key: pick.key, title: pick.title, points: pick.storyPoints || 0 },
        from: h.user,
        to: target.user,
        reason: `${h.user.name} carries ${h.openPoints} pts (${h.wip} in flight) while ${target.user.name} has ${target.openPoints}.`,
      });
    }
  });
  return { average: round(average, 1), people: people.sort((a, b) => b.load - a.load), suggestions };
};

/* ---------- 5. Flow ---------- */

export const buildFlow = (issues, now = new Date()) => {
  const leaves = issues.filter(isLeaf);
  const done = leaves.filter((i) => i.status === 'done' && i.completedAt);
  const startedAt = (i) => {
    const e = (i.history || []).find((h) => h.field === 'status' && h.to === 'in-progress');
    return e ? ms(e.at) : null;
  };
  const days = (i) => Math.max(0, (ms(i.completedAt) - ms(i.createdAt)) / DAY);
  const sortedLead = done.map(days).sort((a, b) => a - b);
  const cutoff = ms(now) - 90 * DAY;
  const points = done
    .filter((i) => ms(i.completedAt) >= cutoff)
    .map((i) => ({ _id: i._id, key: i.key, title: i.title, date: isoDay(i.completedAt), days: round(days(i), 1), cycle: startedAt(i) ? round((ms(i.completedAt) - startedAt(i)) / DAY, 1) : null }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-300);

  // Cumulative flow: everything ever created vs everything finished, per day for 60 days.
  const span = 60;
  const today = ms(isoDay(now));
  const cfd = Array.from({ length: span }, (_, n) => {
    const dayEnd = today - (span - 1 - n) * DAY + DAY - 1;
    const created = leaves.filter((i) => ms(i.createdAt) <= dayEnd).length;
    const finished = leaves.filter((i) => i.status === 'done' && i.completedAt && ms(i.completedAt) <= dayEnd).length;
    return { date: isoDay(dayEnd), done: finished, open: created - finished };
  });

  const p85 = percentile(sortedLead, 85);
  const ageing = leaves
    .filter((i) => ['in-progress', 'review'].includes(i.status))
    .map((i) => ({
      _id: i._id,
      key: i.key,
      title: i.title,
      status: i.status,
      assignee: i.assigneeName || null,
      days: Math.floor(idleDays(i, now)),
    }))
    .sort((a, b) => b.days - a.days)
    .slice(0, 12)
    .map((i) => ({ ...i, stale: i.days >= 5 || (p85 !== null && i.days > p85) }));

  return {
    leadTime: { p50: round(percentile(sortedLead, 50) ?? 0, 1), p85: round(p85 ?? 0, 1), p95: round(percentile(sortedLead, 95) ?? 0, 1), sample: sortedLead.length },
    points,
    cfd,
    ageing,
    wip: leaves.filter((i) => i.status === 'in-progress').length,
  };
};

/* ---------- 3. Dependencies ---------- */

export const buildGraph = (issues) => {
  const byId = new Map(issues.map((i) => [String(i._id), i]));
  const edges = [];
  const blocks = new Map(); // blocker -> issues it blocks
  issues.forEach((i) =>
    (i.blockedBy || []).forEach((b) => {
      const from = String(b);
      if (!byId.has(from)) return;
      edges.push({ from, to: String(i._id) });
      blocks.set(from, [...(blocks.get(from) || []), String(i._id)]);
    })
  );
  // Unfinished issues that sit behind each blocker, counted transitively.
  const downstream = (id, seen = new Set()) => {
    (blocks.get(id) || []).forEach((next) => {
      if (seen.has(next)) return;
      seen.add(next);
      downstream(next, seen);
    });
    return seen;
  };
  const linked = new Set(edges.flatMap((e) => [e.from, e.to]));
  const nodes = [...linked].map((id) => {
    const i = byId.get(id);
    const waiting = [...downstream(id)].filter((d) => byId.get(d).status !== 'done');
    return {
      _id: id,
      key: i.key,
      title: i.title,
      type: i.type,
      status: i.status,
      assignee: i.assigneeName || null,
      blockedNow: i.status !== 'done' && openBlockers(i, byId).length > 0,
      blockedBy: (i.blockedBy || []).map(String),
      waiting: i.status === 'done' ? 0 : waiting.length,
    };
  });

  // Critical path: the longest chain of unfinished issues, each waiting on the one before it.
  const memo = new Map();
  const longest = (id) => {
    if (memo.has(id)) return memo.get(id);
    const nexts = (blocks.get(id) || []).filter((n) => byId.get(n).status !== 'done');
    let best = [];
    nexts.forEach((n) => {
      const chain = longest(n);
      if (chain.length > best.length) best = chain;
    });
    memo.set(id, [id, ...best]);
    return memo.get(id);
  };
  let critical = [];
  nodes.filter((n) => n.status !== 'done').forEach((n) => {
    const chain = longest(n._id);
    if (chain.length > critical.length) critical = chain;
  });
  const topBlockers = nodes
    .filter((n) => n.status !== 'done' && n.waiting > 0)
    .sort((a, b) => b.waiting - a.waiting)
    .slice(0, 5)
    .map((n) => ({ _id: n._id, key: n.key, title: n.title, status: n.status, waiting: n.waiting }));

  // Layers for drawing: a node sits one column right of the deepest blocker feeding it.
  const depth = new Map();
  const layer = (id, trail = new Set()) => {
    if (depth.has(id)) return depth.get(id);
    if (trail.has(id)) return 0;
    trail.add(id);
    const parents = (byId.get(id).blockedBy || []).map(String).filter((p) => byId.has(p));
    const d = parents.length ? 1 + Math.max(...parents.map((p) => layer(p, trail))) : 0;
    depth.set(id, d);
    return d;
  };
  nodes.forEach((n) => {
    n.layer = layer(n._id);
  });
  return { nodes, edges, critical, topBlockers, blockedCount: nodes.filter((n) => n.blockedNow).length };
};

/* ---------- 8. Stand-up and retro ---------- */

export const buildStandup = (issues, now = new Date(), days = 1) => {
  const since = ms(now) - days * DAY;
  const leaves = issues.filter((i) => i.type !== 'epic');
  const byId = new Map(issues.map((i) => [String(i._id), i]));
  const who = (i) => i.assigneeName || 'Unassigned';
  const finished = leaves.filter((i) => i.status === 'done' && i.completedAt && ms(i.completedAt) >= since);
  const started = leaves.filter((i) => (i.history || []).some((h) => h.field === 'status' && h.to === 'in-progress' && ms(h.at) >= since) && i.status !== 'done');
  const inFlight = leaves.filter((i) => ['in-progress', 'review'].includes(i.status));
  const blocked = leaves.filter((i) => i.status !== 'done' && openBlockers(i, byId).length);
  const soon = leaves.filter((i) => i.status !== 'done' && i.dueDate && ms(i.dueDate) <= ms(now) + 3 * DAY);
  const line = (i) => ({ _id: i._id, key: i.key, title: i.title, person: who(i), status: i.status });
  const section = (title, list) => ({ title, items: list.map(line) });
  const sections = [
    section('Finished', finished),
    section('Started', started),
    section('In flight', inFlight),
    section('Blocked', blocked),
    section('Due soon or overdue', soon),
  ];
  const text = [
    `Stand-up, last ${days} day${days === 1 ? '' : 's'}`,
    ...sections.map((s) => `\n${s.title} (${s.items.length})\n${s.items.map((i) => `- ${i.key} ${i.title} (${i.person})`).join('\n') || '- nothing'}`),
  ].join('\n');
  return { days, sections, text };
};

export const buildRetro = (sprint, issues, now = new Date()) => {
  const work = issues.filter((i) => i.type !== 'epic');
  const done = work.filter((i) => i.status === 'done');
  const summary = sprint.report || {};
  const committedIssues = sprint.committedIssues ?? summary.totalIssues ?? work.length;
  const committedPoints = sprint.committedPoints ?? summary.totalPoints ?? 0;
  const completedPoints = summary.completedPoints ?? done.reduce((s, i) => s + (i.storyPoints || 0), 0);
  const scopePoints = summary.totalPoints ?? work.reduce((s, i) => s + (i.storyPoints || 0), 0);
  const carried = Math.max(0, (summary.totalIssues ?? work.length) - done.length);
  const rate = scopePoints ? completedPoints / scopePoints : done.length / Math.max(1, work.length);
  const addedMid = work.filter((i) => i.sprintAddedAt && sprint.startedAt && ms(i.sprintAddedAt) > ms(sprint.startedAt) + DAY).length;

  const lead = done.filter((i) => i.completedAt && i.createdAt).map((i) => ({ i, d: (ms(i.completedAt) - ms(i.createdAt)) / DAY }));
  const slowest = [...lead].sort((a, b) => b.d - a.d).slice(0, 3).map(({ i, d }) => ({ _id: i._id, key: i.key, title: i.title, days: round(d, 1) }));
  const biggest = [...done].sort((a, b) => (b.storyPoints || 0) - (a.storyPoints || 0)).slice(0, 3).map((i) => ({ _id: i._id, key: i.key, title: i.title, points: i.storyPoints || 0 }));
  const byPerson = new Map();
  done.forEach((i) => byPerson.set(i.assigneeName || 'Unassigned', (byPerson.get(i.assigneeName || 'Unassigned') || 0) + (i.storyPoints || 1)));
  const contributors = [...byPerson.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, points]) => ({ name, points }));
  const bugs = done.filter((i) => i.type === 'bug').length;

  const wentWell = [];
  const toImprove = [];
  const actions = [];
  if (rate >= 0.85) wentWell.push(`Delivered ${Math.round(rate * 100)}% of the sprint scope.`);
  if (bugs) wentWell.push(`Fixed ${bugs} bug${bugs === 1 ? '' : 's'}.`);
  if (contributors[0]) wentWell.push(`${contributors[0].name} led delivery with ${contributors[0].points} pts.`);
  if (rate < 0.7) {
    toImprove.push(`Only ${Math.round(rate * 100)}% of the scope was finished.`);
    actions.push('Plan fewer points next sprint, or split large stories before committing.');
  }
  if (carried > 0) toImprove.push(`${carried} issue${carried === 1 ? '' : 's'} carried over unfinished.`);
  if (committedPoints && scopePoints > committedPoints * 1.2) {
    toImprove.push(`Scope grew from ${committedPoints} to ${scopePoints} pts during the sprint.`);
    actions.push('Hold new requests for the next planning session unless they replace committed work.');
  }
  if (addedMid >= 3) actions.push(`${addedMid} issues joined mid-sprint: agree an explicit "swap, don't add" rule.`);
  if (slowest[0] && slowest[0].days > 20) {
    toImprove.push(`${slowest[0].key} took ${slowest[0].days} days from creation to done.`);
    actions.push(`Review why ${slowest[0].key} took so long and whether it should have been split.`);
  }
  if (!wentWell.length) wentWell.push('The team kept the board up to date.');
  if (!toImprove.length) toImprove.push('Nothing stood out. Keep the same rhythm.');
  if (!actions.length) actions.push('Repeat the same planning approach next sprint.');

  return {
    sprint: { _id: sprint._id, name: sprint.name, goal: sprint.goal, status: sprint.status },
    stats: { committedPoints, scopePoints, completedPoints, committedIssues, completedIssues: done.length, carried, addedMid, rate: round(rate, 2) },
    contributors,
    biggest,
    slowest,
    wentWell,
    toImprove,
    actions,
    generatedAt: new Date(now).toISOString(),
  };
};

/* ---------- 9. Time travel ---------- */

// Status of one issue at a moment in the past, or null if it did not exist yet.
export const statusAt = (issue, when) => {
  const t = ms(when);
  if (ms(issue.createdAt) > t) return null;
  const moves = (issue.history || []).filter((h) => h.field === 'status' && ms(h.at) <= t).sort((a, b) => ms(a.at) - ms(b.at));
  if (moves.length) return moves[moves.length - 1].to;
  if ((issue.history || []).some((h) => h.field === 'status')) return 'todo'; // moved only after `when`
  if (issue.status === 'done') return issue.completedAt && ms(issue.completedAt) <= t ? 'done' : 'todo';
  // Without an audit trail, trust the current status only if the issue has not been touched since.
  return ms(issue.updatedAt) <= t ? issue.status : 'todo';
};

export const buildTimeTravel = (issues, when) => {
  const rows = issues
    .filter((i) => i.type !== 'epic')
    .map((i) => ({ i, status: statusAt(i, when) }))
    .filter((r) => r.status)
    .map(({ i, status }) => ({ _id: i._id, key: i.key, title: i.title, type: i.type, status, assignee: i.assigneeName || null, points: i.storyPoints || 0 }));
  const counts = { todo: 0, 'in-progress': 0, review: 0, done: 0 };
  rows.forEach((r) => {
    counts[r.status] += 1;
  });
  return { date: isoDay(when), counts, issues: rows };
};
