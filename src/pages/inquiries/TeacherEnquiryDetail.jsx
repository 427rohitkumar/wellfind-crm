import { Alert } from '@/components/ui/Alert'
import TestRecordToggle from '@/components/ui/TestRecordToggle'
import { PageLoader, Spinner } from '@/components/ui/Loaders'
import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  Card, CardHeader, CardBody,
  Button, Badge
} from '@/components/ui'
import { ArrowLeft, ChevronLeft, User, Phone, Mail, MapPin, Clock, GraduationCap, Briefcase, Shield, AlertCircle, FileText, History, Save, Download, ArrowRight, Check, X, IndianRupee, Eye, EyeOff, RefreshCw, Copy, KeyRound, BookOpen, Pencil, ExternalLink, Lock, Unlock } from 'lucide-react'
import {
  getTeacherEnquiryById,
  updateTeacherEnquiry,
  verifyTeacherDocument,
  reviewLocationUpdateRequest,
  downloadTeacherDocument,
  TEACHER_APPLICATION_STATUSES,
  getTeacherStatusOptions
} from '@/services/teacherEnquiryService'
import { fetchEnquiryAuditLog } from '@/services/enquiryAuditService'
import { getAuthUser } from '@/services/apiClient'
import { createTeacherAccount, generatePassword } from '@/services/adminApi'
import { useEnquiryCounts } from '@/context/EnquiryCountContext'
import TeacherEvaluationPanel from '@/pages/admin/TeacherEvaluationPanel'
import TestModeFeeModal from '@/pages/teachers/TestModeFeeModal'
import { DocumentPreviewModal } from '@/components/uploads/DocumentPreview'
import { resolveDocRef } from '@/components/uploads/docRef'

const TEACHER_NOTE_KEY_ORDER = [
  'new',
  'under_review',
  'shortlisted',
  'evaluation_completed',
  'approved',
  'rejected',
]

const TEACHER_NOTE_KEY_LABELS = {
  new: 'New',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  evaluation_completed: 'Evaluation Completed',
  approved: 'Approved',
  rejected: 'Rejected',
}

const TEACHER_QUICK_NOTE_PRESETS_BY_STATUS = {
  new: [
    'Initial call done — profile looks good',
    'Busy right now — call later',
    'Did not pick up',
    'Not reachable / Switched off',
    'Asked to share degree details',
  ],
  under_review: [
    'Qualification & subject match verified',
    'Spoken on call — ready for shortlist',
    'Requested Aadhaar & degree upload',
    'Checking locality availability',
    'Needs more teaching experience',
  ],
  shortlisted: [
    'Login credentials shared with teacher',
    'Asked to upload KYC documents',
    'Demo / interview scheduled',
    'Registration fee link discussed',
    'Waiting for document upload',
  ],
  evaluation_completed: [
    'Evaluation score & demo passed',
    'KYC documents verified',
    'Registration fee confirmed',
    'Ready for final approval',
  ],
  approved: [
    'Teacher approved & profile active',
    'Ready for student allocation',
    'Payout details verified',
  ],
  rejected: [
    'Qualifications / subject mismatch',
    'Failed demo / evaluation',
    'Not reachable after multiple attempts',
    'Duplicate / Test application',
  ],
}

function getTeacherQuickPresets(status) {
  return TEACHER_QUICK_NOTE_PRESETS_BY_STATUS[status] || TEACHER_QUICK_NOTE_PRESETS_BY_STATUS.under_review
}

function parseTeacherStatusNotes(raw, fallbackStatus = 'new') {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (!text) return {}

  const labelToKey = Object.fromEntries(
    Object.entries(TEACHER_NOTE_KEY_LABELS).map(([k, label]) => [label.toLowerCase(), k]),
  )
  const lines = text.split(/\r?\n/)
  const map = {}
  let currentKey = null
  let hasHeaders = false

  for (const line of lines) {
    const match = line.match(/^\s*\[([^\]]+)\]\s*$/)
    if (match) {
      const token = match[1].trim().toLowerCase()
      const matchedKey = labelToKey[token] || (TEACHER_NOTE_KEY_LABELS[token] ? token : null)
      if (matchedKey) {
        hasHeaders = true
        currentKey = matchedKey
        if (!map[currentKey]) map[currentKey] = []
        continue
      }
    }
    if (currentKey) {
      map[currentKey].push(line)
    }
  }

  if (!hasHeaders) {
    return { [TEACHER_NOTE_KEY_LABELS[fallbackStatus] ? fallbackStatus : 'new']: text }
  }

  const out = {}
  for (const [k, arr] of Object.entries(map)) {
    const joined = arr.join('\n').trim()
    if (joined) out[k] = joined
  }
  return out
}

function serializeTeacherStatusNotes(map) {
  const blocks = []
  const seen = new Set()
  for (const key of TEACHER_NOTE_KEY_ORDER) {
    seen.add(key)
    const val = (map[key] || '').trim()
    if (val) blocks.push(`[${TEACHER_NOTE_KEY_LABELS[key]}]\n${val}`)
  }
  for (const [key, rawVal] of Object.entries(map)) {
    if (seen.has(key)) continue
    const val = (rawVal || '').trim()
    if (val) blocks.push(`[${TEACHER_NOTE_KEY_LABELS[key] || key}]\n${val}`)
  }
  return blocks.join('\n\n')
}

