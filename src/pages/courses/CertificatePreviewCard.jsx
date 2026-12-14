import { Award, ShieldCheck } from 'lucide-react'

/**
 * Visual preview of the Wellfind Academic Certificate of Completion shown in Course Creation.
 */
export default function CertificatePreviewCard({
  courseTitle,
  instructorName,
  durationLabel,
}) {
  const title = (courseTitle || '').trim() || 'Skill Mastery Course'
  const faculty = (instructorName || '').trim() || 'Wellfind Academic Faculty'

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 14,
        padding: 16,
        background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
        border: '1px solid #cbd5e1',
      }}
    >
      <div
        style={{
          background: '#ffffff',
          border: '2px solid #101d36',
          borderRadius: 10,
          padding: '22px 24px',
          position: 'relative',
          boxShadow: '0 8px 24px rgba(16, 29, 54, 0.08)',
        }}
      >
        <div
          style={{
            border: '1px solid rgba(53, 208, 186, 0.65)',
            borderRadius: 6,
            padding: '18px 20px',
            textAlign: 'center',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: '#101d36' }}>
              WELLFIND ACADEMIC
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 10.5,
                fontWeight: 700,
                color: '#0f766e',
                background: '#ccfbf1',
                padding: '2px 8px',
                borderRadius: 999,
              }}
            >
              <ShieldCheck size={12} /> Verified Certificate
            </span>
          </div>

          <div style={{ fontSize: 10, letterSpacing: '0.18em', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
            Certificate of Completion
          </div>
          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 6 }}>
            This is proudly presented to
          </div>
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: '#101d36',
              marginTop: 4,
              fontFamily: 'Georgia, serif',
            }}
          >
            Aarav Kumar
          </div>
          <div style={{ width: 160, height: 1, background: '#cbd5e1', margin: '6px auto 10px' }} />

          <div style={{ fontSize: 11.5, color: '#475569' }}>
            for successfully completing the skill program
          </div>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#0f766e', marginTop: 4 }}>
            {title}
          </div>
          {durationLabel && (
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>
              Program Track: {durationLabel} · Admin Evaluated
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              marginTop: 20,
              paddingTop: 12,
              borderTop: '1px dashed #e2e8f0',
              fontSize: 10.5,
              color: '#475569',
            }}
          >
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontWeight: 700, color: '#101d36' }}>{faculty}</div>
              <div style={{ fontSize: 10, color: '#64748b' }}>Mentor / Academic Lead</div>
            </div>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(217, 119, 6, 0.35)',
              }}
            >
              <Award size={18} />
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 700, color: '#101d36', fontFamily: 'monospace' }}>WF-CERT-SAMPLE</div>
              <div style={{ fontSize: 10, color: '#64748b' }}>wellfindacademic.com/verify</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
