import { ClipboardList, FileStack, LayoutDashboard, LogOut, Shield, UserRound } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Logo } from '../components/common/Logo.jsx';
import { logout } from '../store/authSlice.js';

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
    isActive ? 'bg-moss text-white' : 'text-ink/65 hover:bg-sand/60 hover:text-ink'
  }`;

export function AppLayout() {
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="border-b border-sand bg-white/80 p-5 backdrop-blur lg:min-h-screen lg:border-b-0 lg:border-r">
        <Logo />
        <nav className="mt-8 grid grid-cols-2 gap-2 lg:grid-cols-1">
          <NavLink to="/app" end className={linkClass}>
            <LayoutDashboard size={18} /> Dashboard
          </NavLink>
          <NavLink to="/app/forms" className={linkClass}>
            <FileStack size={18} /> My forms
          </NavLink>
          <NavLink to="/app/submissions" className={linkClass}>
            <ClipboardList size={18} /> Responses
          </NavLink>
          {user?.role === 'admin' && (
            <NavLink to="/app/admin" className={linkClass}>
              <Shield size={18} /> Admin
            </NavLink>
          )}
        </nav>
        <div className="mt-8 border-t border-sand pt-5 lg:fixed lg:bottom-5 lg:w-[208px]">
          <div className="flex items-center gap-3 rounded-xl bg-cream p-3">
            <UserRound size={18} className="text-moss" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{user?.name}</div>
              <div className="truncate text-xs text-ink/50">{user?.email}</div>
            </div>
            <button aria-label="Log out" onClick={() => dispatch(logout())}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 p-4 sm:p-7 lg:p-9">
        <Outlet />
      </main>
    </div>
  );
}
