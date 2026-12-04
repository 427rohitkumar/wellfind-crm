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
        className="fixed inset-0 -z-10"
        onClick={() => {
          if (!isSubmitting) onClose()
        }}
        aria-hidden="true"
      />

      <div className="student-enquiry-modal-card">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -left-16 w-48 sm:w-64 h-48 sm:h-64 rounded-full bg-[#FF6B6B]/15 blur-2xl -z-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -right-20 w-56 sm:w-72 h-56 sm:h-72 rounded-full bg-[#35D0BA]/12 blur-3xl -z-0"
        />

        {/* Header */}
        <div className="student-enquiry-modal-header">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-[#FF6B6B] animate-pulse" />
            <span
              id="kids-enquiry-modal-title"
              className="text-xs sm:text-sm font-black text-[#101D36] tracking-tight uppercase"
            >
              Wellfind Kids — Home Tutor Enquiry (Admin Entry)
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal (Escape)"
            className="p-1.5 sm:p-2 rounded-full bg-[#F4F8FC] border border-[#D7E2EE] text-[#101D36] hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B6B] cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          </button>
        </div>

        {submissionResult?.status === 'success' ? (
          <div className="w-full max-w-xl mx-auto my-auto p-6 sm:p-10 text-center flex flex-col items-center justify-center animate-fade-in z-10">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#D7F6F1] border-2 border-[#35D0BA] flex items-center justify-center mb-5 shadow-sm">
              <CheckCircle2 className="w-10 h-10 sm:w-12 sm:h-12 text-[#0F6F63]" />
            </div>

            <h3 className="text-xl sm:text-2xl font-black text-[#101D36] tracking-tight">
              Kids Enquiry Created Successfully!
            </h3>

            <p className="mt-2 text-xs sm:text-sm text-[#53647D] max-w-md mx-auto leading-relaxed">
              Enquiry for <strong className="text-[#101D36]">{formData.childName}</strong> ({formData.studentClass}) in{' '}
              <strong className="text-[#101D36]">{resolvedLocality}</strong> has been saved.
            </p>

            <div className="mt-5 p-4 rounded-xl bg-[#F4F8FC] border border-[#D7E2EE] text-left text-xs sm:text-sm text-[#344054] w-full max-w-md space-y-1.5">
              <div className="text-[11px] font-bold text-[#53647D] uppercase tracking-wider mb-1 flex items-center justify-between">
                <span>Confirmed Kids Record</span>
                {submissionResult.enquiry?.id && (
                  <span className="font-mono text-primary font-bold">
                    #{submissionResult.enquiry.id}
                  </span>
                )}
              </div>
              <div>• <strong>Child</strong>: {formData.childName} ({formData.gender === 'female' ? 'Girl' : 'Boy'})</div>
              <div>• <strong>Class</strong>: {formData.studentClass}</div>
              <div>• <strong>School Stage</strong>: {formData.school}</div>
              <div>• <strong>Preferred Timing</strong>: {formData.timing}</div>
              <div>• <strong>Locality</strong>: {resolvedLocality}</div>
              <div>• <strong>Parent</strong>: {formData.parentName} (+91 {formData.phone})</div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 w-full max-w-md">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto flex-1 px-6 py-2.5 rounded-xl bg-[#35D0BA] text-[#101D36] font-bold text-sm shadow hover:bg-[#2FD0B6] transition-colors cursor-pointer"
              >
                Close Window
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D7E2EE] bg-white text-xs sm:text-sm font-semibold text-[#53647D] hover:bg-[#F4F8FC] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Add Another
              </button>
            </div>
          </div>
        ) : (
          <div ref={modalBodyRef} className="flex-1 overflow-y-auto px-5 sm:px-8 py-5 sm:py-6 z-10">
            {/* Step Progress */}
            <div className="max-w-2xl mx-auto mb-6">
              <div className="flex items-center justify-between text-xs font-semibold text-[#53647D] mb-2">
                <span>
                  Step {currentStep} of {totalSteps}: <strong className="text-[#101D36]">{STEP_LABELS[currentStep - 1]}</strong>
                </span>
                <span>{progressPercentage}%</span>
              </div>
              <div className="flex gap-1.5">
                {STEP_LABELS.map((label, idx) => (
                  <div key={label} className="flex-1 text-center">
                    <span
                      className={`block h-2 rounded-full transition-colors ${
                        idx + 1 <= currentStep ? 'bg-[#FF6B6B]' : 'bg-[#F1E3CC]'
                      }`}
                    />
                    <span className="mt-1 hidden sm:block text-[11px] font-semibold text-[#53647D]">
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {apiError && (
              <div className="max-w-2xl mx-auto mb-4">
                <Alert variant="error" title={apiError} onClose={() => setApiError(null)} />
              </div>
            )}

            {stepError && (
              <div className="max-w-2xl mx-auto mb-4">
                <Alert variant="warning" title={stepError.message} onClose={() => setStepError(null)} />
              </div>
            )}

            <div className="max-w-2xl mx-auto">
              {/* Step 1: Class */}
              {currentStep === 1 && (
                <div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-[#101D36] text-center mb-1">
                    Bachche ki class?
                  </h3>
                  <p className="text-xs text-[#53647D] text-center mb-5">
                    Wellfind Kids covers Nursery, LKG, and UKG with dedicated Teacher Didi.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {KIDS_CLASSES.map((item) => {
                      const selected = formData.studentClass === item.value
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => update({ studentClass: item.value })}
                          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-5 text-center transition-all cursor-pointer ${
                            selected
                              ? 'border-[#FF6B6B] bg-[#FFE9E9] shadow-sm'
                              : 'border-[#E6EEF6] bg-[#FFF9F0] hover:border-[#FF6B6B]/50'
                          }`}
                        >
                          <span className="text-4xl" aria-hidden="true">{item.emoji}</span>
                          <span className="text-base font-extrabold text-[#101D36]">{item.value}</span>
                          <span className="text-[11px] font-medium text-[#53647D]">{item.subtitle}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Step 2: School Stage */}
              {currentStep === 2 && (
                <div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-[#101D36] text-center mb-1">
                    Bachcha abhi school jaata hai?
                  </h3>
                  <p className="text-xs text-[#53647D] text-center mb-5">
                    Select the child&apos;s current schooling stage.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {SCHOOL_STAGES.map((item) => {
                      const selected = formData.school === item.value
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => update({ school: item.value })}
                          className={`flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 p-5 text-center transition-all cursor-pointer ${
                            selected
                              ? 'border-[#FF6B6B] bg-[#FFE9E9] shadow-sm'
                              : 'border-[#E6EEF6] bg-[#FFF9F0] hover:border-[#FF6B6B]/50'
                          }`}
                        >
                          <span className="text-4xl" aria-hidden="true">{item.emoji}</span>
                          <span className="text-sm font-bold text-[#101D36]">{item.value}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Step 3: Timing */}
              {currentStep === 3 && (
                <div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-[#101D36] text-center mb-1">
                    Kis samay?
                  </h3>
                  <p className="text-xs text-[#53647D] text-center mb-5">
                    Preferred tuition time slot for the child.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {TIMINGS.map((item) => {
                      const selected = formData.timing === item.value
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => update({ timing: item.value })}
                          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 text-center transition-all cursor-pointer ${
                            selected
                              ? 'border-[#FF6B6B] bg-[#FFE9E9] shadow-sm'
                              : 'border-[#E6EEF6] bg-[#FFF9F0] hover:border-[#FF6B6B]/50'
                          }`}
                        >
                          <span className="text-3xl" aria-hidden="true">{item.emoji}</span>
                          <span className="text-sm font-bold text-[#101D36]">{item.value}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Step 4: Locality */}
              {currentStep === 4 && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h3 className="text-lg sm:text-xl font-extrabold text-[#101D36]">
                      Aapka area?
                    </h3>
                    <p className="text-xs text-[#53647D] mt-1">
                      Select the parent&apos;s residential locality in Patna.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="kids-locality" className="block text-xs font-bold text-[#101D36] mb-1.5">
                      Locality <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-[#53647D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        id="kids-locality"
                        value={formData.locality}
                        onChange={(e) => update({ locality: e.target.value })}
                        className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#D7E2EE] bg-white text-sm text-[#101D36] focus:border-[#FF6B6B] focus:outline-none"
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
                      <label htmlFor="kids-custom-locality" className="block text-xs font-bold text-[#101D36] mb-1.5">
                        Area ka naam <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="kids-custom-locality"
                        type="text"
                        maxLength={200}
                        placeholder="Enter locality name in Patna"
                        value={formData.customLocality}
                        onChange={(e) => update({ customLocality: e.target.value })}
                        className="w-full h-11 px-4 rounded-xl border border-[#D7E2EE] bg-white text-sm text-[#101D36] focus:border-[#FF6B6B] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Step 5: Child Gender & Name */}
              {currentStep === 5 && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h3 className="text-lg sm:text-xl font-extrabold text-[#101D36]">
                      Aapka nanha sitara
                    </h3>
                    <p className="text-xs text-[#53647D] mt-1">
                      Select Beti / Beta and enter the child&apos;s name.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {GENDERS.map((item) => {
                      const selected = formData.gender === item.value
                      return (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => update({ gender: item.value })}
                          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 text-center transition-all cursor-pointer ${
                            selected
                              ? 'border-[#FF6B6B] bg-[#FFE9E9] shadow-sm'
                              : 'border-[#E6EEF6] bg-[#FFF9F0] hover:border-[#FF6B6B]/50'
                          }`}
                        >
                          <span className="text-4xl" aria-hidden="true">{item.emoji}</span>
                          <span className="text-sm font-bold text-[#101D36]">{item.label}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div>
                    <label htmlFor="kids-child-name" className="block text-xs font-bold text-[#101D36] mb-1.5">
                      Bachche ka naam <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Baby className="w-4 h-4 text-[#53647D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="kids-child-name"
                        type="text"
                        maxLength={100}
                        placeholder="Child's full name"
                        value={formData.childName}
                        onChange={(e) => update({ childName: e.target.value })}
                        className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#D7E2EE] bg-white text-sm text-[#101D36] focus:border-[#FF6B6B] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Step 6: Parent Contact & Enquiry Source */}
              {currentStep === 6 && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h3 className="text-lg sm:text-xl font-extrabold text-[#101D36]">
                      Sampark &amp; Call Details
                    </h3>
                    <p className="text-xs text-[#53647D] mt-1">
                      Parent contact details and enquiry source.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="kids-parent-name" className="block text-xs font-bold text-[#101D36] mb-1.5">
                      Parent&apos;s Name (Mummy / Papa) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#53647D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="kids-parent-name"
                        type="text"
                        maxLength={100}
                        placeholder="e.g. Priya Sharma"
                        value={formData.parentName}
                        onChange={(e) => update({ parentName: e.target.value })}
                        className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#D7E2EE] bg-white text-sm text-[#101D36] focus:border-[#FF6B6B] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="kids-phone" className="block text-xs font-bold text-[#101D36] mb-1.5">
                        Mobile Number (10 digits) <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[#53647D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="kids-phone"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          placeholder="10 digit mobile number"
                          value={formData.phone}
                          onChange={(e) => update({ phone: e.target.value.replace(/\D/g, '') })}
                          className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#D7E2EE] bg-white text-sm font-mono text-[#101D36] focus:border-[#FF6B6B] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="kids-source" className="block text-xs font-bold text-[#101D36] mb-1.5">
                        Enquiry Source
                      </label>
                      <select
                        id="kids-source"
                        value={formData.enquirySource}
                        onChange={(e) => update({ enquirySource: e.target.value })}
                        className="w-full h-11 px-3.5 rounded-xl border border-[#D7E2EE] bg-white text-sm text-[#101D36] focus:border-[#FF6B6B] focus:outline-none"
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
                    <label htmlFor="kids-notes" className="block text-xs font-bold text-[#101D36] mb-1.5">
                      Additional Notes (optional)
                    </label>
                    <textarea
                      id="kids-notes"
                      rows={2}
                      maxLength={500}
                      placeholder="Any call notes or special requirements..."
                      value={formData.additionalNotes}
                      onChange={(e) => update({ additionalNotes: e.target.value })}
                      className="w-full p-3 rounded-xl border border-[#D7E2EE] bg-white text-sm text-[#101D36] focus:border-[#FF6B6B] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer Controls */}
        {submissionResult?.status !== 'success' && (
          <div className="px-5 sm:px-8 py-4 border-t border-[#E6EEF6] bg-[#F8FAFC] flex items-center justify-between gap-3 z-10">
            <button
              type="button"
              onClick={handlePrevious}
              disabled={currentStep === 1 || isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D7E2EE] bg-white text-xs sm:text-sm font-bold text-[#101D36] hover:bg-[#F4F8FC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Peeche
            </button>

            {currentStep < totalSteps ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#FF6B6B] text-[#101D36] text-xs sm:text-sm font-extrabold shadow hover:bg-[#ff5656] transition-colors cursor-pointer"
              >
                Aage
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#35D0BA] text-[#101D36] text-xs sm:text-sm font-extrabold shadow hover:bg-[#2FD0B6] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Spinner size={16} /> Saving...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" /> Save Kids Enquiry
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
