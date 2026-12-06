import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Clock,
  Database,
  Download,
  HardDrive,
  Pause,
  Play,
  RefreshCw,
  Search,
  Server,
  Terminal,
  Trash2,
} from 'lucide-react'
import { Badge, Button, Card, CardBody, CardHeader } from '@/components/ui'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { useAuth } from '@/hooks/useAuth'
import { Notice } from '@/pages/admin/adminUi'
import { inputCls } from '@/pages/admin/useLoad'
import { API_BASE_URL, apiRequest, getAuthToken } from '@/services/apiClient'

function fmtBytes(bytes) {
  const n = Number(bytes || 0)
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

function fmtUptime(sec) {
  const s = Number(sec || 0)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m ${s % 60}s`
}

function formatCountdown(targetIso, nowMs) {
  if (!targetIso) return ''
  let diff = new Date(targetIso).getTime() - nowMs
  if (Number.isNaN(diff)) return ''
  if (diff <= 0) {
    const dayMs = 24 * 60 * 60 * 1000
    diff = dayMs - (Math.abs(diff) % dayMs)
  }
  const totalSec = Math.floor(diff / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
}

function ServerLogsTab() {
  const [logs, setLogs] = useState([])
  const [runtime, setRuntime] = useState(null)
  const [totalBuffered, setTotalBuffered] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [live, setLive] = useState(true)
  const [level, setLevel] = useState('all')
  const [order, setOrder] = useState('desc')
  const [tail, setTail] = useState(250)
  const [search, setSearch] = useState('')

  const fetchLogs = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const params = new URLSearchParams({
          tail: String(tail),
          level,
          order,
          ...(search.trim() ? { q: search.trim() } : {}),
        })
        const res = await apiRequest(`/api/admin/server-logs?${params.toString()}`)
        const payload = res?.data || res || {}
        setLogs(Array.isArray(payload.logs) ? payload.logs : [])
        setRuntime(payload.runtime || null)
        setTotalBuffered(Number(payload.totalBuffered || 0))
        setError('')
      } catch (err) {
        setError(err?.message || 'Failed to load live server logs.')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [tail, level, order, search],
  )

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({
      tail: String(tail),
      level,
      order,
      ...(search.trim() ? { q: search.trim() } : {}),
    })
    apiRequest(`/api/admin/server-logs?${params.toString()}`)
      .then((res) => {
        if (!active) return
        const payload = res?.data || res || {}
        setLogs(Array.isArray(payload.logs) ? payload.logs : [])
        setRuntime(payload.runtime || null)
        setTotalBuffered(Number(payload.totalBuffered || 0))
        setError('')
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Failed to load live server logs.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [tail, level, order, search])

  useEffect(() => {
    if (!live) return undefined
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchLogs(true)
      }
    }, 2000)
    return () => clearInterval(id)
  }, [live, fetchLogs])

  const levelColor = (lvl) => {
    if (lvl === 'error') return '#f87171'
    if (lvl === 'warn') return '#fbbf24'
    if (lvl === 'debug') return '#a78bfa'
    return '#38bdf8'
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Runtime Telemetry Strip */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          borderRadius: 10,
          background: 'var(--color-surface, #fff)',
          border: '1px solid var(--color-border, #e2e8f0)',
          fontSize: 12.5,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
            <Server size={14} style={{ color: '#0d9488' }} />
            Backend API Runtime (In-Memory · Zero DB Writes)
          </span>
          {runtime && (
            <>
              <Badge size="xs" variant="info">PID {runtime.pid}</Badge>
              <Badge size="xs" variant="outline">{runtime.nodeVersion}</Badge>
              <span>Uptime: <b>{fmtUptime(runtime.uptimeSeconds)}</b></span>
              <span>Memory: <b>{runtime.rssMb} MB</b> (Heap {runtime.heapUsedMb} MB)</span>
              <span>Buffered: <b>{totalBuffered}</b> lines</span>
            </>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Button
            size="sm"
            variant={live ? 'primary' : 'outline'}
            onClick={() => setLive((v) => !v)}
          >
            {live ? <Pause size={14} style={{ marginRight: 5 }} /> : <Play size={14} style={{ marginRight: 5 }} />}
            {live ? 'Live (2s)' : 'Paused'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => fetchLogs(false)}>
            <RefreshCw size={14} style={{ marginRight: 5 }} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <div style={{ padding: '12px 16px', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', width: '100%' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search
              size={14}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
            />
            <input
              type="text"
              className={inputCls}
              style={{ paddingLeft: 30, width: '100%' }}
              placeholder="Search logs (route, error, user, paymentId...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className={inputCls} style={{ width: 140 }} value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="all">All Levels</option>
            <option value="error">Errors Only</option>
            <option value="warn">Warnings</option>
            <option value="info">Info</option>
          </select>

          <select className={inputCls} style={{ width: 155 }} value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="desc">Top / Latest First</option>
            <option value="asc">Oldest First</option>
          </select>

          <select className={inputCls} style={{ width: 130, flexShrink: 0 }} value={tail} onChange={(e) => setTail(Number(e.target.value))}>
            <option value={100}>Last 100</option>
            <option value={250}>Last 250</option>
            <option value={500}>Last 500</option>
            <option value={1000}>Last 1000</option>
          </select>
        </div>
      </Card>

      <Notice error={error} />

      {/* Dark Terminal Viewer */}
      <div
        style={{
          background: '#0b1120',
          color: '#e2e8f0',
          borderRadius: 12,
          border: '1px solid #1e293b',
          padding: '12px 14px',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          fontSize: 12,
          lineHeight: 1.55,
          maxHeight: 540,
          overflowY: 'auto',
        }}
      >
        {loading && logs.length === 0 ? (
          <div style={{ color: '#94a3b8', padding: 16 }}>Loading live backend server logs…</div>
        ) : logs.length === 0 ? (
          <div style={{ color: '#94a3b8', padding: 16 }}>No matching log lines in buffer.</div>
        ) : (
          logs.map((entry) => (
            <div
              key={entry.id}
              style={{
                display: 'flex',
                gap: 10,
                padding: '3px 0',
                borderBottom: '1px solid rgba(30, 41, 59, 0.55)',
                wordBreak: 'break-word',
              }}
            >
              <span style={{ color: '#64748b', flexShrink: 0, fontSize: 11 }}>
                {new Date(entry.ts).toLocaleTimeString('en-IN', { hour12: false })}
              </span>
              <span
                style={{
                  color: levelColor(entry.level),
                  fontWeight: 700,
                  width: 46,
                  flexShrink: 0,
                  textTransform: 'uppercase',
                  fontSize: 11,
                }}
              >
                {entry.level}
              </span>
              <span style={{ color: '#f1f5f9', whiteSpace: 'pre-wrap' }}>{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

function DbBackupsTab() {
  const [files, setFiles] = useState([])
  const [backupDir, setBackupDir] = useState('')
  const [vpsBackupDir, setVpsBackupDir] = useState('/opt/backups/wellfind/production/db')
  const [autoBackup, setAutoBackup] = useState(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [downloadingFile, setDownloadingFile] = useState('')
  const [scope, setScope] = useState('full')
  const [format, setFormat] = useState('dump')
  const [deleteFileTarget, setDeleteFileTarget] = useState('')
  const [deletingFile, setDeletingFile] = useState(false)
  const [msg, setMsg] = useState({ error: '', success: '' })

  const loadBackups = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await apiRequest('/api/admin/db-backups')
      const data = res?.data || res || {}
      setFiles(Array.isArray(data.files) ? data.files : [])
      setBackupDir(data.backupDir || '')
      if (data.vpsBackupDir) setVpsBackupDir(data.vpsBackupDir)
      setAutoBackup(data.autoBackup || null)
    } catch (err) {
      setMsg({ error: err?.message || 'Failed to load backups.', success: '' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    apiRequest('/api/admin/db-backups')
      .then((res) => {
        if (!active) return
        const data = res?.data || res || {}
        setFiles(Array.isArray(data.files) ? data.files : [])
        setBackupDir(data.backupDir || '')
        setAutoBackup(data.autoBackup || null)
      })
      .catch((err) => {
        if (active) setMsg({ error: err?.message || 'Failed to load backups.', success: '' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const handleCreateBackup = async (e) => {
    e.preventDefault()
    setCreating(true)
    setMsg({ error: '', success: '' })
    try {
      const res = await apiRequest('/api/admin/db-backups', {
        method: 'POST',
        body: JSON.stringify({ scope, format }),
      })
      const created = res?.data?.file || res?.file
      setMsg({
        error: '',
        success: `Backup created on VPS: ${created?.filename || 'Done'} (${fmtBytes(created?.sizeBytes)})`,
      })
      loadBackups()
    } catch (err) {
      setMsg({ error: err?.message || 'Failed to create database backup.', success: '' })
    } finally {
      setCreating(false)
    }
  }

  const handleDownload = async (filename) => {
    setDownloadingFile(filename)
    try {
      const token = getAuthToken()
      const headers = token ? { Authorization: `Bearer ${token}` } : {}
      const activeRole = localStorage.getItem('wellfind_active_role')
      if (token && activeRole) headers['X-Active-Role'] = activeRole
      const res = await fetch(`${API_BASE_URL}/api/admin/db-backups/${encodeURIComponent(filename)}/download`, {
        headers,
      })
      if (!res.ok) throw new Error(`Download failed (${res.status})`)
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setMsg({ error: err?.message || 'Could not download backup.', success: '' })
    } finally {
      setDownloadingFile('')
    }
  }

  const handleDelete = async () => {
    if (!deleteFileTarget) return
    setDeletingFile(true)
    try {
      await apiRequest(`/api/admin/db-backups/${encodeURIComponent(deleteFileTarget)}`, { method: 'DELETE' })
      setMsg({ error: '', success: `Deleted ${deleteFileTarget}.` })
      setDeleteFileTarget('')
      loadBackups()
    } catch (err) {
      setDeleteFileTarget('')
      setMsg({ error: err?.message || 'Failed to delete backup.', success: '' })
    } finally {
      setDeletingFile(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Notice {...msg} onClose={() => setMsg({ error: '', success: '' })} />

      <Card>
        <CardHeader>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Database size={18} style={{ color: 'var(--color-primary)' }} />
              <h3 className="card__title">Export PostgreSQL Database Backup to VPS</h3>
            </div>
            {autoBackup?.nextRunAt && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '5px 10px',
                  borderRadius: 999,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  fontSize: 12,
                }}
              >
                <Clock size={14} style={{ color: 'var(--color-primary)' }} />
                <span>
                  Next auto backup in{' '}
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatCountdown(autoBackup.nextRunAt, nowMs)}
                  </strong>
                </span>
                <span className="wf-muted">· {autoBackup.scheduleLabel || 'Daily 12:00 AM IST'}</span>
                <Badge variant={autoBackup.enabled ? 'success' : 'neutral'}>
                  {autoBackup.enabled ? `Auto · Max ${autoBackup.maxKeep || 2}` : 'Prod Only'}
                </Badge>
              </div>
            )}
          </div>
        </CardHeader>
        <CardBody>
          <form
            onSubmit={handleCreateBackup}
            style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'flex-end' }}
          >
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 220 }}>
              <span style={{ fontSize: 12, fontWeight: 600 }}>Backup Scope</span>
              <select className={inputCls} value={scope} onChange={(e) => setScope(e.target.value)} disabled={creating}>
                <option value="full">Full Backup (Schema + Data)</option>
                <option value="data_only">Data Only (--data-only)</option>
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 220 }}>
              <span style={{ fontSize: 12, fontWeight: 600 }}>Export Format</span>
              <select className={inputCls} value={format} onChange={(e) => setFormat(e.target.value)} disabled={creating}>
                <option value="dump">.dump (PostgreSQL Custom Compressed)</option>
                <option value="sql">.sql (Plain SQL Script)</option>
              </select>
            </label>

            <Button type="submit" variant="primary" disabled={creating}>
              <HardDrive size={15} style={{ marginRight: 6 }} />
              {creating ? 'Exporting Backup…' : 'Export & Store on VPS'}
            </Button>

            <Button type="button" variant="outline" onClick={loadBackups} disabled={loading}>
              <RefreshCw size={15} style={{ marginRight: 6 }} />
              Refresh List
            </Button>
          </form>
          {(backupDir || vpsBackupDir) && (
            <p className="wf-muted" style={{ marginTop: 10, marginBottom: 0, fontSize: 12 }}>
              VPS Backup Storage: <code>{vpsBackupDir}</code>
              {backupDir && backupDir !== vpsBackupDir && (
                <>
                  {' · '}Local Active Storage: <code>{backupDir}</code>
                </>
              )}
            </p>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="card__title">Stored VPS Backups ({files.length})</h3>
        </CardHeader>
        <div className="wf-table-wrap">
          <table className="wf-table">
            <thead>
              <tr>
                <th>Filename</th>
                <th>Scope</th>
                <th>Format</th>
                <th className="num">Size</th>
                <th>Created At</th>
                <th className="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} className="wf-state">Loading backups…</td></tr>
              )}
              {!loading && files.length === 0 && (
                <tr><td colSpan={6} className="wf-state">No backups stored yet. Use the form above to export one.</td></tr>
              )}
              {!loading && files.map((f) => (
                <tr key={f.filename}>
                  <td style={{ fontFamily: 'monospace', fontSize: 12.5 }}>{f.filename}</td>
                  <td>
                    <Badge size="xs" variant={f.scope === 'full' ? 'primary' : 'info'}>
                      {f.scope === 'full' ? 'Full Backup' : 'Data Only'}
                    </Badge>
                  </td>
                  <td>
                    <Badge size="xs" variant="outline">.{f.format}</Badge>
                  </td>
                  <td className="num">{fmtBytes(f.sizeBytes)}</td>
                  <td>{new Date(f.createdAt).toLocaleString('en-IN')}</td>
                  <td>
                    <div className="wf-actions" style={{ justifyContent: 'flex-end' }}>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleDownload(f.filename)}
                        disabled={downloadingFile === f.filename}
                      >
                        <Download size={13} style={{ marginRight: 4 }} />
                        {downloadingFile === f.filename ? 'Downloading…' : 'Download'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setDeleteFileTarget(f.filename)}>
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmModal
        open={Boolean(deleteFileTarget)}
        title="Delete Backup File?"
        message={`Delete "${deleteFileTarget}" from VPS backup storage?`}
        confirmLabel="Yes, Delete Backup"
        variant="danger"
        loading={deletingFile}
        onConfirm={handleDelete}
        onClose={() => !deletingFile && setDeleteFileTarget('')}
      />
    </div>
  )
}

export default function LogsAndAudits() {
  const { user, activeRole } = useAuth()
  const { tab } = useParams()
  const navigate = useNavigate()
  const activeTab = tab === 'backups' ? 'backups' : 'logs'
  const currentRole = activeRole || user?.activeRole || user?.role

  if (currentRole !== 'super_admin') {
    return (
      <div className="page__section">
        <Notice error="Access denied. Only super_admin can access Logs & Audits." />
      </div>
    )
  }

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Terminal size={24} style={{ color: 'var(--color-primary)' }} />
            Logs &amp; Audits
          </h1>
          <p className="page__description">
            Real-time backend API server logs (in-memory, no DB storage) and VPS PostgreSQL database backup exports.
          </p>
        </div>
      </header>

      <div className="wf-tabsbar" role="tablist" aria-label="Logs and Audits tabs">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'logs'}
          className={activeTab === 'logs' ? 'is-on' : ''}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          onClick={() => navigate('/admin/logs-audits/logs')}
        >
          <Terminal size={15} />
          <span>Backend Server Logs</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'backups'}
          className={activeTab === 'backups' ? 'is-on' : ''}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          onClick={() => navigate('/admin/logs-audits/backups')}
        >
          <Database size={15} />
          <span>Database Backups</span>
        </button>
      </div>

      {activeTab === 'logs' ? <ServerLogsTab /> : <DbBackupsTab />}
    </div>
  )
}
