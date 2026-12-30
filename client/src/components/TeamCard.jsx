import { useState } from 'react';
import {
  Copy,
  Check,
  RefreshCw,
  Pencil,
  Trash2,
  UserMinus,
  LogOut,
  Crown,
  Users,
} from 'lucide-react';
import { getInitials } from '../utils/format';

export default function TeamCard({
  team,
  currentUserId,
  onEdit,
  onRegenerateCode,
  onDelete,
  onRemoveMember,
  onLeaveTeam,
}) {
  const [copied, setCopied] = useState(false);
  const [busyAction, setBusyAction] = useState('');

  const isLeader = team.leader_id === currentUserId;

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(team.team_code);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = team.team_code;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback failed silently
    }
  };

  const runAction = async (key, fn) => {
    setBusyAction(key);
    try {
      await fn();
    } finally {
      setBusyAction('');
    }
  };

  return (
    <div className="card p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-slate-900">{team.name}</h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                isLeader
                  ? 'border border-blue-200 bg-blue-50 text-blue-700'
                  : 'border border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {isLeader && <Crown className="h-3 w-3" />}
              {isLeader ? 'Leader' : 'Member'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {team.event ? team.event.title : 'Hackathon Event'}
          </p>
          {team.description && (
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{team.description}</p>
          )}
        </div>

        {/* Action controls scoped by authorization */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isLeader ? (
            <>
              <button
                type="button"
                onClick={() => onEdit?.(team)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                disabled={busyAction === 'delete'}
                onClick={() => runAction('delete', () => onDelete?.(team))}
                className="btn-danger px-3 py-1.5 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {busyAction === 'delete' ? 'Deleting...' : 'Delete'}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busyAction === 'leave'}
              onClick={() => runAction('leave', () => onLeaveTeam?.(team))}
              className="btn-danger px-3 py-1.5 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              {busyAction === 'leave' ? 'Leaving...' : 'Leave Team'}
            </button>
          )}
        </div>
      </div>

      {/* Invite code box */}
      <div className="mt-5 flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Team Invite Code
          </p>
          <p className="mt-0.5 font-mono text-base font-semibold tracking-wider text-slate-900">
            {team.team_code}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Code
              </>
            )}
          </button>

          {isLeader && (
            <button
              type="button"
              disabled={busyAction === 'regen'}
              onClick={() => runAction('regen', () => onRegenerateCode?.(team))}
              className="btn-secondary px-3 py-1.5 text-xs"
              title="Generate a new invite code"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'regen' ? 'animate-spin' : ''}`} />
              Regenerate
            </button>
          )}
        </div>
      </div>

      {/* Member roster */}
      <div className="mt-5">
        <div className="mb-2.5 flex items-center justify-between text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" />
            Team Members
          </span>
          <span>
            {team.member_count || (team.members || []).length} / {team.max_members}
          </span>
        </div>

        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {(team.members || []).map((member) => {
            const memberIsLeader = member.role === 'leader' || member.user_id === team.leader_id;
            return (
              <li
                key={member.user_id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                    {getInitials(member.full_name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {member.full_name}
                      {member.user_id === currentUserId && (
                        <span className="ml-1.5 text-xs font-normal text-slate-400">(You)</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">{member.email}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      memberIsLeader
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {memberIsLeader ? 'Leader' : 'Member'}
                  </span>
                  {isLeader && !memberIsLeader && (
                    <button
                      type="button"
                      disabled={busyAction === `remove-${member.user_id}`}
                      onClick={() =>
                        runAction(`remove-${member.user_id}`, () =>
                          onRemoveMember?.(team, member)
                        )
                      }
                      className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      title={`Remove ${member.full_name}`}
                    >
                      <UserMinus className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
