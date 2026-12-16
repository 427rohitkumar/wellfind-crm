import { Alert } from '@/components/ui/Alert'
import ConfirmModal from '@/components/ui/ConfirmModal'
import TestRecordToggle from '@/components/ui/TestRecordToggle'
import { PageLoader, Spinner } from '@/components/ui/Loaders'
import { useState, useEffect, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  Card, CardHeader, CardBody,
  Button, Badge
} from '@/components/ui'
import { ArrowLeft, ChevronLeft, User, Users, Phone, Mail, MapPin, Clock, DollarSign, GraduationCap, Briefcase, FileText, Shield, AlertCircle, Calendar, Edit, Save, X, Loader2, Download, Check, ShieldCheck, Info, Landmark, Smartphone, QrCode, Copy, Trash2 } from 'lucide-react'
import { getTeacherById, updateTeacher, deleteTeacher, downloadTeacherDocument } from '@/services/teacherService'
import { usePermissions } from '@/hooks/usePermissions'
import { getTeacherPayoutSettings } from '@/services/adminApi'
import TeacherFeedbackCard from './TeacherFeedbackCard'
import TestModeFeeModal from './TestModeFeeModal'
import { DocumentPreviewModal } from '@/components/uploads/DocumentPreview'
import { resolveDocRef } from '@/components/uploads/docRef'
import TeacherAdminControls from '@/pages/admin/TeacherAdminControls'
import { TeacherStatusBadge } from './TeacherStatusBadge'
import {
  REGISTRATION_FEE_CONFIG,
  KYC_CONFIG,
  ACCOUNT_CONFIG
} from './teachersSampleData'
import { getAuthUser } from '@/services/apiClient'
import { peek, revalidate } from '@/lib/queryClient'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui'

const QUALIFICATION_OPTIONS = [
  '12th Pass',
  'Diploma',
  'Graduate (General: B.A. / B.Sc. / B.Com)',
  'Graduate (Vocational: BCA / B.Sc-IT / BBA / BBM)',
  'B.Tech / B.E.',
  'B.Ed',
  'Post Graduate (M.A. / M.Sc. / M.Com)',
  'PGDM',
  'M.Tech / M.E.',
  'M.Ed',
  'PhD',
  'Other',
]

const SUBJECT_OPTIONS = [
  'All School Subjects',
  'Mathematics',
  'Science',
  'English & Grammar',
  'Social Science',
  'Hindi',
  'Sanskrit',
  'Computer / Coding',
]

const CLASS_LEVEL_OPTIONS = [
  'UKG–Class 5',
  'Class 6–8',
  'Class 9–10',
  'Multiple levels',
]

const AVAILABILITY_OPTIONS = [
  'Morning',
  'Afternoon',
  'Evening',
  'Morning & evening',
  'Flexible',
]

const LOCALITY_OPTIONS = [
  'Boring Road',
  'Buddha Colony',
  'Kankarbagh',
  'Bailey Road',
  'Patliputra',
  'Danapur',
  'Kadamkuan',
  'Khagaul',
  'Phulwari Sharif',
  'Rajapull',
  'Saguna Mor',
  'Patna (Central)',
  'Rajendra Nagar',
  'Other Patna locality',
]

const withCurrentOption = (options, current) => {
  const val = String(current || '').trim()
  return val && !options.includes(val) ? [val, ...options] : options
}

