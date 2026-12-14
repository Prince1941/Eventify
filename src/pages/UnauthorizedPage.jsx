import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';

export default function UnauthorizedPage() {
  const { user } = useAuth();
  const homePath = user?.role === 'admin' ? '/admin' : '/student';

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="max-w-md rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-lg shadow-slate-900/5">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 ring-1 ring-red-100">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Access Restricted</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Your current role (<span className="font-semibold">{user?.role}</span>)
          does not have permission to view this page.
        </p>
        <Link to={homePath} className="mt-6 inline-block">
          <Button variant="primary">Go to My Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
