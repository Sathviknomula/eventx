import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { apiRequest } from '../api/client';
import Alert from './Alert';

export default function EditTeamModal({ isOpen, team, onClose, onSuccess }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && team) {
      setName(team.name || '');
      setDescription(team.description || '');
      setError('');
    }
  }, [isOpen, team]);

  if (!isOpen || !team) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest(`/api/teams/${team.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name, description }),
      });
      onSuccess?.(data);
      onClose?.();
    } catch (err) {
      setError(err.message || 'Unable to update team.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="card relative w-full max-w-md p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-xl font-semibold text-slate-900">Edit Team</h2>
        <p className="mt-1 text-sm text-slate-500">
          Update your team name and description. Only the team leader can save changes.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <Alert type="error" message={error} onClose={() => setError('')} />

          <div>
            <label className="label-text" htmlFor="edit-team-name">
              Team name *
            </label>
            <input
              id="edit-team-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              className="input-field"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="label-text" htmlFor="edit-team-desc">
              Description
            </label>
            <textarea
              id="edit-team-desc"
              rows={3}
              maxLength={300}
              className="input-field resize-none"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