export default function TeacherEnquiryDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { markAsRead } = useEnquiryCounts()
  const markedReadRef = useRef(null)
  const autoReviewRef = useRef(null)

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Management controls
  const [selectedStatus, setSelectedStatus] = useState('new')
  const [statusNotesMap, setStatusNotesMap] = useState({})
  const [adminNotes, setAdminNotes] = useState('')
  const [editingHistoryKey, setEditingHistoryKey] = useState(null)
  const [editingHistoryText, setEditingHistoryText] = useState('')
  const [savingHistoryNote, setSavingHistoryNote] = useState(false)
  const [rejectionReason, setRejectionReason] = useState('')
  const [reviewedBy, setReviewedBy] = useState('')

  // Teacher login created when the application is shortlisted
  const [accountEmail, setAccountEmail] = useState('')
  const [accountPassword, setAccountPassword] = useState(() => generatePassword())
  const [createdCreds, setCreatedCreds] = useState(null) // shown once after creation

  // Action states
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState('')
  const [saveError, setSaveError] = useState('')
  const alertRef = useRef(null)

  useEffect(() => {
    if ((saveError || saveSuccess) && alertRef.current) {
      alertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      alertRef.current.focus({ preventScroll: true })
    }
  }, [saveError, saveSuccess])
  const [downloadingDoc, setDownloadingDoc] = useState('')
  const [previewDoc, setPreviewDoc] = useState(null)
  const [verifyingDoc, setVerifyingDoc] = useState(false)

  // Confirmation modal/state for rejection
  const [showConfirmReject, setShowConfirmReject] = useState(false)

  // Audit history
  const [auditLogs, setAuditLogs] = useState([])
  const [loadingAudit, setLoadingAudit] = useState(false)
  const [auditError, setAuditError] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getTeacherEnquiryById(id)
      const doc = res?.doc || res
      const st = doc.applicationStatus || 'new'
      const parsed = parseTeacherStatusNotes(doc.adminNotes || '', st)
      setData(doc)
      setSelectedStatus(st)
      setStatusNotesMap(parsed)
      setAdminNotes(parsed[st] || '')

      const currentUser = getAuthUser()
      setReviewedBy(
        typeof doc.reviewedBy === 'object' && doc.reviewedBy?.id
          ? String(doc.reviewedBy.id)
          : doc.reviewedBy ? String(doc.reviewedBy) : currentUser?.id ? String(currentUser.id) : ''
      )
    } catch (err) {
      setError(err.message || 'Failed to load teacher application.')
    } finally {
      setLoading(false)
    }
  }, [id])

  const loadAuditHistory = useCallback(async () => {
    setLoadingAudit(true)
    setAuditError(null)
    try {
      const res = await fetchEnquiryAuditLog({ enquiryType: 'teacher', enquiryId: id })
      setAuditLogs(res?.docs || [])
    } catch (err) {
      setAuditError(err.message || 'Could not load audit history.')
    } finally {
      setLoadingAudit(false)
    }
  }, [id])

  useEffect(() => {
    let ignore = false
    async function init() {
      try {
        const res = await getTeacherEnquiryById(id)
        if (ignore) return
        let doc = res?.doc || res

        // Opening a brand-new application means the admin has started reviewing it:
        // move New -> Under Review automatically. Later statuses stay manual.
        if ((doc.applicationStatus || 'new') === 'new' && autoReviewRef.current !== id) {
          autoReviewRef.current = id
          try {
            const reviewer = getAuthUser()?.id
            const upd = await updateTeacherEnquiry(id, {
              applicationStatus: 'under_review',
              reviewedAt: new Date().toISOString(),
              ...(reviewer ? { reviewedBy: Number(reviewer) } : {}),
            })
            doc = upd?.doc || upd || { ...doc, applicationStatus: 'under_review' }
            if (!ignore) setSaveSuccess('Application moved to Under Review automatically.')
          } catch (err) {
            console.error('Auto move to Under Review failed:', err)
          }
        }
        if (ignore) return
        const st = doc.applicationStatus || 'new'
        const parsed = parseTeacherStatusNotes(doc.adminNotes || '', st)
        setData(doc)
        setSelectedStatus(st)
        setStatusNotesMap(parsed)
        setAdminNotes(parsed[st] || '')

        const currentUser = getAuthUser()
        setReviewedBy(
          typeof doc.reviewedBy === 'object' && doc.reviewedBy?.id
            ? String(doc.reviewedBy.id)
            : doc.reviewedBy ? String(doc.reviewedBy) : currentUser?.id ? String(currentUser.id) : ''
        )

        // Persistent Read Tracking: Mark as read if currently unread
        if (markedReadRef.current !== id) {
          markedReadRef.current = id
          if (!doc.markAsRead) {
            markAsRead('teacher', id)
              .then((readRes) => {
                if (readRes?.doc && !ignore) {
                  setData((prev) => (prev ? { ...prev, markAsRead: true } : prev))
                }
              })
              .catch((err) => {
                console.error('Failed to mark teacher enquiry as read:', err)
              })
          }
        }
      } catch (err) {
        if (!ignore) setError(err.message || 'Failed to load teacher application.')
      } finally {
        if (!ignore) setLoading(false)
      }

      try {
        const auditRes = await fetchEnquiryAuditLog({ enquiryType: 'teacher', enquiryId: id })
        if (!ignore) setAuditLogs(auditRes?.docs || [])
      } catch (err) {
        if (!ignore) setAuditError(err.message || 'Could not load audit history.')
      } finally {
        if (!ignore) setLoadingAudit(false)
      }
    }

    if (id) {
      void init()
    }

    return () => {
      ignore = true
    }
  }, [id, markAsRead])

  const handleStatusUpdate = async (e) => {
    if (e) e.preventDefault()

    // Validation: if status is rejected, require a non-empty reason
    if (selectedStatus === 'rejected') {
      if (!showConfirmReject && data?.applicationStatus !== 'rejected') {
        setShowConfirmReject(true)
        return
      }
      if (!rejectionReason.trim()) {
        setSaveError('A valid rejection reason is mandatory when rejecting a teacher application.')
        return
      }
    }

    // Shortlisting also creates the teacher's dashboard login.
    const needsAccount =
      selectedStatus === 'shortlisted' && data?.applicationStatus !== 'shortlisted' && !data?.teacherUser
    const loginEmail = (accountEmail || data?.email || '').trim()
    if (needsAccount) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginEmail)) {
        setSaveError('Enter a valid email address for the teacher login.')
        return
      }
      if (accountPassword.length < 8) {
        setSaveError('The password must be at least 8 characters.')
        return
      }
    }

    setSaving(true)
    setSaveError('')
    setSaveSuccess('')

    try {
      if (needsAccount) {
        const created = await createTeacherAccount(id, { email: loginEmail, password: accountPassword })
        setCreatedCreds({ email: created?.user?.email || loginEmail, password: created?.password || accountPassword, mailSent: Boolean(created?.email?.sent), mailError: created?.email?.error || '' })
      }
      const currentNote = adminNotes.trim()
      const finalStatusNote = rejectionReason.trim()
        ? (currentNote ? `${currentNote}\n[Rejection Note]: ${rejectionReason.trim()}` : `[Rejection Note]: ${rejectionReason.trim()}`)
        : currentNote
      const nextNotesMap = {
        ...statusNotesMap,
        [selectedStatus]: finalStatusNote,
      }
      const payload = {
        applicationStatus: selectedStatus,
        adminNotes: serializeTeacherStatusNotes(nextNotesMap),
        reviewedAt: new Date().toISOString(),
      }

      if (rejectionReason.trim()) {
        payload.changeReason = rejectionReason.trim()
      }

      if (reviewedBy.trim()) {
        const parsed = Number(reviewedBy.trim())
        payload.reviewedBy = isNaN(parsed) ? reviewedBy.trim() : parsed
      }

      const res = await updateTeacherEnquiry(id, payload)
      const updated = res?.doc || res
      const updatedStatus = updated.applicationStatus || selectedStatus
      const updatedMap = parseTeacherStatusNotes(updated.adminNotes ?? payload.adminNotes, updatedStatus)
      setData(updated)
      setStatusNotesMap(updatedMap)
      setAdminNotes(updatedMap[updatedStatus] || '')
      if (selectedStatus === 'approved') {
        setSaveSuccess('Teacher application approved! Corresponding teacher profile has been created in the Teachers module.')
      } else {
        setSaveSuccess(`Status successfully updated to ${selectedStatus.replace(/_/g, ' ').toUpperCase()}`)
      }
      setShowConfirmReject(false)
      setRejectionReason('')

      // Refresh audit logs
      loadAuditHistory()
    } catch (err) {
      setSaveError(err.message || 'Failed to update teacher application.')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveHistoryNote = async (targetKey) => {
    const trimmed = editingHistoryText.trim()
    if (!trimmed) {
      setSaveError('Note cannot be empty — previous notes can only be edited, not deleted.')
      return
    }
    setSavingHistoryNote(true)
    setSaveError('')
    setSaveSuccess('')
    try {
      const nextMap = {
        ...statusNotesMap,
        ...(adminNotes.trim() ? { [selectedStatus]: adminNotes.trim() } : {}),
        [targetKey]: trimmed,
      }
      const res = await updateTeacherEnquiry(id, { adminNotes: serializeTeacherStatusNotes(nextMap) })
      const updated = res?.doc || res
      const st = updated.applicationStatus || selectedStatus
      const parsed = parseTeacherStatusNotes(updated.adminNotes ?? serializeTeacherStatusNotes(nextMap), st)
      setData(updated)
      setStatusNotesMap(parsed)
      setEditingHistoryKey(null)
      setEditingHistoryText('')
      setSaveSuccess(`Updated ${TEACHER_NOTE_KEY_LABELS[targetKey] || targetKey} note.`)
    } catch (err) {
      setSaveError(err.message || 'Failed to update note.')
    } finally {
      setSavingHistoryNote(false)
    }
  }

  const handleDownloadDoc = async (docRef, label) => {
    if (!docRef) return
    try {
      setDownloadingDoc(label)
      const { objectUrl, filename } = await downloadTeacherDocument(docRef)
      const a = document.createElement('a')
      a.href = objectUrl
      a.download = filename || `${label}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch (err) {
      alert(err.message || 'Failed to securely download document.')
    } finally {
      setDownloadingDoc('')
    }
  }

  const getStatusBadge = (statusValue) => {
    const config = TEACHER_APPLICATION_STATUSES.find((s) => s.value === statusValue) || {
      label: statusValue || 'New',
      variant: 'info',
    }
    return (
      <Badge variant={config.variant} size="lg" dot>
        {config.label}
      </Badge>
    )
  }

  const getDocStatusConfig = (docRef) => {
    if (!docRef) {
      return {
        statusLabel: 'Not Provided',
        statusVariant: 'neutral',
        dot: false,
        pillText: 'Pending Upload',
        pillVariant: 'neutral',
        description: 'No document file uploaded by applicant',
      }
    }

    const explicitStatus =
      typeof docRef === 'object'
        ? docRef.status || docRef.verificationStatus || docRef.reviewStatus
        : null

    if (explicitStatus === 'verified' || explicitStatus === 'approved') {
      return {
        statusLabel: 'Verified',
        statusVariant: 'success',
        dot: true,
        pillText: 'Verified File',
        pillVariant: 'success',
        description: 'Official verified document record',
      }
    }
    if (explicitStatus === 'rejected' || explicitStatus === 'failed') {
      return {
        statusLabel: 'Rejected',
        statusVariant: 'danger',
        dot: true,
        pillText: 'Rejected File',
        pillVariant: 'danger',
        description: 'Document rejected during verification',
      }
    }
    if (explicitStatus === 'under_review' || explicitStatus === 'pending') {
      return {
        statusLabel: 'Under Review',
        statusVariant: 'warning',
        dot: true,
        pillText: 'Under Review',
        pillVariant: 'warning',
        description: 'Document uploaded and awaiting review',
      }
    }

    return {
      statusLabel: 'Available',
      statusVariant: 'success',
      dot: true,
      pillText: 'Available File',
      pillVariant: 'success',
      description: 'Document uploaded and available for verification',
    }
  }

  if (loading) {
    return (
      <PageLoader label="Loading teacher application details" />
    )
  }

  if (error || !data) {
    return (
      <div className="page__section max-w-2xl mx-auto py-8">
        <Card className="border-danger/30">
          <CardBody className="py-12 text-center flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-danger/10 text-danger flex items-center justify-center">
              <AlertCircle size={28} />
            </div>
            <div className="text-lg font-semibold text-foreground">Application Not Found</div>
            <p className="text-sm text-muted-foreground max-w-md">
              {error || `Teacher application #${id} could not be retrieved or does not exist.`}
            </p>
            <div className="flex items-center gap-3 mt-2">
              <Button variant="outline" onClick={() => navigate('/admin/inquiries')}>
                <ArrowLeft size={16} /> Back to Inquiries
              </Button>
              <Button variant="primary" onClick={loadData}>
                Retry
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    )
  }

  const currentUser = getAuthUser()
  const feeStatus = data.registrationFee?.status || 'pending'
  const feeResolved = feeStatus === 'paid' || feeStatus === 'waived'
  const aadhaarUploaded = Boolean(data.aadhaarDocument && typeof data.aadhaarDocument === 'object' ? data.aadhaarDocument.id : data.aadhaarDocument)
  const qualUploaded = Boolean(data.qualificationDocument && typeof data.qualificationDocument === 'object' ? data.qualificationDocument.id : data.qualificationDocument)
  const aadhaarVerifyStatus = (typeof data.aadhaarDocument === 'object' && data.aadhaarDocument?.verificationStatus) || 'pending'
  const qualVerifyStatus = (typeof data.qualificationDocument === 'object' && data.qualificationDocument?.verificationStatus) || 'pending'
  const bothDocsUploaded = aadhaarUploaded && qualUploaded
  const bothDocsVerified = bothDocsUploaded && aadhaarVerifyStatus === 'approved' && qualVerifyStatus === 'approved'
  const canApprove = feeResolved && bothDocsVerified

  const handleVerifyDoc = async (documentType, status, rejectionReason = '') => {
    setVerifyingDoc(true)
    try {
      const res = await verifyTeacherDocument(id, { documentType, status, rejectionReason })
      const updatedDoc = res?.data?.document || res?.document || {}
      const fieldKey = documentType === 'aadhaar' ? 'aadhaarDocument' : 'qualificationDocument'
      setData((prev) => {
        if (!prev) return prev
        const existing = typeof prev[fieldKey] === 'object' && prev[fieldKey] ? prev[fieldKey] : { id: prev[fieldKey] }
        return {
          ...prev,
          [fieldKey]: {
            ...existing,
            verificationStatus: updatedDoc.verificationStatus || status,
            rejectionReason: updatedDoc.rejectionReason ?? (status === 'rejected' ? rejectionReason : null),
            verifiedAt: updatedDoc.verifiedAt || new Date().toISOString(),
          },
        }
      })
      setPreviewDoc((prev) =>
        prev && prev.documentType === documentType
          ? {
              ...prev,
              verificationStatus: updatedDoc.verificationStatus || status,
              rejectionReason: updatedDoc.rejectionReason ?? (status === 'rejected' ? rejectionReason : null),
            }
          : prev,
      )
      setSaveSuccess(status === 'approved' ? 'Document verified successfully.' : 'Document marked as rejected.')
    } finally {
      setVerifyingDoc(false)
    }
  }

  return (
    <div className="page__section">
      {/* Top Header & Breadcrumbs adhering to Meridian standard */}
      <header className="page__header">
        <div className="page__headline">
          <nav className="breadcrumb mb-2">
            <span className="breadcrumb__item">
              <Link to="/admin/inquiries" className="hover:text-primary transition-colors flex items-center gap-1.5">
                <ChevronLeft size={14} /> Inquiries
              </Link>
            </span>
            <span className="breadcrumb__item" aria-current="page">
              Teacher Application #{data.id}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="page__title">{data.fullName}</h1>
            {getStatusBadge(data.applicationStatus)}
          </div>
          <p className="page__description">
            Submitted {data.createdAt ? new Date(data.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : 'recently'} &bull; Review credentials, verify KYC files, and track decision audits.
          </p>
        </div>

        <div className="page__action flex items-center gap-2">
          <TestRecordToggle
            isTest={Boolean(data.isTestRecord)}
            onToggle={async (next) => {
              try {
                const res = await updateTeacherEnquiry(data.id, { isTestRecord: next })
                setData(res?.doc || res || { ...data, isTestRecord: next })
                setSaveSuccess(next ? 'Tagged as Test Record (excluded from finance analytics).' : 'Removed Test Record tag.')
              } catch (err) {
                setSaveError(err.message || 'Could not update test tag.')
              }
            }}
          />
          {data.applicationStatus === 'approved' && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                const profileId = typeof data.teacherProfile === 'object' ? data.teacherProfile?.id : data.teacherProfile
                if (profileId) {
                  navigate(`/admin/teachers/${profileId}`)
                } else {
                  navigate('/admin/teachers')
                }
              }}
            >
              <User size={16} className="mr-1" /> View Teacher Profile
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => { loadData(); loadAuditHistory() }}
            disabled={loading}
          >
            <RefreshCw size={15} className={`mr-1 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/admin/inquiries')}>
            <ChevronLeft size={16} className="mr-1" /> Back to List
          </Button>
        </div>
      </header>

      {/* Success / Error Alerts */}
      <div ref={alertRef} tabIndex={-1} style={{ outline: 'none' }}>
        {saveSuccess && (
          <Alert variant="success" title={saveSuccess} onClose={() => setSaveSuccess('')} />
        )}

        {saveError && (
          <Alert variant="error" title={saveError} onClose={() => setSaveError('')} />
        )}
      </div>
      <ApplicationFlow status={data.applicationStatus || 'new'} feeStatus={feeStatus} />

      {/* Grid Layout: Main 2/3 + 1/3 columns */}
      <div className="enquiry-detail-layout">
        {/* Left Column (2 Cols): Personal & Professional Side-by-Side, Documents, Audit */}
        <div className="space-y-6">
          {/* Side-by-Side Responsive Grid: Personal Information + Professional Qualifications */}
          <div className="enquiry-cards-row">
            {/* Card: Personal Information */}
            <Card variant="hover" className="h-full flex flex-col">
              <div className="wf-cardhead"><h3><User size={18} />Personal Information</h3></div>
              <dl className="wf-info">
                <div><dt>Full name</dt><dd>{data.fullName}</dd></div>
                <div>
                  <dt>Mobile</dt>
                  <dd>{data.mobileNumber ? <a href={`tel:${data.mobileNumber}`}><Phone size={15} />{data.mobileNumber}</a> : <span className="is-empty">Not provided</span>}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{data.email ? <a href={`mailto:${data.email}`}><Mail size={15} />{data.email}</a> : <span className="is-empty">Not provided</span>}</dd>
                </div>
                <div><dt>Availability</dt><dd><Clock size={15} />{data.preferredAvailability || 'Flexible / Any'}</dd></div>
                <div><dt>Teaching locality</dt><dd><MapPin size={15} />{data.teachingLocality || 'Not specified'}</dd></div>
              </dl>
              {data.applicantNotes && (
                <div className="wf-note">
                  <b>Applicant introduction &amp; notes</b>
                  <p>{data.applicantNotes}</p>
                </div>
              )}
            </Card>

            {/* Card: Professional & Teaching Qualifications */}
            <Card variant="hover" className="h-full flex flex-col">
              <div className="wf-cardhead"><h3><GraduationCap size={18} />Professional Qualifications</h3></div>
              <dl className="wf-info">
                <div><dt>Highest qualification</dt><dd><GraduationCap size={15} />{data.highestQualification || '—'}</dd></div>
                <div><dt>Experience</dt><dd><Briefcase size={15} />{data.teachingExperience || 'Fresher'}</dd></div>
                <div><dt>Primary subject</dt><dd>{data.primarySubject ? <span className="wf-chip">{data.primarySubject}</span> : '—'}</dd></div>
                <div><dt>Class level</dt><dd>{data.classLevel || '—'}</dd></div>
              </dl>
            </Card>
          </div>

          {/* Card: KYC Verification & Uploaded Documents */}
          <Card variant="hover">
            <div className="wf-cardhead"><h3><Shield size={18} />KYC Documents</h3></div>
            <div className="wf-docs">
              {[
                { key: 'aadhaar', label: 'Identity / Aadhaar Card', hint: 'Government identity proof', file: data.aadhaarDocument, name: 'aadhaar_document' },
                { key: 'qualification', label: 'Qualification Certificate', hint: 'Highest degree / certificate proof', file: data.qualificationDocument, name: 'qualification_certificate' },
              ].map((doc) => {
                const cfg = getDocStatusConfig(doc.file)
                const ref = doc.file ? resolveDocRef(doc.file, doc.label) : null
                const hasFile = Boolean(ref?.url)
                return (
                  <div key={doc.key} className="wf-doc">
                    <span className="wf-doc__icon"><FileText size={20} /></span>
                    <div className="wf-doc__text">
                      <strong>{doc.label}</strong>
                      <span>{hasFile ? doc.hint : 'Not uploaded yet'}</span>
                      {hasFile && doc.file?.verificationStatus === 'rejected' && doc.file?.rejectionReason && (
                        <span style={{ color: '#b91c1c', fontWeight: 600 }}>
                          Rejected: {doc.file.rejectionReason}
                        </span>
                      )}
                    </div>
                    {hasFile ? (
                      <div className="wf-actions" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                        <Badge
                          variant={
                            doc.file?.verificationStatus === 'approved'
                              ? 'success'
                              : doc.file?.verificationStatus === 'rejected'
                                ? 'danger'
                                : 'warning'
                          }
                          size="sm"
                        >
                          {doc.file?.verificationStatus === 'approved'
                            ? 'Verified'
                            : doc.file?.verificationStatus === 'rejected'
                              ? 'Rejected'
                              : 'Pending Verification'}
                        </Badge>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPreviewDoc({
                              url: ref.url,
                              name: doc.label,
                              mimeType: ref.mimeType,
                              documentType: doc.key,
                              verificationStatus: doc.file?.verificationStatus || 'pending',
                              rejectionReason: doc.file?.rejectionReason || '',
                            })
                          }
                        >
                          Preview
                        </Button>
                        <Button variant="outline" size="sm" disabled={downloadingDoc === doc.key} onClick={() => handleDownloadDoc(doc.file, doc.name)}>
                          {downloadingDoc === doc.key ? <Spinner size={14} style={{ marginRight: 6 }} /> : <Download size={14} style={{ marginRight: 6 }} />}
                          Download
                        </Button>
                      </div>
                    ) : (
                      <Badge variant={cfg.pillVariant} size="sm">{cfg.pillText}</Badge>
                    )}
                  </div>
                )
              })}
            </div>
            {!data.aadhaarDocument && !data.qualificationDocument && (
              <div className="wf-note">
                <b>How documents are collected</b>
                <p>After the call, the teacher gets login credentials from the admin team and uploads these documents from their own account.</p>
              </div>
            )}
          </Card>

          {/* Card: Audit & Transition History */}
          <Card variant="hover">
            <div className="wf-cardhead">
              <h3><History size={18} />Status History</h3>
              <Button variant="ghost" size="xs" onClick={loadAuditHistory} disabled={loadingAudit}>
                {loadingAudit ? <Spinner size={14} /> : 'Refresh'}
              </Button>
            </div>
            {loadingAudit && <div className="wf-empty">Loading history…</div>}
            {auditError && <div className="wf-empty">{auditError}</div>}
            {!loadingAudit && !auditError && auditLogs.length === 0 && (
              <div className="wf-empty">No status changes recorded yet.</div>
            )}
            {!loadingAudit && auditLogs.length > 0 && (
              <ol className="wf-timeline">
                {auditLogs.map((log) => (
                  <li key={log.id}>
                    <div className="wf-tl-top">
                      <span className="wf-tl-change">
                        <span className="wf-tl-from">{teacherStatusLabel(log.previousStatus || 'new')}</span>
                        <ArrowRight size={13} />
                        <span className="wf-tl-to">{teacherStatusLabel(log.newStatus)}</span>
                      </span>
                      <span className="wf-tl-time">{log.changedAt ? new Date(log.changedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</span>
                    </div>
                    {log.changeReason && <div className="wf-tl-reason">{log.changeReason}</div>}
                    {log.changedBy && (
                      <div className="wf-tl-by">by {typeof log.changedBy === 'object' ? log.changedBy?.email || 'Admin' : 'Admin'}</div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Card>

          {/* Card: Notes History (per-status notes) */}
          {(() => {
            const otherEntries = TEACHER_NOTE_KEY_ORDER
              .filter((k) => k !== selectedStatus && (statusNotesMap[k] || '').trim())
              .map((k) => ({ key: k, label: TEACHER_NOTE_KEY_LABELS[k] || k, text: statusNotesMap[k] }))
            return (
              <Card variant="hover">
                <div className="wf-cardhead">
                  <h3><BookOpen size={18} />Notes History</h3>
                </div>
                {otherEntries.length === 0 ? (
                  <div className="wf-empty">No previous status notes recorded yet.</div>
                ) : (
                  <div style={{ padding: '14px 20px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {otherEntries.map((entry) => {
                      const isEditing = editingHistoryKey === entry.key
                      return (
                        <div
                          key={entry.key}
                          style={{
                            padding: '12px 14px',
                            borderRadius: 10,
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            fontSize: 13,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                            <span style={{ fontWeight: 700, color: '#0f172a' }}>{entry.label}</span>
                            {!isEditing && (
                              <button
                                type="button"
                                disabled={saving || savingHistoryNote}
                                onClick={() => {
                                  setEditingHistoryKey(entry.key)
                                  setEditingHistoryText(entry.text)
                                }}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: 'var(--color-primary, #1f6feb)',
                                  background: 'transparent',
                                  border: 0,
                                  padding: '2px 4px',
                                  cursor: 'pointer',
                                }}
                              >
                                <Pencil size={12} />
                                Edit
                              </button>
                            )}
                          </div>
                          {isEditing ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                              <textarea
                                rows={2}
                                value={editingHistoryText}
                                onChange={(e) => setEditingHistoryText(e.target.value)}
                                disabled={savingHistoryNote}
                                className="field__control-textarea text-xs"
                              />
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  disabled={savingHistoryNote || !editingHistoryText.trim()}
                                  onClick={() => handleSaveHistoryNote(entry.key)}
                                >
                                  {savingHistoryNote ? 'Updating...' : 'Update'}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={savingHistoryNote}
                                  onClick={() => {
                                    setEditingHistoryKey(null)
                                    setEditingHistoryText('')
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <p style={{ margin: 0, color: '#475569', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                              {entry.text}
                            </p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>
            )
          })()}
        </div>

        {/* Right Column: Status Management & Administration */}
        <div className="space-y-6">
          <TeacherEvaluationPanel
            enquiryId={data.id}
            applicationStatus={data.applicationStatus}
            feeResolved={feeResolved}
            docsVerified={bothDocsVerified}
            onChanged={loadData}
          />
          {['shortlisted', 'evaluation_completed', 'approved'].includes(data.applicationStatus) && (
            <BaseLocationAdminCard
              enquiry={data}
              onSaved={(doc) => {
                setData(doc)
                setSaveSuccess('Location update request reviewed.')
              }}
              onError={(msg) => setSaveError(msg)}
            />
          )}
          {['shortlisted', 'evaluation_completed', 'approved'].includes(data.applicationStatus) && (
            <RegistrationFeeCard
              key={`${data.id}-${feeStatus}`}
              enquiry={data}
              locked={data.applicationStatus === 'approved'}
              onSaved={(doc) => {
                setData(doc)
                setSaveSuccess('Registration fee updated.')
              }}
              onError={(msg) => setSaveError(msg)}
            />
          )}
          <Card className="border-primary/20 shadow-md">
            <CardHeader className="bg-surface-2 border-b border-border py-3.5 px-5">
              <div className="flex items-center gap-2">
                <Shield size={18} className="text-primary shrink-0" />
                <h3 className="card__title">Application Review</h3>
              </div>
            </CardHeader>
            <CardBody className="p-5 space-y-4">
              {/* Status Select */}
              <div className="field">
                <label className="field__label text-xs font-semibold block mb-1">
                  Application Status
                </label>
                <select
                  value={selectedStatus}
                  onChange={(e) => {
                    const value = e.target.value
                    const updatedMap = { ...statusNotesMap, [selectedStatus]: adminNotes }
                    setStatusNotesMap(updatedMap)
                    setAdminNotes(updatedMap[value] || '')
                    setSelectedStatus(value)
                  }}
                  disabled={saving}
                  className="field__control-select w-full"
                >
                  {getTeacherStatusOptions(data.applicationStatus || 'new')
                    .filter((st) => st.value !== 'approved' || canApprove || data.applicationStatus === 'approved')
                    .map((st) => {
                      const isCurrent = st.value === (data.applicationStatus || 'new')
                      return (
                        <option key={st.value} value={st.value} disabled={isCurrent} hidden={isCurrent}>
                          {isCurrent ? `${st.label} (Current Status)` : st.label}
                        </option>
                      )
                    })}
                </select>
                {!canApprove && data.applicationStatus !== 'approved' && (
                  <div style={{ marginTop: 8, padding: '8px 10px', borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 11.5, color: '#475569', display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <strong style={{ color: '#0f172a' }}>Required before Approval unlocks:</strong>
                    <span>{feeResolved ? '✓' : '○'} Registration fee (Paid or Skipped)</span>
                    <span>{aadhaarUploaded && aadhaarVerifyStatus === 'approved' ? '✓' : '○'} Aadhaar Card ({!aadhaarUploaded ? 'Not uploaded' : aadhaarVerifyStatus === 'rejected' ? 'Rejected' : aadhaarVerifyStatus === 'approved' ? 'Verified' : 'Preview & Verify'})</span>
                    <span>{qualUploaded && qualVerifyStatus === 'approved' ? '✓' : '○'} Qualification Certificate ({!qualUploaded ? 'Not uploaded' : qualVerifyStatus === 'rejected' ? 'Rejected' : qualVerifyStatus === 'approved' ? 'Verified' : 'Preview & Verify'})</span>
                  </div>
                )}
                <span className="text-[11px] text-muted-foreground block mt-1">
                  Teacher availability (free / allocated) is tracked separately after approval.
                </span>
              </div>

              {/* Internal Admin Review Notes (moved directly below status dropdown) */}
              <div className="field">
                <label className="field__label text-xs font-semibold block mb-1">
                  Reviewer Notes ({TEACHER_NOTE_KEY_LABELS[selectedStatus] || teacherStatusLabel(selectedStatus)})
                </label>
                <style>{`.wf-noscroll::-webkit-scrollbar{display:none;}`}</style>
                <div
                  className="wf-noscroll"
                  onWheel={(e) => {
                    if (e.deltaY !== 0) {
                      e.currentTarget.scrollLeft += e.deltaY
                    }
                  }}
                  style={{
                    display: 'flex',
                    gap: 6,
                    overflowX: 'auto',
                    paddingBottom: 6,
                    marginBottom: 4,
                    scrollbarWidth: 'none',
                    msOverflowStyle: 'none',
                  }}
                  aria-label="Quick reviewer notes"
                >
                  {getTeacherQuickPresets(selectedStatus).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setAdminNotes((prev) => {
                          const p = prev.trim()
                          if (!p) return preset
                          if (p.includes(preset)) return prev
                          return `${p}\n${preset}`
                        })
                      }
                      style={{
                        flexShrink: 0,
                        whiteSpace: 'nowrap',
                        padding: '4px 10px',
                        borderRadius: 999,
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#1e293b',
                        fontSize: 11.5,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={4}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  disabled={saving}
                  placeholder={`Add notes for ${TEACHER_NOTE_KEY_LABELS[selectedStatus] || 'this status'}...`}
                  className="field__control-textarea text-xs"
                />
              </div>

              {selectedStatus === 'shortlisted' && data.applicationStatus !== 'shortlisted' && !data.teacherUser && (
                <TeacherAccountForm
                  email={accountEmail || data.email || ''}
                  onEmail={setAccountEmail}
                  password={accountPassword}
                  onPassword={setAccountPassword}
                  disabled={saving}
                />
              )}

              {createdCreds && <CredentialsNotice creds={createdCreds} onClose={() => setCreatedCreds(null)} />}

              {data.teacherUser && !createdCreds && (
                <div className="wf-acct wf-acct--done">
                  <KeyRound size={16} />
                  <div>
                    <b>Teacher login created</b>
                    <span>
                      {data.email} {'\u00B7'} credentials email: {data.credentialsEmailStatus === 'sent' ? 'sent' : 'not sent (SMTP not configured or failed)'}
                    </span>
                  </div>
                </div>
              )}

              {/* Confirm Rejection Confirmation Warning */}
              {(showConfirmReject || selectedStatus === 'rejected') && (
                <div className="p-3.5 rounded-lg bg-danger/10 border border-danger/30 text-xs space-y-2">
                  <div className="font-semibold text-danger flex items-center gap-1.5">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>Mandatory Rejection Reason</span>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Please provide a clear reason for rejecting this teacher application.
                  </p>
                  <div>
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="e.g. Incomplete credentials or experience requirements not met"
                      className="field__control-input text-xs"
                      required
                    />
                  </div>
                </div>
              )}

              {/* Reviewer Account Informational Row without rectangular border */}
              <div className="field">
                <span className="field__label text-xs font-semibold block mb-1">
                  Reviewer Account
                </span>
                <div className="reviewer-info-row">
                  <div className="flex items-center gap-2.5 truncate">
                    <User size={15} className="text-muted-foreground shrink-0" />
                    <span className="font-mono text-foreground font-medium truncate text-xs">
                      {currentUser?.email || currentUser?.name || `Admin #${reviewedBy || '1'}`}
                    </span>
                  </div>
                  <Badge variant="neutral" size="sm" className="shrink-0 font-normal">
                    Super Admin
                  </Badge>
                </div>
                <span className="text-[11px] text-muted-foreground block mt-1">
                  Authenticated administrator account recorded in the decision audit trail.
                </span>
              </div>

              {/* Save Button */}
              <Button
                variant={selectedStatus === 'rejected' ? 'danger' : 'primary'}
                className="w-full mt-2"
                onClick={handleStatusUpdate}
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Spinner size={16} className="mr-1.5" /> Saving Review...
                  </>
                ) : (
                  <>
                    <Save size={16} className="mr-1.5" /> Save Application Review
                  </>
                )}
              </Button>
            </CardBody>
          </Card>

          {/* Meta card */}
          <Card variant="hover">
            <CardBody className="py-4 px-5 text-xs text-muted-foreground space-y-2.5">
              <div className="flex justify-between items-center">
                <span>Application ID</span>
                <span className="font-mono text-foreground font-semibold">#{data.id}</span>
              </div>
              <div className="flex justify-between items-center">
                <span>Submitted At</span>
                <span className="text-foreground">
                  {data.createdAt ? new Date(data.createdAt).toLocaleString() : '—'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Last Reviewed</span>
                <span className="text-foreground">
                  {data.reviewedAt ? new Date(data.reviewedAt).toLocaleString() : 'Pending review'}
                </span>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
      {previewDoc && (
        <DocumentPreviewModal
          doc={previewDoc}
          onClose={() => setPreviewDoc(null)}
          verification={
            previewDoc.documentType
              ? {
                  status: previewDoc.verificationStatus || 'pending',
                  rejectionReason: previewDoc.rejectionReason || '',
                  busy: verifyingDoc,
                  onApprove: () => handleVerifyDoc(previewDoc.documentType, 'approved'),
                  onReject: (reasonText) => handleVerifyDoc(previewDoc.documentType, 'rejected', reasonText),
                }
              : undefined
          }
        />
      )}
    </div>
  )
}

