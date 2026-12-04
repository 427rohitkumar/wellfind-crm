import { useState, useRef, useEffect, useMemo, startTransition } from 'react';
import { PersonAvatar } from '@/components/ui/PersonAvatar';
import { NotificationBell } from './NotificationBell';
import { roleLabel as roleLabelOf, homeForRole, ROLE_LABELS, ALL_ROLES } from '@/services/roles';
import { GlobalSearch } from './GlobalSearch';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAppShell } from '../../context/AppShellContext';
import { useAuth } from '@/hooks/useAuth';
import {
  ShieldCheck,
  BookOpen,
  GraduationCap,
  Users,
  Repeat,
  Check,
  ClipboardCheck,
  FileText,
} from 'lucide-react';

export function Navbar() {
  const { isSidebarCollapsed, toggleSidebar } = useAppShell();
  const { user, activeRole, switchActiveRole, logout } = useAuth();
  const navigate = useNavigate();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [roleSwitcherOpen, setRoleSwitcherOpen] = useState(false);

  const userMenuRef = useRef(null);
  const roleSwitcherRef = useRef(null);

  const currentRole = activeRole || user?.activeRole || user?.role || 'super_admin';
  const isTeacher = currentRole === 'teacher';
  const isStudent = currentRole === 'student';
  const isCourseManager = currentRole === 'course_manager';

  const displayName = useMemo(() => {
    if (user?.name) return user.name;
    if (user?.email) {
      const emailName = user.email.split('@')[0];
      return emailName;
    }
    return 'Admin';
  }, [user]);

  const userEmail = useMemo(() => {
    return user?.email || 'admin@wellfind.academy';
  }, [user]);

  const currentRoleLabel = useMemo(() => roleLabelOf(currentRole) || 'Super Admin', [currentRole]);

  // Determine all valid roles assigned to this user (admin/staff, teacher, student)
  const availableRoles = useMemo(() => {
    if (!user) return [];
    const assigned = Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : (user.role ? [user.role] : []);
    const validRoles = assigned.filter((r) => ALL_ROLES.includes(r));
    return Array.from(new Set(validRoles));
  }, [user]);

  // Show switcher whenever user has MORE THAN ONE role assigned
  const canSwitchRoles = availableRoles.length > 1;

  const handleRoleSelect = (newRole) => {
    if (newRole === currentRole) {
      setRoleSwitcherOpen(false);
      return;
    }
    setRoleSwitcherOpen(false);
    setUserMenuOpen(false);
    const destination = homeForRole(newRole) || '/admin';
    // Batch role state update + route navigation in one transition so RequireModule on the
    // previous route never renders a transient 403 redirect before navigation commits.
    startTransition(() => {
      switchActiveRole(newRole);
      navigate(destination, { replace: true });
    });
  };

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate('/');
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
      if (roleSwitcherRef.current && !roleSwitcherRef.current.contains(event.target)) {
        setRoleSwitcherOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        setRoleSwitcherOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const getRoleIcon = (r) => {
    if (r === 'super_admin') return <ShieldCheck size={14} className="text-primary" />;
    if (r === 'assessment_manager') return <ClipboardCheck size={14} className="text-info" />;
    if (r === 'course_manager') return <BookOpen size={14} className="text-info" />;
    if (r === 'content_manager') return <FileText size={14} className="text-info" />;
    if (r === 'teacher') return <GraduationCap size={14} className="text-success" />;
    if (r === 'student') return <Users size={14} className="text-warning" />;
    return <ShieldCheck size={14} />;
  };

  return (
    <header className="navbar" role="banner">
      {/* Sidebar toggle button (hamburger) */}
      <button
        type="button"
        className="button button--ghost button--neutral button--icon-only button--flush-start"
        onClick={toggleSidebar}
        aria-expanded={!isSidebarCollapsed}
        aria-label="Toggle sidebar"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="1em"
          height="1em"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.5"
            d="M20 7H4m16 5H4m16 5H4"
          />
        </svg>
      </button>

      {/* Global search (admin & course manager) */}
      {!isTeacher && !isStudent && <GlobalSearch />}

      {/* Right actions */}
      <div className="ms-auto flex items-center">
        <div className="flex gap-2 sm:gap-3 items-center">
          
          {/* Active Role Switcher Pill in Top Bar */}
          {canSwitchRoles && (
            <div className="relative" ref={roleSwitcherRef}>
              <button
                type="button"
                onClick={() => setRoleSwitcherOpen((prev) => !prev)}
                className="button button--ghost button--sm"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 10px',
                  borderRadius: 20,
                  fontSize: 12,
                  fontWeight: 600,
                  background: isCourseManager
                    ? 'rgba(37, 99, 235, 0.08)'
                    : 'var(--color-card-muted, rgba(0,0,0,0.04))',
                  border: isCourseManager
                    ? '1px solid rgba(37, 99, 235, 0.3)'
                    : '1px solid var(--color-border)',
                  color: isCourseManager ? '#2563eb' : 'var(--color-foreground)',
                }}
                title="Click to switch portal / role"
              >
                {getRoleIcon(currentRole)}
                <span className="hidden sm:inline">{currentRoleLabel}</span>
                <Repeat size={12} style={{ opacity: 0.6 }} />
              </button>

              {roleSwitcherOpen && (
                <div
                  className="navbar-profile-dropdown"
                  style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    marginTop: 6,
                    width: 240,
                    zIndex: 100,
                  }}
                  role="menu"
                >
                  <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--color-border)' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-muted-foreground)', letterSpacing: '0.05em' }}>
                      Switch Workspace / Role
                    </span>
                  </div>
                  <div style={{ padding: '4px 0' }}>
                    {availableRoles.map((r) => {
                      const isActive = r === currentRole;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleRoleSelect(r)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            background: isActive ? 'rgba(37, 99, 235, 0.06)' : 'transparent',
                            border: 'none',
                            textAlign: 'left',
                            cursor: 'pointer',
                            fontSize: 13,
                            fontWeight: isActive ? 600 : 400,
                            color: isActive ? '#2563eb' : 'var(--color-foreground)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {getRoleIcon(r)}
                            <span>{ROLE_LABELS[r] || r}</span>
                          </div>
                          {isActive && <Check size={14} className="text-primary" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <NotificationBell enabled={!isTeacher && !isStudent} />

          {/* User Menu */}
          <div className="relative menu" ref={userMenuRef}>
            <button
              type="button"
              className="navbar-user-btn"
              data-state={userMenuOpen ? 'open' : 'closed'}
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
              onClick={() => {
                setUserMenuOpen((prev) => !prev);
              }}
            >
              <span className="hidden sm:inline font-medium text-sm text-foreground">
                {displayName}
              </span>
              <PersonAvatar src={user?.avatar} name={displayName} size={32} />
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="1em"
                height="1em"
                viewBox="0 0 24 24"
                aria-hidden="true"
                style={{
                  transform: userMenuOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.15s ease',
                  color: 'var(--color-muted-foreground)',
                }}
              >
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                  d="m19 9l-7 6l-7-6"
                />
              </svg>
            </button>

            {userMenuOpen && (
              <div
                className="navbar-profile-dropdown"
                data-state="open"
                role="menu"
              >
                {/* User Identity Section */}
                <div className="navbar-profile-header">
                  <div className="navbar-profile-email" title={userEmail}>
                    {userEmail}
                  </div>
                  {currentRoleLabel && (
                    <div className="navbar-profile-role-wrapper">
                      <span className="navbar-profile-role-badge">
                        {currentRoleLabel}
                      </span>
                    </div>
                  )}
                </div>

                {/* Profile Option */}
                <NavLink
                  to={isStudent ? '/student/profile' : isTeacher ? '/teacher/profile' : '/admin/profile'}
                  className="navbar-profile-item"
                  role="menuitem"
                  onClick={() => setUserMenuOpen(false)}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="1em"
                    height="1em"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <g fill="none" stroke="currentColor" strokeWidth="1.5">
                      <circle cx="12" cy="6" r="4" />
                      <path d="M20 17.5c0 2.485 0 4.5-8 4.5s-8-2.015-8-4.5S7.582 13 12 13s8 2.015 8 4.5Z" />
                    </g>
                  </svg>
                  <span>Profile</span>
                </NavLink>

                {/* If multiple roles available, show Switch Option in profile menu too */}
                {canSwitchRoles && (
                  <>
                    <hr className="navbar-profile-divider" />
                    <div style={{ padding: '6px 12px 2px' }}>
                      <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-muted-foreground)' }}>
                        Switch Admin Role
                      </span>
                    </div>
                    {availableRoles.map((r) => {
                      const isActive = r === currentRole;
                      return (
                        <button
                          key={`menu-${r}`}
                          type="button"
                          className="navbar-profile-item"
                          onClick={() => handleRoleSelect(r)}
                          style={{
                            fontWeight: isActive ? 600 : 400,
                            color: isActive ? '#2563eb' : 'inherit',
                          }}
                        >
                          {getRoleIcon(r)}
                          <span>Switch to {ROLE_LABELS[r] || r}</span>
                        </button>
                      );
                    })}
                  </>
                )}

                {/* Subtle Divider */}
                <hr className="navbar-profile-divider" />

                {/* Log out Option */}
                <button
                  type="button"
                  className="navbar-profile-item navbar-profile-item--danger"
                  role="menuitem"
                  onClick={handleLogout}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="1em"
                    height="1em"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
                      <path d="M9.002 7c.012-2.175.109-3.353.877-4.121C10.758 2 12.172 2 15 2h1c2.829 0 4.243 0 5.122.879C22 3.757 22 5.172 22 8v8c0 2.828 0 4.243-.878 5.121C20.242 22 18.829 22 16 22h-1c-2.828 0-4.242 0-5.121-.879c-.768-.768-.865-1.946-.877-4.121" />
                      <path strokeLinejoin="round" d="M15 12H2m0 0l3.5-3M2 12l3.5 3" />
                    </g>
                  </svg>
                  <span>Log out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
