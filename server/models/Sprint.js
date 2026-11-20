import mongoose from 'mongoose';

const sprintSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    goal: { type: String, default: '', maxlength: 500 },
    status: { type: String, enum: ['planned', 'active', 'completed'], default: 'planned' },
    startDate: Date,
    endDate: Date,
    // Snapshot taken when the sprint starts, used as the burndown's starting commitment and for velocity.
    startedAt: Date,
    committedPoints: Number,
    committedIssues: Number,
    completedAt: Date,
    // Snapshot taken on completion: totals plus the full burndown, since open issues move out afterwards.
    report: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

sprintSchema.index({ project: 1, status: 1 });

export default mongoose.model('Sprint', sprintSchema);