const teacherStatusLabel = (value) =>
  TEACHER_APPLICATION_STATUSES.find((st) => st.value === value)?.label || value || 'New'

const TEACHER_FLOW = [
  { key: 'new', label: 'New' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'payment', label: 'Payment \u20B91,000' },
  { key: 'approved', label: 'Approved' },
]

const FEE_LABELS = { paid: 'Paid', waived: 'Skipped', pending: 'Pending', submitted: 'Submitted' }

/** Lifecycle: New, Under Review, Shortlisted, Registration payment (paid or skipped), Approved. */
function ApplicationFlow({ status, feeStatus }) {
  if (status === 'rejected') {
    return <Alert variant="error" title="Application rejected">This application was rejected. See the status history for the reason.</Alert>
  }
  const rank = { new: 0, under_review: 1, shortlisted: 2, evaluation_completed: 2, approved: 4 }[status] ?? 0
  const feeDone = feeStatus === 'paid' || feeStatus === 'waived'
  const stateOf = (key, i) => {
    if (key === 'payment') {
      if (rank >= 2 && feeDone) return 'done'
      return rank === 2 ? 'active' : 'idle'
    }
    if (key === 'approved') {
      if (status === 'approved') return 'done'
      return rank === 2 && feeDone ? 'active' : 'idle'
    }
    if (key === 'shortlisted') return rank >= 2 ? 'done' : 'idle'
    return rank > i ? 'done' : rank === i ? 'active' : 'idle'
  }
  return (
    <ol className="wf-flow" aria-label="Application progress">
      {TEACHER_FLOW.map((st, i) => {
        const state = stateOf(st.key, i)
        return (
          <li key={st.key}>
            <span className={`wf-step${state === 'active' ? ' is-active' : state === 'done' ? ' is-done' : ''}`}>
              {state === 'done' && <Check size={12} />}
              {st.label}
              {st.key === 'payment' && rank >= 2 && <em>({FEE_LABELS[feeStatus] || 'Pending'})</em>}
            </span>
            {i < TEACHER_FLOW.length - 1 && <ArrowRight size={13} className="wf-step-sep" />}
          </li>
        )
      })}
    </ol>
  )
}

