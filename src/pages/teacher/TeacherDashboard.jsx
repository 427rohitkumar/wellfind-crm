import { useState } from 'react'
import { PageLoader } from '@/components/ui/Loaders'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BookOpen, CheckCircle2, ClipboardCheck, FileText, GraduationCap, IndianRupee, Layers, Link2, MapPin, RefreshCw,
  Upload, UserRound, Users, Wallet,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { CourseEnrollmentModal } from '@/pages/courses/CourseEnrollmentModal'
import { useAuth } from '@/hooks/useAuth'
import { Notice } from '@/pages/admin/adminUi'
import { useLoad } from '@/pages/admin/useLoad'
import { getMyApplication, getMyProfile, getMySkillCourses } from '@/services/teacherPortalService'
import TeacherOverview from './TeacherOverview'
import RegistrationRenewalCard from './RegistrationRenewalCard'
import { buildSteps, progressPercent, useAutoRefreshPendingApproval } from './teacherApplicationUtils'

function nextAction(app) {
  const docsDone = [app.documents.aadhaar, app.documents.qualification].filter((d) => d.uploaded).length
  const fee = app.registrationFee.status
  const locEligible = ['shortlisted', 'evaluation_completed', 'approved'].includes(app.status)
  const locSet = Boolean(app.baseLocation?.isSet)
  if (app.rejected) return { title: 'Application closed', text: 'Please contact the Wellfind team if you have any questions.', cta: null }
  if (locEligible && !locSet) {
    return {
      title: app.baseLocation?.updateRequest?.status === 'approved' ? 'Update your base location' : 'Set your current base location',
      text: 'Please capture and lock your current location and teaching radius. Next steps and student matching require this one-time setup.',
      cta: { to: '/teacher/application#location', label: 'Set location now' },
    }
  }
  if (app.approved) return { title: 'You are approved', text: 'Your teacher profile is active. Check your students and fees from the shortcuts below.', cta: null }
  if (['shortlisted', 'evaluation_completed'].includes(app.status) && fee === 'pending') {
    return { title: 'Pay the registration fee', text: `You are shortlisted. Pay the ₹${Number(app.registrationFee.amount).toLocaleString('en-IN')} registration fee to move to approval.`, cta: { to: '/teacher/application', label: 'Go to payment' } }
  }
  if (fee === 'submitted') return { title: 'Payment is being verified', text: 'We received your payment details and will confirm shortly.', cta: { to: '/teacher/application', label: 'View status' } }
  if (docsDone < 2) return { title: 'Upload your documents', text: `${docsDone} of 2 documents uploaded. Add your Aadhaar and degree certificate so we can verify your profile.`, cta: { to: '/teacher/application#documents', label: 'Upload documents' } }
  return { title: 'Your application is under review', text: 'Our team is reviewing your profile. We will contact you with the next steps.', cta: { to: '/teacher/application', label: 'View status' } }
}

function Stat({ icon: Icon, label, value, note, tone = 'primary' }) {
  return (
    <div className="wf-stat-card">
      <span className={`wf-stat-card__icon is-${tone}`}><Icon size={20} /></span>
      <div>
        <small>{label}</small>
        <b>{value}</b>
        {note && <span>{note}</span>}
      </div>
    </div>
  )
}

