import { Link } from 'react-router-dom';
import { Zap } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2 font-medium text-slate-700">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-white">
            <Zap className="h-3.5 w-3.5" />
          </span>
          EventX
          <span className="font-normal text-slate-400">· Hackathon Registration & Team Management</span>
        </div>
        <div className="flex items-center gap-6">
          <Link to="/" className="transition hover:text-slate-900">
            Home
          </Link>
          <Link to="/events" className="transition hover:text-slate-900">
            Hackathons
          </Link>
          <Link to="/dashboard" className="transition hover:text-slate-900">
            Dashboard
          </Link>
        </div>
      </div>
    </footer>
  );
}