/** Registration fee (\₹1,000): admin marks it Pending, Paid or Skipped before approval. */
function RegistrationFeeCard({ enquiry, locked, onSaved, onError }) {
  const fee = enquiry.registrationFee || {}
  const [status, setStatus] = useState(fee.status === 'submitted' ? 'paid' : fee.status || 'pending')
  const [ref, setRef] = useState(fee.transactionRef || '')
  const [notes, setNotes] = useState(fee.notes || '')
  const [saving, setSaving] = useState(false)
  const [testModalOpen, setTestModalOpen] = useState(false)
  const [editingSkipped, setEditingSkipped] = useState(false)

  const save = async () => {
    if (status === 'paid' && !/^pay_[A-Za-z0-9]+$/.test(ref.trim())) {
      onError('Enter a valid Razorpay Payment ID (e.g. pay_xxx) to verify and mark Paid.')
      return
    }
    setSaving(true)
    try {
      const res = await updateTeacherEnquiry(enquiry.id, {
        registrationFee: {
          status,
          amount: fee.amount ?? 1000,
          transactionRef: ref.trim(),
          notes: notes.trim(),
          paymentDate: status === 'paid' ? (fee.paymentDate || new Date().toISOString()) : null,
          recoveryMode: status === 'waived' ? 'deduct_from_first_payout' : 'none',
        },
      })
      onSaved(res?.doc || res)
      setEditingSkipped(false)
    } catch (err) {
      onError(err.message || 'Could not update the registration fee.')
    } finally {
      setSaving(false)
    }
  }

  // A settled payment is a receipt, not a form: nothing to confirm or edit by hand.
  if (fee.status === 'paid') {
    const online = fee.paymentMethod === 'razorpay'
    const methodLabel = { razorpay: 'Razorpay (online)', upi: 'UPI', bank_transfer: 'Bank transfer', other: 'Other' }[fee.paymentMethod] || 'Marked paid by admin'
    return (
      <Card variant="hover">
        <div className="wf-cardhead">
          <h3><IndianRupee size={18} />Registration Fee</h3>
          <span className="wf-feebadge wf-feebadge--paid">Paid</span>
        </div>
        <div className="wf-feebody">
          <div className="wf-feeamount">
            <small>Amount received</small>
            <b>₹{(fee.amount ?? 1000).toLocaleString('en-IN')}</b>
          </div>
          <div className="wf-paystate is-ok">
            <Check size={20} />
            <div>
              <b>{online ? 'Paid securely online. Confirmed automatically' : 'Payment received'}</b>
              <span>
                {methodLabel}
                {fee.paymentDate ? ` · ${new Date(fee.paymentDate).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}` : ''}
              </span>
            </div>
          </div>
          {fee.expiresAt && (
            <dl className="wf-info" style={{ padding: 0 }}>
              <div><dt>Valid until</dt><dd>{new Date(fee.expiresAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}</dd></div>
            </dl>
          )}
          {fee.transactionRef && (
            <dl className="wf-info" style={{ padding: 0 }}>
              <div><dt>{online ? 'Payment ID' : 'Reference'}</dt><dd style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 }}>{fee.transactionRef}</dd></div>
            </dl>
          )}
          {fee.isTestModePayment && !fee.deductedAmount && (
            <div style={{ padding: '8px 10px', borderRadius: 8, background: '#fffbeb', border: '1px solid #fcd34d', color: '#78350f', fontSize: 12 }}>
              <b>Test-Mode Payment:</b> Temporary for checking. ₹{(fee.amount ?? 1000).toLocaleString('en-IN')} will be deducted once on 1st tuition payout.
            </div>
          )}
          {!fee.deductedAmount && (
            <>
              <Button
                variant={fee.isTestModePayment ? 'outline' : 'warning'}
                size="sm"
                className="w-full"
                disabled={saving}
                onClick={() => setTestModalOpen(true)}
              >
                {fee.isTestModePayment ? 'Test-Mode Active · Manage / Revert' : 'Mark as Test-Mode Pay (Deduct 1st Payout)'}
              </Button>
              {testModalOpen && (
                <TestModeFeeModal
                  teacherName={enquiry.fullName || enquiry.name}
                  teacherEmail={enquiry.email}
                  fee={fee}
                  saving={saving}
                  onClose={() => setTestModalOpen(false)}
                  onConfirm={async () => {
                    setSaving(true)
                    try {
                      const next = !fee.isTestModePayment
                      const res = await updateTeacherEnquiry(enquiry.id, {
                        registrationFee: {
                          ...fee,
                          isTestModePayment: next,
                          recoveryMode: next ? 'deduct_from_first_payout' : 'none',
                        },
                      })
                      onSaved(res?.doc || res)
                      setTestModalOpen(false)
                    } catch (err) {
                      onError(err.message || 'Could not update payment mode.')
                    } finally {
                      setSaving(false)
                    }
                  }}
                />
              )}
            </>
          )}
          {!locked && <p className="wf-muted" style={{ margin: 0 }}>Nothing to verify. You can now approve this application.</p>}
        </div>
      </Card>
    )
  }

  // Skipped fee summary: hide Pending/Paid/Skip controls and show a clean locked summary.
  if (fee.status === 'waived' && !editingSkipped) {
    const amt = Number(fee.remainingToDeduct || fee.amount || 1000).toLocaleString('en-IN')
    const deductFirst = (fee.recoveryMode || 'deduct_from_first_payout') === 'deduct_from_first_payout'
    return (
      <Card variant="hover">
        <div className="wf-cardhead">
          <h3><IndianRupee size={18} />Registration Fee</h3>
          <span className="wf-feebadge wf-feebadge--waived">Skipped</span>
        </div>
        <div className="wf-feebody">
          <div className="wf-feeamount">
            <small>{deductFirst ? 'Skipped · Deduct on 1st Payout' : 'Skipped · Waived Completely'}</small>
            <b>₹{amt}</b>
          </div>
          <div className="wf-paystate is-ok">
            <Check size={20} />
            <div>
              <b>{deductFirst ? 'Included in 1st Tuition Payout' : 'Fee Waived Completely'}</b>
              <span>
                {deductFirst
                  ? `Upfront payment skipped. ₹${amt} annual fee will be deducted once from the teacher's first tuition payout.`
                  : `₹${amt} annual registration fee was waived completely with no deduction.`}
              </span>
            </div>
          </div>
          {fee.notes && (
            <dl className="wf-info" style={{ padding: 0 }}>
              <div><dt>Reason / Notes</dt><dd>{fee.notes}</dd></div>
            </dl>
          )}
          {!locked && !fee.deductedAmount && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <p className="wf-muted" style={{ margin: 0 }}>Fee requirement complete.</p>
              <button
                type="button"
                onClick={() => setEditingSkipped(true)}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                style={{ background: 'none', border: 0, padding: 0 }}
              >
                Change
              </button>
            </div>
          )}
        </div>
      </Card>
    )
  }

  return (
    <Card variant="hover">
      <div className="wf-cardhead">
        <h3><IndianRupee size={18} />Registration Fee</h3>
        <span className={`wf-feebadge wf-feebadge--${fee.status || 'pending'}`}>{FEE_LABELS[fee.status || 'pending']}</span>
      </div>
      <div className="wf-feebody">
        <div className="wf-feeamount">
          <small>Amount</small>
          <b>₹{(fee.amount ?? 1000).toLocaleString('en-IN')}</b>
        </div>
        {fee.status === 'submitted' && (
          <div className="wf-acct wf-acct--warn">
            <div className="wf-acct__head">
              <IndianRupee size={16} />
              <div>
                <b>Teacher says they paid</b>
                <span>
                  {fee.paymentMethod === 'upi' ? 'UPI' : fee.paymentMethod === 'bank_transfer' ? 'Bank transfer' : 'Other'} {'\u00B7'} ref <strong>{fee.transactionRef}</strong>. Check your bank/UPI, then mark Paid.
                </span>
              </div>
            </div>
          </div>
        )}
        <div className="wf-seg" role="radiogroup" aria-label="Registration fee status">
          {[['pending', 'Pending'], ['paid', 'Paid'], ['waived', 'Skip']].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={status === value}
              disabled={locked || saving}
              className={status === value ? 'is-on' : ''}
              onClick={() => setStatus(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {status === 'paid' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input
              className="input field__input w-full"
              placeholder="Razorpay Payment ID (required, e.g. pay_...)"
              maxLength={200}
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              disabled={locked || saving}
              style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 }}
            />
            <span className="wf-muted" style={{ fontSize: 11.5 }}>
              Verified live against your Razorpay account (no extra fee). Unverified payments cannot be marked Paid.
            </span>
          </div>
        )}
        {status === 'waived' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 12px', borderRadius: 8, background: 'var(--color-muted, #f8fafc)', border: '1px solid var(--color-border, #e2e8f0)', fontSize: 12 }}>
            <span style={{ fontWeight: 700, color: '#0f172a' }}>Deduct ₹{Number(fee.amount ?? 1000).toLocaleString('en-IN')} from 1st Tuition Payout</span>
            <span style={{ color: '#475569' }}>
              Upfront payment will be skipped. The ₹{Number(fee.amount ?? 1000).toLocaleString('en-IN')} annual registration fee will be automatically deducted once from the teacher&apos;s first tuition payout.
            </span>
          </div>
        )}
        <textarea className="input field__input w-full" rows={2} placeholder={status === 'waived' ? 'Why is the fee skipped? (optional)' : 'Notes (optional)'} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={locked || saving} />
        {!locked && (
          <Button variant="primary" className="w-full" onClick={save} disabled={saving || (status === (fee.status || 'pending') && ref === (fee.transactionRef || '') && notes === (fee.notes || ''))}>
            {saving ? <Spinner size={15} /> : status === 'paid' ? 'Verify & Mark Paid' : status === 'waived' ? 'Skip & Deduct from 1st Payout' : 'Save fee status'}
          </Button>
        )}
        {fee.status !== 'paid' && fee.status !== 'waived' && !locked && (
          <p className="wf-muted" style={{ margin: 0 }}>Approval unlocks once the fee is marked Paid or Skipped.</p>
        )}
      </div>
    </Card>
  )
}

