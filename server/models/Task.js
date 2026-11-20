import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
  },
  { timestamps: true }
);

const decisionSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, maxlength: 300 },
    why: { type: String, default: '', trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

// One line per field change, so an issue has a full audit trail and the board can be replayed in time.
const historySchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    field: String,
    from: String,
    to: String,
  },
  { _id: false }
);

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '' },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    // Issue key such as FLOW-12, built from the project key and a per-project counter.
    key: String,
    number: Number,
    type: {
      type: String,
      enum: ['epic', 'story', 'task', 'bug', 'subtask'],
      default: 'task',
    },
    // Epics contain stories/tasks/bugs; those contain sub-tasks.
    parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
    sprint: { type: mongoose.Schema.Types.ObjectId, ref: 'Sprint' },
    storyPoints: { type: Number, min: 0, max: 100 },
    sprintAddedAt: Date,
    completedAt: Date,
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      enum: ['todo', 'in-progress', 'review', 'done'],
      default: 'todo',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    dueDate: Date,
    tags: [String],
    comments: [commentSchema],
    // Issues that must finish before this one can (dependency links).
    blockedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
    decisions: [decisionSchema],
    history: [historySchema],
  },
  { timestamps: true }
);

taskSchema.index({ project: 1, status: 1 });
taskSchema.index({ project: 1, type: 1 });
taskSchema.index({ parent: 1 });
taskSchema.index({ project: 1, sprint: 1 });
taskSchema.index({ assignee: 1 });

export default mongoose.model('Task', taskSchema);
