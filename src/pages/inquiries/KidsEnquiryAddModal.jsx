import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Loaders'
import { useState, useRef, useEffect } from 'react'
import {
  X,
  MapPin,
  ArrowLeft,
  ArrowRight,
  Send,
  CheckCircle2,
  RotateCcw,
  User,
  Phone,
  Baby,
} from 'lucide-react'
import { LOCALITY_OPTIONS } from './studentEnquiryFormSchema'
import { createKidsEnquiry } from '@/services/studentEnquiryService'

const OTHER_LOCALITY = 'Patna (Other Locality)'

const KIDS_CLASSES = [
  { value: 'Nursery', emoji: '🐣', subtitle: 'Age 3–4 yrs · Pre-School' },
  { value: 'LKG', emoji: '🐥', subtitle: 'Age 4–5 yrs · Lower KG' },
  { value: 'UKG', emoji: '🦋', subtitle: 'Age 5–6 yrs · Upper KG' },
]

const SCHOOL_STAGES = [
  { value: 'Abhi school shuru nahi kiya', emoji: '🏠' },
  { value: 'Is saal school shuru karna hai', emoji: '🎒' },
  { value: 'School jaata / jaati hai', emoji: '🏫' },
]

const TIMINGS = [
  { value: 'Morning', emoji: '🌅' },
  { value: 'Afternoon', emoji: '☀️' },
  { value: 'Evening', emoji: '🌇' },
  { value: 'Flexible', emoji: '🤝' },
]

const GENDERS = [
  { value: 'female', label: 'Beti (Girl)', emoji: '👧' },
  { value: 'male', label: 'Beta (Boy)', emoji: '👦' },
]

const ENQUIRY_SOURCES = [
  { value: 'phone_call', label: 'Phone Call' },
  { value: 'website', label: 'Website' },
  { value: 'referral', label: 'Referral' },
  { value: 'network', label: 'Network' },
  { value: 'other', label: 'Other' },
]

const STEP_LABELS = ['Class', 'School', 'Samay', 'Area', 'Bachcha', 'Sampark']

const INITIAL_KIDS_FORM = {
  studentClass: '',
  school: '',
  timing: '',
  locality: '',
  customLocality: '',
  gender: '',
  childName: '',
  parentName: '',
  phone: '',
  enquirySource: 'phone_call',
  additionalNotes: '',
}

function validateKidsStep(step, data) {
  if (step === 1 && !data.studentClass) {
    return { step: 1, field: 'studentClass', message: 'Bachche ki class chuniye.' }
  }
  if (step === 2 && !data.school) {
    return { step: 2, field: 'school', message: 'School ke baare mein ek option chuniye.' }
  }
  if (step === 3 && !data.timing) {
    return { step: 3, field: 'timing', message: 'Samay chuniye.' }
  }
  if (step === 4) {
    if (!data.locality) {
      return { step: 4, field: 'kids-locality', message: 'Area chuniye.' }
    }
    if (data.locality === OTHER_LOCALITY && !data.customLocality.trim()) {
      return { step: 4, field: 'kids-custom-locality', message: 'Area ka naam likhiye.' }
    }
  }
  if (step === 5) {
    if (!data.gender) {
      return { step: 5, field: 'gender', message: 'Beti ya beta chuniye.' }
    }
    if (!data.childName.trim()) {
      return { step: 5, field: 'kids-child-name', message: 'Bachche ka naam likhiye.' }
    }
  }
  if (step === 6) {
    if (!data.parentName.trim()) {
      return { step: 6, field: 'kids-parent-name', message: 'Parent ka naam likhiye.' }
    }
    if (!/^[6-9]\d{9}$/.test(data.phone)) {
      return { step: 6, field: 'kids-phone', message: 'Sahi 10 digit mobile number likhiye.' }
    }
  }
  return null
}

function validateEntireKidsForm(data) {
  for (let s = 1; s <= 6; s++) {
    const err = validateKidsStep(s, data)
    if (err) return err
  }
  return null
}

function KidsTile({ selected, onClick, emoji, label, subtitle }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        minHeight: 120,
        padding: '18px 14px',
        borderRadius: 20,
        border: selected ? '3px solid #FF6B6B' : '2px solid #F1E3CC',
        backgroundColor: selected ? '#FFE9E9' : '#FFF9F0',
        color: '#101D36',
        cursor: 'pointer',
        textAlign: 'center',
        boxShadow: selected ? '0 8px 20px -6px rgba(255, 107, 107, 0.35)' : '0 2px 6px rgba(16, 29, 54, 0.04)',
        transition: 'transform 140ms ease, border-color 140ms ease, background-color 140ms ease',
      }}
    >
      <span style={{ fontSize: 36, lineHeight: 1 }} aria-hidden="true">{emoji}</span>
      <span style={{ fontSize: 15, fontWeight: 800, color: '#101D36' }}>{label}</span>
      {subtitle && (
        <span style={{ fontSize: 12, fontWeight: 500, color: '#53647D' }}>{subtitle}</span>
      )}
    </button>
  )
}