/** Shown when "Shortlisted" is selected: login email + random or manual password for the teacher dashboard. */
function TeacherAccountForm({ email, onEmail, password, onPassword, disabled }) {
  const [show, setShow] = useState(true)
  return (
    <div className="wf-acct">
      <div className="wf-acct__head">
        <KeyRound size={16} />
        <div>
          <b>Create teacher login & send shortlisted email</b>
          <span>Created when you save. The teacher receives an official congratulations email with their login credentials and clear instructions to reset the temporary password via &ldquo;Forgot Password&rdquo; before logging in.</span>
        </div>
      </div>
      <label className="wf-field">
        <span className="wf-field__label">Login email</span>
        <input type="email" className="input field__input w-full" value={email} onChange={(e) => onEmail(e.target.value)} disabled={disabled} />
      </label>
      <label className="wf-field">
        <span className="wf-field__label">Password</span>
        <div className="wf-pw">
          <input type={show ? 'text' : 'password'} className="input field__input w-full" value={password} onChange={(e) => onPassword(e.target.value)} disabled={disabled} autoComplete="off" spellCheck={false} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} disabled={disabled}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          <button type="button" onClick={() => onPassword(generatePassword())} aria-label="Generate a new random password" title="Generate random password" disabled={disabled}><RefreshCw size={16} /></button>
        </div>
        <span className="wf-field__hint">Random alphanumeric by default. You can type your own (min 8 characters).</span>
      </label>
    </div>
  )
}

