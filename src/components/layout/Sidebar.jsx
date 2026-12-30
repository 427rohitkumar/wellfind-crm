import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAppShell } from '../../context/AppShellContext';
import { useEnquiryCounts } from '../../context/EnquiryCountContext';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { getMyApplication, listMyAllocations } from '@/services/teacherPortalService';
import { listMyTests } from '@/services/teachingService';
import { BarChart3, History, Inbox, ClipboardCheck, ClipboardList, FlaskConical, Mail, MapPin, IndianRupee, Landmark, LayoutDashboard, MessageSquare, Newspaper, Settings, ShieldCheck, Terminal, UserRound, Users, Wallet, BookOpen, PlusCircle, TrendingUp, Layers, FileText, GraduationCap, Award } from 'lucide-react';
import { clsx } from 'clsx';
import { InstallPwaButton } from './InstallPwaButton';

function StudentMenu() {
  const items = [
    { to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/student/courses', label: 'My Courses', icon: BookOpen },
    { to: '/student/tuition', label: 'Offline Tuitions', icon: Users },
    { to: '/student/profile', label: 'My Profile', icon: UserRound },
  ];
  return (
    <nav className="sidebar__menu" aria-label="Student menu">
      <div className="sidebar__group">
        <span className="sidebar__group-title">Student Portal</span>
        <ul className="sidebar__list" role="menubar">
          {items.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="sidebar__item" role="none">
              <NavLink to={to} end={end} className="sidebar__button" role="menuitem" title={label}>
                <Icon className="sidebar__icon" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function TeacherMenu() {
  const location = useLocation();
  const [approved, setApproved] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [testCount, setTestCount] = useState(0);

  useEffect(() => {
    let alive = true;
    const sync = () => {
      getMyApplication()
        .then((app) => {
          if (alive) setApproved(Boolean(app?.approved && app?.status === 'approved'));
        })
        .catch(() => {});
    };
    const onApprovalEvent = (e) => {
      if (alive) setApproved(Boolean(e?.detail?.approved));
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };

    sync();
    window.addEventListener('wf:teacher-approval', onApprovalEvent);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', onVisible);
    const timer = !approved
      ? setInterval(() => {
          if (document.visibilityState === 'visible') sync();
        }, 5000)
      : null;

    return () => {
      alive = false;
      window.removeEventListener('wf:teacher-approval', onApprovalEvent);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', onVisible);
      if (timer) clearInterval(timer);
    };
  }, [approved, location.pathname]);

  useEffect(() => {
    if (!approved) return undefined;
    let alive = true;
    const loadCounts = () => {
      listMyAllocations({ status: 'assigned', limit: 100 })
        .then((res) => {
          if (!alive) return;
          const docs = res?.docs || [];
          setPendingCount(docs.filter((a) => a.status === 'assigned').length);
        })
        .catch(() => {});
      listMyTests()
        .then((res) => {
          if (!alive) return;
          const docs = res?.docs || [];
          setTestCount(
            docs.filter((t) => t.canEnterResult || ['scheduled', 'tester_assigned', 'in_progress'].includes(t.status)).length,
          );
        })
        .catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadCounts();
    };
    loadCounts();
    window.addEventListener('wf:teacher-allocations', loadCounts);
    window.addEventListener('wf:teacher-tests', loadCounts);
    window.addEventListener('focus', loadCounts);
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadCounts();
    }, 20000);
    return () => {
      alive = false;
      window.removeEventListener('wf:teacher-allocations', loadCounts);
      window.removeEventListener('wf:teacher-tests', loadCounts);
      window.removeEventListener('focus', loadCounts);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(timer);
    };
  }, [approved]);

  const groups = [
    {
      title: 'Overview',
      items: [
        { to: '/teacher', label: 'Dashboard', icon: LayoutDashboard, end: true },
        ...(approved
          ? [{ to: '/teacher/requirements', label: 'Requirements', icon: Inbox, badge: pendingCount }]
          : [{ to: '/teacher/application', label: 'Application Status', icon: ClipboardList }]),
      ],
    },
    ...(approved
      ? [
          {
            title: 'Teaching',
            items: [
              { to: '/teacher/students', label: 'My Students', icon: Users },
              { to: '/teacher/tests', label: 'Entry Tests', icon: ClipboardCheck, badge: testCount },
              { to: '/teacher/test-papers', label: 'Test Papers', icon: FileText },
              { to: '/teacher/study-books', label: 'Class Books', icon: BookOpen },
              { to: '/teacher/study-materials', label: 'Study Materials', icon: FileText },
              { to: '/teacher/history', label: 'Allocation History', icon: History },
            ],
          },
          {
            title: 'Payments & Fees',
            items: [
              { to: '/teacher/payouts', label: 'Payment Details', icon: Wallet },
              { to: '/teacher/fees', label: 'Fees & History', icon: IndianRupee },
            ],
          },
          {
            title: 'Account',
            items: [
              { to: '/teacher/profile', label: 'Profile', icon: UserRound },
              { to: '/teacher/application', label: 'Application Status', icon: ClipboardList },
            ],
          },
        ]
      : []),
  ];

  return (
    <nav className="sidebar__menu" aria-label="Teacher menu">
      {groups.map((group) => (
        <div key={group.title} className="sidebar__group">
          <span className="sidebar__group-title">{group.title}</span>
          <ul className="sidebar__list" role="menubar">
            {group.items.map(({ to, label, icon: Icon, end, badge }) => (
              <li key={to} className="sidebar__item" role="none">
                <NavLink to={to} end={end} className="sidebar__button" role="menuitem" title={label}>
                  <Icon className="sidebar__icon" />
                  <span>{label}</span>
                </NavLink>
                {badge > 0 && (
                  <span className="sidebar__item-action">
                    <span className="badge badge--primary" title="Pending requirements">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function AssessmentManagerMenu() {
  const { can } = usePermissions();
  const items = [
    { to: '/admin/assessment-dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/question-papers', label: 'Question Papers', icon: ClipboardCheck, end: true },
    { to: '/admin/question-papers/syllabus', label: 'Chapters', icon: BookOpen, end: true },
    ...(can('tests') ? [{ to: '/admin/tests', label: 'Check-up Tests', icon: ClipboardCheck, end: true }] : []),
    ...(can('tests', 'write') ? [{ to: '/admin/tests/assign', label: 'Book Check-up', icon: PlusCircle }] : []),
  ];
  return (
    <nav className="sidebar__menu" aria-label="Assessment Manager menu">
      <div className="sidebar__group">
        <span className="sidebar__group-title">Assessment Studio</span>
        <ul className="sidebar__list" role="menubar">
          {items.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="sidebar__item" role="none">
              <NavLink to={to} end={end} className="sidebar__button" role="menuitem" title={label}>
                <Icon className="sidebar__icon" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function CourseManagerMenu() {
  const items = [
    { to: '/admin/course-dashboard', label: 'Studio Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/courses', label: 'All Courses', icon: BookOpen, end: true },
    { to: '/admin/courses/create', label: 'Create Skill Course', icon: PlusCircle },
    { to: '/admin/courses/analytics', label: 'Sales & Analytics', icon: TrendingUp },
    { to: '/admin/courses/students', label: 'Students', icon: Users },
    { to: '/admin/courses/certificates', label: 'Certificates', icon: Award },
    { to: '/admin/courses/categories', label: 'Categories', icon: Layers },
  ];
  return (
    <nav className="sidebar__menu" aria-label="Course Manager menu">
      <div className="sidebar__group">
        <span className="sidebar__group-title">Course Studio</span>
        <ul className="sidebar__list" role="menubar">
          {items.map(({ to, label, icon: Icon, end }) => (
            <li key={to} className="sidebar__item" role="none">
              <NavLink to={to} end={end} className="sidebar__button" role="menuitem" title={label}>
                <Icon className="sidebar__icon" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function ContentManagerMenu() {
  const { pathname } = useLocation();
  const matches = (prefixes) =>
    prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  const groups = [
    {
      title: 'Overview',
      items: [
        {
          to: '/admin/content-dashboard',
          label: 'Dashboard',
          icon: LayoutDashboard,
          active: pathname === '/admin/content-dashboard',
        },
      ],
    },
    {
      title: 'Academic Library (Class 1–10)',
      items: [
        {
          to: '/admin/study-books',
          label: 'Syllabus & Books',
          icon: BookOpen,
          active: matches(['/admin/study-books']),
        },
        {
          to: '/admin/study-materials',
          label: 'Notes & PYQs',
          icon: FileText,
          active:
            matches(['/admin/study-materials']) &&
            !matches(['/admin/study-materials/question-bank', '/admin/study-materials/chapters']),
        },
        {
          to: '/admin/study-materials/question-bank',
          label: 'Question Bank & Tests',
          icon: ClipboardCheck,
          active: matches(['/admin/study-materials/question-bank', '/admin/question-papers']),
        },
      ],
    },
    {
      title: 'Taxonomy',
      items: [
        {
          to: '/admin/study-materials/chapters',
          label: 'Boards & Subjects',
          icon: Layers,
          active: matches(['/admin/study-materials/chapters']),
        },
      ],
    },
    {
      title: 'Courses & Blog',
      items: [
        {
          to: '/admin/study-courses',
          label: 'Course Material',
          icon: GraduationCap,
          active: matches(['/admin/study-courses']),
        },
        {
          to: '/admin/blogs',
          label: 'Public Blog',
          icon: Newspaper,
          active: matches(['/admin/blogs']),
        },
      ],
    },
  ];
  return (
    <nav className="sidebar__menu" aria-label="Content Manager menu">
      {groups.map((group) => (
        <div key={group.title} className="sidebar__group">
          <span className="sidebar__group-title">{group.title}</span>
          <ul className="sidebar__list" role="menubar">
            {group.items.map(({ to, label, icon: Icon, active }) => (
              <li key={to} className="sidebar__item" role="none">
                <NavLink
                  to={to}
                  end
                  className={clsx('sidebar__button', { active })}
                  aria-current={active ? 'page' : undefined}
                  role="menuitem"
                  title={label}
                >
                  <Icon className="sidebar__icon" />
                  <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar() {
  const { isSidebarCollapsed, isSidebarVisible, isMobile } = useAppShell();
  const { user, activeRole, logout } = useAuth();
  const { combinedUnreadTotal, error: countError } = useEnquiryCounts();
  const navigate = useNavigate();
  const location = useLocation();

  const currentRole = activeRole || user?.activeRole || user?.role;
  const isTeacher = currentRole === 'teacher';
  const isStudent = currentRole === 'student';
  const isCourseManager = currentRole === 'course_manager';
  const isAssessmentManager = currentRole === 'assessment_manager';
  const isContentManager = currentRole === 'content_manager';
  const { can } = usePermissions();
  const dashboardPath = isStudent
    ? '/student'
    : isTeacher
      ? '/teacher'
      : isAssessmentManager
        ? '/admin/assessment-dashboard'
        : isCourseManager
          ? '/admin/course-dashboard'
          : isContentManager
            ? '/admin/content-dashboard'
            : '/admin';

  const [reportsOpen, setReportsOpen] = useState(() => location.pathname.startsWith('/admin/payouts/reports'));
  const isCollapsed = isSidebarCollapsed && !isMobile;

  const handleLogout = async (e) => {
    e.preventDefault();
    await logout();
    navigate('/');
  };

  return (
    <aside
      className={clsx(
        'sidebar sidebar--lg sidebar--app',
        { 'is-collapsed': isCollapsed, 'is-visible': isSidebarVisible }
      )}
      data-stisla-sidebar
      data-collapsed={isCollapsed ? '' : undefined}
      aria-label="Main navigation"
    >
      <header className="sidebar__header">
        <NavLink to={dashboardPath} className="sidebar__brand" aria-label="Wellfind Academic">
          <img
            src="/blue-logo-wellfind.png"
            alt="Wellfind Academic"
            className="sidebar__brand-logo"
            style={{
              width: '38px',
              height: '38px',
              objectFit: 'contain',
              flexShrink: 0,
            }}
          />
          <span>Wellfind Academic</span>
        </NavLink>
      </header>

      <div className="sidebar__content">
        {isStudent ? (
          <StudentMenu />
        ) : isTeacher ? (
          <TeacherMenu />
        ) : isAssessmentManager ? (
          <AssessmentManagerMenu />
        ) : isCourseManager ? (
          <CourseManagerMenu />
        ) : isContentManager ? (
          <ContentManagerMenu />
        ) : (
        <nav className="sidebar__menu" aria-label="Main menu">
          {/* Group 1: Store */}
          <div className="sidebar__group">
            <span className="sidebar__group-title">Store</span>
            <ul className="sidebar__list" role="menubar">
              <li className="sidebar__item" role="none">
                <NavLink
                  to={dashboardPath}
                  end
                  className="sidebar__button"
                  role="menuitem"
                  title="Dashboard"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="1em"
                    height="1em"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="currentColor"
                      d="M2 6.5c0-2.121 0-3.182.659-3.841S4.379 2 6.5 2s3.182 0 3.841.659S11 4.379 11 6.5s0 3.182-.659 3.841S8.621 11 6.5 11s-3.182 0-3.841-.659S2 8.621 2 6.5m11 11c0-2.121 0-3.182.659-3.841S15.379 13 17.5 13s3.182 0 3.841.659S22 15.379 22 17.5s0 3.182-.659 3.841S19.621 22 17.5 22s-3.182 0-3.841-.659S13 19.621 13 17.5"
                      opacity=".5"
                    />
                    <path
                      fill="currentColor"
                      d="M2 17.5c0-2.121 0-3.182.659-3.841S4.379 13 6.5 13s3.182 0 3.841.659S11 15.379 11 17.5s0 3.182-.659 3.841S8.621 22 6.5 22s-3.182 0-3.841-.659S2 19.621 2 17.5m11-11c0-2.121 0-3.182.659-3.841S15.379 2 17.5 2s3.182 0 3.841.659S22 4.379 22 6.5s0 3.182-.659 3.841S19.621 11 17.5 11s-3.182 0-3.841-.659S13 8.621 13 6.5"
                    />
                  </svg>
                  <span>Dashboard</span>
                </NavLink>
              </li>

              {(can('teachers') || can('students')) && (
              <li className="sidebar__item" role="none">
                <NavLink
                  to="/admin/locations"
                  className="sidebar__button"
                  role="menuitem"
                  title="Locations"
                >
                  <MapPin className="sidebar__icon" />
                  <span>Locations</span>
                </NavLink>
              </li>
              )}

              {(can('student_inquiries') || can('teacher_inquiries')) && (
              <li className="sidebar__item" role="none">
                <NavLink
                  to="/admin/inquiries"
                  className="sidebar__button"
                  role="menuitem"
                  title="Inquiries"
                >
                  <MessageSquare className="sidebar__icon" />
                  <span>Inquiries</span>
                </NavLink>
                {countError ? (
                  <span className="sidebar__item-action">
                    <span
                      className="badge badge--danger"
                      title={`Failed to load unread count: ${countError}`}
                      aria-label="Error loading unread count"
                    >
                      !
                    </span>
                  </span>
                ) : combinedUnreadTotal > 0 ? (
                  <span className="sidebar__item-action">
                    <span className="badge badge--primary" title="Unread inquiries">
                      {combinedUnreadTotal}
                    </span>
                  </span>
                ) : null}
              </li>
              )}

            </ul>
          </div>

          {/* Group 2: Operations */}
          {(can('teachers') || can('students') || can('tests') || can('mail') || can('users')) && (
          <div className="sidebar__group">
            <span className="sidebar__group-title">Operations</span>
            <ul className="sidebar__list" role="menubar">
              {can('teachers') && (
              <li className="sidebar__item" role="none">
                <NavLink
                  to="/admin/teachers"
                  className="sidebar__button"
                  role="menuitem"
                  title="Teachers"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="1em"
                    height="1em"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="currentColor"
                      d="M12 3L1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9zm0 2.29L19.16 9L12 12.71L4.84 9zM17 15.9l-5 2.73l-5-2.73v-3.72l5 2.73l5-2.73z"
                    />
                  </svg>
                  <span>Teachers</span>
                </NavLink>
              </li>
              )}

              {can('students') && (
              <li className="sidebar__item" role="none">
                <NavLink
                  to="/admin/students"
                  className="sidebar__button"
                  role="menuitem"
                  title="Students & Pairs"
                >
                  <UserRound className="sidebar__icon" />
                  <span>Students &amp; Pairs</span>
                </NavLink>
              </li>
              )}

              {(can('teachers') || can('students')) && (
              <li className="sidebar__item" role="none">
                <NavLink
                  to="/admin/drop-offs"
                  className="sidebar__button"
                  role="menuitem"
                  title="Drop-Offs"
                >
                  <ClipboardList className="sidebar__icon" />
                  <span>Drop-Offs</span>
                </NavLink>
              </li>
              )}

              {can('teachers') && (
              <li className="sidebar__item" role="none">
                <NavLink
                  to="/admin/document-approvals"
                  className="sidebar__button"
                  role="menuitem"
                  title="Document Approvals"
                >
                  <ShieldCheck className="sidebar__icon" />
                  <span>Doc Approvals</span>
                </NavLink>
              </li>
              )}

              {can('tests') && (
              <li className="sidebar__item" role="none">
                <NavLink to="/admin/tests" className="sidebar__button" role="menuitem" title="Test Series">
                  <ClipboardCheck className="sidebar__icon" />
                  <span>Test Series</span>
                </NavLink>
              </li>
              )}

              {can('mail') && (
              <li className="sidebar__item" role="none">
                <NavLink to="/admin/mail" className="sidebar__button" role="menuitem" title="Mail">
                  <Mail className="sidebar__icon" />
                  <span>Mail</span>
                </NavLink>
              </li>
              )}

              {can('users') && (
              <li className="sidebar__item" role="none">
                <NavLink to="/admin/users" className="sidebar__button" role="menuitem" title="Users">
                  <ShieldCheck className="sidebar__icon" />
                  <span>Users</span>
                </NavLink>
              </li>
              )}
            </ul>
          </div>
          )}

          {/* Group 3: Insights */}
          {(can('payments') || can('business_finance')) && (
          <div className="sidebar__group">
            <span className="sidebar__group-title">Insights</span>
            <ul className="sidebar__list" role="menubar">
              {can('business_finance') && (
              <li className="sidebar__item" role="none">
                <NavLink
                  to="/admin/business-finance"
                  className="sidebar__button"
                  role="menuitem"
                  title="Business Finance"
                >
                  <Landmark className="sidebar__icon" />
                  <span>Business Finance</span>
                </NavLink>
              </li>
              )}
              {can('payments') && (
              <li
                className="sidebar__item"
                data-state={reportsOpen ? 'open' : 'closed'}
                role="none"
              >
                <NavLink
                  to="/admin/payouts/teacher-payments"
                  className="sidebar__button"
                  role="menuitem"
                  title="Payout"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="1em"
                    height="1em"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="currentColor"
                      d="M3.293 9.293C3 9.586 3 10.057 3 11v6c0 .943 0 1.414.293 1.707S4.057 19 5 19s1.414 0 1.707-.293S7 17.943 7 17v-6c0-.943 0-1.414-.293-1.707S5.943 9 5 9s-1.414 0-1.707.293"
                    />
                    <path
                      fill="currentColor"
                      d="M17.293 2.293C17 2.586 17 3.057 17 4v13c0 .943 0 1.414.293 1.707S18.057 19 19 19s1.414 0 1.707-.293S21 17.943 21 17V4c0-.943 0-1.414-.293-1.707S19.943 2 19 2s-1.414 0-1.707.293"
                      opacity=".4"
                    />
                    <path
                      fill="currentColor"
                      d="M10 7c0-.943 0-1.414.293-1.707S11.057 5 12 5s1.414 0 1.707.293S14 6.057 14 7v10c0 .943 0 1.414-.293 1.707S12.943 19 12 19s-1.414 0-1.707-.293S10 17.943 10 17z"
                      opacity=".7"
                    />
                    <path
                      fill="currentColor"
                      d="M3 21.25a.75.75 0 0 0 0 1.5h18a.75.75 0 0 0 0-1.5z"
                    />
                  </svg>
                  <span>Payout</span>
                </NavLink>
                <button
                  type="button"
                  className="sidebar__item-action"
                  data-stisla-sidebar-submenu-toggle
                  aria-expanded={reportsOpen}
                  aria-controls="nav-reports"
                  aria-label="Toggle Reports submenu"
                  onClick={(e) => {
                    e.preventDefault();
                    setReportsOpen((prev) => !prev);
                  }}
                >
                  <span className="sidebar__caret"></span>
                </button>
                <div className="sidebar__submenu" id="nav-reports">
                  <ul className="sidebar__list">
                    <li className="sidebar__item">
                      <NavLink to="/admin/payouts/teacher-payments" className="sidebar__button">
                        <span>Teacher Payouts</span>
                      </NavLink>
                    </li>
                    <li className="sidebar__item">
                      <NavLink to="/admin/payouts/reports" className="sidebar__button">
                        <span>Expense Payouts</span>
                      </NavLink>
                    </li>
                  </ul>
                </div>
              </li>
              )}
            </ul>
          </div>
          )}

          {can('analytics') && (
          <div className="sidebar__group">
            <span className="sidebar__group-title">Analytics</span>
            <ul className="sidebar__list" role="menubar">
              <li className="sidebar__item" role="none">
                <NavLink
                  to="/admin/google-analytics"
                  className="sidebar__button"
                  role="menuitem"
                  title="Google Analytics"
                >
                  <BarChart3 className="sidebar__icon" />
                  <span>Google Analytics</span>
                </NavLink>
              </li>
            </ul>
          </div>
          )}

          {currentRole === 'super_admin' && (
          <div className="sidebar__group">
            <span className="sidebar__group-title">System</span>
            <ul className="sidebar__list" role="menubar">
              <li className="sidebar__item" role="none">
                <NavLink
                  to="/admin/logs-audits"
                  className="sidebar__button"
                  role="menuitem"
                  title="Logs & Audits"
                >
                  <Terminal className="sidebar__icon" />
                  <span>Logs &amp; Audits</span>
                </NavLink>
              </li>
              <li className="sidebar__item" role="none">
                <NavLink
                  to="/admin/simulation-lab"
                  className="sidebar__button"
                  role="menuitem"
                  title="Simulation Lab"
                >
                  <FlaskConical className="sidebar__icon" />
                  <span>Simulation Lab</span>
                </NavLink>
              </li>
            </ul>
          </div>
          )}

        </nav>
        )}
      </div>

      <footer className="sidebar__footer">
        <ul className="sidebar__list" role="menubar">
          <InstallPwaButton collapsed={isSidebarCollapsed} />
          {currentRole === 'super_admin' && (
            <li className="sidebar__item" role="none">
              <NavLink
                to="/admin/settings"
                className="sidebar__button"
                role="menuitem"
                title="Settings & Territories"
              >
                <Settings className="sidebar__icon" />
                <span>Settings</span>
              </NavLink>
            </li>
          )}
          <li className="sidebar__item" role="none">
            <button
              type="button"
              onClick={handleLogout}
              className="sidebar__button w-full text-left cursor-pointer"
              role="menuitem"
              title="Log out"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="1em"
                height="1em"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M16 2h-1c-2.829 0-4.242 0-5.121.879S9 5.172 9 8v8c0 2.829 0 4.243.879 5.122c.878.878 2.292.878 5.119.878H16c2.828 0 4.242 0 5.121-.879C22 20.243 22 18.828 22 16V8c0-2.828 0-4.243-.879-5.121S18.828 2 16 2"
                  opacity=".5"
                />
                <path
                  fill="currentColor"
                  fillRule="evenodd"
                  d="M15.75 12a.75.75 0 0 0-.75-.75H4.027l1.961-1.68a.75.75 0 1 0-.976-1.14l-3.5 3a.75.75 0 0 0 0 1.14l3.5 3a.75.75 0 1 0 .976-1.14l-1.96-1.68H15a.75.75 0 0 0 .75-.75"
                  clipRule="evenodd"
                />
              </svg>
              <span>Log out</span>
            </button>
          </li>
        </ul>
        <div className="copyright">
          <hr
            className="separator my-3"
            style={{ '--separator-color': 'var(--sidebar-submenu-border-color)' }}
          />
          <p
            className="text-xs text-muted-foreground"
            style={{ '--link-color': 'var(--color-foreground)' }}
          >
            Powered by{' '}
            <a
              href="https://thebuilderstudio.in/"
              className="link"
              target="_blank"
              rel="noreferrer"
            >
              Builder Studio
            </a>
          </p>
        </div>
      </footer>
    </aside>
  );
}
