import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Building,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileCheck,
  Landmark,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  Upload,
  User,
  Wallet,
  X,
  Pencil,
  ArrowRight,
  ExternalLink,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { Modal, Notice } from '@/pages/admin/adminUi'
import { inputCls, useLoad } from '@/pages/admin/useLoad'
import { useAuth } from '@/hooks/useAuth'
import {
  getMyApplication,
  getMyPayoutSettings,
  saveMyPayoutSettings,
} from '@/services/teacherPortalService'

const POPULAR_BANKS = [
  'State Bank of India',
  'HDFC Bank',
  'ICICI Bank',
  'Punjab National Bank',
  'Axis Bank',
  'Bank of Baroda',
  'Kotak Mahindra Bank',
  'Canara Bank',
  'Union Bank of India',
  'IndusInd Bank',
]

const UPI_SUFFIXES = ['@okhdfcbank', '@okaxis', '@okicici', '@oksbi', '@paytm', '@ybl', '@upi']

/** Formats numbers into standard 4-digit groups: "1234 5678 9012 3456" */
export function formatAccountDigits(val) {
  if (!val) return ''
  const digits = String(val).replace(/\D/g, '').slice(0, 18)
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ')
}

/** Extracts clean digits without spaces */
export function unformatAccountDigits(val) {
  if (!val) return ''
  return String(val).replace(/\D/g, '').slice(0, 18)
}

/** Masked representation with standard 4-digit groups: "•••• •••• •••• 4589" */
export function maskAccountDigits(val) {
  if (!val) return '•••• •••• •••• ••••'
  const clean = unformatAccountDigits(val)
  if (clean.length <= 4) return clean
  const last4 = clean.slice(-4)
  const maskedCount = clean.length - 4
  const chunks = []
  for (let i = 0; i < maskedCount; i += 4) {
    const len = Math.min(4, maskedCount - i)
    chunks.push('•'.repeat(len))
  }
  return [...chunks, last4].join(' ')
}