/** One-time credentials summary after the account is created. */
function CredentialsNotice({ creds, onClose }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        `Teacher Portal: ${window.location.origin}\nLogin Email: ${creds.email}\nTemporary Password: ${creds.password}\n\nSecurity Notice: This is a temporary password. Please click 'Forgot Password' on the login screen to reset your password before logging in.`
      )
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard may be unavailable */
    }
  }
  return (
    <div
      style={{
        padding: 14,
        borderRadius: 12,
        border: `1px solid ${creds.mailSent ? '#86efac' : '#fcd34d'}`,
        background: creds.mailSent ? '#f0fdf4' : '#fffbeb',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 }}>
          <span
            style={{
              width: 22,
              height: 22,
              borderRadius: '50%',
              background: creds.mailSent ? '#16a34a' : '#d97706',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              marginTop: 1,
            }}
          >
            <Check size={13} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', lineHeight: 1.3 }}>
              {creds.mailSent ? 'Account created & credentials emailed' : 'Account created (email not sent)'}
            </div>
            <div style={{ fontSize: 11.5, color: '#475569', marginTop: 2, lineHeight: 1.4, wordBreak: 'break-word' }}>
              {creds.mailSent
                ? `Sent to ${creds.email} with login & forgot-password steps.`
                : 'SMTP not configured — share these credentials with the teacher.'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss"
          style={{
            background: 'transparent',
            border: 0,
            padding: 4,
            borderRadius: 6,
            color: '#64748b',
            cursor: 'pointer',
            flexShrink: 0,
            display: 'inline-flex',
          }}
        >
          <X size={15} />
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div
          style={{
            padding: '8px 10px',
            borderRadius: 8,
            background: '#ffffff',
            border: '1px solid #e2e8f0',
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Email
          </div>
          <code style={{ display: 'block', marginTop: 2, fontSize: 12.5, fontWeight: 600, color: '#0f172a', wordBreak: 'break-all' }}>
            {creds.email}
          </code>
        </div>

        <div
          style={{
            padding: '8px 10px',
            borderRadius: 8,
            background: '#ffffff',
            border: '1px solid #e2e8f0',
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Temporary Password
          </div>
          <code style={{ display: 'block', marginTop: 2, fontSize: 12.5, fontWeight: 600, color: '#0f172a', wordBreak: 'break-all' }}>
            {creds.password}
          </code>
        </div>

        <button
          type="button"
          onClick={copy}
          style={{
            width: '100%',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '7px 12px',
            borderRadius: 8,
            border: `1px solid ${copied ? '#22c55e' : '#cbd5e1'}`,
            background: copied ? '#dcfce7' : '#ffffff',
            color: copied ? '#15803d' : '#0f172a',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? 'Copied Credentials' : 'Copy Credentials'}
        </button>
      </div>

      <div
        style={{
          padding: '8px 10px',
          background: '#fffbeb',
          borderRadius: 8,
          border: '1px solid #fde68a',
          borderLeft: '3px solid #f59e0b',
          fontSize: 11.5,
          color: '#92400e',
          lineHeight: 1.45,
        }}
      >
        <b>Note:</b> Instruct the teacher to use &ldquo;Forgot Password&rdquo; on the login page to set their permanent password before first login.
      </div>
    </div>
  )
}

function BaseLocationAdminCard({ enquiry, onSaved, onError }) {
  const loc = enquiry.baseLocation || {}
  const updateReq = loc.updateRequest || {}
  const hasCoords = typeof loc.latitude === 'number' && typeof loc.longitude === 'number'
  const isLocked = Boolean(loc.locked) && updateReq.status !== 'approved'
  const isPendingReq = updateReq.status === 'pending'

  const [adminNote, setAdminNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleReview = async (decision) => {
    setSubmitting(true)
    try {
      const res = await reviewLocationUpdateRequest(enquiry.id, { decision, adminNote: adminNote.trim() })
      const doc = res?.data ?? res
      setAdminNote('')
      if (onSaved && doc) onSaved(doc)
    } catch (err) {
      if (onError) onError(err?.message || 'Failed to review location update request.')
    } finally {
      setSubmitting(false)
    }
  }

  const mapsUrl = hasCoords ? `https://www.google.com/maps?q=${loc.latitude},${loc.longitude}` : null

  return (
    <Card className="border-border shadow-sm">
      <CardHeader className="bg-surface-2 border-b border-border py-3.5 px-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin size={18} className="text-primary shrink-0" />
            <h3 className="card__title">Verified Base Location</h3>
          </div>
          <Badge variant={isLocked && hasCoords ? 'success' : updateReq.status === 'approved' ? 'info' : 'warning'} size="xs">
            {isLocked && hasCoords ? 'Locked' : updateReq.status === 'approved' ? 'Unlocked for Update' : 'Not Set'}
          </Badge>
        </div>
      </CardHeader>
      <CardBody className="p-5 space-y-3 text-sm">
        {hasCoords ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">Coordinates</span>
              <span className="font-semibold flex items-center gap-1.5">
                {loc.latitude}, {loc.longitude}
                {mapsUrl && (
                  <a href={mapsUrl} target="_blank" rel="noreferrer" className="text-primary inline-flex items-center gap-1 underline text-xs">
                    Map <ExternalLink size={12} />
                  </a>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted">Service Radius</span>
              <span className="font-semibold">{loc.serviceRadiusKm ? `${loc.serviceRadiusKm} km` : '—'}</span>
            </div>
            {loc.address && (
              <div className="flex items-start justify-between gap-2">
                <span className="text-muted shrink-0">Landmark / Area</span>
                <span className="font-medium text-right">{loc.address}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span>Status</span>
              <span className="inline-flex items-center gap-1">
                {isLocked ? <><Lock size={12} /> Locked</> : <><Unlock size={12} /> Unlocked for 1-time update</>}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted m-0">
            Teacher has not captured their current base location yet. They see an alert on their dashboard and cannot complete onboarding until this is set.
          </p>
        )}

        {isPendingReq && (
          <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 space-y-2.5">
            <div className="text-xs font-semibold text-amber-900">
              Location Update Request Pending
            </div>
            {updateReq.reason && (
              <div className="text-xs text-amber-900 bg-white/80 p-2 rounded border border-amber-200">
                <b>Reason:</b> {updateReq.reason}
              </div>
            )}
            <input
              type="text"
              className="input field__input w-full text-xs"
              placeholder="Optional admin note..."
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              disabled={submitting}
              maxLength={500}
            />
            <div className="flex gap-2">
              <Button size="sm" variant="primary" disabled={submitting} onClick={() => handleReview('approved')}>
                {submitting ? <Spinner size={13} /> : <><Check size={14} className="mr-1" />Approve Update</>}
              </Button>
              <Button size="sm" variant="outline" disabled={submitting} onClick={() => handleReview('rejected')}>
                <X size={14} className="mr-1" />Reject
              </Button>
            </div>
          </div>
        )}
      </CardBody>
    </Card>
  )
}