const parseSubjects = (val) =>
  String(val || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

export default function TeacherDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { currentRole } = usePermissions()
  const isSuperAdmin = currentRole === 'super_admin'

  const [teacher, setTeacher] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Tab state — General selected by default
  const [activeTab, setActiveTab] = useState('general')

  // Per-tab async data states (registration & teaching history are co-loaded
  // with the teacher profile; flags kept for lifecycle/loading parity)
  const [registrationHistoryLoading, setRegistrationHistoryLoading] = useState(false)
  const [registrationHistoryError, setRegistrationHistoryError] = useState(null)
  const [teachingHistoryLoading, setTeachingHistoryLoading] = useState(false)
  const [teachingHistoryError, setTeachingHistoryError] = useState(null)
  const [payoutSettings, setPayoutSettings] = useState(null)
  const [payoutLoading, setPayoutLoading] = useState(false)
  const [showQrId, setShowQrId] = useState(null)

  // Edit mode state
  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData] = useState({})
  const [formErrors, setFormErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState('')
  const [saveError, setSaveError] = useState('')
  const [downloadingDoc, setDownloadingDoc] = useState(null)
  const [testFeeModalOpen, setTestFeeModalOpen] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deletingTeacher, setDeletingTeacher] = useState(false)
  const [savingTestFee, setSavingTestFee] = useState(false)

  const loadTeacher = useCallback(async () => {
    const cacheKey = ['teacher-detail', id]
    const hasCache = peek(cacheKey) !== undefined
    if (!hasCache) setLoading(true) // revisit: paint from cache below, refresh quietly
    setError(null)
    try {
            const apply = (data) => {
        if (!data) {
          setError(`Teacher with ID "${id}" could not be found.`)
        } else {
          setTeacher(data)
          setFormData({
            name: data.name || '',
            email: data.email || '',
            mobile: data.mobile || '',
            primarySubject: data.primarySubject || '',
            qualification: data.qualification || '',
            experienceYears: data.experienceYears || 0,
            classLevels: data.classLevels || '',
            locality: data.locality || '',
            availability: data.availability || '',
            allocationStatus: data.studentAllocation?.status || 'unallocated',
            accountStatus: data.account?.status || 'active',
            adminNotes: data.kyc?.reviewNotes || data.applicantNotes || '',
          })
        }
        }
      const cached = peek(cacheKey)
      if (cached !== undefined) {
        apply(cached)
        setLoading(false)
        revalidate(cacheKey, async () => (await getTeacherById(id)) ?? null).then((fresh) => { if (JSON.stringify(fresh) !== JSON.stringify(cached)) apply(fresh) }).catch(() => {})
      } else {
        apply(await revalidate(cacheKey, async () => (await getTeacherById(id)) ?? null))
      }
    } catch (err) {
      setError(err.message || 'Failed to load teacher profile details.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (id) {
      loadTeacher()
    }
  }, [id, loadTeacher])

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: null }))
    }
  }

  const handleSave = async (e) => {
    if (e) e.preventDefault()

    const errors = {}
    if (!formData.name?.trim()) errors.name = 'Teacher name is required'
    if (!formData.mobile?.trim()) errors.mobile = 'Mobile number is required'
    if (!formData.primarySubject?.trim()) errors.primarySubject = 'Primary subject is required'

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors)
      return
    }

    setSaving(true)
    setSaveError('')
    setSaveSuccess('')

    try {
      const updatePayload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        mobile: formData.mobile.trim(),
        primarySubject: formData.primarySubject.trim(),
        qualification: formData.qualification.trim(),
        experienceYears: Number(formData.experienceYears) || 0,
        classLevels: formData.classLevels.trim(),
        locality: formData.locality.trim(),
        availability: formData.availability.trim(),
        studentAllocation: {
          ...teacher.studentAllocation,
          status: formData.allocationStatus,
          studentsSummary: formData.allocationStatus === 'allocated' ? 'Assigned to Student' : 'Unallocated (Free)',
        },
        account: {
          ...teacher.account,
          status: formData.accountStatus,
        },
        adminNotes: formData.adminNotes.trim(),
      }

      const updated = await updateTeacher(id, updatePayload)
      setTeacher(updated)
      setIsEditing(false)
      setSaveSuccess('Teacher profile successfully updated.')
    } catch (err) {
      setSaveError(err.message || 'Failed to update teacher profile.')
    } finally {
      setSaving(false)
    }
  }

  const handleCancelEdit = () => {
    if (teacher) {
      setFormData({
        name: teacher.name || '',
        email: teacher.email || '',
        mobile: teacher.mobile || '',
        primarySubject: teacher.primarySubject || '',
        qualification: teacher.qualification || '',
        experienceYears: teacher.experienceYears || 0,
        classLevels: teacher.classLevels || '',
        locality: teacher.locality || '',
        availability: teacher.availability || '',
        allocationStatus: teacher.studentAllocation?.status || 'unallocated',
        accountStatus: teacher.account?.status || 'active',
        adminNotes: teacher.kyc?.reviewNotes || teacher.applicantNotes || '',
      })
    }
    setFormErrors({})
    setSaveError('')
    setIsEditing(false)
  }

  // Every hook stays above the loading and error returns below.
  useEffect(() => {
    if (activeTab === 'payout-settings' && id && !payoutSettings) {
      setPayoutLoading(true)
      getTeacherPayoutSettings(id)
        .then((res) => {
          if (res) setPayoutSettings(res)
        })
        .catch(() => {})
        .finally(() => setPayoutLoading(false))
    }
  }, [activeTab, id, payoutSettings])

  const [previewDoc, setPreviewDoc] = useState(null)
  const previewKyc = (ref, name) => { const r = resolveDocRef(ref, name); setPreviewDoc({ url: r.url, name, mimeType: r.mimeType }) }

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
      alert(err.message || 'Failed to download verification document.')
    } finally {
      setDownloadingDoc(null)
    }
  }

  const getInitials = (name) => {
    if (!name) return 'TC'
    return name
      .replace(/^(Dr\.|Prof\.|Mr\.|Mrs\.|Ms\.)\s+/i, '')
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()
  }

  if (loading) {
    return (
      <PageLoader label="Loading teacher profile details" />
    )
  }

  if (error || !teacher) {
    return (
      <div className="page__section max-w-2xl mx-auto py-8">
        <Card className="border-danger/30">
          <CardBody className="py-12 text-center flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-danger/10 text-danger flex items-center justify-center">
              <AlertCircle size={28} />
            </div>
            <div className="text-lg font-semibold text-foreground">Teacher Record Not Found</div>
            <p className="text-sm text-muted-foreground max-w-md">
              {error || `Teacher #${id} could not be retrieved from active records.`}
            </p>
            <div className="flex items-center gap-3 mt-2">
              <Button variant="outline" onClick={() => navigate('/admin/teachers')}>
                <ArrowLeft size={16} /> Back to Teachers
              </Button>
              <Button variant="primary" onClick={loadTeacher}>
                Retry
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    )
  }

  const currentUser = getAuthUser()

  /* Registration History tab data — derived from the single current
     registration fee record on the teacher profile. No separate payment-history
     endpoint exists in the backend, so we display the current record only and
     never invent historical payments. */
  const registrationRecords = teacher?.registrationFee
    ? [
        {
          id: `${teacher.id}-registration`,
          academicYear: teacher.registrationFee.year || '2026–2027',
          amount: Number(teacher.registrationFee.amount ?? 1000),
          currency: teacher.registrationFee.currency || 'INR',
          paymentDate: teacher.registrationFee.paymentDate || 'Pending',
          transactionRef: teacher.registrationFee.transactionRef || 'None',
          status: teacher.registrationFee.status || 'pending',
          paymentMethod: teacher.registrationFee.paymentMethod || '—',
        },
      ]
    : []

  /* Teaching History tab data — current student allocations persisted on the
     teacher profile. The backend does not store allocation start/end dates or
     completion history, so only current allocations are shown. */
  const teachingHistoryRecords = teacher?.studentAllocation?.students ?? []

  const feeBadgeVariant = (status) => {
    switch (status) {
      case 'paid':
      case 'successful':
        return 'success'
      case 'failed':
        return 'danger'
      case 'pending':
        return 'warning'
      case 'waived':
        return 'info'
      default:
        return 'neutral'
    }
  }

  const renderRegistrationHistoryTab = () => {
    if (registrationHistoryLoading) {
      return (
        <div className="page__section max-w-2xl mx-auto py-12 flex flex-col items-center justify-center min-h-[60vh] gap-3">
          <Loader2 className="animate-spin text-primary" size={32} />
          <div className="text-sm font-medium text-muted-foreground">
            Loading registration history…
          </div>
        </div>
      )
    }
    if (registrationHistoryError) {
      return (
        <div className="page__section max-w-2xl mx-auto py-8">
          <Card className="border-danger/30">
            <CardBody className="py-12 text-center flex flex-col items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-danger/10 text-danger flex items-center justify-center">
                <AlertCircle size={28} />
              </div>
              <div className="text-lg font-semibold text-foreground">
                Unable to load registration history
              </div>
              <p className="text-sm text-muted-foreground max-w-md">
                {registrationHistoryError.message ||
                  'Registration fee records could not be retrieved.'}
              </p>
              <Button variant="outline" size="sm" onClick={() => {
                setRegistrationHistoryError(null)
                setRegistrationHistoryLoading(true)
                setTimeout(() => setRegistrationHistoryLoading(false), 500)
              }}>
                Retry
              </Button>
            </CardBody>
          </Card>
        </div>
      )
    }
    if (registrationRecords.length === 0) {
      return (
        <div className="page__section max-w-2xl mx-auto py-8">
          <Card variant="hover">
            <CardBody className="py-12 text-center flex flex-col items-center gap-4">
              <DollarSign size={32} className="text-muted-foreground shrink-0 mb-2 opacity-60" />
              <h3 className="text-base font-medium text-foreground">
                No registration fee records
              </h3>
              <p className="text-sm text-muted-foreground max-w-md">
                This teacher has no registration fee payment on record.
              </p>
            </CardBody>
          </Card>
        </div>
      )
    }
    return (
      <div className="page__section teacher-registration-history py-8">
        <div className="card teacher-registration-history__card">
          <div className="card__header teacher-registration-history__header border-b border-border">
            <div className="flex items-start gap-3">
              <DollarSign size={18} className="text-success shrink-0" />
              <div>
                <h3 className="card__title">Registration Fee History</h3>
                <p className="teacher-registration-history__description">
                  Payment records sourced from the teacher profile. Newest first.
                </p>
              </div>
            </div>
          </div>
          <div className="card__body teacher-registration-history__body">
            <div className="teacher-registration-history__table-wrap" role="region" aria-label="Registration fee history table" tabIndex="0">
              <table className="teacher-registration-history__table">
                <colgroup>
                  <col className="teacher-registration-history__column--year" />
                  <col className="teacher-registration-history__column--amount" />
                  <col className="teacher-registration-history__column--status" />
                  <col className="teacher-registration-history__column--date" />
                  <col className="teacher-registration-history__column--reference" />
                  <col className="teacher-registration-history__column--method" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Academic Year</th>
                    <th scope="col" className="teacher-registration-history__numeric">Fee Amount</th>
                    <th scope="col">Payment Status</th>
                    <th scope="col">Payment Date</th>
                    <th scope="col">Transaction Reference</th>
                    <th scope="col">Payment Method</th>
                  </tr>
                </thead>
                <tbody>
                  {[...registrationRecords]
                    .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime())
                    .map((record) => (
                      <tr key={record.id}>
                        <td className="teacher-registration-history__year">{record.academicYear}</td>
                        <td className="teacher-registration-history__amount">{`${record.currency === 'INR' ? '₹' : ''}${record.amount.toLocaleString('en-IN')}`}</td>
                        <td className="teacher-registration-history__status">
                          <Badge variant={feeBadgeVariant(record.status)} size="sm">
                            {record.status.charAt(0).toUpperCase() + record.status.slice(1)}
                          </Badge>
                        </td>
                        <td>{record.paymentDate}</td>
                        <td>
                          <span className="teacher-registration-history__reference" title={record.transactionRef}>
                            {record.transactionRef}
                          </span>
                        </td>
                        <td className="text-muted-foreground">{record.paymentMethod}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <div className="teacher-registration-history__notice">
              <Info size={16} aria-hidden="true" />
              <p>
                Only the current registration fee record is stored by the backend. No historical payment records are available.
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const renderTeachingHistoryTab = () => {
    if (teachingHistoryLoading) {
      return (
        <div className="page__section max-w-2xl mx-auto py-12 flex flex-col items-center justify-center min-h-[60vh] gap-3">
          <Loader2 className="animate-spin text-primary" size={32} />
          <div className="text-sm font-medium text-muted-foreground">
            Loading teaching history…
          </div>
        </div>
      )
    }
    if (teachingHistoryError) {
      return (
        <div className="page__section max-w-2xl mx-auto py-8">
          <Card className="border-danger/30">
            <CardBody className="py-12 text-center flex flex-col items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-danger/10 text-danger flex items-center justify-center">
                <AlertCircle size={28} />
              </div>
              <div className="text-lg font-semibold text-foreground">
                Unable to load teaching history
              </div>
              <p className="text-sm text-muted-foreground max-w-md">
                {teachingHistoryError.message ||
                  'Teaching allocation records could not be retrieved.'}
              </p>
              <Button variant="outline" size="sm" onClick={() => {
                setTeachingHistoryError(null)
                setTeachingHistoryLoading(true)
                setTimeout(() => setTeachingHistoryLoading(false), 500)
              }}>
                Retry
              </Button>
            </CardBody>
          </Card>
        </div>
      )
    }
    if (teachingHistoryRecords.length === 0) {
      return (
        <div className="page__section max-w-2xl mx-auto py-8">
          <Card variant="hover">
            <CardBody className="py-12 text-center flex flex-col items-center gap-4">
              <Users size={32} className="text-muted-foreground shrink-0 mb-2 opacity-60" />
              <h3 className="text-base font-medium text-foreground">
                No teaching allocations on record
              </h3>
              <p className="text-sm text-muted-foreground max-w-md">
                This teacher is not currently allocated to any students. The
                backend tracks current allocations but does not store
                start/end dates or completed teaching sessions, so a full
                teaching history is not available.
              </p>
            </CardBody>
          </Card>
        </div>
      )
    }
    return (
      <div className="page__section py-8">
        <div className="card">
          <div className="card__header border-b border-border py-4 px-6">
            <div className="flex items-center gap-2">
              <Briefcase size={18} className="text-primary shrink-0" />
              <h3 className="card__title">Teaching History</h3>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Current student allocations sourced from the teacher profile.
            </p>
          </div>
          <div className="card__body p-0">
            <div className="overflow-x-auto border-b border-border">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-surface-2/50">
                    <th className="px-6 py-3 text-muted-foreground font-medium">Student</th>
                    <th className="px-6 py-3 text-muted-foreground font-medium">Class / Level</th>
                    <th className="px-6 py-3 text-muted-foreground font-medium">Subject</th>
                    <th className="px-6 py-3 text-muted-foreground font-medium">Allocation Date</th>
                    <th className="px-6 py-3 text-muted-foreground font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {teachingHistoryRecords.map((student) => (
                    <tr key={`${teacher.id}-${student.name}`} className="border-b border-border hover:bg-surface-2/50 transition-colors">
                      <td className="px-6 py-4 text-foreground font-medium">{student.name || 'Authorized Student'}</td>
                      <td className="px-6 py-4 text-foreground">{student.class || '—'}</td>
                      <td className="px-6 py-4 text-foreground">{student.subject || '—'}</td>
                      <td className="px-6 py-4 text-foreground">{teacher.studentAllocation?.allocationDate || '—'}</td>
                      <td className="px-6 py-4"><Badge variant="success" size="sm">Current</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 px-6 py-3 text-xs text-muted-foreground border-t border-border">
              Allocations shown are current assignments. The backend does not
              record allocation start/end dates or completed teaching sessions,
              so historical/completed allocations are not available. The
              teacher's availability status ({teacher.studentAllocation?.status ||
                'unallocated'}) is an operational flag and is not treated as
              teaching history.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const renderPayoutSettingsTab = () => {
    const methods = Array.isArray(payoutSettings?.methods) ? payoutSettings.methods : []
    const primary = methods.find((m) => m.isPrimary) || methods[0]

    return (
      <div className="space-y-6">
        <Card variant="hover">
          <CardHeader className="border-b border-border py-4 px-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Landmark size={18} className="text-primary shrink-0" />
                <h3 className="card__title">Teacher Payout &amp; Disbursal Destination</h3>
              </div>
              {primary && (
                <Badge variant="primary" size="sm">
                  {primary.type === 'upi' ? 'Default: UPI' : 'Default: Bank Account'}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardBody className="p-6">
            {payoutLoading ? (
              <div className="py-8 text-center text-muted-foreground text-sm">
                <Loader2 className="animate-spin text-primary inline mr-2" size={16} /> Loading payout settings from database...
              </div>
            ) : methods.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground text-sm">
                No payout method added by this teacher yet. The teacher can configure their Bank A/C or UPI in their dashboard under Payment Details.
              </div>
            ) : (
              <div className="space-y-4">
                {methods.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-xl border border-border bg-surface-2 flex flex-col gap-3"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {m.type === 'upi' ? (
                            <Badge variant="primary" size="xs">
                              <Smartphone size={11} className="mr-1 inline" /> UPI Method
                            </Badge>
                          ) : (
                            <Badge variant="outline" size="xs">
                              <Landmark size={11} className="mr-1 inline" /> Bank Transfer
                            </Badge>
                          )}
                          {m.isPrimary && <Badge variant="success" size="xs">Default</Badge>}
                        </div>
                        {m.type === 'bank' ? (
                          <div className="text-sm">
                            <b>{m.bankName || 'Bank'}</b> · A/C:{' '}
                            <code className="font-bold">{m.accountNumber}</code> · IFSC:{' '}
                            <code>{m.ifscCode}</code>
                            {m.accountHolderName && (
                              <div className="text-xs text-muted-foreground">
                                Account Holder: {m.accountHolderName}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-sm">
                            <b>UPI VPA: </b>{' '}
                            <code className="font-bold">{m.upiId || 'QR Code only'}</code>
                            {m.accountHolderName && (
                              <div className="text-xs text-muted-foreground">
                                Account Holder: {m.accountHolderName}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {m.qrCodeUrl && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowQrId(showQrId === m.id ? null : m.id)}
                          >
                            <QrCode size={13} className="mr-1" />
                            {showQrId === m.id ? 'Hide QR' : 'View QR'}
                          </Button>
                        )}
                      </div>
                    </div>

                    {showQrId === m.id && m.qrCodeUrl && (
                      <div className="w-full text-center py-4 border-t border-border mt-2 bg-surface rounded-lg">
                        <p className="text-xs text-muted-foreground mb-2">
                          Teacher UPI QR Code (Cloudinary verified asset):
                        </p>
                        <img
                          src={m.qrCodeUrl}
                          alt="Teacher QR"
                          className="max-h-48 mx-auto rounded-lg border border-border p-2 bg-white"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    )
  }

  return (
    <div className="page__section">
      {/* Top Header & Breadcrumbs adhering to Meridian standard */}
      <header className="page__header mb-6">
        <div className="page__headline">
          <nav className="breadcrumb mb-2">
            <span className="breadcrumb__item">
              <Link to="/admin/teachers" className="hover:text-primary transition-colors flex items-center gap-1.5">
                <ChevronLeft size={14} /> Teachers
              </Link>
            </span>
            <span className="breadcrumb__item" aria-current="page">
              Teacher #{teacher.id}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="page__title">{teacher.name}</h1>
            <TeacherStatusBadge type="account" value={teacher.account?.status} />
            <TeacherStatusBadge type="allocation" value={teacher.studentAllocation?.status} />
            {teacher.isRealApi && (
              <Badge variant="info" size="xs" dot>
                Live API Synced
              </Badge>
            )}
            {teacher.isTestRecord && (
              <Badge variant="warning" size="xs" dot>
                Test Record
              </Badge>
            )}
          </div>
          <p className="page__description">
            Teacher Faculty Profile &bull; Manage qualifications, registration fees, KYC verification, and student tutoring allocations.
          </p>
        </div>

        <div className="page__action flex items-center gap-2">
          {!isEditing ? (
            <>
              <TestRecordToggle
                isTest={Boolean(teacher.isTestRecord)}
                onToggle={async (next) => {
                  try {
                    const res = await updateTeacher(teacher.id, { isTestRecord: next })
                    setTeacher(res?.doc || res || { ...teacher, isTestRecord: next })
                    setSaveSuccess(next ? 'Tagged as Test Record (excluded from finance analytics).' : 'Removed Test Record tag.')
                  } catch (err) {
                    setSaveError(err.message || 'Could not update test record tag.')
                  }
                }}
              />
              <Button variant="outline" size="sm" onClick={() => navigate('/admin/teachers')}>
                <ChevronLeft size={16} className="mr-1" /> Back to Teachers
              </Button>
              <Button variant="primary" size="sm" onClick={() => {
                setActiveTab('general')
                setIsEditing(true)
              }}>
                <Edit size={15} className="mr-1.5" /> Edit Teacher
              </Button>
              {isSuperAdmin && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setDeleteConfirmOpen(true)}
                  disabled={deletingTeacher}
                >
                  <Trash2 size={15} className="mr-1.5" /> Delete Permanently
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={handleCancelEdit} disabled={saving}>
                <X size={16} className="mr-1" /> Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSave} disabled={saving}>
                {saving ? (
                  <>
                    <Spinner size={16} className="mr-1.5" /> Saving...
                  </>
                ) : (
                  <>
                    <Save size={16} className="mr-1.5" /> Save Changes
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </header>

      {/* Success / Error Alerts */}
      {saveSuccess && (
        <Alert variant="success" title={saveSuccess} onClose={() => setSaveSuccess('')} />
      )}

      {saveError && (
        <Alert variant="error" title={saveError} onClose={() => setSaveError('')} />
      )}

      {/* Main Grid: 2/3 Content + 1/3 Sidebar Layout */}
      <Tabs
        defaultValue="general"
        value={activeTab}
        onValueChange={setActiveTab}
        className="teacher-detail-tabs"
      >
        <TabsList className="teacher-detail-tabs__list">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="payout-settings">Payout &amp; Bank Details</TabsTrigger>
          <TabsTrigger value="registration-history">Registration History</TabsTrigger>
          <TabsTrigger value="teaching-history">Teaching History</TabsTrigger>
        </TabsList>
        <TabsContent value="general">
          <div className="enquiry-detail-layout">
        {/* Left Column (2 Cols): Personal & Professional Side-by-Side, KYC Documents */}
        <div className="space-y-6">
          {/* Side-by-Side Cards: Personal Information + Professional Qualifications */}
          <div className="enquiry-cards-row">
            {/* Card 1: Personal Information */}
            <Card variant="hover" className="h-full flex flex-col">
              <CardHeader className="border-b border-border py-4 px-6">
                <div className="flex items-center gap-2.5">
                  <User size={18} className="text-primary shrink-0" />
                  <h3 className="card__title">Personal Information</h3>
                </div>
              </CardHeader>
              <CardBody className="p-6 flex-1 flex flex-col justify-between">
                <div className="detail-card-fields">
                  <div className="detail-field-item">
                    <span className="detail-field-label">Full Name</span>
                    {isEditing ? (
                      <div>
                        <input
                          type="text"
                          value={formData.name}
                          onChange={(e) => handleFieldChange('name', e.target.value)}
                          className="field__control-input text-xs"
                          placeholder="Teacher Full Name"
                        />
                        {formErrors.name && (
                          <span className="text-[11px] text-danger mt-1 block">{formErrors.name}</span>
                        )}
                      </div>
                    ) : (
                      <span className="detail-field-value font-semibold">{teacher.name}</span>
                    )}
                  </div>

                  <div className="detail-field-item">
                    <span className="detail-field-label">Mobile Number</span>
                    {isEditing ? (
                      <div>
                        <input
                          type="text"
                          value={formData.mobile}
                          onChange={(e) => handleFieldChange('mobile', e.target.value)}
                          className="field__control-input text-xs"
                          placeholder="+91 98765 43210"
                        />
                        {formErrors.mobile && (
                          <span className="text-[11px] text-danger mt-1 block">{formErrors.mobile}</span>
                        )}
                      </div>
                    ) : (
                      <a
                        href={`tel:${teacher.mobile}`}
                        className="detail-field-value detail-field-icon-row font-mono text-primary hover:underline font-medium"
                      >
                        <Phone size={15} className="text-muted-foreground shrink-0" />
                        <span>{teacher.mobile || '—'}</span>
                      </a>
                    )}
                  </div>

                  <div className="detail-field-item">
                    <span className="detail-field-label">Email Address</span>
                    {isEditing ? (
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => handleFieldChange('email', e.target.value)}
                        className="field__control-input text-xs"
                        placeholder="teacher@wellfind.academic"
                      />
                    ) : teacher.email ? (
                      <a
                        href={`mailto:${teacher.email}`}
                        className="detail-field-value detail-field-icon-row text-primary hover:underline font-medium"
                      >
                        <Mail size={15} className="text-muted-foreground shrink-0" />
                        <span className="truncate">{teacher.email}</span>
                      </a>
                    ) : (
                      <span className="text-muted-foreground italic text-sm">Not provided</span>
                    )}
                  </div>

                  <div className="detail-field-item">
                    <span className="detail-field-label">Preferred Availability</span>
                    {isEditing ? (
                      <select
                        value={formData.availability}
                        onChange={(e) => handleFieldChange('availability', e.target.value)}
                        className="field__control-select w-full text-xs"
                      >
                        <option value="">Select availability</option>
                        {withCurrentOption(AVAILABILITY_OPTIONS, formData.availability).map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : (
                      <div className="detail-field-value detail-field-icon-row">
                        <Clock size={15} className="text-muted-foreground shrink-0" />
                        <span>{teacher.availability || 'Flexible'}</span>
                      </div>
                    )}
                  </div>

                  <div className="detail-field-item">
                    <span className="detail-field-label">Teaching Locality / Areas Covered</span>
                    {isEditing ? (
                      <select
                        value={formData.locality}
                        onChange={(e) => handleFieldChange('locality', e.target.value)}
                        className="field__control-select w-full text-xs"
                      >
                        <option value="">Select locality in Patna</option>
                        {withCurrentOption(LOCALITY_OPTIONS, formData.locality).map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : (
                      <div className="detail-field-value detail-field-icon-row font-medium">
                        <MapPin size={15} className="text-muted-foreground shrink-0" />
                        <span>{teacher.locality || 'Not specified'}</span>
                      </div>
                    )}
                  </div>
                </div>

                {teacher.applicantNotes && !isEditing && (
                  <div className="detail-notes-card">
                    <span className="detail-notes-title">Applicant Introduction & Notes</span>
                    <p className="detail-notes-text">{teacher.applicantNotes}</p>
                  </div>
                )}
              </CardBody>
            </Card>

            {/* Card 2: Professional Qualifications */}
            <Card variant="hover" className="h-full flex flex-col">
              <CardHeader className="border-b border-border py-4 px-6">
                <div className="flex items-center gap-2.5">
                  <GraduationCap size={18} className="text-primary shrink-0" />
                  <h3 className="card__title">Professional Qualifications</h3>
                </div>
              </CardHeader>
              <CardBody className="p-6 flex-1 flex flex-col justify-between">
                <div className="detail-card-fields">
                  <div className="detail-field-item">
                    <span className="detail-field-label">Highest Qualification</span>
                    {isEditing ? (
                      <select
                        value={formData.qualification}
                        onChange={(e) => handleFieldChange('qualification', e.target.value)}
                        className="field__control-select w-full text-xs"
                      >
                        <option value="">Select qualification</option>
                        {withCurrentOption(QUALIFICATION_OPTIONS, formData.qualification).map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : (
                      <div className="detail-field-value detail-field-icon-row font-semibold">
                        <GraduationCap size={15} className="text-muted-foreground shrink-0" />
                        <span>{teacher.qualification || '—'}</span>
                      </div>
                    )}
                  </div>

                  <div className="detail-field-item">
                    <span className="detail-field-label">Primary Subject</span>
                    {isEditing ? (
                      <div>
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                            gap: '8px 12px',
                            paddingTop: '6px',
                          }}
                        >
                          {Array.from(new Set([...SUBJECT_OPTIONS, ...parseSubjects(formData.primarySubject)])).map((subj) => {
                            const selected = parseSubjects(formData.primarySubject)
                            const checked = selected.includes(subj)
                            return (
                              <label
                                key={subj}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  fontSize: '13px',
                                  fontWeight: 500,
                                  cursor: 'pointer',
                                  userSelect: 'none',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  style={{ width: '15px', height: '15px', accentColor: 'var(--primary, #1f6feb)', cursor: 'pointer', flexShrink: 0 }}
                                  onChange={() => {
                                    const next = checked
                                      ? selected.filter((s) => s !== subj)
                                      : [...selected, subj]
                                    handleFieldChange('primarySubject', next.join(', '))
                                  }}
                                />
                                <span>{subj}</span>
                              </label>
                            )
                          })}
                        </div>
                        {formErrors.primarySubject && (
                          <span className="text-[11px] text-danger mt-1 block">{formErrors.primarySubject}</span>
                        )}
                      </div>
                    ) : (
                      <div>
                        <span className="px-2.5 py-1 text-xs rounded-md bg-primary/10 text-primary font-semibold inline-block">
                          {teacher.primarySubject}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="detail-field-item">
                    <span className="detail-field-label">Teaching Experience</span>
                    {isEditing ? (
                      <input
                        type="number"
                        min="0"
                        max="50"
                        value={formData.experienceYears}
                        onChange={(e) => handleFieldChange('experienceYears', e.target.value)}
                        className="field__control-input text-xs"
                      />
                    ) : (
                      <div className="detail-field-value detail-field-icon-row">
                        <Briefcase size={15} className="text-muted-foreground shrink-0" />
                        <span>
                          {typeof teacher.experienceYears === 'number'
                            ? `${teacher.experienceYears} year${teacher.experienceYears === 1 ? '' : 's'}`
                            : teacher.experienceYears || 'Fresher'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="detail-field-item">
                    <span className="detail-field-label">Classes / Level Taught</span>
                    {isEditing ? (
                      <select
                        value={formData.classLevels}
                        onChange={(e) => handleFieldChange('classLevels', e.target.value)}
                        className="field__control-select w-full text-xs"
                      >
                        <option value="">Select class level</option>
                        {withCurrentOption(CLASS_LEVEL_OPTIONS, formData.classLevels).map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="detail-field-value font-medium">{teacher.classLevels || '—'}</span>
                    )}
                  </div>
                </div>

                {teacher.kyc?.reviewNotes && !isEditing && (
                  <div className="detail-notes-card">
                    <span className="detail-notes-title">Admin Review & Credentials Notes</span>
                    <p className="detail-notes-text">{teacher.kyc.reviewNotes}</p>
                  </div>
                )}
              </CardBody>
            </Card>
          </div>

          {/* Card 3: KYC Verification & Uploaded Documents */}
          <Card variant="hover">
            <CardHeader className="border-b border-border py-4 px-6">
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck size={18} className="text-primary shrink-0" />
                  <h3 className="card__title">KYC Documents & Verification</h3>
                </div>
                <TeacherStatusBadge type="kyc" value={teacher.kyc?.status} />
              </div>
            </CardHeader>
            <CardBody className="p-6 space-y-4">
              {/* Document 1: Aadhaar Card */}
              <div className="doc-row-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <FileText size={20} className="text-muted-foreground shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-foreground">Identity / Aadhaar Card</div>
                    <span className="text-xs text-muted-foreground block mt-0.5">
                      {teacher.kyc?.aadhaarStatus || 'Government ID verification document'}
                    </span>
                  </div>
                </div>
                {teacher.kyc?.aadhaarDocument ? (
                  <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => previewKyc(teacher.kyc.aadhaarDocument, 'Identity / Aadhaar Card')}>Preview</Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={downloadingDoc === 'aadhaar'}
                    onClick={() => handleDownloadDoc(teacher.kyc.aadhaarDocument, 'aadhaar_card')}
                  >
                    {downloadingDoc === 'aadhaar' ? (
                      <Spinner size={14} className="mr-1.5" />
                    ) : (
                      <Download size={14} className="mr-1.5" />
                    )}
                    <span>Download File</span>
                  </Button>
                  </div>
                ) : (
                  <Badge variant="neutral" size="sm">
                    {teacher.kyc?.status === 'verified' ? 'Verified ID' : 'Not Uploaded'}
                  </Badge>
                )}
              </div>

              {/* Document 2: Qualification Certificate */}
              <div className="doc-row-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <GraduationCap size={20} className="text-muted-foreground shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-foreground">Highest Qualification Certificate</div>
                    <span className="text-xs text-muted-foreground block mt-0.5">
                      {teacher.kyc?.qualificationStatus || 'Academic credentials and degree proof'}
                    </span>
                  </div>
                </div>
                {teacher.kyc?.qualificationDocument ? (
                  <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => previewKyc(teacher.kyc.qualificationDocument, 'Qualification Certificate')}>Preview</Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={downloadingDoc === 'qualification'}
                    onClick={() => handleDownloadDoc(teacher.kyc.qualificationDocument, 'qualification_certificate')}
                  >
                    {downloadingDoc === 'qualification' ? (
                      <Spinner size={14} className="mr-1.5" />
                    ) : (
                      <Download size={14} className="mr-1.5" />
                    )}
                    <span>Download File</span>
                  </Button>
                  </div>
                ) : (
                  <Badge variant="neutral" size="sm">
                    {teacher.kyc?.status === 'verified' ? 'Verified Degree' : 'Not Uploaded'}
                  </Badge>
                )}
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Right Column: Registration Fee, Allocation & Account Lifecycle */}
        <div className="space-y-6">
          {/* Card: Registration Fee */}
          <Card variant="hover">
            <CardHeader className="border-b border-border py-4 px-6">
              <div className="flex items-center justify-between w-full gap-2">
                <div className="flex items-center gap-2">
                  <DollarSign size={18} className="text-success shrink-0" />
                  <h3 className="card__title">Registration Fee</h3>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {teacher.registrationFee?.isTestModePayment && !teacher.registrationFee?.deductedAmount && (
                    <Badge variant="warning" size="xs">Test Mode · 1st Payout</Badge>
                  )}
                  {!teacher.registrationFee?.isTestModePayment && teacher.registrationPaymentMeta?.mode === 'test' && (
                    <Badge variant="warning" size="xs">Test Gateway</Badge>
                  )}
                  <TeacherStatusBadge type="fee" value={teacher.registrationFee?.status} />
                </div>
              </div>
            </CardHeader>
            <CardBody className="p-6 text-xs space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground font-medium">Fee Amount</span>
                <span className="font-semibold text-sm text-foreground">
                  ₹{(teacher.registrationFee?.amount ?? 1000).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground font-medium">Academic Year</span>
                <span className="text-foreground">{teacher.registrationFee?.year || '2026–2027'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground font-medium">Payment Date</span>
                <span className="text-foreground">{teacher.registrationFee?.paymentDate || 'Pending'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground font-medium">Transaction Reference</span>
                <span className="font-mono text-muted-foreground truncate max-w-[150px]" title={teacher.registrationFee?.transactionRef}>
                  {teacher.registrationFee?.transactionRef || 'None'}
                </span>
              </div>
              {teacher.registrationFee?.expiresAt && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-medium">Valid Until</span>
                  <span className="text-foreground">
                    {new Date(teacher.registrationFee.expiresAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              )}
              {teacher.registrationFee?.status === 'waived' && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-medium">Fee Mode</span>
                  <span className="font-semibold text-foreground">
                    {teacher.registrationFee?.recoveryMode === 'deduct_from_first_payout'
                      ? 'Deduct on 1st Payout'
                      : teacher.registrationFee?.recoveryMode === 'separate_payment'
                        ? 'Separate Payment'
                        : 'Free / Waived (No Revenue)'}
                  </span>
                </div>
              )}
              {isSuperAdmin && !teacher.registrationFee?.deductedAmount && teacher.registrationFee?.status !== 'paid' && (
                <div className="pt-2 border-t border-border space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    1-Year Registration Fee Control
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    <Button
                      size="sm"
                      variant={
                        teacher.registrationFee?.status === 'waived' &&
                        teacher.registrationFee?.recoveryMode === 'deduct_from_first_payout'
                          ? 'primary'
                          : 'outline'
                      }
                      disabled={savingTestFee}
                      onClick={async () => {
                        setSavingTestFee(true)
                        try {
                          const oneYearIso = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
                          const res = await updateTeacher(teacher.id, {
                            registrationFee: {
                              ...teacher.registrationFee,
                              status: 'waived',
                              recoveryMode: 'deduct_from_first_payout',
                              paymentDate: '1st Payout Deduction',
                              transactionRef: 'DEDUCT-1ST-PAYOUT',
                              expiresAt: teacher.registrationFee?.expiresAt || oneYearIso,
                            },
                          })
                          setTeacher((prev) => ({ ...prev, ...(res?.doc || res || {}) }))
                          setSaveSuccess('1-year fee set to deduct from 1st tuition payout.')
                        } catch (err) {
                          setSaveError(err.message || 'Could not update registration fee mode.')
                        } finally {
                          setSavingTestFee(false)
                        }
                      }}
                    >
                      Deduct from 1st Tuition Payout (1 Year)
                    </Button>
                    <Button
                      size="sm"
                      variant={
                        teacher.registrationFee?.status === 'waived' &&
                        (!teacher.registrationFee?.recoveryMode || teacher.registrationFee?.recoveryMode === 'none')
                          ? 'primary'
                          : 'outline'
                      }
                      disabled={savingTestFee}
                      onClick={async () => {
                        setSavingTestFee(true)
                        try {
                          const oneYearIso = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
                          const res = await updateTeacher(teacher.id, {
                            registrationFee: {
                              ...teacher.registrationFee,
                              status: 'waived',
                              recoveryMode: 'none',
                              paymentDate: 'Waived (Free 1 Year)',
                              transactionRef: 'ADMIN-WAIVED',
                              expiresAt: teacher.registrationFee?.expiresAt || oneYearIso,
                              isTestModePayment: false,
                            },
                          })
                          setTeacher((prev) => ({ ...prev, ...(res?.doc || res || {}) }))
                          setSaveSuccess('1-year registration fee waived (excluded from revenue & reports).')
                        } catch (err) {
                          setSaveError(err.message || 'Could not update registration fee mode.')
                        } finally {
                          setSavingTestFee(false)
                        }
                      }}
                    >
                      Skip / Free for 1 Year (No Revenue)
                    </Button>
                  </div>
                </div>
              )}
              {teacher.registrationPaymentMeta && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-medium">Gateway Mode</span>
                  <span className={`font-semibold ${teacher.registrationPaymentMeta.mode === 'test' ? 'text-amber-700' : 'text-foreground'}`}>
                    {teacher.registrationPaymentMeta.mode === 'test' ? 'Razorpay Test Mode' : 'Razorpay Live'}
                  </span>
                </div>
              )}
              {teacher.registrationFee?.isTestModePayment && !teacher.registrationFee?.deductedAmount && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: '#fffbeb',
                    border: '1px solid #fcd34d',
                    color: '#92400e',
                    fontSize: 12,
                    lineHeight: 1.45,
                  }}
                >
                  <b>Test-Mode Payment Active:</b> Marked temporary for system checking. ₹{(teacher.registrationFee?.amount ?? 1000).toLocaleString('en-IN')} will be deducted once on 1st tuition payout.
                </div>
              )}
              {!teacher.registrationFee?.isTestModePayment && teacher.registrationPaymentMeta?.mode === 'test' && !teacher.registrationFee?.deductedAmount && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: '#fffbeb',
                    border: '1px solid #fcd34d',
                    color: '#92400e',
                    fontSize: 12,
                    lineHeight: 1.45,
                  }}
                >
                  <b>Test Gateway Detected:</b> This payment used Razorpay Test Mode (no real money). Click below to mark for 1st payout deduction.
                </div>
              )}
              {teacher.registrationFee?.status === 'paid' && !teacher.registrationFee?.deductedAmount && (
                <Button
                  size="sm"
                  variant={teacher.registrationFee?.isTestModePayment ? 'outline' : 'primary'}
                  className="w-full"
                  style={
                    teacher.registrationFee?.isTestModePayment
                      ? {
                          width: '100%',
                          background: '#fffbeb',
                          color: '#92400e',
                          borderColor: '#f59e0b',
                        }
                      : {
                          width: '100%',
                          background: '#d97706',
                          color: '#ffffff',
                          borderColor: '#b45309',
                        }
                  }
                  onClick={() => setTestFeeModalOpen(true)}
                >
                  {teacher.registrationFee?.isTestModePayment
                    ? 'Test-Mode Active · Manage / Revert'
                    : 'Mark as Test-Mode Pay (Deduct 1st Payout)'}
                </Button>
              )}
            </CardBody>
          </Card>

          {/* Card: Availability & Student Allocation Management */}
          <Card className="border-primary/20 shadow-md">
            <CardHeader className="bg-surface-2 border-b border-border py-3.5 px-5">
              <div className="flex items-center gap-2">
                <Shield size={18} className="text-primary shrink-0" />
                <h3 className="card__title">Teacher Management</h3>
              </div>
            </CardHeader>
            <CardBody className="p-5 space-y-4">
              {/* Operational Allocation Status (read-only; managed in Allocations) */}
              <div className="field">
                <span className="field__label text-xs font-semibold block mb-1">
                  Student Allocation Status
                </span>
                <div className="status-readonly-row">
                  <span className="text-xs text-foreground font-medium">Current Allocation</span>
                  <TeacherStatusBadge type="allocation" value={teacher.studentAllocation?.status} />
                </div>
                <span className="text-[11px] text-muted-foreground block mt-1">
                  Allocation status is updated automatically when you assign or end a student allocation.
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full mt-2"
                  onClick={() => navigate('/admin/allocation')}
                >
                  <Users size={14} className="mr-1.5" /> Go to Allocation
                </Button>
              </div>

              {/* Account Status */}
              <div className="field">
                <span className="field__label text-xs font-semibold block mb-1">
                  Teacher Account Status
                </span>
                {isEditing ? (
                  <select
                    value={formData.accountStatus}
                    onChange={(e) => handleFieldChange('accountStatus', e.target.value)}
                    className="field__control-select w-full text-xs"
                  >
                    {Object.entries(ACCOUNT_CONFIG).map(([key, cfg]) => (
                      <option key={key} value={key}>
                        {cfg.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="status-readonly-row">
                    <span className="text-xs text-foreground font-medium">Account State</span>
                    <TeacherStatusBadge type="account" value={teacher.account?.status} />
                  </div>
                )}
              </div>

              {/* Admin Staff Informational Row */}
              <div className="field">
                <span className="field__label text-xs font-semibold block mb-1">
                  Managing Staff Account
                </span>
                <div className="reviewer-info-row">
                  <div className="flex items-center gap-2.5 truncate">
                    <User size={15} className="text-muted-foreground shrink-0" />
                    <span className="font-mono text-foreground font-medium truncate text-xs">
                      {currentUser?.email || currentUser?.name || 'Administrator'}
                    </span>
                  </div>
                  <Badge variant="neutral" size="sm" className="shrink-0 font-normal">
                    Super Admin
                  </Badge>
                </div>
              </div>

              {/* Admin API controls: profile status + availability */}
              {!isEditing && (
                <TeacherAdminControls
                  teacherId={teacher.id}
                  userId={teacher.userId}
                  loginEmail={teacher.email}
                  status={teacher.status || teacher.account?.status}
                  availability={teacher.availability}
                  onChanged={loadTeacher}
                />
              )}

              {/* Edit / Save Action Button */}
              {!isEditing ? (
                <>
                <Button
                  variant="primary"
                  className="w-full mt-2"
                  onClick={() => {
                    setActiveTab('general')
                    setIsEditing(true)
                  }}
                >
                  <Edit size={16} className="mr-1.5" /> Edit Teacher Record
                </Button>
                {isSuperAdmin && teacher.email && (
                  <Link
                    to={`/admin/users?tab=teachers&search=${encodeURIComponent(teacher.email)}`}
                    className="button button--outline w-full mt-2 inline-flex items-center justify-center"
                  >
                    <ShieldCheck size={16} className="mr-1.5" /> Assign Admin Roles
                  </Link>
                )}
              </>
              ) : (
                <div className="space-y-2 mt-2">
                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    {saving ? (
                      <>
                        <Spinner size={16} className="mr-1.5" /> Saving Changes...
                      </>
                    ) : (
                      <>
                        <Save size={16} className="mr-1.5" /> Save Record Updates
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={handleCancelEdit}
                    disabled={saving}
                  >
                    <X size={16} className="mr-1.5" /> Cancel Editing
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>

          {/* Metadata Card */}
          <Card variant="hover">
            <CardBody className="py-4 px-5 text-xs text-muted-foreground space-y-2.5">
              <div className="flex justify-between items-center">
                <span>Teacher ID</span>
                <span className="font-mono text-foreground font-semibold">#{teacher.id}</span>
              </div>
              <div className="flex justify-between items-center">
                <span>Registered Date</span>
                <span className="text-foreground">
                  {teacher.account?.createdAt ? new Date(teacher.account.createdAt).toLocaleDateString() : '—'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Data Source</span>
                <span className="font-mono text-xs text-foreground font-medium">
                  {teacher.isRealApi ? 'Payload CMS API' : 'Session Store'}
                </span>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </TabsContent>
    <TabsContent value="payout-settings">
      {renderPayoutSettingsTab()}
    </TabsContent>
    <TabsContent value="registration-history">
      {renderRegistrationHistoryTab()}
    </TabsContent>
    <TabsContent value="teaching-history">
      {renderTeachingHistoryTab()}
    </TabsContent>
  </Tabs>
  <div style={{ marginTop: 20 }}><TeacherFeedbackCard teacherId={id} /></div>
  {previewDoc && <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}
  {testFeeModalOpen && (
    <TestModeFeeModal
      teacherName={teacher.name}
      teacherEmail={teacher.email}
      fee={teacher.registrationFee}
      paymentMeta={teacher.registrationPaymentMeta}
      saving={savingTestFee}
      onClose={() => setTestFeeModalOpen(false)}
      onConfirm={async () => {
        setSavingTestFee(true)
        try {
          const next = !teacher.registrationFee?.isTestModePayment
          const res = await updateTeacher(teacher.id, {
            registrationFee: {
              ...teacher.registrationFee,
              isTestModePayment: next,
              recoveryMode: next ? 'deduct_from_first_payout' : 'none',
            },
          })
          const nextTeacher = res?.doc || res || teacher
          setTeacher((prev) => ({
            ...prev,
            ...nextTeacher,
            registrationPaymentMeta: prev?.registrationPaymentMeta || null,
          }))
          setSaveSuccess(
            next
              ? 'Marked as Test-Mode Payment. ₹1,000 will be deducted from 1st tuition payout.'
              : 'Reverted to normal paid registration fee.',
          )
          setTestFeeModalOpen(false)
        } catch (err) {
          setSaveError(err.message || 'Could not update registration fee mode.')
        } finally {
          setSavingTestFee(false)
        }
      }}
    />
  )}
  {isSuperAdmin && (
    <ConfirmModal
      open={deleteConfirmOpen}
      title="Permanently Delete Teacher?"
      variant="danger"
      confirmLabel="Yes, Delete Permanently"
      cancelLabel="Cancel"
      loading={deletingTeacher}
      message={`This will permanently hard-delete ${teacher?.name || 'this teacher'} and ALL associated records (profile, enquiries, allocations, payouts, financial transactions, feedback, payments, documents, and teacher user account). This action cannot be undone.`}
      onClose={() => {
        if (!deletingTeacher) setDeleteConfirmOpen(false)
      }}
      onConfirm={async () => {
        if (!teacher?.id) return
        setDeletingTeacher(true)
        setSaveError('')
        try {
          await deleteTeacher(teacher.id)
          setDeleteConfirmOpen(false)
          navigate('/admin/teachers', { replace: true })
        } catch (err) {
          setSaveError(err.message || 'Could not permanently delete teacher.')
          setDeleteConfirmOpen(false)
        } finally {
          setDeletingTeacher(false)
        }
      }}
    />
  )}
</div>
  )
}