export default function TeacherPayoutDetails() {
  const { user } = useAuth()
  const { data: app } = useLoad(getMyApplication, [])

  const [methods, setMethods] = useState([])
  const [primaryId, setPrimaryId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState({ error: '', success: '' })

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingMethod, setEditingMethod] = useState(null)
  const [viewingMethod, setViewingMethod] = useState(null)
  const [copiedKey, setCopiedKey] = useState('')

  // Load saved payout methods
  const loadData = async () => {
    setLoading(true)
    try {
      const data = await getMyPayoutSettings(
        user?.id || user?.email,
        app?.fullName || user?.name || ''
      )
      if (data) {
        setMethods(data.methods || [])
        setPrimaryId(data.primaryId || data.methods?.[0]?.id || null)
      }
    } catch {
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [user, app])

  // Save changes to storage/API
  const persistMethods = async (updatedMethods, updatedPrimaryId) => {
    const payload = {
      methods: updatedMethods,
      primaryId: updatedPrimaryId,
      lastSavedAt: new Date().toISOString(),
    }
    setMethods(updatedMethods)
    setPrimaryId(updatedPrimaryId)
    try {
      const res = await saveMyPayoutSettings(user?.id || user?.email, payload)
      if (res && Array.isArray(res.methods)) {
        setMethods(res.methods)
        setPrimaryId(res.primaryId || res.methods[0]?.id || null)
        return res
      }
      return payload
    } catch (err) {
      setMsg({ error: 'Failed to sync payout settings: ' + err.message, success: '' })
      throw err
    }
  }

  // Set a method as primary / default
  const handleSetPrimary = async (methodId) => {
    const updated = methods.map((m) => ({
      ...m,
      isPrimary: m.id === methodId,
    }))
    await persistMethods(updated, methodId)
    setMsg({ error: '', success: 'Default payout method updated successfully!' })
  }

  // Delete a method
  const handleDeleteMethod = async (methodId) => {
    const toDelete = methods.find((m) => m.id === methodId)
    const title =
      toDelete?.type === 'bank'
        ? `${toDelete.bankName} (•••• ${toDelete.accountNumber?.slice(-4) || 'Account'})`
        : `UPI (${toDelete?.upiId || 'Payment Method'})`

    if (!window.confirm(`Are you sure you want to remove ${title}?`)) return

    const updated = methods.filter((m) => m.id !== methodId)
    let newPrimary = primaryId
    if (primaryId === methodId) {
      newPrimary = updated[0]?.id || null
      if (updated[0]) updated[0].isPrimary = true
    }
    await persistMethods(updated, newPrimary)
    setMsg({ error: '', success: 'Payout method removed successfully.' })
  }

  // Open modal to add new
  const handleOpenAdd = () => {
    setEditingMethod(null)
    setIsModalOpen(true)
  }

  // Open modal to edit existing
  const handleOpenEdit = (method) => {
    setEditingMethod(method)
    setIsModalOpen(true)
  }

  // Save from Add/Edit Modal
  const handleSaveMethod = async (methodData) => {
    let updated = []
    let newPrimary = primaryId

    if (editingMethod) {
      // Update existing
      updated = methods.map((m) => (m.id === editingMethod.id ? { ...m, ...methodData } : m))
      if (methodData.isPrimary) {
        updated = updated.map((m) => ({ ...m, isPrimary: m.id === editingMethod.id }))
        newPrimary = editingMethod.id
      }
    } else {
      // Add new
      const newMethod = {
        ...methodData,
        id: `method_${Date.now()}`,
        createdAt: new Date().toISOString(),
      }
      if (methodData.isPrimary || methods.length === 0) {
        newMethod.isPrimary = true
        updated = methods.map((m) => ({ ...m, isPrimary: false }))
        updated.push(newMethod)
        newPrimary = newMethod.id
      } else {
        updated = [...methods, newMethod]
      }
    }

    try {
      await persistMethods(updated, newPrimary)
      setMsg({
        error: '',
        success: editingMethod
          ? 'Payout method updated and saved to server successfully!'
          : 'New payout method added and saved to server successfully!',
      })
      setIsModalOpen(false)
      setEditingMethod(null)
    } catch (err) {
      setMsg({ error: 'Failed to sync payout method: ' + (err?.message || 'Server error'), success: '' })
    }
  }

  // Copy helper
  const copyToClipboard = (text, key) => {
    if (!text) return
    navigator.clipboard.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(''), 2000)
  }

  const primaryMethod = methods.find((m) => m.id === primaryId) || methods[0]

  return (
    <div className="page__section">
      {/* Enterprise Header */}
      <header className="page__header">
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">Payout Methods</h1>
            <Badge variant="primary" size="sm">
              <ShieldCheck size={13} style={{ marginRight: 4 }} />
              Direct Disbursal
            </Badge>
          </div>
          <p className="page__description">
            Add and manage your bank accounts and UPI IDs to receive monthly tuition fees disbursed by Wellfind Academic.
          </p>
        </div>
        <div className="page__action" style={{ display: 'flex', gap: 10 }}>
          <Button variant="outline" onClick={loadData}>
            <RefreshCw size={15} style={{ marginRight: 6 }} />
            Refresh
          </Button>
          <Button onClick={handleOpenAdd}>
            <Plus size={16} style={{ marginRight: 6 }} />
            Add Payout Method
          </Button>
        </div>
      </header>

      <Notice error={msg.error} success={msg.success} onClose={() => setMsg({ error: '', success: '' })} />

      {/* Enterprise Overview Banner */}
      <div className="wf-ent-summary-banner">
        <div className="wf-ent-summary-left">
          <div className="wf-ent-summary-icon">
            <Landmark size={24} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
              <span className="wf-ent-summary-label">Default Payout Destination</span>
              {primaryMethod && (
                <span className="wf-ent-active-pill">
                  <Check size={11} style={{ marginRight: 3 }} /> Active
                </span>
              )}
            </div>
            {primaryMethod ? (
              <b className="wf-ent-summary-val">
                {primaryMethod.type === 'bank' ? (
                  <>
                    {primaryMethod.bankName || 'Bank Account'} · A/C {maskAccountDigits(primaryMethod.accountNumber)}
                  </>
                ) : (
                  <>UPI · {primaryMethod.upiId || 'QR Code Method'}</>
                )}
              </b>
            ) : (
              <b className="wf-ent-summary-val" style={{ color: 'var(--color-muted-foreground)', fontWeight: 500 }}>
                No default payout method configured yet
              </b>
            )}
            <p className="wf-ent-summary-sub">
              Disbursed directly between the 1st and 5th of every month. Zero processing fee.
            </p>
          </div>
        </div>

        <div className="wf-ent-summary-right">
          <div className="wf-ent-stat-item">
            <small>Configured Methods</small>
            <b>{methods.length}</b>
          </div>
          <div className="wf-ent-stat-item">
            <small>Disbursal Status</small>
            <b style={{ color: primaryMethod ? 'var(--color-success)' : 'var(--color-warning)' }}>
              {primaryMethod ? 'Ready' : 'Action Needed'}
            </b>
          </div>
        </div>
      </div>

      {/* Methods Section Header */}
      <div className="wf-methods-head">
        <div>
          <h3>Your Saved Payout Methods</h3>
          <p>Admin will transfer your earnings to the default method marked with the green badge.</p>
        </div>
        {methods.length > 0 && (
          <Button size="sm" variant="outline" onClick={handleOpenAdd}>
            <Plus size={14} style={{ marginRight: 4 }} /> Add Another Method
          </Button>
        )}
      </div>

      {/* Payout Methods Grid */}
      {methods.length === 0 ? (
        <Card>
          <div className="wf-ent-empty-state">
            <div className="wf-ent-empty-icon">
              <Wallet size={38} />
            </div>
            <h3>No payout method added yet</h3>
            <p>
              Add a direct bank account (NEFT/IMPS) or your UPI ID with QR code so the Wellfind administration can
              transfer your student earnings directly to you.
            </p>
            <Button onClick={handleOpenAdd}>
              <Plus size={16} style={{ marginRight: 6 }} />
              Add Payout Method
            </Button>
          </div>
        </Card>
      ) : (
        <div className="wf-methods-grid">
          {methods.map((method) => {
            const isPrimary = method.id === primaryId || method.isPrimary
            return (
              <div
                key={method.id}
                className={`wf-method-card ${isPrimary ? 'is-primary-card' : ''}`}
                onClick={() => setViewingMethod(method)}
              >
                {/* Card Top */}
                <div className="wf-method-card__top">
                  <div className="wf-method-card__brand">
                    <div className={`wf-method-avatar is-${method.type}`}>
                      {method.type === 'bank' ? <Landmark size={20} /> : <Smartphone size={20} />}
                    </div>
                    <div>
                      <b className="wf-method-title">
                        {method.type === 'bank'
                          ? method.bankName || 'Direct Bank Account'
                          : 'UPI / QR Code Transfer'}
                      </b>
                      <span className="wf-method-sub">
                        {method.type === 'bank'
                          ? `${method.accountType === 'current' ? 'Current' : 'Savings'} Account`
                          : 'Instant Payment'}
                      </span>
                    </div>
                  </div>

                  {isPrimary ? (
                    <span className="wf-primary-pill">
                      <Star size={11} fill="currentColor" style={{ marginRight: 4 }} />
                      Default Payout
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="wf-set-default-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleSetPrimary(method.id)
                      }}
                    >
                      Set as Default
                    </button>
                  )}
                </div>

                {/* Card Body */}
                <div className="wf-method-card__body">
                  {method.type === 'bank' ? (
                    <div className="wf-method-details-box">
                      <div className="wf-method-info-row">
                        <small>ACCOUNT NUMBER</small>
                        <b style={{ fontFamily: 'monospace, sans-serif', letterSpacing: '0.08em', fontSize: '15px' }}>
                          {maskAccountDigits(method.accountNumber)}
                        </b>
                      </div>
                      <div className="wf-method-meta-grid">
                        <div>
                          <small>BENEFICIARY</small>
                          <span>{method.accountHolderName || '—'}</span>
                        </div>
                        <div>
                          <small>IFSC CODE</small>
                          <span style={{ fontFamily: 'monospace, sans-serif', fontWeight: 600 }}>{method.ifscCode || '—'}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="wf-method-details-box">
                      <div className="wf-method-info-row">
                        <small>UPI ID / VPA</small>
                        <b style={{ color: 'var(--color-primary)', fontSize: '15px' }}>{method.upiId || '—'}</b>
                      </div>
                      <div className="wf-method-meta-grid">
                        <div>
                          <small>HOLDER NAME</small>
                          <span>{method.accountHolderName || '—'}</span>
                        </div>
                        <div>
                          <small>QR CODE</small>
                          {method.qrCodeUrl ? (
                            <span className="wf-qr-avail-pill">
                              <CheckCircle2 size={12} color="var(--color-success)" style={{ marginRight: 4 }} />
                              QR Attached
                            </span>
                          ) : (
                            <span className="wf-muted">No QR</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="wf-method-card__foot" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="wf-card-action-btn"
                    onClick={() => setViewingMethod(method)}
                  >
                    <Eye size={14} style={{ marginRight: 4 }} /> View Details
                  </button>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="wf-card-action-btn"
                      onClick={() => handleOpenEdit(method)}
                      title="Edit method details"
                    >
                      <Pencil size={13} style={{ marginRight: 4 }} /> Edit
                    </button>
                    <button
                      type="button"
                      className="wf-card-action-btn is-danger"
                      onClick={() => handleDeleteMethod(method.id)}
                      title="Remove method"
                    >
                      <Trash2 size={13} style={{ marginRight: 4 }} /> Remove
                    </button>
                  </div>
                </div>
              </div>
            )
          })}

          {/* Dotted "Add Another" Card */}
          <button type="button" className="wf-add-another-card" onClick={handleOpenAdd}>
            <div className="wf-add-another-icon">
              <Plus size={22} />
            </div>
            <b>Add Another Payout Method</b>
            <span>Configure a secondary bank account or UPI ID</span>
          </button>
        </div>
      )}

      {/* Enterprise Security & Payout Assurance Footer */}
      <div className="wf-ent-trust-row">
        <div className="wf-trust-card">
          <ShieldCheck size={20} className="wf-trust-icon" />
          <div>
            <b>Verified Payout Details</b>
            <span>Used only for your approved fee payouts. Keep your primary method up to date.</span>
          </div>
        </div>

        <div className="wf-trust-card">
          <CalendarClockIcon size={20} className="wf-trust-icon" />
          <div>
            <b>Timely Monthly Disbursals</b>
            <span>Earnings from live teaching sessions are transferred directly on the 1st–5th of every month.</span>
          </div>
        </div>

        <div className="wf-trust-card">
          <Lock size={20} className="wf-trust-icon" />
          <div>
            <b>Strict Confidentiality</b>
            <span>Wellfind will never ask for your UPI PIN, Netbanking password, or OTP.</span>
          </div>
        </div>
      </div>

      {/* Add / Edit Payout Method Modal */}
      {isModalOpen && (
        <AddEditMethodModal
          method={editingMethod}
          defaultName={app?.fullName || user?.name || ''}
          onClose={() => {
            setIsModalOpen(false)
            setEditingMethod(null)
          }}
          onSave={handleSaveMethod}
        />
      )}

      {/* View Method Details Modal */}
      {viewingMethod && (
        <ViewMethodDetailsModal
          method={viewingMethod}
          isPrimary={viewingMethod.id === primaryId}
          onClose={() => setViewingMethod(null)}
          onSetPrimary={() => {
            handleSetPrimary(viewingMethod.id)
            setViewingMethod(null)
          }}
          onEdit={() => {
            setViewingMethod(null)
            handleOpenEdit(viewingMethod)
          }}
          onCopy={copyToClipboard}
          copiedKey={copiedKey}
        />
      )}
    </div>
  )
}

function CalendarClockIcon({ size = 20, className }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5" />
      <path d="M16 2v4" />
      <path d="M8 2v4" />
      <path d="M3 10h18" />
      <circle cx="17.5" cy="17.5" r="4.5" />
      <path d="M17.5 15v2.5l1.5 1" />
    </svg>
  )
}

/** Modal to Add or Edit a single Payout Method cleanly */
function AddEditMethodModal({ method, defaultName, onClose, onSave }) {
  const isEditing = Boolean(method)
  const [methodType, setMethodType] = useState(method?.type || 'bank') // 'bank' | 'upi'
  const [accountHolderName, setAccountHolderName] = useState(
    method?.accountHolderName || defaultName || ''
  )
  const [bankName, setBankName] = useState(method?.bankName || '')
  
  // Format account numbers in 4-digit groups by default
  const [accountNumber, setAccountNumber] = useState(
    method?.accountNumber ? formatAccountDigits(method.accountNumber) : ''
  )
  const [confirmAccountNumber, setConfirmAccountNumber] = useState(
    method?.accountNumber ? formatAccountDigits(method.accountNumber) : ''
  )
  const [ifscCode, setIfscCode] = useState(method?.ifscCode || '')
  const [accountType, setAccountType] = useState(method?.accountType || 'savings')
  const [branchName, setBranchName] = useState(method?.branchName || '')
  const [upiId, setUpiId] = useState(method?.upiId || '')
  const [qrCodeUrl, setQrCodeUrl] = useState(method?.qrCodeUrl || '')
  const [qrFileName, setQrFileName] = useState(method?.qrFileName || '')
  const [isPrimary, setIsPrimary] = useState(Boolean(method?.isPrimary))

  // Show plain numbers visible by default as requested
  const [showAccountNum, setShowAccountNum] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef(null)

  // Validations based on clean unformatted digits
  const rawAccount = unformatAccountDigits(accountNumber)
  const rawConfirm = unformatAccountDigits(confirmAccountNumber)
  const isAccountMatch = rawAccount && rawConfirm ? rawAccount === rawConfirm : true
  const isIfscValid = ifscCode ? /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode.trim()) : true
  const isUpiValid = upiId ? /^[\w.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(upiId.trim()) : true

  const handleQrUpload = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (PNG, JPG, WebP).')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image file size must be under 5 MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = (e) => {
      setQrCodeUrl(e.target.result)
      setQrFileName(file.name)
      setError('')
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (methodType === 'bank') {
      if (!accountHolderName.trim()) {
        setError('Please enter the Account Holder Name.')
        return
      }
      if (!bankName.trim()) {
        setError('Please select or enter the Bank Name.')
        return
      }
      if (!rawAccount) {
        setError('Please enter the Bank Account Number.')
        return
      }
      if (rawAccount.length < 9 || rawAccount.length > 18) {
        setError('Bank Account Number must be between 9 and 18 digits.')
        return
      }
      if (rawAccount !== rawConfirm) {
        setError('Account Number and Confirm Account Number do not match.')
        return
      }
      if (!ifscCode.trim() || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode.trim())) {
        setError('Please enter a valid 11-character IFSC Code (e.g. SBIN0001234).')
        return
      }
    } else {
      if (!upiId.trim() && !qrCodeUrl) {
        setError('Please enter either a UPI ID or upload your UPI QR Code image.')
        return
      }
      if (upiId && !isUpiValid) {
        setError('Please enter a valid UPI ID (e.g. name@okhdfcbank or 9876543210@paytm).')
        return
      }
    }

    setSaving(true)
    try {
      await onSave({
        type: methodType,
        accountHolderName: accountHolderName.trim(),
        bankName: methodType === 'bank' ? bankName.trim() : '',
        accountNumber: methodType === 'bank' ? rawAccount : '',
        ifscCode: methodType === 'bank' ? ifscCode.trim().toUpperCase() : '',
        accountType: methodType === 'bank' ? accountType : '',
        branchName: methodType === 'bank' ? branchName.trim() : '',
        upiId: methodType === 'upi' ? upiId.trim() : '',
        qrCodeUrl: methodType === 'upi' ? qrCodeUrl : '',
        qrFileName: methodType === 'upi' ? qrFileName : '',
        isPrimary,
      })
    } catch (err) {
      setError(err?.message || 'Failed to save payout method. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={isEditing ? 'Edit Payout Method' : 'Add Payout Method'}
      description="Choose your receiving method and enter verified banking or UPI details."
      onClose={onClose}
      wide
    >
      <form onSubmit={handleSubmit} className="wf-form" style={{ padding: '4px 0' }}>
        {/* Step 1: Method Selector */}
        {!isEditing && (
          <div className="wf-field" style={{ marginBottom: 16 }}>
            <span className="wf-field__label">Select Method Type</span>
            <div className="wf-modal-type-grid">
              <label
                className={`wf-modal-type-card ${methodType === 'bank' ? 'is-active' : ''}`}
                onClick={() => setMethodType('bank')}
              >
                <input
                  type="radio"
                  name="modal_method_type"
                  checked={methodType === 'bank'}
                  onChange={() => setMethodType('bank')}
                />
                <div className="wf-modal-type-icon">
                  <Landmark size={22} />
                </div>
                <div>
                  <b>Bank Account (बैंक खाता)</b>
                  <span>Direct NEFT / IMPS transfer to your savings or current account</span>
                </div>
              </label>

              <label
                className={`wf-modal-type-card ${methodType === 'upi' ? 'is-active' : ''}`}
                onClick={() => setMethodType('upi')}
              >
                <input
                  type="radio"
                  name="modal_method_type"
                  checked={methodType === 'upi'}
                  onChange={() => setMethodType('upi')}
                />
                <div className="wf-modal-type-icon">
                  <Smartphone size={22} />
                </div>
                <div>
                  <b>UPI ID &amp; QR Code (यूपीआई)</b>
                  <span>Instant transfer via GPay, PhonePe, Paytm or QR scanner image</span>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* Step 2: Form Fields */}
        {methodType === 'bank' ? (
          <div className="wf-form-section" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Account Holder Name */}
            <div className="wf-field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <label className="wf-field__label" style={{ margin: 0 }}>Account Holder Name *</label>
                {defaultName && !accountHolderName && (
                  <button
                    type="button"
                    className="wf-link-btn"
                    onClick={() => setAccountHolderName(defaultName)}
                  >
                    Use name ({defaultName})
                  </button>
                )}
              </div>
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                    color: 'var(--color-muted-foreground)',
                    display: 'flex',
                    alignItems: 'center',
                    zIndex: 2,
                  }}
                >
                  <User size={16} />
                </div>
                <input
                  type="text"
                  required
                  className={inputCls}
                  style={{ paddingLeft: 42, height: 44, width: '100%', borderRadius: 10 }}
                  placeholder="Full name as printed on bank passbook"
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                />
              </div>
            </div>

            {/* Bank Name */}
            <div className="wf-field">
              <label className="wf-field__label" style={{ marginBottom: 4 }}>Bank Name *</label>
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                    color: 'var(--color-muted-foreground)',
                    display: 'flex',
                    alignItems: 'center',
                    zIndex: 2,
                  }}
                >
                  <Landmark size={16} />
                </div>
                <input
                  type="text"
                  required
                  className={inputCls}
                  style={{ paddingLeft: 42, height: 44, width: '100%', borderRadius: 10 }}
                  placeholder="e.g. State Bank of India, HDFC Bank"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                />
              </div>
              <div className="wf-quick-chips" style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <small style={{ color: 'var(--color-muted-foreground)', alignSelf: 'center', marginRight: 4 }}>Popular:</small>
                {POPULAR_BANKS.slice(0, 5).map((bank) => (
                  <button
                    key={bank}
                    type="button"
                    className={`wf-chip ${bankName === bank ? 'is-active' : ''}`}
                    onClick={() => setBankName(bank)}
                  >
                    {bank}
                  </button>
                ))}
              </div>
            </div>

            {/* Account Number & Confirm Account Number (Side by side in single row) */}
            <div className="wf-grid-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
              {/* Account Number with 4-digit grouping */}
              <div className="wf-field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <label className="wf-field__label" style={{ margin: 0 }}>Account Number *</label>
                  <span style={{ fontSize: 11, color: 'var(--color-muted-foreground)' }}>Grouped by 4s</span>
                </div>
                <div
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    width: '100%',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: 14,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      pointerEvents: 'none',
                      color: 'var(--color-muted-foreground)',
                      display: 'flex',
                      alignItems: 'center',
                      zIndex: 2,
                    }}
                  >
                    <CreditCard size={16} />
                  </div>
                  <input
                    type={showAccountNum ? 'text' : 'password'}
                    required
                    inputMode="numeric"
                    className={inputCls}
                    style={{
                      paddingLeft: 42,
                      paddingRight: 42,
                      height: 44,
                      width: '100%',
                      borderRadius: 10,
                      fontFamily: 'monospace, sans-serif',
                      letterSpacing: '0.08em',
                      fontSize: '15px',
                      fontWeight: 600,
                    }}
                    placeholder="e.g. 5010 0234 5678 90"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(formatAccountDigits(e.target.value))}
                  />
                  <button
                    type="button"
                    className="wf-input-eye-btn"
                    style={{
                      position: 'absolute',
                      right: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 0,
                      padding: 4,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      color: 'var(--color-muted-foreground)',
                      zIndex: 2,
                    }}
                    onClick={() => setShowAccountNum(!showAccountNum)}
                    title={showAccountNum ? 'Hide digits' : 'Show digits'}
                  >
                    {showAccountNum ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Confirm Account Number with 4-digit grouping */}
              <div className="wf-field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <label className="wf-field__label" style={{ margin: 0 }}>Confirm Account Number *</label>
                  {rawConfirm && isAccountMatch && (
                    <span style={{ fontSize: 11, color: 'var(--color-success)', fontWeight: 600 }}>✓ Matches</span>
                  )}
                </div>
                <div
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    width: '100%',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: 14,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      pointerEvents: 'none',
                      color: 'var(--color-muted-foreground)',
                      display: 'flex',
                      alignItems: 'center',
                      zIndex: 2,
                    }}
                  >
                    <CreditCard size={16} />
                  </div>
                  <input
                    type={showAccountNum ? 'text' : 'password'}
                    required
                    inputMode="numeric"
                    className={inputCls}
                    style={{
                      paddingLeft: 42,
                      paddingRight: 42,
                      height: 44,
                      width: '100%',
                      borderRadius: 10,
                      fontFamily: 'monospace, sans-serif',
                      letterSpacing: '0.08em',
                      fontSize: '15px',
                      fontWeight: 600,
                      borderColor: !isAccountMatch ? 'var(--color-danger)' : undefined,
                    }}
                    placeholder="Re-enter account number"
                    value={confirmAccountNumber}
                    onChange={(e) => setConfirmAccountNumber(formatAccountDigits(e.target.value))}
                  />
                  <button
                    type="button"
                    className="wf-input-eye-btn"
                    style={{
                      position: 'absolute',
                      right: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 0,
                      padding: 4,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      color: 'var(--color-muted-foreground)',
                      zIndex: 2,
                    }}
                    onClick={() => setShowAccountNum(!showAccountNum)}
                    title={showAccountNum ? 'Hide digits' : 'Show digits'}
                  >
                    {showAccountNum ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {!isAccountMatch && (
                  <span className="wf-field__hint" style={{ color: 'var(--color-danger)', marginTop: 4 }}>
                    Account numbers do not match.
                  </span>
                )}
              </div>
            </div>

            {/* IFSC Code & Account Type */}
            <div className="wf-grid-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
              <div className="wf-field">
                <label className="wf-field__label" style={{ marginBottom: 4 }}>IFSC Code *</label>
                <div
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    width: '100%',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: 14,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      pointerEvents: 'none',
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--color-muted-foreground)',
                      zIndex: 2,
                    }}
                  >
                    IFSC
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={11}
                    className={inputCls}
                    style={{ paddingLeft: 46, height: 44, width: '100%', borderRadius: 10, textTransform: 'uppercase', fontFamily: 'monospace, sans-serif', fontWeight: 600 }}
                    placeholder="e.g. SBIN0001234"
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  />
                </div>
                {ifscCode && !isIfscValid && (
                  <span className="wf-field__hint" style={{ color: 'var(--color-danger)', marginTop: 4 }}>
                    11-character code (4 letters, 0, 6 letters/digits).
                  </span>
                )}
                {ifscCode && isIfscValid && (
                  <span className="wf-field__hint" style={{ color: 'var(--color-success)', marginTop: 4 }}>
                    ✓ Valid IFSC code
                  </span>
                )}
              </div>

              <div className="wf-field">
                <label className="wf-field__label" style={{ marginBottom: 4 }}>Account Type</label>
                <select
                  className={inputCls}
                  style={{ height: 44, width: '100%', borderRadius: 10, paddingLeft: 14 }}
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value)}
                >
                  <option value="savings">Savings Account (बचत खाता)</option>
                  <option value="current">Current Account (चालू खाता)</option>
                </select>
              </div>
            </div>

            {/* Branch Name & City */}
            <div className="wf-field">
              <label className="wf-field__label" style={{ marginBottom: 4 }}>Branch Name &amp; City (Optional)</label>
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                    color: 'var(--color-muted-foreground)',
                    display: 'flex',
                    alignItems: 'center',
                    zIndex: 2,
                  }}
                >
                  <Building size={16} />
                </div>
                <input
                  type="text"
                  className={inputCls}
                  style={{ paddingLeft: 42, height: 44, width: '100%', borderRadius: 10 }}
                  placeholder="e.g. Boring Road Branch, Patna"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="wf-form-section" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Beneficiary Name */}
            <div className="wf-field">
              <label className="wf-field__label" style={{ marginBottom: 4 }}>Beneficiary Name (Optional)</label>
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                    color: 'var(--color-muted-foreground)',
                    display: 'flex',
                    alignItems: 'center',
                    zIndex: 2,
                  }}
                >
                  <User size={16} />
                </div>
                <input
                  type="text"
                  className={inputCls}
                  style={{ paddingLeft: 42, height: 44, width: '100%', borderRadius: 10 }}
                  placeholder="Your full name"
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                />
              </div>
            </div>

            {/* UPI ID */}
            <div className="wf-field">
              <label className="wf-field__label" style={{ marginBottom: 4 }}>UPI ID / VPA</label>
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 14,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                    fontWeight: 700,
                    color: 'var(--color-muted-foreground)',
                    fontSize: 14,
                    zIndex: 2,
                  }}
                >
                  @
                </div>
                <input
                  type="text"
                  className={inputCls}
                  style={{ paddingLeft: 38, height: 44, width: '100%', borderRadius: 10 }}
                  placeholder="e.g. yourname@okhdfcbank or 9876543210@paytm"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value.trim().toLowerCase())}
                />
              </div>
              <div className="wf-quick-chips" style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <small style={{ color: 'var(--color-muted-foreground)', alignSelf: 'center', marginRight: 4 }}>Handles:</small>
                {UPI_SUFFIXES.map((suffix) => (
                  <button
                    key={suffix}
                    type="button"
                    className="wf-chip"
                    onClick={() => {
                      const raw = upiId.includes('@') ? upiId.split('@')[0] : upiId
                      setUpiId(`${raw}${suffix}`)
                    }}
                  >
                    {suffix}
                  </button>
                ))}
              </div>
            </div>

            {/* Upload QR Code */}
            <div className="wf-field">
              <label className="wf-field__label" style={{ marginBottom: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Upload UPI QR Code (क्यूआर कोड अपलोड)</span>
                <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--color-muted-foreground)' }}>
                  Optional if UPI ID is given
                </span>
              </label>

              {!qrCodeUrl ? (
                <div
                  className="wf-qr-dropzone-box"
                  style={{
                    border: '2px dashed color-mix(in srgb, var(--color-primary) 50%, var(--color-border))',
                    borderRadius: 14,
                    background: 'color-mix(in srgb, var(--color-primary) 3%, var(--color-surface-2))',
                    padding: '24px 20px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                    transition: 'all 0.2s ease',
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.currentTarget.style.borderColor = 'var(--color-primary)'
                    e.currentTarget.style.background = 'color-mix(in srgb, var(--color-primary) 8%, var(--color-surface-2))'
                  }}
                  onDragLeave={(e) => {
                    e.currentTarget.style.borderColor = 'color-mix(in srgb, var(--color-primary) 50%, var(--color-border))'
                    e.currentTarget.style.background = 'color-mix(in srgb, var(--color-primary) 3%, var(--color-surface-2))'
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    e.currentTarget.style.borderColor = 'color-mix(in srgb, var(--color-primary) 50%, var(--color-border))'
                    e.currentTarget.style.background = 'color-mix(in srgb, var(--color-primary) 3%, var(--color-surface-2))'
                    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                      handleQrUpload(e.dataTransfer.files[0])
                    }
                  }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png, image/jpeg, image/jpg, image/webp"
                    style={{ display: 'none' }}
                    onChange={(e) => e.target.files && handleQrUpload(e.target.files[0])}
                  />

                  {/* Visual QR Icon Badge */}
                  <div
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 16,
                      background: 'color-mix(in srgb, var(--color-primary) 12%, transparent)',
                      color: 'var(--color-primary)',
                      display: 'grid',
                      placeItems: 'center',
                      boxShadow: '0 4px 12px color-mix(in srgb, var(--color-primary) 15%, transparent)',
                    }}
                  >
                    <QrCode size={28} />
                  </div>

                  <div>
                    <b style={{ fontSize: 15, display: 'block', color: 'var(--color-foreground)', marginBottom: 3 }}>
                      Click or Drag &amp; Drop to upload UPI QR Code
                    </b>
                    <span style={{ fontSize: 13, color: 'var(--color-muted-foreground)', display: 'block', maxWidth: 440, lineHeight: 1.45 }}>
                      Upload a screenshot of your personal QR code from <b>PhonePe</b>, <b>Google Pay</b>, <b>Paytm</b>, or <b>BHIM</b>.
                      Admin will scan this to send direct payouts.
                    </span>
                  </div>

                  {/* Real visual button to make it immediately obvious it's an upload area */}
                  <div style={{ marginTop: 4 }}>
                    <span
                      className="button button--outline button--sm"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        pointerEvents: 'none',
                        background: 'var(--color-surface)',
                        fontWeight: 600,
                      }}
                    >
                      <Upload size={14} /> Choose QR Image File
                    </span>
                  </div>

                  <span
                    style={{
                      fontSize: 11,
                      color: 'var(--color-muted-foreground)',
                      background: 'var(--color-surface)',
                      padding: '2px 8px',
                      borderRadius: 999,
                      border: '1px solid var(--color-border)',
                      marginTop: 2,
                    }}
                  >
                    Supports PNG, JPG, JPEG, WebP • Max 5 MB
                  </span>
                </div>
              ) : (
                <div
                  className="wf-qr-preview-card"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    padding: '14px 18px',
                    borderRadius: 14,
                    border: '1px solid var(--color-border)',
                    background: 'var(--color-surface-2)',
                    flexWrap: 'wrap',
                  }}
                >
                  {/* QR Image Thumbnail */}
                  <div
                    style={{
                      position: 'relative',
                      width: 100,
                      height: 100,
                      borderRadius: 12,
                      overflow: 'hidden',
                      border: '1px solid var(--color-border)',
                      background: '#ffffff',
                      flex: 'none',
                      display: 'grid',
                      placeItems: 'center',
                      padding: 6,
                      boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                    }}
                  >
                    <img
                      src={qrCodeUrl}
                      alt="Uploaded UPI QR Code"
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  </div>

                  {/* Information & Action buttons */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 200 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <CheckCircle2 size={16} color="var(--color-success)" />
                      <b style={{ fontSize: 14, color: 'var(--color-success)' }}>QR Code Attached Successfully</b>
                    </div>
                    <span style={{ fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
                      {qrFileName || 'UPI Scanner Screenshot'}
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>
                      Admin can scan this QR code directly from their phone to transfer tuition fees.
                    </span>

                    <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload size={13} style={{ marginRight: 5 }} /> Replace
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        style={{ color: 'var(--color-danger)' }}
                        onClick={() => {
                          setQrCodeUrl('')
                          setQrFileName('')
                        }}
                      >
                        <Trash2 size={13} style={{ marginRight: 5 }} /> Remove
                      </Button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png, image/jpeg, image/jpg, image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) => e.target.files && handleQrUpload(e.target.files[0])}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Primary checkbox */}
        <label className="wf-primary-toggle-row">
          <input
            type="checkbox"
            checked={isPrimary}
            onChange={(e) => setIsPrimary(e.target.checked)}
          />
          <div>
            <b>Set as default payout method</b>
            <span>Admin will disburse monthly earnings to this method by default.</span>
          </div>
        </label>

        {/* Kept beside the submit button: at the top of this long form it would be out of view. */}
        {error && <Notice error={error} onClose={() => setError('')} />}

        {/* Footer */}
        <div className="wf-formfoot" style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--color-border)' }}>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEditing ? 'Save Changes' : 'Add Payout Method'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/** Detail inspection modal when user clicks on a method card */
