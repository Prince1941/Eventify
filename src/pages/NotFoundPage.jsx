import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="max-w-md rounded-2xl border border-slate-200/90 bg-white p-8 text-center shadow-lg shadow-slate-900/5">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
          <Compass className="h-6 w-6" />
        </div>
        <p className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
          404 Error
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The page you are looking for does not exist in Eventify.
        </p>
        <Link to="/" className="mt-6 inline-block">
          <Button variant="primary">Back to Home</Button>
        </Link>
      </div>
    </div>
  );
}