/** Teacher "Dashboard" tab: where the application stands, shortcuts and basic analytics. */
export default function TeacherDashboard() {
  const { user } = useAuth()
  const { data: app, loading: appLoading, error: appError, reload: reloadApp } = useLoad(
    () => getMyApplication().catch(() => null),
    [],
  )
  const { data: profile, reload: reloadProfile } = useLoad(
    () => getMyProfile().catch(() => null),
    [],
  )
  const { data: skillData, loading: skillLoading, reload: reloadSkills } = useLoad(
    () => getMySkillCourses().catch(() => ({ teacherCategory: 'normal', skills: [], assignedCourses: [] })),
    [],
  )
  const [spinning, setSpinning] = useState(false)
  const [showCourseLinkModal, setShowCourseLinkModal] = useState(false)

  const loading = appLoading && skillLoading
  const reload = () => {
    reloadApp()
    reloadProfile()
    reloadSkills()
  }

  const handleRefresh = () => {
    setSpinning(true)
    reload()
    setTimeout(() => setSpinning(false), 650)
  }

  useAutoRefreshPendingApproval(app, reload)

  if (loading && !app && !profile) {
    return <PageLoader label="Loading your dashboard…" />
  }

  const assignedSkillCourses = skillData?.assignedCourses || []
  const isSkillTeacher =
    skillData?.teacherCategory === 'skill_based' ||
    profile?.teacherCategory === 'skill_based'
  const error = isSkillTeacher ? '' : appError
  const name =
    profile?.name ||
    app?.fullName ||
    (user?.email ? user.email.split('@')[0] : 'Teacher')
  const docsDone = app ? [app.documents.aadhaar, app.documents.qualification].filter((d) => d.uploaded).length : 0
  const steps = app ? buildSteps(app) : []
  const action = app ? nextAction(app) : null
  const isTestModePending =
    Boolean(app?.registrationFee?.isTestModePayment) &&
    Number(app?.registrationFee?.remainingToDeduct || 0) > 0
  const isDeductPending =
    !isTestModePending &&
    app?.registrationFee?.status === 'waived' &&
    app?.registrationFee?.recoveryMode === 'deduct_from_first_payout' &&
    Number(app?.registrationFee?.remainingToDeduct || 0) > 0
  const isSettledViaPayout =
    app?.registrationFee?.status === 'paid' && Number(app?.registrationFee?.deductedAmount || 0) > 0
  const feeLabel = isTestModePending
    ? 'Test Mode'
    : isDeductPending
      ? '1st Payout'
      : { pending: 'Pending', submitted: 'Verifying', paid: 'Paid', waived: 'Skipped' }[app?.registrationFee.status] || '—'
  const feeNote = isTestModePending
    ? `₹${Number(app.registrationFee.remainingToDeduct).toLocaleString('en-IN')} will be deducted on 1st payout (1-yr)`
    : isDeductPending
      ? `₹${Number(app.registrationFee.remainingToDeduct).toLocaleString('en-IN')} deducted once on 1st payout (1-yr)`
      : isSettledViaPayout
        ? `Settled from 1st payout · Valid 1 year`
        : `₹${Number(app?.registrationFee.amount || 1000).toLocaleString('en-IN')} per year`
  const stageNow = steps.find((s) => s.state === 'active')?.label || (app?.approved ? 'Approved' : '—')

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="page__title">Welcome, {name}</h1>
            {isSkillTeacher && (
              <Badge variant="primary" size="xs">Skill-Based Course Instructor</Badge>
            )}
          </div>
          <p className="page__description">
            {isSkillTeacher
              ? `${profile?.primarySubject || (skillData?.skills || []).join(', ') || 'Skill Courses'} · ${skillData?.skillTrack || 'IT'} Track`
              : app
                ? `${app.primarySubject} · ${app.teachingLocality}`
                : 'Wellfind Academic Teacher Portal'}
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="primary" onClick={() => setShowCourseLinkModal(true)}>
            <Link2 size={16} style={{ marginRight: 6 }} />Course Payment Link
          </Button>
          <Button variant="outline" onClick={handleRefresh} disabled={loading || spinning}>
            <RefreshCw size={16} className={loading || spinning ? 'wf-spin' : ''} style={{ marginRight: 8 }} />Refresh
          </Button>
        </div>
      </header>

      <Notice error={error} />

      {/* Skill-Based Teacher Dedicated Dashboard & Assigned Courses */}
      {(isSkillTeacher || assignedSkillCourses.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginBottom: 22 }}>
          {isSkillTeacher && (
            <div className="wf-stat-grid">
              <Stat
                icon={BookOpen}
                label="Assigned Skill Courses"
                value={assignedSkillCourses.length}
                note="Courses you teach / record"
              />
              <Stat
                icon={Layers}
                label="Total Course Modules"
                value={assignedSkillCourses.reduce((s, c) => s + Number(c.lessonCount || 0), 0)}
                note="Published lessons"
                tone="info"
              />
              <Stat
                icon={Users}
                label="Enrolled Students"
                value={assignedSkillCourses.reduce((s, c) => s + Number(c.enrolledStudents || 0), 0)}
                note="Active learners across your courses"
                tone="success"
              />
              <Stat
                icon={CheckCircle2}
                label="Instructor Status"
                value="Active"
                note="Skill-Based · No Registration Fee"
                tone="success"
              />
            </div>
          )}

          <Card>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                  My Assigned Skill Courses
                </h3>
                <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#64748b' }}>
                  Courses assigned to you for teaching, recording, or live mentoring
                </p>
              </div>
              <Badge variant="outline" size="xs">{assignedSkillCourses.length} Course(s)</Badge>
            </div>
            <div style={{ padding: 18 }}>
              {assignedSkillCourses.length === 0 ? (
                <div style={{ padding: '20px 0', textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                  No skill courses have been assigned to your profile yet. Once Admin assigns you to a course, it will appear here with full details.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
                  {assignedSkillCourses.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: 12,
                        overflow: 'hidden',
                        background: '#f8fafc',
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <Badge variant="primary" size="xs">{c.mainCategory || 'IT'}</Badge>
                          <Badge variant={c.status === 'published' ? 'success' : 'warning'} size="xs">{c.status}</Badge>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: 14.5, color: '#0f172a' }}>{c.title}</div>
                        {c.subtitle && (
                          <div style={{ fontSize: 12, color: '#64748b' }}>{c.subtitle}</div>
                        )}
                        <div style={{ fontSize: 12, color: '#334155', display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
                          <span><strong>Category:</strong> {c.category}</span>
                          <span><strong>Level:</strong> {c.skillLevel}</span>
                          <span><strong>Duration:</strong> {c.durationLabel}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, marginTop: 'auto', borderTop: '1px solid #e2e8f0', fontSize: 12, fontWeight: 600, color: '#0f172a' }}>
                          <span>{c.lessonCount || 0} Modules</span>
                          <span style={{ color: '#0284c7' }}>{c.enrolledStudents || 0} Enrolled Students</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {isSkillTeacher && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/teacher/payouts" className="button button--outline button--sm">
                <Wallet size={14} style={{ marginRight: 6 }} /> Payout Settings
              </Link>
              <Link to="/teacher/profile" className="button button--outline button--sm">
                <UserRound size={14} style={{ marginRight: 6 }} /> My Profile
              </Link>
            </div>
          )}
        </div>
      )}

      {app && !app.approved && !app.rejected && (app.documents?.aadhaar?.verificationStatus === 'rejected' || app.documents?.qualification?.verificationStatus === 'rejected') && (
        <div
          role="alert"
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            border: '1px solid #fca5a5',
            background: '#fef2f2',
            color: '#991b1b',
            fontSize: 13,
            lineHeight: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span>
            <strong>Approval Pending — Document Rejected:</strong> Your uploaded KYC document is not valid. Please re-upload it so our team can approve your profile.
          </span>
          <Link to="/teacher/application#documents" className="button button--sm button--danger">
            Re-upload Documents
          </Link>
        </div>
      )}

      {!isSkillTeacher && app && ['shortlisted', 'evaluation_completed', 'approved'].includes(app.status) && !app.baseLocation?.isSet && (
        <div
          role="alert"
          style={{
            marginBottom: 14,
            padding: '12px 16px',
            borderRadius: 12,
            border: app.baseLocation?.updateRequest?.status === 'approved' ? '1px solid #86efac' : '1px solid #f59e0b',
            background: app.baseLocation?.updateRequest?.status === 'approved' ? '#f0fdf4' : '#fffbeb',
            color: app.baseLocation?.updateRequest?.status === 'approved' ? '#166534' : '#78350f',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            fontSize: 13,
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MapPin size={18} style={{ flexShrink: 0 }} />
            <span>
              {app.baseLocation?.updateRequest?.status === 'approved' ? (
                <><strong>Location Update Approved:</strong> Admin has unlocked your location. Please capture and lock your new base location now.</>
              ) : (
                <><strong>Action Required — Add Your Current Location:</strong> You are shortlisted! Please set and lock your one-time base location so we can match nearby students. Further steps are paused until this is completed.</>
              )}
            </span>
          </span>
          <Link to="/teacher/application#location" className="button button--sm button--primary">
            Set Current Location
          </Link>
        </div>
      )}

      {!isSkillTeacher && app && (
        <>
          <div className="wf-stat-grid">
            <Stat icon={ClipboardCheck} label="Application stage" value={stageNow} note={app.approved ? 'All steps complete' : `${steps.filter((s) => s.state === 'done').length} of ${steps.length} steps done`} />
            <Stat icon={CheckCircle2} label="Progress" value={`${progressPercent(app)}%`} note="Towards approval" tone="success" />
            <Stat icon={FileText} label="Documents" value={`${docsDone} / 2`} note={docsDone === 2 ? 'All uploaded' : 'Upload pending'} tone="info" />
            <Stat icon={IndianRupee} label="Registration fee" value={feeLabel} note={feeNote} tone={['paid', 'waived'].includes(app.registrationFee.status) ? 'success' : 'warning'} />
          </div>

          {isTestModePending && (
            <div style={{ marginBottom: 14, padding: '12px 16px', borderRadius: 10, border: '1px solid #fcd34d', background: '#fffbeb', color: '#78350f', fontSize: 13 }}>
              <b>Test-Mode Registration Payment (Temporary for System Verification):</b> Your initial ₹{Number(app.registrationFee.remainingToDeduct).toLocaleString('en-IN')} registration payment was confirmed in Test Mode for system checking only. Once you are allocated a student through Wellfind, ₹{Number(app.registrationFee.remainingToDeduct).toLocaleString('en-IN')} (for your 1-year registration fee) will be deducted once from your first tuition payout.
            </div>
          )}

          {isDeductPending && (
            <div style={{ marginBottom: 14, padding: '12px 16px', borderRadius: 10, border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1e3a8a', fontSize: 13 }}>
              <b>Registration Fee Included in 1st Tuition Payout:</b> Your ₹{Number(app.registrationFee.remainingToDeduct).toLocaleString('en-IN')} annual registration fee (valid for 1 year) was skipped upfront and will be deducted once from your first tuition payout. It will not be deducted again until next year.
            </div>
          )}

          {isSettledViaPayout && (
            <div style={{ marginBottom: 14, padding: '12px 16px', borderRadius: 10, border: '1px solid #bbf7d0', background: '#f0fdf4', color: '#166534', fontSize: 13 }}>
              <b>Annual Registration Fee Settled:</b> ₹{Number(app.registrationFee.deductedAmount).toLocaleString('en-IN')} was deducted from your first tuition payout. Your registration is valid for 1 year and will not be deducted again on upcoming payouts this year.
            </div>
          )}

          <RegistrationRenewalCard app={app} onDone={reload} onSuccess={() => {}} onError={() => {}} />

          <Card variant="hover">
            <div className="wf-next">
              <div>
                <small>Next step</small>
                <h3>{action.title}</h3>
                <p>{action.text}</p>
                <div className="wf-progressbar" aria-label={`Progress ${progressPercent(app)}%`}><span style={{ width: `${progressPercent(app)}%` }} /></div>
              </div>
              {action.cta && (
                <Link to={action.cta.to} className="button button--primary">
                  {action.cta.label}<ArrowRight size={16} style={{ marginLeft: 8 }} />
                </Link>
              )}
            </div>
          </Card>

          <div>
            <h3 className="wf-sectiontitle">Shortcuts</h3>
            <div className="wf-shortcuts">
              <Link to="/teacher/application" className="wf-shortcut"><ClipboardCheck size={20} /><b>Application status</b><span>Track every step</span></Link>
              {['shortlisted', 'evaluation_completed', 'approved'].includes(app.status) && (
                <Link to="/teacher/application#location" className={`wf-shortcut ${!app.baseLocation?.isSet ? 'is-hot' : ''}`}>
                  <MapPin size={20} />
                  <b>Base location</b>
                  <span>{app.baseLocation?.isSet ? `Locked (${app.baseLocation.serviceRadiusKm || 5} km)` : 'Action required'}</span>
                </Link>
              )}
              <Link to="/teacher/application#documents" className="wf-shortcut"><Upload size={20} /><b>Upload documents</b><span>{docsDone} of 2 uploaded</span></Link>
              {app.payment.canPay && <Link to="/teacher/application" className="wf-shortcut is-hot"><IndianRupee size={20} /><b>Pay registration fee</b><span>Valid for 1 year</span></Link>}
              <Link to="/teacher/payouts" className="wf-shortcut"><Wallet size={20} /><b>Payment details</b><span>Bank &amp; UPI for payouts</span></Link>
              {app.approved && <Link to="/teacher/students" className="wf-shortcut"><Users size={20} /><b>My students</b><span>Allocations and responses</span></Link>}
              {app.approved && <Link to="/teacher/fees" className="wf-shortcut"><GraduationCap size={20} /><b>Fees &amp; history</b><span>Registration and payouts</span></Link>}
              {app.approved && <Link to="/teacher/profile" className="wf-shortcut"><UserRound size={20} /><b>My profile</b><span>Your details</span></Link>}
            </div>
          </div>

          {app.approved && app.hasProfile && (
            <div>
              <h3 className="wf-sectiontitle">Teaching overview</h3>
              <TeacherOverview hideHeader />
            </div>
          )}
        </>
      )}
      {showCourseLinkModal && (
        <CourseEnrollmentModal onClose={() => setShowCourseLinkModal(false)} />
      )}
    </div>
  )
}
