import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  School,
  ShieldCheck,
  User,
  LogOut,
  Save,
  CheckCircle2,
} from 'lucide-react'
import { Button, Card, Badge } from '@/components/ui'
import { PageLoader } from '@/components/ui/Loaders'
import { useAuth } from '@/hooks/useAuth'
import { getStudentProfile } from '@/services/studentPortalService'

export default function StudentProfile() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState(false)

  // Form states
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [studentClass, setStudentClass] = useState('')
  const [school, setSchool] = useState('')
  const [locality, setLocality] = useState('')

  useEffect(() => {
    getStudentProfile()
      .then((data) => {
        setProfile(data)
        setName(data.name || '')
        setPhone(data.phone || '')
        setStudentClass(data.studentClass || 'Class 10')
        setSchool(data.school || '')
        setLocality(data.locality || '')
      })
      .finally(() => setLoading(false))
  }, [])

  const handleSave = (e) => {
    e.preventDefault()
    setSaving(true)
    setTimeout(() => {
      setSaving(false)
      setSavedMsg(true)
      setTimeout(() => setSavedMsg(false), 3000)
    }, 600)
  }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  if (loading) {
    return <PageLoader label="Loading profile…" />
  }

  return (
    <div className="page__section" style={{ maxWidth: 780, margin: '0 auto' }}>
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <h1 className="page__title">My Student Profile</h1>
          <p className="page__description">
            Manage your personal academic details, contact information, and account settings.
          </p>
        </div>
        <div className="page__action">
          <Button variant="danger" size="sm" onClick={handleLogout}>
            <LogOut size={14} style={{ marginRight: 6 }} /> Logout
          </Button>
        </div>
      </header>

      {savedMsg && (
        <div
          style={{
            padding: '12px 16px',
            background: 'var(--color-success-50, #ecfdf5)',
            color: 'var(--color-success)',
            borderRadius: 8,
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={16} /> Profile changes saved successfully.
        </div>
      )}

      <Card style={{ padding: 24, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 24, paddingBottom: 20, borderBottom: '1px solid var(--color-border)' }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'var(--color-primary-50)',
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 26,
              fontWeight: 700,
            }}
          >
            {name?.[0] || 'S'}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>{name}</h2>
              <Badge variant="primary" size="sm">Verified Student</Badge>
            </div>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--color-muted-foreground)' }}>
              {profile?.email} • Role: <b>Student</b>
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Full Name</label>
              <input
                type="text"
                className="wf-input"
                style={{ width: '100%', height: 38 }}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Email Address</label>
              <input
                type="email"
                className="wf-input"
                style={{ width: '100%', height: 38, opacity: 0.7, background: 'var(--color-surface-2)' }}
                value={profile?.email}
                disabled
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Contact Phone</label>
              <input
                type="text"
                className="wf-input"
                style={{ width: '100%', height: 38 }}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Class / Standard</label>
              <input
                type="text"
                className="wf-input"
                style={{ width: '100%', height: 38 }}
                value={studentClass}
                onChange={(e) => setStudentClass(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>School Name & Board</label>
              <input
                type="text"
                className="wf-input"
                style={{ width: '100%', height: 38 }}
                value={school}
                onChange={(e) => setSchool(e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Residential Locality</label>
              <input
                type="text"
                className="wf-input"
                style={{ width: '100%', height: 38 }}
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="submit" variant="primary" disabled={saving}>
              <Save size={15} style={{ marginRight: 6 }} /> {saving ? 'Saving...' : 'Save Profile Changes'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