const inputStyle = {
  width: '100%',
  height: 46,
  borderRadius: 12,
  border: '2px solid #F1E3CC',
  backgroundColor: '#FFFFFF',
  padding: '0 14px',
  fontSize: 14,
  color: '#101D36',
  outline: 'none',
  boxSizing: 'border-box',
}

const inputWithIconStyle = {
  ...inputStyle,
  paddingLeft: 40,
}

export function KidsEnquiryAddModal({ isOpen, onClose, onSuccess }) {
  const [formData, setFormData] = useState(INITIAL_KIDS_FORM)
  const [currentStep, setCurrentStep] = useState(1)
  const [stepError, setStepError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submissionResult, setSubmissionResult] = useState(null)
  const [apiError, setApiError] = useState(null)

  const totalSteps = 6
  const modalBodyRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSubmitting, onClose])

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  if (!isOpen) return null

  const update = (patch) => {
    setFormData((prev) => ({ ...prev, ...patch }))
    setStepError(null)
    setApiError(null)
  }

  const goToStep = (targetStep) => {
    setCurrentStep(targetStep)
    if (modalBodyRef.current) {
      modalBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleNext = () => {
    if (isSubmitting) return
    const err = validateKidsStep(currentStep, formData)
    if (err) {
      setStepError(err)
      const el = document.getElementById(err.field)
      if (el) el.focus()
      return
    }
    setStepError(null)
    if (currentStep < totalSteps) {
      goToStep(currentStep + 1)
    }
  }

  const handlePrevious = () => {
    if (isSubmitting || currentStep <= 1) return
    setStepError(null)
    goToStep(currentStep - 1)
  }

  const handleSubmit = async () => {
    if (isSubmitting) return
    const fullErr = validateEntireKidsForm(formData)
    if (fullErr) {
      setStepError(fullErr)
      if (fullErr.step !== currentStep) goToStep(fullErr.step)
      setTimeout(() => {
        const el = document.getElementById(fullErr.field)
        if (el) el.focus()
      }, 200)
      return
    }

    setIsSubmitting(true)
    setStepError(null)
    setApiError(null)

    try {
      const response = await createKidsEnquiry(formData)
      const createdEnquiry = response?.data || response?.enquiry || response?.doc || response
      setSubmissionResult({ status: 'success', enquiry: createdEnquiry })
      onSuccess?.(createdEnquiry)
    } catch (err) {
      setApiError(err.message || 'Failed to submit Wellfind Kids enquiry.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReset = () => {
    setFormData(INITIAL_KIDS_FORM)
    setCurrentStep(1)
    setStepError(null)
    setApiError(null)
    setSubmissionResult(null)
  }

  const resolvedLocality =
    formData.locality === OTHER_LOCALITY && formData.customLocality
      ? `Patna (${formData.customLocality})`
      : formData.locality

  const progressPercentage = Math.round((currentStep / totalSteps) * 100)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kids-enquiry-modal-title"
      className="student-enquiry-modal-overlay select-none"
    >
      <div
        style={{ position: 'fixed', inset: 0, zIndex: -1 }}
        onClick={() => {
          if (!isSubmitting) onClose()
        }}
        aria-hidden="true"
      />

      <div className="student-enquiry-modal-card" style={{ maxWidth: 820, height: 'auto', maxHeight: '90vh' }}>
        {/* Header */}
        <div className="student-enquiry-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                backgroundColor: '#FF6B6B',
                display: 'inline-block',
              }}
            />
            <span
              id="kids-enquiry-modal-title"
              style={{
                fontSize: 14,
                fontWeight: 800,
                color: '#101D36',
                letterSpacing: '-0.01em',
                textTransform: 'uppercase',
              }}
            >
              Wellfind Kids — Home Tutor Enquiry (Admin Entry)
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal (Escape)"
            style={{
              padding: 7,
              borderRadius: '50%',
              backgroundColor: '#F4F8FC',
              border: '1px solid #D7E2EE',
              color: '#101D36',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="student-enquiry-modal-content">
          {submissionResult?.status === 'success' ? (
            <div
              className="student-enquiry-modal-body"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '36px 24px',
              }}
            >
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: '50%',
                  backgroundColor: '#D7F6F1',
                  border: '2px solid #35D0BA',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 16,
                }}
              >
                <CheckCircle2 size={40} color="#0F6F63" />
              </div>

              <h3 style={{ fontSize: 22, fontWeight: 900, color: '#101D36', margin: 0 }}>
                Kids Enquiry Created Successfully!
              </h3>

              <p style={{ marginTop: 8, fontSize: 14, color: '#53647D', maxWidth: 440, lineHeight: 1.5 }}>
                Enquiry for <strong style={{ color: '#101D36' }}>{formData.childName}</strong> ({formData.studentClass}) in{' '}
                <strong style={{ color: '#101D36' }}>{resolvedLocality}</strong> has been saved.
              </p>

              <div
                style={{
                  marginTop: 20,
                  padding: 16,
                  borderRadius: 14,
                  backgroundColor: '#FFF9F0',
                  border: '1px solid #F1E3CC',
                  textAlign: 'left',
                  fontSize: 13,
                  color: '#344054',
                  width: '100%',
                  maxWidth: 440,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: '#53647D',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 4,
                  }}
                >
                  <span>Confirmed Kids Record</span>
                  {submissionResult.enquiry?.id && (
                    <span style={{ fontFamily: 'monospace', color: '#0F6F63', fontWeight: 800 }}>
                      #{submissionResult.enquiry.id}
                    </span>
                  )}
                </div>
                <div>• <strong>Child</strong>: {formData.childName} ({formData.gender === 'female' ? 'Beti' : 'Beta'})</div>
                <div>• <strong>Class</strong>: {formData.studentClass}</div>
                <div>• <strong>School Stage</strong>: {formData.school}</div>
                <div>• <strong>Preferred Timing</strong>: {formData.timing}</div>
                <div>• <strong>Locality</strong>: {resolvedLocality}</div>
                <div>• <strong>Parent</strong>: {formData.parentName} (+91 {formData.phone})</div>
              </div>

              <div
                style={{
                  marginTop: 24,
                  display: 'flex',
                  gap: 12,
                  width: '100%',
                  maxWidth: 440,
                  justifyContent: 'center',
                }}
              >
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    flex: 1,
                    padding: '11px 20px',
                    borderRadius: 12,
                    border: 0,
                    backgroundColor: '#35D0BA',
                    color: '#101D36',
                    fontWeight: 800,
                    fontSize: 14,
                    cursor: 'pointer',
                  }}
                >
                  Close Window
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '11px 16px',
                    borderRadius: 12,
                    border: '1px solid #D7E2EE',
                    backgroundColor: '#FFFFFF',
                    color: '#53647D',
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={15} />
                  Add Another
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Step Progress Bar */}
              <div
                style={{
                  flexShrink: 0,
                  width: '100%',
                  padding: '14px 28px',
                  backgroundColor: '#ffffff',
                  borderBottom: '1px solid rgba(215, 226, 238, 0.6)',
                }}
              >
                <div style={{ maxWidth: 660, margin: '0 auto' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      fontWeight: 600,
                      color: '#53647D',
                      marginBottom: 8,
                    }}
                  >
                    <span>
                      Step {currentStep} of {totalSteps}:{' '}
                      <strong style={{ color: '#101D36' }}>{STEP_LABELS[currentStep - 1]}</strong>
                    </span>
                    <span style={{ fontWeight: 700, color: '#FF6B6B' }}>{progressPercentage}%</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
                    {STEP_LABELS.map((label, idx) => {
                      const activeOrDone = idx + 1 <= currentStep
                      return (
                        <div key={label} style={{ textAlign: 'center' }}>
                          <span
                            style={{
                              display: 'block',
                              height: 8,
                              borderRadius: 999,
                              backgroundColor: activeOrDone ? '#FF6B6B' : '#F1E3CC',
                              transition: 'background-color 180ms ease',
                            }}
                          />
                          <span
                            style={{
                              display: 'block',
                              marginTop: 4,
                              fontSize: 11,
                              fontWeight: activeOrDone ? 700 : 500,
                              color: activeOrDone ? '#101D36' : '#8A9EB8',
                            }}
                          >
                            {label}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Scrollable Form Body */}
              <div ref={modalBodyRef} className="student-enquiry-modal-body">
                <div style={{ maxWidth: 660, margin: '0 auto' }}>
                  {apiError && (
                    <div style={{ marginBottom: 16 }}>
                      <Alert variant="error" title={apiError} onClose={() => setApiError(null)} />
                    </div>
                  )}

                  {stepError && (
                    <div style={{ marginBottom: 16 }}>
                      <Alert variant="warning" title={stepError.message} onClose={() => setStepError(null)} />
                    </div>
                  )}

                  {/* Step 1: Class */}
                  {currentStep === 1 && (
                    <div>
                      <h3 style={{ fontSize: 22, fontWeight: 900, color: '#101D36', textAlign: 'center', margin: '0 0 6px' }}>
                        Bachche ki class?
                      </h3>
                      <p style={{ fontSize: 13, color: '#53647D', textAlign: 'center', margin: '0 0 22px' }}>
                        Wellfind Kids covers Nursery, LKG, and UKG with dedicated Teacher Didi.
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14 }}>
                        {KIDS_CLASSES.map((item) => (
                          <KidsTile
                            key={item.value}
                            emoji={item.emoji}
                            label={item.value}
                            subtitle={item.subtitle}
                            selected={formData.studentClass === item.value}
                            onClick={() => update({ studentClass: item.value })}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Step 2: School Stage */}
                  {currentStep === 2 && (
                    <div>
                      <h3 style={{ fontSize: 22, fontWeight: 900, color: '#101D36', textAlign: 'center', margin: '0 0 6px' }}>
                        Bachcha abhi school jaata hai?
                      </h3>
                      <p style={{ fontSize: 13, color: '#53647D', textAlign: 'center', margin: '0 0 22px' }}>
                        Select the child&apos;s current schooling stage.
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14 }}>
                        {SCHOOL_STAGES.map((item) => (
                          <KidsTile
                            key={item.value}
                            emoji={item.emoji}
                            label={item.value}
                            selected={formData.school === item.value}
                            onClick={() => update({ school: item.value })}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Step 3: Timing */}
                  {currentStep === 3 && (
                    <div>
                      <h3 style={{ fontSize: 22, fontWeight: 900, color: '#101D36', textAlign: 'center', margin: '0 0 6px' }}>
                        Kis samay?
                      </h3>
                      <p style={{ fontSize: 13, color: '#53647D', textAlign: 'center', margin: '0 0 22px' }}>
                        Preferred tuition time slot for the child.
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
                        {TIMINGS.map((item) => (
                          <KidsTile
                            key={item.value}
                            emoji={item.emoji}
                            label={item.value}
                            selected={formData.timing === item.value}
                            onClick={() => update({ timing: item.value })}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Step 4: Locality */}
                  {currentStep === 4 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                      <div style={{ textAlign: 'center' }}>
                        <h3 style={{ fontSize: 22, fontWeight: 900, color: '#101D36', margin: '0 0 6px' }}>
                          📍 Aapka area?
                        </h3>
                        <p style={{ fontSize: 13, color: '#53647D', margin: 0 }}>
                          Select the parent&apos;s residential locality in Patna.
                        </p>
                      </div>
                      <div>
                        <label htmlFor="kids-locality" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#101D36', marginBottom: 6 }}>
                          Locality <span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <div style={{ position: 'relative' }}>
                          <MapPin size={16} color="#53647D" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                          <select
                            id="kids-locality"
                            value={formData.locality}
                            onChange={(e) => update({ locality: e.target.value })}
                            style={inputWithIconStyle}
                          >
                            <option value="">Area chuniye</option>
                            {LOCALITY_OPTIONS.map((loc) => (
                              <option key={loc} value={loc}>
                                {loc}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      {formData.locality === OTHER_LOCALITY && (
                        <div>
                          <label htmlFor="kids-custom-locality" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#101D36', marginBottom: 6 }}>
                            Area ka naam <span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <input
                            id="kids-custom-locality"
                            type="text"
                            maxLength={200}
                            placeholder="Area ka naam"
                            value={formData.customLocality}
                            onChange={(e) => update({ customLocality: e.target.value })}
                            style={inputStyle}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step 5: Child Gender & Name */}
                  {currentStep === 5 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                      <div style={{ textAlign: 'center' }}>
                        <h3 style={{ fontSize: 22, fontWeight: 900, color: '#101D36', margin: '0 0 6px' }}>
                          Aapka nanha sitara
                        </h3>
                        <p style={{ fontSize: 13, color: '#53647D', margin: 0 }}>
                          Select Beti / Beta and enter the child&apos;s name.
                        </p>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
                        {GENDERS.map((item) => (
                          <KidsTile
                            key={item.value}
                            emoji={item.emoji}
                            label={item.label}
                            selected={formData.gender === item.value}
                            onClick={() => update({ gender: item.value })}
                          />
                        ))}
                      </div>
                      <div>
                        <label htmlFor="kids-child-name" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#101D36', marginBottom: 6 }}>
                          Bachche ka naam <span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <div style={{ position: 'relative' }}>
                          <Baby size={16} color="#53647D" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                          <input
                            id="kids-child-name"
                            type="text"
                            maxLength={100}
                            placeholder="Bachche ka naam"
                            value={formData.childName}
                            onChange={(e) => update({ childName: e.target.value })}
                            style={inputWithIconStyle}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 6: Parent Contact & Enquiry Source */}
                  {currentStep === 6 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                      <div style={{ textAlign: 'center' }}>
                        <h3 style={{ fontSize: 22, fontWeight: 900, color: '#101D36', margin: '0 0 6px' }}>
                          📞 Aapse kaise baat karein?
                        </h3>
                        <p style={{ fontSize: 13, color: '#53647D', margin: 0 }}>
                          Parent contact details and enquiry source.
                        </p>
                      </div>

                      <div>
                        <label htmlFor="kids-parent-name" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#101D36', marginBottom: 6 }}>
                          Aapka naam (Mummy / Papa) <span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <div style={{ position: 'relative' }}>
                          <User size={16} color="#53647D" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                          <input
                            id="kids-parent-name"
                            type="text"
                            maxLength={100}
                            placeholder="e.g. Priya Sharma"
                            value={formData.parentName}
                            onChange={(e) => update({ parentName: e.target.value })}
                            style={inputWithIconStyle}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
                        <div>
                          <label htmlFor="kids-phone" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#101D36', marginBottom: 6 }}>
                            Mobile Number (10 digits) <span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <div style={{ position: 'relative' }}>
                            <Phone size={16} color="#53647D" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                            <input
                              id="kids-phone"
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              placeholder="10 digit mobile number"
                              value={formData.phone}
                              onChange={(e) => update({ phone: e.target.value.replace(/\D/g, '') })}
                              style={{ ...inputWithIconStyle, fontFamily: 'monospace' }}
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="kids-source" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#101D36', marginBottom: 6 }}>
                            Enquiry Source
                          </label>
                          <select
                            id="kids-source"
                            value={formData.enquirySource}
                            onChange={(e) => update({ enquirySource: e.target.value })}
                            style={inputStyle}
                          >
                            {ENQUIRY_SOURCES.map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="kids-notes" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#101D36', marginBottom: 6 }}>
                          Additional Notes (optional)
                        </label>
                        <textarea
                          id="kids-notes"
                          rows={2}
                          maxLength={500}
                          placeholder="Any call notes or special requirements..."
                          value={formData.additionalNotes}
                          onChange={(e) => update({ additionalNotes: e.target.value })}
                          style={{
                            ...inputStyle,
                            height: 'auto',
                            padding: '10px 14px',
                            resize: 'vertical',
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer Controls */}
              <div
                className="student-enquiry-modal-footer"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
              >
                <button
                  type="button"
                  onClick={handlePrevious}
                  disabled={currentStep === 1 || isSubmitting}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 18px',
                    borderRadius: 999,
                    border: '1px solid #D7E2EE',
                    backgroundColor: '#FFFFFF',
                    color: '#101D36',
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: currentStep === 1 || isSubmitting ? 'not-allowed' : 'pointer',
                    visibility: currentStep === 1 ? 'hidden' : 'visible',
                  }}
                >
                  <ArrowLeft size={16} />
                  Peeche
                </button>

                {currentStep < totalSteps ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={isSubmitting}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '11px 24px',
                      borderRadius: 999,
                      border: 0,
                      backgroundColor: '#FF6B6B',
                      color: '#101D36',
                      fontSize: 14,
                      fontWeight: 800,
                      boxShadow: '0 6px 16px -4px rgba(255, 107, 107, 0.45)',
                      cursor: 'pointer',
                    }}
                  >
                    Aage
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '11px 24px',
                      borderRadius: 999,
                      border: 0,
                      backgroundColor: '#35D0BA',
                      color: '#101D36',
                      fontSize: 14,
                      fontWeight: 800,
                      boxShadow: '0 6px 16px -4px rgba(53, 208, 186, 0.45)',
                      cursor: isSubmitting ? 'not-allowed' : 'pointer',
                      opacity: isSubmitting ? 0.6 : 1,
                    }}
                  >
                    {isSubmitting ? (
                      <>
                        <Spinner size={16} /> Saving...
                      </>
                    ) : (
                      <>
                        <Send size={16} /> Enquiry bhejein
                      </>
                    )}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