function ViewMethodDetailsModal({
  method,
  isPrimary,
  onClose,
  onSetPrimary,
  onEdit,
  onCopy,
  copiedKey,
}) {
  const formattedAccount = method.accountNumber ? formatAccountDigits(method.accountNumber) : '—'

  return (
    <Modal
      title={
        method.type === 'bank'
          ? `${method.bankName || 'Bank Account'} Details`
          : 'UPI & QR Code Details'
      }
      description="Complete destination account details for receiving Wellfind payouts."
      onClose={onClose}
    >
      <div className="wf-view-modal-content">
        {/* Status header */}
        <div className="wf-view-modal-hero">
          <div className={`wf-method-avatar is-${method.type}`} style={{ width: 44, height: 44 }}>
            {method.type === 'bank' ? <Landmark size={24} /> : <Smartphone size={24} />}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <b style={{ fontSize: 16 }}>
                {method.type === 'bank' ? method.bankName || 'Bank Account' : 'UPI Destination'}
              </b>
              {isPrimary && (
                <Badge variant="success" size="sm">
                  ★ Default Payout
                </Badge>
              )}
            </div>
            <span className="wf-muted" style={{ fontSize: 13 }}>
              {method.type === 'bank'
                ? `${method.accountType === 'current' ? 'Current' : 'Savings'} Account · Verified`
                : 'Instant UPI Payout · Verified'}
            </span>
          </div>
        </div>

        {/* Breakdown */}
        {method.type === 'bank' ? (
          <dl className="wf-info" style={{ marginTop: 16 }}>
            <div>
              <dt>Account Holder</dt>
              <dd><b>{method.accountHolderName || '—'}</b></dd>
            </div>
            <div>
              <dt>Account Number</dt>
              <dd style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <code style={{ fontSize: 15, fontWeight: 700, letterSpacing: '0.06em', fontFamily: 'monospace, sans-serif' }}>
                  {formattedAccount}
                </code>
                {method.accountNumber && (
                  <button
                    type="button"
                    className="wf-copy-pill"
                    onClick={() => onCopy(unformatAccountDigits(method.accountNumber), 'acc')}
                  >
                    {copiedKey === 'acc' ? <Check size={12} /> : <Copy size={12} />}
                    {copiedKey === 'acc' ? 'Copied' : 'Copy'}
                  </button>
                )}
              </dd>
            </div>
            <div>
              <dt>IFSC Code</dt>
              <dd style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <code style={{ fontSize: 14, fontWeight: 700, fontFamily: 'monospace, sans-serif' }}>
                  {method.ifscCode || '—'}
                </code>
                {method.ifscCode && (
                  <button
                    type="button"
                    className="wf-copy-pill"
                    onClick={() => onCopy(method.ifscCode, 'ifsc')}
                  >
                    {copiedKey === 'ifsc' ? <Check size={12} /> : <Copy size={12} />}
                    {copiedKey === 'ifsc' ? 'Copied' : 'Copy'}
                  </button>
                )}
              </dd>
            </div>
            <div>
              <dt>Bank &amp; Branch</dt>
              <dd>{method.bankName} {method.branchName ? `· ${method.branchName}` : ''}</dd>
            </div>
            <div>
              <dt>Account Type</dt>
              <dd>{method.accountType === 'current' ? 'Current Account' : 'Savings Account'}</dd>
            </div>
          </dl>
        ) : (
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <dl className="wf-info">
              <div>
                <dt>UPI ID / VPA</dt>
                <dd style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <code style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-primary)' }}>
                    {method.upiId || '—'}
                  </code>
                  {method.upiId && (
                    <button
                      type="button"
                      className="wf-copy-pill"
                      onClick={() => onCopy(method.upiId, 'upi')}
                    >
                      {copiedKey === 'upi' ? <Check size={12} /> : <Copy size={12} />}
                      {copiedKey === 'upi' ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </dd>
              </div>
              {method.accountHolderName && (
                <div>
                  <dt>Holder Name</dt>
                  <dd><b>{method.accountHolderName}</b></dd>
                </div>
              )}
            </dl>

            {method.qrCodeUrl && (
              <div style={{ textAlign: 'center', padding: '12px', background: 'var(--color-surface-2)', borderRadius: 12 }}>
                <p className="wf-muted" style={{ fontSize: 12, margin: '0 0 10px' }}>
                  UPI QR Scanner Image (Admin can scan to pay)
                </p>
                <div style={{ display: 'inline-block', padding: 12, background: '#fff', borderRadius: 12, border: '1px solid var(--color-border)' }}>
                  <img
                    src={method.qrCodeUrl}
                    alt="UPI QR"
                    style={{ maxWidth: 220, maxHeight: 220, width: '100%', objectFit: 'contain' }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Modal Actions */}
        <div className="wf-formfoot" style={{ marginTop: 24, borderTop: '1px solid var(--color-border)', paddingTop: 16 }}>
          {!isPrimary && (
            <Button variant="outline" onClick={onSetPrimary}>
              <Star size={14} style={{ marginRight: 6 }} /> Set as Default
            </Button>
          )}
          <Button variant="outline" onClick={onEdit}>
            <Pencil size={14} style={{ marginRight: 6 }} /> Edit
          </Button>
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    </Modal>
  )
}
