import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Link2,
  Percent,
  UserPlus,
  X,
} from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { WEB_BASE } from '@/pages/admin/openWebPreview'
import {
  MAIN_CATEGORIES,
  SUB_CATEGORIES_BY_MAIN,
  enrollStudentInCourse,
  fetchPublishedCourseCatalog,
  generateCoursePaymentLink,
  inferMainCategory,
} from './coursesService'

export function CourseEnrollmentModal({ onClose, onSuccess, preselectedCourseId = '' }) {
  const [catalog, setCatalog] = useState([])
  const [loadingCatalog, setLoadingCatalog] = useState(true)
  const [mainCategory, setMainCategory] = useState('IT')
  const [subCategory, setSubCategory] = useState('')
  const [courseId, setCourseId] = useState(preselectedCourseId ? String(preselectedCourseId) : '')
  const [paymentMode, setPaymentMode] = useState('razorpay_link') // 'razorpay_link' | 'direct_paid'
  const [form, setForm] = useState({
    studentName: '',
    studentEmail: '',
    studentPhone: '',
    studentCity: '',
    notes: '',
    paidAt: new Date().toISOString().slice(0, 10),
    amountPaid: '',
    discountPercent: '0',
    paymentMethod: 'Cash',
    paymentRef: '',
    sendEmail: true,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [generatedLink, setGeneratedLink] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    fetchPublishedCourseCatalog()
      .then((docs) => {
        if (!active) return
        setCatalog(docs || [])
        if (preselectedCourseId) {
          const match = (docs || []).find((c) => String(c.id) === String(preselectedCourseId))
          if (match) {
            setMainCategory(inferMainCategory(match))
            setSubCategory(match.category || '')
            setCourseId(String(match.id))
            setForm((prev) => ({ ...prev, amountPaid: String(match.salePrice ?? 0) }))
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCatalog(false)
      })
    return () => { active = false }
  }, [preselectedCourseId])

  const subCategories = [
    ...new Set([
      ...(SUB_CATEGORIES_BY_MAIN[mainCategory] || []),
      ...catalog.filter((c) => inferMainCategory(c) === mainCategory).map((c) => c.category),
    ]),
  ].filter(Boolean)

  const filteredCourses = catalog.filter((c) => {
    if (inferMainCategory(c) !== mainCategory) return false
    if (subCategory && c.category !== subCategory) return false
    return true
  })

  const selectedCourse = catalog.find((c) => String(c.id) === String(courseId)) || null

  const handleMainChange = (nextMain) => {
    setMainCategory(nextMain)
    setSubCategory('')
    setCourseId('')
    setForm((prev) => ({ ...prev, amountPaid: '', discountPercent: '0' }))
  }

  const handleSubChange = (nextSub) => {
    setSubCategory(nextSub)
    setCourseId('')
    setForm((prev) => ({ ...prev, amountPaid: '', discountPercent: '0' }))
  }

  const handleCourseChange = (nextCourseId) => {
    setCourseId(nextCourseId)
    const match = catalog.find((c) => String(c.id) === String(nextCourseId))
    setForm((prev) => ({ ...prev, amountPaid: match ? String(match.salePrice ?? 0) : '', discountPercent: '0' }))
  }

  const baseCourseFee = Math.max(0, Number(selectedCourse?.salePrice ?? 0))
  const effectiveFinalAmount = form.amountPaid !== '' ? Math.max(0, Number(form.amountPaid) || 0) : baseCourseFee
  const discountSaved = Math.max(0, baseCourseFee - effectiveFinalAmount)
  const effectiveDiscountPct =
    baseCourseFee > 0 ? Math.round(((baseCourseFee - effectiveFinalAmount) / baseCourseFee) * 1000) / 10 : 0

  const applyDiscountPercent = (rawPct) => {
    if (rawPct === '') {
      setForm((prev) => ({ ...prev, discountPercent: '', amountPaid: String(baseCourseFee) }))
      return
    }
    const pct = Math.min(100, Math.max(0, Number(rawPct) || 0))
    const nextAmt = Math.max(0, Math.round(baseCourseFee * (1 - pct / 100)))
    setForm((prev) => ({
      ...prev,
      discountPercent: String(pct),
      amountPaid: String(nextAmt),
    }))
  }

  const applyFinalAmount = (rawAmt) => {
    if (rawAmt === '') {
      setForm((prev) => ({ ...prev, amountPaid: '', discountPercent: '0' }))
      return
    }
    const amt = Math.max(0, Number(rawAmt) || 0)
    const nextPct = baseCourseFee > 0 ? Math.max(0, Math.round(((baseCourseFee - amt) / baseCourseFee) * 1000) / 10) : 0
    setForm((prev) => ({
      ...prev,
      amountPaid: String(amt),
      discountPercent: String(nextPct),
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!courseId) {
      setError('Please select a course first.')
      return
    }
    if (!form.studentName.trim() || !form.studentEmail.trim() || !form.studentPhone.trim()) {
      setError('Student Name, Email ID, and Phone Number are required.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const offerNote =
        discountSaved > 0
          ? `Offer applied: ${effectiveDiscountPct}% OFF (₹${discountSaved.toLocaleString('en-IN')} off ₹${baseCourseFee.toLocaleString('en-IN')})`
          : ''
      const combinedNotes = [form.notes.trim(), offerNote].filter(Boolean).join(' · ')

      if (paymentMode === 'razorpay_link') {
        const res = await generateCoursePaymentLink(courseId, {
          studentName: form.studentName.trim(),
          studentEmail: form.studentEmail.trim(),
          studentPhone: form.studentPhone.trim(),
          studentCity: form.studentCity.trim(),
          notes: combinedNotes,
          amountPaid: effectiveFinalAmount,
          discountPercent: effectiveDiscountPct,
        })
        const fullUrl = `${WEB_BASE}${res.paymentPath}`
        setGeneratedLink({
          url: fullUrl,
          course: selectedCourse,
          student: form.studentName.trim(),
          finalAmount: effectiveFinalAmount,
          discountPct: effectiveDiscountPct,
        })
        onSuccess?.()
      } else {
        if (!form.paidAt) {
          setError('Please enter the offline payment date.')
          setBusy(false)
          return
        }
        await enrollStudentInCourse(courseId, {
          studentName: form.studentName.trim(),
          studentEmail: form.studentEmail.trim(),
          studentPhone: form.studentPhone.trim(),
          studentCity: form.studentCity.trim(),
          notes: combinedNotes,
          paidAt: form.paidAt,
          amountPaid: effectiveFinalAmount,
          paymentMethod: form.paymentMethod,
          paymentRef: form.paymentRef.trim(),
          sendEmail: form.sendEmail,
        })
        onSuccess?.()
        onClose()
      }
    } catch (err) {
      setError(err.message || 'Could not process enrollment.')
    } finally {
      setBusy(false)
    }
  }

  const copyLink = async () => {
    if (!generatedLink?.url) return
    await navigator.clipboard.writeText(generatedLink.url).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--color-surface, #fff)',
          borderRadius: 16,
          width: '100%',
          maxWidth: 680,
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 24px 48px rgba(0,0,0,0.22)',
          border: '1px solid var(--color-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid var(--color-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 17.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
              <UserPlus size={18} style={{ color: 'var(--color-primary)' }} />
              Skill Course Enrollment &amp; Payment Link
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
              Filter course by category &amp; sub-category, enter student details, and generate a Razorpay payment link.
            </p>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: 22 }}>
          {generatedLink ? (
            <Card style={{ padding: 20, border: '1.5px solid #16a34a', background: '#f0fdf4' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#166534', fontWeight: 700, fontSize: 15, marginBottom: 8 }}>
                <CheckCircle2 size={20} /> Razorpay Payment Link Generated!
              </div>
              <p style={{ fontSize: 13, color: '#15803d', margin: '0 0 12px' }}>
                Share this link with <b>{generatedLink.student}</b> to complete payment for <b>{generatedLink.course?.title}</b> (<b>₹{(generatedLink.finalAmount ?? generatedLink.course?.salePrice ?? 0).toLocaleString('en-IN')}</b>{generatedLink.discountPct > 0 ? ` · ${generatedLink.discountPct}% OFF applied` : ''}).
              </p>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  alignItems: 'center',
                  background: '#fff',
                  border: '1px solid #bbf7d0',
                  borderRadius: 8,
                  padding: '8px 10px',
                  marginBottom: 14,
                }}
              >
                <Link2 size={15} style={{ color: '#16a34a', flexShrink: 0 }} />
                <input
                  type="text"
                  readOnly
                  value={generatedLink.url}
                  style={{ flex: 1, border: 0, outline: 0, fontSize: 12.5, fontFamily: 'monospace', minWidth: 0 }}
                />
                <Button size="xs" variant="outline" onClick={copyLink}>
                  {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <a href={generatedLink.url} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                    <Button size="sm" variant="primary">
                      <ExternalLink size={14} style={{ marginRight: 5 }} /> Open Payment Page
                    </Button>
                  </a>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`Hi ${generatedLink.student}, complete your enrollment for "${generatedLink.course?.title}" here: ${generatedLink.url}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ textDecoration: 'none' }}
                  >
                    <Button size="sm" variant="outline">Share on WhatsApp</Button>
                  </a>
                </div>
                <Button size="sm" variant="ghost" onClick={onClose}>Done</Button>
              </div>
            </Card>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {error && (
                <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 8, fontSize: 13 }}>
                  <AlertCircle size={15} style={{ display: 'inline', marginRight: 6 }} />
                  {error}
                </div>
              )}

              {/* Step 1: Cascading Main Category -> Sub-Category -> Course */}
              <Card style={{ padding: 14, background: 'var(--color-surface-2)' }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>1. Select Course (Filtered by Category)</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  <div>
                    <label className="wf-label">Main Category *</label>
                    <select className="wf-form-select" value={mainCategory} onChange={(e) => handleMainChange(e.target.value)}>
                      {MAIN_CATEGORIES.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="wf-label">Sub-Category</label>
                    <select className="wf-form-select" value={subCategory} onChange={(e) => handleSubChange(e.target.value)}>
                      <option value="">All {mainCategory} Sub-Categories</option>
                      {subCategories.map((sub) => (
                        <option key={sub} value={sub}>{sub}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ marginTop: 10 }}>
                  <label className="wf-label">Course * ({filteredCourses.length} matching)</label>
                  <select
                    className="wf-form-select"
                    value={courseId}
                    onChange={(e) => handleCourseChange(e.target.value)}
                    disabled={loadingCatalog}
                    required
                  >
                    <option value="">
                      {loadingCatalog ? 'Loading courses...' : `-- Select a ${subCategory || mainCategory} Course --`}
                    </option>
                    {filteredCourses.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.title} · {c.durationLabel} · ₹{(c.salePrice || 0).toLocaleString('en-IN')}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedCourse && (
                  <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: 12 }}>
                    <Badge size="xs" variant="primary">{selectedCourse.mainCategory || mainCategory}</Badge>
                    <Badge size="xs" variant="outline">{selectedCourse.category}</Badge>
                    <span>Plan: <b>{selectedCourse.planName} ({selectedCourse.durationLabel})</b></span>
                    <span>Fee: <b>₹{(selectedCourse.salePrice || 0).toLocaleString('en-IN')}</b></span>
                  </div>
                )}
              </Card>

              {/* Step 2: Student Details */}
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>2. Student Details</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                  <div>
                    <label className="wf-label">Full Name *</label>
                    <input
                      type="text"
                      className="wf-form-input"
                      value={form.studentName}
                      onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                      placeholder="e.g. Aarav Kumar"
                      required
                    />
                  </div>
                  <div>
                    <label className="wf-label">Email ID *</label>
                    <input
                      type="email"
                      className="wf-form-input"
                      value={form.studentEmail}
                      onChange={(e) => setForm({ ...form, studentEmail: e.target.value })}
                      placeholder="student@email.com"
                      required
                    />
                  </div>
                  <div>
                    <label className="wf-label">Phone Number *</label>
                    <input
                      type="tel"
                      className="wf-form-input"
                      value={form.studentPhone}
                      onChange={(e) => setForm({ ...form, studentPhone: e.target.value })}
                      placeholder="+91 98765 43210"
                      required
                    />
                  </div>
                  <div>
                    <label className="wf-label">City / Location</label>
                    <input
                      type="text"
                      className="wf-form-input"
                      value={form.studentCity}
                      onChange={(e) => setForm({ ...form, studentCity: e.target.value })}
                      placeholder="e.g. Patna"
                    />
                  </div>
                </div>
                <div style={{ marginTop: 10 }}>
                  <label className="wf-label">Notes (optional)</label>
                  <input
                    type="text"
                    className="wf-form-input"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Batch preference, counselor remark, etc."
                  />
                </div>
              </div>

              {/* Step 3: Offer & Discount Calculator */}
              {selectedCourse && (
                <Card style={{ padding: 14, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Percent size={14} style={{ color: '#0f766e' }} />
                      3. Offer &amp; Discount (Optional)
                    </div>
                    <span style={{ fontSize: 12, color: '#475569' }}>
                      Base Fee: <b>₹{baseCourseFee.toLocaleString('en-IN')}</b>
                      {discountSaved > 0 && (
                        <>
                          {' '}· Save <b style={{ color: '#16a34a' }}>₹{discountSaved.toLocaleString('en-IN')} ({effectiveDiscountPct}% OFF)</b>
                        </>
                      )}
                    </span>
                  </div>

                  {/* Preset Offer Chips */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                    {[0, 10, 20, 30, 50].map((pct) => {
                      const active = Number(form.discountPercent) === pct && effectiveDiscountPct === pct
                      return (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => applyDiscountPercent(pct)}
                          style={{
                            padding: '5px 11px',
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: active ? '1px solid #0f766e' : '1px solid #cbd5e1',
                            background: active ? '#ccfbf1' : '#ffffff',
                            color: active ? '#0f766e' : '#334155',
                          }}
                        >
                          {pct === 0 ? 'No Offer (0%)' : `${pct}% OFF`}
                        </button>
                      )
                    })}
                  </div>

                  {/* Bidirectional Discount % <-> Final Amount */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                    <div>
                      <label className="wf-label">Discount (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        className="wf-form-input"
                        value={form.discountPercent}
                        onChange={(e) => applyDiscountPercent(e.target.value)}
                        placeholder="e.g. 20"
                      />
                    </div>
                    <div>
                      <label className="wf-label">Final Payable Amount (₹)</label>
                      <input
                        type="number"
                        min="0"
                        className="wf-form-input"
                        value={form.amountPaid}
                        onChange={(e) => applyFinalAmount(e.target.value)}
                        placeholder={String(baseCourseFee)}
                      />
                    </div>
                  </div>
                </Card>
              )}

              {/* Step 4: Payment Process */}
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>{selectedCourse ? '4.' : '3.'} Payment Process</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      border: paymentMode === 'razorpay_link' ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
                      background: paymentMode === 'razorpay_link' ? 'rgba(37, 99, 235, 0.05)' : 'transparent',
                    }}
                  >
                    <input type="radio" name="payMode" checked={paymentMode === 'razorpay_link'} onChange={() => setPaymentMode('razorpay_link')} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>Generate Razorpay Payment Link</div>
                      <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>Student pays via /pay/course/... link</div>
                    </div>
                  </label>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      border: paymentMode === 'direct_paid' ? '1.5px solid var(--color-primary)' : '1px solid var(--color-border)',
                      background: paymentMode === 'direct_paid' ? 'rgba(37, 99, 235, 0.05)' : 'transparent',
                    }}
                  >
                    <input type="radio" name="payMode" checked={paymentMode === 'direct_paid'} onChange={() => setPaymentMode('direct_paid')} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>Offline / Already Paid</div>
                      <div style={{ fontSize: 11.5, color: 'var(--color-muted-foreground)' }}>Enter payment date, amount &amp; confirm enrollment</div>
                    </div>
                  </label>
                </div>

                {paymentMode === 'direct_paid' && (
                  <Card style={{ marginTop: 12, padding: 14, background: 'var(--color-surface-2)', border: '1px solid var(--color-border)' }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>Offline Payment Confirmation Details</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: 10 }}>
                      <div>
                        <label className="wf-label">Payment Date *</label>
                        <input
                          type="date"
                          className="wf-form-input"
                          value={form.paidAt}
                          max={new Date().toISOString().slice(0, 10)}
                          onChange={(e) => setForm({ ...form, paidAt: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label className="wf-label">Amount Paid (₹) *</label>
                        <input
                          type="number"
                          min="0"
                          className="wf-form-input"
                          value={form.amountPaid}
                          onChange={(e) => applyFinalAmount(e.target.value)}
                          placeholder="e.g. 1299"
                          required
                        />
                      </div>
                      <div>
                        <label className="wf-label">Payment Mode</label>
                        <select
                          className="wf-form-select"
                          value={form.paymentMethod}
                          onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                        >
                          <option value="Cash">Cash</option>
                          <option value="UPI (Offline)">UPI (Offline)</option>
                          <option value="Bank Transfer">Bank Transfer / NEFT</option>
                          <option value="Cheque">Cheque</option>
                          <option value="Card">Card / POS</option>
                        </select>
                      </div>
                      <div>
                        <label className="wf-label">Receipt / Ref No. (optional)</label>
                        <input
                          type="text"
                          className="wf-form-input"
                          value={form.paymentRef}
                          onChange={(e) => setForm({ ...form, paymentRef: e.target.value })}
                          placeholder="e.g. REC-104 / UTR"
                        />
                      </div>
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12.5, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={form.sendEmail}
                        onChange={(e) => setForm({ ...form, sendEmail: e.target.checked })}
                      />
                      Send enrollment confirmation &amp; course syllabus email to student
                    </label>
                  </Card>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                <Button type="submit" variant="primary" loading={busy}>
                  <CreditCard size={15} style={{ marginRight: 6 }} />
                  {paymentMode === 'razorpay_link' ? 'Generate Payment Link' : 'Confirm Paid & Enroll'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
