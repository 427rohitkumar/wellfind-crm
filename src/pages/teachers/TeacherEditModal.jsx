import { useState } from 'react'
import {
  Dialog, DialogContent, DialogHeader, DialogBody, DialogFooter, DialogClose,
  Button
} from '@/components/ui'
import {
  Save, User, ShieldCheck
} from 'lucide-react'
import {
  REGISTRATION_FEE_CONFIG,
  KYC_CONFIG,
  ALLOCATION_CONFIG,
  ACCOUNT_CONFIG
} from './teachersSampleData'

function getInitialFormData(teacher) {
  if (!teacher) return null
  return {
    name: teacher.name || '',
    email: teacher.email || '',
    mobile: teacher.mobile || '',
    primarySubject: teacher.primarySubject || '',
    qualification: teacher.qualification || '',
    experienceYears: teacher.experienceYears || 0,
    classLevels: teacher.classLevels || '',
    locality: teacher.locality || '',
    availability: teacher.availability || '',
    registrationFeeStatus: teacher.registrationFee?.status || 'pending',
    registrationFeeAmount: teacher.registrationFee?.amount ?? 1000,
    transactionRef: teacher.registrationFee?.transactionRef || '',
    kycStatus: teacher.kyc?.status || 'pending',
    kycReviewNotes: teacher.kyc?.reviewNotes || '',
    allocationStatus: teacher.studentAllocation?.status || 'unallocated',
    accountStatus: teacher.account?.status || 'active',
  }
}

