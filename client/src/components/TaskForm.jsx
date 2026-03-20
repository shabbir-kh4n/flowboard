import React, { useState } from 'react';

const EMPTY = { title: '', priority: 'medium', dueDate: '' };

const TaskForm = ({ onSubmit }) => {
  const [form, setForm] = useState(EMPTY);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    await onSubmit({ ...form, title: form.title.trim(), dueDate: form.dueDate || undefined });
    setForm(EMPTY);
  };

  return (
    <form className="task-form" onSubmit={handleSubmit}>
      <input name="title" placeholder="New task" value={form.title} onChange={handleChange} />
      <select name="priority" value={form.priority} onChange={handleChange}>
        <option value="low">Low</option>
        <option value="medium">Medium</option>
        <option value="high">High</option>
        <option value="urgent">Urgent</option>
      </select>
      <input name="dueDate" type="date" value={form.dueDate} onChange={handleChange} />
      <button type="submit">Add task</button>
    </form>
  );
};

export default TaskForm;