export function TeacherEditModal({
  isOpen,
  onClose,
  teacher,
  onSave
}) {
  const [formData, setFormData] = useState(() => getInitialFormData(teacher))
  const [errors, setErrors] = useState({})

  if (!teacher || !formData) return null

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }))
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    const newErrors = {}
    if (!formData.name.trim()) newErrors.name = 'Full name is required'
    if (!formData.mobile.trim()) newErrors.mobile = 'Mobile number is required'
    if (!formData.primarySubject.trim()) newErrors.primarySubject = 'Primary subject is required'

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    const updatedTeacher = {
      ...teacher,
      name: formData.name,
      email: formData.email,
      mobile: formData.mobile,
      primarySubject: formData.primarySubject,
      qualification: formData.qualification,
      experienceYears: Number(formData.experienceYears) || 0,
      classLevels: formData.classLevels,
      locality: formData.locality,
      availability: formData.availability,
      registrationFee: {
        ...teacher.registrationFee,
        status: formData.registrationFeeStatus,
        amount: Number(formData.registrationFeeAmount) || 0,
        transactionRef: formData.transactionRef || (formData.registrationFeeStatus === 'paid' ? 'TXN_UPDATED_LOCAL' : 'None'),
        paymentDate: formData.registrationFeeStatus === 'paid' && teacher.registrationFee?.status !== 'paid' ? 'Today' : teacher.registrationFee?.paymentDate,
      },
      kyc: {
        ...teacher.kyc,
        status: formData.kycStatus,
        reviewNotes: formData.kycReviewNotes,
        reviewedAt: formData.kycStatus === 'verified' && teacher.kyc?.status !== 'verified' ? 'Today' : teacher.kyc?.reviewedAt,
      },
      studentAllocation: {
        ...teacher.studentAllocation,
        status: formData.allocationStatus,
        studentsSummary: formData.allocationStatus === 'unallocated' ? 'Unallocated' : teacher.studentAllocation?.studentsSummary || 'Allocated',
      },
      account: {
        ...teacher.account,
        status: formData.accountStatus,
        updatedAt: 'Just now',
      },
    }

    onSave(updatedTeacher)
    onClose()
  }

  const isNewDraft = teacher.name === 'New Teacher Candidate'

  const labelStyle = {
    display: 'block',
    fontSize: 12,
    fontWeight: 600,
    color: '#334155',
    marginBottom: 6,
  }

  const sectionHeaderStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 11.5,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    color: '#475569',
    margin: 0,
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="lg" style={{ maxWidth: 820, width: '95vw' }}>
        <form onSubmit={handleSubmit}>
          <DialogHeader
            title={isNewDraft ? 'Add Teacher Profile' : 'Edit Teacher Profile & Status'}
            description={
              isNewDraft
                ? 'Fill in the teacher’s profile, subject, and verification status.'
                : `Update credentials, fee records, and verification status for ${teacher.name}`
            }
            action={<DialogClose />}
          />

          <DialogBody
            style={{
              maxHeight: '72vh',
              overflowY: 'auto',
              padding: '18px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
            }}
          >
            {/* Status Quick Management Cards */}
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                border: '1px solid #bfdbfe',
                background: '#f0f7ff',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <h4 style={{ ...sectionHeaderStyle, color: '#1d4ed8' }}>
                <ShieldCheck size={15} color="#2563eb" />
                <span>Status Management (Live UI Update)</span>
              </h4>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: 12,
                }}
              >
                {/* Registration Fee Status */}
                <div>
                  <label style={labelStyle}>Registration Fee</label>
                  <select
                    className="select w-full"
                    style={{ width: '100%', fontSize: 13 }}
                    value={formData.registrationFeeStatus}
                    onChange={(e) => handleChange('registrationFeeStatus', e.target.value)}
                  >
                    {Object.entries(REGISTRATION_FEE_CONFIG).map(([val, conf]) => (
                      <option key={val} value={val}>
                        {conf.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* KYC Status */}
                <div>
                  <label style={labelStyle}>KYC Status</label>
                  <select
                    className="select w-full"
                    style={{ width: '100%', fontSize: 13 }}
                    value={formData.kycStatus}
                    onChange={(e) => handleChange('kycStatus', e.target.value)}
                  >
                    {Object.entries(KYC_CONFIG).map(([val, conf]) => (
                      <option key={val} value={val}>
                        {conf.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Allocation Status */}
                <div>
                  <label style={labelStyle}>Student Allocation</label>
                  <select
                    className="select w-full"
                    style={{ width: '100%', fontSize: 13 }}
                    value={formData.allocationStatus}
                    onChange={(e) => handleChange('allocationStatus', e.target.value)}
                  >
                    {Object.entries(ALLOCATION_CONFIG).map(([val, conf]) => (
                      <option key={val} value={val}>
                        {conf.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Account Status */}
                <div>
                  <label style={labelStyle}>Account Status</label>
                  <select
                    className="select w-full"
                    style={{ width: '100%', fontSize: 13 }}
                    value={formData.accountStatus}
                    onChange={(e) => handleChange('accountStatus', e.target.value)}
                  >
                    {Object.entries(ACCOUNT_CONFIG).map(([val, conf]) => (
                      <option key={val} value={val}>
                        {conf.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Teacher Profile Information */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h4 style={sectionHeaderStyle}>
                <User size={15} color="#2563eb" />
                <span>Profile & Contact Details</span>
              </h4>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: 14,
                }}
              >
                <div>
                  <label style={labelStyle}>
                    Full Name <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="input w-full"
                    style={{ width: '100%', fontSize: 13.5 }}
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    placeholder="e.g. Dr. Debabrata Banerjee"
                  />
                  {errors.name && <p style={{ fontSize: 11.5, color: '#dc2626', marginTop: 4 }}>{errors.name}</p>}
                </div>

                <div>
                  <label style={labelStyle}>Email Address</label>
                  <input
                    type="email"
                    className="input w-full"
                    style={{ width: '100%', fontSize: 13.5 }}
                    value={formData.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    placeholder="e.g. teacher@example.com"
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Mobile Number <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="input w-full"
                    style={{ width: '100%', fontSize: 13.5 }}
                    value={formData.mobile}
                    onChange={(e) => handleChange('mobile', e.target.value)}
                    placeholder="e.g. +91 98301 24510"
                  />
                  {errors.mobile && <p style={{ fontSize: 11.5, color: '#dc2626', marginTop: 4 }}>{errors.mobile}</p>}
                </div>

                <div>
                  <label style={labelStyle}>
                    Primary Subject <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="text"
                    className="input w-full"
                    style={{ width: '100%', fontSize: 13.5 }}
                    value={formData.primarySubject}
                    onChange={(e) => handleChange('primarySubject', e.target.value)}
                    placeholder="e.g. Mathematics"
                  />
                  {errors.primarySubject && (
                    <p style={{ fontSize: 11.5, color: '#dc2626', marginTop: 4 }}>{errors.primarySubject}</p>
                  )}
                </div>

                <div>
                  <label style={labelStyle}>Highest Qualification</label>
                  <input
                    type="text"
                    className="input w-full"
                    style={{ width: '100%', fontSize: 13.5 }}
                    value={formData.qualification}
                    onChange={(e) => handleChange('qualification', e.target.value)}
                    placeholder="e.g. M.Sc. Physics (1st Class), B.Ed."
                  />
                </div>

                <div>
                  <label style={labelStyle}>Experience (Years)</label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    className="input w-full"
                    style={{ width: '100%', fontSize: 13.5 }}
                    value={formData.experienceYears}
                    onChange={(e) => handleChange('experienceYears', e.target.value)}
                    placeholder="e.g. 8"
                  />
                </div>

                <div>
                  <label style={labelStyle}>Target Class Levels</label>
                  <input
                    type="text"
                    className="input w-full"
                    style={{ width: '100%', fontSize: 13.5 }}
                    value={formData.classLevels}
                    onChange={(e) => handleChange('classLevels', e.target.value)}
                    placeholder="e.g. Classes 9–12 (CBSE, ICSE)"
                  />
                </div>

                <div>
                  <label style={labelStyle}>Teaching Locality</label>
                  <input
                    type="text"
                    className="input w-full"
                    style={{ width: '100%', fontSize: 13.5 }}
                    value={formData.locality}
                    onChange={(e) => handleChange('locality', e.target.value)}
                    placeholder="e.g. Boring Road, Kankarbagh, Patna"
                  />
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={labelStyle}>Teaching Availability</label>
                  <input
                    type="text"
                    className="input w-full"
                    style={{ width: '100%', fontSize: 13.5 }}
                    value={formData.availability}
                    onChange={(e) => handleChange('availability', e.target.value)}
                    placeholder="e.g. Mon-Fri: 5:00 PM – 8:30 PM, Weekends: Morning"
                  />
                </div>
              </div>
            </div>

            {/* Fee & KYC Extra Details */}
            <div
              style={{
                paddingTop: 16,
                borderTop: '1px solid #e2e8f0',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 14,
              }}
            >
              <div>
                <label style={labelStyle}>Registration Fee Amount (₹)</label>
                <input
                  type="number"
                  min="0"
                  className="input w-full"
                  style={{ width: '100%', fontSize: 13.5 }}
                  value={formData.registrationFeeAmount}
                  onChange={(e) => handleChange('registrationFeeAmount', e.target.value)}
                />
              </div>

              <div>
                <label style={labelStyle}>Transaction Reference</label>
                <input
                  type="text"
                  className="input w-full"
                  style={{ width: '100%', fontSize: 13.5, fontFamily: 'monospace' }}
                  value={formData.transactionRef}
                  onChange={(e) => handleChange('transactionRef', e.target.value)}
                  placeholder="e.g. TXN_WF_20260112_8491"
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={labelStyle}>KYC Review Notes & Audit Comments</label>
                <textarea
                  rows="2"
                  className="textarea w-full"
                  style={{ width: '100%', fontSize: 13.5 }}
                  value={formData.kycReviewNotes}
                  onChange={(e) => handleChange('kycReviewNotes', e.target.value)}
                  placeholder="Add administrative review notes regarding ID and qualifications..."
                />
              </div>
            </div>
          </DialogBody>

          <DialogFooter justify="end">
            <Button variant="ghost" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              <Save size={15} style={{ marginRight: 6 }} />
              {isNewDraft ? 'Save Teacher' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
